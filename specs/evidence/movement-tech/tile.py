"""tile.py <dir> <out.jpg> <cols> <width> [step] [label]: a contact sheet of f_*.png, each numbered (lane movement-tech)."""
import sys, os
from PIL import Image, ImageDraw
d, out, cols, w = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
step = int(sys.argv[5]) if len(sys.argv) > 5 else 1
fs = sorted(f for f in os.listdir(d) if f.startswith("f_"))[::step]
ims = []
for f in fs:
    im = Image.open(os.path.join(d, f)).convert("RGB"); im = im.resize((w, int(im.height * w / im.width)))
    ImageDraw.Draw(im).text((4, 2), f[2:6].lstrip("0") or "0", fill=(255, 255, 0)); ims.append(im)
rows = (len(ims) + cols - 1) // cols; h = ims[0].height
s = Image.new("RGB", (cols * w, rows * h))
for i, im in enumerate(ims): s.paste(im, ((i % cols) * w, (i // cols) * h))
s.save(out, quality=82); print(len(ims), s.size)
