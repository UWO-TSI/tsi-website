"""The R15 body (ledger rows 336 and 337): Roblox's 15-part joint system and a smooth, continuous, "snatched" body.

  Blender -b --factory-startup -P art/characters/r15/build_body.py -- [slim|between|athletic|all]

Writes, per variant, into art/characters/r15/out/:
  r15_<variant>.glb   the game body: the R15 rig, the skinned body, our head (v8, face) on the Head bone, the attachments
  r15_<variant>.fbx   the Studio rig: the same body split into Roblox's 15 <Part>_Geo pieces (still skinned across the
                      joints, so no seams), Roblox's bone tree and _Att names, in studs, as Roblox's own R15 FBX is laid out

The skeleton is R15 exactly: Root > HumanoidRootNode > LowerTorso > UpperTorso > Head, the arms off UpperTorso and the
legs off LowerTorso, joint heights from Roblox's reference rig (r15_reference.json, measured by measure_ref.py) at
STUD metres per stud: the size at which our head is Roblox's classic head and David's hairs attach (skull.json).
Every bone points up with roll 0, as in Roblox's FBX, so each joint's frame is the world's at rest (glTF rotation
identity): a Roblox Pose.CFrame is the bone's local rotation as it stands (web/scripts/roblox-anim.mjs).
The variants come from David's words only ("roblox like ... smoothed out body parts ... snatched like the modern
roblox body"): slim, between and athletic. His references, when they come, win.
"""
import bpy, bmesh, json, math, os, sys
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
REF = json.load(open(os.path.join(HERE, "r15_reference.json")))
SKULL = json.load(open(os.path.join(HERE, "..", "skull", "skull.json")))
STUD = SKULL["roblox"]["stud_m"]                 # 0.3583 m: our head is the classic head at this scale
FLOOR = -REF["floor"]                            # the reference's floor is 2 studs under the hip joints
SRC = os.path.join(HERE, "..", "base", "v8_clips.glb")   # today's character (unpacked): the head and its face
CLASSIC_Y = SKULL["roblox"]["classic_centre"][1]          # where today's head centre is the classic head's centre (m)
ROBLOX_HEAD_Y = REF["parts"]["Head"]["min"][1] + REF["parts"]["Head"]["max"][1]  # the classic head's centre x2 (studs)

# Widths in studs (half-widths, half-depths). Heights are R15's for all three.
#   sh: shoulder half-width   chest/waist/hip: torso half-widths   *_d: half-depths (front; back for butt and back)
#   arm_x: the arm's centre line   ua/fa/wr: upper arm, forearm, wrist radii   thigh/knee/calf/ank: leg radii
VARIANTS = {
    "slim":     dict(sh=0.78, chest=0.64, waist=0.38, hip=0.80, arm_x=0.96, ua=0.18, fa=0.155, wr=0.115, thigh=0.33, knee=0.21, calf=0.23, ank=0.135,
                     chest_d=0.42, back_d=0.37, waist_d=0.30, hip_d=0.38, butt=0.48, neck=0.19, lift=0.2),
    "between":  dict(sh=0.86, chest=0.72, waist=0.45, hip=0.85, arm_x=1.03, ua=0.205, fa=0.175, wr=0.125, thigh=0.355, knee=0.235, calf=0.25, ank=0.145,
                     chest_d=0.46, back_d=0.40, waist_d=0.33, hip_d=0.40, butt=0.5, neck=0.2, lift=0.2),
    "athletic": dict(sh=1.0, chest=0.84, waist=0.56, hip=0.86, arm_x=1.15, ua=0.25, fa=0.205, wr=0.14, thigh=0.38, knee=0.255, calf=0.275, ank=0.155,
                     chest_d=0.5, back_d=0.44, waist_d=0.37, hip_d=0.41, butt=0.49, neck=0.23, lift=0.18),
}
N_TORSO, N_LIMB = 12, 8
SE = 2.3   # superellipse exponent of the torso's cross-section: a touch squarer than round, clean sides


