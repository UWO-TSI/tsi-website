"""The R15 body, round 2 (ledger rows 336 and 337; David 2026-11-14: "look into the rthro character body shape",
"shrink head and make the character 1.5 m tall", and Roblox's optional collarbone and toe joints).

  Blender -b --factory-startup -P art/characters/r15/build_body.py -- [normal|slender|snatched|all] [lift=<studs>] [tag=<name>]

Writes, per build, into art/characters/r15/out/:
  r15_<build>.glb          the game body: the rig, the skinned world body (778 tris or fewer), our head (v8, face) on Head
  r15_<build>_hd.glb       the close-up body (the cage subdivided twice), same rig and head
  r15_<build>_dressed.glb  the world body wearing the base layer (tee and shorts, the skin under them cut) and the default hair:
                           the world shots and the turntable (the skin-only still is the _preview)
  r15_<build>_preview.glb  the world body with the default hair, for the in-world harness (/student/dashboard?r15=1)
  r15_<build>.fbx          the Studio rig: Roblox's 15 <Part>_Geo pieces (still skinned across the joints), its Advanced R15
                           bone names and tree, _Att attachments, in studs, the origin at the hips
  r15_<build>.json         the joints, attachments, head size and counts
With tag=<name> (and lift=...), only r15_<build>_<name>_preview.glb is written: the neck-length stills.

Where the numbers come from (none from Roblox's rig files; licence: art/characters/r15/README.md):
  - Proportions: our own anatomy at the classic 5-stud R15 heights (head 1.2, torso 2.0 of which the lower torso 0.4,
    legs 2.0, arms 2.0 studs), each segment scaled by Roblox's published Rthro multipliers (DevForum "Rthro Scaling
    Specification", devforum.roblox.com/t/rthro-scaling-specification/199611: Classic to Rthro Normal and to Slender, per
    part X/Y/Z). Where the joints sit inside a segment (knee, elbow, the clavicle's sternal end, the toe) is ours.
  - Widths: our own body (round 1's "between"), times the same Rthro X and Z multipliers.
  - Joint names and tree: Roblox's public character specification (create.roblox.com/docs/avatar/character-bodies/
    specifications, "Advanced R15 rigs"): UpperTorso > Spine > Chest > Head, Chest > Left/RightClavicle > UpperArm,
    Foot > ToeBase. Attachment names: the same page.
  - Size: the whole character is 1.5 m (David); the head is the Rthro head (classic x 0.942) at the build's scale.
Every bone points up with roll 0, so every joint's glTF rest rotation is identity: a Roblox Pose.CFrame (a Motor6D or
Bone Transform) is the bone's local rotation (web/scripts/roblox-anim.mjs).
"""
import bpy, bmesh, json, math, os, sys
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
SKULL = json.load(open(os.path.join(HERE, "..", "skull", "skull.json")))
STUD = SKULL["roblox"]["stud_m"]                     # our head is the classic 1.2-stud head at this many metres a stud
CLASSIC_C = SKULL["roblox"]["classic_centre"]        # where today's head has the classic head's centre (glTF metres)
SRC = os.path.join(HERE, "..", "base", "v8_clips.glb")   # today's character (unpacked): the head, its face, the materials
HAIR = os.path.join(HERE, "..", "hair", "full", "hair_bob_pigtail.glb")   # the engine's default hairstyle
HEIGHT = 1.5                                         # metres, the whole character (David)

# ------------------------------------------------------------------------------------------------ proportions
CLASSIC = dict(head=1.2, ut=1.6, lt=0.4, thigh=0.86, shin=0.90, ankle=0.24, ua=0.85, fa=0.80, hand=0.35)
RTHRO = {   # Roblox's published Classic -> Rthro multipliers (X, Y, Z)
    "normal": {"Head": (0.942, 0.942, 0.942), "UpperTorso": (1.033, 1.310, 1.140), "LowerTorso": (1.033, 1.309, 1.140),
               "UpperArm": (1.129, 1.342, 1.132), "LowerArm": (1.129, 1.342, 1.132), "Hand": (1.066, 1.174, 1.231),
               "UpperLeg": (1.023, 1.506, 1.023), "LowerLeg": (1.023, 1.506, 1.023), "Foot": (1.079, 1.267, 1.129)},
    "slender": {"Head": (0.896, 0.942, 0.896), "UpperTorso": (0.905, 1.204, 1.013), "LowerTorso": (0.986, 1.005, 1.013),
                "UpperArm": (1.004, 1.207, 1.006), "LowerArm": (1.004, 1.207, 1.006), "Hand": (0.948, 1.174, 1.094),
                "UpperLeg": (0.976, 1.401, 0.909), "LowerLeg": (0.976, 1.301, 0.909), "Foot": (1.030, 1.133, 1.004)},
}
# Round 3 (David, 2026-11-14, on his reference art/characters/r15/refs/david-2026-11-14-girl.png: "top body should be
# smaller slender for girls, and look at the waist and the legs, male will be slightly more built"): two bodies, girl and
# boy. Lengths keep the published Rthro Y multipliers (Normal's legs, the torso and arms halfway between Normal and
# Slender). Widths are in head heights (our head, chin to top), the girl's measured on David's reference (README, "Round 3
# ratios"), the boy's "slightly more built".
Y_LEN = {p: (RTHRO["normal"][p][1] + RTHRO["slender"][p][1]) / 2 for p in RTHRO["normal"]}
Y_LEN["UpperLeg"] = Y_LEN["LowerLeg"] = 1.506
HEAD_STUDS = 1.253          # our head's height (chin to top) in classic studs at STUD: 0.449 m / 0.3583
BODIES = {
    "girl": dict(height=1.5, heads=5.6, lift=0.18, waist_at=0.5, knees_in=0.78, feet_in=0.86,
                 w=dict(shoulders=1.1, chest=0.7, waist=0.55, hip=0.72, ua=0.21, fa=0.18, wr=0.14, thigh=0.4, knee=0.22,
                        calf=0.25, ank=0.13, neck=0.28),
                 d=dict(chest=0.66, back=0.58, waist=0.74, hip=0.64, butt=0.84)),
    "boy": dict(height=1.55, head_as="girl", lift=0.2, waist_at=0.4, knees_in=0.9, feet_in=0.95,
                w=dict(shoulders=1.42, chest=0.86, waist=0.74, hip=0.78, ua=0.27, fa=0.23, wr=0.16, thigh=0.42, knee=0.26,
                       calf=0.28, ank=0.15, neck=0.36),
                d=dict(chest=0.64, back=0.6, waist=0.76, hip=0.64, butt=0.72)),
}
SHRINK = dict(shoulders=1.12, chest=1.07, hip=1.08, ua=1.35, fa=1.3, wr=1.1, thigh=1.14, knee=1.1, calf=1.1, ank=1.05)
LIFT = 0.1   # studs (classic scale) of neck between the torso's top and the head (the girl's default; each body has its own)


