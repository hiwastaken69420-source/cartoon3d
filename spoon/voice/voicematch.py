import glob, os, re, subprocess, numpy as np
from scipy.signal import stft
H = os.path.dirname(os.path.abspath(__file__)); SR = 16000
def load(f): return np.frombuffer(subprocess.run(["ffmpeg","-v","error","-i",f,"-ac","1","-ar",str(SR),"-f","f32le","-"],capture_output=True).stdout, np.float32)
mel_fb = None
def feats(a):
    global mel_fb
    fr, hop = 640, 160; f0 = []
    for i in range(0, len(a) - fr, hop):
        s = a[i:i+fr]
        if np.sqrt((s**2).mean()) < 0.03: continue
        ac = np.correlate(s, s, "full")[fr-1:]; lo, hi = SR//400, SR//70; k = lo + np.argmax(ac[lo:hi])
        if ac[k] > 0.5*ac[0]: f0.append(SR/k)
    _, _, Z = stft(a, SR, nperseg=512, noverlap=384); P = np.abs(Z)**2
    e = P.sum(0); P = P[:, e > np.percentile(e, 40)]
    fq = np.linspace(0, SR/2, P.shape[0]); cent = (P * fq[:, None]).sum(0) / P.sum(0)
    if mel_fb is None:
        m = np.linspace(0, 2595*np.log10(1+8000/700), 42); hz = 700*(10**(m/2595)-1)
        mel_fb = np.array([np.clip(np.minimum((fq-hz[i])/(hz[i+1]-hz[i]+1e-9), (hz[i+2]-fq)/(hz[i+2]-hz[i+1]+1e-9)), 0, None) for i in range(40)])
    lm = np.log(mel_fb @ P + 1e-9).mean(1); lm -= lm.mean()
    return np.median(f0), np.median(cent), lm
import ast
src = open(os.path.join(H, "assemble.py")).read(); pick = ast.literal_eval(re.search(r"PICK = (\{.*?\})", src, re.S).group(1))
F = {}
for f in sorted(glob.glob(os.path.join(H, "takes_c", "*.mp3"))): F[os.path.basename(f)] = feats(load(f))
used = [f"c{k}_t{t}.mp3" for k, (t, _) in pick.items()]
ref_set = [u for u in used if not u.startswith(("c11_", "c15_"))]
P0 = np.median([F[u][0] for u in ref_set]); C0 = np.median([F[u][1] for u in ref_set]); L0 = np.mean([F[u][2] for u in ref_set], 0)
score = lambda u: abs(np.log(F[u][0]/P0))*12 + abs(np.log(F[u][1]/C0))*6 + np.linalg.norm(F[u][2]-L0)
print(f"reference: pitch {P0:.0f} Hz, centroid {C0:.0f} Hz")
for u in sorted(F, key=lambda x: (int(x[1:].split('_')[0]), x)):
    tag = "USED" if u in used else ""
    print(f"{u:12s} pitch {F[u][0]:5.0f} cent {F[u][1]:6.0f} dist {score(u):.2f} {tag}")
