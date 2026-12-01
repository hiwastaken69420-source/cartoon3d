// "I Got the Weakest Power: Spoon": one three.js world posed per frame from story time; the post chain is the
// cartoon-3D look: InkPass (world outlines) -> lens blur (DOF) -> bloom (emissive only) + neutral tone map + grade.
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, getInputProps, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { World } from "./world";
import { InkPass, noInkFallback } from "./ink";
import { LensBlur } from "./lensblur";
import { GradeEffect, GRADES, GradeParams } from "./grade";
import { CAPTIONS } from "./captions";
import { FLASHES, FREEZE, Light, TOTAL, layersAt, shotById, storyF, ramp, smooth } from "./story";

export const SPOON_FRAMES = TOTAL;

// natural game-render grades (gentle S, light warmth): the reference look, not the inked cartoon grade
const NAT: GradeParams = { ky: [0, 0.085, 0.235, 0.505, 0.775, 0.93, 1], sat: [1.02, 1.08, 1.0], tintS: [0.012, 0.004], tintM: [0, 0.004], tintH: [-0.008, 0.008], vig: [0.22, 0.4] };
const NAT_WARM: GradeParams = { ...NAT, sat: [1.04, 1.1, 1.02], tintS: [0.02, 0.006], tintM: [-0.006, 0.012], tintH: [-0.018, 0.016], vig: [0.26, 0.38] };
const GRADE_OF: Record<Light, GradeParams> = {
  golden: NAT_WARM, break: NAT_WARM, autumn: NAT_WARM,
  summer: NAT, spring: NAT, winter: { ...NAT, tintS: [0.03, -0.01] },
  rain: { ...NAT, ky: [0, 0.07, 0.21, 0.48, 0.76, 0.92, 1], tintS: [0.04, -0.01], tintM: [0.01, -0.005], vig: [0.32, 0.36] },
  storm: { ky: [0, 0.06, 0.2, 0.5, 0.82, 0.96, 1], sat: [1.1, 1.2, 1.1], tintS: [0.06, 0.03], tintM: [0.015, 0.01], tintH: [-0.01, 0.01], vig: [0.42, 0.34] },
};

const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.35, luminanceThreshold: 0.92, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass; const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};
const fwd = new THREE.Vector3(), fpt = new THREE.Vector3();
type PostToggles = { ink: boolean; lens: boolean; bloom: boolean; grade: boolean };
const toggles = (): PostToggles => ({ ink: false, lens: true, bloom: true, grade: true, ...((getInputProps() as { post?: Partial<PostToggles> }).post ?? {}) });

const Inner: React.FC<{ id: number }> = ({ id }) => {
  const f = storyF(useCurrentFrame());
  const { camera, scene, gl } = useThree();
  const world = useMemo(() => new World(gl), [gl]);
  const on = useMemo(toggles, []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
    bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.golden, 1),
  }), [camera, scene]);
  useEffect(() => () => { try { InkPass.prototype.dispose.call(fx.ink); } catch { /* gone */ } }, [fx]);
  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      {on.ink ? <primitive object={fx.ink} dispose={null} /> : null}
      {on.lens ? <primitive object={fx.lens.pre} dispose={null} /> : null}
      {on.lens ? <primitive object={fx.lens.main} dispose={null} /> : null}
      {on.bloom ? <primitive object={fx.bloom} dispose={null} /> : null}
      <primitive object={fx.tone} dispose={null} />
      {on.grade ? <primitive object={fx.grade} dispose={null} /> : null}
    </EffectComposer>
  ), [fx, on]);
  const cam = camera as THREE.PerspectiveCamera;
  const shot = shotById(id);
  const target = world.update(id, f, cam, scene);
  noInkFallback(world.root);
  (globalThis as unknown as { __ovl?: number }).__ovl = (getInputProps() as { ovlD?: number }).ovlD ?? 0.8;
  if ((getInputProps() as { overlap?: boolean }).overlap) for (const m of world.overlaps(f)) console.error("OVERLAP " + m);
  cam.getWorldDirection(fwd);
  fpt.copy(target);
  fx.lens.focus = Math.max(0.3, fpt.sub(cam.position).dot(fwd));
  fx.lens.cInf = shot.cInf;
  const g = fx.grade as unknown as { _l?: string };
  const key = shot.light === "break" ? `break${Math.round(ramp(f, 1525, 1600) * 20)}` : shot.light;
  if (g._l !== key) {
    if (shot.light === "break") fx.grade.set(GRADE_OF.storm, GRADE_OF.golden, smooth(ramp(f, 1525, 1600)));
    else fx.grade.set(GRADE_OF[shot.light]);
    g._l = key;
  }
  return (<><primitive object={world.root} dispose={null} />{post}</>);
};

