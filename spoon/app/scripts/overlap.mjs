// usage: node scripts/overlap.mjs <frame,frame,...>  - renders tiny stills with the overlap logger on
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
const frames = process.argv[2].split(",").map(Number);
const chromiumOptions = { gl: "swangle" };
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("public") });
const inputProps = { overlap: true, ovlD: Number(process.env.OVLD || 0.8), post: { ink: false, lens: false, bloom: false } };
const composition = await selectComposition({ serveUrl, id: "SpoonShort", chromiumOptions, inputProps });
for (const f of frames) {
  await renderStill({ composition, serveUrl, frame: f, output: `/tmp/ovl_${f}.jpg`, scale: 0.1, inputProps, chromiumOptions, timeoutInMilliseconds: 600000,
    onBrowserLog: (l) => { if (l.text.includes("OVERLAP")) console.log(l.text); } });
  console.log("checked", f);
}