def build_numbers(name, lift=None):
    """The body's widths (v), segment lengths (L) and joints (J), all in classic-scale studs (floor at 0), and its scale."""
    spec = BODIES[name]
    lift = spec["lift"] if lift is None else lift
    Y = lambda p: Y_LEN[p]
    L = dict(ut=CLASSIC["ut"] * Y("UpperTorso"), lt=CLASSIC["lt"] * Y("LowerTorso"), thigh=CLASSIC["thigh"] * Y("UpperLeg"),
             shin=CLASSIC["shin"] * Y("LowerLeg"), ankle=CLASSIC["ankle"] * Y("Foot"), ua=CLASSIC["ua"] * Y("UpperArm"),
             fa=CLASSIC["fa"] * Y("LowerArm"), hand=CLASSIC["hand"] * Y("Hand"))
    ankle = L["ankle"]; knee = ankle + L["shin"]; hip = knee + L["thigh"]; waist = hip + L["lt"]; neck = waist + L["ut"]
    # The head: hs (its scale against the classic head) from the body's head-to-height ratio, or the same metres as another
    # body's head (so one head, its faces and hairs fit both). top = neck + lift + 1.1 hs; head height = HEAD_STUDS hs.
    H_m, B = spec["height"], neck + lift
    if "heads" in spec:
        hs = B / (spec["heads"] * HEAD_STUDS - 1.1)
    else:
        other = BODIES[spec["head_as"]]
        head_m = other["height"] / other["heads"]
        hs = head_m * B / (HEAD_STUDS * H_m - 1.1 * head_m)
    hh = HEAD_STUDS * hs                                   # a head height, in studs: the unit the widths are in
    # The cage is drawn wider than the target: subdividing it twice pulls the surface in (measured, round 3).
    half = {k: w * hh / 2 * SHRINK.get(k, 1.0) for k, w in spec["w"].items()}
    v = {k: half[k] for k in ("chest", "waist", "hip", "ua", "fa", "wr", "thigh", "knee", "calf", "ank", "neck")}
    d = spec["d"]
    v.update(chest_d=half["chest"] * d["chest"], back_d=half["chest"] * d["back"], waist_d=half["waist"] * d["waist"],
             hip_d=half["hip"] * d["hip"], butt=half["hip"] * d["butt"], foot_w=1.05, foot_l=1.07, hs=hs, lift=lift,
             waist_at=spec["waist_at"])
    # The arm hangs at its shoulder width, clear of the chest and of the hips under the hand (on the target widths: the
    # surfaces after subdivision, which the cage's extra width only reaches).
    t = {k: w * hh / 2 for k, w in spec["w"].items()}
    arm_x = max(t["shoulders"] - t["ua"] * 1.1, t["chest"] + t["ua"] + 0.01, t["hip"] + t["wr"] * 0.9 + 0.01)
    v["arm_x"] = arm_x
    v["sh"] = arm_x - half["ua"] * 0.55
    shoulder = neck - 0.15 * L["ut"]; elbow = shoulder - L["ua"]; wrist = elbow - L["fa"]
    leg_x = max(half["hip"] - half["thigh"] * 0.95, half["thigh"] * 0.85)
    v["leg_x"], v["knee_x"], v["ankle_x"] = leg_x, leg_x * spec["knees_in"], leg_x * spec["feet_in"]
    J = {"Root": [0, hip, 0], "HumanoidRootNode": [0, hip, 0], "LowerTorso": [0, hip, 0], "UpperTorso": [0, waist, 0],
         "Spine": [0, waist + 0.30 * L["ut"], 0], "Chest": [0, waist + 0.60 * L["ut"], 0], "Head": [0, neck, 0]}
    for s, sx in (("Left", 1), ("Right", -1)):
        J[s + "Clavicle"] = [sx * 0.28 * v["sh"], neck - 0.12 * L["ut"], 0.06]               # the sternal end
        J[s + "UpperArm"] = [sx * (arm_x - 0.4 * v["ua"]), shoulder, 0]
        J[s + "LowerArm"] = [sx * arm_x, elbow, 0]
        J[s + "Hand"] = [sx * arm_x, wrist, 0]
        J[s + "UpperLeg"] = [sx * leg_x, hip, 0]
        J[s + "LowerLeg"] = [sx * v["knee_x"], knee, 0]
        J[s + "Foot"] = [sx * v["ankle_x"], ankle, 0]
        J[s + "ToeBase"] = [sx * v["ankle_x"], 0.07 * Y("Foot"), 0.32 * v["foot_l"]]           # the ball of the foot
    head_c = neck + lift + 0.5 * hs
    top = head_c + 0.6 * hs
    k = H_m / top                                         # metres a stud for this body
    return v, L, J, dict(k=k, head_c=head_c, top=top, hip=hip, waist=waist, neck=neck, knee=knee, ankle=ankle, shoulder=shoulder,
                         elbow=elbow, wrist=wrist, hh=hh)


TREE = [("Root", None), ("HumanoidRootNode", "Root"), ("LowerTorso", "HumanoidRootNode"), ("UpperTorso", "LowerTorso"),
        ("Spine", "UpperTorso"), ("Chest", "Spine"), ("Head", "Chest")]
for _s in ("Left", "Right"):
    TREE += [(_s + "Clavicle", "Chest"), (_s + "UpperArm", _s + "Clavicle"), (_s + "LowerArm", _s + "UpperArm"), (_s + "Hand", _s + "LowerArm")]
for _s in ("Left", "Right"):
    TREE += [(_s + "UpperLeg", "LowerTorso"), (_s + "LowerLeg", _s + "UpperLeg"), (_s + "Foot", _s + "LowerLeg"), (_s + "ToeBase", _s + "Foot")]
PART_OF = {"Spine": "UpperTorso", "Chest": "UpperTorso", "LeftClavicle": "UpperTorso", "RightClavicle": "UpperTorso",
           "LeftToeBase": "LeftFoot", "RightToeBase": "RightFoot", "Root": "LowerTorso", "HumanoidRootNode": "LowerTorso"}
