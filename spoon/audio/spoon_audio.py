# Soundtrack for "I Got the Weakest Power: Spoon": original cue-driven fantasy score + synthesized SFX + mix.
# All sound is own synthesis (dsp / instruments / sfx_gen). Cue times are in seconds on the voice timeline.
# Writes audio/mix.wav (60 s, 48 kHz, stereo, 24-bit, -14 LUFS, <= -1.2 dBTP), stems and a preview mp3.
import os, json, subprocess, time
import numpy as np
from scipy import ndimage, signal
from dsp import (SR, TAU, ns, tt, rng, lp, hp, bp, peq, colored, smooth_noise, ramp, fades, modal, pan, st, place,
                 widen, make_ir, convolve_st, integrated, true_peak, dbg, read_wav, write_wav)
from instruments import m2f, brass, glock, vibes, pluck, pad, snare, snare_roll, cymbal, timpani, brush, triangle
from sfx_gen import clink, whoosh, oof, babble, hurrah, vox, vowel_track, boot

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
DUR = 60.0; N = ns(DUR)
log = lambda *a: print(f"[{time.strftime('%H:%M:%S')}]", *a, flush=True)
R = rng(7)

# ======================================================== instruments (extra)
def kick(vel=0.9, dur=0.45, f0=150, f1=45):
    t = tt(dur); f = f1 + (f0 - f1) * np.exp(-t / 0.035)
    ph = np.cumsum(TAU * f / SR)
    y = np.sin(ph) * np.exp(-t / 0.16) + 0.4 * lp(R.standard_normal(len(t)), 2000) * np.exp(-t / 0.004)
    return fades(y * vel, 0.0005, 0.03)

def boom(vel=1.0, dur=2.5):
    t = tt(dur); f = 32 + 70 * np.exp(-t / 0.12)
    y = np.sin(np.cumsum(TAU * f / SR)) * np.exp(-t / 0.7)
    y += lp(colored(len(t), R, 1.0), 300) * np.exp(-t / 0.5) * 0.8
    return fades(y * vel, 0.001, 0.3)

def riser(dur, f_lo=300, f_hi=6000):
    n = ns(dur); t = np.arange(n) / SR; u = t / dur
    nz = colored(n, R, 0.3); y = np.zeros(n)
    fc = f_lo * (f_hi / f_lo) ** u
    for i in range(0, n, 2048):
        seg = nz[max(0, i - 256): i + 2048 + 256]
        c = float(fc[min(n - 1, i + 1024)])
        b = bp(seg, c * 0.7, min(c * 1.4, 20000), 2)
        y[i: i + 2048] = b[(i - max(0, i - 256)): (i - max(0, i - 256)) + len(y[i: i + 2048])]
    sw = np.sin(np.cumsum(TAU * (200 + 1800 * u ** 2) / SR)) * 0.15
    return fades((y + sw) * u ** 2, 0.01, 0.02)

def thunder(dur=3.0, vel=1.0):
    t = tt(dur); n = len(t)
    crack = hp(R.standard_normal(n), 1200) * np.exp(-t / 0.05) * 0.8
    roll = lp(colored(n, R, 1.6), 600) * (np.exp(-t / 0.9) * (1 + 0.6 * smooth_noise(n, R, 6.0)))
    return fades((crack + roll * 1.4) * vel, 0.001, 0.4)

def zap(dur=0.8, vel=0.8):
    t = tt(dur); n = len(t)
    buzz = signal.sawtooth(TAU * (110 + 60 * smooth_noise(n, R, 30.0)) * t) * 0.4
    crackle = hp(R.standard_normal(n), 2500) * (R.uniform(size=n) > 0.985) * 3.0
    y = bp(buzz + crackle, 120, 7000, 2) * (0.6 + 0.4 * smooth_noise(n, R, 40.0))
    return fades(y * vel * np.exp(-t / (dur * 0.6)), 0.002, 0.08)

def shimmer(dur, density=40.0, lo=2500, hi=7500, vel=0.4):
    out = np.zeros((2, ns(dur) + ns(0.5)))
    for k in range(int(dur * density)):
        tm = R.uniform(0, dur); f = np.exp(R.uniform(np.log(lo), np.log(hi)))
        place(out, pan(glock(f, vel=R.uniform(0.2, 1.0) * vel, r=R, dur=0.5) * 0.4, R.uniform(-0.8, 0.8)), tm)
    return out

