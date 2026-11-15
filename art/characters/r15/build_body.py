"""The R15 body, round 4 (ledger rows 336 and 337; David 2026-11-14, on his mannequin reference
art/characters/r15/refs/david-2026-11-14-mannequin.png: "use this as reference and use blender and properly fucking design
it, the head needs to still be big, make neck visible and make legs thicker, make head bigger").

  Blender -b --factory-startup -P art/characters/r15/build_body.py -- [girl|boy|all] [heads=<n>] [neck=<m>] [tag=<name>]

Writes, per body, into art/characters/r15/out/:
  r15_<body>.glb          the game body: the rig, the skinned world body (778 tris or fewer), our head (v8, face) on Head
  r15_<body>_hd.glb       the close-up body (the cage subdivided twice), same rig and head
  r15_<body>_dressed.glb  the world body wearing the base layer (tee and shorts, the skin under them cut) and the default hair
  r15_<body>_preview.glb  the world body with the default hair, for the in-world harness (/student/dashboard?r15=1)
  r15_<body>.fbx          the Studio rig: Roblox's 15 <Part>_Geo pieces (still skinned across the joints), its Advanced R15
                          bone names and tree, _Att attachments, in studs, the origin at the hips
  r15_<body>.json         the joints, attachments, head size and counts
With tag=<name>, only r15_<body>_<name>_preview.glb (and its _hd twin) is written: heads=<n> builds the same body under a
head that makes it n heads tall (the head-size strip); neck=<m> adds m metres to the neck (the neck stills).

The body is box-modelled, not lofted: a low-poly cage whose vertices are placed one by one on the forms of David's
mannequin (the chest plate and the lower pec edge, the deltoid caps, the clavicles and a neck that shows, the ribcage into
a defined waist, the pelvis "V", full thighs to the knee, a curved calf, a slim ankle, an upper arm, elbow and tapering
forearm, a palm with a thumb and a finger block, shaped feet), with edge loops that follow the anatomy and creases on the
form lines, then subdivided. The boy is the mannequin's build (TORSO, ARM, LEG, HAND, FOOT, in metres at his size); the
girl is the same design scaled region by region (BODIES: a smaller, slender top, a defined waist, fuller hips and thighs).

Licence (art/characters/r15/README.md): nothing comes from Roblox's rig files. The shapes are modelled by eye on David's
image. Joint names, the Advanced R15 tree and the attachment names come from Roblox's public character specification.
Every bone points up with roll 0, so every joint's glTF rest rotation is identity: a Roblox Pose.CFrame (a Motor6D or
Bone Transform) is the bone's local rotation (web/scripts/roblox-anim.mjs).
"""
import bpy, bmesh, json, math, os, sys
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
SKULL = json.load(open(os.path.join(HERE, "..", "skull", "skull.json")))
SRC = os.path.join(HERE, "..", "base", "v8_clips.glb")   # today's character (unpacked): the head, its face, the materials
HAIR = os.path.join(HERE, "..", "hair", "full", "hair_bob_pigtail.glb")   # the engine's default hairstyle

# ------------------------------------------------------------------------------------------------ sizes
HEADS = 4.5                    # the girl is 4.5 heads tall (round 4: "the head needs to still be big ... make head bigger")
HEAD_M = 1.5 / HEADS           # 0.333 m chin to top; the boy wears the same head (one head, its faces and hairs fit both)
BOY_CHIN = 1.55 - HEAD_M       # the design tables below are the boy at 1.55 m: everything under his chin
RTHRO_HIP = 0.86 * 1.506 + 0.90 * 1.506 + 0.24 * 1.267   # studs from the floor to the hips on Rthro Normal's legs (DevForum spec)
# A stud on our body: our hip height over Rthro Normal's, so a Studio animation's root moves scale with our legs.

# ------------------------------------------------------------------------------------------------ the boy's design (metres)
# Blender axes: z up, the face toward -y, the character's left is +x. Each torso loop is its left half, 9 points from the
# front centre (p0) round the side (p4) to the back centre (p8), each (x, y, z); the right half mirrors p1..p7.
# The loops follow the anatomy, not the horizontal: the pelvis line drops to the front, the clavicles rise to the neck.
TORSO = [
    ("crotch", [(0, -.054, .538), (.045, -.066, .540), (.095, -.063, .548), (.136, -.036, .556), (.150, .004, .56),
                (.140, .048, .555), (.102, .076, .545), (.046, .074, .538), (0, .054, .54)]),        # the gluteal fold
    ("hip", [(0, -.066, .556), (.052, -.074, .568), (.103, -.068, .600), (.143, -.040, .626), (.157, .005, .636),
             (.148, .058, .636), (.111, .108, .630), (.054, .115, .624), (0, .094, .620)]),         # trochanters, glutes
    ("pelvis_v", [(0, -.080, .578), (.052, -.087, .626), (.099, -.079, .672), (.134, -.049, .706), (.145, .000, .722),
                  (.136, .048, .732), (.101, .086, .728), (.050, .091, .722), (0, .078, .720)]),     # the "V": a ridge, creased
    ("belly", [(0, -.084, .700), (.050, -.085, .712), (.098, -.072, .742), (.127, -.043, .767), (.133, .000, .776),
               (.126, .043, .776), (.094, .068, .772), (.047, .068, .772), (0, .055, .772)]),       # the lumbar curve behind
    ("waist", [(0, -.086, .792), (.048, -.085, .797), (.091, -.069, .807), (.118, -.040, .816), (.124, .000, .820),
               (.119, .041, .820), (.089, .067, .820), (.045, .069, .820), (0, .056, .820)]),       # the narrowest
    ("ribs", [(0, -.093, .866), (.050, -.095, .869), (.097, -.080, .873), (.127, -.048, .879), (.136, .000, .881),
              (.131, .050, .881), (.100, .081, .881), (.050, .087, .881), (0, .077, .881)]),       # the ribcage flares
    ("under_pec", [(0, -.093, .913), (.050, -.097, .906), (.100, -.089, .914), (.133, -.058, .930), (.142, .000, .926),
                   (.137, .058, .926), (.110, .092, .926), (.056, .098, .926), (0, .087, .926)]),   # the lower pec edge: creased
    ("pec", [(0, -.114, .955), (.052, -.126, .958), (.104, -.116, .963), (.148, -.080, .970), (.148, .000, .958),
             (.142, .066, .966), (.118, .100, .966), (.060, .106, .966), (0, .096, .966)]),        # armpit: the hole's bottom
    ("chest", [(0, -.115, 1.022), (.053, -.126, 1.022), (.108, -.115, 1.024), (.160, -.076, 1.034), None,
               (.154, .070, 1.030), (.124, .105, 1.024), (.062, .111, 1.022), (0, .101, 1.022)],),   # p4 is the arm hole
    ("clavicle", [(0, -.064, 1.128), (.046, -.074, 1.118), (.104, -.074, 1.115), (.174, -.056, 1.124), (.200, .000, 1.126),
                  (.176, .058, 1.122), (.108, .082, 1.125), (.052, .080, 1.145), (0, .073, 1.152)]),  # the shoulder line: square
    ("neck_base", [(0, -.046, 1.150), (.032, -.040, 1.153), (.050, -.024, 1.160), (.056, -.002, 1.166), (.056, .016, 1.172),
                   (.053, .036, 1.178), (.042, .052, 1.182), (.022, .060, 1.184), (0, .062, 1.184)]),
    ("neck_mid", [(0, -.044, 1.196), (.030, -.038, 1.198), (.046, -.022, 1.202), (.051, -.002, 1.206), (.051, .016, 1.210),
                  (.048, .034, 1.213), (.038, .048, 1.215), (.020, .055, 1.216), (0, .057, 1.216)]),
    ("neck_top", [(0, -.040, 1.262), (.028, -.035, 1.262), (.044, -.020, 1.262), (.049, -.002, 1.262), (.049, .016, 1.262),
                  (.046, .033, 1.262), (.036, .046, 1.262), (.019, .053, 1.262), (0, .055, 1.262)]),   # inside the head
]
K = {name: i for i, (name, _) in enumerate(TORSO)}
CREASE = {"under_pec": 0.7, "pelvis_v": 0.7, "clavicle": 0.3}   # the form lines (front half), and the arm hole (below)
HOLE_CREASE = 0.65

