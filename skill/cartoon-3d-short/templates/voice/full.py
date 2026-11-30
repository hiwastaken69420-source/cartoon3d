# Full narration with the chosen voice, one paragraph per call (natural intonation across sentences).
# usage: python full.py <engine kokoro|cb> <voice> [exaggeration]
# writes voice2/full_<engine>_<voice>/p<k>.wav (24 kHz) and checks each paragraph with whisper later (align.py)
import sys, os, numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__))
engine, voice = sys.argv[1], sys.argv[2]
ex = float(sys.argv[3]) if len(sys.argv) > 3 else 0.7
paras = [l.strip() for l in open(os.path.join(HERE, "..", "narration.txt")) if l.strip()]
out = os.path.join(HERE, f"full_{engine}_{voice}"); os.makedirs(out, exist_ok=True)
only = [int(k) for k in os.environ.get("ONLY", "").split(",") if k]
if engine == "kokoro":
    from kokoro import KPipeline
    p = KPipeline(lang_code="a")
    for k, t in enumerate(paras):
        if only and k not in only: continue
        a = np.concatenate([x for _, _, x in p(t, voice=voice, speed=1.05)])
        sf.write(f"{out}/p{k}.wav", a, 24000); print("para", k, len(a) / 24000, flush=True)
else:
    import torch, torchaudio as ta
    from chatterbox.tts import ChatterboxTTS
    m = ChatterboxTTS.from_pretrained(device="cpu")
    ref = os.path.join(HERE, f"r2_{voice}.wav")
    for k, t in enumerate(paras):
        if only and k not in only: continue
        torch.manual_seed(int(os.environ.get("SEED", "7")) + k)
        w = m.generate(t, audio_prompt_path=ref, exaggeration=ex, cfg_weight=0.35, temperature=0.8)
        ta.save(f"{out}/p{k}.wav", w, m.sr); print("para", k, w.shape[-1] / m.sr, flush=True)
