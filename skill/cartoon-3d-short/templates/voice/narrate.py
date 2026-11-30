# The narrator leads, the picture follows.
#   gen  <style>   : 3 takes of every chunk of narration_perf.txt in the chosen delivery (Chatterbox, Liam timbre)
#   build <style>  : keep word-perfect takes (whisper without a script prompt), prefer the most melodic one, assemble with
#                    natural pauses -> voice/voice.wav + words.json, and the old->new time map -> warp.json (audio) and
#                    app/src/videos/typo/warp.ts (picture). Every shot, gag and cue then lands on its word.
import os, sys, re, json, glob, shutil, subprocess, tempfile, difflib
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
# ======================= VOICE LOCK (user rule: every project uses EXACTLY this voice) =======================
# Liam, "relaxed storyteller" (style E): Chatterbox TTS 0.1.7, HF ResembleAI/chatterbox @ 5bb1f6ee58e50c3b8d408bc82a6d3740c2db6e18,
# timbre reference liam_timbre_ref.wav (sha256 b1fc8ae7...), exaggeration 0.5, cfg_weight 0.5, temperature 0.8, seeds 11/23/37.
# See VOICE_LOCK.md. Do not change the model, revision, reference wav or settings. Other styles are kept only as history.
LOCKED_STYLE = "E"
CB_REPO, CB_REV = "ResembleAI/chatterbox", "5bb1f6ee58e50c3b8d408bc82a6d3740c2db6e18"
REF_SHA256 = "b1fc8ae76b3463161a1b76262f1321ec25219ed85bd21922e08cf07abe685dd3"
STYLES = {  # reference timbre, exaggeration, cfg_weight
    "A": ("r2_am_liam.wav", 0.85, 0.3), "B": ("r2_am_liam.wav", 1.1, 0.25),
    "C": ("r2_cb_am_liam.wav", 1.0, 0.3), "D": ("drama/B.wav", 0.9, 0.3),
    # storyteller reads (reference-channel delivery: steady, conversational, plain punctuation, short breaths)
    "E": ("liam_timbre_ref.wav", 0.5, 0.5), "F": ("r2_am_liam.wav", 0.6, 0.45), "G": ("r2_am_liam.wav", 0.62, 0.6),
}
SEEDS = [11, 23, 37]
cmd, style = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else LOCKED_STYLE)
if style != LOCKED_STYLE and "--unlock-voice" not in sys.argv:
    sys.exit(f"voice is LOCKED to style {LOCKED_STYLE} (Liam storyteller). Pass --unlock-voice only if the user explicitly asks for a different voice.")
STORY = style in ("E", "F", "G")
CH = [l.strip() for l in open(os.path.join(ROOT, "narration_chunks.txt" if STORY else "narration_perf.txt")) if l.strip()]
OUT = os.path.join(HERE, f"narr_{style}")

if cmd == "gen":
    import torch, torchaudio as ta
    from chatterbox.tts import ChatterboxTTS
    import hashlib
    from huggingface_hub import snapshot_download
    m = ChatterboxTTS.from_local(snapshot_download(CB_REPO, revision=CB_REV), device="cpu")   # pinned model revision
    ref, ex, cfg = STYLES[style]
    if style == LOCKED_STYLE:
        h = hashlib.sha256(open(os.path.join(HERE, ref), "rb").read()).hexdigest()
        assert h == REF_SHA256, f"timbre reference changed ({h}) - the voice would not match previous projects"
    for sd in SEEDS:
        d = os.path.join(OUT, f"s{sd}"); os.makedirs(d, exist_ok=True)
        for k, t in enumerate(CH):
            f = os.path.join(d, f"c{k}.wav")
            if os.path.exists(f): continue
            torch.manual_seed(sd * 100 + k)
            w = m.generate(t, audio_prompt_path=os.path.join(HERE, ref), exaggeration=ex, cfg_weight=cfg, temperature=0.8)
            ta.save(f, w, m.sr); print(f"seed {sd} chunk {k}: {w.shape[-1] / m.sr:.1f}s", flush=True)
    sys.exit()