# Joints (the boy, metres, Blender axes). Arms hang a few degrees out, clear of the lats and the hips.
JOINTS = dict(hip=.600, waist=.800, spine=.880, chest=.970, neck=1.150, shoulder=(.201, 1.076), elbow=(.222, .795),
              wrist=(.229, .585), leg=(.080, .600), knee=(.083, .290), ankle=(.083, .072), toe_y=-.090)

# Arm rings: (z, radii at 0 front, 45, 90 lateral, 135, 180 back, 225, 270 medial, 315), centred on the arm's line.
ARM = [
    (1.00, (.064, .075, .085, .074, .064, .054, .046, .054)),     # the deltoid at its widest: a cap     # the deltoid at its widest
    (.938, (.050, .050, .044, .049, .053, .047, .044, .046)),     # its insertion: the pinch under the cap
    (.875, (.053, .048, .045, .048, .053, .047, .043, .048)),     # biceps in front, triceps behind
    (.825, (.044, .043, .040, .041, .046, .043, .041, .043)),
    (.795, (.039, .040, .041, .044, .046, .043, .043, .039)),     # the elbow: the point behind, the knob inside
    (.740, (.044, .049, .048, .043, .040, .041, .042, .043)),     # the forearm's top, full on the thumb side
    (.668, (.038, .040, .038, .036, .035, .035, .035, .037)),
    (.597, (.029, .027, .023, .026, .028, .026, .022, .025)),     # the wrist: deep front to back, thin across
]
# The hand hangs with its palm to the thigh: rings across it, (z below the wrist, front-back half, across half, inward shift).
HAND = [(.025, .043, .027, .000), (.058, .050, .028, .002), (.088, .049, .027, .004),     # the palm, to the knuckles
        (.100, .046, .022, .010), (.128, .044, .021, .019), (.152, .037, .018, .030)]     # the finger block: a step down     # the finger block, curling in
THUMB = dict(dir=(-.34, -.74, -.58), r=(.017, .015), len=(.022, .050, .070))   # forward and out: apart from the fingers
# Leg rings: (z, centre x, centre y, radii at 0 front, 45, 90 lateral, 135, 180 back, 225, 270 medial, 315).
LEG = [
    (.500, .079, .002, (.071, .074, .077, .075, .075, .070, .064, .067)),   # the thigh's top: full
    (.420, .080, -.006, (.068, .070, .066, .063, .062, .060, .058, .065)),  # bowed forward
    (.350, .082, -.005, (.056, .055, .052, .050, .051, .052, .057, .058)),   # the inner teardrop over the knee
    (.292, .083, -.003, (.050, .049, .048, .047, .046, .048, .050, .050)),   # the knee: no pinch
    (.252, .083, .003, (.044, .048, .051, .055, .057, .057, .053, .045)),   # the calf starts right under it
    (.212, .083, .009, (.039, .047, .052, .059, .063, .062, .055, .042)),   # the calf at its widest
    (.162, .083, .009, (.034, .039, .042, .046, .048, .049, .045, .036)),
    (.122, .083, .008, (.029, .031, .032, .033, .035, .034, .032, .029)),
    (.090, .083, .008, (.026, .026, .027, .028, .030, .028, .027, .026)),   # the slim ankle, clear of the foot
]
# The foot, box-modelled: its 10 outline points (across: -1 inner, 1 outer; along: -1 heel, 1 toe), one for each leg
# loop vertex in order (front-inner round the outside to the heel and back up the inner side), and three rings on them:
# the instep (the plane rising to the ankle), the top edge of the block, and the sole's edge (creased flat).
FOOT_UV = [(-.92, .99), (-.30, 1.0), (.36, 1.0), (.94, .97), (1.0, .15), (.88, -.80), (.28, -1.0), (-.32, -1.0),
           (-.88, -.80), (-1.0, .10)]