PARTS = ["Head", "UpperTorso", "LowerTorso"] + [s + p for s in ("Left", "Right") for p in ("UpperArm", "LowerArm", "Hand", "UpperLeg", "LowerLeg", "Foot")]

N_TORSO, N_LIMB = 12, 8
SE = 2.3   # superellipse exponent of the torso's cross-section: a touch squarer than round, clean sides


def lerp(a, b, t): return a + (b - a) * t
def smooth(e0, e1, x):
    t = min(1.0, max(0.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)
def se(v, p=SE): return math.copysign(abs(v) ** (2.0 / p), v)
def to_bl(p, k): return Vector((p[0] * k, -p[2] * k, p[1] * k))   # glTF (x, y up, z front) studs -> Blender metres


# ------------------------------------------------------------------------------------------------ the body mesh
class Body:
    """One continuous quad mesh in classic-scale studs (Blender axes: z up, the face toward -y), every vertex weighted."""

    def __init__(self):
        self.bm = bmesh.new()
        self.w = {}

    def vert(self, x, y, z, w):
        v = self.bm.verts.new((x, y, z)); self.w[v] = w
        return v

    def ring(self, cx, cy, cz, hw, front, back, n, w, p=2.0, axis=None):
        """n verts round a centre, angle 0 at the front (-y), increasing toward +x. axis: a tilted ring's (u, v, normal)."""
        out = []
        for i in range(n):
            a = math.tau * i / n
            s, c = se(math.sin(a), p), se(math.cos(a), p)
            dx, dy = hw * s, -(front if c > 0 else back) * c
            q = Vector((cx, cy, cz)) + (axis[0] * dx + axis[1] * dy if axis else Vector((dx, dy, 0)))
            out.append(self.vert(q.x, q.y, q.z, w(i) if callable(w) else w))
        return out

    def bridge(self, a, b):
        """Quads between two closed loops of equal length, matched by the offset and direction that pair them closest."""
        n, best = len(a), None
        for d in (1, -1):
            for off in range(n):
                cost = sum((a[i].co - b[(off + d * i) % n].co).length_squared for i in range(n))
                if best is None or cost < best[0]: best = (cost, d, off)
        _, d, off = best
        for i in range(n):
            self.bm.faces.new((a[i], a[(i + 1) % n], b[(off + d * (i + 1)) % n], b[(off + d * i) % n]))

    def fan(self, loop, tip, w):
        c = self.vert(*tip, w)
        for i in range(len(loop)): self.bm.faces.new((loop[i], loop[(i + 1) % len(loop)], c))

    def cap(self, loop): self.bm.faces.new(loop)


def spine_w(z, H):
    """Tent weights along the spine: each torso bone's influence peaks mid-way up its own segment."""
    pts = [("LowerTorso", (H["hip"] + H["waist"]) / 2), ("UpperTorso", (H["waist"] + H["spine"]) / 2),
           ("Spine", (H["spine"] + H["chest"]) / 2), ("Chest", (H["chest"] + H["neck"]) / 2)]
    if z <= pts[0][1]: return {pts[0][0]: 1.0}
    if z >= pts[-1][1]: return {pts[-1][0]: 1.0}
    for (a, za), (b, zb) in zip(pts, pts[1:]):
        if za <= z <= zb:
            t = smooth(za, zb, z)
            return {k: c for k, c in ((a, 1 - t), (b, t)) if c > 1e-4}


def build_mesh(v, J, H):
    B = Body()
    W = lambda **k: k
    h, n = H["hip"], H["neck"]
    span = n - h
    hip, waist, chest, sh = v["hip"], v["waist"], v["chest"], v["sh"]
    # The torso, bottom (crotch) to the neck's top: (fraction of hip..neck, half-width, front, back)
    rows = [
        (-0.05, hip * 0.95, v["hip_d"] * 0.86, v["butt"] * 0.88),
        (0.05, hip, v["hip_d"], v["butt"]),
        (lerp(0.05, v["waist_at"], 0.45), lerp(hip, waist, 0.55), lerp(v["hip_d"], v["waist_d"], 0.6), lerp(v["butt"], v["waist_d"], 0.5)),
        (v["waist_at"], waist, v["waist_d"], v["waist_d"] * 0.96),                   # the waist: high on the girl
        (lerp(v["waist_at"], 0.70, 0.5), lerp(waist, chest, 0.72), lerp(v["waist_d"], v["chest_d"], 0.8), lerp(v["waist_d"], v["back_d"], 0.85)),
        (0.70, chest, v["chest_d"], v["back_d"]),
        (0.77, lerp(chest, sh, 0.35), v["chest_d"] * 0.96, v["back_d"] * 0.98),   # the armpit ring
        (0.84, lerp(chest, sh, 0.75), v["chest_d"] * 0.88, v["back_d"] * 0.92),
        (0.90, sh * 0.9, v["chest_d"] * 0.7, v["back_d"] * 0.76),                  # the shoulder line
        (0.985, v["neck"] * 2.1, v["neck"] * 1.4, v["neck"] * 1.65),             # the neck's base: the trapezius slopes to it
    ]
    rows = [(h + f * span, a, b, c) for f, a, b, c in rows]
    z0, z1 = rows[-1][0], n + v["lift"] + 0.22 * v["hs"]
    rows.append((lerp(z0, z1, 0.32), v["neck"] * 1.2, v["neck"] * 1.1, v["neck"] * 1.22))   # the neck flares into the shoulders
    rows.append((z1, v["neck"], v["neck"] * 0.95, v["neck"] * 0.95))   # the neck's top, in the head
    K_ARM = 6
    R = []
    for k, (z, hw, f, b) in enumerate(rows):
        def wk(i, z=z, k=k):
            w = spine_w(z, H)
            if k == len(rows) - 1: w = W(Chest=0.4, Head=0.6)
            if k == len(rows) - 2: w = W(Chest=0.78, Head=0.22)
            if k == 0:   # the crotch ring: the legs pull on it
                side = "Left" if 0 < i < 6 else "Right" if i > 6 else None
                w = W(LowerTorso=0.62, **{side + "UpperLeg": 0.38}) if side else W(LowerTorso=0.7, LeftUpperLeg=0.15, RightUpperLeg=0.15)
            if K_ARM <= k <= K_ARM + 2 and i in (2, 3, 4, 8, 9, 10):
                side = "Left" if i < 6 else "Right"
                arm, clav = (0.12, 0.2) if k == K_ARM else (0.22, 0.38)
                w = {**{b2: c * (1 - arm - clav) for b2, c in w.items()}, side + "UpperArm": arm, side + "Clavicle": clav}
            elif k == K_ARM + 2 and i in (1, 5, 7, 11):   # the shoulder line in front of and behind the arm: the collarbone lifts it
                side = "Left" if i < 6 else "Right"
                w = {**{b2: c * 0.7 for b2, c in w.items()}, side + "Clavicle": 0.3}
            return w
        R.append(B.ring(0, 0, z, hw, f, b, N_TORSO, wk, p=SE if 1 <= k <= 8 else 2.0))
    for k in range(len(R) - 1):
        for i in range(N_TORSO):
            if k in (K_ARM, K_ARM + 1) and i in (2, 3, 8, 9): continue
            B.bm.faces.new((R[k][i], R[k][(i + 1) % N_TORSO], R[k + 1][(i + 1) % N_TORSO], R[k + 1][i]))
    for i in (3, 9):   # the arm holes' centres
        B.bm.verts.remove(R[K_ARM + 1][i]); B.w.pop(R[K_ARM + 1][i], None)
    B.cap(R[-1])

    # Legs: the crotch ring splits into two loops of 8 through a crotch vertex.
    th_len = h - H["knee"]
    crotch = B.vert(0, 0.02, h - 0.2 * th_len, W(LowerTorso=0.4, LeftUpperLeg=0.3, RightUpperLeg=0.3))
    R0 = R[0]
    for s, sx, side in ((1, 1, "Left"), (-1, -1, "Right")):
        loop = [R0[0]] + ([R0[i] for i in range(1, 7)] if s > 0 else [R0[i] for i in range(11, 5, -1)]) + [crotch]
        x = J[side + "UpperLeg"][0]
        knee, ankle = H["knee"], H["ankle"]
        sh_len = knee - ankle
        def lw(z):
            t = smooth(knee + 0.2 * th_len, knee - 0.2 * sh_len, z); f = smooth(ankle + 0.07, ankle - 0.12, z)
            w = {side + "UpperLeg": (1 - t), side + "LowerLeg": t * (1 - f), side + "Foot": f}
            return {k2: c for k2, c in w.items() if c > 1e-4}
        th, kn, ca, an = v["thigh"], v["knee"], v["calf"], v["ank"]
        legrows = [  # (z, centre x offset outward, half-width, front, back, centre y)
            (h - 0.46 * th_len, -0.03, th, th * 0.95, th * 1.0, 0.0),
            (knee + 0.17 * th_len, 0.0, lerp(th, kn, 0.45), th * 0.82, th * 0.86, 0.0),
            (knee, -0.01, kn, kn * 1.05, kn * 0.92, 0.0),
            (knee - 0.14 * sh_len, -0.01, lerp(kn, ca, 0.5), kn * 0.95, ca * 1.0, 0.0),
            (knee - 0.34 * sh_len, 0.0, ca, ca * 0.86, ca * 1.12, 0.03),       # the calf: full at the back
            (knee - 0.68 * sh_len, 0.0, lerp(ca, an, 0.6), lerp(ca, an, 0.6) * 0.9, lerp(ca, an, 0.6) * 1.0, 0.0),
            (ankle + 0.02, 0.0, an, an * 1.0, an * 1.0, 0.0),
        ]
        def lx(z):   # the leg's centre line: hip, knee and ankle joints (the knees close together, the feet a little in)
            return sx * (lerp(v["knee_x"], v["leg_x"], (z - knee) / (h - knee)) if z >= knee else lerp(v["ankle_x"], v["knee_x"], (z - ankle) / (knee - ankle)))
        prev = loop
        for j, (z, dx, hw, f, b, cy) in enumerate(legrows):
            ring = B.ring(lx(z) + sx * dx, cy, z, hw, f, b, N_LIMB, lw(z))
            if j == 0:   # the thigh's top ring: a little of the hip
                for vv in ring: B.w[vv] = W(LowerTorso=0.15, **{side + "UpperLeg": 0.85})
            B.bridge(prev, ring); prev = ring
        toe_y = -J[side + "ToeBase"][2]   # Blender y of the ball of the foot (forward is -y)
        def fw_(vv):
            t = smooth(toe_y + 0.08, toe_y - 0.12, vv)
            return {k2: c for k2, c in ((side + "Foot", 1 - t), (side + "ToeBase", t)) if c > 1e-4}
        # The foot: the instep, then its widest (the ball forward, the heel back, the toes rounded together), then the
        # sole's edge flat on the ground, its inner middle lifted for the arch.
        fwid, fl, cf = an * 1.5 * v["foot_w"], v["foot_l"], sx * v["ankle_x"] + sx * 0.02
        inner = 6 if sx > 0 else 2                       # ring index on the foot's inner side (toward the other foot)
        r1 = B.ring(cf, -0.07 * fl, 0.62 * ankle, fwid * 0.8, 0.30 * fl, 0.2 * fl, N_LIMB, lambda i: None, p=2.2)
        r2 = B.ring(cf, -0.13 * fl, 0.27 * ankle, fwid, 0.5 * fl, 0.25 * fl, N_LIMB, lambda i: None, p=2.6)
        r3 = B.ring(cf, -0.13 * fl, 0.0, fwid * 0.92, 0.47 * fl, 0.23 * fl, N_LIMB, lambda i: None, p=2.6)
        r3[inner].co.z += 0.16 * ankle; r2[inner].co.x += sx * 0.12 * fwid
        for vv in r1 + r2 + r3: B.w[vv] = fw_(vv.co.y)
        B.bridge(prev, r1); B.bridge(r1, r2); B.bridge(r2, r3); B.cap(r3)

    # Arms: each hole (8 torso verts) -> the shoulder's ball -> down the hanging arm -> the mitten hand.
    for s, sx, side in ((1, 1, "Left"), (-1, -1, "Right")):
        cols = (2, 3, 4) if s > 0 else (10, 9, 8)
        k = K_ARM
        hole = [R[k][cols[0]], R[k][cols[1]], R[k][cols[2]], R[k + 1][cols[2]], R[k + 2][cols[2]], R[k + 2][cols[1]], R[k + 2][cols[0]], R[k + 1][cols[0]]]
        ax = v["arm_x"] * sx
        shoulder, elbow, wrist = H["shoulder"], H["elbow"], H["wrist"]
        ua_len, fa_len, hl = shoulder - elbow, elbow - wrist, H["hand"]
        UA, LA, HA, CL = side + "UpperArm", side + "LowerArm", side + "Hand", side + "Clavicle"
        def aw(z):
            t = smooth(elbow + 0.18 * ua_len, elbow - 0.18 * fa_len, z); hh = smooth(wrist + 0.07 * fa_len, wrist - 0.12 * fa_len, z)
            w = {UA: 1 - t, LA: t * (1 - hh), HA: hh}
            return {k2: c for k2, c in w.items() if c > 1e-4}
        ua, fa, wr = v["ua"], v["fa"], v["wr"]
        tilt = math.radians(68)
        nrm = Vector((sx * math.sin(tilt), 0, -math.cos(tilt)))
        u = Vector((sx * math.cos(tilt), 0, math.sin(tilt)))   # out and up on both sides (the right side's was mirrored: the fin)
        # the deltoid: a cap rounder and wider than the arm under it, so the arm grows out of the shoulder
        ball = B.ring(ax - sx * ua * 0.18, 0, shoulder - 0.24 * ua_len, ua * 1.24, ua * 1.14, ua * 1.12, N_LIMB, W(**{CL: 0.35, UA: 0.65}),
                      axis=(u, Vector((0, 1, 0)), nrm))
        B.bridge(hole, ball)
        armrows = [(shoulder - 0.66 * ua_len, ua * 1.0), (elbow + 0.13 * ua_len, lerp(ua, fa, 0.35)), (elbow - 0.11 * fa_len, fa * 1.02),
                   (elbow - 0.545 * fa_len, fa * 0.92), (wrist + 0.07 * fa_len, wr)]
        prev = ball
        for (z, r) in armrows:
            ring = B.ring(ax, 0, z, r, r, r, N_LIMB, aw(z)); B.bridge(prev, ring); prev = ring
        # The hand, Roblox's modern mitten: a palm flat across (it faces the body), the fingers together and slightly curled
        # in, and a separate thumb from the palm's front edge on the body's side.
        hand = {HA: 1.0}
        p1 = B.ring(ax, -0.01, wrist - 0.2 * hl, wr * 0.92, wr * 1.85, wr * 1.7, N_LIMB, hand)
        p2 = B.ring(ax, -0.02, wrist - 0.48 * hl, wr * 0.88, wr * 2.0, wr * 1.75, N_LIMB, hand)
        f1 = B.ring(ax - sx * wr * 0.12, -0.03, wrist - 0.74 * hl, wr * 0.74, wr * 1.8, wr * 1.55, N_LIMB, hand)
        f2 = B.ring(ax - sx * wr * 0.22, -0.03, wrist - 0.93 * hl, wr * 0.55, wr * 1.35, wr * 1.15, N_LIMB, hand)
        B.bridge(prev, p1)
        a = 7 if sx > 0 else 0                           # the front edge on the body's side: the thumb's quad
        for i in range(N_LIMB):
            if i != a: B.bm.faces.new((p1[i], p1[(i + 1) % N_LIMB], p2[(i + 1) % N_LIMB], p2[i]))
        hole = [p1[a], p1[(a + 1) % N_LIMB], p2[(a + 1) % N_LIMB], p2[a]]
        c = sum((x.co for x in hole), Vector()) / 4
        d = Vector((-sx * 0.35, -0.55, -0.76)).normalized()   # in toward the body, forward and down
        tu = d.cross(Vector((0, 0, 1))).normalized(); tv = d.cross(tu).normalized()
        t1 = B.ring(*(c + d * 0.2 * hl), wr * 0.48, wr * 0.48, wr * 0.48, 4, hand, axis=(tu, tv, d))
        t2 = B.ring(*(c + d * 0.48 * hl), wr * 0.38, wr * 0.38, wr * 0.38, 4, hand, axis=(tu, tv, d))
        B.bridge(hole, t1); B.bridge(t1, t2); B.fan(t2, tuple(c + d * 0.66 * hl), hand)
        B.bridge(p2, f1); B.bridge(f1, f2)
        B.fan(f2, (ax - sx * wr * 0.26, -0.03, wrist - hl), hand)
    return B


TRI_BUDGET = 778   # today's body layer (V6_Body 520 + tee 144 + shorts 114): the world body is this or less


def apply_mod(ob, kind, **props):
    m = ob.modifiers.new(kind, kind)
    for kk, val in props.items(): setattr(m, kk, val)
    with bpy.context.temp_override(object=ob, active_object=ob):
        bpy.ops.object.modifier_apply(modifier=m.name)


def ntris(ob): return sum(len(p.vertices) - 2 for p in ob.data.polygons)


def refine(cage):
    """The design bible's two versions: the high-def is the cage subdivided twice (close-ups: the creator), the world body
    is the high-def decimated to the budget (symmetric, weights carried through both steps)."""
    mid = cage.copy(); mid.data = cage.data.copy(); mid.name = "R15_Body_Mid"; bpy.context.collection.objects.link(mid)
    apply_mod(mid, "SUBSURF", levels=1, render_levels=1)   # the base layer's source (base_layer)
    hd = cage.copy(); hd.data = cage.data.copy(); hd.name = "R15_Body_HD"; bpy.context.collection.objects.link(hd)
    apply_mod(hd, "SUBSURF", levels=2, render_levels=2)
    # The hands and feet keep their shape at the budget (round 2b: the thumb and toes read at the play camera): their
    # vertices are weighted out of the decimation, so the triangles come from the long, plain runs of torso and limb.
    names = [g.name for g in hd.vertex_groups]
    keep = hd.vertex_groups.new(name="_keep")
    for v in hd.data.vertices:
        top = names[max(v.groups, key=lambda g: g.weight).group]
        keep.add([v.index], 0.4 if top.endswith(("Hand", "Foot", "ToeBase")) else 1.0, "REPLACE")
    lo, ratio = None, TRI_BUDGET / ntris(hd)
    for _ in range(12):
        if lo: bpy.data.objects.remove(lo, do_unlink=True)
        lo = hd.copy(); lo.data = hd.data.copy(); lo.name = "R15_Body"; bpy.context.collection.objects.link(lo)
        apply_mod(lo, "DECIMATE", ratio=ratio, use_symmetry=True, symmetry_axis="X", vertex_group="_keep", vertex_group_factor=2.0)
        if ntris(lo) <= TRI_BUDGET: break
        ratio *= TRI_BUDGET / ntris(lo) * 0.995
    for ob in (hd, lo):
        ob.vertex_groups.remove(ob.vertex_groups["_keep"])
    for ob in (hd, lo, mid):
        for f in ob.data.polygons: f.use_smooth = True
        limit4(ob)
    return hd, lo, mid


def limit4(ob):
    """At most 4 influences a vertex (Roblox's skinning rule, and glTF's), the rest renormalised."""
    names = [g.name for g in ob.vertex_groups]
    for v in ob.data.vertices:
        gs = sorted(((g.group, g.weight) for g in v.groups if g.weight > 0), key=lambda x: -x[1])
        for gi, _ in gs[4:]: ob.vertex_groups[names[gi]].remove([v.index])
        tot = sum(w for _, w in gs[:4]) or 1
        for gi, w in gs[:4]: ob.vertex_groups[names[gi]].add([v.index], w / tot, "REPLACE")


def make_object(B, name, k):
    me = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(B.bm, faces=B.bm.faces)
    for vv in B.bm.verts: vv.co = vv.co * k
    weights = [B.w[vv] for vv in B.bm.verts]
    B.bm.to_mesh(me)
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    for f in me.polygons: f.use_smooth = True
    groups = {}
    for i, w in enumerate(weights):
        tot = sum(w.values())
        for bn, c in w.items():
            if bn not in groups: groups[bn] = ob.vertex_groups.new(name=bn)
            groups[bn].add([i], c / tot, "REPLACE")
    return ob


# ------------------------------------------------------------------------------------------------ the rig
ATTACH = {   # Roblox's attachment names (character specification) -> the bone they ride
    "RootAttachment": "Root", "WaistCenterAttachment": "LowerTorso", "WaistFrontAttachment": "LowerTorso",
    "WaistBackAttachment": "LowerTorso", "BodyFrontAttachment": "UpperTorso", "BodyBackAttachment": "UpperTorso",
    "NeckAttachment": "UpperTorso", "LeftCollarAttachment": "UpperTorso", "RightCollarAttachment": "UpperTorso",
    "LeftShoulderAttachment": "LeftUpperArm", "RightShoulderAttachment": "RightUpperArm",
    "LeftGripAttachment": "LeftHand", "RightGripAttachment": "RightHand", "LeftFootAttachment": "LeftFoot", "RightFootAttachment": "RightFoot",
    "HairAttachment": "Head", "HatAttachment": "Head", "FaceFrontAttachment": "Head", "FaceCenterAttachment": "Head",
}


def attachments(v, J, H, hair_top):
    """Where each attachment sits on this body (classic-scale studs, glTF): Roblox's points, on our surfaces."""
    a, hip = {}, H["hip"]
    a["RootAttachment"] = [0, hip, 0]
    a["WaistCenterAttachment"] = [0, hip, 0]
    a["WaistFrontAttachment"] = [0, hip, v["hip_d"]]
    a["WaistBackAttachment"] = [0, hip, -v["butt"]]
    mid = lerp(H["waist"], H["neck"], 0.5)
    a["BodyFrontAttachment"] = [0, mid, lerp(v["waist_d"], v["chest_d"], 0.7)]
    a["BodyBackAttachment"] = [0, mid, -lerp(v["waist_d"], v["back_d"], 0.75)]
    a["NeckAttachment"] = list(J["Head"])
    for s, sx in (("Left", 1), ("Right", -1)):
        a[s + "CollarAttachment"] = [sx * v["sh"] * 0.9, lerp(H["hip"], H["neck"], 0.9), 0]
        a[s + "ShoulderAttachment"] = [sx * v["arm_x"], H["shoulder"] + v["ua"] * 0.4, 0]
        a[s + "GripAttachment"] = [sx * v["arm_x"], H["wrist"] - 0.55 * H["hand"], 0]      # in the closed hand
        a[s + "FootAttachment"] = [J[s + "Foot"][0], 0, 0]
    a["HairAttachment"] = a["HatAttachment"] = hair_top
    a["FaceCenterAttachment"] = [0, H["head_c"], 0]
    a["FaceFrontAttachment"] = [0, H["head_c"], 0.6 * v["hs"]]
    return a


def build_rig(J, k, name="CharacterRig"):
    arm = bpy.data.armatures.new(name)
    ob = bpy.data.objects.new(name, arm)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode="EDIT")
    eb = {}
    for n, parent in TREE:
        b = arm.edit_bones.new(n)
        b.head = to_bl(J[n], k); b.tail = b.head + Vector((0, 0, 0.12 * k)); b.roll = 0
        if parent: b.parent = eb[parent]
        eb[n] = b
    bpy.ops.object.mode_set(mode="OBJECT")
    return ob


