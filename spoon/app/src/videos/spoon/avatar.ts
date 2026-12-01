// Blocky game-avatar rig (R6-style proportions, in "studs" scaled to metres): rounded-box parts, painted face decals,
// block hair and props. Everything is posed per frame from story time; no internal state.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { NOINK } from "./ink";
import { fabricTex } from "./mats";

export const STUD = 0.38; // metres per stud (adult ~1.95 m)
export type Face = "smile" | "nervous" | "wow" | "shock" | "sad" | "laugh" | "smirk" | "determined" | "angry" | "hurt" | "grin" | "kind" | "closed";
export type Hair = "kai" | "riven" | "maren" | "bob" | "short" | "helmet" | "pony" | "none";
export type Outfit = { skin: string; shirt: string; pants: string; hair: Hair; hairCol: string; emblem?: "bolt" | "belt" | "apron" | "crest" | "star" | "sash"; emblemCol?: string; shoes?: string };

const geoCache = new Map<string, THREE.BufferGeometry>();
export const rbox = (w: number, h: number, d: number, r = 0.09) => {
  const k = `${w},${h},${d},${r}`;
  if (!geoCache.has(k)) geoCache.set(k, new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01)));
  return geoCache.get(k)!;
};
const matCache = new Map<string, THREE.MeshStandardMaterial>();
export const plastic = (c: string, rough = 0.5) => {
  const k = c + rough;
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0 }));
  return matCache.get(k)!;
};
/** cloth: fabric weave colour + normal map (the reference's knit shirts / denim) */
export const cloth = (c: string) => {
  const k = "cloth" + c;
  if (!matCache.has(k)) { const t = fabricTex(c); t.map.repeat.set(2, 2); t.normalMap.repeat.set(2, 2); matCache.set(k, new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.92 })); }
  return matCache.get(k)!;
};