FOOT = dict(heel=.052, toe=-.152, half=.044, out=.004,
            rings=[(.60, .45, .078, .062, .3), (1.0, 1.0, .046, .034, .6), (1.0, 1.0, .004, .004, .9)])   # (across, along, z heel, z toe, crease)

# Each body: its height, and its widths against the boy's region by region: (boy z, across, front to back).
BODIES = {
    "boy": dict(height=1.55, neck=0.035, profile=[(0, 1, 1)], leg=dict(x=1, t=1), arm=1.0, hand=1.0, foot=1.0, crease={}),
    "girl": dict(height=1.5, neck=0.035,
                 profile=[(.55, 1.03, 1.02), (.63, 1.05, 1.02), (.73, .95, .95), (.82, .83, .92), (.88, .85, .92),
                          (.96, .83, .97), (1.09, .81, .92), (1.16, .86, .9)],
                 leg=dict(x=1.03, t=[(.5, 1.07), (.34, 1.0), (.2, 1.0), (.1, .92)], knee_in=.93, ankle_in=.95),
                 arm=0.84, hand=0.9, foot=0.92,
                 crease={"under_pec": 0.35, "pelvis_v": 0.6, "hole": 0.55}),   # her chest edge soft, not a line
}


def lerp(a, b, t): return a + (b - a) * t
def smooth(e0, e1, x):
    t = min(1.0, max(0.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)
def piece(pts, z):
    """Piecewise-linear in z through [(z, value...)], held flat past the ends."""
    if len(pts) == 1 or z <= pts[0][0]: return pts[0][1:]
    if z >= pts[-1][0]: return pts[-1][1:]
    for a, b in zip(pts, pts[1:]):
        if a[0] <= z <= b[0]:
            t = (z - a[0]) / (b[0] - a[0])
            return tuple(lerp(p, q, t) for p, q in zip(a[1:], b[1:]))
def ring8(radii, ang):
    """A radius at angle ang (degrees, 0 = front, 90 = lateral) from radii at every 45 degrees."""
    a = (ang % 360) / 45.0
    i = int(a) % 8
    return lerp(radii[i], radii[(i + 1) % 8], a - int(a))


class Body:
    """The cage: quads in metres (Blender axes), every vertex weighted, form lines creased."""

    def __init__(self):
        self.bm = bmesh.new()
        self.crease = self.bm.edges.layers.float.new("crease_edge")
        self.w = {}

    def vert(self, co, w):
        v = self.bm.verts.new(co); self.w[v] = w
        return v

    def quad(self, a, b, c, d): return self.bm.faces.new((a, b, c, d))

    def bridge(self, a, b):
        """Quads between two closed loops of equal length, matched by the offset and direction that pair them closest."""
        n, best = len(a), None
        for d in (1, -1):
            for off in range(n):
                cost = sum((a[i].co - b[(off + d * i) % n].co).length_squared for i in range(n))
                if best is None or cost < best[0]: best = (cost, d, off)
        _, d, off = best
        for i in range(n):
            self.quad(a[i], a[(i + 1) % n], b[(off + d * (i + 1)) % n], b[(off + d * i) % n])

    def cap8(self, r):
        """An 8-loop closed with three quads: a rounded tip once subdivided."""
        for q in ((0, 1, 2, 7), (2, 3, 6, 7), (3, 4, 5, 6)): self.quad(*(r[i] for i in q))

    def set_crease(self, a, b, c):
        e = self.bm.edges.get((a, b))
        if e: e[self.crease] = max(e[self.crease], c)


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


def numbers(name, heads=None, neck=0.0):
    """The body's scale (fz: its chin over the boy's), its joints (metres, Blender axes) and the head it wears."""
    spec = BODIES[name]
    chin = spec["height"] - HEAD_M
    neck = spec["neck"] + neck                       # metres added to the neck, inside the height: the body under it shortens
    fz = (chin - neck) / BOY_CHIN
    head_m = HEAD_M if heads is None else chin / (heads - 1)   # heads=: the same body under a bigger or smaller head
    prof = lambda z: piece([(p[0], p[1], p[2]) for p in spec["profile"]], z)
    J0 = JOINTS
    sx_ = lambda z: prof(z)[0]
    hip_half = TORSO[K["hip"]][1][4][0] * sx_(TORSO[K["hip"]][1][4][2])
    arm = spec["arm"]; hand = spec["hand"]
    # The arm's line: the shoulder moves with the shoulders; the elbow and wrist keep the hand clear of the hips.
    sh = (J0["shoulder"][0] * sx_(J0["shoulder"][1]), J0["shoulder"][1] * fz)
    clear = hip_half + HAND[1][2] * hand + 0.028
    el = (max(J0["elbow"][0] * sx_(J0["shoulder"][1]), clear - 0.006), J0["elbow"][1] * fz)
    wr = (max(J0["wrist"][0] * sx_(J0["shoulder"][1]), clear), J0["wrist"][1] * fz)
    lx = J0["leg"][0] * spec["leg"]["x"]
    H = dict(fz=fz, chin=chin, head_m=head_m, height=chin + head_m, neck_add=neck, hip=J0["hip"] * fz,
             waist=J0["waist"] * fz, spine=J0["spine"] * fz, chest=J0["chest"] * fz, neck=J0["neck"] * fz,
             shoulder=sh[1], elbow=el[1], wrist=wr[1], knee=J0["knee"][1] * fz, ankle=J0["ankle"][1] * fz,
             sh_x=sh[0], el_x=el[0], wr_x=wr[0], leg_x=lx, knee_x=J0["knee"][0] * spec["leg"]["x"] * spec["leg"].get("knee_in", 1),
             ankle_x=J0["ankle"][0] * spec["leg"]["x"] * spec["leg"].get("ankle_in", 1), toe_y=J0["toe_y"] * spec["foot"],
             hand=HAND[-1][0] * hand * fz + 0.012, arm=arm, hand_s=hand)
    return spec, prof, H


def build_mesh(name, spec, prof, H):
    B = Body()
    fz = H["fz"]
    W = lambda **k: k

    def tp(p, neck_lift):
        x, y, z = p
        ax, ay = prof(z)
        return Vector((x * ax, y * ay, z * fz + neck_lift))

    # -------------------------------------------------------------------------------- torso and neck: 16-vertex loops
    loops = []
    for li, (lname, half) in enumerate(TORSO):
        lift = H["neck_add"] * (1.0 if lname == "neck_top" else 0.5 if lname == "neck_mid" else 0.0)
        ring = []
        for i in range(16):
            j = i if i <= 8 else 16 - i
            p = half[j]
            if p is None: ring.append(None); continue
            co = tp(p, lift)
            if i > 8: co.x = -co.x
            side = "Left" if 0 < i < 8 else "Right" if i > 8 else None
            z = co.z
            w = spine_w(z, H)
            if lname == "crotch":
                w = W(LowerTorso=0.55, **{side + "UpperLeg": 0.45}) if side else W(LowerTorso=0.7, LeftUpperLeg=0.15, RightUpperLeg=0.15)
            elif lname == "hip" and side:
                leg = {1: .12, 2: .18, 3: .25, 4: .28, 5: .25, 6: .2, 7: .12}[j]
                w = {**{b: c * (1 - leg) for b, c in w.items()}, side + "UpperLeg": leg}
            elif lname in ("pec", "chest", "clavicle") and side and j in (2, 3, 4, 5, 6):
                arm, clav = {"pec": (.12, .2), "chest": (.22, .38), "clavicle": (.25, .4)}[lname] if j in (3, 4, 5) else \
                            ((0, .15) if lname == "chest" else (0, .3) if lname == "clavicle" else (0, 0))
                w = {**{b: c * (1 - arm - clav) for b, c in w.items()}, side + "UpperArm": arm, side + "Clavicle": clav}
                w = {b: c for b, c in w.items() if c > 1e-4}
            elif lname == "neck_base": w = W(Chest=0.8, Head=0.2)
            elif lname == "neck_mid": w = W(Chest=0.4, Head=0.6)
            elif lname == "neck_top": w = W(Head=1.0)
            ring.append(B.vert(co, w))
        loops.append(ring)
    pec, chest, clav = K["pec"], K["chest"], K["clavicle"]
    for li in range(len(loops) - 1):
        a, b = loops[li], loops[li + 1]
        for i in range(16):
            if li in (pec, chest) and i in (3, 4, 11, 12): continue           # the arm holes
            B.quad(a[i], a[(i + 1) % 16], b[(i + 1) % 16], b[i])
    B.bm.faces.new([v for v in loops[-1]])                                       # the neck's top, inside the head
    for lname, c in CREASE.items():
        r = loops[K[lname]]
        for i in (12, 13, 14, 15, 0, 1, 2, 3): B.set_crease(r[i], r[(i + 1) % 16], spec["crease"].get(lname, c))

    # -------------------------------------------------------------------------------- legs: 10-vertex loops
    crotch_v = B.vert(Vector((0, 0.0, 0.515 * fz)), W(LowerTorso=0.4, LeftUpperLeg=0.3, RightUpperLeg=0.3))
    L0 = loops[0]
    knee, ankle, hipz = H["knee"], H["ankle"], H["hip"]
    th_len, sh_len = hipz - knee, knee - ankle
    for sx, side in ((1, "Left"), (-1, "Right")):
        top = [L0[0]] + ([L0[i] for i in range(1, 8)] if sx > 0 else [L0[i] for i in range(15, 8, -1)]) + [L0[8], crotch_v]
        c0 = Vector((sx * LEG[0][1] * spec["leg"]["x"], LEG[0][2], 0))
        angs = []
        for v in top:   # each top vertex's angle round the leg: 0 front, 90 lateral
            d = v.co - c0
            angs.append(math.degrees(math.atan2(sx * d.x, -d.y)) % 360)

        def lw(z):
            t = smooth(knee + 0.2 * th_len, knee - 0.2 * sh_len, z); f = smooth(ankle + 0.06, ankle - 0.1, z)
            w = {side + "UpperLeg": (1 - t), side + "LowerLeg": t * (1 - f), side + "Foot": f}
            return {k2: c for k2, c in w.items() if c > 1e-4}

        def centre_x(z):   # the leg's line through its joints (the girl's knees a little in)
            if z >= knee: return lerp(H["knee_x"], H["leg_x"], (z - knee) / (hipz - knee))
            return lerp(H["ankle_x"], H["knee_x"], (z - ankle) / (knee - ankle))
        prev = top
        t_of = spec["leg"].get("t", 1)
        for j, (z0, cx0, cy, radii) in enumerate(LEG):
            z = z0 * fz
            t = t_of if isinstance(t_of, (int, float)) else piece(t_of, z0)[0]
            cx = centre_x(z) + (cx0 - JOINTS["leg"][0] if j == 0 else 0) * sx
            ring = []
            for a in angs:
                r = ring8(radii, a) * t
                ra = math.radians(a)
                ring.append(B.vert(Vector((sx * (cx + r * math.sin(ra)), cy - r * math.cos(ra), z)),
                                   W(LowerTorso=0.15, **{side + "UpperLeg": 0.85}) if j == 0 else lw(z)))
            B.bridge(prev, ring); prev = ring
        # The foot: each loop is the block's outline (FOOT_UV) at its height; the instep loop is drawn in and
        # sloped, so the top of the foot rises as a plane to the ankle; the sole is flat, its edge creased.
        fs = spec["foot"]
        toe_y = H["toe_y"]
        heel, toe, half = FOOT["heel"] * fs, FOOT["toe"] * fs, FOOT["half"] * fs
        cx, cy = sx * (H["ankle_x"] + FOOT["out"]), (heel + toe) / 2

        def fw(y):
            t = smooth(toe_y + 0.02, toe_y - 0.03, y)
            return {k2: c for k2, c in ((side + "Foot", 1 - t), (side + "ToeBase", t)) if c > 1e-4}
        for k, (ka, kl, zh, zt, cr) in enumerate(FOOT["rings"]):
            ring = []
            for u, v in FOOT_UV:
                y = cy + (heel - toe) / 2 * (-v) * kl if v > 0 else cy + (heel - cy) * (-v) * (1 if k else 0.85)
                if k == 0 and v > 0: y = LEG[-1][2] - 0.05 * fs * v     # the instep reaches only part way to the toes
                if k == 0 and v <= 0: y = LEG[-1][2] + (heel - LEG[-1][2]) * (-v) * 0.85
                zz = lerp(zh, zt, (v + 1) / 2) * fz
                ring.append(B.vert(Vector((cx + sx * u * half * ka, y, zz)), lw(zz) if k == 0 else fw(y)))
            B.bridge(prev, ring); prev = ring
            for i in range(10): B.set_crease(ring[i], ring[(i + 1) % 10], cr)
        B.bm.faces.new(prev)   # the sole

    # -------------------------------------------------------------------------------- arms: 8-vertex loops from the holes
    for sx, side in ((1, "Left"), (-1, "Right")):
        a, b, c = (3, 4, 5) if sx > 0 else (13, 12, 11)
        Lp, Lc, Lk = loops[pec], loops[chest], loops[clav]
        hole = [Lp[a], Lp[b], Lp[c], Lc[c], Lk[c], Lk[b], Lk[a], Lc[a]]
        # The deltoid's cap: the hole is creased all round for its shape, but only its front edge (armpit up to the
        # shoulder) is a hard line, where the cap meets the chest plate; a hard ring all round boxed the shoulder in.
        for i in range(8): B.set_crease(hole[i], hole[(i + 1) % 8], 0.42)
        for i in (6, 7): B.set_crease(hole[i], hole[(i + 1) % 8], spec["crease"].get("hole", HOLE_CREASE))
        UA, LA, HA, CL = side + "UpperArm", side + "LowerArm", side + "Hand", side + "Clavicle"
        shz, elz, wrz = H["shoulder"], H["elbow"], H["wrist"]

        def ax_x(z):
            if z >= elz: return lerp(H["el_x"], H["sh_x"], (z - elz) / (shz - elz))
            return lerp(H["wr_x"], H["el_x"], (z - wrz) / (elz - wrz))

        def aw(z):
            t = smooth(elz + 0.05, elz - 0.05, z); hh = smooth(wrz + 0.03, wrz - 0.02, z)
            w = {UA: 1 - t, LA: t * (1 - hh), HA: hh}
            return {k2: c for k2, c in w.items() if c > 1e-4}
        # The shoulder's ball: a ring standing out of the hole, its top over the acromion, so the deltoid caps the shoulder.
        hc = sum((v.co for v in hole), Vector()) / 8
        tilt = math.radians(64)
        n_ = Vector((sx * math.sin(tilt), 0, -math.cos(tilt)))
        u_ = Vector((sx * math.cos(tilt), 0, math.sin(tilt)))
        bc = Vector((hc.x + sx * 0.052 * spec["arm"], 0.0, hc.z + 0.016))
        ball = [B.vert(bc + u_ * (0.064 * spec["arm"] * math.cos(math.tau * i / 8)) + Vector((0, -0.058 * spec["arm"] * math.sin(math.tau * i / 8), 0)),
                       W(**{CL: 0.3, UA: 0.7})) for i in range(8)]
        B.bridge(hole, ball)
        prev = ball
        for z0, radii in ARM:
            z = z0 * fz
            ring = []
            for i in range(8):
                ang = 45 * i; ra = math.radians(ang); r = radii[i] * spec["arm"]
                ring.append(B.vert(Vector((sx * (ax_x(z) + r * math.sin(ra)), -r * math.cos(ra), z)), aw(z)))
            B.bridge(prev, ring); prev = ring
        # The hand: a palm (it faces the thigh), a thumb from its front edge, a finger block that curls in.
        hs, hand = spec["hand"], {HA: 1.0}
        rings = []
        for dz, fy, fx, inn in HAND:
            z = wrz - dz * hs * fz
            cx = sx * (H["wr_x"] - inn * hs)
            ring = []
            for i in range(8):
                ra = math.radians(45 * i)
                d = Vector((math.sin(ra), -math.cos(ra)))
                lo, hi = 0.0, 0.1
                for _ in range(30):
                    m = (lo + hi) / 2
                    if abs(d.x * m / (fx * hs)) ** 2.6 + abs(d.y * m / (fy * hs)) ** 2.6 < 1: lo = m
                    else: hi = m
                ring.append(B.vert(Vector((cx + sx * d.x * lo, d.y * lo, z)), hand))
            rings.append(ring)
        B.bridge(prev, rings[0])
        ti = 7   # the palm's front edge on the body's side: the thumb's quad (between rings 0 and 1)
        for k, (r0, r1) in enumerate(zip(rings, rings[1:])):
            for i in range(8):
                if k == 0 and i == ti: continue
                B.quad(r0[i], r0[(i + 1) % 8], r1[(i + 1) % 8], r1[i])
        B.cap8(rings[-1])
        r0, r1 = rings[0], rings[1]
        th = [r0[ti], r0[0], r1[0], r1[ti]]
        c = sum((x.co for x in th), Vector()) / 4
        d = Vector((sx * THUMB["dir"][0], THUMB["dir"][1], THUMB["dir"][2])).normalized()
        tu = d.cross(Vector((0, 0, 1))).normalized(); tv = d.cross(tu).normalized()
        prev = th
        for k, L in enumerate(THUMB["len"]):
            r = (THUMB["r"][0] if k == 0 else THUMB["r"][1]) * hs * (0.8 if k == 2 else 1.0)
            cc = c + d * L * hs
            ring = [B.vert(cc + (tu * math.cos(math.tau * i / 4 + math.pi / 4) + tv * math.sin(math.tau * i / 4 + math.pi / 4)) * r, hand) for i in range(4)]
            B.bridge(prev, ring); prev = ring
        B.bm.faces.new(prev)
    return B


TREE = [("Root", None), ("HumanoidRootNode", "Root"), ("LowerTorso", "HumanoidRootNode"), ("UpperTorso", "LowerTorso"),
        ("Spine", "UpperTorso"), ("Chest", "Spine"), ("Head", "Chest")]
for _s in ("Left", "Right"):
    TREE += [(_s + "Clavicle", "Chest"), (_s + "UpperArm", _s + "Clavicle"), (_s + "LowerArm", _s + "UpperArm"), (_s + "Hand", _s + "LowerArm")]
for _s in ("Left", "Right"):
    TREE += [(_s + "UpperLeg", "LowerTorso"), (_s + "LowerLeg", _s + "UpperLeg"), (_s + "Foot", _s + "LowerLeg"), (_s + "ToeBase", _s + "Foot")]
PART_OF = {"Spine": "UpperTorso", "Chest": "UpperTorso", "LeftClavicle": "UpperTorso", "RightClavicle": "UpperTorso",
           "LeftToeBase": "LeftFoot", "RightToeBase": "RightFoot", "Root": "LowerTorso", "HumanoidRootNode": "LowerTorso"}
PARTS = ["Head", "UpperTorso", "LowerTorso"] + [s + p for s in ("Left", "Right") for p in ("UpperArm", "LowerArm", "Hand", "UpperLeg", "LowerLeg", "Foot")]


LINE = 0.5         # a creased edge at or over this is a hard form line (the pec edge, the pelvis "V", the deltoids, the soles)
TRI_BUDGET = 778   # today's body layer (V6_Body 520 + tee 144 + shorts 114): the world body is this or less


def apply_mod(ob, kind, **props):
    m = ob.modifiers.new(kind, kind)
    for kk, val in props.items(): setattr(m, kk, val)
    with bpy.context.temp_override(object=ob, active_object=ob):
        bpy.ops.object.modifier_apply(modifier=m.name)


def ntris(ob): return sum(len(p.vertices) - 2 for p in ob.data.polygons)


def refine(cage):
    """The design bible's two versions. The high-def is the cage subdivided twice (close-ups: the creator). The world body
    is the cage itself with every vertex moved onto the smooth surface the high-def shows (the subdivision's limit), then
    reduced to the budget: it keeps the cage's designed loops (the pec edge, the pelvis line, the deltoids) where
    decimating the high-def scattered them. Weights carry through every step."""
    mid = cage.copy(); mid.data = cage.data.copy(); mid.name = "R15_Body_Mid"; bpy.context.collection.objects.link(mid)
    apply_mod(mid, "SUBSURF", levels=1, render_levels=1)   # the base layer's source (base_layer)
    hd = cage.copy(); hd.data = cage.data.copy(); hd.name = "R15_Body_HD"; bpy.context.collection.objects.link(hd)
    apply_mod(hd, "SUBSURF", levels=2, render_levels=2)
    lim = cage.copy(); lim.data = cage.data.copy(); bpy.context.collection.objects.link(lim)
    apply_mod(lim, "SUBSURF", levels=1, render_levels=1, use_limit_surface=True)
    src = cage.copy(); src.data = cage.data.copy(); src.name = "R15_Body_Src"; bpy.context.collection.objects.link(src)
    for v in src.data.vertices: v.co = lim.data.vertices[v.index].co   # subdivision keeps the cage's vertices first
    lim_co = [v.co.copy() for v in src.data.vertices]
    bpy.data.objects.remove(lim, do_unlink=True)
    bm = bmesh.new(); bm.from_mesh(src.data)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])   # the ngon caps (sole, neck top) as triangles
    bm.to_mesh(src.data); bm.free()
    # The hands and feet keep their shape at the budget (round 2b: the thumb and toes read at the play camera).
    # The form lines (the creased loops) are kept through the reduction and shaded as hard edges on the world body: at
    # 778 triangles, smooth normals would wash them out; hard, they read as the mannequin's seams do.
    cr = cage.data.attributes.get("crease_edge")
    line, line_edges = set(), []
    if cr:
        for e in cage.data.edges:
            if cr.data[e.index].value >= LINE: line.update(e.vertices); line_edges.append(tuple(e.vertices))
    names = [g.name for g in src.vertex_groups]
    keep = src.vertex_groups.new(name="_keep")
    on_line = src.vertex_groups.new(name="_line")
    for v in src.data.vertices:
        top = names[max(v.groups, key=lambda g: g.weight).group]
        neck = any(names[g.group] == "Head" for g in v.groups)   # the neck shows between the hair and the shoulders: keep it clean
        keep.add([v.index], 0.15 if v.index in line else 0.3 if neck or top.endswith(("Hand", "Foot", "ToeBase")) else 1.0, "REPLACE")
        if v.index in line: on_line.add([v.index], 1.0, "REPLACE")
    lo, ratio = None, TRI_BUDGET / ntris(src)
    for _ in range(12):
        if lo: bpy.data.objects.remove(lo, do_unlink=True)
        lo = src.copy(); lo.data = src.data.copy(); lo.name = "R15_Body"; bpy.context.collection.objects.link(lo)
        if ratio < 1: apply_mod(lo, "DECIMATE", ratio=ratio, use_symmetry=True, symmetry_axis="X", vertex_group="_keep", vertex_group_factor=2.0)
        if ntris(lo) <= TRI_BUDGET: break
        ratio *= TRI_BUDGET / ntris(lo) * 0.995
    print("WORLD from", ntris(src), "tris to", ntris(lo))
    bpy.data.objects.remove(src, do_unlink=True)
    gi = lo.vertex_groups["_line"].index
    lined = set(v.index for v in lo.data.vertices if any(g.group == gi for g in v.groups))
    # Two line vertices joined across a face (the reduction makes such edges) are not a line: an edge is hard only
    # where its middle lies on one of the cage's creased edges (round 4b: the patch on the shoulder).
    segs = [(lim_co[a], lim_co[b]) for a, b in line_edges]

    def on_line(p):
        for a, b in segs:
            ab = b - a; t = max(0.0, min(1.0, (p - a).dot(ab) / max(ab.length_squared, 1e-12)))
            if (a + ab * t - p).length < 0.003: return True
        return False
    sharp = lo.data.attributes.get("sharp_edge") or lo.data.attributes.new("sharp_edge", "BOOLEAN", "EDGE")
    for e in lo.data.edges:
        a, b = e.vertices
        sharp.data[e.index].value = a in lined and b in lined and on_line((lo.data.vertices[a].co + lo.data.vertices[b].co) / 2)
    for g in ("_keep", "_line"): lo.vertex_groups.remove(lo.vertex_groups[g])
    # The close-up body's form lines: the subdivided creased loops, hard as on the world body (one design at both sizes).
    hc = hd.data.attributes.get("crease_edge")
    print("HD crease", bool(hc))
    if hc:
        sh = hd.data.attributes.get("sharp_edge") or hd.data.attributes.new("sharp_edge", "BOOLEAN", "EDGE")
        for e in hd.data.edges: sh.data[e.index].value = hc.data[e.index].value >= LINE * 0.999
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


