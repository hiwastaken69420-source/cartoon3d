# Final mix: voice (gain only) + original score (ducked -3 dB under speech, bed at voice -10 LU = the "+3 dB music"
# standard) + synthesized SFX stem (-6 dB: integrated voice -6 LU before the duck) -> -14 LUFS, <= -1 dBTP,
# exactly 65.500 s / 48 kHz / stereo / 24-bit. Writes mix.wav, stems and cues.md.
import os, json, time
import numpy as np
from scipy import ndimage, signal
from dsp import SR, ns, st, dbg, read_wav, write_wav, integrated, true_peak, fades
import music, sfx

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
import warp as _warp
DUR = _warp.DUR_NEW
N = ns(DUR)
TARGET = -14.0
CEIL = -1.2
MUSIC_LU, SFX_LU, DUCK = -10.0, -6.0, -3.0


def log(*a):
    print(f"[{time.strftime('%H:%M:%S')}]", *a, flush=True)


def lufs(x):
    v = integrated(x)
    return v if np.isfinite(v) else -99.0


def limiter(x, ceil_db=CEIL, look=0.003, rel=0.08):
    c = dbg(ceil_db)
    n = x.shape[1]
    up = np.abs(signal.resample_poly(x, 4, 1, axis=-1)).max(0)
    pk = np.pad(up, (0, max(0, 4 * n - len(up))))[: 4 * n].reshape(n, 4).max(1)
    gr = np.minimum(1.0, c / np.maximum(pk, 1e-12))
    La = max(1, ns(look))
    g1 = ndimage.minimum_filter1d(gr, 2 * La + 1, mode="nearest")
    g2 = g1.copy()
    idx = np.flatnonzero(g1 < 1.0)
    if len(idx):
        kr = 1 - np.exp(-1 / (rel * SR))
        gap = ns(rel * 8)
        brk = np.flatnonzero(np.diff(idx) > gap)
        starts = np.concatenate([[idx[0]], idx[brk + 1]]); ends = np.concatenate([idx[brk], [idx[-1]]])
        for a, b_ in zip(starts, ends):
            e = min(n, b_ + gap); seg = g1[a:e]; out = np.empty(len(seg)); g = 1.0
            for k in range(len(seg)):
                g = min(seg[k], g + (1 - g) * kr); out[k] = g
            g2[a:e] = out
    g3 = np.minimum(ndimage.uniform_filter1d(g2, 2 * La + 1, mode="nearest"), 1.0)
    return x * g3[None, :], g3


def main():
    x, sr = read_wav(os.path.join(ROOT, "voice", "voice.wav"))
    assert sr == SR, sr
    v = np.zeros(N); vv = x.mean(0) if x.ndim > 1 else x; v[: min(N, len(vv))] = vv[:N]
    v = st(v)
    words = json.load(open(os.path.join(ROOT, "voice", "words.json")))
    vI = lufs(v)
    log(f"voice {vI:.2f} LUFS")
    m = music.render(); log(f"music raw {lufs(m):.2f}")
    s = sfx.render(); log(f"sfx raw {lufs(s):.2f}")
    # duck the music under speech (key = word timings)
    ctrl = 1000; nc = int(DUR * ctrl) + 2; va = np.zeros(nc)
    spans = []
    for w in words:
        a, b = w["start"], w["end"]
        if spans and a - spans[-1][1] < 0.3: spans[-1][1] = b
        else: spans.append([a, b])
    for a, b in spans: va[max(0, int((a - 0.08) * ctrl)): int((b + 0.12) * ctrl)] = 1
    env = np.zeros(nc); e = 0.0; ka, kr = 1 - np.exp(-1 / (0.07 * ctrl)), 1 - np.exp(-1 / (0.45 * ctrl))
    for i in range(nc): e += (va[i] - e) * (ka if va[i] > e else kr); env[i] = e
    duck = dbg(np.interp(np.arange(N) / SR, np.arange(nc) / ctrl, DUCK * env))
    # per-section levels: music bed at voice -10 LU (before the duck), SFX kept between voice -16 and voice -5 LU
    # (the two explosions and the hook keep their full size; the limiter takes their peaks)
    SECS = [("hook", 0, 4.37), ("cape", 4.37, 14.5), ("launch", 14.5, 20.6), ("ctrl", 20.6, 23.7), ("boom", 23.7, 24.5), ("lucky", 24.5, 29.3),
            ("cause", 29.3, 34.3), ("bar", 34.3, 40.1), ("car", 40.1, 43.1), ("fight", 43.1, 49.2), ("nasa", 49.2, 51.3), ("launch2", 51.3, 53.7),
            ("space", 53.7, 56.5), ("writer", 56.5, 60.2), ("end", 60.2, DUR)]
    SECS = [(n_, _warp.W(a_), _warp.W(b_) if b_ < 65 else DUR) for n_, a_, b_ in SECS]
    gm_c, gs_c = np.zeros(N), np.zeros(N)
    t = np.arange(N) / SR
    for name, a_, b_ in SECS:
        sl = slice(ns(a_), ns(b_))
        Lv, Lm, Ls = lufs(v[:, sl]), lufs(m[:, sl]), lufs(s[:, sl])
        gm_c[sl] = np.clip(Lv + MUSIC_LU - Lm, -30, 30) if Lm > -60 else 0.0
        lo, hi = (Lv - 30, Lv - 3) if name in ("hook", "boom") else (Lv - 16, Lv - 9) if name == "launch" else (Lv - 16, Lv - 5)   # launch roar sits under the voice
        gs_c[sl] = (np.clip(Ls, lo, hi) - Ls) if Ls > -60 else 0.0
        log(f"{name:8s} voice {Lv:6.1f}  music {Lm:6.1f} -> {Lm + gm_c[sl][0]:6.1f}  sfx {Ls:6.1f} -> {Ls + gs_c[sl][0]:6.1f}")
    sm = lambda c: ndimage.uniform_filter1d(c, ns(0.25), mode="nearest")
    gm = m * dbg(sm(gm_c))[None, :] * duck[None, :]
    gs = s * dbg(sm(gs_c))[None, :]
    mix0 = v + gm + gs
    G = TARGET - lufs(mix0)
    for it in range(6):
        y, g3 = limiter(mix0 * dbg(G))
        L = lufs(y)
        log(f"master {it}: gain {G:+.2f} -> {L:.2f} LUFS, TP {true_peak(y):.2f}, max GR {-20 * np.log10(g3.min()):.2f} dB")
        if abs(L - TARGET) < 0.05: break
        G += TARGET - L
    y = fades(y, 0.001, 0.25)
    write_wav(os.path.join(HERE, "mix.wav"), y)
    for name, z in [("voice", v), ("music", gm), ("sfx", gs)]: write_wav(os.path.join(HERE, f"stem_{name}.wav"), z * dbg(G))
    with open(os.path.join(HERE, "cues.md"), "w") as f:
        f.write(f"# Sound cues\n\nIntegrated {lufs(y):.1f} LUFS, true peak {true_peak(y):.1f} dBTP. Voice {lufs(v * dbg(G)):.1f}, music {lufs(gm * dbg(G)):.1f}, sfx {lufs(gs * dbg(G)):.1f} LUFS.\n\n")
        f.write("| time s | frame | cue |\n|---|---|---|\n")
        for t, what in sorted(sfx.EVENTS): f.write(f"| {t:.2f} | {round(t * 30)} | {what} |\n")
    log("wrote mix.wav", y.shape, f"{y.shape[1] / SR:.3f} s")


if __name__ == "__main__":
    main()
