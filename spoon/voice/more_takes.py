# extra takes for given chunks (same voice/settings as gen_fish.py) -> takes_c/c{k}_t{n}.mp3
import json, os, sys, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
CH = [l.strip() for l in open(os.path.join(HERE, "..", "narration_chunks.txt")) if l.strip()]
KAI = "eb4bcc6dbb634e9eaee239c94266935e"
for k in map(int, sys.argv[1].split(",")):
    for take in range(int(sys.argv[2]), int(sys.argv[3]) + 1):
        out = os.path.join(HERE, "takes_c", f"c{k}_t{take}.mp3")
        if os.path.exists(out): continue
        body = {"text": CH[k], "reference_id": KAI, "format": "mp3", "mp3_bitrate": 192, "normalize": True, "latency": "normal",
                "temperature": 0.7 + 0.1 * (take % 2), "top_p": 0.7, "prosody": {"speed": 1.0}}
        rq = urllib.request.Request("https://api.fish.audio/v1/tts", json.dumps(body).encode(), {"Content-Type": "application/json", "model": "s1", "Authorization": "Bearer proxy-injected"})
        open(out, "wb").write(urllib.request.urlopen(rq, timeout=120).read()); print("made", out, flush=True)
