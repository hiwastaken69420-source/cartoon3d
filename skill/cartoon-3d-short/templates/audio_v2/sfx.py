# Synthesized sound effects for the typo short, every event on its picture frame (story.ts EV / shot table).
import numpy as np
from dsp import SR, ns, tt, rng, lp, hp, bp, colored, smooth_noise, fades, pan, st, place, widen, modal, make_ir, convolve_st, dbg
import sfx_gen as G

import warp as _warp
DUR = _warp.DUR_NEW
N = ns(DUR)
FPS = 30
fr = lambda f: _warp.W(f / FPS)
R = rng(722)
EVENTS: list[tuple[float, str]] = []


def add(buf, x, t, gain=1.0, p=0.0, what=""):
    x = np.asarray(x); L = x.shape[-1] / SR
    k = _warp.slope(t, L) if L > 1.0 else 1.0
    if abs(k - 1) > 0.03:   # sustained bed (roar, ambience, hum): stretch with the picture
        from scipy.signal import resample
        x = resample(x, int(x.shape[-1] * k), axis=-1)
    y = pan(x, p) if x.ndim == 1 else st(x)
    place(buf, y * gain, t)
    if what:
        EVENTS.append((t, what))


# ---------------------------------------------------------------- generators
def rumble(dur, level=1.0, bright=900, crackle=0.3):
    """rocket engine roar, ear-friendly: warm brown-noise body + soft low-mid band, sparse crackle kept under ~2 kHz,
    everything above 3 kHz rolled off, gentle saturation on the peaks, eased in and out (no hiss, no sudden onset)"""
    n = ns(dur)
    body = lp(colored(n, R, 1.6), 240, 2) * 3.0
    mid = bp(colored(n, R, 1.0), 150, min(bright, 850), 2) * 1.0   # the phone-speaker-audible growl
    cr = bp(R.standard_normal(n) * (R.uniform(size=n) < 0.003) * 6, 300, 2000, 2) * crackle * 0.3
    wob = 1 + 0.12 * smooth_noise(n, R, 3.0)
    y = lp((body + mid + cr) * wob * level, 3500, 2)
    pk = np.abs(y).max() + 1e-9
    y = np.tanh(y / pk * 1.2) / np.tanh(1.2) * pk
    return widen(fades(y, min(0.25, dur / 4), min(0.5, dur / 3)), R, 9, 0.8)


def boom(big=1.0):
    dur = 3.2
    t = tt(dur)
    sub = np.sin(2 * np.pi * (48 * np.exp(-t / 0.8) + 28) * t) * np.exp(-t / 0.55) * 1.4
    nz = lp(colored(len(t), R, 1.0), 2500, 2) * np.exp(-t / 0.35) * 1.6
    crack = hp(R.standard_normal(len(t)), 1200) * np.exp(-t / 0.03) * 0.9
    tail = lp(colored(len(t), R, 1.8), 400, 2) * np.exp(-t / 1.1) * 1.2
    y = (sub + nz + crack + tail) * big
    return widen(fades(y, 0.001, 0.4), R, 14, 1.0)


def debris_tinkle(dur):
    out = np.zeros(ns(dur))
    for k in range(10):
        c = G.clink(R, R.uniform(1800, 4200), 0.15, 0.6) * R.uniform(0.2, 0.6)
        i = ns(R.uniform(0.2, dur - 0.3)); out[i:i + len(c)] += c[: len(out) - i]
    return out


def falling_whistle(dur, f0=1800, f1=500, level=0.25):
    t = tt(dur)
    f = f0 * (f1 / f0) ** (t / dur)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return fades(np.sin(ph) * level * np.minimum(1, t / 0.1) * (0.6 + 0.4 * np.sin(2 * np.pi * 5 * t)), 0.01, 0.2)


def blip(f=1400, dur=0.09, level=0.25):
    t = tt(dur)
    return fades(np.sin(2 * np.pi * f * t) * np.exp(-t / 0.05) * level, 0.002, 0.02)


def click(level=0.6, f=2600):
    t = tt(0.06)
    return (hp(R.standard_normal(len(t)), 1500) * np.exp(-t / 0.004) + np.sin(2 * np.pi * f * t) * np.exp(-t / 0.01) * 0.3) * level


