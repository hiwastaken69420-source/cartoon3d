---
name: cartoon-3d-short
description: Make a ~60-75 s vertical cartoon story short in the "2D characters in a colourful 3D world" style (flat bean-head cartoon cards with ink outlines, painted 3D world with black ink lines, rich graded lighting, depth of field, gliding cameras, the LOCKED "Liam" storyteller narrator, synthesized SFX + original score, word-by-word captions), rendered with three.js inside Remotion and delivered as a one-click GPU render kit for the user's Windows PC. Proven on "The Bridge That Fell for a Song" (2026-10-31) and "The Most Expensive Typo in History" (Mariner 1, 2026-11-30). Use when the user asks for another animated short / "like the typo video" / "like the bridge video" / a history or science story short with cartoon characters in 3D, or says "use the cartoon short skill".
---

# Cartoon 3D story short (three.js + Remotion), v2

**Start every new short from `templates/typo/`.** It is the final source of "The Most Expensive Typo in History":
the premium look, the time warp, captions and the crash fixes are all in it. `templates/bridge/` and
`SKILL_v1_bridge.md` are the first version, kept for history.

## Non-negotiable user rules (read first)
1. **VOICE IS LOCKED.** Every project uses the same narrator: "Liam", style E (Chatterbox 0.1.7, pinned revision, the
   saved timbre wav, exaggeration 0.5 / cfg 0.5 / temp 0.8). Read `templates/voice/VOICE_LOCK.md`, run
   `setup_voice_env.sh`, and generate with `narrate.py gen` / `build`.
   - Never switch voice, engine, settings or reference unless the user explicitly asks in that conversation.
   - Before delivery, compare by ear against `voice_fingerprint_typo_short.mp3`.
2. **The picture follows the voice.** Never squeeze the read to fit the picture: the user hears it as stutter or speed.
   Generate the natural read, then build the time map (see Pipeline step 5).
3. **Captions ON**, in the reference style (see Captions).
4. English only. The jokes are researched real facts, with sources at the top of `SCRIPT.md`. The script needs approval
   before production. After that, "just do it".
5. Final export 2K vertical, 1440x2560 (`--scale 1.3333333333333333`; plain `1.3333` fails on a non-integer height).
6. Standard mix: music bed at voice -10 LU before ducking, SFX at voice -16..-5 LU, master -14 LUFS / -1.2 dBTP.
   - The rocket or engine roar sits at voice -16..-9 LU and must be ear-friendly (see Sound).
7. An Opus max verifier checks the look: a fresh agent scores side-by-side sheets against the reference.
8. Save after every step. Keep the reference frames private: never upload, publish or send them, and never copy the
   reference channel's scripts, characters or voice.
9. **Rendering runs on the user's GPU.** Cloud sessions cannot reach their PC; the folders show as `not_available`.
   - Build `typo-short-gpu-kit-vN.zip` (project + `RENDER-WITH-GPU.bat` + `audio/mix.wav`) and send it.
   - The user extracts it to a new folder and double-clicks the .bat.
   - CPU (SwiftShader) 2K renders take about 4.4 s/frame, roughly 2.5 h for 70 s. Use CPU only for stills.
10. Send samples before long jobs: voice samples, test stills. Send each kit version as soon as it is ready.

## Pipeline
1. **Topic and facts.** Pick a surprising true story with a visual cause and effect, and an everyday analogy.
   - Write the facts with sources in `SCRIPT.md` (example: `templates/typo_example/SCRIPT.md`).
2. **Script.**
   - Length: 55-70 s of speech at about 2.5 words/s, which is ~150-175 words.
   - Beats: hook (absurd fact) → setting (year, place, pride; narrator phrasing like "In July, at Cape Canaveral, ...",
     never clipped "July. Cape Canaveral.") → escalation in 3-4 beats → snap → deadpan "Luckily... / Unluckily..." →
     one-idea explanation through an everyday analogy → consequence → callback twist.
   - Spell numbers the way they are spoken.
   - Write `narration.txt`, plus `narration_chunks.txt` with one paragraph per line, split above ~60 words.
3. **Voice** (locked).
   - `.cb/bin/python narrate.py gen E` makes 3 takes per chunk, about 45 min on CPU.
   - `.venv/bin/python -I narrate.py build E` produces `voice/voice.wav` + `words.json` and the time map.
   - The first time, there is no old timeline: write `words_target.json` = `words.json` and the identity `warp.ts`.