def add_empties(rig, A, k, suffix="Attachment"):
    out = []
    for n, bone in ATTACH.items():
        e = bpy.data.objects.new(n.replace("Attachment", suffix), None)
        e.empty_display_size = 0.03
        bpy.context.collection.objects.link(e)
        e.parent = rig; e.parent_type = "BONE"; e.parent_bone = bone
        bpy.context.view_layer.update()
        e.matrix_world = Matrix.Translation(to_bl(A[n], k))
        out.append(e)
    return out


def imported(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before]


def rigid(ob, M):
    """An imported skinned piece made rigid (its rig dropped), with M applied to its mesh."""
    for m in list(ob.modifiers): ob.modifiers.remove(m)
    ob.parent = None
    ob.vertex_groups.clear()
    ob.data = ob.data.copy()
    ob.data.transform(M)
    ob.matrix_world = Matrix.Identity(4)
    return ob


def import_head(M):
    """Today's v8 head (face material and all), unskinned, moved and scaled by M; and today's skin and clothes materials."""
    new = imported(SRC)
    head = rigid(next(o for o in new if o.name.startswith("V8_Head")), M)
    mats = {o.active_material.name: o.active_material for o in new if o.type == "MESH" and o.active_material}
    for o in new:
        if o is not head: bpy.data.objects.remove(o, do_unlink=True)
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    return head, mats


