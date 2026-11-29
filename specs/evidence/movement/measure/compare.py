# compare.py kp_aligned.json offset: per annotated target frame, the target's and her lean and endpoint angles from the torso centre
import json, math, sys
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from tgt import TGT
def warp(r, a=9):
    x = (r - 1) % 16
    return (1 + x * 8 / a) % 16 if x < a else (9 + (x - a) * 8 / (16 - a)) % 16

K = json.load(open(sys.argv[1])); off = float(sys.argv[2])
def ang(v): return math.degrees(math.atan2(-v[0], v[1]))  # from straight down, + forward
def her(i):
    k = K[i % 16]; c = warp((i + off) % 16)
    hc = [k["neck"][j] + (k["head"][j] - k["neck"][j]) * 1.958 for j in (0, 1)]; hip = k["hip"]
    T = [(hip[j] + k["neck"][j]) / 2 for j in (0, 1)]; D = math.hypot(hc[0] - hip[0], hc[1] - hip[1])
    lean = math.degrees(math.atan2(-(hc[0] - hip[0]), -(hc[1] - hip[1])))
    lf = c >= 9 or c < 1
    n = lambda p: ((k[p][0] - T[0]) / D, (k[p][1] - T[1]) / D)
    return lean, n("lfoot" if lf else "rfoot"), n("rfoot" if lf else "lfoot"), n("rhand" if lf else "lhand"), n("lhand" if lf else "rhand")
rows, worst = [], 0
for f, t in TGT.items():
    h = her(f); r = [f, round(t[0], 1), round(h[0], 1), round(h[0] - t[0], 1)]
    for a, b in zip(t[1:], h[1:]):
        da = ang(b) - ang(a); dd = math.hypot(*b) - math.hypot(*a)
        r += [round(ang(a)), round(ang(b)), round(da), round(math.hypot(*a), 2), round(math.hypot(*b), 2)]
        worst = max(worst, abs(da))
    worst = max(worst, abs(h[0] - t[0])); rows.append(r)
print("frame | lean t/h/d | front foot ang t,h,d dist t,h | back foot | front fist | back fist")
for r in rows: print(r)
print("worst angle difference", round(worst, 1))
json.dump(rows, open(sys.argv[1].replace(".json", "_cmp.json"), "w"))
