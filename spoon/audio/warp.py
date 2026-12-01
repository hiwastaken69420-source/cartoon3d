# Time map from the OLD story timeline (seconds, what the cues were written for) to the NEW one (the narrator's read).
# Identity until ~/typo-short/warp.json exists (written by voice2/narrate.py).
import os, json
import numpy as np
_P = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "warp.json")
if os.path.exists(_P):
    _d = json.load(open(_P)); _O, _N = np.array(_d["o"], float), np.array(_d["n"], float)
else:
    _O, _N = np.array([0.0, 100.0]), np.array([0.0, 100.0])
def W(t):
    t = float(t)
    if t <= _O[0]: return _N[0] + (t - _O[0])
    if t >= _O[-1]: return _N[-1] + (t - _O[-1])
    return float(np.interp(t, _O, _N))
def slope(t, d):
    return (W(t + d) - W(t)) / d if d > 0 else 1.0
DUR_NEW = W(65.5)
