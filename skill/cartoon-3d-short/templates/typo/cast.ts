// The cast of the typo short as lit flat cards in the 3D world (pool / actor / fx machinery from the bridge short):
// 1962 engineers (white shirts, skinny ties, horn-rims), the range safety officer, the copying engineer, a writer,
// a driver in his car, and the Mariner probe. Effects are unlit cards: flames, smoke, fireballs, debris, the overbar,
// the ghost of the overbar, the hyphen, the finger on the destruct button.
import * as THREE from "three";
import {
  Pen, bodyFront, fxBurst, fxContact, fxShadow, fxFlame, fxFire, fxSmoke, fxBar, fxDebris, fxFinger, fxStars, carDriver, probeCard, fxNote,
  Outfit, Expr, FrontOpts, SKINS, Prop,
} from "./toon";
import {
  FPS, SHOTS, V3, EV, SKYP, CTRLP, DESKP, BUTTON, BAR_AT, HYPHEN_AT, PAPER, ROCKET_H, PEBBLES, SPACEP,
  rocketAt, rocketPoint, cloudFlow, carAt, probeFall, smooth, clamp01, Light,
} from "./story";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
/** car card 900 x 640 units = 2.5 m wide, tyres touching the ground at y 630 */
const SC = 2.5 / 900;
export const CAR_GEO = (() => { const g = new THREE.PlaneGeometry(900 * SC, 640 * SC); g.translate(0, (630 - 320) * SC, 0); return g; })();
/** probe card 1000 x 700 units = 3.4 m wide, centred on the bus */
const SP = 3.4 / 1000;
export const PROBE_GEO = (() => { const g = new THREE.PlaneGeometry(1000 * SP, 700 * SP); g.translate(0, (350 - 330) * SP, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);

export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false;
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    } else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; mirror?: boolean; yaw?: number; geo?: "body" | "car" | "probe"; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; up: THREE.Vector3; sun: THREE.Vector3 };
export type Stage = { places: Place[]; fx: FxPlace[] };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));
const tmp = new THREE.Vector3();

// ---------------- outfits ----------------
const HAIR = ["#3a2a20", "#1f1a18", "#8a5a2c", "#5a4a3a", "#2a2220"];
const TIES = ["#2b3a5c", "#7a2a2a", "#26262c", "#2f5a3a", "#6a4a8a"];
const SHIRTS = ["#f4f2ea", "#7fb0ea", "#f2c45a", "#86cfa8", "#ee8f6e", "#b39cea"];
const ENG = (v: number, extra: Partial<Outfit> = {}): Outfit => ({
  jacket: SHIRTS[v % 6], pants: v % 2 ? "#4a4f5c" : "#5c5040", boots: "#2a2228", hat: "hair", hair: HAIR[v % 5], tie: TIES[v % 5],
  glasses: v % 2 === 0, pocket: v % 3 === 0, skin: SKINS[(v * 3) % 4], ...extra,
});
const OFFICER: Outfit = { ...ENG(1), jacket: "#7fb0ea", hair: "#2a2220", glasses: false, build: "stout", pocket: true, moustache: "#3a2a20" };
const COPIER: Outfit = ENG(4, { glasses: true, pocket: true, hair: "#8a5a2c" });
const WRITER: Outfit = { jacket: "#8a6a4a", pants: "#4a3a2c", boots: "#2a2228", hat: "hair", hair: "#c9c4bc", glasses: true, tie: "#7a2a2a", skin: SKINS[0] };
const DRIVER: Outfit = { jacket: "#e2453c", pants: "#3b3f52", boots: "#2a2228", hat: "cap", cap: "#f4f2ea", skin: SKINS[1] };

// ---------------- light + life ----------------
const LEAD = 2 / FPS;
let LNAME: Light = "day";
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.dot(cam.up);
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};
const LID = [0.5, 1, 1, 0.5];
const lidAt = (t: number, i: number, swaps: number[] = []) => {
  const f = Math.round(t * FPS);
  for (const ts of swaps) { const k = f - Math.round((ts - LEAD) * FPS) + 1; if (k >= 0 && k < 4) return LID[k]; }
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 600; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13));
  }
  return 0;
};

