# Fish Audio TTS: every line in the "Roblox" voice (eb4bcc6d..., the user's pick, sample C). Key injected by proxy.
import json, os, subprocess, sys, urllib.request
KAI = "eb4bcc6dbb634e9eaee239c94266935e"  # earlier: roblox rant 5355e61fa47849b4bac5a3417837eb58
MAREN = KAI

HERE = os.path.dirname(os.path.abspath(__file__))
CH = [l.strip() for l in open(os.path.join(HERE, "..", "narration_chunks.txt")) if l.strip()]
SPEAKER = {}  # user: Kai's voice reads every line
for take in (1, 2):
    for k, t in enumerate(CH):
        out = os.path.join(HERE, "takes_c", f"c{k}_t{take}.mp3")
        if os.path.exists(out): continue
        os.makedirs(os.path.dirname(out), exist_ok=True)
        body = {"text": t, "reference_id": SPEAKER.get(k, KAI), "format": "mp3", "mp3_bitrate": 192,
                "normalize": True, "latency": "normal", "temperature": 0.7 + 0.1 * take, "top_p": 0.7,
                "prosody": {"speed": 1.0}}
        rq = urllib.request.Request("https://api.fish.audio/v1/tts", json.dumps(body).encode(),
              {"Content-Type": "application/json", "model": "s1", "Authorization": "Bearer proxy-injected"})
        open(out, "wb").write(urllib.request.urlopen(rq, timeout=120).read())
        d = subprocess.run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",out],capture_output=True,text=True).stdout.strip()
        print(k, take, d, t[:50], flush=True)
