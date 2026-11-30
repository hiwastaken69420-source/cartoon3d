# Original score for "The Most Expensive Typo in History" (own synthesis via instruments.py): a 1960s space-age
# lounge cue (vibes + glock melody, plucked walking bass, brushes) that breaks down with the rocket: wobbly brass on
# "wobbles / swerves", a tense pluck ostinato in the control room that stops dead before the button, a sad soft brass
# fall for "Unluckily", a curious pizzicato for the explanation, timpani on "Left. Right. Left. Right.", a bright
# brass + glock fanfare for Mariner 2, a shimmer in space, and a playful reprise that ends on a glock "ting" on "top".
import numpy as np
from dsp import SR, ns, rng, pan, st, place, lp, hp, make_ir, convolve_st, fades, dbg
import instruments as I

DUR = 65.5
N = ns(DUR)
Q = 0.5  # quarter note at 120 bpm
F = I.m2f
R = rng(1962)

# times (s) taken from the voice (words.json)
T_BOOM1, T_FLASH, T_ALMOST, T_LIFT = 1.63, 4.37, 13.70, 14.55
T_WOB, T_SWERVE, T_NOWHERE, T_CTRL, T_PRESS = 17.12, 18.22, 20.28, 20.67, 23.73
T_LUCKY, T_UNLUCKY, T_CAUSE, T_BAR, T_WITHOUT = 24.5, 26.5, 29.34, 34.34, 37.8
T_DRIVER, T_SO, T_GLITCH, T_FIGHT = 40.1, 43.16, 44.17, 45.6
T_LR = [47.40, 47.80, 48.37, 49.03]
T_NASA, T_LATER, T_LAUNCH, T_SPACE, T_WRITER, T_FUNNY, T_HYPHEN, T_TOP = 49.22, 51.28, 52.86, 53.67, 56.56, 60.2, 62.15, 63.7
# the narrator's read sets the timeline: every cue time goes through the old -> new time map (warp.py)
import warp as _warp
for _k in [k for k in list(globals()) if k.startswith("T_")]:
    _v = globals()[_k]; globals()[_k] = [_warp.W(x) for x in _v] if isinstance(_v, list) else _warp.W(_v)
DUR = _warp.DUR_NEW
N = ns(DUR)

SECTIONS = [  # (name, start, end) for the level automation in mix.py
    ("hook", 0.0, T_FLASH), ("cape", T_FLASH, T_LIFT), ("launch", T_LIFT, T_CTRL), ("control", T_CTRL, T_PRESS + 0.1),
    ("after", T_PRESS + 0.1, T_CAUSE), ("explain", T_CAUSE, T_NASA), ("fanfare", T_NASA, T_SPACE), ("space", T_SPACE, T_WRITER),
    ("reprise", T_WRITER, DUR),
]


class Band:
    def __init__(self):
        self.tracks: dict[str, np.ndarray] = {}

    def add(self, name, x, t, gain=1.0, p=0.0):
        if name not in self.tracks:
            self.tracks[name] = np.zeros((2, N))
        y = pan(x, p) if np.asarray(x).ndim == 1 else st(x)
        place(self.tracks[name], y * gain, t)


def chord_freqs(root, kind="maj7", octave=4):
    iv = {"maj7": [0, 4, 7, 11], "m7": [0, 3, 7, 10], "7": [0, 4, 7, 10], "maj": [0, 4, 7], "min": [0, 3, 7], "dim": [0, 3, 6, 9], "sus": [0, 5, 7, 10]}[kind]
    return [F(12 * (octave + 1) + root + i) for i in iv]


# ---------------------------------------------------------------- pieces
# space-age theme in F (MIDI notes, beats): bar = 4 beats = 2 s
THEME = [(77, 1), (76, 0.5), (74, 0.5), (72, 1), (69, 1), (70, 1.5), (72, 0.5), (74, 2), (77, 1), (79, 0.5), (77, 0.5), (76, 1), (72, 1), (74, 3), (None, 1)]
BASS_CH = [(5, "maj7"), (2, "m7"), (10, "maj7"), (0, "7")]  # F, Dm, Bb, C7 (pitch class of the root)


