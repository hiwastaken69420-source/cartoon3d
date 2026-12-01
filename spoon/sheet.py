import sys, glob
from PIL import Image, ImageDraw
files = sys.argv[2:]; out = sys.argv[1]
ims = [Image.open(f) for f in files]; w, h = ims[0].size; s = 0.5
W, H = int(w * s), int(h * s); cols = min(len(ims), 6); rows = (len(ims) + cols - 1) // cols
sh = Image.new("RGB", (cols * W, rows * H), "black"); d = ImageDraw.Draw(sh)
for i, (f, im) in enumerate(zip(files, ims)):
    x, y = (i % cols) * W, (i // cols) * H; sh.paste(im.resize((W, H)), (x, y)); d.text((x + 6, y + 6), f.split("_")[-1], fill="yellow")
sh.save(out, quality=88)
