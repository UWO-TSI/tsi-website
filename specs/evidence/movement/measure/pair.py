# pair.py target.mp4 renders_dir out.jpg tstart tend offset period w [ty0]  -> top: target frames, bottom: mine (frame (n-offset) % period)
import sys, cv2
from PIL import Image, ImageDraw
v, rd, out = sys.argv[1:4]; a, b, off, per, w = map(int, sys.argv[4:9]); ty0 = int(sys.argv[9]) if len(sys.argv) > 9 else 250
cap = cv2.VideoCapture(v); tg = {}; n = 0
while n <= b:
    ok, f = cap.read()
    if not ok: break
    if n >= a: tg[n] = Image.fromarray(cv2.cvtColor(f, cv2.COLOR_BGR2RGB)).crop((0, ty0, 576, ty0 + 512))
    n += 1
cols = b - a + 1; h = int(512 * w / 576); sheet = Image.new('RGB', (cols * w, 2 * h))
for i, k in enumerate(range(a, b + 1)):
    m = (k - off) % per
    for r, im in enumerate((tg[k], Image.open(f'{rd}/f_{m:04d}.png').convert('RGB'))):
        im = im.resize((w, h)); d = ImageDraw.Draw(im); d.rectangle([0, 0, 44, 13], fill='black'); d.text((2, 1), f'{k}' if r == 0 else f'f{m}', fill='yellow')
        sheet.paste(im, (i * w, r * h))
sheet.save(out, quality=82); print(sheet.size)