def theme(b, t0, bars=5, fn="vibes", vel=0.55, gain=1.0, transpose=0):
    t, end = t0, t0 + bars * 4 * Q
    for m, beats in THEME * 2:
        if t >= end - 1e-6:
            break
        if m is not None:
            f = F(m + transpose)
            x = I.vibes(f, vel, R, 1.6) if fn == "vibes" else I.glock(f, vel, R, 1.4) if fn == "glock" else I.brass(f, beats * Q * 0.92, vel, R, "horn")
            b.add(fn, x, t, gain, 0.15)
        t += beats * Q


def walking_bass(b, t0, bars, vel=0.6, gain=1.0):
    for k in range(bars):
        root, _ = BASS_CH[k % 4]
        for i, iv in enumerate([0, 7, 12, 7]):
            b.add("bass", I.pluck(F(36 + root + iv), vel * (1.0 if i == 0 else 0.8), R, 0.6, 0.35), t0 + (k * 4 + i) * Q, gain, -0.1)


def brushes(b, t0, bars, vel=0.35):
    for k in range(bars * 4):
        b.add("drums", I.brush(vel * (1.0 if k % 2 else 0.7), R, 0.3, swish=k % 2 == 0), t0 + k * Q, 1.0, 0.25)
        b.add("drums", I.brush(vel * 0.45, R, 0.18), t0 + k * Q + Q * 0.66, 1.0, 0.3)


def pads(b, t0, chords, beats_each=4, vel=0.35, gain=1.0):
    for k, (root, kind) in enumerate(chords):
        b.add("pad", I.pad(chord_freqs(root, kind, 3), beats_each * Q + 0.4, vel, R, att=0.3, rel=0.6), t0 + k * beats_each * Q, gain)


