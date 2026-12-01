// "I Got the Weakest Power: Spoon" - 60 s vertical short, blocky-avatar ("Roblox-style") town, cartoon-3D look.
// Everything is authored on the VOICE timeline (voice/words.json, 30 fps): the picture follows the read.
export const FPS = 30;
export const TOTAL = 1800;
export type V3 = [number, number, number];
export const S = (sec: number) => sec * FPS;
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 3;
export const easeIn = (u: number) => clamp01(u) ** 3;
/** overshoot ease (anticipation / follow-through, "BACK" easing) */
export const backOut = (u: number, k = 1.70158) => { const x = clamp01(u) - 1; return 1 + x * x * ((k + 1) * x + k); };
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const ramp = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));
export const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** freeze-frame on the reveal: story time holds while the video keeps running */
export const FREEZE: [number, number] = [404, 418];
export const storyF = (F: number) => (F >= FREEZE[0] && F < FREEZE[1] ? FREEZE[0] : F);

// ---------------- places ----------------
export const TOWN: V3 = [0, 0, 0];          // plaza, crystal at the centre
export const CRYSTAL: V3 = [0, 0, -4];
export const ALLEY: V3 = [160, 0, 0];       // rainy street, Kai on a crate
export const YARD: V3 = [-160, 0, 0];       // Maren's forge yard (training)

// ---------------- lights ----------------
export type Light = "golden" | "rain" | "summer" | "autumn" | "winter" | "spring" | "storm" | "break";
export type SetName = "town" | "alley" | "yard";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: SetName; cInf: number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 105, light: "golden", set: "town", cInf: 2.5 },      // hook: sweep over Aethervale to the ceremony
  { id: 2, a: 105, b: 150, light: "golden", set: "town", cInf: 7 },      // Kai waits in line, nervous
  { id: 3, a: 150, b: 165, light: "golden", set: "town", cInf: 4 },      // light
  { id: 4, a: 165, b: 204, light: "golden", set: "town", cInf: 4 },      // shadow
  { id: 5, a: 204, b: 270, light: "golden", set: "town", cInf: 4 },      // Riven: lightning
  { id: 6, a: 270, b: 300, light: "golden", set: "town", cInf: 7 },      // Kai's eyes wide
  { id: 7, a: 300, b: 380, light: "golden", set: "town", cInf: 5 },      // his turn: hands on the crystal
  { id: 8, a: 380, b: 398, light: "golden", set: "town", cInf: 3 },      // fizzle, SPOON over the crystal
  { id: 26, a: 398, b: 418, light: "golden", set: "town", cInf: 7 },     // plink: the spoon in his hand, freeze
  { id: 9, a: 418, b: 490, light: "golden", set: "town", cInf: 3.5 },    // everyone laughs, Riven turns away
  { id: 10, a: 490, b: 560, light: "rain", set: "alley", cInf: 3 },      // rain, Maren arrives with an umbrella
  { id: 11, a: 560, b: 675, light: "rain", set: "alley", cInf: 6 },      // "a weak power isn't weak"
  { id: 12, a: 675, b: 760, light: "summer", set: "yard", cInf: 4 },     // 1 spoon
  { id: 13, a: 760, b: 838, light: "summer", set: "yard", cInf: 4 },     // 5
  { id: 14, a: 838, b: 855, light: "autumn", set: "yard", cInf: 4 },     // 20
  { id: 15, a: 855, b: 876, light: "winter", set: "yard", cInf: 6 },     // bandaged hands, 100
  { id: 16, a: 876, b: 960, light: "spring", set: "yard", cInf: 3 },     // tornado, five years older
  { id: 17, a: 960, b: 1030, light: "storm", set: "town", cInf: 1.5 },   // sky goes dark, the Hollow King
  { id: 18, a: 1030, b: 1110, light: "storm", set: "town", cInf: 2 },    // fire, ice, lightning: absorbed
  { id: 19, a: 1110, b: 1240, light: "storm", set: "town", cInf: 3.5 },  // knights fall, Riven collapses, Kai walks in
  { id: 20, a: 1240, b: 1382, light: "storm", set: "town", cInf: 5 },    // "the spoon kid?!" - silence - hand up
  { id: 21, a: 1382, b: 1450, light: "storm", set: "town", cInf: 1.5 },  // 10,000 spoons fill the sky
  { id: 22, a: 1450, b: 1570, light: "storm", set: "town", cInf: 2 },    // they shred the armor
  { id: 23, a: 1570, b: 1608, light: "break", set: "town", cInf: 2 },    // the Hollow King shatters, the sky breaks
  { id: 24, a: 1608, b: 1690, light: "golden", set: "town", cInf: 6 },   // "...Spoon?" Kai smiles
  { id: 25, a: 1690, b: 1800, light: "golden", set: "town", cInf: 3 },   // catches one spoon, rise to the opening view
];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const shotById = (id: number) => SHOTS.find((s) => s.id === id)!;
/** soft cuts only into/out of the rain and the montage; everything else is a hard cut */
export const XFADE: Record<number, number> = { 10: 10, 12: 8, 17: 10 };
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  const s = shotAt(f);
  const n = XFADE[s.id];
  const prev = SHOTS[SHOTS.indexOf(s) - 1];
  if (n && f < s.a + n && prev) return [{ id: prev.id, alpha: 1 }, { id: s.id, alpha: smooth((f - s.a) / n) }];
  return [{ id: s.id, alpha: 1 }];
};
/** white flashes (video frames) */
export const FLASHES: [number, number][] = [[154, 3], [226, 4], [1570, 8], [1382, 4]];