type Who = { i: number; o: Outfit; okey: string };
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, fo: FrontOpts, scale = 1): Place => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const f2: FrontOpts = { ...fo, light: light2D(cam, false), seed: ((who.i * 5 + 3) % 7) + 1 };
  return { key: `F|${who.okey}|${fkey(f2)}`, x, y, z, scale, draw: (p) => bodyFront(p, who.o, f2), size: [w, h, k] };
};

const CONTACT: Record<Light, [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33], space: [0.2, 0.2, 0.3], dawn: [0.16, 0.15, 0.3], console: [0.08, 0.09, 0.18] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h;
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c, w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc, w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};

// ---------------- effects helpers ----------------
/** rocket flame + sky smoke trail (sky set) or pad smoke (launch) */
const flame = (out: Stage, f: number, id: number, sc = 1) => {
  const r = rocketAt(id, f);
  if (!r.visible || !r.engine) return;
  const ph = q((f % 12) / 12, 12), L = 7.5 * sc, nx = r.pos[0] + Math.sin(r.tilt) * 0.6, ny = r.pos[1] - Math.cos(r.tilt) * 0.6;
  out.fx.push({ key: `flame${ph}`, cw: 300, ch: 600, draw: (p) => fxFlame(p, ph * 12), x: nx + Math.sin(r.tilt) * L * 0.45, y: ny - Math.cos(r.tilt) * L * 0.45, z: r.pos[2] + 0.4,
    w: L * 0.5, h: L, rot: r.tilt });
};
const skyTrail = (out: Stage, f: number, id: number) => {
  const r = rocketAt(id, f);
  if (!r.visible) return;
  const [fx, fy] = cloudFlow(id, f);
  for (let i = 0; i < 14; i++) {
    // puffs are left behind along the path: they fall away with the cloud flow; spacing 6 m
    const age = ((fy / 6 + i) % 14 + 14) % 14, d = 8 + age * 6;
    const sx = fx * (age / 14) * 0.8;
    const s = 3 + age * 0.55;
    out.fx.push({ key: `smoke${i % 6}|${age > 9 ? 1 : 0}`, cw: 400, ch: 400, draw: (p) => fxSmoke(p, i % 6, age > 9 ? 0.25 : 0), x: r.pos[0] + Math.sin(r.tilt) * d + sx, y: r.pos[1] - Math.cos(r.tilt) * d, z: r.pos[2] - 1.5 - hh(i) * 2,
      w: s, h: s, rot: i });
  }
};
const padSmoke = (out: Stage, f: number, ig: number, warm = false) => {
  if (f < ig) return;
  const t = (f - ig) / FPS;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + hh(i) * 0.3, d = 4 + 14 * (1 - Math.exp(-t * (0.9 + 0.4 * hh(i, 2)))) * (0.7 + 0.5 * hh(i, 3));
    const s = (3.5 + 6 * (1 - Math.exp(-t * 1.2))) * (0.7 + 0.5 * hh(i, 4));
    out.fx.push({ key: `smoke${i % 6}|0|${warm}`, cw: 400, ch: 400, draw: (p) => fxSmoke(p, i % 6, 0, warm), x: Math.cos(a) * d, y: s * 0.38, z: Math.sin(a) * d * 0.8, w: s, h: s, rot: i * 0.7 });
  }
};
const explosion = (out: Stage, f: number, f0: number, at: V3, size: number) => {
  const u = (f - f0) / 45;
  if (u < 0) return;
  if (u < 1) out.fx.push({ key: `fire${q(u, 30)}`, cw: 800, ch: 800, draw: (p) => fxFire(p, q(u, 30), 3), x: at[0], y: at[1] + 3 * u, z: at[2], w: size * (0.6 + 0.4 * u), h: size * (0.6 + 0.4 * u) });
  else for (let i = 0; i < 6; i++) { // lingering smoke
    const s = size * (0.45 + 0.2 * hh(i)) * (1 + 0.1 * (u - 1));
    out.fx.push({ key: `smoke${i}|1`, cw: 400, ch: 400, draw: (p) => fxSmoke(p, i, 0.45), x: at[0] + (hh(i, 3) - 0.5) * size * 0.6, y: at[1] + (hh(i, 4) - 0.3) * size * 0.4 + 2 * u, z: at[2] - 2, w: s, h: s, rot: i });
  }
  if (u < 0.15) out.fx.push({ key: `burst${q(u / 0.15, 30)}|w`, cw: 500, ch: 500, draw: (p) => fxBurst(p, q(u / 0.15, 30), "#fff6c8", 12), x: at[0], y: at[1], z: at[2] + 2, w: size * 1.1, h: size * 1.1 });
  const ts = (f - f0) / FPS;
  for (let i = 0; i < 14; i++) { // debris: fly out, fall, spin
    const a = hh(i, 7) * Math.PI * 2, v = 14 + 16 * hh(i, 8), vy = 6 + 14 * hh(i, 9);
    const x = at[0] + Math.cos(a) * v * ts, y = at[1] + vy * ts - 4.9 * ts * ts, z = at[2] + Math.sin(a) * v * ts * 0.5;
    const s = 1.2 + 1.6 * hh(i, 10);
    out.fx.push({ key: `debris${i % 5}`, cw: 200, ch: 200, draw: (p) => fxDebris(p, i % 5), x, y, z, w: s, h: s, rot: ts * (3 + 5 * hh(i, 11)) * (i % 2 ? 1 : -1) });
  }
};
/** the overbar as a card: halo over the rocket, ghost on the paper, falling into place at the end */
const barCard = (out: Stage, kind: "bar" | "ghost" | "hyphen", at: V3, w: number, opts: { flat?: boolean; rot?: number; key?: string } = {}) =>
  out.fx.push({ key: `bar|${kind}`, cw: 600, ch: 160, draw: (p) => fxBar(p, kind), x: at[0], y: at[1], z: at[2], w, h: (w * 160) / 600, flat: opts.flat, rot: opts.rot ?? 0 });