def build():
    b = Band()
    # ---- hook: ticking clock pluck + low pad, cut by the boom; a bright stab on the flash ----
    for k in range(int(T_BOOM1 / 0.25)):
        b.add("bass", I.pluck(F(84 if k % 2 else 79), 0.35, R, 0.25, 0.8), k * 0.25, 0.6, 0.3)
    b.add("pad", I.pad(chord_freqs(2, "m7", 3), T_BOOM1 + 0.2, 0.4, R, att=0.4, rel=0.15), 0.0)
    for m, dt in [(65, 0), (69, 0.04), (72, 0.08), (77, 0.12)]:
        b.add("brass", I.brass(F(m), 0.25, 0.75, R, "stab"), T_FLASH - 0.02 + dt * 0.0, 0.5)
    b.add("drums", I.cymbal(0.5, R, 2.0), T_FLASH - 0.02, 0.4)
    # ---- the Cape: space-age theme (5 bars), stops for "Almost" ----
    t0 = T_FLASH + 0.1
    bars = 4
    theme(b, t0, bars, "vibes", 0.55)
    theme(b, t0, bars, "glock", 0.25, 0.25, 12)
    walking_bass(b, t0, bars)
    brushes(b, t0, bars)
    pads(b, t0, BASS_CH * 2, 4, 0.22)
    # tail bar up to "Almost" then a questioning glock note in the silence
    walking_bass(b, t0 + bars * 2.0, 1, 0.45)
    b.add("glock", I.glock(F(83), 0.5, R, 1.8), T_ALMOST + 0.35, 0.6, 0.3)
    b.add("glock", I.glock(F(82), 0.45, R, 1.8), T_ALMOST + 0.7, 0.5, 0.3)
    # ---- liftoff: timpani roll + brass swell into the climb ----
    for k in range(18):
        b.add("drums", I.timpani(F(41), 0.25 + 0.04 * k, R, 0.6), T_LIFT - 0.3 + k * 0.07, 0.7)
    for m in [53, 60, 65, 69]:
        b.add("brass", I.brass(F(m), 2.3, 0.75, R, "soft"), T_LIFT, 0.45)
    b.add("drums", I.cymbal(0.6, R, 2.6), T_LIFT + 0.95, 0.5)
    theme(b, T_LIFT + 0.9, 1, "glock", 0.45, 0.6)
    # ---- wobbles / swerves / nowhere near Venus: drooping brass ----
    for t, m, fall in [(T_WOB, 70, -1.5), (T_WOB + 0.35, 69, -1.5), (T_SWERVE, 66, -3.0), (T_NOWHERE - 0.1, 62, -5.0)]:
        b.add("brass", I.brass(F(m), 0.55 if t < T_NOWHERE - 0.2 else 1.1, 0.55, R, "horn", fall=fall), t, 0.5, -0.2)
    b.add("pad", I.pad(chord_freqs(1, "dim", 3), 3.0, 0.3, R, att=0.8, rel=0.6), T_WOB)
    # ---- control room: tense ostinato, crescendo, dead stop before the button ----
    k = 0
    t = T_CTRL
    while t < T_PRESS - 0.32:
        v = 0.35 + 0.4 * (t - T_CTRL) / (T_PRESS - T_CTRL)
        b.add("bass", I.pluck(F([38, 38, 45, 38, 41, 38, 44, 38][k % 8]), v, R, 0.3, 0.5), t, 0.9, -0.1)
        t += 0.25; k += 1
    b.add("pad", I.pad(chord_freqs(2, "min", 3) + [F(51)], T_PRESS - T_CTRL - 0.3, 0.38, R, att=1.2, rel=0.08, trem=lambda t: 1 + 0.18 * np.sin(2 * np.pi * 6.0 * t)), T_CTRL)
    for k in range(10):
        b.add("drums", I.snare(0.15 + 0.06 * k, R, 0.2), T_PRESS - 1.3 + k * 0.1, 0.6, 0.2)
    # ---- Luckily / Unluckily: a soft sad brass fall ----
    for i, (m, d) in enumerate([(67, 0.45), (66, 0.45), (65, 0.45), (64, 1.4)]):
        b.add("brass", I.brass(F(m), d, 0.45, R, "soft", fall=-1.2 if i == 3 else 0.0), T_UNLUCKY + 0.15 + i * 0.5, 0.55, 0.1)
    # ---- the explanation: curious pizzicato + vibes in D minor, lighter for the bar, nervous for the jitter ----
    t = T_CAUSE + 0.05
    patt = [62, 65, 69, 65, 64, 67, 70, 67]
    k = 0
    while t < T_GLITCH - 0.1:
        jitter = T_WITHOUT <= t < T_DRIVER
        car = T_DRIVER <= t < T_SO
        step = 0.25 if (jitter or car) else 0.5
        m = patt[k % 8] + (1 if jitter and k % 3 == 1 else 0)
        b.add("bass", I.pluck(F(m - 12), 0.45, R, 0.5, 0.45), t, 0.8, -0.15)
        if k % 4 == 0 and not jitter:
            b.add("vibes", I.vibes(F(m + 12), 0.35, R, 1.4), t + 0.02, 0.7, 0.2)
        t += step; k += 1
    pads(b, T_BAR, [(5, "maj7"), (10, "maj7")], 4, 0.25)   # "with the bar": calm, warm
    b.add("glock", I.glock(F(84), 0.4, R, 2.0), T_BAR + 0.05, 0.6)
    # glitch: a stab, then the fight: low pulses and timpani on Left / Right / Left / Right
    b.add("brass", I.brass(F(49), 0.3, 0.8, R, "stab"), T_GLITCH, 0.4)
    t = T_FIGHT
    while t < T_LR[0] - 0.05:
        b.add("bass", I.pluck(F(38), 0.5, R, 0.25, 0.6), t, 0.9); t += 0.25
    for i, tl in enumerate(T_LR):
        b.add("drums", I.timpani(F(41 if i % 2 == 0 else 36), 0.85, R, 1.0), tl - 0.01, 0.9, -0.5 if i % 2 == 0 else 0.5)
        b.add("brass", I.brass(F(50 if i % 2 == 0 else 45), 0.3, 0.7, R, "stab"), tl, 0.35, -0.4 if i % 2 == 0 else 0.4)
    # ---- NASA checks again, then the Mariner 2 fanfare ----
    for k in range(4):
        b.add("bass", I.pluck(F([41, 45, 48, 50][k]), 0.4, R, 0.5, 0.4), T_NASA + 0.25 + k * 0.5, 0.8)
    fan = [(65, 0.5), (69, 0.5), (72, 1.0), (77, 1.5), (76, 0.5), (77, 2.0)]
    t = T_LATER + 0.05
    for m, d in fan:
        b.add("brass", I.brass(F(m), d * Q * 1.6, 0.75, R, "horn"), t, 0.5, 0.15)
        b.add("glock", I.glock(F(m + 12), 0.4, R, 1.2), t, 0.35, 0.3)
        t += d * Q * 1.6
    for m in [41, 53, 60, 65, 69]:
        b.add("brass", I.brass(F(m), 1.6, 0.6, R, "soft"), T_LAUNCH, 0.4)
    b.add("drums", I.cymbal(0.7, R, 3.0), T_LAUNCH, 0.55)
    walking_bass(b, T_LATER, 1, 0.55)
    # ---- space: shimmer ----
    b.add("pad", I.pad(chord_freqs(5, "maj7", 4) + [F(79)], T_WRITER - T_SPACE + 0.6, 0.4, R, att=0.7, rel=0.8, trem=lambda t: 1 + 0.12 * np.sin(2 * np.pi * 4.5 * t)), T_SPACE - 0.2)
    for k, m in enumerate([84, 88, 91, 96, 91, 88]):
        b.add("glock", I.musicbox(F(m), 0.35, R, 1.6), T_SPACE + 0.15 + k * 0.45, 0.6, (-0.4 + 0.16 * k))
    # ---- reprise: the theme on plucks + vibes, quieter, a pause for the hyphen, the final "ting" on "top" ----
    t0 = T_WRITER + 0.05
    theme(b, t0, 3, "vibes", 0.45, 0.85)
    walking_bass(b, t0, 3, 0.5)
    brushes(b, t0, 3, 0.25)
    pads(b, t0, BASS_CH[:3], 4, 0.2)
    b.add("bass", I.pluck(F(41), 0.45, R, 0.8, 0.4), T_HYPHEN + 0.1, 0.8)
    for m, dt in [(65, 0), (69, 0.05), (72, 0.1), (76, 0.15)]:
        b.add("vibes", I.vibes(F(m), 0.45, R, 2.2), T_TOP + dt, 0.8, 0.1)
    b.add("glock", I.glock(F(89), 0.6, R, 2.4), T_TOP + 0.02, 0.8)
    b.add("pad", I.pad(chord_freqs(5, "maj7", 3), 1.8, 0.3, R, att=0.05, rel=0.6), T_TOP)
    return b


TRACK_GAIN = {"vibes": 0.0, "glock": -4.0, "bass": -2.0, "drums": -5.0, "pad": -6.0, "brass": -3.0}


def render():
    b = build()
    mix = np.zeros((2, N))
    for name, x in b.tracks.items():
        mix += x * dbg(TRACK_GAIN.get(name, 0.0))
    wet = convolve_st(mix, make_ir(1.4, 7, pre=0.015, hf=1.4))
    out = mix + 0.18 * wet[:, :N]
    # hard silence around the two explosions so the booms land clean
    t = np.arange(N) / SR
    for a, b2 in [(T_BOOM1, T_FLASH - 0.15), (T_PRESS - 0.02, T_LUCKY + 1.4)]:
        g = np.clip(np.minimum((t - a) / 0.03, 1), 0, 1) * np.clip(1 - (t - b2) / 0.1, 0, 1)
        out *= 1 - np.where((t >= a) & (t < b2 + 0.1), g, 0)
    return fades(out, 0.002, 0.4)