def to_bl(p, k): return Vector((p[0] * k, -p[2] * k, p[1] * k))   # glTF (x, y up, z front) -> Blender metres


def joints(H):
    """The Advanced R15 joints in glTF metres (x, y up, z front)."""
    J = {"Root": [0, H["hip"], 0], "HumanoidRootNode": [0, H["hip"], 0], "LowerTorso": [0, H["hip"], 0],
         "UpperTorso": [0, H["waist"], 0], "Spine": [0, H["spine"], 0], "Chest": [0, H["chest"], 0], "Head": [0, H["neck"], 0]}
    for s, sx in (("Left", 1), ("Right", -1)):
        J[s + "Clavicle"] = [sx * 0.03, H["neck"] - 0.03 * H["fz"], 0.035]     # the sternal end
        J[s + "UpperArm"] = [sx * H["sh_x"], H["shoulder"], 0]
        J[s + "LowerArm"] = [sx * H["el_x"], H["elbow"], 0]
        J[s + "Hand"] = [sx * H["wr_x"], H["wrist"], 0]
        J[s + "UpperLeg"] = [sx * H["leg_x"], H["hip"], 0]
        J[s + "LowerLeg"] = [sx * H["knee_x"], H["knee"], 0]
        J[s + "Foot"] = [sx * H["ankle_x"], H["ankle"], 0]
        J[s + "ToeBase"] = [sx * H["ankle_x"], 0.02 * H["fz"], -H["toe_y"]]   # the ball of the foot
    return J