def thunk(level=0.8, f=90):
    t = tt(0.4)
    return (np.sin(2 * np.pi * f * t) * np.exp(-t / 0.08) + lp(R.standard_normal(len(t)), 900) * np.exp(-t / 0.02) * 0.6) * level


def scribble(dur, level=0.2):
    n = ns(dur)
    t = np.arange(n) / SR
    strokes = np.clip(np.sin(2 * np.pi * 3.2 * t + 2 * smooth_noise(n, R, 2.0)), 0, 1) ** 0.6
    return bp(R.standard_normal(n), 2500, 7000, 2) * strokes * level


def squeal(dur=0.35, f0=1700, level=0.25):
    t = tt(dur)
    f = f0 * (1 + 0.06 * np.sin(2 * np.pi * 9 * t))
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.5 * np.sin(2 * np.pi * np.cumsum(f * 2.01) / SR)
    y = y * 0.4 + bp(R.standard_normal(len(t)), f0 * 0.8, f0 * 1.5, 2) * 0.6
    return fades(y * level * np.exp(-t / 0.2), 0.005, 0.08)


def engine_putt(dur, level=0.3):
    n = ns(dur)
    t = np.arange(n) / SR
    rate = 22
    y = lp(R.standard_normal(n), 300, 2) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * rate * t))) * 2.0
    return fades(y * level, 0.1, 0.2)


def zap(dur=0.45, level=0.5):
    t = tt(dur)
    y = hp(R.standard_normal(len(t)), 2000) * (R.uniform(size=len(t)) < 0.15) * 2.0
    y += np.sin(2 * np.pi * (120 + 60 * np.sin(2 * np.pi * 30 * t)) * t) * 0.5
    return fades(y * np.exp(-t / 0.18) * level, 0.002, 0.05)


def pop(level=0.5, f=500):
    t = tt(0.15)
    f_ = f * (1 + 2 * np.exp(-t / 0.01))
    return fades(np.sin(2 * np.pi * np.cumsum(f_) / SR) * np.exp(-t / 0.035) * level, 0.0005, 0.03)


def type_clack(level=0.4):
    t = tt(0.09)
    return (hp(R.standard_normal(len(t)), 900) * np.exp(-t / 0.008) + np.sin(2 * np.pi * 180 * t) * np.exp(-t / 0.02) * 0.5) * level


def bell(level=0.35):
    return modal(1.6, [(2093, 1.0, 1.0), (2093 * 2.76, 0.3, 0.3), (2093 * 5.4, 0.1, 0.1)], R) * level


def murmur(dur, voices=6, level=0.4):
    out = np.zeros((2, ns(dur)))
    for v in range(voices):
        base, scale = (R.uniform(95, 140), 1.0) if v % 2 else (R.uniform(170, 230), 1.12)
        y = G.babble(dur, R, base, scale, R.uniform(3.6, 4.6), R.uniform(0.5, 0.75), fmax=3200)
        out += pan(lp(y, 3000, 1) * R.uniform(0.4, 1.0), R.uniform(-0.8, 0.8))
    return fades(out * level, 0.3, 0.5)


def cheer(dur, level=0.8):
    out = np.zeros((2, ns(dur)))
    t = np.arange(out.shape[1]) / SR
    for v in range(18):
        base = R.uniform(105, 160) if v % 2 else R.uniform(180, 250)
        h = G.hurrah(R, base * R.uniform(0.97, 1.05), 1.0 if v % 2 else 1.15)
        place(out, pan(lp(h, 4000, 1) * R.uniform(0.35, 1.0), R.uniform(-0.9, 0.9)), R.uniform(0.1, 1.2))
    env = np.interp(t, [0, 0.3, 1.0, dur - 0.8, dur], [0.0, 0.6, 1.0, 0.7, 0.0])
    out += G.applause(dur, R, 30, env) * 0.8
    return out * level


def ocean(dur, level=0.35):
    n = ns(dur)
    t = np.arange(n) / SR
    swell = 0.55 + 0.45 * np.sin(2 * np.pi * t / 5.5) ** 2
    return widen(lp(colored(n, R, 0.9), 1400, 1) * swell * level, R, 13, 1.0)


def room_tone(dur, level=0.06):
    n = ns(dur)
    t = np.arange(n) / SR
    return st((lp(colored(n, R, 1.2), 500, 2) + 0.15 * np.sin(2 * np.pi * 60 * t)) * level)


