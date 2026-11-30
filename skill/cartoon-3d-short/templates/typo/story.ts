// Timeline of "The Most Expensive Typo in History" (Mariner 1, 1962). Everything is timed to ~/typo-short/voice/words.json.
// One three.js world holds six sets far apart (pad, sky, control room, desk room, road, space); every shot is a camera
// + a pose of the props in that set. Camera grammar from the skill: smootherstep glides, every hold creeps in,
// big reframes are cuts, impacts are 7-frame flip kicks.
export const FPS = 30;
export const TOTAL = 1965; // 65.5 s of STORY time (the Piper-era timeline every constant below is written in)
import { WARP_O, WARP_N } from "./warp";
/** video frames after the narrator's read is mapped in (warp.ts) */
export const VIDEO_FRAMES = Math.round(WARP_N[WARP_N.length - 1] + (TOTAL - WARP_O[WARP_O.length - 1]));
/** video frame -> story frame (fractional; every pose / camera / effect is a pure function of it) */
export const storyF = (F: number) => {
  const n = WARP_N, o = WARP_O;
  if (F <= n[0]) return o[0] + (F - n[0]);
  if (F >= n[n.length - 1]) return o[o.length - 1] + (F - n[n.length - 1]);
  let i = 0; while (F > n[i + 1]) i++;
  return o[i] + ((F - n[i]) / (n[i + 1] - n[i])) * (o[i + 1] - o[i]);
};
export const D0 = 0; // ground height (the bridge kit expects this export)
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 3;
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const T = (f: number) => f / FPS;

// ---------------- sets ----------------
export const PADP: V3 = [0, 0, 0];        // rocket base on the launch pad
export const SKYP: V3 = [0, 900, 0];       // the rocket in flight (clouds scroll past it)
export const CTRLP: V3 = [400, 0, 0];      // control room: the console's front edge centre
export const DESKP: V3 = [-400, 0, 0];     // desk room: desk centre on the floor
export const ROADP: V3 = [-400, 0, 400];   // road (runs along z)
export const SPACEP: V3 = [0, 4000, -2500]; // deep space: Mariner 2 passing Venus
export const DESK_H = 0.92;
export const PAPER: V3 = [DESKP[0], DESK_H + 0.006, DESKP[2] + 0.12];
/** paper canvas (2048 x 1416 = 0.9 x 0.62 m, top edge toward -z) -> world point on the paper */
export const onPaper = (cx: number, cy: number, dy = 0): V3 => [PAPER[0] + (cx / 2048 - 0.5) * 0.9, PAPER[1] + dy, PAPER[2] + (cy / 1416 - 0.5) * 0.62];
/** the big R (centre), where its overbar belongs, and where the hyphen shows up (toon.ts paperMath layout) */
export const GLYPH: V3 = onPaper(970, 700);
export const BAR_AT: V3 = onPaper(972, 448, 0.002);
export const HYPHEN_AT: V3 = onPaper(1250, 740, 0.002);
export const BUTTON: V3 = [CTRLP[0] + 0.35, 0.95, CTRLP[2] - 0.16];
export const ROCKET_H = 33;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "space" | "dawn" | "console";
export type SetName = "pad" | "sky" | "ctrl" | "desk" | "road" | "space";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: SetName; sunAz?: number; sunEl?: number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 131, light: "golden", set: "sky", sunAz: 70, sunEl: 12 },     // hook: climbing rocket blows up, the bar flies at us
  { id: 2, a: 131, b: 194, light: "dawn", set: "pad", sunAz: 120, sunEl: 24 },   // July. Cape Canaveral. (aerial)
  { id: 3, a: 194, b: 275, light: "dawn", set: "pad", sunAz: 100, sunEl: 24 },              // probe to Venus sits on the pad (tilt up)
  { id: 4, a: 275, b: 353, light: "dawn", set: "pad", sunAz: 130, sunEl: 24 },              // worth 18.5 million: proud engineers
  { id: 5, a: 353, b: 438, light: "dawn", set: "pad", sunAz: 130, sunEl: 24 },              // checked everything. Almost everything.
  { id: 6, a: 438, b: 463, light: "dawn", set: "pad", sunAz: 95, sunEl: 24 },               // Liftoff.
  { id: 7, a: 463, b: 584, light: "golden", set: "sky", sunAz: 70, sunEl: 12 },   // climbs beautifully / wobbles / swerves
  { id: 8, a: 584, b: 620, light: "golden", set: "sky", sunAz: 70, sunEl: 12 },   // points nowhere near Venus
  { id: 9, a: 620, b: 713, light: "console", set: "ctrl", sunAz: 170, sunEl: 14 },  // safety officer + the destruct button
  { id: 10, a: 713, b: 796, light: "golden", set: "sky", sunAz: 70, sunEl: 12 },  // boom. Luckily nobody on board.
  { id: 11, a: 796, b: 880, light: "golden", set: "sky", sunAz: 70, sunEl: 12 },  // Unluckily: six seconds from flying free
  { id: 12, a: 880, b: 1030, light: "day", set: "desk", sunAz: 120, sunEl: 32 },// the cause: copying by hand, the missing bar
  { id: 13, a: 1030, b: 1135, light: "golden", set: "sky", sunAz: 70, sunEl: 12 },// with the bar: calm, average speed
  { id: 14, a: 1135, b: 1203, light: "golden", set: "sky", sunAz: 70, sunEl: 12 },// without it: every tiny jitter
  { id: 15, a: 1203, b: 1295, light: "day", set: "road", sunAz: 120, sunEl: 45 },// a driver yanking the wheel at every pebble
  { id: 16, a: 1295, b: 1477, light: "golden", set: "sky", sunAz: 70, sunEl: 12 },// hardware glitch; left, right, left, right
  { id: 17, a: 1477, b: 1538, light: "day", set: "desk", sunAz: 120, sunEl: 32 },// NASA checked every line again
  { id: 18, a: 1538, b: 1610, light: "dawn", set: "pad", sunAz: 150, sunEl: 20 },                   // five weeks later: Mariner 2 launches
  { id: 19, a: 1610, b: 1697, light: "space", set: "space", sunAz: 80, sunEl: 10 },// first spacecraft past another planet
  { id: 20, a: 1697, b: 1807, light: "day", set: "desk", sunAz: 120, sunEl: 32 },// a famous writer: most expensive hyphen
  { id: 21, a: 1807, b: TOTAL, light: "day", set: "desk", sunAz: 120, sunEl: 32 },// it wasn't even a hyphen. A line on top.
];
/** crossfades (frames) at place/time changes; a white 4-frame flash after the hook */
export const XFADE: Record<number, number> = { 18: 10, 19: 10 };
export const FLASH_AT = 131;

