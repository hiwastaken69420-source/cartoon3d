// The blocky town of Aethervale and everything in it, posed per frame from story time (story.ts).
// Lighting follows the cartoon-3D recipe: a warm/cool key sun per scene, a sky-ground hemisphere fill for the ambient,
// a camera-relative rim light, scene fog, emissive glows for the bloom, a per-scene grade after tone mapping.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Avatar, Outfit, Face, STUD, rbox, plastic, cloth, spoonGeometry, spoonMat } from "./avatar";
import { NOINK } from "./ink";
import { grassMat, cobbleMat, stoneMat, brickMat, plasterMat, woodMat, slateMat, barkMat, leafMat, glassMat, metalMat, flowerMat, awningMat, cloudTexture } from "./mats";
import {
  ALLEY, YARD, CRYSTAL, EV, Light, SHOTS, shotById, V3, backOut, camAt, clamp01, easeIn, easeOut, glide, hash, lerp, lerp3, ramp, smooth,
} from "./story";

// ---------------- light presets ----------------
type LP = {
  sunAz: number; sunEl: number; sun: string; sunI: number; hemiSky: string; hemiGround: string; hemiI: number;
  rim: string; rimI: number; fog: string; fogNear: number; fogFar: number; top: string; hor: string; bot: string; glow: string; env: number;
};
export const LP: Record<Light, LP> = {
  golden: { sunAz: 205, sunEl: 17, sun: "#ffb46a", sunI: 3.4, hemiSky: "#9fb4ff", hemiGround: "#7a5a44", hemiI: 1.05, rim: "#ffcf96", rimI: 1.6, fog: "#f0c0a0", fogNear: 90, fogFar: 1100, top: "#4e63b8", hor: "#ffc489", bot: "#f2a27c", glow: "#ffd9a0", env: 0.55 },
  rain: { sunAz: 120, sunEl: 55, sun: "#9db2dc", sunI: 1.1, hemiSky: "#6a7cb0", hemiGround: "#252838", hemiI: 1.0, rim: "#9fc4ff", rimI: 1.1, fog: "#3a4670", fogNear: 8, fogFar: 85, top: "#1a2346", hor: "#55648e", bot: "#3a4670", glow: "#55648e", env: 0.35 },
  summer: { sunAz: 140, sunEl: 48, sun: "#fff0d2", sunI: 3.1, hemiSky: "#bcd6ff", hemiGround: "#6f9150", hemiI: 1.05, rim: "#ffffff", rimI: 0.7, fog: "#c8dcf0", fogNear: 120, fogFar: 1200, top: "#2c68d2", hor: "#a6d2f6", bot: "#a6d2f6", glow: "#ffffff", env: 0.6 },
  autumn: { sunAz: 215, sunEl: 24, sun: "#ffbe78", sunI: 3.1, hemiSky: "#c4b2e0", hemiGround: "#8a6040", hemiI: 0.95, rim: "#ffd3a0", rimI: 1.2, fog: "#f0c8a8", fogNear: 90, fogFar: 1100, top: "#5f74c4", hor: "#ffd2a0", bot: "#f0b080", glow: "#ffe0b0", env: 0.55 },
  winter: { sunAz: 165, sunEl: 22, sun: "#e4ecff", sunI: 2.4, hemiSky: "#cfe0ff", hemiGround: "#e6edf8", hemiI: 1.05, rim: "#dbe8ff", rimI: 1.0, fog: "#d6e4f4", fogNear: 25, fogFar: 260, top: "#7090c4", hor: "#e2ecf8", bot: "#e2ecf8", glow: "#ffffff", env: 0.6 },
  spring: { sunAz: 130, sunEl: 40, sun: "#fff2dc", sunI: 3.1, hemiSky: "#c4d8ff", hemiGround: "#7aa058", hemiI: 1.05, rim: "#fff0f6", rimI: 0.9, fog: "#e8dce8", fogNear: 120, fogFar: 1200, top: "#3a78da", hor: "#ffd8ea", bot: "#ffd8ea", glow: "#ffffff", env: 0.6 },
  storm: { sunAz: 15, sunEl: 38, sun: "#a8a4c8", sunI: 1.6, hemiSky: "#5a5a78", hemiGround: "#24222c", hemiI: 1.15, rim: "#a0acd0", rimI: 1.4, fog: "#2e2c3c", fogNear: 40, fogFar: 600, top: "#121220", hor: "#3e3a50", bot: "#2e2c3c", glow: "#7a5aa8", env: 0.4 },
  break: { sunAz: 205, sunEl: 17, sun: "#ffb46a", sunI: 3.4, hemiSky: "#9fb4ff", hemiGround: "#7a5a44", hemiI: 1.05, rim: "#ffcf96", rimI: 1.6, fog: "#f0c0a0", fogNear: 90, fogFar: 1100, top: "#4e63b8", hor: "#ffc489", bot: "#f2a27c", glow: "#ffd9a0", env: 0.55 },
};
const blendLP = (a: LP, b: LP, t: number): LP => {
  const c = (x: string, y: string) => "#" + new THREE.Color(x).lerp(new THREE.Color(y), t).getHexString();
  const o = { ...a } as Record<string, number | string>;
  for (const k of Object.keys(a) as (keyof LP)[]) {
    const x = a[k], y = b[k];
    o[k] = typeof x === "number" ? lerp(x, y as number, t) : c(x, y as string);
  }
  return o as unknown as LP;
};
export const lightAt = (light: Light, f: number): LP => (light === "break" ? blendLP(LP.storm, LP.golden, smooth(ramp(f, EV.sun - 10, 1608))) : LP[light]);

// ---------------- painted textures ----------------
const cvTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) => {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h; draw(cv.getContext("2d")!);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
};
/** baseplate studs: a lit top highlight + a soft shadow ring per stud, tile = 2 studs */
const studTex = (base: string, repeat: [number, number], noise = 0.05) => cvTex(256, 256, (g) => {
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? "0,0,0" : "255,255,255"},${noise * Math.random()})`; g.fillRect(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 14, 6 + Math.random() * 14); }
  for (const [x, y] of [[64, 64], [192, 64], [64, 192], [192, 192]]) {
    g.fillStyle = "rgba(0,0,0,0.22)"; g.beginPath(); g.arc(x + 4, y + 5, 30, 0, Math.PI * 2); g.fill();
    g.fillStyle = base; g.beginPath(); g.arc(x, y, 28, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(255,255,255,0.22)"; g.beginPath(); g.arc(x - 6, y - 6, 18, Math.PI, Math.PI * 1.8); g.lineWidth = 6; g.strokeStyle = "rgba(255,255,255,0.3)"; g.stroke();
  }
  g.strokeStyle = "rgba(0,0,0,0.08)"; g.lineWidth = 3; g.strokeRect(0, 0, 256, 256);
}, repeat);
const tileTex = (a: string, b: string, repeat: [number, number]) => cvTex(256, 256, (g) => {
  g.fillStyle = b; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const o = (y % 2) * 32; g.fillStyle = new THREE.Color(a).offsetHSL(0, 0, (Math.random() - 0.5) * 0.06).getStyle();
    g.fillRect(x * 64 + o + 3, y * 64 + 3, 58, 58);
  }
}, repeat);
const glowTex = cvTex.bind(null, 128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.25, "rgba(255,255,255,0.55)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
});
const ringTex = cvTex.bind(null, 256, 256, (g) => {
  const r = g.createRadialGradient(128, 128, 70, 128, 128, 128);
  r.addColorStop(0, "rgba(255,255,255,0)"); r.addColorStop(0.7, "rgba(255,255,255,0.9)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 256, 256);
});
const puffTex = cvTex.bind(null, 128, 128, (g) => {
  for (let i = 0; i < 7; i++) {
    const x = 40 + Math.random() * 48, y = 40 + Math.random() * 48, rr = 22 + Math.random() * 18;
    const r = g.createRadialGradient(x, y, 0, x, y, rr); r.addColorStop(0, "rgba(255,255,255,0.85)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
  }
});

/** game-style chat bubble (white rounded box, tail, heavy black text) */
const bubbleCache = new Map<string, THREE.CanvasTexture>();
export function bubbleTex(text: string) {
  if (bubbleCache.has(text)) return bubbleCache.get(text)!;
  const fs = 64, pad = 34;
  const m = document.createElement("canvas").getContext("2d")!; m.font = `800 ${fs}px CapMontserrat, Montserrat, Arial Black, sans-serif`;
  const tw = Math.ceil(m.measureText(text).width), W = tw + pad * 2, H = fs + pad * 2 + 30;
  const t = cvTex(W, H, (g) => {
    g.fillStyle = "rgba(0,0,0,0.25)"; rr(g, 6, 10, W - 8, H - 34, 30); g.fill();
    g.fillStyle = "#ffffff"; rr(g, 2, 2, W - 8, H - 36, 30); g.fill();
    g.beginPath(); g.moveTo(W / 2 - 22, H - 36); g.lineTo(W / 2, H - 4); g.lineTo(W / 2 + 22, H - 36); g.closePath(); g.fill();
    g.fillStyle = "#16161a"; g.font = m.font; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, W / 2 - 2, (H - 34) / 2 + 2);
  });
  bubbleCache.set(text, t); return t;
}
function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

// ---------------- outfits ----------------
const SKINS = ["#f2c9a0", "#e0ac7e", "#c68a5c", "#8d5a3b", "#f5d2b0", "#f8d35a"];
const SHIRTS = ["#e85d5d", "#4a90e2", "#f2c45a", "#86cfa8", "#ee8f6e", "#b39cea", "#5fc4d8", "#f39bc4", "#7a8cff", "#9bd16b"];
const PANTS = ["#3b4a7a", "#4d3a2c", "#2f5a4a", "#5a4a6a", "#2c2c38", "#6a5040"];
const HAIRC = ["#3a2618", "#1b1b22", "#8a5a2a", "#e8c070", "#b84a2a", "#6a4a8a"];
const HAIRS = ["short", "bob", "pony", "kai", "short", "bob"] as const;
const KAI: Outfit = { skin: "#f2c9a0", shirt: "#5fae4e", pants: "#4d3a2c", hair: "kai", hairCol: "#5a3a20", emblem: "belt" };
const KAI_OLD: Outfit = { ...KAI, shirt: "#3f8f46", pants: "#3a2c22", emblem: "sash", emblemCol: "#e8edf4" };
const RIVEN: Outfit = { skin: "#f5d2b0", shirt: "#2f5fc8", pants: "#20243a", hair: "riven", hairCol: "#e8f2ff", emblem: "bolt", emblemCol: "#ffe14a" };
const MAREN: Outfit = { skin: "#e0ac7e", shirt: "#8a8f9c", pants: "#4a3a30", hair: "maren", hairCol: "#d8d8de", emblem: "apron" };
const GIRL: Outfit = { skin: "#c68a5c", shirt: "#f39bc4", pants: "#5a4a6a", hair: "pony", hairCol: "#1b1b22", emblem: "star", emblemCol: "#fff3a0" };
const BOY: Outfit = { skin: "#f2c9a0", shirt: "#3a3550", pants: "#2c2c38", hair: "short", hairCol: "#1b1b22" };
const KNIGHT: Outfit = { skin: "#e0ac7e", shirt: "#9aa6b6", pants: "#5a6478", hair: "helmet", hairCol: "#d03a3a", emblem: "crest", emblemCol: "#d03a3a", shoes: "#4a4f5a" };
const MAGE_F: Outfit = { skin: "#f5d2b0", shirt: "#c8402a", pants: "#5a2020", hair: "bob", hairCol: "#b84a2a", emblem: "sash", emblemCol: "#ffb02e" };
const MAGE_I: Outfit = { skin: "#8d5a3b", shirt: "#4ab0e0", pants: "#204060", hair: "short", hairCol: "#e8f2ff", emblem: "sash", emblemCol: "#e0faff" };
const KING: Outfit = { skin: "#1a1028", shirt: "#1a1028", pants: "#1a1028", hair: "none", hairCol: "#000", shoes: "#1a1028" };

// ---------------- constants ----------------
const T: V3 = [0, 0, -2.55];          // where a kid stands to touch the crystal
const K0: V3 = [0.5, 0, 2.0];         // Kai waiting in line
const KB: V3 = [0, 0, 3.9];           // Kai on the battlefield
const RB: V3 = [-2.2, 0, 1.4];        // Riven on the battlefield
const KING_P: V3 = [0, 0, -22];
const KING_S = 6;
const CRY_Y = 2.3;
const N_SPOONS = 10000;

type Puff = { sp: THREE.Sprite; mat: THREE.SpriteMaterial };

const SKY_VS = `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const SKY_FS = `uniform vec3 top, hor, bot, glow, sunDir, cLit, cShade; uniform float flash, cAmt; uniform sampler2D clouds; varying vec3 vD;
  void main(){ float y = vD.y; vec3 c = y > 0.0 ? mix(hor, top, pow(clamp(y / 0.6, 0.0, 1.0), 0.65)) : mix(hor, bot, clamp(-y * 6.0, 0.0, 1.0));
    float s = max(dot(vD, sunDir), 0.0); c += glow * (pow(s, 10.0) * 0.4 + pow(s, 300.0) * 1.5);
    if (y > 0.0) {
      vec2 uv = vec2(atan(vD.x, vD.z) / 6.2831853 + 0.5, pow(clamp(y, 0.0, 1.0), 0.8));
      vec4 cl = texture2D(clouds, uv);
      vec3 cc = mix(cShade, cLit, cl.r) + glow * pow(s, 6.0) * 0.5 * cl.r;
      c = mix(c, cc, cl.g * cAmt * smoothstep(0.0, 0.06, y));
    }
    c += vec3(0.75, 0.7, 1.0) * flash * (0.4 + 0.6 * clamp(y * 2.0, 0.0, 1.0));
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`;

