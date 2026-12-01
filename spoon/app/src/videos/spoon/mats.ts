// Procedural "expensive game build" materials: every surface gets a painted colour map plus a normal map derived from
// a height field (Sobel), so plaster, brick, cobbles, slate, timber, bark, leaves and cloth catch the light like a
// modern game render. All textures are generated once on canvases (deterministic seeds).
import * as THREE from "three";

let seed = 1;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
export const reseed = (s: number) => { seed = s; };

/** value noise (tileable) */
function makeNoise(n: number, s: number) {
  reseed(s); const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = rnd();
  return (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const a = g[((yi % n + n) % n) * n + ((xi % n + n) % n)], b = g[((yi % n + n) % n) * n + (((xi + 1) % n + n) % n)];
    const c = g[(((yi + 1) % n + n) % n) * n + ((xi % n + n) % n)], d = g[(((yi + 1) % n + n) % n) * n + (((xi + 1) % n + n) % n)];
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
export function fbm(N: number, base: number, oct: number, s: number) {
  const fs = Array.from({ length: oct }, (_, i) => makeNoise(base << i, s + i * 17));
  const out = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0, a = 0.5, t = 0;
    for (let o = 0; o < oct; o++) { const k = (base << o) / N; v += fs[o](x * k, y * k) * a; t += a; a *= 0.5; }
    out[y * N + x] = v / t;
  }
  return out;
}

type Painter = (g: CanvasRenderingContext2D, h: CanvasRenderingContext2D, N: number) => void;
export type TexSet = { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture };
/** paint colour (g) and height (h, greyscale: white = high) on two canvases; returns map + derived normal map */
export function texSet(N: number, paint: Painter, strength = 2.0, repeat: [number, number] = [1, 1]): TexSet {
  const cv = document.createElement("canvas"), hv = document.createElement("canvas");
  cv.width = cv.height = hv.width = hv.height = N;
  const g = cv.getContext("2d")!, h = hv.getContext("2d")!;
  h.fillStyle = "#808080"; h.fillRect(0, 0, N, N);
  paint(g, h, N);
  const hd = h.getImageData(0, 0, N, N).data, nv = document.createElement("canvas"); nv.width = nv.height = N;
  const nc = nv.getContext("2d")!, out = nc.createImageData(N, N);
  const H = (x: number, y: number) => hd[(((y + N) % N) * N + ((x + N) % N)) * 4] / 255;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), i = (y * N + x) * 4;
    out.data[i] = (-dx / l * 0.5 + 0.5) * 255; out.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; out.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; out.data[i + 3] = 255;
  }
  nc.putImageData(out, 0, 0);
  const mk = (c: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  return { map: mk(cv, true), normalMap: mk(nv, false) };
}
const shade = (hex: string, k: number) => "#" + new THREE.Color(hex).offsetHSL(0, 0, k).getHexString();
const noiseFill = (g: CanvasRenderingContext2D, h: CanvasRenderingContext2D | null, N: number, base: string, amt: number, s: number, scale = 8, hAmt = 0.3) => {
  const f = fbm(N, scale, 4, s), img = g.getImageData(0, 0, N, N), c = new THREE.Color(base);
  const hi = h ? h.getImageData(0, 0, N, N) : null;
  for (let i = 0; i < N * N; i++) {
    const v = (f[i] - 0.5) * amt;
    img.data[i * 4] = Math.max(0, Math.min(255, (c.r + v) * 255)); img.data[i * 4 + 1] = Math.max(0, Math.min(255, (c.g + v) * 255)); img.data[i * 4 + 2] = Math.max(0, Math.min(255, (c.b + v * 0.8) * 255)); img.data[i * 4 + 3] = 255;
    if (hi) { const hv = hi.data[i * 4] / 255 + (f[i] - 0.5) * hAmt; hi.data[i * 4] = hi.data[i * 4 + 1] = hi.data[i * 4 + 2] = Math.max(0, Math.min(255, hv * 255)); }
  }
  g.putImageData(img, 0, 0); if (h && hi) h.putImageData(hi, 0, 0);
};

const cache = new Map<string, THREE.MeshStandardMaterial>();
const std = (key: string, make: () => THREE.MeshStandardMaterial) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key)!; };
const M = (t: TexSet, rough: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: rough, metalness: 0, ...extra });