// ---------------- per shot ----------------
const engineersPad = (cam: CamInfo, t: number, f: number, out: Stage, id: number) => {
  if (id === 4) {
    const xs = [-1.2, -0.42, 0.32, 1.18], ex1: Expr[] = ["smile_closed", "smile", "smile_closed", "smile"], ex2: Expr[] = ["grin", "laugh", "grin", "grin"];
    xs.forEach((x, i) => {
      const z = 14.6 + [0.0, 0.95, 0.3, 1.35][i], proud = f >= 310; // staggered rows, not a police lineup
      const fo: FrontOpts = { mode: "stand", expr: proud ? ex2[i] : ex1[i], blink: lidAt(t, i, [310 / FPS]), headTilt: proud ? (i % 2 ? 4 : -4) : 0, facing: i < 2 ? 1 : -1 };
      out.places.push(person(cam, { i, o: ENG(i), okey: `e${i}` }, x, 0, z, fo));
      blob(out, x, 0, z);
    });
    if (f >= 316 && f < 340) { // a glint on the rocket for "million dollars"
      const u = q((f - 316) / 24, 24);
      out.fx.push({ key: `glint${u}`, cw: 500, ch: 500, draw: (p) => fxBurst(p, u, "#ffffff", 4, 20, 230), x: 1.2, y: 9, z: 1.8, w: 2.4, h: 2.4, rot: 0.4 });
    }
  }
  if (id === 5) {
    const ticks = f < EV.checked ? 1 : Math.min(4, 1 + Math.floor((f - EV.checked) / 9));
    const nerv = f >= EV.almost;
    const fo: FrontOpts = { mode: "stand", expr: nerv ? "nervous" : f >= EV.checked ? "smile_closed" : "neutral", look: nerv ? -1 : 0, prop: ["clipboard", ticks], blink: lidAt(t, 7, [EV.almost / FPS]), facing: -1 };
    out.places.push(person(cam, { i: 7, o: ENG(2, { glasses: true }), okey: "clip" }, 2.6, 0, 11.2, fo));
    blob(out, 2.6, 0, 11.2);
    const fo2: FrontOpts = { mode: "stand", expr: nerv ? "shock" : "smile", blink: lidAt(t, 8), facing: 1 };
    out.places.push(person(cam, { i: 8, o: ENG(3), okey: "e3" }, 0.6, 0, 8.6, fo2));
    blob(out, 0.6, 0, 8.6);
  }
  if (id === 2 || id === 3) {
    [[4, 7], [-5, 8.5], [6.5, 10], [-3, 12]].forEach(([x, z], i) => {
      out.places.push(person(cam, { i: i + 10, o: ENG(i + 1), okey: `e${i + 1}` }, x, 0, z, { mode: "stand", expr: "smile", blink: lidAt(t, i + 10) }));
      blob(out, x, 0, z);
    });
  }
};
const crowd18 = (cam: CamInfo, t: number, f: number, out: Stage) => {
  const on = f >= EV.m2lift + 6;
  for (let i = 0; i < 9; i++) {
    const x = -3.4 + i * 0.85 + (hh(i) - 0.5) * 0.3, z = 29.4 + (i % 3) * 0.7 + hh(i, 2) * 0.3;
    const hop = on ? Math.max(0, Math.sin(t * 8 + i * 1.7)) * 0.16 : 0;
    const prop: Prop = on && i % 3 !== 1 ? "cheer" : null;
    const fo: FrontOpts = { mode: "stand", expr: on ? (i % 2 ? "laugh" : "grin") : "nervous", look: on ? 0 : (i % 2 ? 1 : -1), prop, wave: on && i % 3 === 1 ? q(Math.sin(t * 9 + i), 30) : undefined, blink: lidAt(t, i + 30) };
    out.places.push(person(cam, { i: i + 30, o: ENG(i), okey: `e${i}` }, x, hop, z, fo));
    blob(out, x, 0, z, 1, hop > 0 ? 0.6 : 1);
  }
};
const control = (cam: CamInfo, t: number, f: number, out: Stage) => {
  const C = CTRLP;
  if (f < 694) {
    const expr: Expr = f < 668 ? "nervous" : "stern";
    out.places.push(person(cam, { i: 50, o: OFFICER, okey: "off" }, C[0] - 0.05, 0, C[2] - 1.0, { mode: "stand", expr, blink: lidAt(t, 50, [668 / FPS]), headTilt: f < 668 ? -3 : 2 }));
    out.places.push(person(cam, { i: 51, o: ENG(3), okey: "e3" }, C[0] + 1.25, 0, C[2] - 2.3, { mode: "stand", expr: "shock", blink: lidAt(t, 51), facing: -1 }));
    out.places.push(person(cam, { i: 52, o: ENG(0), okey: "e0" }, C[0] - 1.3, 0, C[2] - 2.6, { mode: "stand", expr: "nervous", look: 1, blink: lidAt(t, 52), facing: 1 }));
  } else {
    // finger comes down on the button, lands on EV.press
    const top = BUTTON[1] + 0.055 - (f >= EV.press ? 0.012 : 0);
    const tip = top + Math.max(0, (EV.press - f) / 14) * 0.16, h = 0.26, w = 0.13;
    out.fx.push({ key: "finger", cw: 400, ch: 800, draw: fxFinger, x: BUTTON[0], y: tip + h * (780 / 800 - 0.5), z: BUTTON[2] + 0.02, w, h });
    if (f >= EV.press && f < EV.press + 6) { const u = q((f - EV.press) / 6, 12); out.fx.push({ key: `burst${u}|y`, cw: 500, ch: 500, draw: (p) => fxBurst(p, u, "#fff3b0", 10), x: BUTTON[0], y: top + 0.02, z: BUTTON[2] + 0.06, w: 0.5, h: 0.5 }); }
  }
};
const deskPeople = (cam: CamInfo, t: number, f: number, out: Stage, id: number) => {
  const D = DESKP;
  if (id === 12 && f < 948) {
    const fo: FrontOpts = { mode: "sit", expr: f < 915 ? "whistle" : "smile_closed", blink: f < 915 ? 0 : lidAt(t, 60), headTilt: 6 * Math.sin(t * 4), prop: "pencil" };
    out.places.push(person(cam, { i: 60, o: COPIER, okey: "copier" }, D[0] + 0.05, 0.52, D[2] - 0.72, fo));
    if (f < 915) for (let n = 0; n < 3; n++) { // whistled notes
      const age = ((t + n * 0.5) % 1.5) / 1.5, pop = Math.min(1, age * 6) * (age > 0.8 ? (1 - age) / 0.2 : 1);
      out.fx.push({ key: `note${n % 2}`, cw: 220, ch: 260, draw: (p) => fxNote(p, n % 2), x: D[0] + 0.32 + 0.2 * age, y: 1.65 + 0.5 * age, z: D[2] - 0.6, w: 0.12 * pop, h: 0.14 * pop, rot: 0.3 * Math.sin(age * 6 + n) });
    }
  }
  if (id === 17) {
    const set: [number, number, Outfit, Expr, Prop][] = [[-0.62, -0.85, ENG(1), "stern", null], [0.02, -0.72, ENG(2, { glasses: true }), "stern", "magnifier"], [0.66, -0.88, ENG(3), "nervous", null]];
    set.forEach(([x, z, o, e, pr], i) => out.places.push(person(cam, { i: 70 + i, o, okey: `n${i}` }, D[0] + x, 0, D[2] + z, { mode: "stand", expr: e, prop: pr, blink: lidAt(t, 70 + i), look: i === 1 ? 0 : i ? -1 : 1, headTilt: i === 1 ? 5 : 0 })));
  }
  if (id === 20) {
    const big = f >= 1747;
    out.places.push(person(cam, { i: 80, o: WRITER, okey: "writer" }, D[0] + 0.2, 0.52, D[2] - 0.75, { mode: "sit", expr: big ? "grin" : "smile", blink: lidAt(t, 80, [1747 / FPS]), headTilt: big ? -5 : 3 }));
  }
};
const paperFx = (cam: CamInfo, t: number, f: number, out: Stage, id: number) => {
  const W = 0.074;
  if (id === 12 && f >= EV.ghost) {
    const on = Math.floor((f - EV.ghost) / 8) % 2 === 0;
    if (on) barCard(out, "ghost", BAR_AT, W * 1.25, { flat: true });
  }
  if (id === 21) {
    if (f >= EV.hyphen && f < EV.hyphenOff + 6) {
      const pop = f < EV.hyphen + 5 ? smooth((f - EV.hyphen) / 5) * 1.15 : f >= EV.hyphenOff ? 1 - smooth((f - EV.hyphenOff) / 6) : 1;
      const wig = f >= EV.hyphen + 6 && f < EV.hyphenOff ? 0.18 * Math.sin((f - EV.hyphen) * 0.9) : 0; // shakes "no"
      barCard(out, "hyphen", HYPHEN_AT, W * 1.3 * pop, { flat: true, rot: wig });
    }
    if (f >= EV.hyphenOff && f < EV.hyphenOff + 10) {
      const u = q((f - EV.hyphenOff) / 10, 20);
      out.fx.push({ key: `burst${u}|w`, cw: 500, ch: 500, draw: (p) => fxBurst(p, u, "#ffffff", 8, 30, 200), x: HYPHEN_AT[0], y: HYPHEN_AT[1] + 0.02, z: HYPHEN_AT[2], w: 0.08, h: 0.08 });
    }
    if (f >= EV.barDrop) {
      const u = clamp01((f - EV.barDrop) / (EV.barLand - EV.barDrop)), y = BAR_AT[1] + 0.28 * (1 - u * u), sp = (1 - u) * 2.2;
      barCard(out, "bar", [BAR_AT[0], y, BAR_AT[2]], W, { flat: true, rot: sp * Math.sin(u * 5) * 0.3 });
      if (f >= EV.barLand && f < EV.barLand + 7) {
        const k = q((f - EV.barLand) / 7, 14);
        out.fx.push({ key: `burst${k}|y`, cw: 500, ch: 500, draw: (p) => fxBurst(p, k, "#fff3b0", 10, 30, 220), x: BAR_AT[0], y: BAR_AT[1] + 0.012, z: BAR_AT[2], w: 0.16, h: 0.16 });
      }
    }
  }
};
const car = (cam: CamInfo, t: number, f: number, out: Stage) => {
  const c = carAt(f), hit = PEBBLES.some((p) => f >= p && f < p + 10);
  const bump = PEBBLES.reduce((a, p) => a + (f >= p && f < p + 6 ? 0.06 * Math.sin(((f - p) / 6) * Math.PI) : 0), 0);
  const expr: Expr = hit ? "shock" : f < PEBBLES[0] ? "neutral" : "nervous";
  const steer = q(c.steer, 20), lid = hit ? 0 : lidAt(t, 90), light = light2D(cam, false);
  out.places.push({ key: `car|${steer}|${expr}|${lid}|${q(light)}`, geo: "car", x: c.x, y: bump, z: c.z, roll: -0.05 * c.steer, size: [1350, 960, 1.5],
    draw: (p) => carDriver(p, DRIVER, steer, expr, light, lid) });
  out.fx.push({ key: `blob|contact|${hexOf(CONTACT.day, 1)}`, cw: 128, ch: 128, draw: (p) => fxContact(p, hexOf(CONTACT.day, 1)), x: c.x, y: 0.03, z: c.z, w: 2.9, h: 1.6, flat: true });
  PEBBLES.forEach((p, i) => {
    if (f >= p && f < p + 8) { const u = (f - p) / 8, s = 0.35 + 0.5 * u; out.fx.push({ key: `smoke${i % 6}|0|false`, cw: 400, ch: 400, draw: (pp) => fxSmoke(pp, i % 6, 0.2), x: c.x + (i % 2 ? 0.75 : -0.75), y: 0.15 + 0.2 * u, z: c.z + 0.6, w: s, h: s }); }
  });
};
const probe = (cam: CamInfo, t: number, f: number, out: Stage, id: number) => {
  const light = light2D(cam, false);
  if (id === 11) {
    const y = SKYP[1] + probeFall(f), roll = (f - 796) * 0.035, lid = 0;
    out.places.push({ key: `probe|dazed|${q(light)}|${lid}`, geo: "probe", x: SKYP[0], y, z: SKYP[2], roll, size: [1000, 700, 1], draw: (p) => probeCard(p, "dazed", light, lid, 0.85) });
    const u = q((t * 0.9) % 1, 30);
    out.fx.push({ key: `stars${u}`, cw: 420, ch: 210, draw: (p) => fxStars(p, u), x: SKYP[0], y: y + 1.6, z: SKYP[2] + 0.3, w: 1.6, h: 0.8 });
    for (let i = 0; i < 6; i++) { // smoke trail above it
      const s = 1.2 + i * 0.5;
      out.fx.push({ key: `smoke${i}|1`, cw: 400, ch: 400, draw: (p) => fxSmoke(p, i, 0.4), x: SKYP[0] + (hh(i) - 0.5) * 1.2, y: y + 2.5 + i * 1.8 + ((t * 2) % 1.8), z: SKYP[2] - 1, w: s, h: s, rot: i });
    }
  }
  if (id === 19) {
    const x = SPACEP[0] + 3 - (f - 1600) * 0.06, lid = lidAt(t, 95), expr: Expr = f > 1650 ? "grin" : "smile_closed";
    out.places.push({ key: `probe|${expr}|${q(light)}|${lid}`, geo: "probe", x, y: SPACEP[1] + 0.3 * Math.sin(t * 1.2), z: SPACEP[2], roll: 0.08 * Math.sin(t * 0.8), size: [1000, 700, 1], draw: (p) => probeCard(p, expr, light, lid, 1) });
  }
};