def import_hair(M):
    out = []
    for o in imported(HAIR):
        if o.type == "MESH": out.append(rigid(o, M))
        else: bpy.data.objects.remove(o, do_unlink=True)
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    return out


def skin_to(ob, rig, groups=None):
    ob.parent = rig
    mod = ob.modifiers.new("Armature", "ARMATURE"); mod.object = rig
    if groups:
        for g, w in groups.items(): ob.vertex_groups.new(name=g).add(list(range(len(ob.data.vertices))), w, "REPLACE")


def base_layer(hd, body, H, v, k, mats):
    """The base layer (round 2b: the world shots wear it): a tee and shorts cut from the cage subdivided once (clean hems
    on its rings, not decimated: decimating thin shells sinks them into the body), 10 mm out, one material each; and the
    world body with the skin under them cut away (as the game's _BODYCUT does), so nothing pokes through. Today's tee and
    shorts budgets (144 and 114 tris) come with the wardrobe refit: these are a look, not the world copies."""
    torso_x = (v["arm_x"] - v["ua"] * 0.9) * k
    sleeve_z = (H["shoulder"] - 0.4 * (H["shoulder"] - H["elbow"])) * k
    span = H["neck"] - H["hip"]
    regions = {   # name: (material, budget, z low, z high (metres), sleeves)
        "R15_Tee": ("M_Top", 300, (H["waist"] + 0.04 * span) * k, (H["hip"] + 0.95 * span) * k, True),   # a crew neckline
        "R15_Shorts": ("M_Bottom", 230, (H["knee"] + 0.5 * (H["hip"] - H["knee"])) * k, (H["waist"] + 0.08 * span) * k, False)}
    def inside(c, lo, hi, sleeves, m=0.0):
        return lo + m < c.z < hi - m and (abs(c.x) < torso_x - (m if not sleeves else 0) or (sleeves and c.z > sleeve_z + m))
    out = []
    for name, (mat, budget, lo, hi, sleeves) in regions.items():
        ob = hd.copy(); ob.data = hd.data.copy(); ob.name = name; bpy.context.collection.objects.link(ob)
        bm = bmesh.new(); bm.from_mesh(ob.data)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if not inside(f.calc_center_median(), lo, hi, sleeves)], context="FACES")
        bmesh.ops.delete(bm, geom=[x for x in bm.verts if not x.link_faces], context="VERTS")
        for x in bm.verts: x.co += x.normal * (0.015 if name == "R15_Tee" else 0.01)   # the tee hangs over the shorts' waist
        bm.to_mesh(ob.data); bm.free()
        for f in ob.data.polygons: f.use_smooth = True
        limit4(ob)
        ob.data.materials.clear(); ob.data.materials.append(mats[mat])
        out.append(ob)
    cut = body.copy(); cut.data = body.data.copy(); cut.name = "R15_Body"; bpy.context.collection.objects.link(cut)
    bm = bmesh.new(); bm.from_mesh(cut.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if any(all(inside(x.co, lo, hi, sl, 0.015) for x in f.verts) for _, _, lo, hi, sl in regions.values())], context="FACES")
    bmesh.ops.delete(bm, geom=[x for x in bm.verts if not x.link_faces], context="VERTS")
    bm.to_mesh(cut.data); bm.free()
    return out, cut