# ---------------------------------------------------------------- the cue list
def render():
    out = np.zeros((2, N))
    w = lambda d: G.whoosh(d, R, d * 0.6, 400, 3000, 0.9, 0.18, 0.2)
    # hook: climbing roar, boom, the bar whooshes at the lens, flash zing
    add(out, rumble(1.7, 0.35), 0.0, what="rocket roar (hook)")
    add(out, boom(1.0), fr(49), what="EXPLOSION 1 (\"blew up\")")
    add(out, debris_tinkle(2.0), fr(55), 0.5, 0.3, "debris")
    add(out, G.whoosh(1.4, R, 1.2, 300, 3800, 0.9, 0.12, 0.3), fr(92), 0.9, what="bar flies at the lens")
    add(out, G.whoosh(0.5, R, 0.25, 600, 5000, 0.9, 0.08, 0.4), fr(122), 0.7, what="flash zing")
    # the Cape: ocean, breeze, gulls, crowd murmur by the pad
    add(out, ocean(10.2, 0.3), fr(131), what="ocean + breeze (pad)")
    add(out, G.breeze(10.2, R, 0.6, 0.15, 900), fr(131), 0.6)
    add(out, G.bird_chirps(4.0, R, 0.3, "sparrow") * 0.05, fr(131), 1.0, -0.4, "birds")
    add(out, murmur(5.5, 5, 0.25), fr(275), what="engineers murmur")
    add(out, G.whoosh(0.8, R, 0.4, 2500, 7000, 0.6, 0.1, 0.6) * 0.5, fr(316), 0.6, 0.3, "rocket glint shimmer")
    for k in range(3):
        add(out, scribble(0.22, 0.25), fr(368 + 9 * k), 1.0, 0.25, "clipboard tick" if k == 0 else "")
    add(out, blip(700, 0.25, 0.12), fr(EV_ALMOST := 410), what="'Almost' gulp")
    # liftoff
    add(out, rumble(1.0, 0.6, 1200, 0.8), fr(436), what="ignition")
    add(out, boom(0.5), fr(436))
    add(out, rumble(2.2, 1.0, 1400, 1.0), fr(442), what="LIFTOFF roar")
    # climb, wobble, swerve
    add(out, rumble(4.2, 0.6, 1000, 0.4), fr(463), what="climb roar")
    add(out, G.breeze(4.2, R, 1.0, 0.3, 1400), fr(463), 0.5)
    add(out, falling_whistle(0.9, 900, 700, 0.12), fr(512), what="wobble whine")
    add(out, w(1.0), fr(540), 1.0, 0.5, "SWERVE whoosh")
    add(out, w(1.2), fr(578), 0.8, -0.4, "turning away whoosh")
    # control room
    add(out, room_tone(3.1), fr(620), what="control room hum")
    for k in range(7):
        add(out, blip(1200 + 300 * (k % 3), 0.08, 0.1), fr(624 + 11 * k), 1.0, 0.4 * ((k % 3) - 1), "console beeps" if k == 0 else "")
    for k in range(3):
        add(out, click(0.25, 3200), fr(624 + 30 * k), 1.0, 0.6, "clock tick" if k == 0 else "")
    add(out, click(0.9, 1800), fr(712), what="BUTTON click")
    add(out, thunk(0.6), fr(712))
    add(out, boom(1.25), fr(716), what="EXPLOSION 2 (destruct)")
    add(out, debris_tinkle(2.4), fr(722), 0.6, -0.2, "debris")
    for k, (f0, f1) in enumerate([(2200, 600), (1800, 500), (2600, 700)]):
        add(out, falling_whistle(1.8, f0, f1, 0.08), fr(740 + 14 * k), 1.0, -0.5 + 0.5 * k, "falling debris whistles" if k == 0 else "")
    # Unluckily: the probe falls, spinning, dazed
    add(out, falling_whistle(2.7, 1500, 380, 0.14), fr(798), what="probe falls (whistle)")
    for k in range(6):
        add(out, G.whoosh(0.35, R, 0.18, 700, 2200, 0.7, 0.08, 0.2), fr(800 + 12 * k), 0.25, 0.3 * (1 if k % 2 else -1), "probe tumbling" if k == 0 else "")
    add(out, G.breeze(2.8, R, 0.8, 0.3, 1200), fr(796), 0.5)
    # desk: whistling copier, pencil, skip, ghost blinks
    add(out, room_tone(5.0, 0.04), fr(880))
    for k in range(4):
        add(out, scribble(0.6, 0.18), fr(886 + 16 * k), 1.0, 0.1, "pencil scratching" if k == 0 else "")
    add(out, pop(0.25, 900), fr(958), what="pencil skips")
    for k in range(6):
        add(out, blip(880, 0.12, 0.09), fr(978 + 16 * k), 1.0, 0.0, "ghost bar blinks" if k == 0 else "")
    # with the bar: smooth, calm; without: jitter
    add(out, rumble(3.5, 0.35, 700, 0.1), fr(1030), what="calm climb")
    add(out, modal(1.8, [(1568, 1.0, 1.2), (2349, 0.5, 0.9), (3136, 0.3, 0.5)], R) * 0.2, fr(1032), what="halo shimmer")
    add(out, pop(0.6, 420), fr(1133), what="bar pops off")
    add(out, rumble(2.3, 0.55, 1100, 0.6), fr(1135), what="jittery roar")
    add(out, G.rattle(2.2, R, 26, None, False) * 0.25, fr(1140), what="rattling")
    # road: engine putt, squeals and bonks at every pebble
    add(out, engine_putt(3.1, 0.22), fr(1203), what="car engine")
    for p in [1214, 1232, 1247, 1262, 1276]:
        add(out, squeal(0.4, 1500 + 200 * (p % 3)), fr(p) - 0.03, 0.8, 0.3 if p % 2 else -0.3, "tyre squeal + bonk")
        add(out, thunk(0.35, 140), fr(p))
    # glitch and the fight
    add(out, rumble(6.0, 0.55, 1000, 0.4), fr(1295), what="climb roar")
    add(out, zap(0.6, 0.6), fr(1325), what="HARDWARE GLITCH zap")
    for k, f in enumerate([1421, 1433, 1450, 1470]):
        add(out, w(0.7), fr(f) - 0.25, 0.9, -0.7 if k % 2 == 0 else 0.7, "LEFT" if k % 2 == 0 else "RIGHT")
        add(out, G.creak(0.4, R, 140, 220, G.CHAIN, rough=0.2) * 0.12, fr(f) + 0.05)
    # NASA re-checks: murmur + paper rustle
    add(out, murmur(2.1, 5, 0.3), fr(1477), what="engineers murmur")
    add(out, scribble(0.8, 0.12), fr(1490))
    # Mariner 2 liftoff + cheer
    add(out, rumble(2.6, 0.9, 1300, 0.9), fr(1548), what="MARINER 2 LIFTOFF")
    add(out, cheer(3.0, 0.7), fr(1560), what="crowd cheers")
    # space: near silence, a soft shimmer
    add(out, modal(2.5, [(1046, 0.6, 1.8), (1568, 0.4, 1.2)], R) * 0.12, fr(1612), what="space shimmer")
    # writer: typewriter clacks and the bell on "history"
    for k in range(18):
        add(out, type_clack(0.3), fr(1700) + k * 0.16 + R.uniform(-0.02, 0.02), 1.0, 0.2, "typewriter" if k == 0 else "")
    add(out, bell(0.3), 59.45, what="typewriter bell")
    # the hyphen and the bar
    add(out, room_tone(5.3, 0.03), fr(1807))
    add(out, pop(0.5, 650), fr(1864), what="hyphen pops in")
    for k in range(3):
        add(out, blip(500 - 60 * k, 0.07, 0.12), fr(1870 + 5 * k), 1.0, 0.2 * (k - 1), "hyphen shakes 'no'" if k == 0 else "")
    add(out, G.whoosh(0.3, R, 0.1, 1500, 5000, 0.8, 0.06, 0.4) * 0.5, fr(1884), what="hyphen poof")
    add(out, falling_whistle(0.7, 2200, 1200, 0.12), fr(1892), what="bar drops")
    add(out, modal(1.6, [(2637, 1.0, 1.4), (5274, 0.3, 0.5)], R) * 0.4, fr(1912), what="bar lands: plink")
    add(out, thunk(0.35, 220), fr(1912))
    wet = convolve_st(out, make_ir(0.6, 3, pre=0.008, hf=1.6))
    return fades(out + 0.1 * wet[:, :N], 0.002, 0.3)
