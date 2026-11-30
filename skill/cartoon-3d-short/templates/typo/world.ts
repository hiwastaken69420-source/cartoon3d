// The whole film as one three.js scene with six sets far apart: the Cape Canaveral pad (rocket, gantry, blockhouse,
// palms, beach, ocean), the sky the rocket climbs through (scrolling cloud field), the range safety control room,
// the desk room (the hand-copied maths), a coast road, and deep space with Venus. update(id, f, camera) poses
// everything for shot `id` at frame f (a pure function of id + f) and shows only that shot's set.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, Kit } from "./build";
import { ctex, rep, jit, stoneHD, grassHD, planksHD, waterNear, waterFar, cloudHD } from "./paint";
import { Pen, paperMath, posterRocket, consoleFace, fxBar } from "./toon";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, LFB, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, CAR_GEO, PROBE_GEO } from "./cast";
import {
  FPS, SHOTS, ShotDef, SetName, V3, camAt, rocketAt, cloudFlow, carAt, PEBBLES, EV,
  SKYP, CTRLP, DESKP, ROADP, SPACEP, PAPER, DESK_H, BUTTON, onPaper,
} from "./story";

export const loadKit = async (): Promise<Kit> => ({});

// ---------------- painted textures ----------------
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
/** Atlas sustainer skin (open cylinder r 1.6, y 3.4 -> 21; canvas top = top): stainless panels with seams and rivet
 *  rows, roll-pattern band, red band, "UNITED STATES" stacked on two sides, flags on the other two, soot at the base. */
const atlasTex = () => ctex("atlasSkin2", 1024, 2048, (g, r) => {
  const W = 1024, H = 2048, hy = (h: number) => ((21 - h) / 17.6) * H;
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#f2f3f4"); gr.addColorStop(1, "#e2e4e8");
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let k = 0; k < 16; k++) { g.fillStyle = `rgba(${140 + r() * 30},${150 + r() * 30},${185 + r() * 30},${0.06 + r() * 0.1})`; g.fillRect(k * 64, 0, 64, H); }
  for (let i = 0; i < 26; i++) { const x = r() * W; g.fillStyle = "rgba(120,110,100,0.06)"; g.fillRect(x, hy(3.4 + r() * 14), 4 + r() * 6, 120 + r() * 400); }
  g.strokeStyle = "rgba(48,52,72,0.55)"; g.lineWidth = 3;
  for (let k = 0; k < 16; k++) { g.beginPath(); g.moveTo(k * 64 + 1, 0); g.lineTo(k * 64 + 1, H); g.stroke(); }
  for (let h = 4.4; h < 21; h += 1.1) {
    const y = hy(h); g.strokeStyle = "rgba(48,52,72,0.5)"; g.lineWidth = 3; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
    g.fillStyle = "rgba(60,62,84,0.55)"; for (let x = 6; x < W; x += 16) { g.beginPath(); g.arc(x, y - 9, 2.4, 0, 7); g.fill(); g.beginPath(); g.arc(x, y + 9, 2.4, 0, 7); g.fill(); }
  }
  // roll pattern band
  for (let q = 0; q < 4; q++) { g.fillStyle = q % 2 ? "#f4f4f2" : "#1f2128"; g.fillRect(q * 256, hy(20.6), 256, hy(19.3) - hy(20.6)); }
  // red band
  g.fillStyle = "#d33a2c"; g.fillRect(0, hy(10.7), W, hy(10.0) - hy(10.7));
  g.fillStyle = "rgba(255,255,255,0.85)"; g.fillRect(0, hy(10.75), W, 5); g.fillRect(0, hy(9.95) - 5, W, 5);
  // UNITED STATES on two sides
  g.fillStyle = "#1c2c5e"; g.font = "bold 84px Arial, Helvetica, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  const word = "UNITED STATES";
  for (const u of [256 + 128, 768 + 128]) [...word].forEach((ch, i) => { if (ch !== " ") g.fillText(ch, u, hy(18.6 - i * 0.6)); });
  // flags on the other two sides
  for (const u of [128, 640]) {
    const fx = u - 75, fy = hy(18.7), fw = 150, fh = 96;
    for (let k = 0; k < 13; k++) { g.fillStyle = k % 2 ? "#f4f4f2" : "#c8302a"; g.fillRect(fx, fy + (k * fh) / 13, fw, fh / 13 + 0.5); }
    g.fillStyle = "#23336e"; g.fillRect(fx, fy, fw * 0.42, fh * (7 / 13));
    g.fillStyle = "#ffffff"; for (let yy = 0; yy < 4; yy++) for (let xx = 0; xx < 5; xx++) g.fillRect(fx + 6 + xx * 12, fy + 6 + yy * 12, 4, 4);
    g.strokeStyle = "rgba(30,30,40,0.6)"; g.lineWidth = 3; g.strokeRect(fx, fy, fw, fh);
  }
  // hatches and umbilical doors
  g.strokeStyle = "rgba(40,44,60,0.7)"; g.lineWidth = 4;
  for (const [u, h, w, hh] of [[300, 6.2, 90, 70], [820, 7.4, 70, 110], [40, 14.2, 80, 60], [560, 15.8, 60, 60]]) g.strokeRect(u, hy(h), w, hh);
  // soot / grime towards the base
  const sg = g.createLinearGradient(0, H, 0, H - 420); sg.addColorStop(0, "rgba(70,60,56,0.45)"); sg.addColorStop(1, "rgba(70,60,56,0)");
  g.fillStyle = sg; g.fillRect(0, H - 420, W, 420);
});
/** Atlas booster skirt + pods: corrugated stainless with heavy soot */
const skirtTex = () => ctex("atlasSkirt", 1024, 512, (g, r) => {
  g.fillStyle = "#d9dce2"; g.fillRect(0, 0, 1024, 512);
  for (let x = 0; x < 1024; x += 64) { g.fillStyle = "rgba(60,64,84,0.22)"; g.fillRect(x, 0, 5, 512); g.fillStyle = "rgba(255,255,255,0.4)"; g.fillRect(x + 7, 0, 3, 512); }
  g.fillStyle = "#26282f"; g.fillRect(0, 40, 1024, 26);
  const sg = g.createLinearGradient(0, 512, 0, 150); sg.addColorStop(0, "rgba(52,44,40,0.75)"); sg.addColorStop(1, "rgba(52,44,40,0)");
  g.fillStyle = sg; g.fillRect(0, 150, 1024, 362);
  for (let i = 0; i < 30; i++) { g.fillStyle = "rgba(40,34,30,0.18)"; g.fillRect(r() * 1024, 250 + r() * 200, 8 + r() * 20, 80 + r() * 100); }
});
/** Agena stage (r .82, 5.6 m): white with roll pattern, navy ring, panel lines, small decals */
const agenaTex = () => ctex("agenaSkin", 1024, 1024, (g) => {
  g.fillStyle = "#f3f2ee"; g.fillRect(0, 0, 1024, 1024);
  for (let q = 0; q < 8; q++) { g.fillStyle = q % 2 ? "#f3f2ee" : "#1f2128"; g.fillRect(q * 128, 820, 128, 204); }
  g.fillStyle = "#1c2c5e"; g.fillRect(0, 300, 1024, 34);
  g.strokeStyle = "rgba(48,52,72,0.45)"; g.lineWidth = 3;
  for (let x = 0; x < 1024; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 820); g.stroke(); }
  for (const y of [120, 520, 700]) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
  g.fillStyle = "#d33a2c"; g.font = "bold 60px Arial, Helvetica, sans-serif"; g.textAlign = "center";
  for (const u of [256, 768]) g.fillText("NASA", u, 450);
});
/** nose shroud: white with a black tip ring and seam lines */
const shroudTex = () => ctex("shroudSkin", 512, 512, (g) => {
  g.fillStyle = "#f5f4f0"; g.fillRect(0, 0, 512, 512);
  g.fillStyle = "#1f2128"; g.fillRect(0, 60, 512, 40);
  g.strokeStyle = "rgba(48,52,72,0.45)"; g.lineWidth = 3;
  for (let x = 0; x < 512; x += 128) { g.beginPath(); g.moveTo(x, 100); g.lineTo(x, 512); g.stroke(); }
  g.fillStyle = "#d33a2c"; g.fillRect(0, 470, 512, 18);
});
const barkTex = () => ctex("palmBark", 128, 256, (g, r) => {
  g.fillStyle = "#b48a58"; g.fillRect(0, 0, 128, 256);
  for (let y = 0; y < 256; y += 32) {
    g.fillStyle = "rgba(90,60,36,0.55)"; g.fillRect(0, y, 128, 7);
    g.fillStyle = "rgba(230,200,150,0.45)"; g.fillRect(0, y + 8, 128, 4);
    for (let i = 0; i < 6; i++) { g.fillStyle = "rgba(110,76,44,0.3)"; g.fillRect(r() * 128, y + 12 + r() * 16, 10, 3); }
  }
});
/** feathery palm frond: midrib + leaflets angled to the tip; alpha-tested (ink keeps the leaflet silhouettes) */
const frondTex = (key: string, c0: string, c1: string) => ctex(key, 256, 1024, (g, r) => {
  g.clearRect(0, 0, 256, 1024); g.lineCap = "round";
  const N = 34;
  for (let i = 0; i < N; i++) {
    const v = 0.04 + (i / N) * 0.92, y = 1024 * (1 - v), len = 118 * Math.sin(Math.PI * Math.min(1, v * 1.08 + 0.05)) * (0.85 + 0.15 * r());
    for (const sd of [-1, 1]) {
      const gr = g.createLinearGradient(128, y, 128 + sd * len, y - len * 0.55);
      gr.addColorStop(0, c1); gr.addColorStop(1, c0);
      g.strokeStyle = gr; g.lineWidth = 15 - 6 * v;
      g.beginPath(); g.moveTo(128, y); g.quadraticCurveTo(128 + sd * len * 0.5, y - len * 0.1, 128 + sd * len, y - len * 0.6); g.stroke();
    }
  }
  g.strokeStyle = "#5d7a2a"; g.lineWidth = 12; g.beginPath(); g.moveTo(128, 1024); g.lineTo(128, 20); g.stroke();
});
const concreteTex = () => stoneHD("concreteHD", ["#dccbac", "#d3c1a0", "#e0d0b2", "#cdb995"], "#a8946f");
const sandTex = () => ctex("sandHD", 512, 512, (g, r) => {
  g.fillStyle = "#ead7a6"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) { g.fillStyle = r() > 0.5 ? "rgba(200,170,110,0.35)" : "rgba(255,245,215,0.45)"; g.fillRect(r() * 512, r() * 512, 3, 3); }
});
const asphaltTex = () => ctex("asphalt", 256, 1024, (g, r) => {
  g.fillStyle = "#5d5c63"; g.fillRect(0, 0, 256, 1024);
  for (let i = 0; i < 1600; i++) { g.fillStyle = r() > 0.5 ? "rgba(40,40,46,0.4)" : "rgba(130,130,138,0.35)"; g.fillRect(r() * 256, r() * 1024, 3, 3); }
  g.fillStyle = "#f2c94c"; for (let y = 0; y < 1024; y += 256) g.fillRect(120, y, 16, 140);
  g.fillStyle = "#eeeae0"; g.fillRect(10, 0, 10, 1024); g.fillRect(236, 0, 10, 1024);
});
const tileTex = () => ctex("tiles", 512, 512, (g) => {
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? "#cfd6c6" : "#8fa592"; g.fillRect(x * 64, y * 64, 64, 64); }
  g.strokeStyle = "rgba(40,50,40,0.35)"; g.lineWidth = 2;
  for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 512); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(512, i * 64); g.stroke(); }
});
const hazardTex = () => ctex("hazard", 512, 512, (g) => {
  g.fillStyle = "#f2c230"; g.fillRect(0, 0, 512, 512);
  g.fillStyle = "#26262c";
  for (let k = -512; k < 1024; k += 96) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 48, 0); g.lineTo(k + 48 + 512, 512); g.lineTo(k + 512, 512); g.closePath(); g.fill(); }
});
const chalkTex = () => ctex("chalk", 1024, 512, (g, r) => {
  g.fillStyle = "#2f4a3c"; g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = "rgba(240,240,230,0.85)"; g.lineWidth = 6; g.lineCap = "round";
  for (let row = 0; row < 4; row++) {
    g.beginPath();
    for (let i = 0; i < 60; i++) { const x = 60 + i * 14, y = 90 + row * 110 + 14 * Math.sin(i * 0.8 + row) * Math.sin(i * 0.2 + row * 2); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke();
  }
  g.beginPath(); g.ellipse(820, 300, 90, 60, 0.3, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.moveTo(700, 420); g.quadraticCurveTo(820, 200, 960, 120); g.stroke();
  for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(255,255,255,0.05)"; g.fillRect(r() * 1024, r() * 512, 80, 20); }
});
const plotTex = () => ctex("plotboard", 1024, 640, (g) => {
  g.fillStyle = "#1d2a3a"; g.fillRect(0, 0, 1024, 640);
  g.strokeStyle = "rgba(120,170,220,0.35)"; g.lineWidth = 2;
  for (let x = 0; x < 1024; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 640); g.stroke(); }
  for (let y = 0; y < 640; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
  g.setLineDash([22, 14]); g.strokeStyle = "#9fe08a"; g.lineWidth = 8;
  g.beginPath(); g.moveTo(80, 600); g.quadraticCurveTo(420, 420, 980, 90); g.stroke(); // planned path
  g.setLineDash([]); g.strokeStyle = "#ff6a4a"; g.lineWidth = 10;
  g.beginPath(); g.moveTo(80, 600); g.bezierCurveTo(250, 480, 330, 480, 420, 520); g.lineTo(470, 430); g.lineTo(520, 560); g.stroke(); // what it did
  g.fillStyle = "#ff6a4a"; g.beginPath(); g.arc(520, 560, 16, 0, Math.PI * 2); g.fill();
});
const venusTex = () => ctex("venus2", 1024, 512, (g, r) => {
  g.fillStyle = "#f2dc9b"; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 90; i++) {
    g.strokeStyle = r() > 0.5 ? "rgba(255,246,214,0.45)" : "rgba(214,178,110,0.3)"; g.lineWidth = 10 + r() * 22; g.lineCap = "round";
    const y = r() * 512, x = r() * 1024; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 120, y - 40 * r(), x + 220, y + 50 * (r() - 0.5), x + 320 + 200 * r(), y + 20 * (r() - 0.5)); g.stroke();
  }
});
const wallpaperTex = () => ctex("wallpaper", 512, 512, (g) => {
  g.fillStyle = "#eadcb8"; g.fillRect(0, 0, 512, 512);
  g.fillStyle = "rgba(190,160,110,0.28)"; for (let x = 0; x < 512; x += 64) g.fillRect(x, 0, 22, 512);
  g.fillStyle = "rgba(160,120,80,0.25)"; for (let y = 32; y < 512; y += 128) for (let x = 43; x < 512; x += 64) { g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill(); }
});
const starsTex = () => ctex("stars", 2048, 1024, (g, r) => {
  g.fillStyle = "#000000"; g.fillRect(0, 0, 2048, 1024);
  for (let i = 0; i < 1400; i++) {
    const x = r() * 2048, y = r() * 1024, s = r() < 0.06 ? 2.6 : r() < 0.3 ? 1.6 : 1.0;
    g.fillStyle = `rgba(255,${240 + Math.floor(r() * 15)},${215 + Math.floor(r() * 40)},${0.5 + 0.5 * r()})`;
    g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill();
  }
});
const planetDotTex = () => ctex("planetDot", 256, 256, (g) => {
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, "rgba(255,250,220,0.9)"); gr.addColorStop(0.35, "rgba(255,245,210,0.5)"); gr.addColorStop(1, "rgba(255,240,200,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const p = new Pen(g);
  p.ell(128, 128, 42, 42, "#f6dc93", 7);
  p.ell(120, 118, 26, 22, "#fbecbb", 0);
});

