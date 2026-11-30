# Smooth the story->video time map so camera moves never jerk at anchor points: Gaussian-smooth the OFFSET
# (video - story) at frame resolution (an increasing map stays increasing), then write a dense map.
import json, os, numpy as np
from scipy.ndimage import gaussian_filter1d
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
d = json.load(open(os.path.join(ROOT, "warp.json"))); o, n = np.array(d["o"]), np.array(d["n"])
if "raw" in d: o, n = np.array(d["raw"]["o"]), np.array(d["raw"]["n"])
t = np.arange(0, o[-1] + 1e-9, 1 / 30)
off = np.interp(t, o, n) - t
sig = float(os.environ.get("SIG", "0.35")) * 30
offs = gaussian_filter1d(off, sig, mode="nearest")
offs -= offs[0] * np.exp(-t / 0.5)                 # film starts together (eased, no jump)
ns = t + offs
ns = np.maximum.accumulate(ns)
err = np.interp(o, t, ns) - n
sl = np.diff(ns) * 30
print(f"anchor error after smoothing: max {np.abs(err).max() * 30:.1f} frames (median {np.median(np.abs(err)) * 30:.1f}); stretch {sl.min():.2f}..{sl.max():.2f}")
i_ = int(np.argmax(sl)); j_ = int(np.argmin(sl)); print(f"  max stretch at story {t[i_]:.2f}s, min at {t[j_]:.2f}s")
step = 5
O, N = list(t[::step]), list(ns[::step])
if O[-1] != t[-1]: O.append(t[-1]); N.append(ns[-1])
json.dump({"o": [round(x, 4) for x in O], "n": [round(x, 4) for x in N], "raw": {"o": list(o), "n": list(n)}}, open(os.path.join(ROOT, "warp.json"), "w"))
with open(os.path.join(ROOT, "app", "src", "videos", "typo", "warp.ts"), "w") as f:
    f.write("// Story-time map (smoothed), written by ~/typo-short/voice2/narrate.py + smooth_warp.py: video frame -> story frame.\n")
    f.write("export const WARP_O: number[] = [" + ", ".join(f"{x * 30:.2f}" for x in O) + "];\n")
    f.write("export const WARP_N: number[] = [" + ", ".join(f"{x * 30:.2f}" for x in N) + "];\n")
print(f"{len(O)} map points, video length {N[-1]:.2f}s")