/** everything with a face (and every effect card) in shot `id` at frame f */
export const stage = (id: number, f: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] }, t = f / FPS, s = SHOTS[id - 1];
  LNAME = s.light;
  SUN.copy(cam.sun).normalize();
  switch (s.set) {
    case "pad":
      engineersPad(cam, t, f, out, id);
      if (id === 6) { padSmoke(out, f, EV.ignite); flame(out, f, 6, 1.4); }
      if (id === 18) { crowd18(cam, t, f, out); padSmoke(out, f, EV.m2lift - 8, true); flame(out, f, 18, 1.4); }
      break;
    case "sky":
      if (id !== 11) { flame(out, f, id, 1.6); skyTrail(out, f, id); }
      if (id === 1) {
        explosion(out, f, EV.boom1, rocketPoint(1, EV.boom1, 16), 34);
        if (f >= EV.barFly) { // the bar tumbles out of the smoke at the lens
          const u = clamp01((f - EV.barFly) / 38), c = rocketPoint(1, EV.boom1, 15), k = u * u * (3 - 2 * u);
          const at: V3 = [c[0] + (cam.pos.x - c[0]) * 0.86 * k, c[1] + (cam.pos.y - c[1]) * 0.86 * k + 1.5 * Math.sin(u * Math.PI), c[2] + (cam.pos.z - c[2]) * 0.86 * k];
          barCard(out, "bar", at, 4 + 2 * k, { rot: (1 - k) * 6 + 0.04 });
        }
      }
      if (id === 10) explosion(out, f, EV.boom2, rocketPoint(10, EV.boom2, 16), 36);
      if (id === 13 || id === 14) {
        const r = rocketAt(id, f);
        if (r.halo) { const n = rocketPoint(id, f, ROCKET_H + 2.6 + 0.3 * Math.sin(t * 2)); barCard(out, "bar", [n[0], n[1], n[2] + 0.5], 10, { rot: r.tilt + 0.05 * Math.sin(t * 1.6) }); }
        if (id === 14 && f >= EV.barOff && f < EV.barOff + 12) { const u = (f - EV.barOff) / 12, n = rocketPoint(id, f, ROCKET_H + 3.2); out.fx.push({ key: `smoke2|0`, cw: 400, ch: 400, draw: (p) => fxSmoke(p, 2, 0), x: n[0], y: n[1], z: n[2] + 0.6, w: 6 * (1 - u * 0.5), h: 6 * (1 - u * 0.5) }); }
      }
      if (id === 16 && f >= EV.glitch) {
        const g = rocketPoint(16, f, 10.5), side = rocketAt(16, f).tilt;
        if (f < EV.glitch + 8) { const u = q((f - EV.glitch) / 8, 16); out.fx.push({ key: `burst${u}|y`, cw: 500, ch: 500, draw: (p) => fxBurst(p, u, "#fff3b0", 9), x: g[0] + Math.cos(side) * 1.7, y: g[1] + Math.sin(side) * 1.7, z: g[2] + 1, w: 3, h: 3 }); }
        for (let i = 0; i < 4; i++) { const a = (((f - EV.glitch) / 18 + i / 4) % 1); out.fx.push({ key: `smoke${i}|1`, cw: 400, ch: 400, draw: (p) => fxSmoke(p, i, 0.55), x: g[0] + Math.cos(side) * (1.8 + a * 2), y: g[1] - a * 5, z: g[2] + 0.8, w: 0.8 + a * 1.6, h: 0.8 + a * 1.6 }); }
      }
      probe(cam, t, f, out, id);
      break;
    case "ctrl": control(cam, t, f, out); break;
    case "desk": deskPeople(cam, t, f, out, id); paperFx(cam, t, f, out, id); break;
    case "road": car(cam, t, f, out); break;
    case "space": probe(cam, t, f, out, id); break;
  }
  return out;
};
export { FPS, PAPER, SPACEP };