const ctrlTileTex = () => ctex("ctrlTile", 256, 256, (g, r) => {
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = jit(r, "#3a8f88", 0.06, 3, 0.08); g.fillRect(x * 64, y * 64, 64, 64); g.fillStyle = "rgba(255,255,255,0.12)"; g.fillRect(x * 64 + 4, y * 64 + 4, 56, 8); }
  g.strokeStyle = "#1f4f4c"; g.lineWidth = 4; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 256); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(256, i * 64); g.stroke(); }
});
const paintTex = (key: string, base: string) => ctex(key, 256, 256, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) { g.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)"; g.fillRect(r() * 256, r() * 256, 6 + r() * 14, 2 + r() * 6); }
});
const floorTex = () => ctex("ctrlFloor", 512, 512, (g, r) => {
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? jit(r, "#d9cfb4", 0.04, 2, 0.05) : jit(r, "#7a5f74", 0.05, 3, 0.06); g.fillRect(x * 64, y * 64, 64, 64); }
  g.strokeStyle = "rgba(30,20,30,0.4)"; g.lineWidth = 2;
  for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 512); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(512, i * 64); g.stroke(); }
});
const wallpaper2Tex = () => ctex("wallpaper2", 512, 512, (g) => {
  g.fillStyle = "#3f6aa6"; g.fillRect(0, 0, 512, 512);
  g.fillStyle = "rgba(255,240,210,0.16)"; for (let x = 0; x < 512; x += 128) g.fillRect(x + 54, 0, 20, 512);
  g.fillStyle = "rgba(255,236,196,0.5)";
  for (let y = 0; y < 512; y += 128) for (let x = 0; x < 512; x += 128) {
    const cx = x + 64 + (y % 256 ? 64 : 0), cy = y + 64;
    for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(cx + Math.cos(k * 1.57) * 10, cy + Math.sin(k * 1.57) * 10, 8, 4, k * 1.57, 0, 7); g.fill(); }
    g.beginPath(); g.arc(cx, cy, 4, 0, 7); g.fill();
  }
});
/** sunlight through a window: 2 x 3 panes with soft edges (additive decal) */
const sunPatchTex = () => ctex("sunPatch", 512, 512, (g) => {
  g.clearRect(0, 0, 512, 512); g.filter = "blur(6px)"; g.fillStyle = "#ffffff";
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) g.fillRect(24 + i * 160, 24 + j * 236, 140, 220);
  g.filter = "none";
});
const bookColors = ["#c0392b", "#2e5a9a", "#e2a33a", "#3d8a5a", "#7a3f8a", "#d9573f", "#26262c", "#f0e2c0"];