export class World {
  root = new THREE.Group();
  sun = new THREE.DirectionalLight("#ffffff", 3);
  rim = new THREE.DirectionalLight("#ffffff", 1);
  hemi = new THREE.HemisphereLight("#ffffff", "#444444", 1);
  sky: THREE.Mesh; skyU: Record<string, THREE.IUniform>;
  fog = new THREE.Fog("#ffffff", 50, 500);
  // cast
  kai = new Avatar(KAI, 0.82); kaiOld = new Avatar(KAI_OLD, 1);
  riven = new Avatar(RIVEN, 0.84); maren = new Avatar(MAREN, 0.95);
  girl = new Avatar(GIRL, 0.8); boy = new Avatar(BOY, 0.8);
  crowd: { a: Avatar; p: V3; ry: number; seed: number }[] = [];
  knights: { a: Avatar; p: V3 }[] = [];
  mageF = new Avatar(MAGE_F, 0.95); mageI = new Avatar(MAGE_I, 0.95);
  guards: { a: Avatar; p: V3 }[] = [];
  king = new Avatar(KING, KING_S);
  plates: { m: THREE.Mesh; parent: THREE.Object3D; at: number; v: V3; spin: V3 }[] = [];
  flyPlates: THREE.Mesh[] = [];
  // props / fx
  crystal: THREE.Mesh; crystalMat: THREE.MeshStandardMaterial; crystalLight = new THREE.PointLight("#7fe8ff", 0, 14, 1.6);
  crystalHalo: THREE.Sprite; spoonText: THREE.Sprite;
  kingLight = new THREE.PointLight("#b45cff", 0, 40, 1.6);
  forgeLight = new THREE.PointLight("#ff8a3a", 6, 9, 1.6);
  lampLight = new THREE.PointLight("#ffb860", 0, 14, 1.4);
  glows: { sp: THREE.Sprite; mat: THREE.SpriteMaterial }[] = [];
  puffs: Puff[] = [];
  bolts: THREE.Mesh[] = []; boltMat: THREE.MeshBasicMaterial;
  rain: THREE.InstancedMesh; flakes: THREE.InstancedMesh; flakeMat: THREE.MeshBasicMaterial;
  spoons: THREE.InstancedMesh; hero: THREE.Mesh;
  debris: THREE.InstancedMesh;
  bubbles: THREE.Sprite[] = [];
  rays: THREE.Mesh[] = [];
  bandL: THREE.Mesh; bandR: THREE.Mesh;
  umbrella = new THREE.Group();
  portal: THREE.Mesh;
  yard = new THREE.Group(); yardLeaf: THREE.MeshStandardMaterial; yardTree: THREE.Mesh[] = []; snowCover: THREE.Mesh[] = []; yardGround: THREE.MeshStandardMaterial;
  private dummy = new THREE.Object3D();