// ---------------- face decals ----------------
const faceCache = new Map<Face, THREE.CanvasTexture>();
export function faceTex(face: Face) {
  if (faceCache.has(face)) return faceCache.get(face)!;
  const N = 256, cv = document.createElement("canvas"); cv.width = 358; cv.height = N;
  const g = cv.getContext("2d")!; g.translate(51, 0);
  g.lineCap = "round"; g.lineJoin = "round"; g.fillStyle = "#111"; g.strokeStyle = "#111";
  const eye = (x: number, y: number, rx = 15, ry = 27, shine = true) => {
    g.fillStyle = "#111"; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill();
    if (shine) { g.fillStyle = "#fff"; g.beginPath(); g.ellipse(x - rx * 0.3, y - ry * 0.38, rx * 0.36, ry * 0.26, 0, 0, Math.PI * 2); g.fill(); }
  };
  const arc = (x: number, y: number, r: number, a0: number, a1: number, w = 9) => { g.lineWidth = w; g.beginPath(); g.arc(x, y, r, a0, a1); g.stroke(); };
  const brow = (x0: number, y0: number, x1: number, y1: number, w = 9) => { g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  const blush = () => { g.fillStyle = "rgba(255,110,110,0.35)"; for (const x of [70, 186]) { g.beginPath(); g.ellipse(x, 160, 20, 11, 0, 0, Math.PI * 2); g.fill(); } };
  const mouthOpen = (x: number, y: number, w: number, h: number) => {
    g.fillStyle = "#2a0d0d"; g.beginPath(); g.ellipse(x, y, w, h, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#e0566a"; g.beginPath(); g.ellipse(x, y + h * 0.45, w * 0.6, h * 0.4, 0, 0, Math.PI * 2); g.fill();
  };
  switch (face) {
    case "smile": eye(96, 108); eye(160, 108); arc(128, 140, 40, 0.25 * Math.PI, 0.75 * Math.PI); break;
    case "kind": eye(96, 112, 13, 20); eye(160, 112, 13, 20); arc(128, 140, 34, 0.25 * Math.PI, 0.75 * Math.PI); blush(); break;
    case "grin": eye(96, 104); eye(160, 104); g.fillStyle = "#2a0d0d"; g.beginPath(); g.arc(128, 146, 40, 0.05 * Math.PI, 0.95 * Math.PI); g.closePath(); g.fill(); blush(); break;
    case "nervous": eye(96, 110, 14, 22); eye(160, 110, 14, 22); brow(76, 76, 112, 84, 7); brow(144, 84, 180, 76, 7);
      g.lineWidth = 7; g.beginPath(); g.moveTo(98, 172); for (let i = 0; i <= 6; i++) g.lineTo(98 + i * 10, 172 + (i % 2 ? -7 : 7)); g.stroke();
      g.fillStyle = "#7cc6ff"; g.beginPath(); g.ellipse(200, 82, 9, 14, 0, 0, Math.PI * 2); g.fill(); break;
    case "wow": eye(96, 104, 22, 32); eye(160, 104, 22, 32);
      g.fillStyle = "#fff"; for (const x of [96, 160]) { g.beginPath(); g.arc(x + 7, 118, 5, 0, Math.PI * 2); g.fill(); }
      mouthOpen(128, 170, 18, 14); blush(); break;
    case "shock": eye(96, 104, 12, 12, false); eye(160, 104, 12, 12, false); brow(76, 70, 112, 64, 7); brow(144, 64, 180, 70, 7); mouthOpen(128, 172, 14, 22); break;
    case "sad": eye(96, 116, 13, 20); eye(160, 116, 13, 20); brow(76, 84, 110, 74, 7); brow(146, 74, 180, 84, 7); arc(128, 196, 30, 1.2 * Math.PI, 1.8 * Math.PI, 8);
      g.fillStyle = "#7cc6ff"; g.beginPath(); g.ellipse(92, 152, 7, 13, 0, 0, Math.PI * 2); g.fill(); break;
    case "laugh": arc(96, 118, 18, 1.1 * Math.PI, 1.9 * Math.PI, 9); arc(160, 118, 18, 1.1 * Math.PI, 1.9 * Math.PI, 9);
      g.fillStyle = "#2a0d0d"; g.beginPath(); g.arc(128, 144, 44, 0.02 * Math.PI, 0.98 * Math.PI); g.closePath(); g.fill();
      g.fillStyle = "#e0566a"; g.beginPath(); g.ellipse(128, 174, 22, 10, 0, 0, Math.PI * 2); g.fill(); blush(); break;
    case "smirk": eye(96, 110, 14, 18); eye(160, 110, 14, 18); brow(78, 86, 114, 80, 8); brow(142, 76, 178, 86, 8);
      g.lineWidth = 9; g.beginPath(); g.moveTo(104, 166); g.quadraticCurveTo(140, 172, 166, 148); g.stroke(); break;
    case "determined": eye(96, 114, 14, 20); eye(160, 114, 14, 20); brow(74, 80, 114, 94, 10); brow(142, 94, 182, 80, 10);
      g.lineWidth = 9; g.beginPath(); g.moveTo(104, 166); g.quadraticCurveTo(128, 176, 154, 162); g.stroke(); break;
    case "angry": g.fillStyle = "#c04dff"; for (const x of [92, 164]) { g.beginPath(); g.moveTo(x - 26, 96); g.lineTo(x + 26, 108 + (x < 128 ? 8 : -8)); g.lineTo(x, 130); g.closePath(); g.fill(); } break;
    case "hurt": arc(96, 112, 14, 1.15 * Math.PI, 1.85 * Math.PI, 8); eye(160, 112, 12, 18); brow(144, 80, 178, 90, 7); arc(128, 196, 26, 1.25 * Math.PI, 1.75 * Math.PI, 8); break;
    case "closed": arc(96, 104, 16, 0.1 * Math.PI, 0.9 * Math.PI, 8); arc(160, 104, 16, 0.1 * Math.PI, 0.9 * Math.PI, 8); arc(128, 140, 28, 0.3 * Math.PI, 0.7 * Math.PI, 8); break;
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  faceCache.set(face, t); return t;
}

/** front-of-torso decal (shirt print) */
const shirtCache = new Map<string, THREE.CanvasTexture>();
function shirtTex(o: Outfit) {
  const k = JSON.stringify(o);
  if (shirtCache.has(k)) return shirtCache.get(k)!;
  const cv = document.createElement("canvas"); cv.width = cv.height = 256;
  const g = cv.getContext("2d")!;
  g.drawImage(fabricTex(o.shirt).map.image as HTMLCanvasElement, 0, 0, 256, 256);
  g.fillStyle = "rgba(0,0,0,0.14)"; g.beginPath(); g.moveTo(80, 0); g.lineTo(128, 40); g.lineTo(176, 0); g.closePath(); g.fill(); // collar
  if (!o.emblem || o.emblem === "star") { g.fillStyle = "rgba(255,255,255,0.85)"; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(128, 60 + i * 48, 6, 0, 7); g.fill(); } g.strokeStyle = "rgba(0,0,0,0.35)"; g.lineWidth = 3; g.beginPath(); g.moveTo(128, 30); g.lineTo(128, 256); g.stroke(); }
  const ec = o.emblemCol ?? "#ffd23f";
  if (o.emblem === "bolt") { g.fillStyle = ec; g.beginPath(); g.moveTo(140, 50); g.lineTo(96, 136); g.lineTo(128, 136); g.lineTo(108, 210); g.lineTo(166, 112); g.lineTo(134, 112); g.lineTo(156, 50); g.closePath(); g.fill(); }
  if (o.emblem === "belt") { g.fillStyle = "#5a3a22"; g.fillRect(0, 196, 256, 30); g.fillStyle = "#e0b84a"; g.fillRect(110, 192, 36, 38); g.fillStyle = o.shirt; g.fillRect(118, 200, 20, 22); g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(124, 18, 8, 178); }
  if (o.emblem === "apron") { g.fillStyle = "#7a4b2a"; g.fillRect(40, 70, 176, 186); g.fillStyle = "#5e381d"; g.fillRect(40, 70, 176, 14); g.fillRect(100, 140, 56, 40); g.strokeStyle = "#5e381d"; g.lineWidth = 8; g.beginPath(); g.moveTo(52, 70); g.lineTo(30, 0); g.moveTo(204, 70); g.lineTo(226, 0); g.stroke(); }
  if (o.emblem === "crest") { g.fillStyle = ec; g.beginPath(); g.moveTo(128, 50); g.lineTo(196, 80); g.lineTo(184, 170); g.lineTo(128, 214); g.lineTo(72, 170); g.lineTo(60, 80); g.closePath(); g.fill(); g.fillStyle = "#fff"; g.fillRect(118, 80, 20, 100); g.fillRect(90, 110, 76, 18); }
  if (o.emblem === "star") { g.fillStyle = ec; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 30 : 70; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.closePath(); g.fill(); }
  if (o.emblem === "sash") { g.strokeStyle = ec; g.lineWidth = 34; g.beginPath(); g.moveTo(10, 0); g.lineTo(246, 256); g.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; shirtCache.set(k, t); return t;
}

/** the classic game head: a rounded cylinder, a little wider than tall (Lathe of a superellipse profile) */
const HEAD_R = 0.66, HEAD_H = 1.12;
let headGeo: THREE.BufferGeometry | null = null, faceGeo: THREE.BufferGeometry | null = null;
export function headGeometry() {
  if (headGeo) return headGeo;
  const u = STUD, pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 24; i++) {
    const a = -Math.PI / 2 + (i / 24) * Math.PI; const c = Math.cos(a), sn = Math.sin(a);
    const x = Math.sign(c) * Math.pow(Math.abs(c), 0.32) * HEAD_R * u, y = Math.sign(sn) * Math.pow(Math.abs(sn), 0.32) * (HEAD_H / 2) * u;
    pts.push(new THREE.Vector2(Math.max(0.0001, x), y));
  }
  headGeo = new THREE.LatheGeometry(pts, 40); return headGeo;
}
function faceGeometry() {
  if (faceGeo) return faceGeo;
  const u = STUD; faceGeo = new THREE.CylinderGeometry(HEAD_R * u * 1.006, HEAD_R * u * 1.006, HEAD_H * u * 0.84, 24, 1, true, -1.0, 2.0);
  return faceGeo;
}

export type Pose = {
  pos: [number, number, number]; rotY?: number; scale?: number;
  walk?: number;                 // walk phase (radians); amount via walkAmt
  walkAmt?: number;
  armL?: [number, number]; armR?: [number, number]; // [swing x, raise z] radians (z > 0 = out to the side)
  legL?: number; legR?: number;
  head?: [number, number, number];   // pitch, yaw, roll
  lean?: number; side?: number; // torso pitch / roll (whole body, about the feet)
  lift?: number;                 // extra y (jump), metres
  face?: Face;
  sit?: number;                  // 0..1 sit on a crate
  visible?: boolean;
  squash?: number;               // 1 = normal; <1 squashed (landing), >1 stretched
};

export class Avatar {
  root = new THREE.Group();
  body = new THREE.Group();
  hip = new THREE.Group();
  torso: THREE.Mesh;
  head = new THREE.Group();
  armL = new THREE.Group(); armR = new THREE.Group();
  legL = new THREE.Group(); legR = new THREE.Group();
  face: THREE.Mesh;
  handR = new THREE.Group(); handL = new THREE.Group();
  extras = new THREE.Group();
  constructor(public o: Outfit, public size = 1) {
    const u = STUD;
    const skin = plastic(o.skin, 0.55), shirt = cloth(o.shirt), pants = cloth(o.pants);
    const front = new THREE.MeshStandardMaterial({ map: shirtTex(o), normalMap: (shirt as THREE.MeshStandardMaterial).normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.92 });
    this.root.add(this.body);
    this.body.add(this.hip);
    this.torso = new THREE.Mesh(rbox(2 * u, 2 * u, 1 * u, 0.06), [shirt, shirt, shirt, shirt, front, shirt]);
    this.torso.position.y = 3 * u; this.hip.add(this.torso);
    // legs
    for (const [g, x] of [[this.legL, -0.5], [this.legR, 0.5]] as const) {
      g.position.set(x * u, 2 * u, 0); this.hip.add(g);
      const leg = new THREE.Mesh(rbox(0.98 * u, 2 * u, 0.98 * u, 0.06), pants); leg.position.y = -1 * u; g.add(leg);
      const shoe = new THREE.Mesh(rbox(1.0 * u, 0.32 * u, 1.08 * u, 0.05), plastic(o.shoes ?? "#3a2a22", 0.6)); shoe.position.set(0, -1.84 * u, 0.04 * u); g.add(shoe);
    }
    // arms
    for (const [g, x, h] of [[this.armL, -1.5, this.handL], [this.armR, 1.5, this.handR]] as const) {
      g.position.set(x * u, 3.8 * u, 0); this.hip.add(g);
      const sleeve = new THREE.Mesh(rbox(0.98 * u, 1.62 * u, 0.98 * u, 0.05), shirt); sleeve.position.y = -0.61 * u; g.add(sleeve);
      const arm = new THREE.Mesh(rbox(0.94 * u, 0.42 * u, 0.94 * u, 0.06), skin); arm.position.y = -1.62 * u; g.add(arm);
      h.position.set(0, -1.95 * u, 0); g.add(h);
    }
    // head
    this.head.position.y = 4 * u; this.hip.add(this.head);
    const hd = new THREE.Mesh(headGeometry(), skin); hd.position.y = 0.62 * u; this.head.add(hd);
    const neck = new THREE.Mesh(rbox(0.6 * u, 0.2 * u, 0.6 * u, 0.04), skin); neck.position.y = 0.06 * u; this.head.add(neck);
    this.face = new THREE.Mesh(faceGeometry(), new THREE.MeshStandardMaterial({ map: faceTex("smile"), transparent: true, alphaTest: 0.3, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.face.position.set(0, 0.6 * u, 0); this.face.layers.set(NOINK); this.head.add(this.face);
    this.buildHair(o.hair, o.hairCol);
    this.root.add(this.extras);
    this.root.scale.setScalar(size);
    this.root.traverse((m) => { if ((m as THREE.Mesh).isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  }
  private hairBox(w: number, h: number, d: number, x: number, y: number, z: number, c: string, rx = 0, rz = 0) {
    const u = STUD, m = new THREE.Mesh(rbox(w * u, h * u, d * u, 0.05), plastic(c, 0.6));
    m.position.set(x * u, y * u, z * u); m.rotation.set(rx, 0, rz); this.head.add(m); return m;
  }
  private cap(rx: number, ry: number, rz: number, y: number, z: number, c: string, phi = 0.56, rx0 = 0, mat?: THREE.Material) {
    const u = STUD, g = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI * phi);
    const m = new THREE.Mesh(g, mat ?? plastic(c, 0.55)); m.scale.set(rx * u, ry * u, rz * u); m.position.set(0, y * u, z * u); m.rotation.x = rx0; this.head.add(m); return m;
  }
  private blob(rx: number, ry: number, rz: number, x: number, y: number, z: number, c: string, rot: [number, number, number] = [0, 0, 0]) {
    const u = STUD, m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), plastic(c, 0.55));
    m.scale.set(rx * u, ry * u, rz * u); m.position.set(x * u, y * u, z * u); m.rotation.set(...rot); this.head.add(m); return m;
  }
  private spike(x: number, y: number, z: number, len: number, r: number, rx: number, rz: number, c: string) {
    const u = STUD, m = new THREE.Mesh(new THREE.ConeGeometry(r * u, len * u, 10), plastic(c, 0.5));
    m.geometry.translate(0, len * u / 2, 0); m.position.set(x * u, y * u, z * u); m.rotation.set(rx, 0, rz); this.head.add(m); return m;
  }
  private buildHair(h: Hair, c: string) {
    if (h === "none") return;
    const top = 1.0; // head centre is at 0.62 studs; the cap sits a bit above so it hugs the head top
    if (h === "kai") {
      // messy swept fringe: a full cap, back volume, and soft tufts lying forward/sideways (not upright spikes)
      this.cap(0.75, 0.68, 0.75, top - 0.06, -0.02, c, 0.62);
      this.blob(0.72, 0.58, 0.42, 0, 0.8, -0.4, c);
      for (const [x, z, rx, rz, l] of [[-0.42, 0.32, 1.9, 0.35, 0.5], [-0.12, 0.42, 2.0, 0.1, 0.55], [0.18, 0.4, 1.95, -0.15, 0.5], [0.45, 0.28, 1.85, -0.4, 0.45], [0.0, -0.1, 0.5, 0.0, 0.35]] as number[][])
        this.spike(x, 1.32, z, l, 0.2, rx, rz, c);
    }
    if (h === "riven") {
      this.cap(0.72, 0.6, 0.72, top - 0.04, 0, c, 0.58);
      for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2; this.spike(Math.sin(a) * 0.42, 1.25, Math.cos(a) * 0.42 - 0.05, 0.85, 0.2, Math.cos(a) * 0.85 - 0.3, -Math.sin(a) * 0.85, c); }
      this.spike(0, 1.45, 0, 0.9, 0.24, -0.35, 0, c);
      for (const x of [-0.3, 0, 0.3]) this.spike(x, 1.25, 0.45, 0.5, 0.15, 1.6, -x, c);
    }
    if (h === "maren") { this.cap(0.73, 0.64, 0.73, top - 0.05, -0.02, c, 0.62); this.blob(0.4, 0.38, 0.38, 0, 1.45, -0.42, c); this.blob(0.7, 0.6, 0.35, 0, 0.75, -0.45, c); }
    if (h === "bob") { this.cap(0.75, 0.66, 0.75, top - 0.04, 0, c, 0.6); this.blob(0.3, 0.62, 0.62, -0.62, 0.62, -0.05, c); this.blob(0.3, 0.62, 0.62, 0.62, 0.62, -0.05, c); this.blob(0.74, 0.65, 0.4, 0, 0.62, -0.42, c); this.blob(0.62, 0.2, 0.25, 0, 1.12, 0.55, c, [0.3, 0, 0]); }
    if (h === "pony") { this.cap(0.73, 0.64, 0.73, top - 0.05, 0, c, 0.6); this.blob(0.24, 0.62, 0.24, 0, 0.75, -0.85, c, [0.4, 0, 0]); this.blob(0.6, 0.2, 0.25, 0, 1.14, 0.55, c, [0.3, 0, 0]); }
    if (h === "short") { this.cap(0.71, 0.6, 0.71, top - 0.05, 0, c, 0.56); this.blob(0.66, 0.42, 0.3, 0, 0.88, -0.42, c); }
    if (h === "helmet") {
      const steel = new THREE.MeshStandardMaterial({ color: "#b9c2cf", metalness: 0.85, roughness: 0.3 });
      this.cap(0.78, 0.78, 0.78, 0.62, 0, "#b9c2cf", 0.62, 0, steel);
      const nose = new THREE.Mesh(rbox(0.16 * STUD, 0.55 * STUD, 0.1 * STUD, 0.03), steel); nose.position.set(0, 0.85 * STUD, 0.74 * STUD); this.head.add(nose);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.75 * STUD, 0.06 * STUD, 8, 32), steel); rim.rotation.x = Math.PI / 2; rim.position.y = 0.95 * STUD; this.head.add(rim);
      this.spike(0, 1.35, -0.1, 0.6, 0.12, -0.5, 0, c).scale.set(0.6, 1, 2.2);
    }
  }
  setFace(f: Face) { (this.face.material as THREE.MeshStandardMaterial).map = faceTex(f); }
  pose(p: Pose) {
    const u = STUD;
    this.root.visible = p.visible ?? true;
    this.root.position.set(p.pos[0], p.pos[1] + (p.lift ?? 0), p.pos[2]);
    this.root.rotation.y = p.rotY ?? 0;
    const sq = p.squash ?? 1;
    this.root.scale.set(this.size / Math.sqrt(sq), this.size * sq, this.size / Math.sqrt(sq));
    const w = p.walk ?? 0, wa = p.walkAmt ?? 0;
    const sw = Math.sin(w) * 0.75 * wa;
    const sit = p.sit ?? 0;
    this.legL.rotation.x = (p.legL ?? 0) + sw - sit * 1.5;
    this.legR.rotation.x = (p.legR ?? 0) - sw - sit * 1.5;
    this.hip.position.y = -sit * 0.95 * u + Math.abs(Math.cos(w)) * 0.06 * u * wa;
    const aL = p.armL ?? [0, 0], aR = p.armR ?? [0, 0];
    this.armL.rotation.set(aL[0] - sw * 0.9, 0, -aL[1]);
    this.armR.rotation.set(aR[0] + sw * 0.9, 0, aR[1]);
    const h = p.head ?? [0, 0, 0];
    this.head.rotation.set(h[0], h[1], h[2]);
    this.body.rotation.set(p.lean ?? 0, 0, p.side ?? 0);
    if (p.face) this.setFace(p.face);
  }
}

// ---------------- the spoon ----------------
let spoonGeo: THREE.BufferGeometry | null = null;
/** a table spoon ~0.5 m long in "hero" scale 1 (the swarm scales it); +z = tip of the bowl */
export function spoonGeometry() {
  if (spoonGeo) return spoonGeo;
  const bowl = new THREE.SphereGeometry(0.5, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  bowl.scale(0.17, 0.1, 0.24); bowl.translate(0, 0.02, 0.17);
  const rim = new THREE.TorusGeometry(0.5, 0.06, 6, 20); rim.rotateX(Math.PI / 2); rim.scale(0.17, 0.4, 0.24); rim.translate(0, 0.02, 0.17);
  const neck = new THREE.CylinderGeometry(0.014, 0.022, 0.1, 8); neck.rotateX(Math.PI / 2); neck.translate(0, 0.03, 0.02);
  const handle = new THREE.BoxGeometry(0.035, 0.016, 0.3); handle.translate(0, 0.04, -0.17);
  const end = new THREE.CylinderGeometry(0.035, 0.035, 0.016, 12); end.translate(0, 0.04, -0.32);
  const parts = [bowl, rim, neck, handle, end].map((g) => g.toNonIndexed());
  for (const g of parts) { g.deleteAttribute("uv"); }
  // merge by hand (all non-indexed, same attributes)
  const pos: number[] = [], nor: number[] = [];
  for (const g of parts) { pos.push(...(g.getAttribute("position").array as Float32Array)); nor.push(...(g.getAttribute("normal").array as Float32Array)); }
  spoonGeo = new THREE.BufferGeometry();
  spoonGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  spoonGeo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return spoonGeo;
}
export const spoonMat = () => new THREE.MeshStandardMaterial({ color: "#e8edf4", metalness: 1, roughness: 0.18, envMapIntensity: 1.3 });
