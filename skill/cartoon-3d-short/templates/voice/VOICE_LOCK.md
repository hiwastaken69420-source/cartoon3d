# VOICE LOCK: the narrator for every short (user rule, 2026-11-30)

The user requires **the same narrator voice in every project**. Never swap the engine, the model revision, the timbre
reference or the settings unless the user explicitly asks for a different voice in that conversation.

Verified: on 2026-11-30 this exact setup regenerated a take of "The Most Expensive Typo in History" **bit-identically**
(same length, 0.0 max sample difference).

| What | Locked value |
|---|---|
| Voice | "Liam", relaxed storyteller (style **E**): General American male, ~126 Hz median pitch, warm, moderate intonation (~8-12 semitone range per line), ~2.5 words/s, short natural breaths |
| Engine | `chatterbox-tts==0.1.7` (Resemble AI, MIT), CPU |
| Model weights | Hugging Face `ResembleAI/chatterbox` @ revision `5bb1f6ee58e50c3b8d408bc82a6d3740c2db6e18`, loaded with `ChatterboxTTS.from_local(snapshot_download(repo, revision=...))` |
| Runtime | Python 3.11, `torch==2.6.0` + `torchaudio==2.6.0` (CPU wheels), `transformers==5.2.0`, `resemble-perth==1.0.1` (watermark kept on), `setuptools<81` (perth needs `pkg_resources`), `numpy==1.26.4` |
| Timbre reference | `liam_timbre_ref.wav`, sha256 `b1fc8ae76b3463161a1b76262f1321ec25219ed85bd21922e08cf07abe685dd3`. It was made with Kokoro 0.9.4 voice `am_liam` at speed 1.05 (HF `hexgrad/Kokoro-82M` @ `f3ff3571791e39611d31c381e3a41a3af07b4987`). Always use the saved wav, never regenerate it. |
| Settings | `exaggeration=0.5`, `cfg_weight=0.5`, `temperature=0.8` |
| Takes | 3 per chunk, `torch.manual_seed(seed * 100 + chunk_index)` with seeds 11, 23 and 37 |
| Script input | Plain script punctuation. Do **not** add "..." or dashes; that made it theatrical and the user rejected it. Numbers are spelled out ("nineteen sixty-two"). One paragraph per chunk; split any chunk over ~60 words. |
| Take choice | Word-perfect first, checked with faster-whisper `small.en` **without** an `initial_prompt` (a prompt hides stutters). Then the widest pitch range. |
| Assembly | 0.25 s lead-in, 0.3-0.5 s gaps between chunks, 1.6 s tail, loudnorm I=-16 LUFS to 48 kHz 24-bit. The voice is never squeezed. |

Files here: `narrate.py` (gen/build; refuses other styles without `--unlock-voice`, checks the reference hash, loads the
pinned revision), `setup_voice_env.sh` (exact environment), `voice_style_E_sample.wav` (the sample the user approved),
`voice_fingerprint_typo_short.mp3` (the first 20 s of the final film voice: listen and compare before delivering a new one).

What the user rejected, and why the lock exists:
1. Piper `en_US-ryan-high`: "too robotic".
2. The deep Kokoro / Chatterbox male voices: "too deep".
3. Squeezed or time-stretched reads: "stutter / cuts off / too fast".
4. A flat read ("like reading a book").
5. The dramatic "..." reads: "too expressive".