// ---------------- geometry helpers ----------------
const M4 = (x: number, y: number, z: number, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
const beamBetween = (a: THREE.Vector3, b: THREE.Vector3, th: number) => {
  const g = new THREE.BoxGeometry(th, a.distanceTo(b), th);
  return g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()), V(1, 1, 1)));
};
/** horizontal quad facing up at y covering x0..x1, z0..z1 with uv repeats */
const quadUp = (x0: number, x1: number, z0: number, z1: number, u: number, v: number, y = 0) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(Array(6).fill([0, 1, 0]).flat(), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
};
/** cartoon palm: curved ringed cylinder trunk + feathery alpha-tested fronds + coconuts */
const cylBetween = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, seg = 10) => {
  const g = new THREE.CylinderGeometry(r1, r0, a.distanceTo(b), seg, 1, true);
  return g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()), V(1, 1, 1)));
};
const palm = (b: Batch, x: number, z: number, h: number, lean: number, seed: number, trunk: THREE.Material, leaf: THREE.Material, leafD: THREE.Material, nut?: THREE.Material) => {
  const n = 8, dirA = seed * 2.3, pts: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) { const u = i / n; pts.push(V(x + Math.cos(dirA) * lean * u * u * h, u * h, z + Math.sin(dirA) * lean * u * u * h)); }
  for (let i = 0; i < n; i++) b.add(cylBetween(pts[i], pts[i + 1], 0.26 - 0.1 * (i / n), 0.26 - 0.1 * ((i + 1) / n)), trunk);
  const top = pts[n];
  const NF = 11;
  for (let k = 0; k < NF; k++) {
    const a = (k / NF) * Math.PI * 2 + seed + 0.3 * Math.sin(k * 3.7 + seed), L = h * (0.4 + 0.1 * Math.sin(seed * 7 + k)), segs = 8, w = 0.62 * L / 3;
    const up = k % 3 === 0 ? 0.55 : 0.3; // a few fronds stand up, most droop
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let s = 0; s <= segs; s++) {
      const u = s / segs, d = L * u, droop = -L * (0.62 - up * 0.4) * u * u + up * L * u * (1 - u);
      const cx = top.x + Math.cos(a) * d, cz = top.z + Math.sin(a) * d, cy = top.y + droop;
      const ww = w * 1.15, fold = 0.18 * ww;
      pos.push(cx - Math.sin(a) * ww, cy - fold, cz + Math.cos(a) * ww, cx + Math.sin(a) * ww, cy - fold, cz - Math.cos(a) * ww, cx, cy + 0.05 * ww, cz);
      uv.push(0, u, 1, u, 0.5, u);
      if (s) { const o = (s - 1) * 3, p = s * 3; idx.push(o, o + 2, p + 2, o, p + 2, p, o + 2, o + 1, p + 1, o + 2, p + 1, p + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    b.add(g, k % 2 ? leaf : leafD);
  }
  for (let k = 0; k < 4; k++) b.add(new THREE.SphereGeometry(0.2, 10, 8), nut ?? trunk, M4(top.x + Math.cos(k * 1.7 + seed) * 0.24, top.y - 0.28, top.z + Math.sin(k * 1.7 + seed) * 0.24));
};
/** Atlas-Agena B (Mariner 1): painted lathe/cylinder parts; base at the origin, nose at y = 33 */
const rocketGroup = () => {
  const grp = new THREE.Group();
  const metal = (map: THREE.Texture, spec = "#5a5e68", sh = 28) => twoTone(new THREE.MeshPhongMaterial({ map, specular: spec, shininess: sh }));
  const atlas = metal(atlasTex()), skirt = metal(skirtTex()), agena = metal(agenaTex(), "#4a4c52", 22), shroud = metal(shroudTex(), "#4a4c52", 22);
  const dark = twoTone(new THREE.MeshPhongMaterial({ color: "#33363f", specular: "#3a3c44", shininess: 20 }));
  const steel = twoTone(new THREE.MeshPhongMaterial({ color: "#9aa0aa", specular: "#5a5e68", shininess: 30 }));
  const nozzle = twoTone(new THREE.MeshPhongMaterial({ color: "#3b3532", specular: "#6a5a50", shininess: 18, side: THREE.DoubleSide }));
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); grp.add(o); return o; };
  const lathe = (pts: [number, number][], m: THREE.Material, seg = 64) => add(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), m);
  // booster skirt (flare) + bottom ring, sustainer body, interstage, Agena, shroud
  lathe([[2.25, 0.3], [2.18, 1.0], [2.0, 1.9], [1.75, 2.8], [1.62, 3.42]], skirt);
  add(new THREE.CylinderGeometry(2.27, 2.27, 0.3, 64), dark, 0, 0.3, 0);
  add(new THREE.CylinderGeometry(1.6, 1.6, 17.6, 64, 1, true), atlas, 0, 12.2, 0);
  lathe([[1.6, 20.99], [1.6, 21.3], [1.2, 21.95], [0.82, 22.6]], dark);
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; add(new THREE.BoxGeometry(0.05, 0.05, 0.05), steel, Math.cos(a) * 1.62, 21.05, Math.sin(a) * 1.62); } // bolt heads on the ring
  add(new THREE.CylinderGeometry(0.82, 0.82, 5.6, 48, 1, true), agena, 0, 25.4, 0);
  lathe([[0.85, 28.19], [0.85, 28.6], [0.78, 29.6], [0.62, 30.7], [0.42, 31.7], [0.2, 32.5], [0.06, 32.95], [0, 33.05]], shroud, 48);
  add(new THREE.CylinderGeometry(0.86, 0.86, 0.12, 48), dark, 0, 28.25, 0);
  // booster engine pods (two fairings) with nozzles, sustainer nozzle, two verniers
  for (const s of [-1, 1]) {
    const x = s * 1.82;
    add(new THREE.CylinderGeometry(0.78, 0.82, 2.6, 32), skirt, x, 1.6, 0.0);
    const cap = new THREE.SphereGeometry(0.78, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2); cap.scale(1, 1.25, 1);
    add(cap, skirt, x, 2.9, 0);
    add(new THREE.CylinderGeometry(0.84, 0.84, 0.16, 32), dark, x, 2.2, 0);
    add(new THREE.CylinderGeometry(0.38, 0.68, 0.95, 24, 1, true), nozzle, x, -0.15, 0);
  }
  add(new THREE.CylinderGeometry(0.32, 0.6, 0.9, 24, 1, true), nozzle, 0, -0.1, 0.55);
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.08, 0.16, 0.3, 12, 1, true), nozzle, s * 1.1, 3.0, -1.35);
  // cable raceway up one side + LOX vent valve and small antennas
  add(new THREE.BoxGeometry(0.22, 17.2, 0.16), steel, 0, 12.2, -1.66);
  for (let y = 4.5; y < 21; y += 1.4) add(new THREE.BoxGeometry(0.34, 0.08, 0.2), dark, 0, y, -1.66);
  add(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 12), steel, 1.1, 20.6, -1.1);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.05, 0.7, 0.05), dark, s * 0.86, 27.2, 0.0);
  grp.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  return grp;
};