def surface_y(body, z, front):
    """The body's front (or back) surface on the centre line at height z (metres, glTF z: front positive)."""
    pts = [v.co for v in body.data.vertices if abs(v.co.x) < 0.012 and abs(v.co.z - z) < 0.02]
    return (-min(p.y for p in pts)) if front else (-max(p.y for p in pts))


def attachments(H, J, body, head, hair_top):
    """Where each attachment sits on this body (glTF metres): Roblox's points, on our surfaces."""
    a, hip = {}, H["hip"]
    a["RootAttachment"] = [0, hip, 0]
    a["WaistCenterAttachment"] = [0, hip, 0]
    a["WaistFrontAttachment"] = [0, hip, surface_y(body, hip, True)]
    a["WaistBackAttachment"] = [0, hip, surface_y(body, hip, False)]
    mid = lerp(H["waist"], H["neck"], 0.5)
    a["BodyFrontAttachment"] = [0, mid, surface_y(body, mid, True)]
    a["BodyBackAttachment"] = [0, mid, surface_y(body, mid, False)]
    a["NeckAttachment"] = list(J["Head"])
    for s, sx in (("Left", 1), ("Right", -1)):
        a[s + "CollarAttachment"] = [sx * H["sh_x"] * 0.8, H["neck"] - 0.04 * H["fz"], 0]
        a[s + "ShoulderAttachment"] = [sx * H["sh_x"], H["shoulder"] + 0.045 * H["fz"], 0]
        a[s + "GripAttachment"] = [sx * (H["wr_x"] - 0.008), H["wrist"] - 0.55 * H["hand"], 0]      # in the closed hand
        a[s + "FootAttachment"] = [J[s + "Foot"][0], 0, 0]
    head_c = H["height"] - 0.479 * H["head_m"]
    a["HairAttachment"] = a["HatAttachment"] = hair_top
    a["FaceCenterAttachment"] = [0, head_c, 0]
    face = [v.co for v in head.data.vertices if abs(v.co.z - head_c) < 0.05]
    a["FaceFrontAttachment"] = [0, head_c, -min(p.y for p in face)]
    return a


