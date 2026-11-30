# Word-by-word captions from voice/words.json (video timeline): one word per card, short words (<= 3 letters) ride with
# the next word (max 3 words / 12 letters), hard swap 1 frame before each card's first word. -> captions.ts
import json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
w = json.load(open(os.path.join(ROOT, "voice", "words.json")))
txt = [x["word"] for x in w]
for i in range(1, len(txt)):
    if txt[i - 1].rstrip(",.").lower() == "mariner" and txt[i].rstrip(",.").lower() == "two": txt[i] = txt[i].replace("Two", "2").replace("two", "2")
cards, i = [], 0
while i < len(w):
    words = [i]; j = i
    while j + 1 < len(w) and len(words) < 3:
        cur = re.sub(r"[^\w']", "", txt[j]); gap = w[j + 1]["start"] - w[j]["end"]
        joined = len(" ".join(txt[k] for k in words + [j + 1]))
        if len(cur) <= 3 and not re.search(r"[.?!,]$", txt[j]) and gap < 0.18 and joined <= 12: j += 1; words.append(j)
        else: break
    cards.append({"a": w[words[0]]["start"], "z": w[words[-1]]["end"], "text": " ".join(txt[k] for k in words)}); i = j + 1
FPS = 30
out = []
for k, c in enumerate(cards):
    a = max(0, round(c["a"] * FPS) - 1)
    nxt = round(cards[k + 1]["a"] * FPS) - 1 if k + 1 < len(cards) else a + 60
    z = min(nxt, round(c["z"] * FPS) + 9)        # hold through short pauses, never overlap the next card
    out.append((a, max(z, a + 4), c["text"]))
with open(os.path.join(ROOT, "app", "src", "videos", "typo", "captions.ts"), "w") as f:
    f.write("// Word captions on the VIDEO timeline (frames), written by ~/typo-short/voice2/captions.py from voice/words.json.\n")
    f.write("export const CAPTIONS: [number, number, string][] = [\n")
    for a, z, t in out: f.write(f"  [{a}, {z}, {json.dumps(t)}],\n")
    f.write("];\n")
print(len(out), "caption cards; first:", out[:6])