type Mats = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export class World {
  root = new THREE.Group();
  private sets: Record<SetName, THREE.Group> = { pad: new THREE.Group(), sky: new THREE.Group(), ctrl: new THREE.Group(), desk: new THREE.Group(), road: new THREE.Group(), space: new THREE.Group() };
  private pool = new Pool();
  private actors: Actor[] = []; private fxs: Fx[] = [];
  private car: Actor; private probe: Actor;
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial; private stars: THREE.Mesh;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private WU: Record<string, THREE.IUniform>;
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite; private planet: THREE.Sprite; private floods: THREE.Sprite[] = [];
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private ring: THREE.Mesh[] = [];
  private field: { m: THREE.Mesh; x: number; y: number; z: number; w: number }[] = [];
  private rocket: THREE.Group;
  private papers: { a: THREE.Mesh; b: THREE.Mesh };
  private pencil: THREE.Group; private typewriter: THREE.Group; private button: THREE.Mesh;
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(_kit: Kit) {
    const R = this.root, M: Mats = {};
    for (const g of Object.values(this.sets)) R.add(g);
    // ---- sky, sun sprites, lights ----
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { sea: { value: new THREE.Color() }, c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 sea, c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el)); c = mix(c, c2, smoothstep(e.x, e.y, el)); c = mix(c, c3, smoothstep(e.y, e.z, el)); c = mix(c, c4, smoothstep(e.z, e.w, el));
          c = mix(c, sea, smoothstep(-0.02, -0.3, el)); // below the horizon: the sea far below (sky shots look down past the rocket)
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK); R.add(this.sky);
    const stT = starsTex(); stT.minFilter = THREE.NearestFilter; stT.magFilter = THREE.NearestFilter; stT.generateMipmaps = false;
    this.stars = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), new THREE.MeshBasicMaterial({ map: stT, side: THREE.BackSide, depthWrite: false, fog: false, transparent: true, blending: THREE.AdditiveBlending }));
    this.stars.renderOrder = -0.8; this.stars.frustumCulled = false; this.stars.layers.set(NOINK); R.add(this.stars);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
    this.planet = new THREE.Sprite(new THREE.SpriteMaterial({ map: planetDotTex(), color: new THREE.Color(1.0, 1.0, 1.0), fog: false, depthWrite: false, depthTest: false, transparent: true }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5; this.planet.renderOrder = 3;
    for (const m of [this.sunDisc, this.sunHalo, this.planet]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    R.add(this.hemi, this.sun, this.sun.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    // far ring of clouds for the ground sets
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + 0.3, d = 600 + (i % 3) * 70, w = 110 + (i % 5) * 35;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      m.position.set(Math.cos(a) * d, 70 + (i % 5) * 34, Math.sin(a) * d); m.scale.set(w, w / 2, 1); m.layers.set(NOINK);
      this.ring.push(m); R.add(m);
    }
    // the sky set: a scrolling field of clouds around the climbing rocket
    for (let i = 0; i < 34; i++) {
      const h = (k: number) => { const v = Math.sin(i * 91.7 + k * 13.1) * 43758.5; return v - Math.floor(v); };
      const a = h(1) * Math.PI * 2, d = 45 + 160 * h(2), w = 30 + 50 * h(3);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.08, 1.08, 1.08), transparent: true, depthWrite: false, fog: false }));
      m.layers.set(NOINK); m.renderOrder = -0.3;
      this.field.push({ m, x: Math.cos(a) * d, y: (h(4) - 0.5) * 360, z: Math.sin(a) * d - 40, w }); this.sets.sky.add(m);
    }

    // ---- materials ----
    M.grass = lam("grassFL", () => ({ map: grassHD(), color: "#d9e6b8" }));
    M.bunker = lam("bunker", () => ({ color: "#9a9a98" }));
    M.sand = lam("sand", () => ({ map: rep(sandTex(), 1, 1) }));
    M.concrete = lam("concrete", () => ({ map: concreteTex() }));
    M.trench = lam("trench", () => ({ color: "#5c5a60" }));
    M.gantry = twoTone(new THREE.MeshLambertMaterial({ color: "#d0523c" }), 0.6);
    M.steel = twoTone(new THREE.MeshLambertMaterial({ color: "#8d949c" }), 0.6);
    M.trunk = lam("trunk2", () => ({ map: rep(barkTex(), 1, 1) }));
    M.leaf = lam("leaf2", () => ({ map: frondTex("frondA", "#9fd64a", "#3f8a2c"), alphaTest: 0.5, side: THREE.DoubleSide }));
    M.leafD = lam("leafD2", () => ({ map: frondTex("frondB", "#7cc23c", "#2f7026"), alphaTest: 0.5, side: THREE.DoubleSide }));
    M.nut = lam("coconut", () => ({ color: "#6b4a2a" }));
    M.white = lam("bldWhite", () => ({ color: "#f1ede2" }));
    M.blue = lam("bldBlue", () => ({ color: "#4f7fb8" }));
    M.wood = lam("deskWood", () => ({ map: rep(planksHD(), 0.6, 0.6), color: "#e0b088" }));
    M.woodD = lam("deskWoodD", () => ({ color: "#7a4f33" }));
    M.planks = lam("floorPlanks", () => ({ map: rep(planksHD(), 2, 2) }));
    M.wall = lam("deskWall2", () => ({ map: rep(wallpaper2Tex(), 1, 1) }));
    M.wainscot = lam("wainscot2", () => ({ map: rep(planksHD(), 1, 1), color: "#7a4a30" }));
    M.ctrlWall = lam("ctrlWall2", () => ({ map: paintTex("ctrlPaint", "#efe0b8") }));
    M.ctrlTile = lam("ctrlTileM", () => ({ map: ctrlTileTex() }));
    M.grassVC = lam("grassVC", () => ({ map: grassHD(), color: "#d9e6b8", vertexColors: true }));
    M.bush = lam("bush", () => ({ color: "#3d8a36" })); M.bushL = lam("bushL", () => ({ color: "#5aa83e" }));
    M.tank = lam("tankWhite", () => ({ color: "#f2efe6" })); M.redM = lam("redPaint", () => ({ color: "#c8392c" }));
    M.truck = lam("truckYellow", () => ({ color: "#e8b830" })); M.glass = lam("glassDark", () => ({ color: "#2a3550" }));
    M.dirt = lam("dirtRoad", () => ({ map: rep(sandTex(), 1, 1), color: "#d9c39a" }));
    M.books = bookColors.map((c, i) => lam("book" + i, () => ({ color: c })));
    M.console = lam("console", () => ({ color: "#7f8b7e" }));
    M.tiles = lam("tiles2", () => ({ map: rep(floorTex(), 4, 4) }));
    M.asphalt = lam("asphalt", () => ({ map: asphaltTex() }));
    M.rock = lam("pebble", () => ({ color: "#9a958e" }));
    M.green = lam("typeGreen", () => ({ color: "#2f2c34" }));
    M.black = lam("black", () => ({ color: "#2e2b33" }));
    M.mullion = lam("mullion", () => ({ color: "#2e2439" }));
    M.brass = lam("brass", () => ({ color: "#d8b458" }));
    M.lampGreen = lam("lampGreen", () => ({ color: "#3f8a5a" }));
    const unlit = (map: THREE.Texture, c = 0xe4e0d8) => new THREE.MeshBasicMaterial({ map, color: c });

    // ================= PAD =================
    {
      const b = new Batch(), P = this.sets.pad;
      const floodAt: [number, number, number, number][] = [];
      {
        // ground: grass with macro patches (vertex colours: darker / yellower / fresher areas) so the map is not one flat green
        const gg = new THREE.PlaneGeometry(1400, 800, 140, 80); gg.rotateX(-Math.PI / 2); gg.translate(0, 0, 300);
        const pa = gg.attributes.position, uva = gg.attributes.uv, col: number[] = [];
        const nz = (x: number, z: number) => Math.sin(x * 0.031 + 1.3) * Math.sin(z * 0.027 + 0.4) + 0.6 * Math.sin(x * 0.083 - z * 0.061 + 2.1) + 0.35 * Math.sin(x * 0.19 + z * 0.17);
        for (let i = 0; i < pa.count; i++) {
          const x = pa.getX(i), z = pa.getZ(i), n = nz(x, z), m = Math.sin(x * 0.05 + z * 0.013) * Math.sin(z * 0.045 - x * 0.02);
          const k = 0.86 + 0.12 * n, y = Math.max(0, m - 0.35) * 0.5;
          col.push(k * (1 + 0.25 * y), k * (1 + 0.05 * y), k * (1 - 0.25 * y));
          uva.setXY(i, x / 8, z / 8);
        }
        gg.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
        const gm = new THREE.Mesh(gg, M.grassVC); gm.receiveShadow = true; P.add(gm);
      }
      // dirt service roads, a gravel apron and tire-worn tracks
      for (const [x0, x1, z0, z1] of [[24, 70, -22, -16], [46, 52, -60, -16], [-70, -24, 8, 14], [-76, -70, -70, 14], [4, 9, 60, 260], [-160, -76, -66, -60]] as const) b.add(quadUp(x0, x1, z0, z1, (x1 - x0) / 6, (z1 - z0) / 6, 0.02), M.dirt);
      // fuel spheres (LOX / RP-1) on legs, with a red band
      for (const [x, z, r] of [[30, -50, 4], [40, -56, 3.4]] as const) {
        b.add(new THREE.SphereGeometry(r, 32, 20), M.tank, M4(x, r + 3, z));
        b.add(new THREE.CylinderGeometry(r * 1.005, r * 1.005, 0.5, 32, 1, true), M.redM, M4(x, r + 3, z));
        for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; b.add(beamBetween(V(x + Math.cos(a) * r * 0.85, 0, z + Math.sin(a) * r * 0.85), V(x + Math.cos(a) * r * 0.8, r + 3, z + Math.sin(a) * r * 0.8), 0.3), M.steel); }
      }
      // water tower
      {
        const x = -52, z = -38;
        b.add(new THREE.CylinderGeometry(3.2, 3.2, 4, 28), M.tank, M4(x, 18, z));
        b.add(new THREE.ConeGeometry(3.5, 1.6, 28), M.redM, M4(x, 20.8, z));
        b.add(new THREE.CylinderGeometry(3.25, 3.25, 0.4, 28, 1, true), M.redM, M4(x, 16.6, z));
        for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + 0.78; b.add(beamBetween(V(x + Math.cos(a) * 3.6, 0, z + Math.sin(a) * 3.6), V(x + Math.cos(a) * 2.6, 16, z + Math.sin(a) * 2.6), 0.32), M.steel); }
        for (const y of [5, 10]) for (let k = 0; k < 4; k++) { const a0 = (k / 4) * Math.PI * 2 + 0.78, a1 = ((k + 1) / 4) * Math.PI * 2 + 0.78, rr = 3.6 - (y / 16); b.add(beamBetween(V(x + Math.cos(a0) * rr, y, z + Math.sin(a0) * rr), V(x + Math.cos(a1) * rr, y, z + Math.sin(a1) * rr), 0.18), M.steel); }
      }
      // round-roofed hangar with big doors
      {
        const hg = new THREE.CylinderGeometry(9, 9, 26, 32, 1, false, 0, Math.PI); hg.rotateZ(Math.PI / 2); hg.rotateY(Math.PI / 2);
        b.add(hg, M.steel, M4(-80, 0, -62));
        b.add(boxGeo(V(-86, 0, -49.1), V(-74, 7, -48.9)), M.redM);
      }
      // distant second launch complex
      {
        const x = -170, z = -70;
        b.add(boxGeo(V(x - 2, 0, z - 2), V(x + 2, 34, z + 2)), M.gantry);
        b.add(new THREE.CylinderGeometry(1.4, 1.4, 26, 20), M.white, M4(x + 4.5, 13, z));
        b.add(new THREE.ConeGeometry(1.4, 3.5, 20), M.white, M4(x + 4.5, 27.7, z));
        b.add(new THREE.CylinderGeometry(14, 14, 0.5, 8), M.concrete, M4(x + 3, -0.2, z));
      }
      // trucks by the blockhouse, light poles round the pad
      for (const [x, z, ry] of [[34, -22, 0.2], [58, -30, 1.4], [-30, 30, -0.4]] as const) {
        const t = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z);
        b.add(boxGeo(V(-1.2, 0.6, -3), V(1.2, 2.6, 1.2)), M.truck, t);
        b.add(boxGeo(V(-1.2, 0.6, 1.2), V(1.2, 2.2, 3)), M.white, t);
        b.add(boxGeo(V(-1.0, 1.5, 2.95), V(1.0, 2.1, 3.02)), M.glass, t);
        for (const [wx, wz] of [[-1.25, -2], [1.25, -2], [-1.25, 2], [1.25, 2]]) { const w = new THREE.CylinderGeometry(0.5, 0.5, 0.35, 16); w.rotateZ(Math.PI / 2); b.add(w, M.black, new THREE.Matrix4().multiplyMatrices(t, M4(wx, 0.5, wz))); }
      }
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + 0.5; if (Math.sin(a) > 0.55) continue; // none in front of the lenses
        const x = Math.cos(a) * 30, z = Math.sin(a) * 30;
        b.add(new THREE.CylinderGeometry(0.15, 0.22, 16, 8), M.steel, M4(x, 8, z));
        b.add(boxGeo(V(x - 1.2, 16, z - 0.4), V(x + 1.2, 16.8, z + 0.4)), M.black);
        floodAt.push([x, 15.92, z, 10]);
      }
      // gantry work lights (pre-dawn): a lamp at each service arm tip and on the top deck
      for (const y of [11, 19.5, 27]) floodAt.push([-2.0, y + 0.6, 0.95, 4.5], [-2.0, y + 0.6, -0.95, 4.5]);
      floodAt.push([-7.2, 38.9, 0, 6]);
      const lampM = new THREE.MeshBasicMaterial({ color: new THREE.Color(5.0, 3.0, 1.2), fog: false });
      const poolTex = ctex("lampPool", 256, 256, (g) => { const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, "rgba(255,255,255,0.9)"); gr.addColorStop(0.5, "rgba(255,255,255,0.35)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); });
      for (const [x, y, z, sz] of floodAt) if (y < 17 && sz >= 10) {
        const pool = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshBasicMaterial({ map: poolTex, color: new THREE.Color(0.55, 0.4, 0.14), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        pool.rotation.x = -Math.PI / 2; pool.position.set(x, 0.03, z); pool.layers.set(NOINK); P.add(pool);
      }
      for (const [x, y, z, sz] of floodAt) {
        const lm = new THREE.Mesh(new THREE.BoxGeometry(sz * 0.11, sz * 0.05, sz * 0.11), lampM); lm.position.set(x, y, z); lm.layers.set(NOINK); P.add(lm);
        const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1.0, 0.62, 0.26), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        h.position.set(x, y, z); h.scale.setScalar(sz); h.layers.set(NOINK); P.add(h); this.floods.push(h);
      }
      // perimeter fence (posts + two wires as thin rails), gap for the access road
      for (let x = -96; x <= 96; x += 4) for (const z of [-96]) { b.add(boxGeo(V(x - 0.06, 0, z - 0.06), V(x + 0.06, 2.2, z + 0.06)), M.steel); }
      for (const y of [1.0, 2.0]) b.add(boxGeo(V(-96, y, -96.03), V(96, y + 0.05, -95.97)), M.steel);
      for (let z = -96; z <= 90; z += 4) for (const x of [-96, 96]) b.add(boxGeo(V(x - 0.06, 0, z - 0.06), V(x + 0.06, 2.2, z + 0.06)), M.steel);
      for (const x of [-96, 96]) for (const y of [1.0, 2.0]) b.add(boxGeo(V(x - 0.03, y, -96), V(x + 0.03, y + 0.05, 90)), M.steel);
      // bushes in clumps, kept out of the camera corridor (|x| < 14, z 0..70) and off the roads / pad
      {
        let seed = 7; const rr = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
        for (let i = 0; i < 170; i++) {
          const x = (rr() - 0.5) * 240, z = -110 + rr() * 220;
          if (Math.hypot(x, z) < 30 || (Math.abs(x) < 14 && z > 0 && z < 80) || (Math.abs(x - 6) < 5 && z > 60)) continue;
          const n = 2 + Math.floor(rr() * 3);
          for (let k = 0; k < n; k++) { const r = 0.7 + rr() * 1.1; const g = new THREE.IcosahedronGeometry(r, 1); g.scale(1, 0.75, 1); b.add(g, rr() > 0.5 ? M.bush : M.bushL, M4(x + (rr() - 0.5) * 2.2, r * 0.55, z + (rr() - 0.5) * 2.2)); }
        }
      }
      b.add(quadUp(-700, 700, -140, -100, 175, 10, 0.01), M.sand);
      // pad deck (octagon) with the flame trench, access road
      const oct = new THREE.CylinderGeometry(24, 24, 0.5, 8); oct.translate(0, -0.2, 0);
      b.add(oct, M.concrete);
      b.add(boxGeo(V(-3, -0.6, -16), V(3, 0.06, -4)), M.trench);
      b.add(quadUp(-4, 4, 24, 400, 2, 94, 0.03), M.concrete);
      // gantry: lattice tower with service arms
      const gx = -7.2, gz = 0, hw = 2.2, H = 38;
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (const [sx, sz] of corners) b.add(boxGeo(V(gx + sx * hw - 0.2, 0, gz + sz * hw - 0.2), V(gx + sx * hw + 0.2, H, gz + sz * hw + 0.2)), M.gantry);
      for (let y = 3; y <= H; y += 3.2) for (let k = 0; k < 4; k++) {
        const [ax, az] = corners[k], [bx, bz] = corners[(k + 1) % 4];
        b.add(beamBetween(V(gx + ax * hw, y, gz + az * hw), V(gx + bx * hw, y, gz + bz * hw), 0.22), M.gantry);
        b.add(beamBetween(V(gx + ax * hw, y - 3.2, gz + az * hw), V(gx + bx * hw, y, gz + bz * hw), 0.14), M.gantry);
      }
      for (const y of [11, 19.5, 27]) {
        b.add(boxGeo(V(gx + hw, y - 0.25, -0.9), V(-1.75, y, 0.9)), M.steel);
        b.add(boxGeo(V(gx + hw, y + 1.0, -0.9), V(-1.75, y + 1.12, -0.8)), M.gantry);
        b.add(boxGeo(V(gx + hw, y + 1.0, 0.8), V(-1.75, y + 1.12, 0.9)), M.gantry);
      }
      b.add(boxGeo(V(gx - hw - 0.3, H, gz - hw - 0.3), V(gx + hw + 0.3, H + 0.6, gz + hw + 0.3)), M.steel);
      // blockhouse dome + service buildings
      b.add(boxGeo(V(37, 0, -42), V(55, 4.2, -27)), M.bunker);
      b.add(boxGeo(V(36, 4.2, -43), V(56, 5.0, -26)), M.bunker);
      for (let k = 0; k < 3; k++) b.add(boxGeo(V(40 + k * 5, 2.2, -27.02), V(42.5 + k * 5, 3.2, -26.9)), M.black);
      for (const [x, z, w, d, h] of [[-42, 30, 16, 9, 6], [-60, -6, 12, 8, 5], [38, 40, 14, 10, 5.5], [70, 6, 18, 9, 7]] as const) {
        b.add(boxGeo(V(x - w / 2, 0, z - d / 2), V(x + w / 2, h, z + d / 2)), M.white);
        b.add(boxGeo(V(x - w / 2 - 0.3, h, z - d / 2 - 0.3), V(x + w / 2 + 0.3, h + 0.5, z + d / 2 + 0.3)), M.blue);
        for (let k = -1; k <= 1; k++) b.add(boxGeo(V(x + k * w * 0.3 - 1, h * 0.4, z + d / 2), V(x + k * w * 0.3 + 1, h * 0.75, z + d / 2 + 0.08)), M.blue);
      }
      // palms (kept off the lens paths: none between the cameras at z 10-45 and the rocket)
      const palms: [number, number, number][] = [[-30, -12, 11], [-34, -4, 9], [-26, 14, 10], [30, -14, 12], [36, -2, 9.5], [27, 20, 10.5], [-55, 40, 12], [58, 48, 11], [-80, -30, 13],
        [85, -40, 12], [-20, -70, 11], [22, -78, 12.5], [-60, -88, 10], [64, -86, 11.5], [-110, 10, 12], [110, 22, 12], [-18, 60, 11], [20, 66, 10], [-45, 85, 12], [48, 90, 11]];
      palms.forEach(([x, z, h], i) => palm(b, x, z, h, 0.12 + 0.05 * (i % 3), i * 1.7 + 0.4, M.trunk, M.leaf, M.leafD, M.nut));
      b.build(P);
      // ocean (own mesh: the ripples drift)
      const wNear = waterNear(), wFar = waterFar();
      for (const t of [wNear, wFar]) { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 16; t.needsUpdate = true; }
      this.WU = {
        wNearC: { value: new THREE.Color() }, wMidC: { value: new THREE.Color() }, wFarC: { value: new THREE.Color() },
        wCrest: { value: new THREE.Color() }, wTrough: { value: new THREE.Color() }, wGlint: { value: new THREE.Color() },
        wShade: { value: new THREE.Vector3(0.5, 0.56, 0.72) }, wNearTex: { value: wNear }, wFarTex: { value: wFar }, wTime: { value: 0 },
      };
      const waterM = new THREE.MeshLambertMaterial({ color: 0xffffff });
      waterM.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, this.WU);
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP;")
          .replace("#include <project_vertex>", "#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", WATER_DECL).replace("#include <map_fragment>", WATER_COL)
          .replace("#include <lights_fragment_begin>", "float sunVis = 1.0;\n" + LFB)
          .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n  reflectedLight.directDiffuse = diffuseColor.rgb * mix(wShade, vec3(1.0), sunVis);\n  reflectedLight.indirectDiffuse = vec3(0.0);");
      };
      waterM.customProgramCacheKey = () => "ocean1";
      const wm = new THREE.Mesh(quadUp(-3000, 3000, -3000, -125, 1, 1, -0.25), waterM); wm.receiveShadow = true;
      P.add(wm);
      this.rocket = rocketGroup(); R.add(this.rocket);
    }

    // ================= SKY: the coast far below (so steep shots down past the rocket are not empty fog) =================
    {
      const coast = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshBasicMaterial({ map: ctex("coastFar", 1024, 1024, (g, r) => {
        g.fillStyle = "#1f2350"; g.fillRect(0, 0, 1024, 1024);
        g.fillStyle = "#2d3a3a"; g.beginPath(); g.moveTo(0, 0); g.lineTo(560, 0);
        for (let y = 0; y <= 1024; y += 32) g.lineTo(520 + 60 * Math.sin(y * 0.02) + 30 * (r() - 0.5), y);
        g.lineTo(0, 1024); g.closePath(); g.fill();
        g.strokeStyle = "rgba(255,220,190,0.35)"; g.lineWidth = 6; g.beginPath(); for (let y = 0; y <= 1024; y += 32) g.lineTo(522 + 60 * Math.sin(y * 0.02), y); g.stroke();
        for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(60,80,70,${0.3 + 0.3 * r()})`; g.beginPath(); g.ellipse(r() * 480, r() * 1024, 10 + r() * 40, 6 + r() * 20, r() * 3, 0, 7); g.fill(); }
      }), color: new THREE.Color(0.9, 0.85, 0.95), fog: true }));
      coast.rotation.x = -Math.PI / 2; coast.position.set(SKYP[0] + 600, SKYP[1] - 700, SKYP[2] - 1500); coast.layers.set(NOINK); this.sets.sky.add(coast);
    }

    // ================= CONTROL ROOM =================
    {
      const b = new Batch(), C = CTRLP, G = this.sets.ctrl;
      b.add(quadUp(C[0] - 6, C[0] + 6, C[2] - 4.5, C[2] + 6, 5, 4.4, 0), M.tiles);
      // back wall with a wide window (x C-2.2..C+2.2, y 1.4..2.9)
      const zw = C[2] - 4.4;
      b.add(boxGeo(V(C[0] - 6, 0, zw - 0.3), V(C[0] + 6, 1.4, zw), 0.6), M.ctrlTile);
      b.add(boxGeo(V(C[0] - 6, 2.9, zw - 0.3), V(C[0] + 6, 4.2, zw), 1.5), M.ctrlWall);
      b.add(boxGeo(V(C[0] - 6, 1.36, zw), V(C[0] + 6, 1.46, zw + 0.06)), M.mullion);
      b.add(boxGeo(V(C[0] - 6, 1.4, zw - 0.3), V(C[0] - 2.2, 2.9, zw), 1.5), M.ctrlWall);
      b.add(boxGeo(V(C[0] + 2.2, 1.4, zw - 0.3), V(C[0] + 6, 2.9, zw), 1.5), M.ctrlWall);
      for (const x of [-2.2, -0.75, 0.75, 2.2]) b.add(boxGeo(V(C[0] + x - 0.06, 1.4, zw - 0.32), V(C[0] + x + 0.06, 2.9, zw + 0.04)), M.mullion);
      for (const [x, h] of [[-1.6, 2.3], [1.3, 2.6]]) palm(b, C[0] + x, zw - 14, h * 3, 0.15, x * 3, M.trunk, M.leaf, M.leafD, M.nut);
      b.add(boxGeo(V(C[0] - 6, 1.4, C[2] - 4.5), V(C[0] - 5.8, 4.2, C[2] + 6), 1.5), M.ctrlWall);
      b.add(boxGeo(V(C[0] + 5.8, 1.4, C[2] - 4.5), V(C[0] + 6, 4.2, C[2] + 6), 1.5), M.ctrlWall);
      b.add(boxGeo(V(C[0] - 6, 0, C[2] - 4.5), V(C[0] - 5.8, 1.4, C[2] + 6), 0.6), M.ctrlTile);
      b.add(boxGeo(V(C[0] + 5.8, 0, C[2] - 4.5), V(C[0] + 6, 1.4, C[2] + 6), 0.6), M.ctrlTile);
      // console: flat front shelf + slanted instrument face
      b.add(boxGeo(V(C[0] - 2.6, 0, C[2] - 0.32), V(C[0] + 2.6, 0.95, C[2])), M.console);
      b.add(boxGeo(V(C[0] - 2.6, 0, C[2] - 0.78), V(C[0] + 2.6, 0.95, C[2] - 0.3)), M.console);
      // far consoles along the back
      b.add(boxGeo(V(C[0] - 4.8, 0, C[2] - 3.4), V(C[0] - 2.4, 1.0, C[2] - 2.7)), M.console);
      b.add(boxGeo(V(C[0] + 2.4, 0, C[2] - 3.4), V(C[0] + 4.8, 1.0, C[2] - 2.7)), M.console);
      b.build(G);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.52), unlit(ctex("consoleFace", 1600, 400, (g) => consoleFace(new Pen(g))), 0xd8d8d0));
      face.position.set(C[0], 1.0, C[2] - 0.55); face.rotation.x = -1.15; face.scale.y = 0.8; G.add(face);
      const plot = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6), unlit(plotTex(), 0xdddddd)); plot.position.set(C[0] - 3.9, 2.3, zw + 0.02); G.add(plot);
      const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.35), unlit(ctex("posterRocket", 600, 900, (g) => posterRocket(new Pen(g))), 0xdddddd)); poster.position.set(C[0] + 3.6, 2.2, zw + 0.02); G.add(poster);
      // the destruct button: hazard plate + red cap
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.012, 32), lam("hazardM", () => ({ map: hazardTex() })));
      plate.position.set(BUTTON[0], BUTTON[1] + 0.006, BUTTON[2]); G.add(plate);
      this.button = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.066, 0.05, 32), twoTone(new THREE.MeshPhongMaterial({ color: "#e0352b", specular: "#ffffff", shininess: 60 }), 0.4));
      this.button.castShadow = true; G.add(this.button);
      for (const s of [-1, 1]) { const g = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.14, 0.24), M.steel); g.position.set(BUTTON[0] + s * 0.13, BUTTON[1] + 0.07, BUTTON[2]); G.add(g); }
      // sunlight through the window on the floor (warm additive decal, never inked)
      const patch = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: sunPatchTex(), color: new THREE.Color(0.85, 0.55, 0.25), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      patch.layers.set(NOINK); patch.rotation.x = -Math.PI / 2; patch.position.set(C[0] + 0.6, 0.012, zw + 1.9); patch.scale.set(4.6, 2.6, 1);
      patch.geometry = patch.geometry.clone().applyMatrix4(new THREE.Matrix4().makeShear(0, 0, 0.45, 0, 0, 0)); G.add(patch);
      // wall clock + glowing console lamps (bloom)
      const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.32, 40), unlit(ctex("clock", 256, 256, (g) => {
        g.fillStyle = "#f6f1e4"; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); g.strokeStyle = "#26262c"; g.lineWidth = 14; g.stroke();
        g.lineCap = "round"; for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.lineWidth = 6; g.beginPath(); g.moveTo(128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96); g.lineTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112); g.stroke(); }
        g.lineWidth = 10; g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 56); g.stroke(); g.lineWidth = 7; g.beginPath(); g.moveTo(128, 128); g.lineTo(186, 150); g.stroke();
        g.strokeStyle = "#d33a2c"; g.lineWidth = 3; g.beginPath(); g.moveTo(128, 128); g.lineTo(90, 40); g.stroke();
      }), 0xffffff));
      clockFace.position.set(C[0] + 3.9, 3.45, zw + 0.03); G.add(clockFace);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.035, 8, 40), M.black); rim.position.copy(clockFace.position); G.add(rim);
      // glowing scopes on the back consoles + a red glow round the destruct button (the room is lit by its screens)
      const scopeM = new THREE.MeshBasicMaterial({ map: ctex("scope", 256, 192, (g) => {
        g.fillStyle = "#0a2a24"; g.fillRect(0, 0, 256, 192); g.strokeStyle = "rgba(124,245,200,0.35)"; g.lineWidth = 2;
        for (let x = 0; x < 256; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 192); g.stroke(); }
        for (let y = 0; y < 192; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
        g.strokeStyle = "#b8ffe6"; g.lineWidth = 6; g.beginPath(); for (let x = 0; x <= 256; x += 4) { const y = 96 + 50 * Math.sin(x * 0.06) * Math.exp(-x / 300); if (x) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke();
      }), color: new THREE.Color(1.6, 2.2, 2.0), fog: false });
      for (const x of [-4.4, -3.6, -2.8, 2.8, 3.6, 4.4]) { const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.42), scopeM); sc.position.set(C[0] + x, 1.35, C[2] - 3.0); sc.layers.set(NOINK); G.add(sc);
        const bez = new THREE.Mesh(boxGeo(V(-0.36, -0.26, -0.12), V(0.36, 0.26, -0.01)), M.console); bez.position.copy(sc.position); G.add(bez); }
      for (const x of [-4.4, -3.6, -2.8, 2.8, 3.6, 4.4]) b.add(boxGeo(V(C[0] + x - 0.36, 1.0, C[2] - 3.4), V(C[0] + x + 0.36, 1.1, C[2] - 2.9)), M.console);
      b.build(G);
      const bGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1.0, 0.23, 0.23), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      bGlow.position.set(BUTTON[0], BUTTON[1] + 0.05, BUTTON[2]); bGlow.scale.setScalar(0.55); bGlow.layers.set(NOINK); G.add(bGlow);
      for (const [x, y, sz] of [[-1.6, 1.75, 1.2], [-1.1, 1.62, 0.7], [0.4, 1.7, 0.9], [1.5, 1.66, 0.8], [1.9, 2.0, 0.6], [-0.3, 2.15, 0.5]]) {
        const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1.0, 0.62, 0.22), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        fl.position.set(C[0] + x * 4, y * 2.2 - 1.6, zw - 9); fl.scale.setScalar(sz * 1.6); fl.layers.set(NOINK); G.add(fl);
      }
      const cGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(0.16, 0.5, 0.42), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      cGlow.position.set(C[0], 0.95, C[2] - 0.5); cGlow.scale.setScalar(3.2); cGlow.layers.set(NOINK); G.add(cGlow);
      const lampCols = [new THREE.Color(2.6, 0.5, 0.3), new THREE.Color(0.5, 2.4, 0.6), new THREE.Color(2.4, 1.8, 0.4)];
      for (let k = 0; k < 22; k++) {
        const lmp = new THREE.Mesh(new THREE.CircleGeometry(0.025, 12), new THREE.MeshBasicMaterial({ color: lampCols[k % 3], fog: false }));
        const back = k < 11, x = back ? C[0] - 4.6 + (k % 11) * 0.2 : C[0] + 2.6 + (k % 11) * 0.2;
        lmp.position.set(x, 0.85, C[2] - 2.69); lmp.layers.set(NOINK); G.add(lmp);
      }
    }

    // ================= DESK ROOM =================
    {
      const b = new Batch(), D = DESKP, G = this.sets.desk;
      b.add(quadUp(D[0] - 5, D[0] + 5, D[2] - 3, D[2] + 6, 2, 2, 0), M.planks);
      const zw = D[2] - 2.6;
      b.add(boxGeo(V(D[0] - 5, 0, zw - 0.2), V(D[0] + 5, 1.0, zw), 1.2), M.wainscot);
      b.add(boxGeo(V(D[0] - 5, 1.0, zw - 0.2), V(D[0] + 5, 4.0, zw), 1.1), M.wall);
      b.add(boxGeo(V(D[0] - 5, 0.98, zw), V(D[0] + 5, 1.06, zw + 0.05)), M.woodD);
      b.add(boxGeo(V(D[0] - 5.2, 0, D[2] - 3), V(D[0] - 5, 4, D[2] + 6), 1.1), M.wall);
      // bookshelf with coloured spines (left of the poster)
      { const x0 = D[0] - 3.4, x1 = D[0] - 2.2, z0 = zw - 0.02, z1 = zw + 0.34;
        b.add(boxGeo(V(x0, 0, z0), V(x0 + 0.05, 2.3, z1)), M.woodD); b.add(boxGeo(V(x1 - 0.05, 0, z0), V(x1, 2.3, z1)), M.woodD); b.add(boxGeo(V(x0, 2.25, z0), V(x1, 2.3, z1)), M.woodD);
        let k = 0;
        for (const y of [0.05, 0.6, 1.15, 1.7]) {
          b.add(boxGeo(V(x0, y - 0.04, z0), V(x1, y, z1)), M.woodD);
          for (let x = x0 + 0.07; x < x1 - 0.1; ) { const w = 0.05 + ((k * 37) % 5) * 0.012, h = 0.32 + ((k * 13) % 6) * 0.03; b.add(boxGeo(V(x, y, z0 + 0.06), V(x + w, y + h, z1 - 0.04)), M.books[k % M.books.length]); x += w + 0.008; k++; }
        } }
      // desk: top, drawer blocks
      b.add(boxGeo(V(D[0] - 1.15, DESK_H - 0.06, D[2] - 0.5), V(D[0] + 1.15, DESK_H, D[2] + 0.55)), M.wood);
      b.add(boxGeo(V(D[0] - 1.1, 0, D[2] - 0.45), V(D[0] - 0.55, DESK_H - 0.06, D[2] + 0.5)), M.woodD);
      b.add(boxGeo(V(D[0] + 0.55, 0, D[2] - 0.45), V(D[0] + 1.1, DESK_H - 0.06, D[2] + 0.5)), M.woodD);
      b.add(boxGeo(V(D[0] - 0.55, DESK_H - 0.3, D[2] + 0.4), V(D[0] + 0.55, DESK_H - 0.06, D[2] + 0.5)), M.woodD);
      for (const x of [-0.82, 0.82]) for (const y of [0.25, 0.6]) b.add(boxGeo(V(D[0] + x - 0.08, y, D[2] + 0.5), V(D[0] + x + 0.08, y + 0.04, D[2] + 0.53)), M.brass);
      // lamp, mug, a pile of binders
      const lx = D[0] + 0.85, lz = D[2] - 0.25;
      b.add(new THREE.CylinderGeometry(0.1, 0.12, 0.03, 20), M.brass, M4(lx, DESK_H + 0.015, lz));
      b.add(beamBetween(V(lx, DESK_H, lz), V(lx, DESK_H + 0.42, lz), 0.025), M.brass);
      const shadeG = new THREE.CylinderGeometry(0.05, 0.16, 0.12, 20, 1, true); b.add(shadeG, M.lampGreen, M4(lx - 0.02, DESK_H + 0.44, lz + 0.02));
      b.add(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 16), lam("mug", () => ({ color: "#d9573f" })), M4(D[0] + 0.58, DESK_H + 0.05, D[2] + 0.28));
      for (let k = 0; k < 4; k++) b.add(boxGeo(V(D[0] - 1.05, DESK_H, D[2] - 0.42 + k * 0.004), V(D[0] - 0.75, DESK_H + 0.06, D[2] - 0.2)), [M.blue, M.wainscot, M.white, M.blue][k], M4(0, k * 0.065, 0));
      b.build(G);
      const dpatch = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: sunPatchTex(), color: new THREE.Color(0.62, 0.42, 0.18), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      dpatch.layers.set(NOINK); dpatch.position.set(D[0] - 0.9, 2.0, zw + 0.025); dpatch.scale.set(1.9, 1.7, 1);
      dpatch.geometry = dpatch.geometry.clone().applyMatrix4(new THREE.Matrix4().makeShear(0.35, 0, 0, 0, 0, 0)); G.add(dpatch);
      const fpatch = dpatch.clone(); fpatch.rotation.x = -Math.PI / 2; fpatch.position.set(D[0] - 0.4, 0.012, D[2] + 1.6); fpatch.scale.set(2.4, 1.8, 1); G.add(fpatch);
      const chalk = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), unlit(chalkTex(), 0xdddddd)); chalk.position.set(D[0] + 0.9, 2.2, zw + 0.02); G.add(chalk);
      const frame = new THREE.Mesh(boxGeo(V(-1.38, -0.73, -0.05), V(1.38, 0.73, 0)), M.woodD); frame.position.set(D[0] + 0.9, 2.2, zw + 0.01); G.add(frame);
      const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.2), unlit(ctex("posterRocket", 600, 900, (g) => posterRocket(new Pen(g))), 0xdddddd)); poster.position.set(D[0] - 1.6, 2.2, zw + 0.02); G.add(poster);
      // the papers: the maths without (a) and with (b, the original being copied) its bar
      const pA = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.62), unlit(ctex("paperNoBar", 2048, 1416, (g) => paperMath(new Pen(g), false)), 0xe6e2da));
      pA.rotation.x = -Math.PI / 2; pA.position.set(...PAPER); G.add(pA);
      const pB = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.62), unlit(ctex("paperBar", 2048, 1416, (g) => paperMath(new Pen(g), true)), 0xdcd8d0));
      pB.rotation.set(-Math.PI / 2, 0, 0.22); pB.position.set(PAPER[0] - 0.78, PAPER[1] - 0.002, PAPER[2] + 0.08); G.add(pB);
      this.papers = { a: pA, b: pB };
      // pencil
      this.pencil = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.16, 6), lam("pencilY", () => ({ color: "#f2c230" }))); body.position.y = 0.095;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0065, 0.02, 6), lam("pencilW", () => ({ color: "#f0d2a8" }))); tip.rotation.x = Math.PI; tip.position.y = 0.006;
      const lead = new THREE.Mesh(new THREE.ConeGeometry(0.0022, 0.007, 6), M.black); lead.rotation.x = Math.PI; lead.position.y = -0.0005;
      const eraser = new THREE.Mesh(new THREE.CylinderGeometry(0.0066, 0.0066, 0.014, 8), lam("eraser", () => ({ color: "#e88a9a" }))); eraser.position.y = 0.18;
      this.pencil.add(body, tip, lead, eraser); this.pencil.traverse((o) => { o.castShadow = true; }); G.add(this.pencil);
      // typewriter (writer's shot)
      this.typewriter = new THREE.Group();
      const tw = new THREE.Mesh(boxGeo(V(-0.24, 0, -0.18), V(0.24, 0.1, 0.18)), M.green);
      const back = new THREE.Mesh(boxGeo(V(-0.22, 0.1, -0.18), V(0.22, 0.16, -0.04)), M.green);
      const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.56, 16), M.black); roller.rotation.z = Math.PI / 2; roller.position.set(0, 0.19, -0.1);
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.26), new THREE.MeshBasicMaterial({ color: 0xece8de, side: THREE.DoubleSide })); sheet.position.set(0, 0.32, -0.13); sheet.rotation.x = -0.18;
      this.typewriter.add(tw, back, roller, sheet);
      for (let r = 0; r < 3; r++) for (let k = 0; k < 9; k++) { const key = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 10), M.black); key.position.set(-0.17 + k * 0.042 + r * 0.01, 0.1 + 0.012, 0.02 + r * 0.045); this.typewriter.add(key); }
      this.typewriter.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
      this.typewriter.position.set(D[0] - 0.5, DESK_H, D[2] + 0.12); this.typewriter.rotation.y = 0.45; G.add(this.typewriter);
    }

    // ================= ROAD =================
    {
      const b = new Batch(), Rd = ROADP, G = this.sets.road;
      b.add(quadUp(Rd[0] - 300, Rd[0] + 300, Rd[2] - 300, Rd[2] + 200, 75, 125, 0), M.grass);
      b.add(quadUp(Rd[0] - 3.6, Rd[0] + 3.6, Rd[2] - 300, Rd[2] + 200, 1, 500 / 14.4, 0.02), M.asphalt);
      b.add(quadUp(Rd[0] - 5.2, Rd[0] - 3.6, Rd[2] - 300, Rd[2] + 200, 1, 100, 0.012), M.sand);
      b.add(quadUp(Rd[0] + 3.6, Rd[0] + 5.2, Rd[2] - 300, Rd[2] + 200, 1, 100, 0.012), M.sand);
      for (let k = 0; k < 26; k++) {
        const s = k % 2 ? 1 : -1, z = Rd[2] - 160 + k * 9 + (k % 3) * 2;
        palm(b, Rd[0] + s * (8 + (k % 4) * 3), z, 9 + (k % 5), 0.14, k * 2.1, M.trunk, M.leaf, M.leafD, M.nut);
      }
      PEBBLES.forEach((p, i) => {
        const c = carAt(p), s = i % 2 ? 1 : -1;
        const g = new THREE.SphereGeometry(0.16, 10, 8); g.scale(1.2, 0.6, 1);
        b.add(g, M.rock, M4(c.x - s * 0.72, 0.07, c.z + 0.25));
      });
      b.build(G);
    }

    // ================= SPACE =================
    {
      const G = this.sets.space;
      const vt = venusTex(); const venus = new THREE.Mesh(new THREE.SphereGeometry(60, 64, 32), new THREE.MeshLambertMaterial({ map: vt, emissiveMap: vt, emissive: new THREE.Color(0.46, 0.4, 0.33) }));
      venus.position.set(SPACEP[0] - 30, SPACEP[1] - 14, SPACEP[2] - 160); venus.rotation.z = 0.3; G.add(venus);
    }

    // characters with their own card shapes
    this.car = new Actor(R, CAR_GEO);
    this.probe = new Actor(R, PROBE_GEO);
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(s.sunAz ?? L.az), el = THREE.MathUtils.degToRad(s.sunEl ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light], K = LOOK[s.light];
    for (const [name, g] of Object.entries(this.sets)) g.visible = name === s.set;
    // ---- camera ----
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    const near = s.set === "desk" ? 0.05 : s.set === "ctrl" ? 0.08 : 0.2;
    cam.fov = c.fov; cam.near = near; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    // ---- light rig ----
    const sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 3, 2.5, 95);
    if (s.light === "golden" || s.light === "dawn") Rr = Math.max(Rr, 30);
    if (s.set === "desk" || s.set === "ctrl") Rr = Math.max(Rr, 5);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const RIM: Record<string, [number, number, number, number]> = { golden: [0.95, 0.52, 0.16, 1], dawn: [1.0, 0.6, 0.2, 0.9], console: [0.3, 0.95, 0.75, 0.9], day: [1, 0.95, 0.85, 0.35], space: [1, 0.95, 0.85, 0.5] };
    const rim = RIM[s.light] ?? [0, 0, 0, 0]; CHAR.uRimCol.value.set(rim[0], rim[1], rim[2]); CHAR.uRimK.value = rim[3];
    // ---- sky, fog, sun, stars, clouds ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    untone(s.light === "golden" ? "#2c3468" : s.light === "day" ? "#2f5f9e" : K.sky.c[0], su.sea.value);
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position); this.stars.position.copy(cam.position);
    this.stars.visible = s.set === "space";
    untone(L.fog, this.fog.color); this.fog.near = s.set === "pad" ? 80 : L.fogNear; this.fog.far = s.set === "sky" ? 2500 : s.set === "pad" ? 1100 : L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden" || s.light === "space";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(s.light === "space" ? 1.2 : 1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(s.light === "space" ? 10 : 24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(s.light === "space" ? 0.8 : 1.3);
    }
    // the Venus dot in the sky for "nowhere near Venus": upper left of the frame
    this.planet.visible = id === 8;
    if (id === 8) {
      const fw = V(0, 0, -1).applyQuaternion(cam.quaternion), rt = V(1, 0, 0).applyQuaternion(cam.quaternion), up = V(0, 1, 0).applyQuaternion(cam.quaternion);
      this.planet.position.copy(cam.position).addScaledVector(fw.addScaledVector(rt, -0.26).addScaledVector(up, 0.42).normalize(), 800);
      this.planet.scale.setScalar(95);
    }
    const ground = s.set === "pad" || s.set === "road";
    for (const m of this.ring) { m.visible = ground; m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light === "day" ? "day" : "golden"][this.ring.indexOf(m) % 4]; }
    if (s.set === "sky") {
      const [fx, fy] = cloudFlow(id, f), H = 360;
      for (const cl of this.field) {
        const y = ((((cl.y - fy) % H) + H * 1.5) % H) - H / 2, x = ((((cl.x + fx) % 400) + 600) % 400) - 200;
        cl.m.position.set(SKYP[0] + x, SKYP[1] + y, SKYP[2] + cl.z);
        cl.m.scale.set(cl.w, cl.w / 2, 1); cl.m.lookAt(cam.position);
      }
    }
    (lam("grassVC", () => ({})) as THREE.MeshLambertMaterial).color.set(s.light === "dawn" ? "#a9c2b4" : "#d9e6b8");
    // ---- ocean ----
    const W = this.WU, wc = K.water;
    untone(wc.near, W.wNearC.value); untone(wc.mid, W.wMidC.value); untone(wc.far, W.wFarC.value);
    untone(wc.crest, W.wCrest.value); untone(wc.trough, W.wTrough.value); untone(wc.glint, W.wGlint.value);
    W.wShade.value.set(...wc.shade); W.wTime.value = t;
    // ---- rocket ----
    const rp = rocketAt(id, f);
    this.rocket.visible = (s.set === "pad" || s.set === "sky") && rp.visible;
    this.rocket.position.set(...rp.pos); this.rocket.rotation.set(0, rp.dir, rp.tilt); this.rocket.rotateY(rp.roll);
    // ---- control room button, desk props ----
    this.button.position.set(BUTTON[0], BUTTON[1] + 0.037 - (id === 9 && f >= EV.press ? 0.014 : 0), BUTTON[2]);
    this.typewriter.visible = id === 20;
    this.papers.a.visible = id !== 20; this.papers.b.visible = id === 12 || id === 17;
    this.pencil.visible = id === 12;
    if (id === 12) {
      // writes along the line through the R, hovers over the R, and moves on without ever going up to the bar
      const u = Math.min(1, Math.max(0, (f - 885) / 100)), cx = 420 + 1100 * u, write = f < EV.skip - 4 || f > EV.skip + 10;
      const wig = write ? 0.006 * Math.sin(f * 1.9) : 0, lift = write ? 0 : 0.03 * Math.sin(Math.PI * Math.min(1, (f - EV.skip + 4) / 14));
      const p = onPaper(cx, 760 + 30 * Math.sin(f * 0.7), 0);
      this.pencil.position.set(p[0] + wig, p[1] + lift, p[2]); this.pencil.rotation.set(-0.45, 0.2, -0.35);
    }
    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0), up = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 1);
    const st = stage(id, f, { pos: cam.position, right, up, sun: sunDir });
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!p.geo && !this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = p.geo === "car" ? this.car : p.geo === "probe" ? this.probe : this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    if (!used.includes(this.car)) this.car.mesh.visible = false;
    if (!used.includes(this.probe)) this.probe.mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const ef = this.fx(fi++);
      ef.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      ef.use(!!p.soft);
      ef.mesh.visible = true;
      ef.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) ef.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { ef.mesh.quaternion.copy(cam.quaternion); ef.mesh.rotateZ(p.rot ?? 0); }
      ef.mesh.scale.set(p.w, p.h, 1);
      fused.push(ef);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const ef of fused) ef.bind();
    return focus;
  }
}
// keep fxBar referenced for tree-shaking parity with cast.ts (paper bar drawn there)
void fxBar;

const WATER_DECL = `#include <common>
varying vec3 vWP;
uniform vec3 wNearC, wMidC, wFarC, wCrest, wTrough, wGlint, wShade;
uniform sampler2D wNearTex, wFarTex;
uniform float wTime;`;
const WATER_COL = `
  vec3 wV = vWP - cameraPosition;
  float wd = length(wV);
  float wDep = asin(clamp(-wV.y / wd, 0.0, 1.0));
  float wf = 1.0 - smoothstep(0.0, 0.42, wDep);
  vec3 wc = mix(mix(wNearC, wMidC, smoothstep(0.0, 0.55, wf)), wFarC, smoothstep(0.55, 1.0, wf));
  vec2 wp = vWP.xz + vec2(0.35 * wTime, 0.0);
  vec4 mk = mix(texture2D(wNearTex, wp / 8.0), texture2D(wFarTex, wp / 40.0 + 0.37), smoothstep(25.0, 90.0, wd));
  wc = mix(wc, wTrough, mk.g * 0.6);
  wc = mix(wc, wCrest, mk.r * 0.7);
  wc = mix(wc, wGlint, mk.b * (0.3 + 0.5 * wf));
  diffuseColor.rgb = wc;`;