4. **Shot plan** (`story.ts`). Everything is authored in STORY frames (30 fps).
   - Tables: SHOTS (`light` / `set` / `sunAz` / `sunEl`), XFADE, FLASH_AT, CAMS, KICKS, DOF, EV.
   - Every reaction lands 0-3 f before its word. DOF paper/insert shots use cInf ≤ 2.5.
   - Faces: leave `focus` undefined so the DOF focuses on the camera look (fixed focus points blurred whole scenes).
5. **Time map** (`smooth_warp.py`, `warp.ts`, `audio/warp.py`). The picture is a pure function of story time.
   - `Typo.tsx` renders video frame F as `storyF(F)` (fractional).
   - `narrate.py build` anchors every sentence start and EV word.
   - `smooth_warp.py` (σ 0.35 s) smooths the map: anchor error ≤ 3 f, stretch 0.8-1.35.
   - `music.py`, `sfx.py` and `mix.py` map every cue through `warp.W`. Long SFX beds stretch with the local slope.
   - `VIDEO_FRAMES` comes from the map.
6. **World / look** (`lights.ts`, `grade.ts`, `world.ts`, `paint.ts`, `ink.ts`). See "Premium look".
7. **Characters** (`toon.ts`, `cast.ts`, `cardshade.ts`). See "Characters".
8. **Sound** (`templates/audio_v2/`: `music.py` (original cue-driven score), `sfx.py`, `mix.py`, `warp.py`, plus `dsp`,
   `instruments`, `sfx_gen`).
   - Run `python mix.py` to write `mix.wav` at the warped length, the stems and `cues.md`.
9. **Captions:** `python captions.py` reads `voice/words.json` and writes `captions.ts`.
10. **Look checks.**
    - Stills: `node scripts/stills.mjs out/<n>/x_ <video frames> 0.5`, about 10-20 s each on CPU.
    - Measure ours against the reference with a stats script: median luma, p5, saturation.
    - Opus max verifier: send sheets with ≤ 7 frames each and ask for 8 scores plus ≤ 8 concrete fixes. Apply them.
11. **Deliver.** Zip the GPU kit (`templates/app_extras/RENDER-WITH-GPU.bat` + project + `audio/mix.wav`) and send it.
    - Also send a soundtrack preview mp3 so the user can judge the audio without rendering.
    - If rendering on CPU instead, use `scripts/render_parts.sh`: 4 parts, each kept as it finishes, then joined.
    - Mux with `-map 0:v:0 -map 1:a:0`.

## Premium look (what took the verifier from 4 to 5-6/10 and the user from "looks cheap" to accepted)
- **Exposure and grade.** The reference has median luma ~0.39, p5 ~0.14 and median saturation ~0.49. Our v1 was 0.65 /
  0.22 / 0.37, i.e. washed out.
  - Grade curve: day `ky [0, .07, .215, .52, .84, .97, 1]`, sat `[1.12, 1.2, 1.05]`.
  - Blue-violet shadow tint, warm highlights, vignette 0.3.
  - Bloom threshold 0.9 so lamps and screens glow.
- **Time of day per scene ("targeted colours").** Mix presets instead of using flat day for everything:
  - `dawn`: pre-dawn navy → violet → peach sky, warm sodium floodlights with halo sprites and lawn pools, shade `[.17, .17, .31]`.
  - `golden`: sunrise climb; shade `[.3, .28, .42]` so white objects stay white.
  - `console`: dark room lit by teal screens; window lights glow outside.
  - `day`: interiors with an additive window sun patch.
  - `space`.
  - Below the horizon in sky shots, fade to a sea colour `#2c3468` so the bottom of the frame is never flat.
  - Real history helps: Mariner 1 launched before dawn.
- **Ink.** World lines 6.6 px near → 4.4 px far (at 1080), creases from 28°.
  - Lens blur is gentle (cInf ≤ 8), so the outlines survive.
  - Character ink `ol = 9.5`.
- **Detail density.** Hero props get painted canvas textures.
  - The rocket: panels and rivets, roll pattern, a red band, "UNITED STATES", flags, soot, pods with rounded caps,
    a raceway. No spiky strut rings: they read as thorns.
  - The world: patchy vertex-coloured grass, dirt roads, fuel spheres, a water tower, a hangar, a distant pad, fences,
    trucks, light poles, bushes. Palms have ring-textured trunks and alpha-tested feather fronds (the ink pass respects
    `alphaTest`).
  - Interiors: tiled lower walls, painted upper walls, a floor checker, a clock, scopes, a bookshelf, wallpaper,
    sun patches.
- **Rim light.** `CHAR.uRimCol` / `uRimK` per light: golden orange, dawn orange, console teal, day weak.