def clinks(dur, density, vel=0.5, lo=1800, hi=5200, env=None):
    out = np.zeros((2, ns(dur) + ns(0.2)))
    for k in range(int(dur * density)):
        tm = R.uniform(0, dur); g = env(tm / dur) if env else 1.0
        place(out, pan(clink(R, f0=np.exp(R.uniform(np.log(lo), np.log(hi)))) * R.uniform(0.4, 1.0) * vel * g, R.uniform(-0.9, 0.9)), tm)
    return out

def clank(vel=0.8, f0=None):
    f0 = f0 or R.uniform(300, 700)
    y = modal(0.9, [(f0, 1.0, 0.25), (f0 * 2.76, 0.6, 0.12), (f0 * 5.4, 0.35, 0.06), (f0 * 8.9, 0.2, 0.03)], R)
    t = tt(0.9); y += bp(R.standard_normal(len(t)), 800, 6000, 1) * np.exp(-t / 0.01) * 0.6
    return y * vel

def laugh(r, base, dur=1.4, rate=5.5):
    n = ns(dur); t = np.arange(n) / SR
    f0 = base * (1.25 - 0.3 * t / dur) * (1 + 0.06 * np.sin(TAU * rate * t))
    forms = vowel_track(n, [(0, "a"), (dur, "A")])
    pulse = np.clip(np.sin(np.pi * ((t * rate) % 1.0)) ** 1.5, 0, 1) * np.clip(t / 0.03, 0, 1) * np.clip((dur - t) / 0.2, 0, 1)
    y = vox(f0, forms, pulse, r, r.uniform(1.0, 1.2), tilt=1.1, breath=0.45)
    return fades(y, 0.002, 0.05)

def growl(dur=2.0):
    n = ns(dur); t = np.arange(n) / SR
    f0 = 55 * (1 + 0.15 * np.sin(np.pi * t / dur)) * (1 + 0.04 * smooth_noise(n, R, 25.0))
    forms = vowel_track(n, [(0, "o"), (dur * 0.5, "A"), (dur, "u")])
    amp = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 0.6
    y = vox(f0, forms, amp, R, 0.75, tilt=0.9, breath=0.5, fmax=3000)
    y += lp(colored(n, R, 1.2), 200) * amp * 0.6
    return fades(y, 0.01, 0.2)

def rain(dur):
    n = ns(dur); t = np.arange(n) / SR
    bed = bp(colored(n, R, 0.4), 400, 9000, 1) * 0.5 + lp(colored(n, R, 1.0), 500) * 0.3
    drops = hp(R.standard_normal(n) * (R.uniform(size=n) > 0.995), 2000) * 1.5
    return widen(bed + drops, R, 13.0, 0.8)

def fire_whoosh(dur=1.0):
    t = tt(dur); n = len(t)
    w = whoosh(dur, R, peak=0.25, f_lo=200, f_hi=1400, width=1.0, tail=0.3)
    crack = hp(R.standard_normal(n) * (R.uniform(size=n) > 0.99), 1500) * np.exp(-t / 0.6) * 2
    return w + crack + lp(colored(n, R, 1.2), 400) * np.exp(-t / 0.4) * 0.6

# ======================================================== score
CH = {"D": [50, 57, 62, 66, 69], "A": [45, 52, 57, 61, 64], "Bm": [47, 54, 59, 62, 66], "G": [43, 50, 55, 59, 62],
      "Em": [40, 47, 52, 55, 59], "F#m": [42, 49, 54, 57, 61]}
MOTIF = [(0, 74), (0.25, 78), (0.5, 81), (0.75, 83), (1.0, 81), (1.25, 78), (1.5, 76), (1.75, 74)]