const dprOverride = () => (getInputProps() as { post?: { dpr?: number } }).post?.dpr;
const ShotView: React.FC<{ id: number; alpha: number }> = ({ id, alpha }) => (
  <AbsoluteFill style={{ opacity: alpha }}>
    <ThreeCanvas width={1080} height={1920} {...(dprOverride() ? { dpr: dprOverride() } : {})} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
      camera={{ fov: 40, near: 0.1, far: 2000 }}>
      <Inner id={id} />
    </ThreeCanvas>
  </AbsoluteFill>
);

// ---------------- captions (one heavy word, black outline, ~70 % down; every SPOON in yellow) ----------------
const useCaptionFont = () => {
  const [h] = useState(() => delayRender("caption font"));
  useEffect(() => {
    const ff = new FontFace("CapMontserrat", `url(${staticFile("fonts/montserrat-latin-800-normal.woff2")}) format("woff2")`, { weight: "800" });
    ff.load().then((x) => { document.fonts.add(x); continueRender(h); }).catch(() => continueRender(h));
  }, [h]);
};
const OUTLINE = (r: number) => {
  const out: string[] = [];
  for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; out.push(`${(Math.cos(a) * r).toFixed(2)}px ${(Math.sin(a) * r).toFixed(2)}px 0 #000`); }
  return out.join(", ") + ", 0 6px 10px rgba(0,0,0,0.45)";
};
const Caption: React.FC<{ F: number }> = ({ F }) => {
  const c = CAPTIONS.find(([a, z]) => F >= a && F < z);
  if (!c) return null;
  const spoon = /spoon/i.test(c[2]);
  const pop = 1 + 0.12 * (1 - Math.min(1, (F - c[0]) / 4));
  return (
    <div style={{ position: "absolute", left: 40, right: 40, top: 1344 - 42, textAlign: "center", fontFamily: "CapMontserrat, Montserrat, 'Arial Black', sans-serif",
      fontWeight: 800, fontSize: spoon ? 60 : 50, lineHeight: "70px", letterSpacing: "0px", color: spoon ? "#ffe14a" : "#ffffff", textShadow: OUTLINE(spoon ? 3.4 : 2.8), whiteSpace: "nowrap", transform: `scale(${pop})` }}>{c[2]}</div>
  );
};
/** game-style counter during the training montage */
const COUNTS: [number, number, number, string][] = [[675, 725, 1, "SUMMER"], [725, 775, 5, "SUMMER"], [775, 830, 20, "AUTUMN"], [830, 880, 100, "WINTER"], [880, 960, 9999, "SPRING"]];
const Counter: React.FC<{ F: number }> = ({ F }) => {
  const c = COUNTS.find(([a, z]) => F >= a && F < z);
  if (!c) return null;
  const pop = 1 + 0.25 * (1 - Math.min(1, (F - c[0]) / 6));
  const n = c[2] === 9999 ? Math.floor(100 + Math.min(1, (F - 880) / 70) ** 2 * 2300).toLocaleString("en-US") : String(c[2]);
  const yr = Math.min(5, 1 + Math.floor((F - 675) / 57));
  return (
    <div style={{ position: "absolute", top: 210, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 14, fontFamily: "CapMontserrat, Montserrat, 'Arial Black', sans-serif", fontWeight: 800 }}>
      <div style={{ background: "rgba(18,18,26,0.72)", border: "5px solid #ffffff", borderRadius: 26, padding: "10px 34px", fontSize: 64, color: "#fff", transform: `scale(${pop})`, boxShadow: "0 8px 0 rgba(0,0,0,0.35)" }}>
        <span style={{ color: "#ffe14a" }}>SPOONS</span> x{n}
      </div>
      <div style={{ fontSize: 40, color: "#fff", textShadow: OUTLINE(3) }}>YEAR {yr} · {c[3]}</div>
    </div>
  );
};

export const SpoonShort: React.FC = () => {
  const F = useCurrentFrame();
  const f = storyF(F);
  useCaptionFont();
  let flash = 0;
  for (const [at, n] of FLASHES) if (F >= at && F < at + n) flash = Math.max(flash, 1 - (F - at) / n);
  const frz = F >= FREEZE[0] && F < FREEZE[1] ? (F - FREEZE[0]) / (FREEZE[1] - FREEZE[0]) : -1;
  const zoom = frz >= 0 ? 1 + 0.1 * Math.min(1, frz * 3) : 1;
  return (
    <AbsoluteFill style={{ background: "#1a1a24" }}>
      <AbsoluteFill style={{ transform: `scale(${zoom})`, filter: frz >= 0 ? "saturate(0.55) contrast(1.12)" : undefined }}>
        {layersAt(f).map((l, i) => <ShotView key={i ? "over" : "base"} id={l.id} alpha={l.alpha} />)}
      </AbsoluteFill>
      {frz >= 0 && <AbsoluteFill style={{ boxShadow: "inset 0 0 220px 60px rgba(0,0,0,0.55)" }} />}
      {flash > 0 && <AbsoluteFill style={{ background: "#ffffff", opacity: flash }} />}
      <Counter F={F} />
      {getInputProps().captions === false ? null : <Caption F={F} />}
    </AbsoluteFill>
  );
};