export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- story events (frames, 0-3 f before their word) ----------------
export const EV = {
  boom1: 49,          // "blew up"
  barFly: 92,         // the bar starts flying at the lens ("because of one tiny line")
  checked: 368,       // "checked"
  almost: 410,        // "Almost"
  ignite: 436, lift: 442, // "Liftoff"
  wobble: 512,        // "wobbles"
  swerve: 546,        // "swerves"
  press: 712,         // "destruct"
  boom2: 716,
  skip: 958,          // "left out": the pencil skips the bar
  ghost: 978,         // "one little bar"
  barOff: 1133,       // "Without it"
  glitch: 1325,       // "glitched"
  fight: 1368,        // "fighting"
  lr: [1421, 1433, 1450, 1470] as number[], // "Left. Right. Left. Right."
  m2lift: 1556,       // "launched"
  hyphen: 1864,       // "hyphen." (the dash shows up)
  hyphenOff: 1884,    // "It was"
  barDrop: 1892,      // "a line on top": the bar falls into place, lands on "top"
  barLand: 1912,
};

// ---------------- the rocket ----------------
export type RocketPose = { pos: V3; tilt: number; dir: number; roll: number; visible: boolean; engine: number; halo: number };
/** smooth wobble/swerve angle (radians) of the climbing rocket in the sky shots */
const lrTilt = (f: number) => {
  // fighting: a nervous oscillation, then a hard swing on each word (left = +, right = -) with a little overshoot
  const osc = f >= EV.fight ? 0.07 * Math.sin((f - EV.fight) * 0.45) * clamp01((f - EV.fight) / 10) : 0;
  let val = 0, prev = 0;
  EV.lr.forEach((g, i) => {
    const tgt = i % 2 ? -0.42 : 0.42, u = (f - g) / 7;
    if (u <= 0) return;
    val = prev + (tgt - prev) * smooth(u) + 0.07 * Math.sign(tgt - prev) * Math.sin(Math.PI * clamp01((u - 0.6) / 1.4));
    prev = tgt;
  });
  return osc * (f < EV.lr[0] ? 1 : 0.35) + val;
};
export const rocketAt = (id: number, f: number): RocketPose => {
  const t = T(f), base = { tilt: 0, dir: 0, roll: 0, visible: true, engine: 0, halo: 0 };
  if (id === 2 || id === 3 || id === 4 || id === 5) return { ...base, pos: PADP };
  if (id === 6 || id === 18) {
    const l = id === 6 ? EV.lift : EV.m2lift, ig = id === 6 ? EV.ignite : EV.m2lift - 8;
    const u = Math.max(0, (f - l) / FPS);
    return { ...base, pos: [0, 4.5 * u * u, 0], engine: f >= ig ? 1 : 0 };
  }
  if (id === 19) return { ...base, pos: PADP, visible: false };
  if (id === 9 || id === 12 || id === 15 || id === 17 || id === 20 || id === 21) return { ...base, pos: PADP };
  // sky shots: the rocket stays around SKYP; the clouds scroll past it
  const P: V3 = [SKYP[0], SKYP[1], SKYP[2]];
  if (id === 1) return { ...base, pos: P, engine: 1, visible: f < EV.boom1, tilt: 0.05 * Math.sin(t * 2) };
  if (id === 7) {
    const wob = f >= EV.wobble ? 0.13 * Math.sin((f - EV.wobble) * 0.42) * clamp01((f - EV.wobble) / 8) : 0;
    const sw = f >= EV.swerve ? -0.95 * smooth((f - EV.swerve) / 22) : 0;
    return { ...base, pos: [P[0] + (f >= EV.swerve ? 6 * smooth((f - EV.swerve) / 30) : 0), P[1], P[2]], engine: 1, tilt: wob + sw };
  }
  if (id === 8) return { ...base, pos: P, engine: 1, tilt: -1.75 - 0.25 * smooth((f - 584) / 36), dir: 0 };
  if (id === 10) return { ...base, pos: P, engine: 1, tilt: -1.9, visible: f < EV.boom2 };
  if (id === 11) return { ...base, pos: P, visible: false };
  if (id === 13) return { ...base, pos: P, engine: 1, tilt: 0.015 * Math.sin(t * 1.3), halo: 1 };
  if (id === 14) {
    const j = (Math.sin(f * 2.1) + 0.6 * Math.sin(f * 3.7 + 1)) * 0.055;
    return { ...base, pos: P, engine: 1, tilt: f < EV.barOff + 4 ? 0 : j, halo: f < EV.barOff ? 1 : 0, roll: j * 0.5 };
  }
  if (id === 16) {
    const shake = f >= EV.glitch ? 0.03 * Math.sin(f * 2.7) : 0;
    return { ...base, pos: P, engine: 1, tilt: lrTilt(f) + shake };
  }
  return { ...base, pos: P };
};
/** cloud scroll (metres the clouds have moved): climbing = clouds fall; after the swerve they slide sideways */
export const cloudFlow = (id: number, f: number): [number, number] => {
  const t = T(f);
  if (id === 7 && f >= EV.swerve) { const d = (f - EV.swerve) / FPS; return [-40 * d * d * 0.5 - 30 * Math.max(0, d - 0.6), 36 * (EV.swerve / FPS) - 18 * d]; }
  if (id === 8) return [-60 * t, 10 * t];
  if (id === 10 || id === 11) return [0, 6 * t];
  return [0, 36 * t];
};

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
const mixc = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mixc(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
/** push-in factor since f0 (exp decay of the distance); `punch` raises the rate for the first n frames */
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });
const S = SKYP, Dk = DESKP, C = CTRLP, R = ROADP;
const rc = (dy: number): V3 => [S[0], S[1] + dy, S[2]]; // a point on the rocket axis in the sky set
/** rocket nose / centre with the current tilt (sky shots) */
export const rocketPoint = (id: number, f: number, h: number): V3 => {
  const r = rocketAt(id, f);
  return [r.pos[0] - Math.sin(r.tilt) * h, r.pos[1] + Math.cos(r.tilt) * h, r.pos[2]];
};