# ------------------------------------------------------------------ build
import soundfile as sf
from scipy.signal import resample_poly
from faster_whisper import WhisperModel
SR = 48000
wm = WhisperModel("small.en", device="cpu", compute_type="int8")
NUM = {"1962": "nineteen sixty two", "18": "eighteen", "18.5": "eighteen and a half", "2": "two", "5": "five", "6": "six", "liftoff": "lift off"}
def toks(t):
    t = t.lower().replace("-", " ").replace("$", "")
    out = []
    for w in re.findall(r"[a-z0-9.']+", t):
        w = w.strip(".'")
        out += NUM.get(w, w).split() if w else []
    return out
def f0range(x, sr):
    fr = int(0.04 * sr); hop = int(0.01 * sr); v = []
    for i in range(0, len(x) - fr, hop):
        s = x[i:i + fr]
        if np.sqrt((s ** 2).mean()) < 0.05: continue
        ac = np.correlate(s, s, "full")[fr - 1:]; lo, hi = int(sr / 300), int(sr / 70); k = lo + np.argmax(ac[lo:hi])
        if ac[k] > 0.5 * ac[0]: v.append(12 * np.log2(sr / k / 100))
    return np.percentile(v, 90) - np.percentile(v, 10) if len(v) > 10 else 0
def trim(x, sr, keep_head=0.06, keep_tail=0.12):
    e = np.flatnonzero(np.abs(x) > 0.03 * np.abs(x).max())
    return x[max(0, e[0] - int(keep_head * sr)): min(len(x), e[-1] + int(keep_tail * sr))]

pieces = []
for k, text in enumerate(CH):
    ref = toks(text); cands = []
    for f in sorted(glob.glob(os.path.join(OUT, "s*", f"c{k}.wav"))):
        x, sr = sf.read(f); x = x if x.ndim == 1 else x.mean(1); x = x / np.abs(x).max()
        segs, _ = wm.transcribe(resample_poly(x, 16000, sr).astype(np.float32), condition_on_previous_text=False, language="en")
        hyp = toks(" ".join(s.text for s in segs))
        errs = sum(max(i2 - i1, j2 - j1) for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, ref, hyp, autojunk=False).get_opcodes() if tag != "equal")
        rg = f0range(x, sr)
        cands.append((errs, -rg, f, x, sr))
        print(f"chunk {k} {f.split('/')[-2]}: errs {errs} pitch range {rg:4.1f} st  {len(x) / sr:4.1f}s")
    cands.sort(key=lambda c: (c[0], c[1]))
    errs, nrg, f, x, sr = cands[0]
    print(f"  -> chunk {k}: {f.split('/')[-2]} (errs {errs}, range {-nrg:.1f} st)")
    pieces.append(resample_poly(trim(x, sr), SR, sr))

# pauses: a breath between chunks, longer at the big turns (scene/act changes)
GAP = {0: 0.45, 3: 0.4, 4: 0.5, 5: 0.3, 6: 0.45, 7: 0.5} if STORY else {0: 0.75, 3: 0.6, 4: 0.85, 5: 0.5, 6: 0.75, 7: 0.85}
a = [np.zeros(int(0.25 * SR))]
for k, p in enumerate(pieces):
    a.append(p)
    if k + 1 < len(pieces): a.append(np.zeros(int(GAP.get(k, 0.32 if STORY else 0.55) * SR)))
a.append(np.zeros(int(1.6 * SR)))
a = np.concatenate(a)
print(f"narration {len(a) / SR:.1f}s")