def measure(body, head, H, k):
    """The body's front silhouette in head heights (our head, chin to top), the numbers README "Round 3 ratios" sets
    against David's reference: widths across the deltoids, chest, narrowest waist and hips, an upper arm, a thigh and the
    neck; the waist's and the crotch's height and the heads tall, as fractions of the height."""
    names = [g.name for g in body.vertex_groups]
    pts = [(v.co.x, v.co.z, names[max(v.groups, key=lambda g: g.weight).group] if v.groups else "") for v in body.data.vertices]
    top = max(x.co.z for x in head.data.vertices); chin = min(x.co.z for x in head.data.vertices); hh = top - chin
    torso = ("LowerTorso", "UpperTorso", "Spine", "Chest")
    def width(z0, z1, ok):
        xs = [abs(x) for x, z, g in pts if z0 <= z <= z1 and ok(g)]
        return 2 * max(xs) if xs else 0.0
    def span(z0, z1, ok):
        xs = [x for x, z, g in pts if z0 <= z <= z1 and ok(g)]
        return max(xs) - min(xs) if xs else 0.0
    T = lambda g: g in torso
    zs = [H["hip"] * k + i * 0.01 for i in range(int((H["neck"] - H["hip"]) * k / 0.01))]
    mid = [z for z in zs if 0.2 <= (z / k - H["hip"]) / (H["neck"] - H["hip"]) <= 0.75]
    waist_w, waist_z = min((w, z) for z in mid for w in [width(z - 0.006, z + 0.006, T)] if w > 0)
    sh, el = H["shoulder"] * k, H["elbow"] * k
    r = {"heads_tall": top / hh, "head_m": hh,
         "shoulders": width(sh - 0.3 * hh, sh + 0.05 * hh, lambda g: True) / hh,
         "chest": width(lerp(H["waist"], H["neck"], 0.6) * k - 0.008, lerp(H["waist"], H["neck"], 0.6) * k + 0.008, T) / hh,
         "waist": waist_w / hh, "waist_height": waist_z / top,
         "hips": max(width(z - 0.006, z + 0.006, T) for z in [H["hip"] * k - 0.15 * hh + i * 0.01 for i in range(int((waist_z - H["hip"] * k + 0.15 * hh) / 0.01) + 1)]) / hh,
         "upper_arm": span((sh + el) / 2 - 0.008, (sh + el) / 2 + 0.008, lambda g: g == "LeftUpperArm") / hh,
         "thigh": span((H["hip"] - 0.3 * (H["hip"] - H["knee"])) * k - 0.008, (H["hip"] - 0.3 * (H["hip"] - H["knee"])) * k + 0.008, lambda g: g == "LeftUpperLeg") / hh,
         "neck": width(chin - 0.012, chin - 0.002, lambda g: g in ("Chest", "Head", "Spine")) / hh,   # just under the chin
         "crotch_height": min(z for x, z, g in pts if abs(x) < 0.015 and g == "LowerTorso") / top,
         "shoulder_height": sh / top}
    return {kk: round(vv, 3) for kk, vv in r.items()}


