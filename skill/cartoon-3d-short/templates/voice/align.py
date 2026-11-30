# Fit a new narration onto the LOCKED picture: every phrase of the new voice starts exactly where the same phrase
# started in the old voice (voice/words.json drives story.ts), squeezed with pitch-preserving atempo only if it would
# run into the next phrase. Writes voice/voice.wav + voice/words.json (old ones backed up as *_piper.*).
# usage: python -I align.py <dir with p0.wav..pN.wav>
import sys, os, json, re, shutil, subprocess, tempfile, difflib
import numpy as np, soundfile as sf
from scipy.signal import resample_poly
from faster_whisper import WhisperModel

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
SR = 48000; DUR = 65.5
src = sys.argv[1]
# target timeline = the Piper word times (the picture is cut to them), with script edits patched in (words_target.json)
old = json.load(open(os.path.join(ROOT, "voice", "words_target.json")))
SCRIPT = " ".join(l.strip() for l in open(os.path.join(ROOT, "narration.txt")) if l.strip())

# 1. concatenate paragraphs (natural 0.45 s gaps), 48 kHz mono
parts = []
k = 0
while os.path.exists(f"{src}/p{k}.wav"):
    x, sr = sf.read(f"{src}/p{k}.wav"); x = x if x.ndim == 1 else x.mean(1)
    parts += [resample_poly(x, SR, sr), np.zeros(int(0.12 * SR))]; k += 1   # takes already carry their own head/tail silence
a = np.concatenate(parts).astype(np.float64)
PRE = float(os.environ.get("PRE", "1.0"))   # gentle global tempo first (pitch kept), so few phrases need a squeeze
if PRE != 1.0:
    with tempfile.TemporaryDirectory() as d:
        sf.write(f"{d}/i.wav", a, SR); subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{d}/i.wav", "-af", f"atempo={PRE}", f"{d}/o.wav"], check=True)
        a = sf.read(f"{d}/o.wav")[0]
print(f"{k} paragraphs, {len(a) / SR:.1f} s raw (old {old[-1]['end']:.1f} s)")

# 2. word timings of the new read
wm = WhisperModel("small.en", device="cpu", compute_type="int8")
segs, _ = wm.transcribe(resample_poly(a, 16000, SR).astype(np.float32), word_timestamps=True, language="en", initial_prompt=SCRIPT)
new = [{"word": w.word.strip(), "start": w.start, "end": w.end} for s in segs for w in s.words]
norm = lambda t: re.sub(r"[^a-z0-9]", "", t.lower())
sm = difflib.SequenceMatcher(None, [norm(w["word"]) for w in old], [norm(w["word"]) for w in new], autojunk=False)
o2n = {}
for blk in sm.get_matching_blocks():
    for i in range(blk.size): o2n[blk.a + i] = blk.b + i
print(f"matched {len(o2n)}/{len(old)} old words; new transcript has {len(new)} words")
miss = [old[i]["word"] for i in range(len(old)) if i not in o2n]
if miss: print("unmatched old words:", miss)

# 3. phrases on the OLD timeline: break at pauses >= .22 s, punctuation, capitalised sentence starts, and before every
#    word an on-screen event is cut to (story.ts EV frames), so those land on their words
ev_src = open(os.path.join(ROOT, "app", "src", "videos", "typo", "story.ts")).read()
ev_block = ev_src[ev_src.index("export const EV"):]; ev_block = ev_block[: ev_block.index("};")]
ev_t = [int(x) / 30 for x in re.findall(r":\s*(\d{2,4})", ev_block)] + [int(x) / 30 for x in re.findall(r"(\d{3,4})(?=[,\]])", ev_block)]
anchor = set()
for t in ev_t:
    j = min(range(len(old)), key=lambda i: abs(old[i]["start"] - t))
    if abs(old[j]["start"] - t) < 0.35: anchor.add(j)
phr, cur = [], [0]
for i in range(1, len(old)):
    w0, w1 = old[i - 1]["word"], old[i]["word"]
    ends_new = (i - 1) in o2n and re.search(r"[.?!]$", new[o2n[i - 1]]["word"])
    if old[i]["start"] - old[i - 1]["end"] >= 0.3 or re.search(r"[.?!]$", w0) or ends_new or i in anchor:
        phr.append(cur); cur = []
    cur.append(i)
phr.append(cur)
print(f"{len(anchor)} event anchors")
TOL = 0.2   # a phrase may start up to this late when the one before it needs the room

def nspan(ix):
    m = [o2n[i] for i in ix if i in o2n]
    return (new[min(m)]["start"], new[max(m)]["end"]) if m else None

def atempo(seg, f):
    with tempfile.TemporaryDirectory() as d:
        sf.write(f"{d}/i.wav", seg, SR)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{d}/i.wav", "-af", f"atempo={f:.4f}", f"{d}/o.wav"], check=True)
        return sf.read(f"{d}/o.wav")[0]

out = np.zeros(int(DUR * SR)); words = []; worst = 1.0; late = []
spans = [nspan(ix) for ix in phr]
fr = int(0.01 * SR); env = np.sqrt(np.convolve(a ** 2, np.ones(fr) / fr, "same"))
def quiet(t0, t1):   # quietest 10 ms point between two times (cut there: never clips a word tail, never repeats one)
    i0, i1 = int(max(0, t0) * SR), int(min(len(a) / SR, t1) * SR)
    return (i0 + int(np.argmin(env[i0:i1]))) / SR if i1 > i0 + fr else (t0 + t1) / 2