// ---------------- key story beats (frames) ----------------
export const EV = {
  light: 154, shadow: 167, riven: 226, glowUp: 312, fizzle: 380, spoonText: 392, plink: 400,
  laugh: 444, rivenTurn: 470,
  marenIn: 496, umbrella: 545, hand: 600,
  darken: 962, king: 985, fire: 1060, ice: 1070, bolt: 1086,
  fall: 1152, rivenDown: 1110, kaiWalk: 1191, spoonKid: 1236, raise: 1345,
  summon: 1382, dive: 1450, shred: 1478, shatter: 1570, sun: 1582,
  whisper: 1612, smile: 1648, catch: 1716,
};

// ---------------- cameras ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll?: number };
type K = { f: number; pos: V3; look: V3; fov: number; roll?: number };
const path = (keys: K[], f: number): Cam => {
  if (f <= keys[0].f) return keys[0];
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (f <= b.f) { const t = glide((f - a.f) / (b.f - a.f)); return { pos: lerp3(a.pos, b.pos, t), look: lerp3(a.look, b.look, t), fov: lerp(a.fov, b.fov, t), roll: lerp(a.roll ?? 0, b.roll ?? 0, t) }; }
  }
  return keys[keys.length - 1];
};
const C = CRYSTAL, A = ALLEY, Y = YARD;
/** the opening view (the last shot rises back into it, so the short loops) */
export const OPEN_A: K = { f: 0, pos: [34, 46, 92], look: [0, 10, -60], fov: 46 };
const CAMS: Record<number, K[]> = {
  1: [OPEN_A, { f: 60, pos: [22, 24, 52], look: [0, 6, -30], fov: 44 }, { f: 105, pos: [6, 6.5, 13], look: [C[0], 2.2, C[2]], fov: 40 }],
  2: [{ f: 105, pos: [1.9, 1.5, 0.2], look: [0.5, 1.4, 2.0], fov: 32 }, { f: 150, pos: [1.75, 1.48, 0.45], look: [0.5, 1.42, 2.0], fov: 30 }],
  3: [{ f: 150, pos: [3.6, 2.3, -4.7], look: [0, 1.25, -2.55], fov: 40 }, { f: 165, pos: [3.3, 2.2, -4.5], look: [0, 1.25, -2.55], fov: 40 }],
  4: [{ f: 165, pos: [-3.6, 2.1, -4.6], look: [0, 1.0, -2.55], fov: 40 }, { f: 204, pos: [-3.3, 2.0, -4.4], look: [0, 0.8, -2.55], fov: 40 }],
  5: [{ f: 204, pos: [3.2, 0.9, -4.6], look: [0, 1.9, -2.4], fov: 46 }, { f: 240, pos: [2.9, 0.8, -4.4], look: [0, 2.2, -2.4], fov: 52 }, { f: 270, pos: [2.8, 0.8, -4.3], look: [0, 2.3, -2.4], fov: 54 }],
  6: [{ f: 270, pos: [1.5, 1.5, 0.7], look: [0.5, 1.45, 2.0], fov: 30 }, { f: 300, pos: [1.4, 1.49, 0.8], look: [0.5, 1.45, 2.0], fov: 29 }],
  7: [{ f: 300, pos: [-1.6, 1.3, 0.8], look: [0, 1.9, -4], fov: 44 }, { f: 380, pos: [-1.25, 1.4, -0.3], look: [0, 2.1, -4], fov: 42 }],
  8: [{ f: 380, pos: [1.3, 1.3, -0.4], look: [0, 2.6, -4], fov: 48 }, { f: 398, pos: [1.2, 1.3, -0.6], look: [0, 2.7, -4], fov: 48 }],
  26: [{ f: 398, pos: [2.2, 1.55, -5.3], look: [0.25, 1.5, -2.55], fov: 36 }, { f: 418, pos: [2.0, 1.53, -5.0], look: [0.25, 1.52, -2.55], fov: 32 }],
  9: [{ f: 418, pos: [3.8, 3.0, -8.8], look: [0.2, 1.3, 0.5], fov: 48 }, { f: 490, pos: [4.3, 3.35, -9.8], look: [0.2, 1.3, 0.5], fov: 48 }],
  10: [{ f: 490, pos: [A[0] + 7.5, 2.6, A[2] + 8.5], look: [A[0], 0.9, A[2]], fov: 40 }, { f: 560, pos: [A[0] + 5.2, 2.0, A[2] + 6.0], look: [A[0], 1.1, A[2]], fov: 40 }],
  11: [{ f: 560, pos: [A[0] - 2.4, 1.35, A[2] + 2.3], look: [A[0] + 0.5, 1.4, A[2] + 0.3], fov: 40 }, { f: 675, pos: [A[0] - 2.1, 1.38, A[2] + 2.1], look: [A[0] + 0.55, 1.45, A[2] + 0.3], fov: 37 }],
  12: [{ f: 675, pos: [Y[0] + 1.2, 1.3, Y[2] + 3.6], look: [Y[0], 1.3, Y[2]], fov: 40 }, { f: 760, pos: [Y[0] + 0.8, 1.3, Y[2] + 2.9], look: [Y[0], 1.35, Y[2]], fov: 38 }],
  13: [{ f: 760, pos: [Y[0] - 3.6, 1.6, Y[2] + 3.4], look: [Y[0], 1.4, Y[2]], fov: 40 }, { f: 838, pos: [Y[0] - 2.7, 1.5, Y[2] + 3.6], look: [Y[0], 1.4, Y[2]], fov: 40 }],
  14: [{ f: 838, pos: [Y[0] + 4.4, 2.1, Y[2] + 4.7], look: [Y[0], 1.5, Y[2]], fov: 42 }, { f: 855, pos: [Y[0] + 4.1, 2.0, Y[2] + 4.95], look: [Y[0], 1.5, Y[2]], fov: 42 }],
  15: [{ f: 855, pos: [Y[0] + 1.0, 1.25, Y[2] + 2.5], look: [Y[0], 1.1, Y[2] + 0.4], fov: 42 }, { f: 876, pos: [Y[0] + 0.85, 1.28, Y[2] + 2.4], look: [Y[0], 1.12, Y[2] + 0.4], fov: 41 }],
  16: [{ f: 876, pos: [Y[0] + 6.5, 1.2, Y[2] + 4.0], look: [Y[0], 2.0, Y[2]], fov: 44 }, { f: 960, pos: [Y[0] - 3.0, 2.6, Y[2] + 7.0], look: [Y[0], 2.4, Y[2]], fov: 46 }],
  17: [{ f: 960, pos: [1.0, 1.2, 12.5], look: [0, 6, -22], fov: 48 }, { f: 1030, pos: [0.8, 1.0, 10.5], look: [0, 9, -22], fov: 50 }],
  18: [{ f: 1030, pos: [-11, 3.2, 9], look: [0, 6.5, -22], fov: 46 }, { f: 1110, pos: [-9, 2.8, 6], look: [0, 7, -22], fov: 48 }],
  19: [{ f: 1110, pos: [-0.5, 1.3, -3.0], look: [-2.2, 1.0, 1.4], fov: 42 }, { f: 1150, pos: [-0.6, 1.2, -2.7], look: [-2.2, 0.7, 1.8], fov: 42 }, { f: 1151, pos: [9.5, 2.6, 0.5], look: [-2, 1.0, -8.5], fov: 44 }, { f: 1190, pos: [8.8, 2.4, -0.5], look: [-2, 0.8, -8.5], fov: 44 }, { f: 1191, pos: [0.4, 1.8, 13.4], look: [0, 1.4, 4], fov: 40 }, { f: 1240, pos: [0.3, 1.7, 12.2], look: [0, 1.4, 3.5], fov: 40 }],
  20: [{ f: 1240, pos: [-1.2, 1.7, 0.8], look: [0, 1.65, 3.9], fov: 40 }, { f: 1325, pos: [-0.8, 1.72, 1.6], look: [0, 1.75, 3.9], fov: 36 }, { f: 1382, pos: [-0.5, 1.75, 2.2], look: [0, 1.9, 3.9], fov: 34 }],
  21: [{ f: 1382, pos: [1.5, 0.7, 7.2], look: [0, 13, -8], fov: 64 }, { f: 1450, pos: [2.0, 0.8, 8.4], look: [0, 15, -12], fov: 66 }],
  22: [{ f: 1450, pos: [-16, 6, 4], look: [0, 7, -22], fov: 50 }, { f: 1570, pos: [-13, 5.4, -1], look: [0, 7, -22], fov: 50 }],
  23: [{ f: 1570, pos: [2, 2.2, 14], look: [0, 6, -22], fov: 50 }, { f: 1608, pos: [1.6, 2.4, 12.5], look: [0, 7, -22], fov: 50 }],
  24: [{ f: 1608, pos: [-0.85, 1.05, 2.0], look: [-2.2, 0.98, 1.4], fov: 42 }, { f: 1644, pos: [-0.9, 1.05, 1.95], look: [-2.2, 1.0, 1.4], fov: 40 }, { f: 1645, pos: [0.9, 1.75, 6.3], look: [0.1, 1.7, 3.9], fov: 34 }, { f: 1690, pos: [0.9, 1.75, 6.1], look: [0.1, 1.7, 3.9], fov: 34 }],
  25: [{ f: 1690, pos: [0.9, 1.75, 6.1], look: [0.15, 1.72, 3.9], fov: 34 }, { f: 1725, pos: [0.85, 1.75, 6.0], look: [0.15, 1.8, 3.9], fov: 34 }, { f: 1755, pos: [4, 12, 16], look: [0, 4, -10], fov: 40 }, { f: 1800, pos: OPEN_A.pos, look: OPEN_A.look, fov: OPEN_A.fov }],
};
export const SHAKES: [number, number, number][] = [[226, 12, 0.06], [1060, 8, 0.03], [1086, 10, 0.05], [1130, 10, 0.04], [1480, 40, 0.05], [1570, 24, 0.12]];
export const camAt = (id: number, f: number): Cam => {
  const c = path(CAMS[id], f);
  let sx = 0, sy = 0;
  for (const [at, len, amp] of SHAKES) {
    if (f >= at && f < at + len) { const k = amp * (1 - (f - at) / len); sx += Math.sin(f * 2.7 + at) * k; sy += Math.cos(f * 3.3 + at) * k; }
  }
  // gentle handheld drift
  const hx = Math.sin(f * 0.05 + id) * 0.015, hy = Math.cos(f * 0.043 + id * 2) * 0.012;
  return { ...c, pos: [c.pos[0] + sx + hx, c.pos[1] + sy + hy, c.pos[2]] };
};