def export(path, objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_animations=False,
                              export_skins=True, export_def_bones=False, export_yup=True, export_apply=False)


def build(name, lift=None, tag=None):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    v, L, J, H = build_numbers(name, lift)
    k = H["k"]
    H.update(spine=J["Spine"][1], chest=J["Chest"][1], hand=L["hand"], arm_x=v["arm_x"])
    # Today's head: the classic head at STUD m a stud, its centre at CLASSIC_C. Ours: the Rthro head at k, centre head_c.
    s = v["hs"] * k / STUD
    old_c = Vector((CLASSIC_C[0], -CLASSIC_C[2], CLASSIC_C[1]))
    new_c = Vector((0, old_c.y * s, H["head_c"] * k))
    M = Matrix.Translation(new_c) @ Matrix.Scale(s, 4) @ Matrix.Translation(-old_c)
    head, mats = import_head(M)
    head.name = "R15_Head"
    hair = import_hair(M)
    hp = SKULL["anchors"]["hair_att"]["p"]
    ht = M @ Vector((hp[0], -hp[2], hp[1]))
    hair_top = [ht.x / k, ht.z / k, -ht.y / k]
    rig = build_rig(J, k)
    cage = make_object(build_mesh(v, J, H), "R15_Cage", k)
    hd, body, mid = refine(cage)
    bpy.data.objects.remove(cage, do_unlink=True)
    for ob in (hd, body): ob.data.materials.append(mats["M_Skin"]); skin_to(ob, rig)
    skin_to(head, rig, {"Head": 1.0})
    for o in hair: skin_to(o, rig, {"Head": 1.0})
    A = attachments(v, J, H, hair_top)
    atts = add_empties(rig, A, k)
    os.makedirs(OUT, exist_ok=True)
    stem = os.path.join(OUT, f"r15_{name}")
    if tag:
        export(f"{stem}_{tag}_preview.glb", [rig, body, head, *hair, *atts])
        print("BUILT", name, tag, "lift", lift)
        return
    clothes, cut = base_layer(mid, body, H, v, k, mats)
    for o in clothes: skin_to(o, rig)
    cut.parent = rig
    export(stem + ".glb", [rig, body, head, *atts])
    export(stem + "_hd.glb", [rig, hd, head, *atts])
    export(stem + "_preview.glb", [rig, body, head, *hair, *atts])
    export(stem + "_dressed.glb", [rig, cut, head, *hair, *clothes, *atts])
    top = max((rig.matrix_world @ x.co).z for x in head.data.vertices)
    chin = min(x.co.z for x in head.data.vertices)
    info = {"build": name, "stud_m": round(k, 5), "height_m": round(top, 4), "head_m": round(top - chin, 4), "heads_tall": round(top / (top - chin), 2),
            "head_scale": round(s, 4), "head_matrix": [list(r) for r in M], "body_tris": ntris(body), "hd_tris": ntris(hd),
            "base_layer_tris": {o.name: ntris(o) for o in clothes}, "dressed_body_tris": ntris(cut), "hip_m": round(H["hip"] * k, 4),
            "joints_studs": {n: [round(x, 4) for x in p] for n, p in J.items()}, "attachments_studs": {n: [round(x, 4) for x in p] for n, p in A.items()},
            "tree": dict(TREE), "spec": BODIES[name], "lift_studs": v["lift"], "ratios": measure(hd, head, H, k)}
    json.dump(info, open(stem + ".json", "w"), indent=1)
    export_studio(name, J, k, body, head, A)
    print("BUILT", name, "tris", info["body_tris"], "height", info["height_m"], "heads", info["heads_tall"], "head", info["head_m"], "stud_m", info["stud_m"])


