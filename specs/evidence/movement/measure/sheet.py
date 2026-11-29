# sheet.py video out.jpg start end step cols width
import sys, cv2
from PIL import Image, ImageDraw
v, out, a, b, step, cols, w = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:8])
crop = list(map(int, sys.argv[8].split(','))) if len(sys.argv) > 8 else None  # x0,y0,x1,y1
cap = cv2.VideoCapture(v); frames = []; n = 0
while True:
    ok, f = cap.read()
    if not ok or n > b: break
    if n >= a and (n - a) % step == 0:
        im = Image.fromarray(cv2.cvtColor(f, cv2.COLOR_BGR2RGB))
        if crop: im = im.crop(crop)
        h = int(im.height * w / im.width)
        im = im.resize((w, h)); d = ImageDraw.Draw(im); d.rectangle([0, 0, 34, 14], fill='black'); d.text((2, 1), str(n), fill='yellow')
        frames.append(im)
    n += 1
rows = (len(frames) + cols - 1) // cols; h = frames[0].height
sheet = Image.new('RGB', (cols * w, rows * h))
for i, im in enumerate(frames): sheet.paste(im, ((i % cols) * w, (i // cols) * h))
sheet.save(out, quality=80); print(len(frames), sheet.size)