  constructor(gl: THREE.WebGLRenderer) {
    const R = this.root;
    // environment map for metal (spoons, armor)
    const pm = new THREE.PMREMGenerator(gl); this.pm = pm;
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.envTex = env;
    // lights
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera; sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 200;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;
    R.add(this.sun, this.sun.target, this.rim, this.rim.target, this.hemi);
    // sky dome
    this.skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, glow: { value: new THREE.Color() }, flash: { value: 0 },
      clouds: { value: cloudTexture() }, cLit: { value: new THREE.Color() }, cShade: { value: new THREE.Color() }, cAmt: { value: 1 } };
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU,
      vertexShader: SKY_VS, fragmentShader: SKY_FS,
    }));
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK); R.add(this.sky);
    this.buildTown(env);
    this.buildAlley();
    this.buildYard();
    this.mergeStatic(this.root);
    this.buildCast(env);
    this.buildFx(env);
  }
  envTex: THREE.Texture;
  pm: THREE.PMREMGenerator;
  private envCache = new Map<string, THREE.Texture>();
  /** image-based ambient from this scene's own sky (the "Future lighting" look): PMREM of the sky dome, cached */
  private envFor(key: string) {
    if (!this.envCache.has(key)) {
      const sc = new THREE.Scene(); const m = this.sky.clone(); m.position.set(0, 0, 0); m.layers.set(0); sc.add(m);
      const ground = new THREE.Mesh(new THREE.CircleGeometry(800, 32), new THREE.MeshBasicMaterial({ color: this.skyU.bot.value.clone().multiplyScalar(0.35).lerp(new THREE.Color("#4a6a30"), 0.4) }));
      ground.rotation.x = -Math.PI / 2; ground.position.y = -5; sc.add(ground);
      this.envCache.set(key, this.pm.fromScene(sc, 0.03, 0.1, 2000).texture);
    }
    return this.envCache.get(key)!;
  }
  /** debug: visible characters closer than 0.8 m (feet positions) -> list of messages */
  overlaps(f: number) {
    const v = this.allAvatars().filter((a) => a.root.visible && a.root.parent);
    const out: string[] = [];
    for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) {
      const a = v[i].root.position, b = v[j].root.position, d = Math.hypot(a.x - b.x, a.z - b.z);
      if (d < (globalThis as unknown as { __ovl?: number }).__ovl! && Math.abs(a.y - b.y) < 1.5) out.push(`f${f} ${v[i].o.shirt}/${v[i].o.hair} vs ${v[j].o.shirt}/${v[j].o.hair} d=${d.toFixed(2)} at ${a.x.toFixed(1)},${a.z.toFixed(1)}`);
    }
    return out;
  }
  private _avs?: Avatar[];
  allAvatars() { return this._avs ??= [this.kai, this.kaiOld, this.riven, this.maren, this.girl, this.boy, this.mageF, this.mageI, this.king, ...this.crowd.map((c) => c.a), ...this.knights.map((k) => k.a), ...this.guards.map((g) => g.a)]; }
  private _mats?: THREE.MeshStandardMaterial[];
  stdMats() {
    if (!this._mats) {
      const set = new Set<THREE.MeshStandardMaterial>();
      this.root.traverse((o) => { const mm = (o as THREE.Mesh).material; for (const m of (Array.isArray(mm) ? mm : [mm]) as THREE.MeshStandardMaterial[]) if (m && m.isMeshStandardMaterial) set.add(m); });
      this._mats = [...set];
    }
    return this._mats;
  }

  // ===================================================== TOWN =====================================================
  private add(geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], p: V3, parent: THREE.Object3D = this.root, rot: V3 = [0, 0, 0]) {
    const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.rotation.set(...rot); m.castShadow = true; m.receiveShadow = true; m.userData.static = true; parent.add(m); return m;
  }
  private buildClouds() {
    const mat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1, emissive: "#ffffff", emissiveIntensity: 0.25 });
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + hash(i) * 0.2, d = 260 + hash(i + 9) * 200, y = 70 + hash(i + 3) * 90;
      const g = new THREE.Group(); g.position.set(Math.cos(a) * d, y, Math.sin(a) * d); g.rotation.y = -a;
      const n = 3 + Math.floor(hash(i + 5) * 3);
      for (let k = 0; k < n; k++) { const w = 18 + hash(i * 7 + k) * 26; const m = new THREE.Mesh(rbox(w, w * 0.45, w * 0.7, 3), mat); m.position.set((k - n / 2) * 14, hash(i + k) * 6, hash(k * 3 + i) * 8); g.add(m); }
      this.root.add(g);
    }
  }
  private house(p: V3, w: number, d: number, h: number, wall: string, roof: string, ry: number, parent: THREE.Object3D = this.root, detail = true) {
    const g = new THREE.Group(); g.position.set(...p); g.rotation.y = ry; parent.add(g);
    const base = 1.3, beam = woodMat("#3e2a1c", false), frame = woodMat("#e8dcc4", false), shut = woodMat(["#3a6a8a", "#6a3a3a", "#3a6a4a", "#7a6a3a"][Math.floor(hash(p[0] * 3 + p[2]) * 4)], true);
    this.add(new THREE.BoxGeometry(w, base, d), stoneMat("#9a948a", [w / 3, 0.5]), [0, base / 2, 0], g);
    this.add(new THREE.BoxGeometry(w - 0.06, h - base, d - 0.06), plasterMat(wall), [0, base + (h - base) / 2, 0], g);
    // timber frame on the front and back
    for (const zf of [d / 2 + 0.04, -d / 2 - 0.04]) {
      this.add(new THREE.BoxGeometry(w + 0.1, 0.2, 0.12), beam, [0, base, zf], g);
      this.add(new THREE.BoxGeometry(w + 0.1, 0.2, 0.12), beam, [0, h - 0.05, zf], g);
      if (detail) {
        const n = Math.max(2, Math.round(w / 1.7));
        for (let i = 0; i <= n; i++) this.add(new THREE.BoxGeometry(0.18, h - base, 0.12), beam, [-w / 2 + (i * w) / n, base + (h - base) / 2, zf], g);
        if (h - base > 2.6) this.add(new THREE.BoxGeometry(w + 0.1, 0.16, 0.12), beam, [0, base + (h - base) * 0.52, zf], g);
        const br = this.add(new THREE.BoxGeometry(0.15, Math.hypot(w / n, (h - base) * 0.5), 0.1), beam, [-w / 2 + w / n / 2, base + (h - base) * 0.76, zf], g);
        br.rotation.z = Math.atan2(w / n, (h - base) * 0.5);
      }
    }
    // gable roof (slate) with an overhang + ridge
    const shape = new THREE.Shape(); shape.moveTo(-w / 2 - 0.6, -0.1); shape.lineTo(0, h * 0.5 + 0.9); shape.lineTo(w / 2 + 0.6, -0.1); shape.lineTo(w / 2 + 0.6, -0.35); shape.lineTo(0, h * 0.5 + 0.62); shape.lineTo(-w / 2 - 0.6, -0.35); shape.closePath();
    const rg = new THREE.ExtrudeGeometry(shape, { depth: d + 0.9, bevelEnabled: false }); rg.translate(0, 0, -(d + 0.9) / 2);
    const uv = rg.getAttribute("uv"); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.35, uv.getY(i) * 0.35);
    this.add(rg, slateMat(roof), [0, h, 0], g);
    const gable = new THREE.Shape(); gable.moveTo(-w / 2, 0); gable.lineTo(0, h * 0.5 + 0.6); gable.lineTo(w / 2, 0); gable.closePath();
    const gg = new THREE.ExtrudeGeometry(gable, { depth: d - 0.06, bevelEnabled: false }); gg.translate(0, 0, -(d - 0.06) / 2);
    this.add(gg, plasterMat(wall), [0, h, 0], g);
    this.add(new THREE.BoxGeometry(0.25, 0.25, d + 1.0), beam, [0, h + h * 0.5 + 0.82, 0], g);
    // windows with frames, glass, shutters and flower boxes
    const floors = Math.max(1, Math.floor((h - base) / 2.4));
    const cols = w > 6 ? [-w / 3, 0, w / 3] : [-w / 4, w / 4];
    for (let fl = 0; fl <= floors; fl++) for (const x of cols) {
      if (fl === 0 && x === cols[cols.length - 1]) continue;
      const y = fl === 0 ? 1.7 : base + 0.6 + (fl - 0.5) * ((h - base) / floors) + 0.6;
      if (y > h - 0.6) continue;
      this.add(new THREE.BoxGeometry(1.0, 1.25, 0.1), frame, [x, y, d / 2 + 0.06], g);
      this.add(new THREE.BoxGeometry(0.8, 1.05, 0.1), glassMat(), [x, y, d / 2 + 0.08], g);
      this.add(new THREE.BoxGeometry(0.06, 1.05, 0.12), frame, [x, y, d / 2 + 0.1], g);
      this.add(new THREE.BoxGeometry(0.8, 0.06, 0.12), frame, [x, y, d / 2 + 0.1], g);
      if (detail) {
        for (const sx of [-0.72, 0.72]) this.add(new THREE.BoxGeometry(0.42, 1.2, 0.06), shut, [x + sx, y, d / 2 + 0.07], g);
        if (fl > 0) { this.add(new THREE.BoxGeometry(1.0, 0.25, 0.3), woodMat("#6b4a2e", true), [x, y - 0.72, d / 2 + 0.2], g); this.add(new THREE.SphereGeometry(0.5, 10, 6), flowerMat(["#e84a5a", "#f2c84a", "#c86ae8", "#ffffff"][Math.floor(hash(x + y + p[0]) * 4)]), [x, y - 0.55, d / 2 + 0.22], g).scale.set(0.95, 0.35, 0.3); }
      }
    }
    // door
    const dx = cols[cols.length - 1];
    this.add(new THREE.BoxGeometry(1.4, 2.4, 0.16), stoneMat("#8a847a", [0.5, 0.6]), [dx, 1.2, d / 2 + 0.05], g);
    this.add(new THREE.BoxGeometry(1.05, 2.1, 0.16), woodMat("#5a3a22", true, [1, 1]), [dx, 1.05, d / 2 + 0.09], g);
    this.add(new THREE.SphereGeometry(0.06, 8, 6), metalMat("#c8a040", 0.3), [dx + 0.35, 1.05, d / 2 + 0.2], g);
    if (hash(p[0] + p[2]) > 0.45) { this.add(new THREE.BoxGeometry(0.8, 2.6, 0.8), brickMat([0.6, 1]), [-w / 3, h + h * 0.4, -d / 6], g); this.add(new THREE.BoxGeometry(1.0, 0.18, 1.0), stoneMat(), [-w / 3, h + h * 0.4 + 1.35, -d / 6], g); }
    return g;
  }
  private tree(p: V3, leaf: string | THREE.Material, s = 1, parent: THREE.Object3D = this.root) {
    const g = new THREE.Group(); g.position.set(...p); g.scale.setScalar(s); g.rotation.y = hash(p[0] + p[2] * 3) * 6; parent.add(g);
    this.add(new THREE.CylinderGeometry(0.28, 0.42, 3.6, 10), barkMat(), [0, 1.8, 0], g);
    const L = typeof leaf === "string" ? leafMat(leaf) : leaf, out: THREE.Mesh[] = [];
    const k = hash(p[0] * 7 + p[2]);
    for (const [x, y, z, r] of [[0, 4.4, 0, 2.1], [1.1, 3.8, 0.4, 1.4], [-1.0, 3.9, -0.3, 1.5], [0.3, 5.6, -0.2, 1.4], [-0.4, 4.2, 1.0, 1.3], [0.5, 4.0, -1.1, 1.3]] as number[][]) {
      const m = this.add(new THREE.IcosahedronGeometry(r * (0.9 + k * 0.2), 2), L, [x, y, z], g); m.scale.y = 0.82; out.push(m);
    }
    return out;
  }
  private lamp(p: V3, parent: THREE.Object3D = this.root) {
    const iron = metalMat("#2a2a30", 0.45);
    this.add(new THREE.CylinderGeometry(0.08, 0.12, 3.4, 10), iron, [p[0], 1.7, p[2]], parent);
    this.add(new THREE.CylinderGeometry(0.22, 0.26, 0.25, 10), iron, [p[0], 0.12, p[2]], parent);
    this.add(new THREE.BoxGeometry(0.46, 0.1, 0.46), iron, [p[0], 3.35, p[2]], parent);
    this.add(new THREE.ConeGeometry(0.38, 0.32, 4), iron, [p[0], 4.0, p[2]], parent).rotation.y = Math.PI / 4;
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.36), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffd38a").multiplyScalar(1.6) }));
    bulb.position.set(p[0], 3.62, p[2]); bulb.layers.set(NOINK); parent.add(bulb);
    for (const [dx, dz] of [[0.2, 0.2], [-0.2, 0.2], [0.2, -0.2], [-0.2, -0.2]]) this.add(new THREE.BoxGeometry(0.05, 0.52, 0.05), iron, [p[0] + dx, 3.62, p[2] + dz], parent);
  }
  private battlements(x0: number, z0: number, x1: number, z1: number, y: number, t: number, mat: THREE.Material) {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(L / 1.6), ry = Math.atan2(x1 - x0, z1 - z0);
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; this.add(new THREE.BoxGeometry(t, 0.9, 0.8), mat, [x0 + (x1 - x0) * u, y + 0.45, z0 + (z1 - z0) * u], this.root, [0, ry, 0]); }
  }
  private tower(p: V3, r: number, h: number, mat: THREE.Material, roof: THREE.Material, flag = true) {
    this.add(new THREE.CylinderGeometry(r, r * 1.08, h, 16), mat, [p[0], p[1] + h / 2, p[2]]);
    this.add(new THREE.CylinderGeometry(r * 1.15, r * 1.15, 0.8, 16), mat, [p[0], p[1] + h + 0.4, p[2]]);
    this.add(new THREE.ConeGeometry(r * 1.3, r * 2.6, 16), roof, [p[0], p[1] + h + 0.8 + r * 1.3, p[2]]);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; this.add(new THREE.BoxGeometry(0.35, 0.9, 0.12), glassMat(), [p[0] + Math.sin(a) * r * 1.01, p[1] + h * 0.7, p[2] + Math.cos(a) * r * 1.01], this.root, [0, a, 0]); }
    if (flag) {
      const top = p[1] + h + 0.8 + r * 2.6;
      this.add(new THREE.CylinderGeometry(0.06, 0.06, 3, 6), metalMat("#2a2a30", 0.4), [p[0], top + 1.2, p[2]]);
      this.add(new THREE.BoxGeometry(1.8, 1.0, 0.04), cloth("#24408a"), [p[0] + 0.9, top + 2.2, p[2]]);
    }
  }
  /** the city wall: a ring of crenellated curtain walls and round towers, with a gatehouse on the royal road */
  private cityWall() {
    const R = 70, st = stoneMat("#a8a090", [8, 2]), roof = slateMat("#2e3a52", [2, 2]), n = 14;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2 + Math.PI / n, a1 = ((i + 1) / n) * Math.PI * 2 + Math.PI / n;
      const x0 = Math.sin(a0) * R, z0 = Math.cos(a0) * R, x1 = Math.sin(a1) * R, z1 = Math.cos(a1) * R;
      const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0);
      this.add(new THREE.BoxGeometry(2.4, 9, L), st, [(x0 + x1) / 2, 4.5, (z0 + z1) / 2], this.root, [0, ry, 0]);
      this.battlements(x0, z0, x1, z1, 9, 2.5, st);
      this.tower([x1, 0, z1], 3.2, 14, st, roof, i % 2 === 0);
    }
    // gatehouse over the road (at -z)
    const gz = -R;
    for (const sx of [-1, 1]) this.tower([sx * 6, 0, gz], 3.6, 17, st, roof);
    this.add(new THREE.BoxGeometry(9, 5, 4), st, [0, 11.5, gz]);
    this.add(new THREE.BoxGeometry(5, 9, 0.4), woodMat("#4a3020", true, [2, 3]), [0, 4.5, gz + 1.8]);
  }
  /** the royal castle on its hill behind the plaza: keep, inner towers, curtain wall, flags */
  private castle() {
    const st = stoneMat("#d4ccbe", [6, 3]), roof = slateMat("#2e3a66", [3, 2]);
    const B = 0; // the castle stands on the flat plain (user: no hill)
    this.add(new THREE.BoxGeometry(46, 12, 30), st, [0, B + 6, -122]);
    this.battlements(-23, -107, 23, -107, B + 12, 1.0, st);
    for (const [x, z] of [[-23, -107], [23, -107], [-23, -137], [23, -137]]) this.tower([x, B, z], 4, 20, st, roof);
    this.add(new THREE.BoxGeometry(20, 30, 16), st, [0, B + 15, -125]);        // the keep
    this.battlements(-10, -117, 10, -117, B + 30, 1.0, st);
    for (const [x, z, h] of [[-10, -117, 40], [10, -117, 40], [0, -133, 46]]) this.tower([x, B, z], 3.2, h, st, roof);
    for (let i = 0; i < 5; i++) { this.add(new THREE.BoxGeometry(1.2, 2.6, 0.2), glassMat(), [-6 + i * 3, B + 22, -116.9]); this.add(new THREE.BoxGeometry(1.2, 2.6, 0.2), glassMat(), [-6 + i * 3, B + 14, -116.9]); }
    this.add(new THREE.BoxGeometry(6, 8, 0.4), woodMat("#4a3020", true, [2, 3]), [0, B + 4, -106.8]);
    // the road up the hill
    const road = this.add(new THREE.PlaneGeometry(7, 40), cobbleMat(40), [0, 0.016, -88], this.root, [-Math.PI / 2, 0, 0]); road.castShadow = false;
  }
  private church(p: V3, ry: number) {
    const g = new THREE.Group(); g.position.set(...p); g.rotation.y = ry; this.root.add(g);
    const st = stoneMat("#c8c0b0", [3, 2]), roof = slateMat("#3a4256", [3, 3]);
    this.add(new THREE.BoxGeometry(9, 10, 18), st, [0, 5, 0], g);
    const sh = new THREE.Shape(); sh.moveTo(-5.2, 0); sh.lineTo(0, 5.5); sh.lineTo(5.2, 0); sh.closePath();
    const rg = new THREE.ExtrudeGeometry(sh, { depth: 18.8, bevelEnabled: false }); rg.translate(0, 0, -9.4); this.add(rg, roof, [0, 10, 0], g);
    this.add(new THREE.BoxGeometry(5, 22, 5), st, [0, 11, 10], g);
    this.add(new THREE.ConeGeometry(3.9, 14, 4), roof, [0, 29, 10], g).rotation.y = Math.PI / 4;
    this.add(new THREE.CircleGeometry(1.6, 24), glassMat(), [0, 15, 12.55], g);
    for (const z of [-6, -2, 2, 6]) for (const sx of [-1, 1]) this.add(new THREE.BoxGeometry(0.2, 3.6, 1.2), glassMat(), [sx * 4.55, 6, z], g);
  }
  /** static set dressing -> one merged mesh per material (thousands of draw calls -> dozens; same picture) */
  private mergeStatic(parent: THREE.Object3D) {
    parent.updateMatrixWorld(true);
    const groups = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[]; cast: boolean }>();
    const victims: THREE.Mesh[] = [];
    parent.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.userData.static || Array.isArray(m.material) || m === this.crystal) return;
      let a: THREE.Object3D | null = m.parent; while (a && a !== parent) { if (a === this.yard) return; a = a.parent; }
      const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()); g.applyMatrix4(m.matrixWorld);
      for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv", "color"].includes(k)) g.deleteAttribute(k);
      if (!g.getAttribute("uv")) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute("position").count * 2), 2));
      const key = m.material.uuid + (m.castShadow ? "s" : "n") + (g.getAttribute("color") ? "c" : "");
      if (!groups.has(key)) groups.set(key, { mat: m.material, geos: [], cast: m.castShadow });
      groups.get(key)!.geos.push(g); victims.push(m);
    });
    for (const m of victims) m.parent!.remove(m);
    for (const { mat, geos, cast } of groups.values()) {
      const merged = mergeGeometries(geos, false); if (!merged) continue;
      const mm = new THREE.Mesh(merged, mat); mm.castShadow = cast; mm.receiveShadow = true; mm.frustumCulled = false; parent.add(mm);
    }
  }
  private stall(p: V3, ry: number, a: string, b: string) {
    const g = new THREE.Group(); g.position.set(...p); g.rotation.y = ry; this.root.add(g);
    const wood = woodMat("#7a5634", true);
    this.add(new THREE.BoxGeometry(2.6, 0.9, 1.1), wood, [0, 0.45, 0], g);
    this.add(new THREE.BoxGeometry(2.8, 0.08, 1.3), woodMat("#8a6440", false), [0, 0.92, 0], g);
    for (const [x, z] of [[-1.3, -0.5], [1.3, -0.5], [-1.3, 0.5], [1.3, 0.5]]) this.add(new THREE.BoxGeometry(0.1, 2.4, 0.1), wood, [x, 1.2, z], g);
    const aw = this.add(new THREE.BoxGeometry(3.0, 0.05, 1.7), awningMat(a, b), [0, 2.45, 0.15], g); aw.rotation.x = 0.22;
    const fruit = ["#d83a2a", "#f2a62a", "#7ac84a", "#f2d24a"];
    for (let i = 0; i < 14; i++) this.add(new THREE.SphereGeometry(0.1, 8, 6), plastic(fruit[i % 4], 0.5), [-1.0 + (i % 7) * 0.33, 1.02, -0.2 + Math.floor(i / 7) * 0.3], g);
    this.add(new THREE.CylinderGeometry(0.32, 0.32, 0.8, 14), wood, [1.7, 0.4, 0.3], g);
  }
  private barrel(p: V3) {
    this.add(new THREE.CylinderGeometry(0.36, 0.36, 0.95, 16), woodMat("#7a5634", true, [2, 1]), [p[0], 0.475, p[2]]);
    for (const y of [0.15, 0.8]) this.add(new THREE.TorusGeometry(0.37, 0.025, 6, 20), metalMat("#3a3a3a", 0.5), [p[0], y, p[2]], this.root, [Math.PI / 2, 0, 0]);
  }
  private buildTown(env: THREE.Texture) {
    const R = this.root;
    const base = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), grassMat(320));
    base.rotation.x = -Math.PI / 2; base.receiveShadow = true; R.add(base);
    // plaza
    const plaza = new THREE.Mesh(new THREE.CircleGeometry(15, 48), cobbleMat(16));
    plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.02; plaza.receiveShadow = true; R.add(plaza);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(7, 140), cobbleMat(70));
    road.rotation.x = -Math.PI / 2; road.position.set(0, 0.015, -80); road.receiveShadow = true; R.add(road);
    // crystal on a pedestal
    const plazaRim = new THREE.Mesh(new THREE.TorusGeometry(15, 0.25, 8, 96), stoneMat("#8a847a", [30, 1])); plazaRim.rotation.x = Math.PI / 2; plazaRim.position.y = 0.05; plazaRim.receiveShadow = true; R.add(plazaRim);
    const stone = stoneMat("#a8a294", [1, 0.4]), gold = new THREE.MeshStandardMaterial({ color: "#e8b84a", metalness: 0.9, roughness: 0.3, envMap: env });
    this.add(rbox(2.4, 0.3, 2.4, 0.08), stone, [CRYSTAL[0], 0.15, CRYSTAL[2]]);
    this.add(rbox(1.6, 0.45, 1.6, 0.08), stone, [CRYSTAL[0], 0.52, CRYSTAL[2]]);
    this.add(rbox(1.0, 0.4, 1.0, 0.08), gold, [CRYSTAL[0], 0.94, CRYSTAL[2]]);
    const cg = new THREE.OctahedronGeometry(0.62, 0); cg.scale(1, 1.75, 1);
    this.crystalMat = new THREE.MeshStandardMaterial({ color: "#7fe0ff", emissive: "#3fd0ff", emissiveIntensity: 0.6, roughness: 0.15, metalness: 0.1, flatShading: true, envMap: env });
    this.crystal = this.add(cg, this.crystalMat, [CRYSTAL[0], CRY_Y, CRYSTAL[2]]);
    this.crystal.castShadow = false;
    this.crystalLight.position.set(CRYSTAL[0], CRY_Y, CRYSTAL[2] + 0.8); R.add(this.crystalLight);
    this.crystalHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: "#7fe8ff", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6 }));
    this.crystalHalo.position.set(CRYSTAL[0], CRY_Y, CRYSTAL[2]); this.crystalHalo.scale.setScalar(3); this.crystalHalo.layers.set(NOINK); R.add(this.crystalHalo);
    this.spoonText = new THREE.Sprite(new THREE.SpriteMaterial({ map: cvTex(512, 160, (g) => {
      g.font = "800 120px CapMontserrat, Montserrat, Arial Black, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.lineWidth = 18; g.strokeStyle = "#1a1200"; g.strokeText("SPOON", 256, 84); g.fillStyle = "#ffe14a"; g.fillText("SPOON", 256, 84);
    }), transparent: true, depthWrite: false }));
    this.spoonText.position.set(CRYSTAL[0], CRY_Y + 1.75, CRYSTAL[2]); this.spoonText.scale.set(2.4, 0.75, 1); this.spoonText.layers.set(NOINK); R.add(this.spoonText);
    // the capital: four rings of townhouses (taller further out), open toward -z for the royal road to the castle
    const walls = ["#efe4cf", "#e9d2b4", "#f2ead8", "#e6d8c0", "#f0dcc0", "#ece2d2", "#e2d0b8", "#d8c8b0"];
    const roofs = ["#4a5266", "#8a3a2a", "#5a4a44", "#3e4a5a", "#7a4030", "#2e3a52"];
    let k = 0;
    for (let ring = 0; ring < 7; ring++) {
      const rad = ring < 5 ? 22 + ring * 9.5 : 80 + (ring - 5) * 12, n = 13 + ring * 6;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + ring * 0.21;
        const dx = Math.sin(a), dz = Math.cos(a);
        if (Math.abs(dx * rad) < 6.5 && dz < 0) continue; // the royal road
        if (ring >= 5 && Math.hypot(dx * rad, dz * rad + 122) < 40) continue; // the castle grounds
        if (ring >= 5 && dx * rad < -120) continue;
        if (ring === 1 && Math.abs(a - 1.15) < 0.25) continue; // the church
        const p: V3 = [dx * (rad + hash(k) * 2), 0, dz * (rad + hash(k + 1) * 2)];
        this.house(p, 5.2 + hash(k + 2) * 2.6, 5 + hash(k + 3) * 2, 5.5 + Math.min(ring, 4) * 1.3 + Math.floor(hash(k + 4) * 3) * 2.0, walls[k % walls.length], roofs[(k * 3) % roofs.length], a + Math.PI, this.root, ring === 0);
        if (ring === 4) k += 0; 
        k++;
      }
    }
    this.church([Math.sin(1.15) * 32.5, 0, Math.cos(1.15) * 32.5], 1.15 + Math.PI);
    this.cityWall();
    this.castle();
    // royal banners along the plaza and the road
    const royal = cloth("#24408a");
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.26; if (Math.cos(a) < -0.75) continue;
      const pp: V3 = [Math.sin(a) * 15.2, 0, Math.cos(a) * 15.2];
      this.add(new THREE.CylinderGeometry(0.09, 0.11, 7, 10), metalMat("#2a2a30", 0.4), [pp[0], 3.5, pp[2]]);
      this.add(new THREE.SphereGeometry(0.16, 10, 8), metalMat("#d0a040", 0.3), [pp[0], 7.05, pp[2]]);
      this.add(new THREE.BoxGeometry(1.1, 3.2, 0.04), royal, [pp[0], 5.1, pp[2]], this.root, [0, a, 0]);
      this.add(new THREE.BoxGeometry(0.5, 0.5, 0.06), metalMat("#d8b04a", 0.35), [pp[0], 5.4, pp[2]], this.root, [0, a, Math.PI / 4]);
    }
    for (let i = 0; i < 10; i++) for (const sx of [-1, 1]) {
      const z = -18 - i * 8, x = sx * 4.6;
      this.add(new THREE.CylinderGeometry(0.08, 0.1, 6, 8), metalMat("#2a2a30", 0.4), [x, 3, z]);
      this.add(new THREE.BoxGeometry(0.04, 2.6, 0.9), i % 2 ? royal : cloth("#9a2a2a"), [x, 4.4, z]);
    }
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2 + 0.17; if (Math.cos(a) < -0.85) continue; this.tree([Math.sin(a) * 17.5, 0, Math.cos(a) * 17.5], ["#4f8a36", "#3f7a30", "#5f9a3c"][i % 3], 0.8); }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39; this.lamp([Math.sin(a) * 13.5, 0, Math.cos(a) * 13.5]); }
    // festival banners on poles
    const cloth_ = ["#b8322a", "#e0a83a", "#2a5aa8", "#3a8a5a"];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.52, p: V3 = [Math.sin(a) * 14, 0, Math.cos(a) * 14];
      this.add(new THREE.CylinderGeometry(0.07, 0.09, 5.2, 10), woodMat("#5a3a22", false), [p[0], 2.6, p[2]]);
      this.add(new THREE.SphereGeometry(0.12, 10, 8), metalMat("#d0a040", 0.3), [p[0], 5.25, p[2]]);
      const fl = this.add(new THREE.BoxGeometry(1.6, 1.0, 0.03), cloth(cloth_[i % 4]), [p[0] + 0.8, 4.6, p[2]]);
      fl.rotation.y = 0.2;
    }
    // mountains all around (snow-capped, vertex-shaded), forest clumps and props
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + hash(i) * 0.3, d = 650 + hash(i + 1) * 250, hgt = 110 + hash(i + 2) * 120, r = 240 + hash(i + 3) * 120;
      const g = new THREE.ConeGeometry(r, hgt, 9, 6); const pos = g.getAttribute("position"); const col: number[] = [];
      for (let v = 0; v < pos.count; v++) { const y = (pos.getY(v) + hgt / 2) / hgt; pos.setX(v, pos.getX(v) * (0.9 + hash(v + i) * 0.25)); pos.setZ(v, pos.getZ(v) * (0.9 + hash(v * 3 + i) * 0.25));
        const c = y > 0.78 ? new THREE.Color("#f2f4f8") : y > 0.45 ? new THREE.Color("#7a7468") : new THREE.Color("#4a7a36"); col.push(c.r, c.g, c.b); }
      g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
      const m = this.add(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }), [Math.sin(a) * d, hgt / 2 - 6, Math.cos(a) * d]); m.castShadow = false;
    }
    for (let i = 0; i < 40; i++) { const a = hash(i * 5) * Math.PI * 2, d = 55 + hash(i * 7) * 60; if (Math.cos(a) < -0.9) continue; this.tree([Math.sin(a) * d, 0, Math.cos(a) * d], ["#3f7a30", "#4f8a36", "#356a28"][i % 3], 1.2 + hash(i) * 0.6); }
    const stallCols: [string, string][] = [["#b8322a", "#f2ead8"], ["#2a5aa8", "#f2ead8"], ["#3a8a5a", "#f2d24a"], ["#e0a83a", "#7a3a2a"]];
    [[-0.95, 0], [-1.5, 1], [0.95, 2], [1.5, 3]].forEach(([a, k]) => this.stall([Math.sin(Math.PI + a) * 12.4, 0, Math.cos(Math.PI + a) * 12.4], a, ...stallCols[k]));
    for (const [x, z] of [[-9.6, -9.4], [-10.2, -8.6], [9.8, -9.2], [10.4, -8.2], [-12.4, 2.5], [12.6, 3.0]] as [number, number][]) this.barrel([x, 0, z]);
    for (const [x, z] of [[-8.8, -10.6], [9.2, -10.4]] as [number, number][]) { this.add(new THREE.BoxGeometry(0.8, 0.7, 0.8), woodMat("#8a6440", true), [x, 0.35, z]); this.add(new THREE.BoxGeometry(0.6, 0.5, 0.6), woodMat("#8a6440", true), [x + 0.1, 0.95, z]); }
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.31; if (Math.cos(a) < -0.6) continue; const pp: V3 = [Math.sin(a) * 15.8, 0, Math.cos(a) * 15.8];
      this.add(new THREE.BoxGeometry(1.6, 0.5, 0.7), stoneMat("#8a847a", [1, 0.3]), [pp[0], 0.25, pp[2]], this.root, [0, a, 0]); this.add(new THREE.SphereGeometry(0.75, 12, 8), flowerMat(["#e84a5a", "#f2c84a", "#c86ae8", "#ffffff"][i % 4]), [pp[0], 0.6, pp[2]]).scale.set(1, 0.45, 0.45); }
  }

  // ===================================================== ALLEY (rain) =====================================================
  private buildAlley() {
    const A = ALLEY, R = this.root;
    const g = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), (() => { const m = cobbleMat(24).clone(); m.roughness = 0.28; m.color.set("#9aa0b0"); return m; })());
    g.rotation.x = -Math.PI / 2; g.position.set(A[0], 0.03, A[2]); g.receiveShadow = true; R.add(g);
    for (let i = 0; i < 4; i++) {
      const pud = new THREE.Mesh(new THREE.CircleGeometry(0.8 + hash(i) * 0.9, 24), new THREE.MeshStandardMaterial({ color: "#2a3048", roughness: 0.02, metalness: 0.6 }));
      pud.rotation.x = -Math.PI / 2; pud.scale.set(1.6, 1, 1); pud.position.set(A[0] + 1.5 + i * 1.7 - 3, 0.04, A[2] + 1.5 + hash(i + 3) * 3); pud.layers.set(NOINK); R.add(pud);
    }
    const walls = ["#b8a898", "#9aa0b8", "#a8b8a0", "#c0a8a0"];
    for (let i = 0; i < 6; i++) {
      this.house([A[0] - 14 + i * 6.2, 0, A[2] - 5.5], 5.6, 5, 6.5 + (i % 2) * 2.2, walls[i % 4], ["#6a3a3a", "#3a4a6a"][i % 2], 0);
    }
    this.add(rbox(0.9, 0.32, 0.7, 0.04), plastic("#9a6a3a", 0.8), [A[0], 0.16, A[2]]); // crate Kai sits on
    this.add(rbox(1.0, 0.9, 0.8, 0.05), plastic("#8a5a32", 0.8), [A[0] - 2.4, 0.45, A[2] - 2.2]);
    this.add(rbox(0.7, 0.6, 0.7, 0.05), plastic("#8a5a32", 0.8), [A[0] - 2.2, 1.2, A[2] - 2.3]);
    this.lamp([A[0] - 3.2, 0, A[2] - 1.5]);
    this.lampLight.position.set(A[0] - 3.2, 3.4, A[2] - 1.2); R.add(this.lampLight);
  }

  // ===================================================== YARD (training) =====================================================
  private buildYard() {
    const Y = YARD, G = this.yard; this.root.add(G);
    this.yardGround = grassMat(30).clone();
    const g = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), this.yardGround); g.rotation.x = -Math.PI / 2; g.position.set(Y[0], 0.03, Y[2]); g.receiveShadow = true; G.add(g);
    const snow = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: "#f4f8ff", roughness: 0.9 }));
    snow.rotation.x = -Math.PI / 2; snow.position.set(Y[0], 0.05, Y[2]); snow.receiveShadow = true; G.add(snow); this.snowCover.push(snow);
    // forge
    const fg = this.house([Y[0] - 5.5, 0, Y[2] - 6], 6, 5, 4.2, "#a8a0a0", "#5a4038", 0.25, G);
    const fire = new THREE.Mesh(rbox(1.4, 1.0, 0.2, 0.05), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ff8a3a").multiplyScalar(2.5) }));
    fire.position.set(0.6, 1.2, 2.56); fire.layers.set(NOINK); fg.add(fire);
    this.forgeLight.position.set(Y[0] - 4.6, 1.4, Y[2] - 3.0); G.add(this.forgeLight);
    const snowRoof = new THREE.Mesh(rbox(7.2, 0.3, 6.2, 0.1), new THREE.MeshStandardMaterial({ color: "#f4f8ff", roughness: 0.9 }));
    snowRoof.position.set(0, 4.5, 0); fg.add(snowRoof); this.snowCover.push(snowRoof);
    // anvil
    const iron = new THREE.MeshStandardMaterial({ color: "#3a3c44", metalness: 0.7, roughness: 0.4 });
    this.add(rbox(0.5, 0.6, 0.5, 0.05), iron, [Y[0] + 2.6, 0.3, Y[2] - 1.6], G);
    this.add(rbox(1.0, 0.3, 0.5, 0.05), iron, [Y[0] + 2.6, 0.75, Y[2] - 1.6], G);
    // dummies + fence
    for (const [x, z] of [[-3.6, 1.8], [3.8, 0.6]]) {
      this.add(rbox(0.25, 1.6, 0.25, 0.04), plastic("#7a4e2c", 0.8), [Y[0] + x, 0.8, Y[2] + z], G);
      this.add(rbox(0.9, 0.9, 0.5, 0.08), plastic("#d8b878", 0.9), [Y[0] + x, 1.5, Y[2] + z], G);
      this.add(rbox(0.5, 0.5, 0.5, 0.1), plastic("#d8b878", 0.9), [Y[0] + x, 2.2, Y[2] + z], G);
    }
    for (let i = 0; i < 14; i++) this.add(rbox(0.25, 1.1, 0.25, 0.04), plastic("#8a5a32", 0.8), [Y[0] - 9 + i * 1.4, 0.55, Y[2] - 9], G);
    this.add(rbox(19, 0.2, 0.12, 0.03), plastic("#8a5a32", 0.8), [Y[0], 0.85, Y[2] - 9], G);
    this.yardLeaf = leafMat("#5f9a3c").clone(); this.yardTree = this.tree([Y[0] + 6, 0, Y[2] - 5], this.yardLeaf, 1.25, G);
    this.tree([Y[0] - 11, 0, Y[2] - 12], "#3f8a3e", 1.1, G);
    const yw = ["#efe4cf", "#e9d2b4", "#f2ead8", "#e6d8c0", "#f0dcc0"], yr = ["#4a5266", "#8a3a2a", "#5a4a44", "#3e4a5a"];
    for (let i = 0; i < 16; i++) {
      const a = Math.PI * 0.42 + (i / 15) * Math.PI * 1.16, rad = 19 + (i % 2) * 7;
      const hp: V3 = [Y[0] + Math.sin(a) * rad, 0, Y[2] + Math.cos(a) * rad];
      this.house(hp, 5.5 + hash(i) * 2, 5.5, 6 + (i % 3) * 2, yw[i % 5], yr[i % 4], a + Math.PI, G, false);
    }
    this.tree([Y[0] + 12, 0, Y[2] - 10], "#3f8a3e", 1.0, G);
  }

  // ===================================================== CAST =====================================================
  private buildCast(env: THREE.Texture) {
    const R = this.root;
    for (const a of [this.kai, this.kaiOld, this.riven, this.maren, this.girl, this.boy, this.mageF, this.mageI]) R.add(a.root);
    // crowd around the plaza: rejection-sampled so nobody overlaps anybody or anything (min 1.15 m apart)
    const reserved: [number, number, number][] = [[T[0], T[2], 1.4], [K0[0], K0[2], 1.3], [0, -1.2, 1.2], [0, 0.4, 1.2], [2.1, -1.7, 1.2], [-3.4, -1.2, 1.2], [CRYSTAL[0], CRYSTAL[2], 2.0]];
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.52; reserved.push([Math.sin(a) * 14, Math.cos(a) * 14, 0.9]); }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39; reserved.push([Math.sin(a) * 13.5, Math.cos(a) * 13.5, 0.9]); }
    const taken: [number, number][] = [];
    let k = 0, tries = 0;
    while (this.crowd.length < 30 && tries < 4000) {
      tries++;
      const a = -1.3 + hash(tries * 1.7) * 2.6, rad = 5.4 + hash(tries * 2.3) * 4.4;
      const p: V3 = [Math.sin(a) * rad, 0, CRYSTAL[2] + Math.cos(a) * rad + 1.5];
      if (Math.abs(p[0]) < 1.9 && p[2] < 4.5) continue; // the queue lane
      if (reserved.some(([x, z, r]) => Math.hypot(p[0] - x, p[2] - z) < r)) continue;
      if (taken.some(([x, z]) => Math.hypot(p[0] - x, p[2] - z) < 1.15)) continue;
      taken.push([p[0], p[2]]);
      const o: Outfit = { skin: SKINS[k % SKINS.length], shirt: SHIRTS[(k * 7) % SHIRTS.length], pants: PANTS[(k * 5) % PANTS.length], hair: HAIRS[k % HAIRS.length], hairCol: HAIRC[(k * 3) % HAIRC.length], emblem: k % 4 === 1 ? "belt" : undefined };
      const av = new Avatar(o, 0.92 + hash(k + 40) * 0.12);
      R.add(av.root);
      const ry = Math.atan2(CRYSTAL[0] - p[0], CRYSTAL[2] - p[2]);
      this.crowd.push({ a: av, p, ry, seed: k }); k++;
    }
    for (const p of [[-4.2, 0, -8.2], [4.2, 0, -8.4], [-6.5, 0, -10], [6.2, 0, -9.6]] as V3[]) { const a = new Avatar(KNIGHT, 1); R.add(a.root); this.knights.push({ a, p }); }
    for (const p of [[-2.9, 0, 6.4], [3.1, 0, 7.0]] as V3[]) { const a = new Avatar({ ...KNIGHT, emblemCol: "#3a5ea8", hairCol: "#3a5ea8" }, 1); R.add(a.root); this.guards.push({ a, p }); }
    // spears for knights/guards
    for (const c of [...this.knights, ...this.guards]) {
      const sp = new THREE.Mesh(rbox(0.08, 2.6, 0.08, 0.02), plastic("#7a4e2c", 0.7)); sp.position.set(0, -0.3, 0.1); sp.rotation.x = Math.PI / 2; c.a.handR.add(sp);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.4, 4), new THREE.MeshStandardMaterial({ color: "#d0d6e0", metalness: 0.9, roughness: 0.25, envMap: env })); tip.position.set(0, 1.45, 0); sp.add(tip);
    }
    // bandages (winter montage)
    const band = plastic("#f4f0e8", 0.9);
    this.bandL = new THREE.Mesh(rbox(0.4, 0.28, 0.4, 0.04), band); this.bandL.position.y = 0.05; this.kai.handL.add(this.bandL);
    this.bandR = new THREE.Mesh(rbox(0.4, 0.28, 0.4, 0.04), band); this.bandR.position.y = 0.05; this.kai.handR.add(this.bandR);
    // Maren's umbrella (held in the right hand)
    const ub = new THREE.SphereGeometry(1.0, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2.4);
    const um = new THREE.Mesh(ub, plastic("#c8402a", 0.5)); um.scale.set(1.15, 0.5, 1.15); um.position.y = 1.5; um.castShadow = true; this.umbrella.add(um);
    const stick = new THREE.Mesh(rbox(0.05, 1.6, 0.05, 0.02), plastic("#3a2a22", 0.6)); stick.position.y = 0.75; this.umbrella.add(stick);
    this.maren.handR.add(this.umbrella);
    // ---- the Hollow King: hollow void body + black armor plates ----
    const K = this.king; R.add(K.root);
    const voidM = new THREE.MeshStandardMaterial({ color: "#12081e", emissive: "#6a1ab0", emissiveIntensity: 0.9, roughness: 0.6 });
    K.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m !== K.face) m.material = voidM; });
    const armor = new THREE.MeshStandardMaterial({ color: "#2a2c38", metalness: 0.85, roughness: 0.32, envMap: env, envMapIntensity: 0.9 });
    const trim = new THREE.MeshStandardMaterial({ color: "#8a6a2a", metalness: 0.9, roughness: 0.3, envMap: env });
    const u = STUD;
    const plate = (parent: THREE.Object3D, w: number, h: number, d: number, p: V3, at: number, mat = armor) => {
      const m = new THREE.Mesh(rbox(w * u, h * u, d * u, 0.03), mat); m.position.set(p[0] * u, p[1] * u, p[2] * u); m.castShadow = true; parent.add(m);
      const i = this.plates.length;
      this.plates.push({ m, parent, at, v: [(hash(i) - 0.5) * 0.5, 0.2 + hash(i + 3) * 0.3, 0.15 + hash(i + 7) * 0.3], spin: [hash(i + 1) * 0.3, hash(i + 2) * 0.3, hash(i + 4) * 0.2] });
      return m;
    };
    const torsoP = K.torso.parent!;
    plate(torsoP, 2.15, 1.2, 0.35, [0, 3.45, 0.42], 1487); plate(torsoP, 2.15, 0.9, 0.35, [0, 2.35, 0.42], 1505);
    plate(torsoP, 2.15, 2.1, 0.3, [0, 3, -0.45], 1530); plate(torsoP, 2.25, 0.35, 1.15, [0, 2.05, 0], 1517, trim);
    plate(K.armL, 1.3, 0.7, 1.3, [0, 0.05, 0], 1483); plate(K.armR, 1.3, 0.7, 1.3, [0, 0.05, 0], 1493);
    plate(K.armL, 1.1, 0.8, 1.1, [0, -1.55, 0], 1510); plate(K.armR, 1.1, 0.8, 1.1, [0, -1.55, 0], 1523);
    plate(K.legL, 1.1, 1.0, 1.1, [0, -0.5, 0], 1525); plate(K.legR, 1.1, 1.0, 1.1, [0, -0.5, 0], 1513);
    plate(K.legL, 1.1, 0.9, 1.15, [0, -1.45, 0.02], 1535); plate(K.legR, 1.1, 0.9, 1.15, [0, -1.45, 0.02], 1538);
    plate(K.head, 1.36, 0.45, 1.36, [0, 1.15, 0], 1500); plate(K.head, 1.36, 1.0, 0.25, [0, 0.62, -0.6], 1532);
    plate(K.head, 0.25, 1.0, 1.36, [-0.6, 0.62, 0], 1520); plate(K.head, 0.25, 1.0, 1.36, [0.6, 0.62, 0], 1527);
    for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.16 * u, 0.7 * u, 4), trim); c.position.set((i - 2) * 0.28 * u, 1.65 * u, 0); K.head.add(c); this.plates.push({ m: c, parent: K.head, at: 1497 + i, v: [(i - 2) * 0.1, 0.5, 0.1], spin: [0.4, 0.2, 0.3] }); }
    // flying copies (world space), shown once a plate comes off
    for (const p of this.plates) { const f = new THREE.Mesh(p.m.geometry, p.m.material); f.visible = false; f.scale.setScalar(KING_S); f.castShadow = true; R.add(f); this.flyPlates.push(f); }
    K.setFace("angry");
    (K.face.material as THREE.MeshStandardMaterial).emissive = new THREE.Color("#c04dff"); (K.face.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.4;
    (K.face.material as THREE.MeshStandardMaterial).emissiveMap = (K.face.material as THREE.MeshStandardMaterial).map;
    this.kingLight.position.set(KING_P[0], 9, KING_P[2] + 4); R.add(this.kingLight);
  }

  // ===================================================== FX =====================================================
  private buildFx(env: THREE.Texture) {
    const R = this.root;
    const gt = glowTex(), pt = puffTex(), rt = ringTex();
    for (let i = 0; i < 60; i++) {
      const mat = new THREE.SpriteMaterial({ map: i < 40 ? gt : rt, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      const sp = new THREE.Sprite(mat); sp.visible = false; sp.layers.set(NOINK); R.add(sp); this.glows.push({ sp, mat });
    }
    for (let i = 0; i < 70; i++) {
      const mat = new THREE.SpriteMaterial({ map: pt, transparent: true, depthWrite: false, color: "#20102e" });
      const sp = new THREE.Sprite(mat); sp.visible = false; sp.layers.set(NOINK); R.add(sp); this.puffs.push({ sp, mat });
    }
    this.boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#bfe6ff").multiplyScalar(3.2), toneMapped: true });
    const bg = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 160; i++) { const m = new THREE.Mesh(bg, this.boltMat); m.visible = false; m.layers.set(NOINK); R.add(m); this.bolts.push(m); }
    // rain streaks
    this.rain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.42, 0.012), new THREE.MeshBasicMaterial({ color: "#c8d8ff", transparent: true, opacity: 0.55, depthWrite: false }), 2200);
    this.rain.layers.set(NOINK); this.rain.frustumCulled = false; R.add(this.rain);
    // flakes: leaves / snow / petals
    this.flakeMat = new THREE.MeshBasicMaterial({ color: "#ffffff", side: THREE.DoubleSide });
    this.flakes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.09, 0.09), this.flakeMat, 900);
    this.flakes.layers.set(NOINK); this.flakes.frustumCulled = false; R.add(this.flakes);
    // the spoons
    const sm = spoonMat(); sm.envMap = env;
    this.spoons = new THREE.InstancedMesh(spoonGeometry(), sm, N_SPOONS);
    this.spoons.layers.set(NOINK); this.spoons.frustumCulled = false; this.spoons.castShadow = false; R.add(this.spoons);
    this.hero = new THREE.Mesh(spoonGeometry(), sm); this.hero.castShadow = true; R.add(this.hero);
    // armor debris for the shatter
    this.debris = new THREE.InstancedMesh(rbox(0.5, 0.5, 0.5, 0.06), new THREE.MeshStandardMaterial({ color: "#2a2c38", metalness: 0.7, roughness: 0.35, envMap: env, emissive: "#3a0a5a", emissiveIntensity: 0.6 }), 420);
    this.debris.frustumCulled = false; this.debris.castShadow = true; R.add(this.debris);
    // chat bubbles
    for (let i = 0; i < 8; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false })); s.visible = false; s.renderOrder = 10; s.layers.set(NOINK); R.add(s); this.bubbles.push(s); }
    // god rays when the sky breaks
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: cvTex(64, 256, (g) => { const r = g.createLinearGradient(0, 0, 64, 0); r.addColorStop(0, "rgba(255,255,255,0)"); r.addColorStop(0.5, "rgba(255,255,255,1)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 256); }), color: "#ffd9a0", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.layers.set(NOINK); R.add(m); this.rays.push(m);
    }
    // the King's portal
    this.portal = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshBasicMaterial({ map: rt, color: new THREE.Color("#b45cff").multiplyScalar(2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.portal.rotation.x = -Math.PI / 2; this.portal.position.set(KING_P[0], 0.08, KING_P[2]); this.portal.layers.set(NOINK); R.add(this.portal);
  }

  // ---------------- per-frame helpers ----------------
  private gi = 0; private pi = 0; private bi = 0; private bub = 0;
  private glow(p: V3, size: number, color: string, op: number, ring = false) {
    if (op <= 0.003 || size <= 0) return;
    const pool = this.glows; let i = ring ? 40 + (this.gi % 20) : this.gi % 40;
    if (!ring) this.gi++; else { i = 40 + (this.ringI++ % 20); }
    const g = pool[i]; g.sp.visible = true; g.sp.position.set(...p); g.sp.scale.setScalar(size); g.mat.color.set(color); g.mat.opacity = Math.min(1, op);
  }
  private ringI = 0;
  private puff(p: V3, size: number, color: string, op: number, rot = 0) {
    if (op <= 0.003) return;
    const g = this.puffs[this.pi++ % this.puffs.length]; g.sp.visible = true; g.sp.position.set(...p); g.sp.scale.setScalar(size); g.mat.color.set(color); g.mat.opacity = Math.min(1, op); g.mat.rotation = rot;
  }
  private bolt(a: V3, b: V3, seed: number, width = 0.07, jag = 0.5, branches = 2) {
    const pts: V3[] = [a]; const n = 9;
    for (let i = 1; i < n; i++) { const t = i / n; const p = lerp3(a, b, t); pts.push([p[0] + (hash(seed + i) - 0.5) * jag * 2, p[1] + (hash(seed + i * 3) - 0.5) * jag, p[2] + (hash(seed + i * 7) - 0.5) * jag * 2]); }
    pts.push(b);
    const seg = (p: V3, q: V3, w: number) => {
      if (this.bi >= this.bolts.length) return;
      const m = this.bolts[this.bi++]; m.visible = true;
      const d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]); const L = d.length();
      m.position.set((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2); m.scale.set(w, L, w);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    };
    for (let i = 0; i < pts.length - 1; i++) seg(pts[i], pts[i + 1], width);
    for (let k = 0; k < branches; k++) {
      const s = 2 + Math.floor(hash(seed + 50 + k) * (n - 4)); let p = pts[s];
      for (let j = 0; j < 3; j++) { const q: V3 = [p[0] + (hash(seed + k * 9 + j) - 0.5) * 1.6, p[1] - 0.2 - hash(seed + k + j) * 0.8, p[2] + (hash(seed + k * 5 + j * 2) - 0.5) * 1.6]; seg(p, q, width * 0.6); p = q; }
    }
  }
  private bubble(p: V3, text: string, scale: number, a: number) {
    if (a <= 0) return;
    const s = this.bubbles[this.bub++ % this.bubbles.length]; const t = bubbleTex(text);
    const m = s.material as THREE.SpriteMaterial; if (m.map !== t) { m.map = t; m.needsUpdate = true; }
    const img = t.image as HTMLCanvasElement; const k = backOut(a);
    s.visible = true; s.position.set(...p); s.scale.set(scale * (img.width / img.height) * k, scale * k, 1); m.opacity = clamp01(a * 2);
  }

  // ===================================================== UPDATE =====================================================
  /** pose everything for shot `id` at story frame f; returns the camera look target (for the DOF focus) */
  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const shot = SHOTS.find((s) => s.id === id)!;
    for (const a of this.allAvatars()) a.root.visible = false;
    this.hero.visible = false;
    this.kai.size = 0.82;
    const L = lightAt(shot.light, f);
    // ---- camera ----
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.fov = c.fov; cam.up.set(0, 1, 0); cam.lookAt(...c.look); if (c.roll) cam.rotateZ(c.roll); cam.updateProjectionMatrix();
    cam.layers.enable(NOINK);
    // ---- lights ----
    const look = new THREE.Vector3(...c.look);
    const az = (L.sunAz * Math.PI) / 180, el = (L.sunEl * Math.PI) / 180;
    const sd = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
    const center = new THREE.Vector3(look.x, 0, look.z);
    if (id >= 17 && id <= 23) center.set(0, 0, -8);
    if (id === 1 || (id === 25 && f > 1730)) center.set(0, 0, -35);
    const span = id === 1 || id === 25 ? 95 : id >= 17 && id <= 23 ? 34 : 16;
    const scam = this.sun.shadow.camera; scam.left = -span; scam.right = span; scam.top = span; scam.bottom = -span; scam.far = 260; scam.updateProjectionMatrix();
    this.sun.position.copy(center).addScaledVector(sd, 120); this.sun.target.position.copy(center); this.sun.target.updateMatrixWorld();
    this.sun.color.set(L.sun); this.sun.intensity = L.sunI;
    this.hemi.color.set(L.hemiSky); this.hemi.groundColor.set(L.hemiGround); this.hemi.intensity = L.hemiI;
    const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
    this.rim.position.copy(look).addScaledVector(fwd, 30).add(new THREE.Vector3(0, 18, 0)); this.rim.target.position.copy(look); this.rim.target.updateMatrixWorld();
    this.rim.color.set(L.rim); this.rim.intensity = L.rimI;
    this.fog.color.set(L.fog); this.fog.near = L.fogNear; this.fog.far = L.fogFar; scene.fog = this.fog;
    this.skyU.top.value.set(L.top); this.skyU.hor.value.set(L.hor); this.skyU.bot.value.set(L.bot); this.skyU.glow.value.set(L.glow); this.skyU.sunDir.value.copy(sd);
    this.sky.position.copy(cam.position);
    this.skyU.cLit.value.set(L.glow).lerp(new THREE.Color("#ffffff"), 0.55);
    this.skyU.cShade.value.set(L.hor).lerp(new THREE.Color(L.top), 0.45).multiplyScalar(shot.light === "storm" ? 0.55 : 0.88);
    this.skyU.cAmt.value = shot.light === "rain" ? 0.2 : 1;
    const envKey = shot.light === "break" ? "break" + Math.round(ramp(f, EV.sun - 10, 1608) * 6) : shot.light;
    scene.environment = this.envFor(envKey); scene.environmentIntensity = shot.light === "storm" ? 0.9 : 0.85;
    this.hemi.intensity *= 0.35;
    // lightning flicker in the storm
    const storm = shot.light === "storm" || (shot.light === "break" && f < EV.sun);
    let flick = 0;
    if (storm) for (const t0 of [968, 1002, 1048, 1140, 1250, 1360, 1420]) if (f >= t0 && f < t0 + 7) flick = Math.max(flick, [1, 0.3, 0.8, 0.2, 0.4, 0.1, 0.05][Math.floor(f - t0)]);
    this.skyU.flash.value = flick * 0.6; this.hemi.intensity += flick * 1.2;
    // env intensity per scene
    for (const m of this.stdMats()) if (m.metalness < 0.5) m.envMapIntensity = L.env;

    // reset pools
    for (const g of this.glows) g.sp.visible = false; for (const p of this.puffs) p.sp.visible = false; for (const b of this.bolts) b.visible = false; for (const b of this.bubbles) b.visible = false;
    this.gi = 0; this.pi = 0; this.bi = 0; this.bub = 0; this.ringI = 0;
    for (const r of this.rays) (r.material as THREE.MeshBasicMaterial).opacity = 0;

    const town = shot.set === "town", battle = id >= 17 && id <= 25;
    this.poseCeremony(id, f, town && !battle);
    this.poseAlley(id, f, shot.set === "alley");
    this.poseYard(id, f, shot.set === "yard", shot.light);
    this.poseBattle(id, f, battle);
    this.poseSpoons(id, f);
    this.poseWeather(id, f, shot.set, shot.light, c.look);
    return look;
  }

  // ---------------- the ceremony (shots 1-9, and the crowd) ----------------
  private poseCeremony(id: number, f: number, on: boolean) {
    const touch = (a: Avatar, p: V3, face: Face, reach: number, extra: Partial<Parameters<Avatar["pose"]>[0]> = {}) =>
      a.pose({ pos: p, rotY: Math.PI, armL: [-1.45 * reach, 0.1], armR: [-1.45 * reach, 0.1], face, ...extra });
    // crystal glow level
    let glowK = 0.6 + 0.15 * Math.sin(f * 0.15);
    if (f >= EV.light - 4 && f < EV.light + 12) glowK += 2.5 * (1 - ramp(f, EV.light, EV.light + 12));
    if (f >= EV.riven - 6 && f < EV.riven + 20) glowK += 3 * (1 - ramp(f, EV.riven, EV.riven + 20));
    if (f >= 330 && f < EV.fizzle) glowK = lerp(0.8, 4.2, easeIn(ramp(f, 330, EV.fizzle)));
    if (f >= EV.fizzle && f < EV.fizzle + 14) glowK = lerp(4.2, 0.1, easeOut(ramp(f, EV.fizzle, EV.fizzle + 10))) + (Math.floor(f) % 3 === 0 ? 0.6 : 0);
    if (f >= EV.fizzle + 14 && f < 960) glowK = 0.25;
    if (f >= 960) glowK = 0.15;
    if (f >= EV.sun) glowK = 0.6;
    this.crystalMat.emissiveIntensity = glowK;
    this.crystalLight.intensity = glowK * 6;
    this.crystalHalo.material.opacity = Math.min(1, 0.25 + glowK * 0.2); this.crystalHalo.scale.setScalar(2.4 + glowK * 0.9);
    this.crystal.position.y = CRY_Y + Math.sin(f * 0.06) * 0.06; this.crystal.rotation.y = f * 0.012;
    const st = ramp(f, EV.spoonText, EV.spoonText + 8);
    this.spoonText.visible = f >= EV.spoonText && f < 480; this.spoonText.scale.set(2.4 * backOut(st), 0.75 * backOut(st), 1);
    this.spoonText.position.y = CRY_Y + 1.75 + Math.sin(f * 0.1) * 0.04;
    if (on && f >= 330 && f < EV.fizzle + 4) this.glow([CRYSTAL[0], CRY_Y, CRYSTAL[2]], 3 + glowK * 1.6, "#9ff0ff", 0.25 + glowK * 0.12);

    if (!on) return;
    // ---- girl: light (at the crystal until the cut to the boy, then she has stepped aside) ----
    if (f < 165) {
      const rise = ramp(f, EV.light - 3, EV.light + 8);
      touch(this.girl, T, f < EV.light ? "smile" : "wow", 1 - rise * 0.2, { armL: [-1.4 - rise * 1.3, 0.2 + rise * 0.3], armR: [-1.4 - rise * 1.3, 0.2 + rise * 0.3], lift: Math.sin(Math.PI * ramp(f, EV.light, EV.light + 14)) * 0.35 });
      if (f >= EV.light - 2) {
        const t = ramp(f, EV.light - 2, EV.light + 16);
        this.glow([T[0], 1.4, T[2]], 1.2 + t * 4, "#fff2c4", 0.8 * (1 - t));
        this.glow([T[0], 1.4, T[2]], 0.5 + t * 6, "#ffe9a0", 0.8 * (1 - t), true);
        for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; const r = 0.4 + t * 3; this.glow([T[0] + Math.cos(a) * r, 1.3 + Math.sin(a * 2) * 0.6 + t, T[2] + Math.sin(a) * r], 0.3, "#fff6d0", 0.9 * (1 - t)); }
      }
    } else this.girl.pose({ pos: [-3.4, 0, -1.2], rotY: 0.6, face: "grin", armR: [0, 0.4] });
    // ---- boy: shadow (waits in line, takes the spot on the cut, melts away for good) ----
    if (f < 165) this.boy.pose({ pos: [0, 0, -1.2], rotY: Math.PI, face: "nervous" });
    else if (f < 200) {
      const melt = ramp(f, EV.shadow + 1, EV.shadow + 23);
      touch(this.boy, T, "smirk", 1, { pos: [T[0], -melt * 1.7, T[2]], squash: 1 - melt * 0.25, visible: melt < 0.98 });
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + f * 0.03, r = 0.5 + melt * 1.2 + hash(i) * 0.3;
        this.puff([T[0] + Math.cos(a) * r, 0.3 + hash(i + 2) * 1.6 * (1 - melt * 0.5) + melt * 0.4, T[2] + Math.sin(a) * r], 1.0 + melt * 1.2, i % 3 ? "#1a0f2a" : "#3a2060", 0.85 * Math.sin(Math.PI * clamp01(melt * 1.3)), a);
      }
    }
    // ---- Riven: lightning ----
    if (f < 204) this.riven.pose({ pos: [0, 0, 0.4], rotY: Math.PI, face: "smirk" });
    else if (f < 300) {
      const up = ramp(f, EV.riven - 4, EV.riven + 4);
      touch(this.riven, T, f < EV.riven ? "determined" : "grin", 1, { armL: [-1.4 - up * 1.4, 0.15 + up * 0.5], armR: [-1.4 - up * 1.4, 0.15 + up * 0.5], lift: up * 0.25 + Math.sin(f * 0.8) * 0.03 * up, head: [-0.08 * up, 0, 0] });
      if (f >= EV.riven - 2) {
        const t = ramp(f, EV.riven - 2, 300), fade = 1 - t * 0.6;
        for (let k = 0; k < 5; k++) { const a = k * 1.25 + Math.floor(f / 2); this.bolt([T[0], 1.6, T[2]], [T[0] + Math.cos(a) * (3 + hash(k + a) * 3), 0.2 + hash(k * 3 + a) * 6, T[2] + Math.sin(a) * 3], Math.floor(f / 2) * 17 + k * 101, 0.05 * fade, 0.45); }
        this.bolt([T[0], 1.9, T[2]], [T[0], 30, T[2] - 6], Math.floor(f / 3) * 13, 0.12, 1.2, 3);
        this.glow([T[0], 1.6, T[2]], 3.5, "#9fd8ff", 0.7 * fade);
        if (f < EV.riven + 14) this.glow([T[0], 1.6, T[2]], 1 + ramp(f, EV.riven, EV.riven + 14) * 9, "#c8ecff", 1.2 * (1 - ramp(f, EV.riven, EV.riven + 14)), true);
      }
    } else {
      // Riven steps aside to watch; smirks, then turns his back (shot 9)
      const turn = smooth(ramp(f, EV.rivenTurn, EV.rivenTurn + 14));
      this.riven.pose({ pos: [2.1, 0, -1.7], rotY: lerp(-2.07, 1.07, turn), face: f < EV.rivenTurn - 18 ? "smile" : "smirk", walk: f * 0.25, walkAmt: turn > 0.5 && turn < 0.999 ? 0.4 : 0, armL: [0.1, 0.05], armR: [0.1, 0.05] });
    }
    // ---- Kai ----
    if (f < 300) {
      const wide = f >= 270 ? 1 : 0;
      const wring = Math.sin(f * 0.35) * 0.12;
      const jump = id === 5 && f > EV.riven ? Math.abs(Math.sin((f - EV.riven) * 0.22)) * 0.25 : 0;
      this.kai.pose({ pos: K0, rotY: Math.PI - 0.55, face: wide ? "wow" : f > EV.riven ? "wow" : "nervous", armL: [-0.75 + wring, -0.35], armR: [-0.75 - wring, -0.35], head: [0.05 - wide * 0.1, f > 140 && f < 160 ? -0.3 : 0, 0], lift: jump });
    } else if (f < 330) {
      const t = ramp(f, 300, 330);
      this.kai.pose({ pos: lerp3(K0, T, glide(t)), rotY: Math.PI, face: "determined", walk: f * 0.42, walkAmt: Math.sin(Math.PI * t) });
    } else {
      const reach = ramp(f, 330, 345);
      const reveal = f >= EV.fizzle + 6;
      const hand = f >= EV.plink;
      // after the plink: right hand turns up holding the spoon; he turns toward the camera side a bit
      const ry = reveal ? Math.PI - 0.35 * smooth(ramp(f, EV.fizzle + 6, EV.plink)) : Math.PI;
      const face: Face = !reveal ? "determined" : f < EV.plink ? "nervous" : f < 418 ? "shock" : "sad";
      const shake = f >= 418 && f < 480 ? Math.sin(f * 0.9) * 0.02 : 0;
      this.kai.pose({ pos: T, rotY: ry + shake, face, armR: hand ? [-0.2, 0.15] : [-1.45 * reach, 0.1], armL: hand ? [-1.75, 0.35] : [-1.45 * reach, 0.1], head: [hand ? 0.05 : -0.1, 0, 0], lift: hand && f < EV.plink + 6 ? (1 - ramp(f, EV.plink, EV.plink + 6)) * 0.05 : 0 });
    }
    // the plinked spoon in Kai's hand
    if (f >= EV.plink - 6 && f < 480) {
      this.kai.root.updateMatrixWorld(true);
      const hp = new THREE.Vector3(); this.kai.handL.getWorldPosition(hp);
      const drop = f < EV.plink ? 1 - easeIn(ramp(f, EV.plink - 6, EV.plink)) : 0;
      this.hero.visible = true; this.hero.position.set(hp.x, hp.y + 0.08 + drop * 0.9, hp.z - 0.05);
      this.hero.rotation.set(-1.35, Math.PI - 0.6 + drop * 4, -0.2); this.hero.scale.setScalar(0.62);
      if (f >= EV.plink && f < EV.plink + 8) this.glow([hp.x, hp.y + 0.12, hp.z], 0.5 * (1 - ramp(f, EV.plink, EV.plink + 8)) + 0.1, "#ffffff", 0.9);
    }
    // ---- crowd ----
    for (const c of this.crowd) {
      const s = c.seed;
      const cheer = (f > EV.riven && f < 300) ? 1 : 0;
      const laugh = f >= EV.laugh - 6 + (s % 5) * 2 ? 1 : 0;
      const jumpPh = (f - EV.riven + s * 3) * 0.24;
      const ly = laugh ? Math.abs(Math.sin((f + s * 5) * 0.4)) * 0.06 : 0;
      const face: Face = laugh ? (s % 3 === 0 ? "grin" : "laugh") : cheer ? (s % 2 ? "wow" : "grin") : f > EV.light && f < EV.light + 30 ? "wow" : s % 4 === 0 ? "smile" : s % 4 === 1 ? "kind" : "smile";
      const arms: [number, number] = cheer ? [-2.6, 0.4] : laugh ? (s % 2 ? [-0.9, -0.2] : [-0.2, 0.1]) : [0, 0.03];
      c.a.pose({ pos: c.p, rotY: c.ry + (laugh ? Math.sin(f * 0.3 + s) * 0.1 : 0), face, armL: arms, armR: laugh && s % 2 ? [-2.4, 0.6] : arms, lift: cheer ? Math.max(0, Math.sin(jumpPh)) * 0.45 : ly, lean: laugh ? -0.12 + Math.sin((f + s) * 0.4) * 0.06 : 0, head: [laugh ? -0.25 : 0, 0, 0] });
    }
    // chat bubbles: the laugh
    if (id === 9) {
      const lines: [number, string, number][] = [[2, "LOL", 432], [7, "A SPOON?? XD", 438], [16, "HAHAHA", 444], [21, "spoon boy lol", 452], [11, "bro got a SPOON", 448]];
      for (const [ci, txt, at] of lines) {
        const c = this.crowd[ci % this.crowd.length]; if (!c) continue;
        const h = 2.4 * c.a.size / 0.92;
        this.bubble([c.p[0], h + 0.5, c.p[2]], txt, 0.62, ramp(f, at, at + 6));
      }
    }
  }

  // ---------------- the rainy alley ----------------
  private poseAlley(id: number, f: number, on: boolean) {
    this.lampLight.intensity = on ? 9 : 0;
    if (!on) return;
    const A = ALLEY;
    const look = ramp(f, 588, 600);
    this.kai.pose({ pos: [A[0], 0.3, A[2]], rotY: 0.15, sit: 1, face: f < 600 ? "sad" : "nervous", head: [0.45 - look * 0.75, look * 0.8, 0], armL: [-0.7, -0.2], armR: [-0.7 + (f > 625 ? -ramp(f, 625, 650) * 0.5 : 0), 0.2] });
    // Maren walks in from the right, holds the umbrella over him, offers her hand
    const t = ramp(f, EV.marenIn, EV.umbrella);
    const P0: V3 = [A[0] + 6.5, 0, A[2] + 2.4], P1: V3 = [A[0] + 0.95, 0, A[2] + 0.45];
    const p = lerp3(P0, P1, glide(t));
    const over = smooth(ramp(f, EV.umbrella - 10, EV.umbrella + 12));
    const hand = smooth(ramp(f, EV.hand - 8, EV.hand + 10));
    const talk = f >= 563 && f < 645 ? Math.abs(Math.sin(f * 0.5)) * 0.04 : 0;
    this.maren.pose({ pos: p, rotY: lerp(-1.25, -1.75, over), walk: f * 0.3, walkAmt: t < 1 ? 0.8 * Math.sin(Math.PI * Math.min(1, t * 1.05)) : 0, face: "kind",
      armR: [-2.35 + over * 0.25, 0.15 + over * 0.35], armL: [-1.2 * hand, -0.1 * hand], head: [0.25 + talk, 0, 0], lean: 0.08 * over });
    this.umbrella.rotation.set(0, 0, 0);
  }

  // ---------------- the training montage ----------------
  private poseYard(id: number, f: number, on: boolean, light: Light) {
    this.yard.visible = on;
    this.bandL.visible = this.bandR.visible = on && id === 15;
    if (!on) return;
    const Y = YARD;
    this.yardLeaf.color.set(light === "autumn" ? "#ffb070" : light === "winter" ? "#ffffff" : light === "spring" ? "#ffc0d8" : "#ffffff");
    for (const s of this.snowCover) s.visible = light === "winter";
    this.yardGround.color.set(light === "autumn" ? "#d0b080" : "#ffffff");
    const old = id === 16;
    const kid = old ? this.kaiOld : this.kai;
    const size = id === 12 || id === 13 ? 0.82 : id === 14 ? 0.88 : id === 15 ? 0.94 : 1;
    kid.size = size;
    const strain = Math.sin(f * 1.3) * 0.03;
    if (id === 12) kid.pose({ pos: Y, rotY: 0, face: "determined", armR: [-1.5 + strain, 0.1], armL: [-0.3, 0.1], head: [0.2, 0.1, 0] });
    else if (id === 13) kid.pose({ pos: Y, rotY: 0.3, face: "grin", armR: [-1.6, 0.15], armL: [-1.6, 0.15], head: [0.1, 0, 0] });
    else if (id === 14) kid.pose({ pos: Y, rotY: -0.2, face: "determined", armR: [-2.2 + strain, 0.6], armL: [-0.4, 0.2], head: [-0.1, 0, 0] });
    else if (id === 15) kid.pose({ pos: Y, rotY: 0.1, face: "determined", armR: [-1.4 + strain, 0.25], armL: [-1.4 - strain, 0.25], head: [0.35, 0, 0] });
    else kid.pose({ pos: Y, rotY: Math.sin(f * 0.02) * 0.3, face: "grin", armR: [-2.7, 0.5], armL: [-2.7, 0.5], head: [-0.2, 0, 0], lift: 0.05 * Math.sin(f * 0.1) });
    // Maren watches from the forge door, arms crossed (nods in spring)
    this.maren.pose({ visible: id === 14 || id === 16, pos: [Y[0] - 3.8, 0, Y[2] - 2.2], rotY: 0.7, face: id === 16 ? "kind" : "smile", armL: [-1.3, -0.5], armR: [-1.3, -0.5], head: [id === 16 ? Math.max(0, Math.sin(f * 0.18)) * 0.2 : 0, 0, 0] });
  }

  // ---------------- the attack and the payoff ----------------
  private poseBattle(id: number, f: number, on: boolean) {
    const K = this.king;
    this.portal.visible = on && f < 1110;
    this.kingLight.intensity = on && f < EV.shatter ? 10 : 0;
    for (const fp of this.flyPlates) fp.visible = false;
    this.debris.count = 0;
    if (!on) return;
    // the King rises out of the portal
    const rise = easeOut(ramp(f, EV.king, EV.king + 45));
    const stagger = f >= EV.shred ? Math.sin(f * 0.35) * 0.06 * ramp(f, EV.shred, EV.shred + 20) : 0;
    const roar = f >= 1010 && f < 1040 ? Math.sin(Math.PI * ramp(f, 1010, 1040)) : 0;
    K.pose({ visible: f < EV.shatter, pos: [KING_P[0], lerp(-13, 0, rise), KING_P[2]], rotY: 0, face: "angry", armL: [-0.3 - roar * 0.6, 0.35 + roar * 0.6], armR: [-0.3 - roar * 0.6, 0.35 + roar * 0.6], head: [-0.1 - roar * 0.25, 0, 0], side: stagger, lean: f >= EV.shred ? -0.05 : 0.04 });
    (this.portal.material as THREE.MeshBasicMaterial).opacity = Math.sin(Math.PI * ramp(f, EV.king - 15, EV.king + 70));
    this.portal.scale.setScalar(0.6 + ramp(f, EV.king - 15, EV.king + 20) * 0.6);
    for (let i = 0; i < 18; i++) if (f > EV.king - 10 && f < EV.king + 70) {
      const a = (i / 18) * Math.PI * 2 + f * 0.02; const t = ramp(f, EV.king - 10, EV.king + 70);
      this.puff([KING_P[0] + Math.cos(a) * (6 + hash(i) * 3), 1 + hash(i + 1) * 4 + t * 3, KING_P[2] + Math.sin(a) * (6 + hash(i) * 3)], 5 + hash(i + 2) * 3, "#2a1440", 0.8 * Math.sin(Math.PI * t), a);
    }
    if (f >= 985) this.glow([KING_P[0], 10.5, KING_P[2] + 3.2], 4.2, "#c04dff", 0.5 + 0.1 * Math.sin(f * 0.3));
    // plates come off as the spoons shred the armor
    K.root.updateMatrixWorld(true);
    this.plates.forEach((p, i) => {
      const off = f >= p.at;
      p.m.visible = !off;
      if (off && f < EV.shatter + 40) {
        const fp = this.flyPlates[i]; fp.visible = true;
        const w = new THREE.Vector3(); p.m.getWorldPosition(w);
        const t = (f - p.at) / 30;
        fp.position.set(w.x + p.v[0] * 30 * t * 2.2, w.y + (p.v[1] * 30 * t * 1.6 - 4.9 * t * t * 1.4), w.z + p.v[2] * 30 * t * 2.0);
        fp.rotation.set(p.spin[0] * t * 30, p.spin[1] * t * 30, p.spin[2] * t * 30);
        fp.visible = fp.position.y > -1;
        if (f < p.at + 3) this.glow([w.x, w.y, w.z], 3.5, "#fff2d0", 1);
      }
    });
    // the shatter
    if (f >= EV.shatter) {
      const t = (f - EV.shatter) / 30; const n = 420; this.debris.count = n;
      for (let i = 0; i < n; i++) {
        const hx = (hash(i) - 0.5) * 2, hy = hash(i + 1), hz = (hash(i + 2) - 0.5) * 2;
        const p0 = new THREE.Vector3(KING_P[0] + hx * 2.2, 0.8 + hy * 11, KING_P[2] + hz * 1.2);
        const v = new THREE.Vector3(hx * 14, 4 + hash(i + 3) * 12, hz * 10 + 4);
        this.dummy.position.set(p0.x + v.x * t, Math.max(0.2, p0.y + v.y * t - 9.8 * t * t), p0.z + v.z * t);
        this.dummy.rotation.set(t * 9 * hash(i + 4), t * 7 * hash(i + 5), 0);
        this.dummy.scale.setScalar((0.5 + hash(i + 6) * 1.4) * (1 - ramp(t, 1.2, 2.5)));
        this.dummy.updateMatrix(); this.debris.setMatrixAt(i, this.dummy.matrix);
      }
      this.debris.instanceMatrix.needsUpdate = true;
      const k = ramp(f, EV.shatter, EV.shatter + 26);
      this.glow([KING_P[0], 6, KING_P[2]], 8 + k * 50, "#ffffff", 2 * (1 - k));
      this.glow([KING_P[0], 6, KING_P[2]], 4 + k * 60, "#d08cff", 1.5 * (1 - k), true);
    }
    // god rays as the sky breaks
    if (f >= EV.sun) {
      const a = smooth(ramp(f, EV.sun, EV.sun + 50));
      this.rays.forEach((r, i) => {
        r.position.set(-30 + i * 12, 40, -40 + hash(i) * 10); r.scale.set(6 + hash(i + 1) * 6, 110, 1); r.rotation.set(0, 0.2, 0.32 + (hash(i + 2) - 0.5) * 0.15);
        (r.material as THREE.MeshBasicMaterial).opacity = a * (0.18 + hash(i + 3) * 0.12);
      });
    }
    // knights and mages: attack, then fall
    const fallT = (i: number) => smooth(ramp(f, EV.fall + i * 6, EV.fall + i * 6 + 14));
    this.knights.forEach((k, i) => {
      const fl = fallT(i);
      k.a.pose({ pos: k.p, rotY: Math.PI + (k.p[0] > 0 ? 0.2 : -0.2), face: fl > 0.2 ? "hurt" : "determined", armR: [-1.2, 0.2], armL: [-0.3, 0.1], lean: -1.5 * fl, lift: fl * 0.1 });
    });
    const mage = (a: Avatar, p: V3, at: number, col: string, j: number) => {
      const cast = smooth(ramp(f, at - 10, at)) * (1 - ramp(f, at + 25, at + 35));
      const fl = fallT(4 + j);
      a.pose({ pos: p, rotY: Math.PI + (p[0] > 0 ? 0.15 : -0.15), face: fl > 0.2 ? "hurt" : cast > 0 ? "determined" : "nervous", armR: [-1.55 * cast, 0.1], armL: [-1.55 * cast, -0.1], lean: -1.5 * fl });
      if (f >= at && f < at + 30) {
        const hand: V3 = [p[0], 1.3, p[2] - 0.7], tgt: V3 = [KING_P[0] + (p[0] > 0 ? 0.6 : -0.6), 6.8, KING_P[2] + 1.6];
        for (let i = 0; i < 14; i++) {
          const s = clamp01((f - at - i * 0.9) / 14); if (s <= 0 || s >= 1) continue;
          const q = lerp3(hand, tgt, s);
          if (col === "fire") { this.glow(q, 1.4, "#ff7a2a", 1.1); this.glow(q, 0.6, "#fff0a0", 1); this.puff([q[0], q[1] + 0.3, q[2]], 0.9, "#3a2a2a", 0.4); }
          else { this.glow(q, 1.0, "#7fe0ff", 1.0); this.glow(q, 0.4, "#ffffff", 1); }
        }
        if (f >= at + 14) { const k = ramp(f, at + 14, at + 30); this.glow(tgt, 2 + k * 8, "#c04dff", 1.5 * (1 - k), true); this.glow(tgt, 3, col === "fire" ? "#ff9a4a" : "#9ff0ff", 1 - k); }
      }
    };
    mage(this.mageF, [-2.6, 0, -6.4], EV.fire, "fire", 0);
    mage(this.mageI, [2.6, 0, -6.6], EV.ice, "ice", 1);
    // Riven: lightning into the armor, absorbed; collapses
    const rv = this.riven;
    const cast = smooth(ramp(f, EV.bolt - 12, EV.bolt - 2));
    const down = smooth(ramp(f, EV.rivenDown, EV.rivenDown + 22));
    if (f >= 1600) rv.pose({ pos: [RB[0], -0.32, RB[2]], rotY: Math.PI / 2 - 0.25, sit: 1, face: f < EV.whisper ? "hurt" : "shock", lean: -0.18, armL: [0.5, -0.3], armR: [0.5, 0.3], head: [-0.05, 0, 0.08] });
    else rv.pose({ pos: RB, rotY: Math.PI - 0.2, face: down > 0.1 ? "hurt" : f > EV.bolt + 12 ? "shock" : "determined", armR: [-1.6 * cast * (1 - down) - down * 0.3, 0.1 + down * 0.4], armL: [-1.6 * cast * (1 - down), -0.1 - down * 0.4], lean: -1.12 * down, lift: down * 0.08, head: [-down * 0.35, 0, 0] });
    if (f >= EV.bolt && f < EV.bolt + 26) {
      const tgt: V3 = [KING_P[0], 7.2, KING_P[2] + 1.6];
      this.bolt([RB[0], 1.4, RB[2] - 0.6], tgt, Math.floor(f / 2) * 31, 0.1, 1.2, 3);
      this.bolt([RB[0], 1.4, RB[2] - 0.6], tgt, Math.floor(f / 2) * 57 + 5, 0.06, 1.6, 1);
      this.glow([RB[0], 1.4, RB[2] - 0.6], 2.2, "#bfe6ff", 1.3);
      const k = ramp(f, EV.bolt, EV.bolt + 26); this.glow(tgt, 2 + k * 10, "#c04dff", 1.6 * (1 - k), true); this.glow(tgt, 5, "#9f5cff", 1.2 * (1 - k));
    }
    // the guards who laugh
    this.guards.forEach((g, i) => {
      const laugh = f >= EV.spoonKid - 4 + i * 6 && f < 1320;
      g.a.pose({ pos: g.p, rotY: Math.PI + (i ? -0.5 : 0.5), face: laugh ? "laugh" : f >= 1320 ? "shock" : "nervous", armR: laugh ? [-0.9, -0.1] : [-1.2, 0.2], armL: laugh ? [-2.4, 0.5] : [-0.2, 0.1], lean: laugh ? -0.12 + Math.sin(f * 0.45 + i) * 0.06 : 0, head: [laugh ? -0.25 : 0, 0, 0] });
    });
    if (id === 20) {
      this.bubble([this.guards[0].p[0], 2.75, this.guards[0].p[2]], "The spoon kid?!", 0.42, ramp(f, EV.spoonKid + 8, EV.spoonKid + 16) * (f < 1320 ? 1 : 0));
      this.bubble([this.guards[1].p[0], 2.75, this.guards[1].p[2]], "LOL", 0.42, ramp(f, 1262, 1268) * (f < 1320 ? 1 : 0));
    }
    // Kai, five years older
    const kai = this.kaiOld;
    const walk = ramp(f, EV.kaiWalk, 1240);
    const startP: V3 = [0.6, 0, 9.5];
    const p = f < EV.kaiWalk ? startP : lerp3(startP, KB, walk);
    const raise = smooth(ramp(f, EV.raise, EV.raise + 22));
    const turnBack = smooth(ramp(f, 1625, 1650));
    const catchA = smooth(ramp(f, 1695, 1712));
    if (f < 1600) kai.pose({ visible: f >= 1185, pos: p, rotY: Math.PI, face: f >= EV.raise - 20 ? "determined" : "determined", walk: f * 0.3, walkAmt: walk > 0 && walk < 1 ? 1 : 0, armR: [-2.9 * raise, 0.25 * raise], armL: [-0.1, 0.05], head: [-0.25 * raise, 0, 0] });
    else kai.pose({ pos: KB, rotY: lerp(Math.PI, 0.35, turnBack), face: f >= EV.smile ? "grin" : "smile", armR: [lerp(-0.1, -2.5, catchA), 0.2], armL: [-0.1, 0.05], head: [-0.15 * catchA, 0, 0] });
    if (id === 24) this.bubble([RB[0] + 0.1, 1.38, RB[2]], "...Spoon?", 0.2, ramp(f, EV.whisper, EV.whisper + 6) * (f < 1640 ? 1 : 0));
  }

  // ---------------- the spoons ----------------
  private poseSpoons(id: number, f: number) {
    const S = this.spoons; let n = 0;
    const d = this.dummy;
    const put = (p: V3, dir: THREE.Vector3, s: number, roll = 0) => {
      if (n >= N_SPOONS || s <= 0.001) return;
      d.position.set(...p); d.scale.setScalar(s);
      d.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());
      d.rotateZ(roll); d.updateMatrix(); S.setMatrixAt(n++, d.matrix);
    };
    const Y = YARD;
    if (id >= 12 && id <= 16) {
      const kid = id === 16 ? this.kaiOld : this.kai; kid.root.updateMatrixWorld(true);
      const h = new THREE.Vector3(); kid.handR.getWorldPosition(h);
      if (id === 12) {
        const wob = Math.sin(f * 0.9) * 0.04, up = easeOut(ramp(f, 682, 712));
        put([h.x + wob, h.y + 0.12 + up * 0.3, h.z + 0.05], new THREE.Vector3(Math.sin(f * 0.2) * 0.4, 0.25, 1), 0.85, Math.sin(f * 0.7) * 0.4);
      } else if (id === 13 || id === 15 || id === 14) {
        const count = id === 13 ? 5 : id === 14 ? 20 : 100;
        const appear = ramp(f, shotById(id).a, shotById(id).a + 14);
        for (let i = 0; i < count; i++) {
          const ring = id === 13 ? 0.55 : id === 14 ? 0.9 + (i % 2) * 0.5 : 0.9 + (i % 4) * 0.35;
          const a = (i / count) * Math.PI * 2 + f * (0.11 + (i % 3) * 0.02) * (i % 2 ? 1 : -1) * (id === 15 ? 0.7 : 1);
          const cy = id === 13 ? 1.35 : id === 14 ? 1.0 + (i % 5) * 0.3 : 0.6 + (i % 7) * 0.32;
          const cx = id === 13 ? Y[0] + 0.25 : Y[0], cz = id === 13 ? Y[2] + 0.75 : Y[2];
          const p: V3 = [cx + Math.cos(a) * ring, cy + Math.sin(f * 0.1 + i) * 0.06, cz + Math.sin(a) * ring];
          put(p, new THREE.Vector3(-Math.sin(a), 0.1, Math.cos(a)).multiplyScalar(i % 2 ? 1 : -1), (id === 13 ? 0.85 : 0.75) * backOut(clamp01(appear * 1.2 - (i / count) * 0.2)));
        }
      } else {
        // the tornado: grows from 300 to 2400 spoons
        const t = ramp(f, 905, 955), count = Math.floor(300 + t * 2100);
        for (let i = 0; i < count; i++) {
          const hgt = hash(i) * (2.2 + t * 4.5), r = 1.0 + hgt * 0.45 + hash(i + 3) * 0.5;
          const a = hash(i + 7) * Math.PI * 2 + f * (0.22 - hgt * 0.015);
          put([Y[0] + Math.cos(a) * r, 0.2 + hgt, Y[2] + Math.sin(a) * r], new THREE.Vector3(-Math.sin(a), 0.25, Math.cos(a)), 0.7);
        }
      }
    }
    if (id >= 21 && id <= 23) {
      // 10,000 spoons: appear in the sky, dive at the King, swirl through the armor, scatter at the shatter
      for (let i = 0; i < N_SPOONS; i++) {
        const app = EV.summon + hash(i * 3.1) * 50;
        if (f < app) continue;
        const home: V3 = [(hash(i) - 0.5) * 70, 10 + hash(i + 1) * 26, -26 + (hash(i + 2) - 0.2) * 40];
        const pop = backOut(ramp(f, app, app + 8));
        const dive = EV.dive + hash(i + 5) * 75;
        const tgt: V3 = [KING_P[0] + (hash(i + 8) - 0.5) * 4, 1 + hash(i + 9) * 11, KING_P[2] + (hash(i + 10) - 0.5) * 2.5];
        let p: V3, dir: THREE.Vector3;
        if (f < dive) {
          p = [home[0] + Math.sin(f * 0.05 + i) * 0.3, home[1] + Math.sin(f * 0.07 + i * 1.3) * 0.25, home[2]];
          dir = new THREE.Vector3(tgt[0] - p[0], tgt[1] - p[1], tgt[2] - p[2]);
        } else if (f < dive + 12) {
          const s = easeIn(ramp(f, dive, dive + 12)); p = lerp3(home, tgt, s);
          dir = new THREE.Vector3(tgt[0] - home[0], tgt[1] - home[1], tgt[2] - home[2]);
        } else {
          // swirl around the King
          const age = f - dive - 12, r = 3.2 + hash(i + 11) * 3.5 + (f > EV.shatter ? (f - EV.shatter) * 0.6 : 0);
          const a = hash(i + 12) * Math.PI * 2 + age * 0.25;
          const y = tgt[1] + Math.sin(age * 0.08 + i) * 1.5 + (f > EV.shatter ? (f - EV.shatter) * 0.25 : 0);
          p = [KING_P[0] + Math.cos(a) * r, y, KING_P[2] + Math.sin(a) * r];
          dir = new THREE.Vector3(-Math.sin(a), 0.1, Math.cos(a));
        }
        const fade = f > EV.shatter + 30 ? 1 - ramp(f, EV.shatter + 30, EV.shatter + 80) : 1;
        put(p, dir, (f < dive ? 1.9 : 1.0) * pop * fade, hash(i + 13) * 6);
      }
    }
    S.count = n; S.instanceMatrix.needsUpdate = true;
    // the single falling spoon Kai catches
    if (f >= 1660 && f < 1800 && id >= 24) {
      this.kaiOld.root.updateMatrixWorld(true);
      const h = new THREE.Vector3(); this.kaiOld.handR.getWorldPosition(h);
      const t = ramp(f, 1660, EV.catch);
      this.hero.visible = true; this.hero.scale.setScalar(0.5);
      if (f < EV.catch) { this.hero.position.set(h.x + 0.4 * (1 - t), h.y + 0.1 + (1 - easeIn(t)) * 9, h.z); this.hero.rotation.set(f * 0.35, f * 0.2, 0); }
      else { this.hero.position.set(h.x, h.y + 0.12, h.z + 0.04); this.hero.rotation.set(-1.4, 0.2, 0); if (f < EV.catch + 8) this.glow([h.x, h.y + 0.15, h.z], 0.6, "#ffffff", 1 - ramp(f, EV.catch, EV.catch + 8)); }
    }
  }

  // ---------------- rain, leaves, snow, petals ----------------
  private poseWeather(id: number, f: number, set: string, light: Light, look: V3) {
    const d = this.dummy;
    let n = 0;
    if (set === "alley") {
      for (let i = 0; i < 2200; i++) {
        const x = look[0] + (hash(i) - 0.5) * 16, z = look[2] + (hash(i + 1) - 0.5) * 16;
        const y = 9 - ((hash(i + 2) * 9 + f * 0.45) % 9);
        d.position.set(x + y * 0.04, y, z); d.rotation.set(0, 0, 0.04); d.scale.set(1, 1, 1); d.updateMatrix(); this.rain.setMatrixAt(n++, d.matrix);
      }
    }
    this.rain.count = n; this.rain.instanceMatrix.needsUpdate = true;
    let m = 0;
    if (set === "yard" && light !== "summer") {
      const col = light === "autumn" ? "#e8862a" : light === "winter" ? "#ffffff" : "#f6a8c8";
      this.flakeMat.color.set(col);
      const N = light === "winter" ? 900 : 260, sp = light === "winter" ? 0.03 : 0.025;
      for (let i = 0; i < N; i++) {
        const y = 7 - ((hash(i + 2) * 7 + f * sp * (0.6 + hash(i + 5))) % 7);
        d.position.set(look[0] + (hash(i) - 0.5) * 14 + Math.sin(f * 0.05 + i) * 0.4, y, look[2] + (hash(i + 1) - 0.5) * 12);
        d.rotation.set(f * 0.1 + i, f * 0.07 + i * 2, 0); d.scale.setScalar(light === "winter" ? 0.6 : 1.4); d.updateMatrix(); this.flakes.setMatrixAt(m++, d.matrix);
      }
    }
    this.flakes.count = m; this.flakes.instanceMatrix.needsUpdate = true;
  }
}

export const sunDirFor = (light: Light) => LP[light];