# word times of the new read, matched to the old (target) word list
old = json.load(open(os.path.join(ROOT, "voice", "words_target.json")))
SCRIPT = " ".join(l.strip() for l in open(os.path.join(ROOT, "narration.txt")) if l.strip())
segs, _ = wm.transcribe(resample_poly(a, 16000, SR).astype(np.float32), word_timestamps=True, language="en", initial_prompt=SCRIPT)
new = [{"word": w.word.strip(), "start": w.start, "end": w.end} for s in segs for w in s.words]
norm = lambda t: re.sub(r"[^a-z0-9]", "", t.lower())
sm = difflib.SequenceMatcher(None, [norm(w["word"]) for w in old], [norm(w["word"]) for w in new], autojunk=False)
o2n = {blk.a + i: blk.b + i for blk in sm.get_matching_blocks() for i in range(blk.size)}
print(f"matched {len(o2n)}/{len(old)} words")
words = [{"word": w["word"], "start": round(new[o2n[i]]["start"], 3), "end": round(new[o2n[i]]["end"], 3)} if i in o2n else None for i, w in enumerate(old)]
for i in range(len(words)):   # fill any unmatched word by interpolation
    if words[i] is None:
        j0 = max(j for j in range(i) if words[j]) if any(words[j] for j in range(i)) else None
        prv = words[j0]["end"] if j0 is not None else 0.0
        words[i] = {"word": old[i]["word"], "start": round(prv + 0.02, 3), "end": round(prv + 0.3, 3)}

# time map anchors: every sentence start + every word a story event is cut to (story.ts EV)
ev_src = open(os.path.join(ROOT, "app", "src", "videos", "typo", "story.ts")).read()
blk = ev_src[ev_src.index("export const EV"):]; blk = blk[: blk.index("};")]
ev_t = [int(x) / 30 for x in re.findall(r"(\d{2,4})", blk)]
anchor = set()
for t in ev_t:
    j = min(range(len(old)), key=lambda i: abs(old[i]["start"] - t))
    if abs(old[j]["start"] - t) < 0.35: anchor.add(j)
for i in range(1, len(old)):
    if re.search(r"[.?!]$", old[i - 1]["word"]): anchor.add(i)
anchor.add(0)
pairs = [(0.0, 0.0)] + sorted((old[i]["start"], words[i]["start"]) for i in anchor if i in o2n and i > 0)
pairs.append((65.5, len(a) / SR))
keep = [pairs[0]]
for o, n in pairs[1:]:
    po, pn = keep[-1]
    if o - po < 0.05: continue
    s = (n - pn) / (o - po)
    if 0.7 <= s <= 2.4: keep.append((o, n))
    else: print(f"  dropped anchor old {o:.2f} -> new {n:.2f} (slope {s:.2f})")
O = [p[0] for p in keep]; N_ = [p[1] for p in keep]
print(f"{len(keep)} anchors; story 65.5 s -> video {N_[-1]:.1f} s; local stretch {min(np.diff(N_) / np.diff(O)):.2f}..{max(np.diff(N_) / np.diff(O)):.2f}")

json.dump({"o": O, "n": N_}, open(os.path.join(ROOT, "warp.json"), "w"))
with open(os.path.join(ROOT, "app", "src", "videos", "typo", "warp.ts"), "w") as f:
    f.write("// Story-time map, written by ~/typo-short/voice2/narrate.py: video frame (new, the narrator's timeline) -> story frame\n")
    f.write("// (old timeline every shot / camera / event constant in story.ts was written for).\n")
    f.write("export const WARP_O: number[] = [" + ", ".join(f"{o * 30:.2f}" for o in O) + "];\n")
    f.write("export const WARP_N: number[] = [" + ", ".join(f"{n * 30:.2f}" for n in N_) + "];\n")
vd = os.path.join(ROOT, "voice")
with tempfile.TemporaryDirectory() as d:
    sf.write(f"{d}/v.wav", a, SR, subtype="PCM_24")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{d}/v.wav", "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", str(SR), "-c:a", "pcm_s24le", os.path.join(vd, "voice.wav")], check=True)
json.dump(words, open(os.path.join(vd, "words.json"), "w"), indent=1)
print("wrote voice/voice.wav, voice/words.json, warp.json, warp.ts")
