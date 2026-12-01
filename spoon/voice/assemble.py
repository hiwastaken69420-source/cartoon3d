# Place the chosen takes on the script timecodes (no squeezing) -> voice/voice.wav (48k) + voice/words.json (absolute s)
import json, os, subprocess, numpy as np, soundfile as sf
H = os.path.dirname(os.path.abspath(__file__)); SR = 48000; DUR = 60.0
PICK = {0: (2, 0.2), 1: (1, 3.6), 2: (1, 10.25), 3: (6, 13.75), 4: (3, 17.0), 5: (2, 19.8), 6: (1, 23.0),
        11: (3, 25.2), 7: (1, 32.4), 18: (4, 37.1), 8: (3, 41.65), 16: (1, 43.15), 9: (1, 46.3), 17: (2, 48.5), 10: (2, 53.6)}   # chunk: (take, start s); takes chosen for a consistent timbre (voicematch.py)
chk = json.load(open(os.path.join(H, "check.json")))
out = np.zeros(int(DUR * SR), np.float32); words = []
for k, (t, at) in sorted(PICK.items()):
    f = os.path.join(H, "takes_c", f"c{k}_t{t}.mp3")  # user picked the "Roblox" voice (sample C)
    a = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout, np.float32)
    e = np.flatnonzero(np.abs(a) > 0.02 * np.abs(a).max()); lead = max(0, e[0] - int(0.03 * SR)) / SR
    a = a[int(lead * SR):]
    i = int(at * SR); n = min(len(a), len(out) - i); out[i:i + n] += a[:n]
    for w, s, z in chk[f"c{k}_t{t}.mp3"]["words"]:
        words.append({"word": w, "start": round(at + s - lead, 3), "end": round(at + z - lead, 3), "chunk": k})
    print(k, "at", at, "ends", round(at + len(a) / SR, 2))
sf.write(os.path.join(H, "raw.wav"), out, SR)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(H, "raw.wav"), "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", str(SR), "-c:a", "pcm_s24le", os.path.join(H, "voice.wav")], check=True)
words.sort(key=lambda w: w["start"])
for i in range(len(words) - 1, 0, -1):   # whisper writes "10" ",000": one caption word
    if words[i]["word"].startswith(",") and words[i - 1]["word"].isdigit():
        words[i - 1]["word"] += words[i]["word"]; words[i - 1]["end"] = words[i]["end"]; del words[i]
for w in words:
    if w["word"].lower().lstrip("k").startswith("nights"): w["word"] = "Knights"
json.dump(words, open(os.path.join(H, "words.json"), "w"), indent=1)