def lerp(a, b, t): return a + (b - a) * t
def smooth(e0, e1, x):
    t = min(1.0, max(0.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)
def se(v, p=SE): return math.copysign(abs(v) ** (2.0 / p), v)


def joints(v):
    """R15 joint positions (studs, glTF axes, floor at 0) for a variant: heights as on Roblox's rig; the shoulder sits
    at the torso's edge over the arm's inner side, as Roblox's does (its x moves in with the slimmer torso)."""
    j = {n: list(d["pos"]) for n, d in REF["joints"].items()}
    for p in j.values(): p[1] += FLOOR
    for s, sx in (("Left", 1), ("Right", -1)):
        j[s + "UpperArm"][0] = sx * (v["arm_x"] - v["ua"])
        j[s + "LowerArm"][0] = j[s + "Hand"][0] = sx * v["arm_x"]
    return j


def to_bl(p, k=STUD):  # glTF (x, y up, z front) studs -> Blender (x, -z, y) metres
    return Vector((p[0] * k, -p[2] * k, p[1] * k))


# ------------------------------------------------------------------------------------------------ the body mesh
class Body:
    """One continuous quad mesh in studs (Blender axes: z up, the face toward -y), every vertex tagged with its weights."""

    def __init__(self):
        self.bm = bmesh.new()
        self.w = {}   # vert -> {bone: weight}

    def vert(self, x, y, z, w):
        v = self.bm.verts.new((x, y, z))
        self.w[v] = w
        return v

    def ring(self, cx, cy, cz, hw, front, back, n, w, p=2.0, axis=None):
        """n verts round a centre, angle 0 at the front (-y), increasing toward +x. axis: a tilted ring's (u, v, normal)."""
        out = []
        for i in range(n):
            a = math.tau * i / n
            s, c = se(math.sin(a), p), se(math.cos(a), p)
            dx, dy = hw * s, -(front if c > 0 else back) * c
            if axis:
                u, vv, _ = axis
                q = Vector((cx, cy, cz)) + u * dx + vv * dy
                out.append(self.vert(q.x, q.y, q.z, w(i) if callable(w) else w))
            else:
                out.append(self.vert(cx + dx, cy + dy, cz, w(i) if callable(w) else w))
        return out

    def bridge(self, a, b):
        """Quads between two closed loops of equal length, matched by the offset and direction that pair them closest."""
        n = len(a)
        best = None
        for d in (1, -1):
            for off in range(n):
                cost = sum((a[i].co - b[(off + d * i) % n].co).length_squared for i in range(n))
                if best is None or cost < best[0]: best = (cost, d, off)
        _, d, off = best
        for i in range(n):
            j0, j1 = (off + d * i) % n, (off + d * (i + 1)) % n
            self.bm.faces.new((a[i], a[(i + 1) % n], b[j1], b[j0]))

    def fan(self, loop, tip, w):
        c = self.vert(*tip, w)
        for i in range(len(loop)): self.bm.faces.new((loop[i], loop[(i + 1) % len(loop)], c))

    def cap(self, loop): self.bm.faces.new(loop)


def build_mesh(v, J):
    B = Body()
    W = lambda **k: k
    z_waist = J["UpperTorso"][1]
    def torso_w(z):
        u = smooth(2.2, 2.9, z)                       # a long waist blend: the waist twists without collapsing
        return W(LowerTorso=1 - u, UpperTorso=u)
    # The torso, bottom (crotch) to the neck's top: (z, half-width, front, back)
    hip, waist, chest, sh = v["hip"], v["waist"], v["chest"], v["sh"]
    rows = [
        (1.9, hip * 0.95, v["hip_d"] * 0.86, v["butt"] * 0.88),
        (2.1, hip, v["hip_d"], v["butt"]),
        (2.40, lerp(hip, waist, 0.62), lerp(v["hip_d"], v["waist_d"], 0.6), lerp(v["butt"], v["waist_d"], 0.55)),
        (2.72, waist, v["waist_d"], v["waist_d"] * 0.96),
        (3.08, lerp(waist, chest, 0.72), lerp(v["waist_d"], v["chest_d"], 0.8), lerp(v["waist_d"], v["back_d"], 0.85)),
        (3.40, chest, v["chest_d"], v["back_d"]),
        (3.54, lerp(chest, sh, 0.35), v["chest_d"] * 0.96, v["back_d"] * 0.98),   # the armpit ring
        (3.68, lerp(chest, sh, 0.75), v["chest_d"] * 0.88, v["back_d"] * 0.92),
        (3.80, sh * 0.9, v["chest_d"] * 0.7, v["back_d"] * 0.76),                  # the shoulder line
        (3.97, v["neck"] * 2.0, v["neck"] * 1.35, v["neck"] * 1.6),               # the neck's base: the trapezius slopes to it
        (4.32, v["neck"], v["neck"] * 0.95, v["neck"] * 0.95),                     # the neck's top, inside the head
    ]
    K_ARM = 6        # the armpit ring's index: the arm holes span rings 6..8, columns 2..4 (left) and 8..10 (right)
    R = []
    for k, (z, hw, f, b) in enumerate(rows):
        def wk(i, z=z, k=k):
            w = dict(torso_w(z))
            if k == len(rows) - 1: w = W(UpperTorso=0.45, Head=0.55)
            if k == 0:   # the crotch ring: the legs pull on it
                side = "Left" if 0 < i < 6 else "Right" if i > 6 else None
                w = W(LowerTorso=0.62, **{side + "UpperLeg": 0.38}) if side else W(LowerTorso=0.7, LeftUpperLeg=0.15, RightUpperLeg=0.15)
            if K_ARM <= k <= K_ARM + 2 and i in (2, 3, 4, 8, 9, 10):
                side = "Left" if i < 6 else "Right"
                arm = 0.18 if k == K_ARM else 0.3
                w = W(UpperTorso=1 - arm, **{side + "UpperArm": arm})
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
    crotch = B.vert(0, 0.02, 1.83, W(LowerTorso=0.4, LeftUpperLeg=0.3, RightUpperLeg=0.3))
    R0 = R[0]
    for s, sx, side in ((1, 1, "Left"), (-1, -1, "Right")):
        loop = [R0[0]] + ([R0[i] for i in range(1, 7)] if s > 0 else [R0[i] for i in range(11, 5, -1)]) + [crotch]
        x = J[side + "UpperLeg"][0]
        knee, ankle = J[side + "LowerLeg"][1], J[side + "Foot"][1]
        def lw(z):
            t = smooth(knee + 0.16, knee - 0.18, z); f = smooth(ankle + 0.07, ankle - 0.12, z)
            w = {side + "UpperLeg": (1 - t), side + "LowerLeg": t * (1 - f), side + "Foot": f}
            return {k: c for k, c in w.items() if c > 1e-4}
        th, kn, ca, an = v["thigh"], v["knee"], v["calf"], v["ank"]
        legrows = [  # (z, centre x offset outward, half-width, front, back, centre y)
            (1.62, -0.03, th, th * 0.95, th * 1.0, 0.0),
            (1.32, 0.0, lerp(th, kn, 0.45), th * 0.82, th * 0.86, 0.0),
            (1.17, -0.01, kn, kn * 1.05, kn * 0.92, 0.0),
            (0.98, -0.01, lerp(kn, ca, 0.6), ca * 0.92, ca * 1.08, 0.0),
            (0.66, 0.0, ca * 0.9, ca * 0.82, ca * 0.95, 0.02),
            (0.27, 0.0, an, an * 1.0, an * 1.0, 0.0),
        ]
        prev = loop
        for (z, dx, hw, f, b, cy) in legrows:
            ring = B.ring(x + sx * dx, cy, z, hw, f, b, N_LIMB, lw(z) if z > 1.4 else lw(z))
            if z > 1.4:   # the thigh's top ring: a little of the hip
                for vv in ring: B.w[vv] = W(LowerTorso=0.15, **{side + "UpperLeg": 0.85})
            B.bridge(prev, ring); prev = ring
        foot = {side + "Foot": 1.0}
        fw = an * 1.55
        r1 = B.ring(x + sx * 0.02, -0.1, 0.11, fw, 0.5, 0.26, N_LIMB, foot, p=2.4)   # the foot's top: long toward the toe
        r2 = B.ring(x + sx * 0.02, -0.1, 0.0, fw * 0.94, 0.47, 0.24, N_LIMB, foot, p=2.4)  # the sole's edge
        B.bridge(prev, r1); B.bridge(r1, r2); B.cap(r2)

    # Arms: each hole (8 torso verts) -> the shoulder's ball -> down the hanging arm -> the mitten hand.
    for s, sx, side in ((1, 1, "Left"), (-1, -1, "Right")):
        cols = (2, 3, 4) if s > 0 else (10, 9, 8)
        k = K_ARM
        hole = [R[k][cols[0]], R[k][cols[1]], R[k][cols[2]], R[k + 1][cols[2]], R[k + 2][cols[2]], R[k + 2][cols[1]], R[k + 2][cols[0]], R[k + 1][cols[0]]]
        ax = v["arm_x"] * sx
        elbow, wrist = J[side + "LowerArm"][1], J[side + "Hand"][1]
        UA, LA, HA = side + "UpperArm", side + "LowerArm", side + "Hand"
        def aw(z):
            t = smooth(elbow + 0.14, elbow - 0.14, z); h = smooth(wrist + 0.06, wrist - 0.1, z)
            w = {UA: 1 - t, LA: t * (1 - h), HA: h}
            return {k2: c for k2, c in w.items() if c > 1e-4}
        ua, fa, wr = v["ua"], v["fa"], v["wr"]
        # the ball: a ring tilted 50 degrees, out and down over the shoulder joint
        tilt = math.radians(68)
        nrm = Vector((sx * math.sin(tilt), 0, -math.cos(tilt)))
        u = Vector((math.cos(tilt), 0, math.sin(tilt))) * sx
        ball = B.ring(ax - sx * ua * 0.25, 0, 3.56, ua * 1.1, ua * 1.08, ua * 1.08, N_LIMB, W(UpperTorso=0.3, **{UA: 0.7}),
                      axis=(u, Vector((0, 1, 0)), nrm))
        B.bridge(hole, ball)
        armrows = [(3.26, ua * 1.0, 0.0), (3.13, lerp(ua, fa, 0.35), 0.0), (2.95, fa * 1.02, 0.0), (2.62, fa * 0.92, -0.01),
                   (2.33, wr, 0.0)]
        prev = ball
        for (z, r, cy) in armrows:
            ring = B.ring(ax, cy, z, r, r, r, N_LIMB, aw(z)); B.bridge(prev, ring); prev = ring
        hand = {HA: 1.0}
        palm = B.ring(ax, -0.01, 2.15, wr * 1.0, wr * 2.1, wr * 1.9, N_LIMB, hand)   # flat across the palm, wide fore-aft
        tips = B.ring(ax, -0.015, 2.0, wr * 0.85, wr * 1.85, wr * 1.6, N_LIMB, hand)
        B.bridge(prev, palm); B.bridge(palm, tips)
        B.fan(tips, (ax, -0.015, 1.92), hand)
    return B


TRI_BUDGET = 778   # today's body layer (V6_Body 520 + tee 144 + shorts 114): the world body is this or less


def apply_mod(ob, kind, **props):
    m = ob.modifiers.new(kind, kind)
    for k, val in props.items(): setattr(m, k, val)
    with bpy.context.temp_override(object=ob, active_object=ob):
        bpy.ops.object.modifier_apply(modifier=m.name)


def ntris(ob): return sum(len(p.vertices) - 2 for p in ob.data.polygons)


def refine(cage):
    """The design bible's two versions: the high-def is the cage subdivided twice (close-ups: the creator), the world body
    is the high-def decimated to the budget (symmetric, weights carried through both steps)."""
    hd = cage.copy(); hd.data = cage.data.copy(); hd.name = "R15_Body_HD"; bpy.context.collection.objects.link(hd)
    apply_mod(hd, "SUBSURF", levels=2, render_levels=2)
    lo = None
    ratio = TRI_BUDGET / ntris(hd)
    for _ in range(8):
        if lo: bpy.data.objects.remove(lo, do_unlink=True)
        lo = hd.copy(); lo.data = hd.data.copy(); lo.name = "R15_Body"; bpy.context.collection.objects.link(lo)
        apply_mod(lo, "DECIMATE", ratio=ratio, use_symmetry=True, symmetry_axis="X")
        if ntris(lo) <= TRI_BUDGET: break
        ratio *= TRI_BUDGET / ntris(lo) * 0.995
    for ob in (hd, lo):
        for f in ob.data.polygons: f.use_smooth = True
    return hd, lo


def make_object(B, name):
    me = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(B.bm, faces=B.bm.faces)
    for vv in B.bm.verts: vv.co = vv.co * STUD
    verts = list(B.bm.verts)
    weights = [B.w[vv] for vv in verts]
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
ATTACH = {   # Roblox attachment -> (bone, position in studs, glTF axes; None: computed per variant)
    "RootAttachment": "Root", "WaistCenterAttachment": "LowerTorso", "WaistFrontAttachment": "LowerTorso",
    "WaistBackAttachment": "LowerTorso", "BodyFrontAttachment": "UpperTorso", "BodyBackAttachment": "UpperTorso",
    "NeckAttachment": "UpperTorso", "LeftCollarAttachment": "UpperTorso", "RightCollarAttachment": "UpperTorso",
    "LeftShoulderAttachment": "LeftUpperArm", "RightShoulderAttachment": "RightUpperArm",
    "LeftGripAttachment": "LeftHand", "RightGripAttachment": "RightHand",
    "HairAttachment": "Head", "HatAttachment": "Head", "FaceFrontAttachment": "Head", "FaceCenterAttachment": "Head",
}


def attachments(v, J, head_dy):
    """Where each attachment sits on this body (studs, glTF): Roblox's points moved onto our surfaces."""
    a = {}
    hip = J["LowerTorso"][1]
    a["RootAttachment"] = [0, hip, 0]
    a["WaistCenterAttachment"] = [0, hip, 0]
    a["WaistFrontAttachment"] = [0, hip, v["hip_d"]]
    a["WaistBackAttachment"] = [0, hip, -v["butt"]]
    a["BodyFrontAttachment"] = [0, 3.0, lerp(v["waist_d"], v["chest_d"], 0.7)]
    a["BodyBackAttachment"] = [0, 3.0, -lerp(v["waist_d"], v["back_d"], 0.75)]
    a["NeckAttachment"] = list(J["Head"])
    for s, sx in (("Left", 1), ("Right", -1)):
        a[s + "CollarAttachment"] = [sx * v["sh"] * 0.97, 3.83, 0]
        a[s + "ShoulderAttachment"] = [sx * v["arm_x"], 3.66 + v["ua"] * 0.9, 0]
        a[s + "GripAttachment"] = [sx * v["arm_x"], 2.0, 0]    # Roblox's grip: the hand's centre at its bottom
    hair = SKULL["anchors"]["hair_att"]["p"]
    top = [hair[0] / STUD, hair[1] / STUD + head_dy, hair[2] / STUD]
    a["HairAttachment"] = a["HatAttachment"] = top
    c = CLASSIC_Y / STUD + head_dy
    a["FaceCenterAttachment"] = [0, c, 0]
    a["FaceFrontAttachment"] = [0, c, 0.6]
    return a


def build_rig(J, name="CharacterRig"):
    arm = bpy.data.armatures.new(name)
    ob = bpy.data.objects.new(name, arm)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode="EDIT")
    eb = {}
    for n, d in REF["joints"].items():   # Root, HumanoidRootNode, then parents before children (the FBX's order)
        b = arm.edit_bones.new(n)
        b.head = to_bl(J[n]); b.tail = b.head + Vector((0, 0, 0.12 * STUD)); b.roll = 0
        if d["parent"]: b.parent = eb[d["parent"]]
        eb[n] = b
    bpy.ops.object.mode_set(mode="OBJECT")
    return ob


