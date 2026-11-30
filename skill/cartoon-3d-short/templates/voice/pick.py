# Pick the best take per paragraph: word-perfect (whisper WITHOUT a script prompt, so stutters/repeats show up) and
# the closest fit to that paragraph's slot on the locked picture timeline. Writes voice2/full_best/p<k>.wav.
import os, re, json, glob, shutil, difflib
import numpy as np, soundfile as sf
from scipy.signal import resample_poly
from faster_whisper import WhisperModel

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
paras = [l.strip() for l in open(os.path.join(ROOT, "narration.txt")) if l.strip()]
tgt = json.load(open(os.path.join(ROOT, "voice", "words_target.json")))
NUM = {"1962": "nineteen sixty two", "18": "eighteen", "2": "two", "5": "five", "6": "six"}
def toks(t):
    t = t.lower().replace("-", " ")
    out = []
    for w in re.findall(r"[a-z0-9.']+", t):
        w = w.strip(".'")
        if w in NUM: out += NUM[w].split()
        elif w: out.append(w)
    return out
# paragraph slots on the target timeline (start of its first word -> start of the next paragraph)
nrm = lambda w: re.sub(r"[^a-z0-9]", "", w.lower())
starts, j = [], 0
for p_ in paras:                                  # locate each paragraph's first two words on the target timeline
    w0, w1 = [nrm(w) for w in p_.split()[:2]]
    w1 = {"nineteen": "1962"}.get(w1, w1)
    while not (nrm(tgt[j]["word"]) == w0 and nrm(tgt[j + 1]["word"]).startswith(w1[:3])): j += 1
    starts.append(j); j += 1
starts.append(len(tgt))
slot = []
for k in range(len(paras)):
    a = tgt[starts[k]]["start"]; b = tgt[starts[k + 1]]["start"] if k + 1 < len(paras) else 65.2
    slot.append(b - a)
wm = WhisperModel("small.en", device="cpu", compute_type="int8")
dirs = sorted(glob.glob(os.path.join(HERE, "full_cb_am_liam*")))
out = os.path.join(HERE, "full_best"); os.makedirs(out, exist_ok=True)
for k, text in enumerate(paras):
    ref = toks(text); best = None
    for d in dirs:
        f = os.path.join(d, f"p{k}.wav")
        if not os.path.exists(f): continue
        x, sr = sf.read(f); x = x if x.ndim == 1 else x.mean(1)
        segs, _ = wm.transcribe(resample_poly(x, 16000, sr).astype(np.float32), condition_on_previous_text=False, language="en")
        hyp = toks(" ".join(s.text for s in segs))
        errs = sum(max(i2 - i1, j2 - j1) for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, ref, hyp, autojunk=False).get_opcodes() if tag != "equal")
        # speech length without the leading/trailing silence
        e = np.abs(x) > 0.02 * np.abs(x).max(); idx = np.flatnonzero(e); dur = (idx[-1] - idx[0]) / sr if len(idx) else 0
        over = dur - (slot[k] - 0.25)
        score = errs * 100 + max(0, over) * 3 + abs(over) * 0.3
        print(f"p{k} {os.path.basename(d):24s} errs {errs}  speech {dur:5.2f}s  slot {slot[k]:5.2f}s  score {score:6.2f}  | {' '.join(hyp)[:70]}")
        if best is None or score < best[0]: best = (score, f, errs)
    print(f"  -> p{k}: {os.path.basename(os.path.dirname(best[1]))} (errs {best[2]})")
    shutil.copy(best[1], os.path.join(out, f"p{k}.wav"))
