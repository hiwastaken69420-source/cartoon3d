import glob, os, re, json, difflib, subprocess, numpy as np
from faster_whisper import WhisperModel
H = os.path.dirname(os.path.abspath(__file__))
CH = [l.strip() for l in open(os.path.join(H, "..", "narration_chunks.txt")) if l.strip()]
NUM = {"12th": "twelfth", "5": "five", "100": "a hundred"}
tok = lambda t: [NUM.get(w, w) for w in re.findall(r"[a-z0-9']+", t.lower().replace("-", " "))]
m = WhisperModel("small.en", device="cpu", compute_type="int8"); res = {}
for f in sorted(glob.glob(os.path.join(H, "takes_c", "*.mp3"))):
    k = int(re.search(r"c(\d+)_", f).group(1))
    a = np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout, np.float32)
    segs, _ = m.transcribe(a, word_timestamps=True, beam_size=5)
    ws = [w for s in segs for w in s.words]
    got = tok(" ".join(w.word for w in ws)); ref = tok(CH[k])
    r = difflib.SequenceMatcher(None, " ".join(got), " ".join(ref)).ratio()
    res[os.path.basename(f)] = {"ratio": round(r, 3), "words": [[w.word.strip(), round(w.start, 3), round(w.end, 3)] for w in ws]}
    print(os.path.basename(f), round(r, 3), " ".join(w.word.strip() for w in ws))
json.dump(res, open(os.path.join(H, "check.json"), "w"), indent=1)