def add_empties(rig, A, suffix="Attachment", k=STUD):
    """An empty per attachment, parented to its bone, at its point (identity orientation: the joint frames are the world's)."""
    out = []
    for n, bone in ATTACH.items():
        e = bpy.data.objects.new(n.replace("Attachment", suffix), None)
        e.empty_display_size = 0.03
        bpy.context.collection.objects.link(e)
        e.parent = rig; e.parent_type = "BONE"; e.parent_bone = bone
        bpy.context.view_layer.update()
        e.matrix_world = Matrix.Translation(to_bl(A[n], k)) @ Matrix.Scale(1 / rig.scale.x, 4) if rig.scale.x != 1 else Matrix.Translation(to_bl(A[n], k))
        out.append(e)
    return out


def import_head(dy_m):
    """Today's v8 head (face material and all), unskinned, moved up onto the R15 neck."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=SRC)
    new = [o for o in bpy.data.objects if o not in before]
    head = next(o for o in new if o.name.startswith("V8_Head"))
    for m in list(head.modifiers): head.modifiers.remove(m)
    head.parent = None
    head.vertex_groups.clear()
    head.data = head.data.copy()
    head.data.transform(Matrix.Translation((0, 0, dy_m)))
    head.matrix_world = Matrix.Identity(4)
    skin = next(o for o in new if o.name.startswith("V6_Body")).active_material
    for o in new:
        if o is not head: bpy.data.objects.remove(o, do_unlink=True)
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    return head, skin


def skin_to(ob, rig, groups=None):
    ob.parent = rig
    mod = ob.modifiers.new("Armature", "ARMATURE"); mod.object = rig
    if groups:
        for g, w in groups.items(): ob.vertex_groups.new(name=g).add(list(range(len(ob.data.vertices))), w, "REPLACE")


def build(variant):
    v = VARIANTS[variant]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    J = joints(v)
    head_dy = ROBLOX_HEAD_Y / 2 + FLOOR + v["lift"] - CLASSIC_Y / STUD   # studs: today's head -> the R15 head
    head, skin = import_head(head_dy * STUD)
    head.name = "R15_Head"
    rig = build_rig(J)
    B = build_mesh(v, J)
    nverts = len(B.bm.verts)
    cage = make_object(B, "R15_Cage")
    hd, body = refine(cage)
    for ob in (hd, body): ob.data.materials.append(skin); skin_to(ob, rig)
    bpy.data.objects.remove(cage, do_unlink=True)
    skin_to(head, rig, {"Head": 1.0})
    A = attachments(v, J, head_dy)
    add_empties(rig, A)
    tris, hd_tris = ntris(body), ntris(hd)
    nverts = len(body.data.vertices)
    os.makedirs(OUT, exist_ok=True)
    glb = os.path.join(OUT, f"r15_{variant}.glb")
    for path, hide in ((glb, hd), (glb[:-4] + "_hd.glb", body)):
        bpy.ops.object.select_all(action="SELECT")
        hide.select_set(False)
        bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_animations=False,
                                  export_skins=True, export_def_bones=False, export_yup=True, export_apply=False)
    top = max(vv.co.z for vv in head.data.vertices)
    chin = min(vv.co.z for vv in head.data.vertices)
    info = {"variant": variant, "body_tris": tris, "hd_tris": hd_tris, "body_verts": nverts, "height_m": round(top, 4), "heads_tall": round(top / (top - chin), 2),
            "joints_studs": {k: [round(x, 4) for x in p] for k, p in J.items()}, "attachments_studs": {k: [round(x, 4) for x in p] for k, p in A.items()},
            "head_dy_studs": round(head_dy, 4), "stud_m": STUD}
    json.dump(info, open(os.path.join(OUT, f"r15_{variant}.json"), "w"), indent=1)
    export_studio(variant, J, body, head, A)
    print("BUILT", variant, "tris", tris, "height", info["height_m"], "heads", info["heads_tall"])


# ------------------------------------------------------------------------------------------------ the Studio rig
def export_studio(variant, J, body, head, A):
    """The body as Roblox lays out an R15 character for its importer: 15 <Part>_Geo meshes, each still skinned across its
    joints (the seams don't open), the armature in studs (the file's numbers are studs, as in Roblox's R15 FBX), _Att
    empties, the origin at the hips (the floor 2 studs under). Our head is Head_Geo."""
    # Split the body by each vertex's strongest bone (a face goes where most of its corners go).
    names = [g.name for g in body.vertex_groups]
    owner = []
    for vv in body.data.vertices:
        best = max(vv.groups, key=lambda g: g.weight)
        owner.append(names[best.group])
    bpy.ops.object.select_all(action="DESELECT")
    parts = {}
    for part in [n for n in REF["parts"] if n != "Head"]:
        ob = body.copy(); ob.data = body.data.copy(); ob.name = part + "_Geo"
        bpy.context.collection.objects.link(ob)
        bm = bmesh.new(); bm.from_mesh(ob.data)
        bm.verts.ensure_lookup_table()
        drop = [f for f in bm.faces if max(set(owner[x.index] for x in f.verts), key=[owner[x.index] for x in f.verts].count) != part]
        bmesh.ops.delete(bm, geom=drop, context="FACES")
        bmesh.ops.delete(bm, geom=[x for x in bm.verts if not x.link_faces], context="VERTS")
        bm.to_mesh(ob.data); bm.free()
        parts[part] = ob
    hg = head.copy(); hg.data = head.data.copy(); hg.name = "Head_Geo"; bpy.context.collection.objects.link(hg)
    parts["Head"] = hg
    # Studs: Blender metres = studs / 100, so the FBX (in cm) holds studs, as Roblox's own does.
    k = 0.01 / STUD
    studio_rig = build_rig({n: [p[0], p[1] - FLOOR, p[2]] for n, p in J.items()}, "Armature")
    studio_rig.scale = (k, k, k)
    for ob in parts.values():
        ob.data.transform(Matrix.Translation((0, 0, -FLOOR * STUD)))
        ob.parent = studio_rig
        ob.matrix_parent_inverse.identity()
        for m in ob.modifiers: m.object = studio_rig
    bpy.context.view_layer.update()
    atts = add_empties(studio_rig, {n: [p[0], p[1] - FLOOR, p[2]] for n, p in A.items()}, "_Att", 0.01)
    bpy.ops.object.select_all(action="DESELECT")
    for ob in [studio_rig, *parts.values(), *atts]: ob.select_set(True)
    fbx = os.path.join(OUT, f"r15_{variant}.fbx")
    bpy.ops.export_scene.fbx(filepath=fbx, use_selection=True, add_leaf_bones=False, bake_anim=False, object_types={"ARMATURE", "MESH", "EMPTY"},
                             primary_bone_axis="Y", secondary_bone_axis="X", axis_forward="-Z", axis_up="Y", path_mode="COPY", embed_textures=True)
    for ob in [studio_rig, *parts.values(), *atts]:
        bpy.data.objects.remove(ob, do_unlink=True)


if __name__ == "__main__":
    arg = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "all"
    for name in (VARIANTS if arg == "all" else [arg]):
        build(name)