/** the car on the road (shot 15): z travels toward the lens, x swerves at every pebble */
export const PEBBLES = [1214, 1232, 1247, 1262, 1276];
export const carAt = (f: number) => {
  const t = (f - 1203) / FPS, z = R[2] - 40 + 11 * t;
  let x = R[0], steer = 0;
  PEBBLES.forEach((p, i) => {
    const s = i % 2 ? -1 : 1;
    x += s * 0.8 * smooth((f - p) / 12);
    steer += s * Math.sin(Math.PI * clamp01((f - p) / 12));
  });
  return { x, z, steer: Math.max(-1, Math.min(1, steer)) };
};

const CAMS: Record<number, Key[]> = {
  1: [
    { f: 0, s: (f) => dolly(add(rc(0), [12, -4, 30]), rc(15), pushK(f, 0, 0.002), { fov: 52, roll: 0.03 }) },
    { f: EV.boom1, cut: true, s: (f) => dolly(add(rc(0), [9, -2, 40]), rc(14), pushK(f, EV.boom1, 0.002), { fov: 54, roll: -0.04 }) },
    { f: EV.barFly + 4, dur: 30, s: (f) => dolly(add(rc(0), [4, 6, 30]), rc(15), pushK(f, EV.barFly, 0.003), { fov: 50, roll: 0.02 }) },
  ],
  2: [
    { f: 131, s: (f) => zoom([95, 62, 150], [0, 8, -30], 46, pushK(f, 131, 0.0022)) },
  ],
  3: [
    { f: 194, s: () => ({ pos: [9, 1.4, 17], look: [0, 5, 0], fov: 50, roll: -0.02 }) },
    { f: 200, dur: 62, s: (f) => zoom([9, 1.4, 17], [0, 28, 0], 52, pushK(f, 200, 0.0015), { roll: 0.035 }) },
  ],
  4: [
    { f: 275, s: (f) => dolly([0.8, 1.05, 21.2], [0, 2.0, 14.6], pushK(f, 275, 0.0025), { fov: 42 }) },
    { f: 314, dur: 24, s: (f) => dolly([0.5, 1.15, 20.3], [0, 1.85, 14.6], pushK(f, 314, 0.002, 0.006, 30), { fov: 40, roll: 0.04 }) },
  ],
  5: [
    { f: 353, s: (f) => dolly([3.7, 1.75, 15.6], [2.6, 1.6, 11.2], pushK(f, 353, 0.0025), { fov: 38, roll: -0.02 }) },
    { f: EV.almost, cut: true, s: (f) => dolly([3.2, 1.75, 13.9], [2.6, 1.65, 11.2], pushK(f, EV.almost, 0.002, 0.007, 26), { fov: 36, roll: 0.05 }) },
  ],
  6: [
    { f: 438, s: (f) => { const y = rocketAt(6, f).pos[1]; return dolly([17, 2.0, 22], [0, 11 + y * 0.8, 0], pushK(f, 438, 0.002), { fov: 50, roll: -0.03 }); } },
  ],
  7: [
    { f: 463, s: (f) => { const a = 0.6 + (f - 463) * 0.0022; return dolly(add(rc(10), [44 * Math.sin(a), -8, 44 * Math.cos(a)]), rc(13), pushK(f, 463, 0.0018), { fov: 50 }); } },
    { f: EV.wobble, cut: true, s: (f) => dolly(add(rc(0), [6, 14, 21]), rc(20), pushK(f, EV.wobble, 0.002, 0.005, 25), { fov: 46, roll: 0.04 }) },
    { f: EV.swerve, cut: true, s: (f) => dolly(add(rc(0), [-6, 10, 46]), add(rc(10), [8, 0, 0]), pushK(f, EV.swerve, 0.0015), { fov: 56, roll: -0.05 }) },
  ],
  8: [
    { f: 584, s: (f) => dolly(add(rc(0), [12, 6, 80]), add(rc(0), [13, 4, 0]), pushK(f, 584, 0.002), { fov: 54, roll: 0.03 }) },
  ],
  9: [
    { f: 620, s: (f) => dolly([C[0] + 0.35, 2.05, C[2] + 1.25], [C[0], 1.7, C[2] - 1.0], pushK(f, 620, 0.0025, 0.006, 30), { fov: 40 }) },
    { f: 694, cut: true, s: (f) => dolly([BUTTON[0] + 0.25, BUTTON[1] + 0.5, BUTTON[2] + 0.55], [BUTTON[0], BUTTON[1] + 0.05, BUTTON[2]], pushK(f, 694, 0.004), { fov: 38, roll: -0.04 }) },
  ],
  10: [
    { f: 713, s: (f) => { const E = rocketPoint(10, EV.boom2, 12); return dolly(add(E, [-6, -6, 62]), add(E, [0, 2, 0]), pushK(f, 713, 0.0018), { fov: 56, roll: 0.03 }); } },
    { f: 755, dur: 30, s: (f) => { const E = rocketPoint(10, EV.boom2, 12); return dolly(add(E, [6, -16, 58]), add(E, [0, -8, 0]), pushK(f, 755, 0.0015), { fov: 56, roll: -0.03 }); } },
  ],
  11: [
    { f: 796, s: (f) => { const y = probeFall(f); return dolly(add(rc(y), [3, 1.5, 10]), add(rc(y), [0, 0.2, 0]), pushK(f, 796, 0.0025), { fov: 40, roll: 0.05 * Math.sin((f - 796) * 0.05) }); } },
  ],
  12: [
    { f: 880, s: (f) => dolly([Dk[0] + 0.35, 1.48, Dk[2] + 2.45], [Dk[0], 1.18, Dk[2] - 0.2], pushK(f, 880, 0.0025), { fov: 40 }) },
    { f: 948, cut: true, s: (f) => dolly([GLYPH[0] + 0.06, GLYPH[1] + 0.62, GLYPH[2] + 0.5], [GLYPH[0], GLYPH[1], GLYPH[2] - 0.03], pushK(f, 948, 0.002, 0.007, 34), { fov: 36, roll: 0.02 }) },
  ],
  13: [
    { f: 1030, s: (f) => { const a = 0.35 - (f - 1030) * 0.0018; return dolly(add(rc(16), [58 * Math.sin(a), 2, 58 * Math.cos(a)]), rc(17), pushK(f, 1030, 0.0016), { fov: 46 }); } },
  ],
  14: [
    { f: 1135, s: (f) => dolly(add(rc(16), [8, 4, 50]), rc(17), pushK(f, 1135, 0.0025, 0.005, 25), { fov: 46, roll: -0.03 }) },
  ],
  15: [
    { f: 1203, s: (f) => { const c = carAt(f); return dolly([R[0] + 0.7, 1.6, c.z + 5.6], [R[0] + 0.15, 1.05, c.z], pushK(f, 1203, 0.0015), { fov: 42, roll: -0.02 }); } },
    { f: 1250, dur: 26, s: (f) => { const c = carAt(f); return dolly([R[0] - 1.0, 1.35, c.z + 4.4], [R[0] + 0.1, 1.15, c.z], 1, { fov: 40, roll: 0.04 }); } },
  ],
  16: [
    { f: 1295, s: (f) => dolly(add(rc(6), [10, 0, 26]), rc(16), pushK(f, 1295, 0.002), { fov: 50 }) },
    { f: EV.glitch - 2, cut: true, s: (f) => dolly(add(rc(10), [3.5, 1.5, 7]), rc(10.5), pushK(f, EV.glitch, 0.003), { fov: 42, roll: 0.03 }) },
    { f: EV.fight - 2, cut: true, s: (f) => dolly(add(rc(10), [2, 2, 52]), rc(13), pushK(f, EV.fight, 0.0015), { fov: 54, roll: 0 }) },
    ...EV.lr.map((g, i): Key => ({ f: g, dur: 10, s: (f) => dolly(add(rc(10), [i % 2 ? -4 : 4, 2, 52]), add(rc(13), [i % 2 ? 4 : -4, 0, 0]), pushK(f, EV.fight, 0.0015), { fov: 54 - i, roll: i % 2 ? 0.07 : -0.07 }) })),
  ],
  17: [
    { f: 1477, s: (f) => dolly([Dk[0] - 0.3, 1.55, Dk[2] + 2.6], [Dk[0], 1.3, Dk[2] - 0.3], pushK(f, 1477, 0.003), { fov: 42, roll: 0.02 }) },
  ],
  18: [
    { f: 1530, s: (f) => { const y = rocketAt(18, f).pos[1]; return dolly([1.5, 1.35, 41], [0, 7 + y * 0.6, 0], pushK(f, 1530, 0.0015), { fov: 46 }); } },
  ],
  19: [
    { f: 1600, s: (f) => dolly(add(SPACEP, [4, 1.2, 10]), add(SPACEP, [-1.5 - (f - 1600) * 0.02, -0.5, -4]), pushK(f, 1600, 0.0015), { fov: 46, roll: 0.03 }) },
  ],
  20: [
    { f: 1697, s: (f) => dolly([Dk[0] + 0.5, 1.5, Dk[2] + 2.5], [Dk[0], 1.25, Dk[2] - 0.2], pushK(f, 1697, 0.0025), { fov: 40 }) },
    { f: 1746, dur: 24, s: (f) => dolly([Dk[0] + 0.3, 1.45, Dk[2] + 1.8], [Dk[0], 1.3, Dk[2] - 0.4], pushK(f, 1746, 0.002, 0.006, 30), { fov: 38, roll: -0.04 }) },
  ],
  21: [
    { f: 1807, s: (f) => dolly([GLYPH[0] + 0.15, GLYPH[1] + 0.6, GLYPH[2] + 0.5], [GLYPH[0] + 0.07, GLYPH[1], GLYPH[2] - 0.02], pushK(f, 1807, 0.0022), { fov: 40, roll: -0.02 }) },
    { f: EV.barDrop - 6, dur: 26, s: (f) => dolly([GLYPH[0] + 0.03, GLYPH[1] + 0.5, GLYPH[2] + 0.34], [GLYPH[0], GLYPH[1], GLYPH[2] - 0.04], pushK(f, EV.barDrop, 0.0025), { fov: 36, roll: 0.03 }) },
  ],
};

