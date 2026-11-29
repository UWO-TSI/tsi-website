# grid2.py video out.png x0,y0,x1,y1 scale frames...: frames side by side, a light grid every 20 source px, labels every 100
import sys, cv2
from PIL import Image, ImageDraw
v, out = sys.argv[1], sys.argv[2]; c = list(map(int, sys.argv[3].split(','))); k = float(sys.argv[4]); want = list(map(int, sys.argv[5:]))
cap = cv2.VideoCapture(v); got = {}; n = 0
while len(got) < len(want):
    ok, f = cap.read()
    if not ok: break
    if n in want: got[n] = Image.fromarray(cv2.cvtColor(f, cv2.COLOR_BGR2RGB))
    n += 1
W, H = int((c[2] - c[0]) * k), int((c[3] - c[1]) * k); sheet = Image.new('RGB', (W * len(want), H))
for i, fr in enumerate(want):
    im = got[fr].crop(c).resize((W, H)); d = ImageDraw.Draw(im)
    for x in range(c[0] - c[0] % 20 + 20, c[2], 20):
        X = (x - c[0]) * k; d.line([(X, 0), (X, H)], fill=(255, 60, 60) if x % 100 == 0 else (255, 200, 200), width=1)
        if x % 100 == 0: d.text((X + 2, 2), str(x), fill=(200, 0, 0))
    for y in range(c[1] - c[1] % 20 + 20, c[3], 20):
        Y = (y - c[1]) * k; d.line([(0, Y), (W, Y)], fill=(255, 60, 60) if y % 100 == 0 else (255, 200, 200), width=1)
        if y % 100 == 0: d.text((2, Y + 2), str(y), fill=(200, 0, 0))
    d.rectangle([W - 40, 0, W, 14], fill='black'); d.text((W - 38, 1), f'f{fr}', fill='yellow')
    sheet.paste(im, (i * W, 0))
sheet.save(out)