## Characters
- **Bean heads, NOT circles.** `headBlob`: H/W 0.92, nTop 2.35, nBot 2.0, egg -0.2, asym 0.09-0.13, tilt 7-12°.
  The user liked these; a verifier asked for round heads and was overruled.
- **Colourful shirts.** SHIRTS = white `#f4f2ea`, blue `#7fb0ea`, mustard `#f2c45a`, mint `#86cfa8`, coral `#ee8f6e`,
  lilac `#b39cea`.
- **Lineups.** Stagger them in depth, with z offsets of 0-1.35 m.
- **Held props.** Hold them near the hand: the clipboard sits at `hy - 14u`. At 78u it rose behind the neck in close-ups.

## Captions (user-requested; reference style)
- Font: Montserrat ExtraBold 800, bundled as `public/fonts/montserrat-latin-800-normal.woff2` and loaded with
  `FontFace` + `delayRender`. Renders identically on Windows.
- Size: 63 px at 1080x1920. Colour: white. Outline: 24-direction text-shadow at 3.8 px black, plus a soft drop shadow.
- Placement: centred at 70 % of the height (top = 1344 - 42).
- Timing: one word per card, hard swap 1 f before the word. A word of ≤ 3 letters rides with the next one
  (max 3 words / 12 characters). Keep the punctuation as spoken; show "Mariner 2" as a digit.
- To turn captions off: `getInputProps().captions === false`.

## Sound
- **Score.** `music.py` is cue-driven (`T_*` times). Keep it original: 1960s space-age lounge, plus stingers per beat.
- **Engine roar.** The `rumble()` in `sfx.py` is ear-friendly:
  - brown-noise body + a 150-850 Hz growl (audible on phone speakers);
  - crackle kept under 2 kHz, lowpass 3.5 kHz, tanh-soft peaks;
  - eased in and out.
  - Measured against the old roar: energy above 2.5 kHz 1.5 % → 0.17 %, peaks 4 dB softer. The user said the old one
    "hurts my ears".

## Gotchas found on the typo short
- **Ink dispose crash.** R3F applies `dispose={null}` onto the object, so in a crossfade unmount `fx.ink.dispose` is null
  and the render crashed at about 75 %. Fix: `InkPass.prototype.dispose.call(fx.ink)` inside try. Always test-render
  across every XFADE before a full render.
- **Fractional story frames.** With the warp, anything indexed by frame must `Math.round` / `Math.floor`: kick parity,
  flash arrays.
- **Batch after build.** Anything added to a `Batch` after `b.build(G)` silently disappears. Call `build` again.
- **Fixed DOF focus points.** These blur whole scenes. Prefer the camera look.
- **Whisper word ends are early by up to 0.3 s.** Cut audio only at energy minima between words.
  - A whisper `initial_prompt` hides stutters: verify takes without one.
- **Piper / squeezing.** Rejected; see the voice lock.
- **YouTube.** Downloads are blocked from the cloud ("sign in to confirm you're not a bot"). Use the private reference
  notes (`references/STYLE_BIBLE.md`, reports) instead.
- **First Windows kit.** The user ran the .bat from inside the zip. The .bat now checks for `package.json`, shows steps,
  and always pauses at the end.
- **Disk.** Remotion bundles pile up in the temp folder. Clean old `remotion-webpack-bundle-*` when nothing is rendering.
- **The bridge-era gotchas** (Kenney colours, camera inside houses, ink before the DOF pass, pixel parameters scaling
  with resolution, readability traps) still apply: see `SKILL_v1_bridge.md`.

## Files
- `templates/typo/`: the scene code (copy to `src/videos/<name>/`, rename the composition in `Root.tsx`). `warp.ts` and
  `captions.ts` are generated.
- `templates/app_extras/`: `Root.tsx`, `index.ts`, `package.json` (Remotion 4.0.547, three 0.170, R3F 8,
  postprocessing 6, @fontsource/montserrat), the caption font, `RENDER-WITH-GPU.bat`, and `scripts/` (stills,
  `render_parts`, `short_qa`, `sbs_sheet`).
- `templates/voice/`: `VOICE_LOCK.md`, `narrate.py`, `smooth_warp.py`, `captions.py`, `setup_voice_env.sh`, the timbre
  reference, the approved sample, the fingerprint, and older helpers (`align`, `pick`, `tighten`, `full`).
- `templates/audio_v2/`: score, SFX, mix, warp and the DSP library.
- `templates/typo_example/`: the finished script, narration and chunks of the typo short (a format example; never
  reuse its jokes).
- `references/`: the private style study (`STYLE_BIBLE.md`, `reports/*.md`, `frames/`). Never publish.