def score():
    M = np.zeros((2, N + ns(4)))
    P = lambda notes, t0, d, vel=0.35, warm=900, att=0.6, rel=0.9: place(M, pad([m2f(m) for m in notes], d, vel, R, att=att, rel=rel, warm=warm), t0)
    # A: hook (0-4)
    P(CH["D"][:4], 0.0, 4.0, 0.32, 1200, att=0.05)
    for dt, m in MOTIF: place(M, pan(glock(m2f(m), 0.5, R) * 0.5, 0.2), 0.25 + dt)
    place(M, shimmer(3.0, 12, vel=0.25), 0.1)
    # B: watching (4-10): plucked arpeggios, light kick
    prog = [("D", 4.0), ("A", 5.5), ("Bm", 7.0), ("G", 8.5)]
    for name, t0 in prog:
        P(CH[name][:4], t0, 1.5, 0.22, 900, att=0.1, rel=0.4)
        for k in range(6):
            m = CH[name][1 + (k % 4)] + 12
            place(M, pan(pluck(m2f(m), 0.5, R) * 0.55, -0.3 + 0.12 * k), t0 + k * 0.25)
        for b in range(3): place(M, kick(0.45), t0 + b * 0.5)
    # C: his turn (10-12.67): swell + snare roll + riser
    P(CH["G"][:4], 10.0, 1.3, 0.3, 1500, att=0.3, rel=0.3)
    P(CH["A"][:4] + [76], 11.3, 1.37, 0.42, 2500, att=0.2, rel=0.05)
    for tm, v in snare_roll(11.0, 12.62, 0.1, 0.8, R): place(M, pan(snare(v, R, buzz=True) * 0.45, 0.1), tm)
    place(M, riser(2.6) * 0.5, 10.07)
    place(M, timpani(m2f(45), 0.7, R) * 0.6, 12.0)
    # E: rain (16-22.5): slow vibes in B minor, warmth when Maren speaks
    P(CH["Bm"][:4], 16.0, 2.8, 0.18, 600, att=1.0)
    P(CH["G"][:4], 18.8, 3.6, 0.22, 800, att=0.8)
    for tm, m in [(16.4, 71), (17.2, 74), (18.0, 73), (18.9, 71), (19.9, 74), (20.7, 78), (21.5, 76)]:
        place(M, pan(vibes(m2f(m), 0.45, R, dur=1.6) * 0.5, -0.2), tm)
    # F: training montage (22.5-32): 120 bpm build
    bars = ["D", "Bm", "G", "A", "D", "Bm", "G", "A", "D", "A"]
    for i, name in enumerate(bars):
        t0 = 22.5 + i * 0.95
        inten = 0.45 + 0.55 * i / (len(bars) - 1)
        P(CH[name][:4], t0, 0.95, 0.18 + 0.12 * inten, 1200 + 1500 * inten, att=0.05, rel=0.2)
        for b in range(4):
            tb = t0 + b * 0.2375 * 1.0
            place(M, kick(0.55 + 0.35 * inten), tb if b % 2 == 0 else tb + 0.0) if b % 2 == 0 else None
            if b % 2 == 1: place(M, pan(snare(0.45 + 0.4 * inten, R) * 0.5, 0.15), tb)
            place(M, pan(pluck(m2f(CH[name][1 + b] + 12), 0.45, R) * 0.5, -0.4), tb)
            place(M, pan(pluck(m2f(CH[name][1 + (b + 2) % 4] + 12), 0.35, R) * 0.4, 0.4), tb + 0.118)
        place(M, pan(brass(m2f(CH[name][2]), 0.3, 0.5 + 0.4 * inten, R, kind="stab") * 0.35, -0.2), t0)
        place(M, pan(brass(m2f(CH[name][3]), 0.3, 0.5 + 0.4 * inten, R, kind="stab") * 0.3, 0.2), t0)
    place(M, cymbal(0.5, R, dur=1.2) * 0.4, 29.33)
    place(M, riser(2.0, 500, 8000) * 0.5, 29.9)
    # G: the attack (32-40.7): dark drone, timpani
    P([26, 33, 38], 32.0, 8.4, 0.38, 300, att=0.8, rel=1.2)
    P([38, 41, 45], 34.5, 5.8, 0.2, 500, att=1.5, rel=1.0)
    for tm in [33.1, 34.6, 35.35, 36.2, 37.3]: place(M, timpani(m2f(38), 0.85, R) * 0.7, tm)
    for tm in [38.2, 38.7, 39.2, 39.7, 40.2]: place(M, timpani(m2f(38), 0.4, R) * 0.45, tm)
    # I: the drop (45.2-53.3): full theme, 120 bpm
    place(M, cymbal(1.0, R, dur=3.5) * 0.7, 45.2)
    drop = ["D", "D", "Bm", "Bm", "G", "G", "A", "A", "D", "D", "Bm", "Bm", "G", "A", "D", "D"]
    for i, name in enumerate(drop):
        t0 = 45.2 + i * 0.5
        P(CH[name], t0, 0.5, 0.42, 3000, att=0.02, rel=0.25)
        place(M, kick(1.0), t0)
        if i % 2 == 1: place(M, pan(snare(0.9, R) * 0.6, 0.1), t0)
        place(M, pan(snare(0.35, R, tune=1.2) * 0.25, 0.4), t0 + 0.25)
        place(M, pan(brass(m2f(CH[name][1]), 0.42, 0.95, R, kind="horn") * 0.45, -0.3), t0)
        place(M, pan(brass(m2f(CH[name][2]), 0.42, 0.95, R, kind="horn") * 0.4, 0.3), t0)
        place(M, brass(m2f(CH[name][0] - 12), 0.45, 0.9, R, kind="tuba") * 0.5, t0)
    for k, (dt, m) in enumerate(MOTIF * 2):
        place(M, pan(brass(m2f(m - 12), 0.24, 0.9, R, kind="stab") * 0.35, 0.0), 47.2 + dt + (k // 8) * 2.0)
    place(M, cymbal(1.0, R, dur=4.0) * 0.8, 50.5)
    P(CH["D"] + [74, 78], 50.6, 2.5, 0.5, 4000, att=0.05, rel=0.6)
    for tm in [50.5, 51.0, 51.5]: place(M, timpani(m2f(38), 1.0, R) * 0.9, tm)
    P(CH["G"] + [71], 51.6, 1.7, 0.4, 3000, att=0.3, rel=0.4)
    # J: ending (53.3-60): theme reprise, warm, loops into the opening
    P(CH["D"][:4], 53.2, 6.8, 0.3, 1200, att=0.8, rel=0.05)
    for dt, m in MOTIF: place(M, pan(glock(m2f(m), 0.5, R) * 0.5, 0.2), 54.3 + dt * 1.2)
    place(M, pan(glock(m2f(86), 0.8, R, dur=2.5) * 0.6, 0.0), 57.22)
    place(M, shimmer(2.5, 10, vel=0.22), 57.3)
    return M[:, :N]

# ======================================================== SFX
def sfx():
    S = np.zeros((2, N + ns(4)))
    # powers
    place(S, shimmer(0.9, 60, 2000, 9000, vel=0.7), 5.62); place(S, whoosh(0.7, R, peak=0.1, f_lo=1500, f_hi=7000) * 0.6, 5.6)
    place(S, pan(whoosh(0.9, R, peak=0.12, f_lo=120, f_hi=700, width=1.2, tail=0.4) * 1.2, -0.2), 5.98)
    place(S, boom(0.35, 1.0), 6.0)
    place(S, thunder(2.6, 1.0), 7.6); place(S, zap(1.4, 1.0), 7.62)
    # crowd roar for Riven
    for k in range(18): place(S, pan(hurrah(R, R.uniform(140, 260), R.uniform(1.0, 1.25)) * 0.35, R.uniform(-0.9, 0.9)), 7.8 + R.uniform(0, 0.6))
    for k in range(10): place(S, pan(babble(1.5, R, R.uniform(130, 240), R.uniform(1.0, 1.2), rate=6) * 0.15, R.uniform(-1, 1)), 8.2)
    # crystal glow hum rises, then the fizzle
    t = tt(2.6); hum = np.sin(np.cumsum(TAU * (220 + 200 * (t / 2.6) ** 2) / SR)) * (t / 2.6) ** 2 * 0.3
    place(S, widen(hum + 0.3 * np.sin(np.cumsum(TAU * (331 + 300 * (t / 2.6) ** 2) / SR)) * (t / 2.6) ** 2, R), 10.1)
    t = tt(0.55); fz = np.sin(np.cumsum(TAU * (900 * np.exp(-t / 0.15) + 60) / SR)) * np.exp(-t / 0.25) * 0.6
    place(S, fz + hp(R.standard_normal(len(t)) * (R.uniform(size=len(t)) > 0.97), 3000) * np.exp(-t / 0.2) * 0.6, 12.68)
    # plink
    place(S, pan(glock(m2f(96), 0.9, R, dur=0.8) * 0.8, 0.1), 13.33); place(S, clink(R, f0=3200) * 0.9, 13.33)
    # record scratch on the freeze
    t = tt(0.45); f = 300 + 1600 * np.abs(np.sin(TAU * 2.2 * t)) ; scr = bp(np.sin(np.cumsum(TAU * f / SR)) + 0.6 * R.standard_normal(len(t)), 300, 5000, 2) * np.exp(-t / 0.3)
    place(S, scr * 0.9, 13.47)
    # crowd laughs
    for k in range(16): place(S, pan(laugh(R, R.uniform(140, 280), R.uniform(1.0, 1.8)) * 0.35, R.uniform(-0.9, 0.9)), 14.2 + R.uniform(0, 1.0))
    # rain
    rn = rain(7.4); e = np.clip(np.minimum(tt(7.4) / 0.4, (7.4 - tt(7.4)) / 0.5), 0, 1); place(S, rn * e[None, :] * 0.55, 15.95)
    for k in range(5): place(S, pan(boot(R, 0.4) * 0.25, 0.4), 16.3 + k * 0.42)  # Maren's steps
    place(S, whoosh(0.5, R, peak=0.2, f_lo=300, f_hi=1500) * 0.4, 18.1)  # umbrella
    # montage: cuts, spoon clinks
    for tm in [22.5, 24.17, 25.83, 27.67, 29.33]: place(S, whoosh(0.5, R, peak=0.12, f_lo=600, f_hi=4000) * 0.5, tm - 0.05)
    place(S, clinks(1.3, 4, 0.6), 22.8); place(S, clinks(1.5, 12, 0.5), 24.3); place(S, clinks(1.7, 30, 0.4), 26.0)
    place(S, clinks(1.6, 70, 0.3), 27.8)
    place(S, clinks(2.7, 300, 0.25, env=lambda u: 0.3 + 0.7 * u), 29.33)
    place(S, whoosh(2.6, R, peak=2.2, f_lo=300, f_hi=3000, width=1.0) * 0.6, 29.4)
    # the attack
    place(S, thunder(3.5, 1.1), 32.15); place(S, thunder(3.0, 0.7), 33.4)
    t = tt(1.6); rumble = lp(colored(len(t), R, 1.5), 250) * np.sin(np.pi * t / 1.6) * 1.2; place(S, rumble, 32.8)
    place(S, growl(2.0) * 0.9, 33.6)
    place(S, pan(fire_whoosh(1.1) * 0.9, -0.4), 35.3)
    place(S, shimmer(0.7, 80, 3000, 10000, vel=0.6), 35.62); place(S, pan(whoosh(0.7, R, peak=0.15, f_lo=2000, f_hi=8000) * 0.6, 0.4), 35.6)
    place(S, zap(1.0, 1.0), 36.18); place(S, thunder(1.6, 0.5), 36.2)
    for tm in [35.85, 36.05, 36.75]: place(S, boom(0.5, 1.2), tm)
    for k, tm in enumerate([37.27, 37.47, 37.67, 37.87, 38.07, 38.27]):
        place(S, pan(clank(0.5, R.uniform(250, 500)) * 0.5, R.uniform(-0.7, 0.7)), tm + 0.35)
        place(S, pan(oof(R, ["oof", "ugh", "oh"][k % 3]) * 0.35, R.uniform(-0.6, 0.6)), tm + 0.2)
    place(S, oof(R, "ugh", base=150) * 0.5, 37.85)
    for k in range(6): place(S, pan(boot(R, 0.7) * 0.5, 0.0), 38.7 + k * 0.32)
    # "the spoon kid?!" guards laugh, then silence
    for k in range(4): place(S, pan(laugh(R, R.uniform(110, 160), 1.3) * 0.45, [-0.6, 0.6][k % 2]), 40.4 + k * 0.25)
    t = tt(3.7); wind = bp(colored(len(t), R, 0.8), 200, 1200, 1) * (0.6 + 0.4 * smooth_noise(len(t), R, 0.7)) * np.clip(np.minimum(t / 1.0, (3.7 - t) / 0.3), 0, 1)
    place(S, widen(wind * 0.12, R), 41.5)
    for tm in [43.0, 43.75]: place(S, kick(0.5, 0.4, 80, 40), tm)  # heartbeat as the hand rises
    # the drop: spoons summoned
    place(S, boom(1.0, 3.0), 45.2)
    place(S, clinks(2.2, 400, 0.22, env=lambda u: min(1, u * 3)), 45.2)
    place(S, shimmer(2.0, 80, 3000, 9000, 0.35), 45.25)
    for k in range(10): place(S, pan(whoosh(0.6, R, peak=0.3, f_lo=500, f_hi=5000) * 0.5, R.uniform(-0.8, 0.8)), 47.3 + k * 0.25)
    place(S, clinks(2.4, 500, 0.3), 48.0)
    for tm in [48.4, 48.7, 49.0, 49.25, 49.6, 49.9, 50.2]: place(S, pan(clank(0.9) * 0.7, R.uniform(-0.6, 0.6)), tm)
    # shatter
    place(S, boom(1.3, 3.5), 50.5)
    t = tt(2.5); shards = hp(R.standard_normal(len(t)), 2500) * np.exp(-t / 0.5)
    place(S, widen(shards * 0.8, R), 50.5); place(S, clinks(2.0, 250, 0.4, lo=2500, hi=8000, env=lambda u: (1 - u) ** 2), 50.52)
    place(S, clinks(1.5, 40, 0.3, env=lambda u: (1 - u)), 52.0)
    # whisper scene: soft wind; the catch
    place(S, clink(R, f0=3500) * 0.8, 57.22)
    return S[:, :N]

def sfx_light():
    """the reference's style: only a few key hits under the voice + music (user: some SFX, not a lot)"""
    S = np.zeros((2, N + ns(4)))
    place(S, shimmer(0.8, 40, 2500, 9000, vel=0.5), 5.1)                                         # light
    place(S, pan(whoosh(0.8, R, peak=0.12, f_lo=120, f_hi=700, width=1.2, tail=0.4) * 0.9, -0.2), 5.5)   # shadow
    place(S, thunder(2.0, 0.8), 7.5); place(S, zap(1.0, 0.7), 7.52)                             # lightning
    t = tt(0.55); place(S, np.sin(np.cumsum(TAU * (900 * np.exp(-t / 0.15) + 60) / SR)) * np.exp(-t / 0.25) * 0.5, 12.68)  # fizzle
    place(S, pan(glock(m2f(96), 0.9, R, dur=0.8) * 0.7, 0.1), 13.33); place(S, clink(R, f0=3200) * 0.8, 13.33)            # plink
    for k in range(8): place(S, pan(laugh(R, R.uniform(140, 260), R.uniform(1.0, 1.5)) * 0.25, R.uniform(-0.9, 0.9)), 14.85 + R.uniform(0, 0.6))
    rn = rain(7.0); e = np.clip(np.minimum(tt(7.0) / 0.5, (7.0 - tt(7.0)) / 0.6), 0, 1); place(S, rn * e[None, :] * 0.35, 16.3)
    for tm in [22.5, 25.33, 28.6, 29.33, 30.17]: place(S, whoosh(0.45, R, peak=0.12, f_lo=600, f_hi=4000) * 0.35, tm - 0.05)
    place(S, thunder(3.0, 0.9), 32.15)                                                         # the King
    place(S, pan(fire_whoosh(1.0) * 0.6, -0.4), 35.3); place(S, pan(whoosh(0.6, R, peak=0.15, f_lo=2000, f_hi=8000) * 0.5, 0.4), 35.7)
    place(S, zap(0.9, 0.7), 36.2)
    place(S, boom(1.0, 3.0), 45.92); place(S, clinks(2.0, 160, 0.18, env=lambda u: min(1, u * 3)), 45.95)  # the summon
    place(S, whoosh(1.6, R, peak=0.5, f_lo=400, f_hi=5000, width=1.0) * 0.6, 48.2)
    place(S, boom(1.1, 3.0), 52.35); t = tt(2.0); place(S, widen(hp(R.standard_normal(len(t)), 2500) * np.exp(-t / 0.4) * 0.5, R), 52.35)  # shatter
    place(S, pan(glock(m2f(98), 0.7, R, dur=1.2) * 0.6, 0.0), 57.19)                            # the catch
    return S[:, :N]

# ======================================================== mix
def limiter(x, ceil_db=-1.2, look=0.003, rel=0.08):
    c = dbg(ceil_db); n = x.shape[1]
    up = np.abs(signal.resample_poly(x, 4, 1, axis=-1)).max(0)
    pk = np.pad(up, (0, max(0, 4 * n - len(up))))[: 4 * n].reshape(n, 4).max(1)
    gr = np.minimum(1.0, c / np.maximum(pk, 1e-12))
    La = max(1, ns(look))
    g1 = ndimage.minimum_filter1d(gr, 2 * La + 1, mode="nearest")
    # release smoothing (vectorised one-pole on the gain reduction in dB)
    db = 20 * np.log10(g1); a = np.exp(-1 / (rel * SR)); out = signal.lfilter([1 - a], [1, -a], db - db.min()) + db.min()
    g = np.minimum(g1, 10 ** (np.minimum(out, 0) / 20))
    g = np.minimum(ndimage.uniform_filter1d(g, 2 * La + 1, mode="nearest"), 1.0)
    return x * g[None, :]

def main():
    x, sr = read_wav(os.path.join(ROOT, "voice", "voice.wav")); assert sr == SR
    v = np.zeros(N); vv = x.mean(0) if x.ndim > 1 else x; v[: min(N, len(vv))] = vv[:N]; v = st(v)
    vI = integrated(v); log(f"voice {vI:.2f} LUFS")
    import glob
    ext = sorted(glob.glob(os.path.join(HERE, "bgm.*")))
    if ext:   # the user's own background track replaces the synthesized score (looped / trimmed to 60 s)
        log("background music:", ext[0])
        wav = os.path.join(HERE, "_bgm48k.wav")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-stream_loop", "-1", "-i", ext[0], "-t", str(DUR), "-ac", "2", "-ar", str(SR), "-c:a", "pcm_s24le", wav], check=True)
        b, _ = read_wav(wav); M = np.zeros((2, N)); M[:, : b.shape[1]] = b[:, :N]
        # follow the story: dip during the reveal fizzle, the rain, and the silence before the drop
        g = np.ones(N); tl = np.arange(N) / SR
        for a0, a1, lvl in []:  # user: no music gap at 0:41
            g[(tl >= a0) & (tl < a1)] = lvl
        g = ndimage.uniform_filter1d(g, ns(0.12)); M *= g[None, :]
    else:
        log("score..."); M = score()
    S = sfx_light()  # user (revision 2): a few SFX like the reference, not a lot
    if not ext: ir = make_ir(1.6, 3, hf=1.3); M = 0.85 * M + 0.25 * convolve_st(M, ir)[:, :N]
    # speech envelope for ducking
    words = json.load(open(os.path.join(ROOT, "voice", "words.json")))
    duck = np.zeros(N)
    for w in words: duck[ns(max(0, w["start"] - 0.15)): ns(w["end"] + 0.25)] = 1
    duck = ndimage.uniform_filter1d(duck, ns(0.25))
    M = M * dbg(vI - 9.0 - integrated(M)); S = S * dbg(vI - 13.0 - integrated(S))
    M = M * (1 - duck * (1 - dbg(-5)))[None, :]; S = S * (1 - duck * (1 - dbg(-2)))[None, :]
    mix = v + M + S
    mix *= dbg(-14.0 - integrated(mix)); mix = limiter(mix); mix *= dbg(-14.0 - integrated(mix)); mix = limiter(mix)
    e = np.ones(N); e[-ns(0.05):] = np.linspace(1, 0.4, ns(0.05)); e[:ns(0.01)] = np.linspace(0, 1, ns(0.01))
    mix *= e[None, :]
    log(f"mix {integrated(mix):.2f} LUFS, true peak {true_peak(mix):.2f} dBTP")
    write_wav(os.path.join(HERE, "mix.wav"), mix); write_wav(os.path.join(HERE, "stem_music.wav"), M); write_wav(os.path.join(HERE, "stem_sfx.wav"), S)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(HERE, "mix.wav"), "-b:a", "192k", os.path.join(HERE, "soundtrack_preview.mp3")], check=True)
    log("done")

if __name__ == "__main__":
    main()