/** how far the separated probe has fallen in shot 11 (metres below SKYP) */
export const probeFall = (f: number) => { const t = (f - 790) / FPS; return -4.9 * 0.35 * t * t; };

// impact kicks: offset flips sign every frame, decays to 0 in 7 f
const KICKS: [number, number][] = [[EV.boom1, 1.6], [EV.ignite + 2, 0.6], [EV.lift, 0.8], [EV.press, 0.6], [EV.boom2, 1.8], [EV.skip, 0.3],
  [EV.glitch, 0.7], ...EV.lr.map((g): [number, number] => [g, 0.8]), [EV.m2lift, 0.7], [EV.barLand, 0.6], [1255, 0.3], [1270, 0.3]];
export const kickAt = (f: number) => {
  let a = 0;
  for (const [f0, g] of KICKS) { const n = f - f0; if (n >= 0 && n < 7) a += g * (Math.round(n) % 2 ? -1 : 1) * (1 - n / 7) ** 1.5; }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(f);
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};

// ---------------- lens: depth of field ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 0.0 },                                     // hook in the sky
  { f: 131, cInf: 0.0 },                                   // aerial
  { f: 194, cInf: 0.0 },                                   // tilt up the rocket
  { f: 275, cInf: 7.2, focus: () => [0, 1.75, 14.6] },    // proud engineers, rocket soft behind
  { f: 353, cInf: 7.2, focus: () => [2.6, 1.6, 11.2] },   // clipboard engineer
  { f: 438, cInf: 0.0 },                                   // liftoff
  { f: 620, cInf: 6.6, focus: () => [CTRLP[0], 1.55, CTRLP[2] - 1.0] }, // officer MS
  { f: 694, cInf: 8, focus: () => BUTTON },             // the button
  { f: 713, cInf: 0.0 },
  { f: 796, cInf: 6.0 },                                  // falling probe CU
  { f: 880, cInf: 2.5 },                                  // engineer at the desk (focus = camera look: the faces)
  { f: 948, cInf: 2.4, focus: () => [(GLYPH[0] + HYPHEN_AT[0]) / 2, GLYPH[1], (GLYPH[2] + HYPHEN_AT[2]) / 2] }, // paper CU: whole sheet sharp
  { f: 1030, cInf: 0.0 },
  { f: 1203, cInf: 5.4 },                                  // car (focus = look)
  { f: 1295, cInf: 0.0 },
  { f: 1477, cInf: 2.5 },                                 // engineers re-checking (focus = look)
  { f: 1538, cInf: 4.2, focus: () => [0, 1.6, 30] },       // cheering crowd, rocket soft
  { f: 1610, cInf: 0.0 },
  { f: 1697, cInf: 2.5 },                                 // writer (focus = look)
  { f: 1807, cInf: 2.4, focus: () => [(GLYPH[0] + HYPHEN_AT[0]) / 2, GLYPH[1], (GLYPH[2] + HYPHEN_AT[2]) / 2] }, // paper CU: R, bar and hyphen all sharp
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
