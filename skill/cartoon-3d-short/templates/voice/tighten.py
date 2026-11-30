# Shorten every pause in a read to a natural breath (keeps all speech and its intonation untouched).
import sys, numpy as np, soundfile as sf
def tighten(x, sr, sent=0.22, comma=0.12, thr_db=-38, min_gap=0.16):
    fr = int(0.01 * sr); n = len(x) // fr
    rms = np.array([np.sqrt((x[i*fr:(i+1)*fr] ** 2).mean()) for i in range(n)])
    db = 20 * np.log10(rms / (rms.max() + 1e-9) + 1e-9); quiet = db < thr_db
    out, i, last = [], 0, 0
    while i < n:
        if quiet[i]:
            j = i
            while j < n and quiet[j]: j += 1
            L = (j - i) * fr / sr
            if L > min_gap and i > 0 and j < n:
                keep = sent if L > 0.45 else comma      # long gaps were sentence ends, short ones commas
                keep = min(keep, L)
                a, b = i * fr, j * fr; h = int(keep * sr / 2)
                out.append(x[last:a + h]); out.append(x[b - h:b]); last = b
            i = j
        else: i += 1
    out.append(x[last:])
    y = np.concatenate(out)
    return y
if __name__ == "__main__":
    x, sr = sf.read(sys.argv[1]); x = x if x.ndim == 1 else x.mean(1)
    y = tighten(x, sr); sf.write(sys.argv[2], y, sr); print(f"{len(x)/sr:.1f}s -> {len(y)/sr:.1f}s")