// ---------------- terrain & stone ----------------
export const grassMat = (rep = 120) => std("grass" + rep, () => M(texSet(512, (g, h, N) => {
  g.fillStyle = "#5f9a3c"; g.fillRect(0, 0, N, N); noiseFill(g, h, N, "#5c9638", 0.22, 3, 6, 0.2);
  reseed(9);
  for (let i = 0; i < 9000; i++) { const x = rnd() * N, y = rnd() * N, l = 3 + rnd() * 7; g.strokeStyle = rnd() < 0.5 ? "rgba(140,200,80,0.5)" : "rgba(40,90,30,0.45)"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 3, y - l); g.stroke(); h.strokeStyle = "rgba(255,255,255,0.25)"; h.beginPath(); h.moveTo(x, y); h.lineTo(x, y - l); h.stroke(); }
  for (let i = 0; i < 90; i++) { const x = rnd() * N, y = rnd() * N; g.fillStyle = ["#f4f0e0", "#f2d64b", "#e88aa8"][i % 3]; g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); }
}, 1.2, [rep, rep]), 0.92));
export const cobbleMat = (rep = 10) => std("cobble" + rep, () => M(texSet(512, (g, h, N) => {
  g.fillStyle = "#5a554e"; g.fillRect(0, 0, N, N); h.fillStyle = "#202020"; h.fillRect(0, 0, N, N);
  reseed(21);
  // irregular setts: jittered grid of rounded polygons, varied size and tone, dark grout
  const n = 12, cw = N / n;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const cx = (c + 0.5 + (r % 2) * 0.5) * cw + (rnd() - 0.5) * cw * 0.25, cy = (r + 0.5) * cw + (rnd() - 0.5) * cw * 0.25;
    const pts: [number, number][] = []; const k = 6 + Math.floor(rnd() * 3), rad = cw * (0.4 + rnd() * 0.08);
    for (let i = 0; i < k; i++) { const a = (i / k) * Math.PI * 2 + rnd() * 0.4; const rr = rad * (0.82 + rnd() * 0.25); pts.push([Math.cos(a) * rr, Math.sin(a) * rr * (0.85 + rnd() * 0.2)]); }
    const col = new THREE.Color("#9c958a").offsetHSL((rnd() - 0.5) * 0.04, (rnd() - 0.5) * 0.06, (rnd() - 0.5) * 0.16);
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
      const x = cx + ox, y = cy + oy; if (x < -cw || x > N + cw || y < -cw || y > N + cw) continue;
      g.fillStyle = col.getStyle(); g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(x + px, y + py) : g.moveTo(x + px, y + py))); g.closePath(); g.fill();
      const gr = h.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, "#f0f0f0"); gr.addColorStop(0.75, "#b8b8b8"); gr.addColorStop(1, "#505050");
      h.fillStyle = gr; h.beginPath(); pts.forEach(([px, py], i) => (i ? h.lineTo(x + px, y + py) : h.moveTo(x + px, y + py))); h.closePath(); h.fill();
    }
  }
  const f = fbm(N, 16, 4, 5), img = g.getImageData(0, 0, N, N);
  for (let i = 0; i < N * N; i++) { const v = (f[i] - 0.5) * 44; img.data[i * 4] += v; img.data[i * 4 + 1] += v; img.data[i * 4 + 2] += v; }
  g.putImageData(img, 0, 0);
}, 2.6, [rep, rep]), 0.85));
export const stoneMat = (tint = "#9a948a", rep: [number, number] = [2, 2]) => std("stone" + tint + rep, () => M(texSet(512, (g, h, N) => {
  g.fillStyle = "#555"; g.fillRect(0, 0, N, N); h.fillStyle = "#303030"; h.fillRect(0, 0, N, N);
  reseed(33); const rows = 6;
  for (let r = 0; r < rows; r++) {
    let x = (r % 2) * 40 - 40; const hh = N / rows;
    while (x < N) {
      const w = 70 + rnd() * 60; const col = new THREE.Color(tint).offsetHSL(0, 0, (rnd() - 0.5) * 0.14);
      g.fillStyle = col.getStyle(); g.fillRect(x + 3, r * hh + 3, w - 6, hh - 6);
      h.fillStyle = "#d8d8d8"; h.fillRect(x + 4, r * hh + 4, w - 8, hh - 8); x += w;
    }
  }
  noiseFill(g, h, N, tint, 0.0, 7); // keep colour, add height grain below
  const f = fbm(N, 12, 4, 8), img = g.getImageData(0, 0, N, N);
  for (let i = 0; i < N * N; i++) { const v = (f[i] - 0.5) * 50; img.data[i * 4] += v; img.data[i * 4 + 1] += v; img.data[i * 4 + 2] += v; }
  g.putImageData(img, 0, 0);
}, 2.5, rep), 0.9));
export const brickMat = (rep: [number, number] = [2, 2]) => std("brick" + rep, () => M(texSet(512, (g, h, N) => {
  g.fillStyle = "#c9bfae"; g.fillRect(0, 0, N, N); h.fillStyle = "#404040"; h.fillRect(0, 0, N, N);
  reseed(44); const rows = 16, bw = N / 6;
  for (let r = 0; r < rows; r++) for (let c = -1; c < 7; c++) {
    const x = c * bw + (r % 2) * bw / 2, y = r * N / rows;
    g.fillStyle = new THREE.Color("#a5523a").offsetHSL((rnd() - 0.5) * 0.03, 0, (rnd() - 0.5) * 0.12).getStyle(); g.fillRect(x + 2, y + 2, bw - 4, N / rows - 4);
    h.fillStyle = "#d0d0d0"; h.fillRect(x + 2, y + 2, bw - 4, N / rows - 4);
  }
  const f = fbm(N, 16, 3, 4), img = g.getImageData(0, 0, N, N);
  for (let i = 0; i < N * N; i++) { const v = (f[i] - 0.5) * 36; img.data[i * 4] += v; img.data[i * 4 + 1] += v; img.data[i * 4 + 2] += v; }
  g.putImageData(img, 0, 0);
}, 2.5, rep), 0.85));
export const plasterMat = (col: string) => std("plaster" + col, () => M(texSet(256, (g, h, N) => {
  noiseFill(g, h, N, col, 0.07, 11, 4, 0.5);
}, 1.5, [2, 2]), 0.9));
export const woodMat = (col = "#6b4a2e", planks = true, rep: [number, number] = [1, 1]) => std("wood" + col + planks + rep, () => M(texSet(256, (g, h, N) => {
  g.fillStyle = col; g.fillRect(0, 0, N, N);
  reseed(55);
  for (let i = 0; i < 260; i++) { const y = rnd() * N; g.strokeStyle = `rgba(${rnd() < 0.5 ? "0,0,0" : "255,230,200"},${0.06 + rnd() * 0.1})`; g.lineWidth = 1 + rnd() * 2; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(N * 0.3, y + (rnd() - 0.5) * 8, N * 0.6, y + (rnd() - 0.5) * 8, N, y); g.stroke(); }
  if (planks) for (let k = 0; k <= 4; k++) { const y = (k * N) / 4; g.fillStyle = "rgba(0,0,0,0.45)"; g.fillRect(0, y - 2, N, 4); h.fillStyle = "#202020"; h.fillRect(0, y - 3, N, 6); }
  noiseFill(h, null, N, "#808080", 0.2, 3, 16);
}, 2.0, rep), 0.75));
export const slateMat = (col = "#4a5266", rep: [number, number] = [3, 3]) => std("slate" + col + rep, () => M(texSet(512, (g, h, N) => {
  g.fillStyle = shade(col, -0.1); g.fillRect(0, 0, N, N); h.fillStyle = "#202020"; h.fillRect(0, 0, N, N);
  reseed(66); const rows = 10, cw = N / 8;
  for (let r = 0; r < rows; r++) for (let c = -1; c < 9; c++) {
    const x = c * cw + (r % 2) * cw / 2, y = r * N / rows;
    g.fillStyle = new THREE.Color(col).offsetHSL(0, 0, (rnd() - 0.5) * 0.1).getStyle();
    g.beginPath(); g.roundRect(x + 2, y, cw - 4, N / rows * 1.25, [0, 0, 10, 10]); g.fill();
    const gr = h.createLinearGradient(0, y, 0, y + N / rows * 1.25); gr.addColorStop(0, "#606060"); gr.addColorStop(1, "#e0e0e0");
    h.fillStyle = gr; h.beginPath(); h.roundRect(x + 2, y, cw - 4, N / rows * 1.25, [0, 0, 10, 10]); h.fill();
  }
}, 3.0, rep), 0.7));
export const barkMat = () => std("bark", () => M(texSet(256, (g, h, N) => {
  g.fillStyle = "#5a3f2a"; g.fillRect(0, 0, N, N); reseed(77);
  for (let i = 0; i < 120; i++) { const x = rnd() * N; g.strokeStyle = `rgba(0,0,0,${0.2 + rnd() * 0.3})`; g.lineWidth = 2 + rnd() * 4; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 10, N / 3, x - 10, N * 2 / 3, x + (rnd() - 0.5) * 10, N); g.stroke(); h.strokeStyle = "rgba(0,0,0,0.6)"; h.lineWidth = 3; h.beginPath(); h.moveTo(x, 0); h.lineTo(x, N); h.stroke(); }
}, 3.0, [2, 2]), 0.95));
export const leafMat = (col: string) => std("leaf" + col, () => M(texSet(256, (g, h, N) => {
  g.fillStyle = col; g.fillRect(0, 0, N, N); h.fillStyle = "#404040"; h.fillRect(0, 0, N, N); reseed(88);
  for (let i = 0; i < 700; i++) {
    const x = rnd() * N, y = rnd() * N, r = 4 + rnd() * 7, a = rnd() * 6.3;
    g.fillStyle = new THREE.Color(col).offsetHSL((rnd() - 0.5) * 0.03, 0, (rnd() - 0.45) * 0.22).getStyle();
    g.beginPath(); g.ellipse(x, y, r, r * 0.55, a, 0, 7); g.fill();
    h.fillStyle = `rgb(${150 + rnd() * 100},0,0)`.replace(/rgb\((\d+\.?\d*),0,0\)/, (_m, v) => `rgb(${v},${v},${v})`); h.beginPath(); h.ellipse(x, y, r, r * 0.55, a, 0, 7); h.fill();
  }
}, 2.5, [2, 2]), 0.8));
// ---------------- cloth ----------------
export const fabricTex = (col: string, s = 3) => texSet(256, (g, h, N) => {
  g.fillStyle = col; g.fillRect(0, 0, N, N);
  for (let y = 0; y < N; y += 3) { g.fillStyle = "rgba(0,0,0,0.06)"; g.fillRect(0, y, N, 1); h.fillStyle = "rgba(255,255,255,0.15)"; h.fillRect(0, y, N, 1); }
  for (let x = 0; x < N; x += 3) { g.fillStyle = "rgba(255,255,255,0.04)"; g.fillRect(x, 0, 1, N); h.fillStyle = "rgba(0,0,0,0.15)"; h.fillRect(x, 0, 1, N); }
  const f = fbm(N, 8, 3, s), img = g.getImageData(0, 0, N, N);
  for (let i = 0; i < N * N; i++) { const v = (f[i] - 0.5) * 26; img.data[i * 4] += v; img.data[i * 4 + 1] += v; img.data[i * 4 + 2] += v; }
  g.putImageData(img, 0, 0);
}, 1.2);
export const awningMat = (a: string, b: string) => std("awn" + a + b, () => M(texSet(256, (g, h, N) => {
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? a : b; g.fillRect((i * N) / 8, 0, N / 8, N); }
  for (let y = 0; y < N; y += 3) { g.fillStyle = "rgba(0,0,0,0.05)"; g.fillRect(0, y, N, 1); }
  noiseFill(h, null, N, "#808080", 0.3, 5, 8);
}, 1.0), 0.85, { side: THREE.DoubleSide }));
export const glassMat = () => std("glass", () => new THREE.MeshStandardMaterial({ color: "#3a5878", roughness: 0.08, metalness: 0.6, envMapIntensity: 1.4 }));
export const metalMat = (col = "#6a6e78", rough = 0.4) => std("metal" + col + rough, () => new THREE.MeshStandardMaterial({ color: col, roughness: rough, metalness: 0.85 }));
export const flowerMat = (col: string) => std("flower" + col, () => M(texSet(128, (g, h, N) => {
  g.fillStyle = "#3f7a2c"; g.fillRect(0, 0, N, N); reseed(99);
  for (let i = 0; i < 70; i++) { const x = rnd() * N, y = rnd() * N; g.fillStyle = new THREE.Color(col).offsetHSL(0, 0, (rnd() - 0.5) * 0.2).getStyle(); g.beginPath(); g.arc(x, y, 3 + rnd() * 3, 0, 7); g.fill(); h.fillStyle = "#e0e0e0"; h.beginPath(); h.arc(x, y, 4, 0, 7); h.fill(); }
}, 2.0, [1, 1]), 0.8));

// ---------------- sky ----------------
/** photographic-style sky dome texture: soft cumulus from fbm, lit top / shaded base; tinted per scene in the shader */
export function cloudTexture() {
  const W = 1024, H = 512, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d")!, img = g.createImageData(W, H);
  const f = fbm(512, 4, 6, 12);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const el = 1 - y / H;                      // 1 = zenith (top row), 0 = horizon (equator row in a half-dome map)
    const n = f[(Math.floor(y / H * 512 * 0.999)) * 512 + Math.floor((x / W) * 512)];
    const cov = 0.52 + 0.08 * (1 - el);
    let d = Math.max(0, (n - cov) / (1 - cov)); d = Math.min(1, d * 2.6);
    const n2 = f[(Math.max(0, Math.floor(y / H * 512) - 6)) * 512 + Math.floor((x / W) * 512)];
    const lit = Math.max(0, Math.min(1, 0.55 + (n - n2) * 6));
    const i = (y * W + x) * 4;
    img.data[i] = lit * 255; img.data[i + 1] = d * 255 * Math.min(1, el * 6); img.data[i + 2] = 0; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; return t;
}