cuts = []
for p in range(len(phr) + 1):
    if p == 0:   # first word starts the film: cut 40 ms before the real speech onset (whisper's start can be early)
        on = np.flatnonzero(env[: int((spans[0][0] + 0.6) * SR)] > 0.04 * env.max()); cuts.append(max(0.0, (on[0] / SR if len(on) else spans[0][0]) - 0.04)); continue
    if p == len(phr): cuts.append(min(len(a) / SR, spans[-1][1] + 0.35)); continue
    pe, ns = spans[p - 1][1], spans[p][0]
    cuts.append(quiet(pe + 0.03, ns - 0.01) if ns - pe > 0.05 else (pe + ns) / 2)
RELAX = {i for i, w in enumerate(old) if w['word'] == 'In' and 4 < w['start'] < 5}   # 'In July' may trail the cut after the hook
LATE = lambda q: 0.4 if phr[q][0] in RELAX else 0.12 if phr[q][0] in anchor else 0.3      # how late a phrase may start
prev_out = 0.0
for p, ix in enumerate(phr):
    ns_, ne_ = spans[p]
    s0, s1 = cuts[p], cuts[p + 1]
    seg = a[int(s0 * SR): int(s1 * SR)].copy()
    tail = re.search(r"[.?!]$", old[phr[p - 1][-1]]["word"]) if p else None
    gap = 0.0                                                  # cuts sit mid-pause, so each segment carries its own breath
    want = old[ix[0]]["start"] - (ns_ - s0)
    T = max(want, prev_out + gap, 0.0)
    if T > want + 0.01:   # running late: eat this phrase's own leading silence first (keep 60 ms before the speech onset)
        thr = 0.04 * env.max(); i0s, i1s = int(s0 * SR), int(min(s1, ns_ + 0.3) * SR)
        on = np.flatnonzero(env[i0s:i1s] > thr); onset = s0 + (on[0] / SR if len(on) else 0.0)
        trim = min(T - want, max(0.0, onset - s0 - 0.06))
        if trim > 0: seg = seg[int(trim * SR):]; s0 += trim; want += trim
    if T - want > LATE(p): T = max(want + LATE(p), prev_out)   # never later than allowed (only a squeeze before could have prevented it)
    late.append(T - want)
    nxt_old = old[phr[p + 1][0]]["start"] - min(0.06, spans[p + 1][0] - cuts[p + 1]) + LATE(p + 1) if p + 1 < len(phr) else DUR - 0.3   # the next lead silence gets trimmed if needed
    room = max(nxt_old - T, 0.05); f = 1.0
    if len(seg) / SR > room:   # too long: drop trailing silence first (keep 110 ms after the last sound)
        on = np.flatnonzero(np.abs(seg) > 0.04 * np.abs(a).max())
        if len(on): keep = max(room, (on[-1] / SR) + 0.11); seg = seg[: int(min(len(seg) / SR, keep) * SR)]
    if len(seg) / SR > room:
        f = min(1.18, (len(seg) / SR) / room); seg = atempo(seg, f); worst = max(worst, f)
    if f > 1.08 or T - want > 0.2: print(f"  phrase {p:2d} @{old[ix[0]]['start']:5.2f}s '{' '.join(old[i]['word'] for i in ix)[:40]}' squeeze x{f:.2f} late {T - want:+.2f}s")
    fl = int(0.008 * SR); seg[:fl] *= np.linspace(0, 1, fl); seg[-fl:] *= np.linspace(1, 0, fl)
    i0 = int(T * SR); n = min(len(seg), len(out) - i0); out[i0: i0 + n] += seg[:n]
    prev_out = T + len(seg) / SR
    for i in ix:
        if i in o2n:
            w = new[o2n[i]]
            words.append({"word": old[i]["word"], "start": round(T + (w["start"] - s0) / f, 3), "end": round(T + (w["end"] - s0) / f, 3)})
        else:
            words.append(dict(old[i]))
print(f"{len(phr)} phrases placed, worst squeeze x{worst:.2f}")
print("new transcript:", " ".join(w["word"] for w in new))

# 4. loudness like the old voice, write, back up the Piper versions once
vd = os.path.join(ROOT, "voice")
for n_ in ("voice.wav", "words.json"):
    b = os.path.join(vd, n_.replace(".", "_piper."))
    if not os.path.exists(b): shutil.copy(os.path.join(vd, n_), b)
with tempfile.TemporaryDirectory() as d:
    sf.write(f"{d}/v.wav", out, SR, subtype="PCM_24")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{d}/v.wav", "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", str(SR), "-c:a", "pcm_s24le", os.path.join(vd, "voice.wav")], check=True)
json.dump(words, open(os.path.join(vd, "words.json"), "w"), indent=1)
drift = [abs(w["start"] - o["start"]) for w, o in zip(words, old)]
big = sorted(((d, o["word"], o["start"]) for d, o in zip(drift, old)), reverse=True)[:8]
ad = [drift[i] for i in sorted(anchor)]; print(f"event-word drift: max {max(ad) * 1000:.0f} ms over {len(ad)} anchors"); print("largest drifts:", [(round(d, 2), w, t) for d, w, t in big])
print(f"word start drift vs picture: median {np.median(drift) * 1000:.0f} ms, p90 {np.percentile(drift, 90) * 1000:.0f} ms, max {max(drift) * 1000:.0f} ms")