def export_studio(name, J, k, body, head, A):
    """The body as Roblox lays out an R15 character for its importer: 15 <Part>_Geo meshes, each still skinned across its
    joints, Advanced R15 bones (Spine, Chest, the clavicles, the toes), _Att empties, the origin at the hips (Root and
    LowerTorso at 0, 0, 0, as the specification asks), in studs (the file's numbers are studs, as Roblox's own are)."""
    names = [g.name for g in body.vertex_groups]
    owner = [PART_OF.get(names[max(vv.groups, key=lambda g: g.weight).group], names[max(vv.groups, key=lambda g: g.weight).group]) for vv in body.data.vertices]
    parts = {}
    for part in [p for p in PARTS if p != "Head"]:
        ob = body.copy(); ob.data = body.data.copy(); ob.name = part + "_Geo"
        bpy.context.collection.objects.link(ob)
        bm = bmesh.new(); bm.from_mesh(ob.data); bm.verts.ensure_lookup_table()
        drop = [f for f in bm.faces if max(set(owner[x.index] for x in f.verts), key=[owner[x.index] for x in f.verts].count) != part]
        bmesh.ops.delete(bm, geom=drop, context="FACES")
        bmesh.ops.delete(bm, geom=[x for x in bm.verts if not x.link_faces], context="VERTS")
        bm.to_mesh(ob.data); bm.free()
        parts[part] = ob
    hg = head.copy(); hg.data = head.data.copy(); hg.name = "Head_Geo"; bpy.context.collection.objects.link(hg)
    parts["Head"] = hg
    hip = J["LowerTorso"][1]
    rel = {n: [p[0], p[1] - hip, p[2]] for n, p in J.items()}
    studio = build_rig(rel, 0.01, "Armature")           # Blender metres = studs / 100: the FBX (cm) holds studs
    for ob in parts.values():
        ob.data.transform(Matrix.Scale(0.01 / k, 4) @ Matrix.Translation((0, 0, -hip * k)))
        ob.parent = studio; ob.matrix_parent_inverse.identity()
        for m in ob.modifiers: m.object = studio
    bpy.context.view_layer.update()
    atts = add_empties(studio, {n: [p[0], p[1] - hip, p[2]] for n, p in A.items()}, 0.01, "_Att")
    bpy.ops.object.select_all(action="DESELECT")
    for ob in [studio, *parts.values(), *atts]: ob.select_set(True)
    bpy.ops.export_scene.fbx(filepath=os.path.join(OUT, f"r15_{name}.fbx"), use_selection=True, add_leaf_bones=False, bake_anim=False,
                             object_types={"ARMATURE", "MESH", "EMPTY"}, primary_bone_axis="Y", secondary_bone_axis="X",
                             axis_forward="-Z", axis_up="Y", path_mode="COPY", embed_textures=True)
    for ob in [studio, *parts.values(), *atts]: bpy.data.objects.remove(ob, do_unlink=True)


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    which = next((a for a in args if "=" not in a), "all")
    opts = dict(a.split("=", 1) for a in args if "=" in a)
    for b in (BODIES if which == "all" else [which]):
        build(b, float(opts["lift"]) if "lift" in opts else None, opts.get("tag"))