TORSO_BONES = ("LowerTorso", "UpperTorso", "Spine", "Chest", "LeftClavicle", "RightClavicle")


def owners(ob):
    names = [g.name for g in ob.vertex_groups]
    return [names[max(v.groups, key=lambda g: g.weight).group] if v.groups else "" for v in ob.data.vertices]


def base_layer(mid, body, H):
    """The base layer (round 2b: the world shots wear it): a tee and shorts cut from the cage subdivided once (not
    decimated: decimating thin shells sinks them into the body), 10 to 15 mm out, one material each; and the world body
    with the skin under them cut away (as the game's _BODYCUT does), so nothing pokes through. A garment is the faces its
    bones own (the torso and the upper arms over the sleeve line; the torso and the thighs), cut straight across at its
    hems (the body's loops slope, so a cut along them would step)."""
    span = H["neck"] - H["hip"]
    sleeve_z = H["shoulder"] - 0.4 * (H["shoulder"] - H["elbow"])
    regions = {   # name: (material, hem z, top z, bones, offset)
        "R15_Tee": ("M_Top", H["hip"] + 0.22 * span, H["hip"] + 0.97 * span, TORSO_BONES + ("LeftUpperArm", "RightUpperArm"), 0.015),
        "R15_Shorts": ("M_Bottom", H["knee"] + 0.5 * (H["hip"] - H["knee"]), H["waist"] + 0.08 * span,
                       TORSO_BONES + ("LeftUpperLeg", "RightUpperLeg", "LeftLowerLeg", "RightLowerLeg"), 0.01)}

    def owned(own, ids, bones):
        return sum(own[i] in bones for i in ids) >= 3
    out = []
    mats = {m.name: m for m in bpy.data.materials}
    own = owners(mid)
    for name, (mat, lo, hi, bones, off) in regions.items():
        ob = mid.copy(); ob.data = mid.data.copy(); ob.name = name; bpy.context.collection.objects.link(ob)
        bm = bmesh.new(); bm.from_mesh(ob.data); bm.verts.ensure_lookup_table()
        drop = [f for f in bm.faces if not owned(own, [x.index for x in f.verts], bones)
                or (own[f.verts[0].index].endswith("UpperArm") and f.calc_center_median().z < sleeve_z)]
        bmesh.ops.delete(bm, geom=drop, context="FACES")
        for z, below in ((lo, True), (hi, False)):
            geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
            bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, z), plane_no=(0, 0, 1), clear_inner=below, clear_outer=not below)
        bmesh.ops.delete(bm, geom=[x for x in bm.verts if not x.link_faces], context="VERTS")
        bm.normal_update()
        for x in bm.verts: x.co += x.normal * off   # the tee hangs over the shorts' waist
        bm.to_mesh(ob.data); bm.free()
        for f in ob.data.polygons: f.use_smooth = True
        limit4(ob)
        ob.data.materials.clear(); ob.data.materials.append(mats[mat])
        out.append(ob)
    cut = body.copy(); cut.data = body.data.copy(); cut.name = "R15_Body"; bpy.context.collection.objects.link(cut)
    own = owners(cut)
    bm = bmesh.new(); bm.from_mesh(cut.data); bm.verts.ensure_lookup_table()

    def under(f, lo, hi, bones, m=0.015):
        return all(lo + m < x.co.z < hi - m and own[x.index] in bones and (not own[x.index].endswith("UpperArm") or x.co.z > sleeve_z + m)
                   for x in f.verts)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if any(under(f, lo, hi, bo) for _, lo, hi, bo, _ in regions.values())], context="FACES")
    bmesh.ops.delete(bm, geom=[x for x in bm.verts if not x.link_faces], context="VERTS")
    bm.to_mesh(cut.data); bm.free()
    return out, cut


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
        if o.type == "MESH" and not o.name.startswith("Icosphere"): out.append(rigid(o, M))   # (the importer's bone shape)
        else: bpy.data.objects.remove(o, do_unlink=True)
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    return out


