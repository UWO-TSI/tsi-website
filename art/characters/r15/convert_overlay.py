"""br-convert: the converted clip, as Blender plays it from the GLB, against the joint angles the .rbxmx asks for.

  python3 art/characters/r15/convert_overlay.py <file.rbxmx> <measured.json> <action> <out.png>   (converted on r15_snatched)

measured.json comes from render_r15.py's clips mode. The expected curves are computed here, independently of the
converter: the KeyframeSequence read with ElementTree, each pose's single-axis angle, Roblox's easing (pose directions
are TweenService's reversed), and the half turn to glTF (X and Z flip sign). Exits 1 if any frame is off by more than
0.5 degree or 1 mm.
"""
import json, math, sys
import xml.etree.ElementTree as ET
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

src, measured_path, action, out = sys.argv[1:5]
FPS = 30
SCALE = json.load(open(__file__.rsplit("/", 1)[0] + "/out/r15_snatched.json"))["stud_m"]   # the rig the clip was converted on


def bounce_out(t):
    if t < 1 / 2.75: return 7.5625 * t * t
    if t < 2 / 2.75: t -= 1.5 / 2.75; return 7.5625 * t * t + 0.75
    if t < 2.5 / 2.75: t -= 2.25 / 2.75; return 7.5625 * t * t + 0.9375
    t -= 2.625 / 2.75; return 7.5625 * t * t + 0.984375
def elastic_out(t): return t if t in (0, 1) else 2 ** (-10 * t) * math.sin((t * 10 - 0.75) * (2 * math.pi / 3)) + 1
TWEEN_IN = {0: lambda t: t, 3: lambda t: t ** 3, 5: lambda t: t ** 3, 2: lambda t: 1 - elastic_out(1 - t), 4: lambda t: 1 - bounce_out(1 - t)}
def ease(a, style, d):
    if style == 1: return 0 if d == 1 else (1 if a > 0 else 0) if d == 0 else (0 if a < 0.5 else 1)
    f = TWEEN_IN[style]
    if d == 1: return f(a)                  # pose Out = TweenService In
    if d == 0: return 1 - f(1 - a)          # pose In = TweenService Out
    return f(a * 2) / 2 if a < 0.5 else 1 - f((1 - a) * 2) / 2


keys = {}
for kf in ET.parse(src).getroot().iter("Item"):
    if kf.get("class") != "Keyframe": continue
    t = float(kf.find("Properties/float[@name='Time']").text)
    for pose in kf.iter("Item"):
        pr = pose.find("Properties")
        if pose.get("class") != "Pose" or float(pr.find("float[@name='Weight']").text) == 0: continue
        cf = {c.tag: float(c.text) for c in pr.find("CoordinateFrame")}
        R = [[cf[f"R{i}{j}"] for j in range(3)] for i in range(3)]
        th = math.acos(max(-1.0, min(1.0, (R[0][0] + R[1][1] + R[2][2] - 1) / 2)))   # axis-angle: one axis per joint here
        v = (R[2][1] - R[1][2], R[0][2] - R[2][0], R[1][0] - R[0][1])
        ang = {a: (th * (1 if c >= 0 else -1) if abs(c) == max(map(abs, v)) and th > 1e-9 else 0.0) for a, c in zip("XYZ", v)}
        name = pr.find("string[@name='Name']").text
        keys.setdefault(name, []).append(dict(t=t, ang=ang, y=cf["Y"], style=int(pr.find("token[@name='EasingStyle']").text), d=int(pr.find("token[@name='EasingDirection']").text)))


def expect(k, t, f):
    k = sorted(k, key=lambda x: x["t"])
    i = max([j for j, x in enumerate(k) if x["t"] <= t], default=0)
    a, b = k[i], k[i + 1] if i + 1 < len(k) else None
    if not b or t <= a["t"]: return f(a)
    w = ease((t - a["t"]) / (b["t"] - a["t"]), a["style"], a["d"])
    return f(a) + (f(b) - f(a)) * w


meas = json.load(open(measured_path))[action]
n = len(meas)
times = [i / FPS for i in range(n)]
GL_AXIS = {"X": (0, -1), "Y": (1, 1), "Z": (2, -1)}    # Roblox axis -> (glTF component, sign after the half turn)
rows = []
for name, k in keys.items():
    if name == "LowerTorso": continue
    axis = max("XYZ", key=lambda a: max(abs(x["ang"][a]) for x in k))
    rows.append((name, axis))
fig, axes = plt.subplots(len(rows) + 1, 1, figsize=(10, 2.1 * (len(rows) + 1)), sharex=True)
worst_deg = worst_mm = 0.0
for ax, (name, axis) in zip(axes, rows):
    comp, sign = GL_AXIS[axis]
    e = [math.degrees(expect(keys[name], t, lambda x: x["ang"][axis])) * sign for t in times]
    wrap = lambda d: (d + 180) % 360 - 180
    m = [wrap(math.degrees(2 * math.atan2(f[name][comp], f[name][3]))) for f in meas]
    worst_deg = max(worst_deg, max(abs(wrap(a - b)) for a, b in zip(e, m)))
    ax.plot(times, e, color="#999", lw=5, alpha=0.5, label="expected (from the .rbxmx, eased)")
    ax.plot(times, m, "o", ms=3, color="#2e86ab", label="converted GLB, as Blender plays it (every frame)")
    for x in keys[name]: ax.axvline(x["t"], color="#e08e0b", lw=0.6, alpha=0.6)
    ax.set_ylabel(f"{name}\n{axis} (deg, glTF)", fontsize=8)
ax = axes[-1]
e = [expect(keys["LowerTorso"], t, lambda x: x["y"]) * SCALE * 1000 for t in times]
m = [f["LowerTorso_move"][1] * 1000 for f in meas]
worst_mm = max(abs(a - b) for a, b in zip(e, m))
ax.plot(times, e, color="#999", lw=5, alpha=0.5); ax.plot(times, m, "o", ms=3, color="#2e86ab")
ax.set_ylabel("LowerTorso\nrise (mm)", fontsize=8); ax.set_xlabel("seconds (orange: keyframes)")
axes[0].legend(fontsize=8, loc="upper right")
fig.suptitle(f"{src.split('/')[-1]} -> {action}: worst error {worst_deg:.3f} deg, {worst_mm:.3f} mm over {n} frames", fontsize=10)
fig.tight_layout(); fig.savefig(out, dpi=100)
print(f"worst {worst_deg:.4f} deg {worst_mm:.4f} mm")
sys.exit(1 if worst_deg > 0.5 or worst_mm > 1 else 0)
