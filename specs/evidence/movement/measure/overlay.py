# overlay.py target.mp4 alpha_dir kp.json offset out.jpg: her silhouette (red) over the target at each annotated frame,
# scaled by D and aligned on the torso centre; yellow lines the target's measure, red hers.
import sys, json, math, cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from tgt import TGT
def warp(r, a=9):
    x = (r - 1) % 16
    return (1 + x * 8 / a) % 16 if x < a else (9 + (x - a) * 8 / (16 - a)) % 16

v, ad, kpf, off, out = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]), sys.argv[5]
ANN = {4: ((282.9, 517.1), (325.7, 551.4), (211.4, 431.4)), 6: ((283, 526), (337, 557), (215, 429)), 9: ((287.5, 535.6), (340.6, 570), (225, 440)),
       12: ((292.5, 513.8), (330, 557.5), (214.4, 429.4)), 13: ((292, 520), (328.5, 555), (216, 425)), 15: ((287.5, 526), (320, 565), (218.8, 432.5)), 17: ((280, 529), (305, 572), (226.9, 440))}
K = json.load(open(kpf)); cap = cv2.VideoCapture(v); fr = {}; n = 0
while n <= 17:
    ok, f = cap.read(); fr[n] = Image.fromarray(cv2.cvtColor(f, cv2.COLOR_BGR2RGB)); n += 1
tiles = []
for f, (T, hip, head) in ANN.items():
    Dt = math.dist(hip, head); k = K[f % 16]
    hc = [k["neck"][j] + (k["head"][j] - k["neck"][j]) * 1.958 for j in (0, 1)]; hh = k["hip"]
    Th = [(hh[j] + k["neck"][j]) / 2 for j in (0, 1)]; Dh = math.dist(hc, hh); s = Dt / Dh
    her = Image.open(f"{ad}/f_{f % 16:04d}.png").convert("RGBA"); her = her.resize((int(her.width * s), int(her.height * s)))
    ox, oy = T[0] - Th[0] * s, T[1] - Th[1] * s
    base = fr[f].convert("RGBA"); a = np.array(her)[..., 3]
    fill = Image.new("RGBA", her.size, (255, 40, 40, 0)); fa = np.zeros((her.height, her.width, 4), np.uint8); fa[..., 0] = 255; fa[..., 1] = 40; fa[..., 2] = 40; fa[..., 3] = (a > 60) * 90
    edge = np.array(Image.fromarray(((a > 60) * 255).astype(np.uint8)).filter(ImageFilter.FIND_EDGES)) > 0
    fa[edge] = (255, 0, 0, 255)
    base.alpha_composite(Image.fromarray(fa), (int(ox), int(oy)))
    d = ImageDraw.Draw(base); t = TGT[f]; c = warp((f + off) % 16); lf = c >= 9 or c < 1
    P = lambda vv: (T[0] + vv[0] * Dt, T[1] + vv[1] * Dt)
    d.line([hip, head], fill=(255, 220, 0), width=3)
    for e in t[1:]: d.line([T, P(e)], fill=(255, 220, 0), width=3)
    H = lambda p: (ox + k[p][0] * s, oy + k[p][1] * s)
    d.line([(ox + hh[0] * s, oy + hh[1] * s), (ox + hc[0] * s, oy + hc[1] * s)], fill=(255, 0, 0), width=2)
    for p in ("lfoot", "rfoot", "lhand", "rhand"): d.line([T, H(p)], fill=(255, 0, 0), width=2)
    tile = base.convert("RGB").crop((40, 330, 560, 720)).resize((390, 292)); ImageDraw.Draw(tile).text((4, 4), f"target {f}", fill=(255, 255, 0))
    tiles.append(tile)
sheet = Image.new("RGB", (390 * 4, 292 * 2), (20, 20, 20))
for i, t in enumerate(tiles): sheet.paste(t, ((i % 4) * 390, (i // 4) * 292))
sheet.save(out, quality=85); print(out, sheet.size)