def skin_to(ob, rig, groups=None):
    ob.parent = rig
    mod = ob.modifiers.new("Armature", "ARMATURE"); mod.object = rig
    if groups:
        for g, w in groups.items(): ob.vertex_groups.new(name=g).add(list(range(len(ob.data.vertices))), w, "REPLACE")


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


def build(name, heads=None, neck=0.0, tag=None):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    spec, prof, H = numbers(name, heads, neck)
    # Our head (v8, its face and today's materials), scaled to head_m chin to top, its top at the body's height.
    head, mats = import_head(Matrix.Identity(4))
    zs = [v.co.z for v in head.data.vertices]
    s = H["head_m"] / (max(zs) - min(zs))
    M = Matrix.Translation((0, 0, H["height"] - s * max(zs))) @ Matrix.Scale(s, 4)
    head.data.transform(M)
    head.name = "R15_Head"
    hair = import_hair(M)
    hp = SKULL["anchors"]["hair_att"]["p"]
    ht = M @ Vector((hp[0], -hp[2], hp[1]))
    hair_top = [ht.x, ht.z, -ht.y]
    J = joints(H)
    rig = build_rig(J, 1.0)
    cage = make_object(build_mesh(name, spec, prof, H), "R15_Cage", 1.0)
    hd, body, mid = refine(cage)
    bpy.data.objects.remove(cage, do_unlink=True)
    for ob in (hd, body): ob.data.materials.append(mats["M_Skin"]); skin_to(ob, rig)
    skin_to(head, rig, {"Head": 1.0})
    for o in hair: skin_to(o, rig, {"Head": 1.0})
    A = attachments(H, J, hd, head, hair_top)
    atts = add_empties(rig, A, 1.0)
    os.makedirs(OUT, exist_ok=True)
    stem = os.path.join(OUT, f"r15_{name}")
    if tag:
        export(f"{stem}_{tag}_preview.glb", [rig, body, head, *hair, *atts])
        export(f"{stem}_{tag}_hd.glb", [rig, hd, head, *hair, *atts])
        print("BUILT", name, tag, "head", round(H["head_m"], 4), "height", round(H["height"], 4))
        return
    clothes, cut = base_layer(mid, body, H)
    for o in clothes: skin_to(o, rig)
    cut.parent = rig
    export(stem + ".glb", [rig, body, head, *atts])
    export(stem + "_hd.glb", [rig, hd, head, *atts])
    export(stem + "_preview.glb", [rig, body, head, *hair, *atts])
    export(stem + "_dressed.glb", [rig, cut, head, *hair, *clothes, *atts])
    k = H["hip"] / RTHRO_HIP                                       # metres a stud on this body
    top = max(x.co.z for x in head.data.vertices)
    chin = min(x.co.z for x in head.data.vertices)
    studs = lambda P: {n: [round(x / k, 4) for x in p] for n, p in P.items()}
    info = {"build": name, "stud_m": round(k, 5), "height_m": round(top, 4), "head_m": round(top - chin, 4), "heads_tall": round(top / (top - chin), 2),
            "head_scale": round(s, 4), "head_matrix": [list(r) for r in M], "body_tris": ntris(body), "hd_tris": ntris(hd),
            "cage_quads": len(mid.data.polygons) // 4, "base_layer_tris": {o.name: ntris(o) for o in clothes}, "dressed_body_tris": ntris(cut),
            "hip_m": round(H["hip"], 4), "neck_front_m": round(chin - TORSO[K["clavicle"]][1][0][2] * H["fz"], 4), "joints_studs": studs(J), "attachments_studs": studs(A),
            "tree": dict(TREE), "spec": spec, "ratios": measure(hd, head, H, 1.0)}
    json.dump(info, open(stem + ".json", "w"), indent=1)
    export_studio(name, studs(J), k, body, head, studs(A))
    print("BUILT", name, "tris", info["body_tris"], "hd", info["hd_tris"], "height", info["height_m"], "heads", info["heads_tall"],
          "head", info["head_m"], "stud_m", info["stud_m"], "ratios", info["ratios"])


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
        build(b, float(opts["heads"]) if "heads" in opts else None, float(opts.get("neck", 0)), opts.get("tag"))
