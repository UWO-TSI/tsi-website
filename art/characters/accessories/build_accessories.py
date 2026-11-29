"""Accessory library (deliverable 3): round + square glasses, backpack, shoulder bag;
pass 2: the crafted flower crown, crystal circlet and shell necklace (`item` = their economy slug); the
Halloween costume closet's cat ears. The beanie, scarf, pumpkin head and vampire cape were cut (David's
wardrobe cut, playtest round 1, 2026-10-14), and the in-house hats (sun hat, cap, straw hat, witch hat) with them
(David, 2026-11-29: "remove all custom hats"; every hat now is a Roblox accessory).

  /Applications/Blender.app/Contents/MacOS/Blender -b -P art/characters/accessories/build_accessories.py

Same contract as the outfits (kit.build_parts): each GLB = CharacterRig + one skinned mesh, flat palette materials.
Glasses are built on head_shape.py and skinned to the Head bone, sitting on the measured eye centre
(face_on_head), which every eye variant is painted around. Bands (crown, circlet) rest on the hair (avatar-fit, row 242). Bags are worn, never held (row 136). Catalogue section "accessories"; `group`
says which accessories can stack: face, head, bag, neck (one of each).
"""
import bpy, math, os, sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, ".."))
import kit  # noqa: E402
from kit import body as B, hair_point, HC  # noqa: E402
from head_shape import head_point, HEAD_Z, HRZB, EYE_LAT, EYE_LON, hair_outer  # noqa: E402

bpy.ops.wm.read_factory_settings(use_empty=True)


def band_off(lat, extra=0.0):
    """Height over the scalp a band rests at (head-roblox, row 309: the hair is David's whole Roblox styles, from a bald
    sprout to a 10 cm dome, so no band can rest on every one): the hair volume's outer shell, hair_outer, the height the
    Roblox hats are fitted to as well. On a given style a band sits as a Roblox accessory does on its attachment: over the
    hair, or in it."""
    return hair_outer(lat) + 0.003 + extra


rig = kit.load_rig(bpy.context.scene)
PARTS, part = kit.registry()
T, CL = B.torso_pt, B.CL
WRAP = [30 * k for k in range(12)] + [360]


# ================================================================ glasses
def eye_frame(sx):
    """The measured eye centre (face_on_head) and the rim frame there: normal halfway to straight ahead, horizontal u,
    vertical w. Every eye variant is painted around this centre, so one pair of glasses fits them all."""
    lat, lon = EYE_LAT, sx * EYE_LON
    p = head_point(lat, lon)
    n = (head_point(lat + 1, lon) - head_point(lat - 1, lon)).cross(head_point(lat, lon + 1) - head_point(lat, lon - 1)).normalized()
    if n.dot(p - HC) < 0:
        n = -n
    n = (n + Vector((0, -1, 0))).normalized()
    u = Vector((0, 0, 1)).cross(n).normalized()
    return p, n, u, n.cross(u).normalized(), lat


def glasses(pc, outline):
    """outline: [(a, b)] rim points in the rim plane (a along u, b along w), per eye; mirrored for the right eye."""
    pc.region, rims = "head", []
    for sx in (1, -1):
        p, n, u, w, lat = eye_frame(sx)
        c = p + n * 0.017
        pts = [c + u * a * sx + w * b for a, b in outline]
        pc.tube(pts, [(0.0055, 0.004)] * len(pts), sides=4, closed_loop=True, up=n)
        inner = min(pts, key=lambda q: abs(q.x))
        outer = max(pts, key=lambda q: abs(q.x))
        rims.append((inner, outer, lat, c))
        # temples run back into the hair above the ears (their ends are buried in it)
        pc.tube([outer, hair_point(lat + 3, sx * 96, 0.006), hair_point(lat - 2, sx * 124, 0.004)], [0.004] * 3,
                sides=4, tip=False, cap=False)
    (il, _, _, cl), (ir, _, _, cr) = rims
    mid = (il + ir) / 2 + Vector((0, -0.006, 0.012))
    pc.tube([il, mid, ir], [0.004] * 3, sides=4, tip=False, cap=False)


ROUND = [(0.064 * math.cos(math.tau * k / 10), 0.061 * math.sin(math.tau * k / 10)) for k in range(10)]
SQUARE = [(0.068, 0.034), (0.052, 0.054), (-0.052, 0.054), (-0.068, 0.034), (-0.068, -0.034), (-0.052, -0.054),
          (0.052, -0.054), (0.068, -0.034)]


@part("acc_glasses_round", "accessory", "Round glasses", {"M_Main": ("outfit", 14)}, sharp=60, group="face")
def glasses_round(pc):
    glasses(pc, ROUND)


@part("acc_glasses_square", "accessory", "Square glasses", {"M_Main": ("outfit", 5)}, sharp=60, group="face")
def glasses_square(pc):
    glasses(pc, SQUARE)


def blossom(pc, c, n, r=0.03, petals=5):
    """Flat five-petal flower at c facing along n: petal star (current material) with an M_Centre heart, both closed
    thin solids (no paper edges)."""
    u = n.orthogonal().normalized()
    w = n.cross(u).normalized()
    n0 = pc.mark()
    ring = [c + (u * math.cos(a) + w * math.sin(a)) * (r if k % 2 == 0 else r * 0.5) + n * (0.004 if k % 2 == 0 else 0)
            for k, a in enumerate(math.tau * k / (2 * petals) for k in range(2 * petals))]
    mid = pc.v(c + n * 0.002)
    vs = [pc.v(p) for p in ring]
    for k in range(len(vs)):
        pc.f([vs[k], vs[(k + 1) % len(vs)], mid], c - n)
    pc.thicken(pc.since(n0), lambda v: v.co - n * 0.004)
    keep, pc.mat = pc.mat, "M_Centre"
    heart = [pc.v(c + n * 0.003 + (u * math.cos(math.tau * k / 5) + w * math.sin(math.tau * k / 5)) * r * 0.36) for k in range(5)]
    top = pc.v(c + n * 0.008)
    for k in range(5):
        pc.f([heart[k], heart[(k + 1) % 5], top], c - n)
    pc.f(heart, c + n)                   # a closed little pyramid, its base inside the petals
    pc.mat = keep


@part("acc_flower_crown", "accessory", "Flower crown",
      {"M_Main": ("outfit", 9), "M_Accent": ("outfit", 1), "M_Trim": ("outfit", 2), "M_Centre": ("outfit", 6)},
      sharp=50, group="head", item="acc-flower-crown")
def flower_crown(pc):
    """A green vine ring resting on the hair behind the hairline, with eight blossoms alternating pink and white."""
    pc.region = "head"
    lat = lambda lon: 48 + 8 * math.cos(math.radians(lon))       # behind the bangs' roots, on the cap all round (v9: over
                                                                  # the classic head's rim at the sides, not below it)
    off = lambda lon: band_off(lat(lon))                          # on the hair volume's outer shell
    pc.mat = "M_Trim"                                                       # (v9: a finer footprint and path over the rim)
    pc.tube([hair_point(lat(l), l, off(l)) for l in range(0, 360, 9)], [(0.0065, 0.005)] * 40, sides=4, closed_loop=True)
    for k, l0 in enumerate(range(0, 360, 45)):
        pc.mat = "M_Main" if k % 2 == 0 else "M_Accent"
        l = l0
        c = hair_point(lat(l), l, off(l))
        blossom(pc, c, (c - HC).normalized(), r=0.026)
    pc.mat = "M_Main"


@part("acc_crystal_circlet", "accessory", "Crystal circlet", {"M_Main": ("outfit", 6), "M_Accent": ("outfit", 10)},
      sharp=35, group="head", item="acc-crystal-circlet")
def crystal_circlet(pc):
    """A thin gold band across the brow, over the bangs, dipping to a crystal at the front with two small side stones."""
    pc.region = "head"
    lat = lambda lon: 19 + 2 * math.cos(math.radians(lon)) - 3 * max(0.0, math.cos(math.radians(lon))) ** 8   # head fit: 3 deg higher, over the fringe's full roll
    off = lambda lon: band_off(lat(lon))                          # on the hair volume's outer shell, as the hats
    pc.tube([hair_point(lat(l), l, off(l)) for l in range(0, 360, 5)], [(0.0032, 0.0065)] * 72, sides=4, closed_loop=True)
    pc.mat = "M_Accent"
    for lon, h, wd in ((0, 0.05, 0.022), (-32, 0.022, 0.012), (32, 0.022, 0.012)):
        c = hair_point(lat(lon) + (5 if lon == 0 else 0), lon, off(lon) + (0.016 if lon == 0 else 0.004))   # v9: clear of the fringe's roll
        n = (c - HC).normalized()
        u = Vector((0, 0, 1)).cross(n).normalized()
        up = n.cross(u).normalized()
        tip, foot = pc.v(c + up * h * 0.62), pc.v(c - up * h * 0.38)
        mid = [pc.v(c + u * wd * 0.5 * math.cos(a) + n * wd * 0.42 * math.sin(a)) for a in (0, math.pi / 2, math.pi, 3 * math.pi / 2)]
        for k in range(4):
            pc.f([mid[k], mid[(k + 1) % 4], tip], c)
            pc.f([mid[(k + 1) % 4], mid[k], foot], c)
    pc.mat = "M_Main"


# ================================================================ bags (worn)
def rounded_box(pc, c, t, n, hw, hd, hh, lid=None):
    """Rounded box centred at c: t = width axis, n = depth axis (outward), up = +Z. lid: material of the top band."""
    sec = [(1, -0.55), (0.7, -1), (-0.7, -1), (-1, -0.55), (-1, 0.55), (-0.7, 1), (0.7, 1), (1, 0.55)]
    levels = [(-hh, 0.86), (-hh * 0.8, 1.0), (hh * 0.8, 1.0), (hh, 0.84)]
    rings = [[c + t * a * hw * s + n * b * hd * s + Vector((0, 0, z)) for a, b in sec] for z, s in levels]
    pc.band(rings, caps=(c - Vector((0, 0, hh + 0.002)), c + Vector((0, 0, hh + 0.004))),
            mat=(lambda i, k: lid if i == 2 else None) if lid else None)


@part("acc_backpack", "accessory", "Backpack", {"M_Main": ("outfit", 15), "M_Accent": ("outfit", 5), "M_Trim": ("outfit", 5)},
      sharp=45, group="bag")
def backpack(pc):
    pc.region = {"Spine2": 0.7, "Spine1": 0.3}
    # slim enough to sit inside long back hair (back_long's sheet is 0.165-0.19 behind the spine), pocket below its ends
    rounded_box(pc, Vector((0, 0.142, 0.395)), Vector((1, 0, 0)), Vector((0, 1, 0)), 0.09, 0.025, 0.09, lid="M_Accent")
    pc.mat = "M_Accent"
    rounded_box(pc, Vector((0, 0.171, 0.334)), Vector((1, 0, 0)), Vector((0, 1, 0)), 0.052, 0.008, 0.027)
    pc.mat = "M_Trim"
    for s in (1, -1):
        path = [(155, 0.488), (125, 0.527), (62, 0.532), (36, 0.498), (28, 0.448), (30, 0.395)]
        kit.strip(pc, [T(s * l, z, CL + 0.019) for l, z in path], 0.022)
    pc.mat = "M_Main"


@part("acc_shoulder_bag", "accessory", "Shoulder bag", {"M_Main": ("outfit", 4), "M_Accent": ("outfit", 5)}, sharp=45, group="bag")
def shoulder_bag(pc):
    p = T(32, 0.3, CL + 0.05)
    n = kit.torso_out(p)
    t = Vector((0, 0, 1)).cross(n).normalized()
    pc.region = "torso"
    rounded_box(pc, p, t, n, 0.05, 0.02, 0.04, lid="M_Accent")
    pc.mat = "M_Accent"
    path = [(24, 0.34), (8, 0.375), (-18, 0.43), (-45, 0.49), (-75, 0.528), (-105, 0.528), (-140, 0.482),
            (-175, 0.42), (150, 0.37), (115, 0.338), (75, 0.334), (44, 0.34)]
    kit.strip(pc, [T(l, z, CL + 0.021) for l, z in path], 0.017)
    pc.mat = "M_Main"


@part("acc_shell_necklace", "accessory", "Shell necklace", {"M_Main": ("outfit", 9), "M_Accent": ("outfit", 5), "M_Trim": ("outfit", 15)},
      sharp=50, group="neck", item="acc-shell-necklace")
def shell_necklace(pc):
    """A cord round the base of the neck dipping onto the chest: three scallop shells and two beads at the front."""
    pc.region = "torso"
    z = lambda lon: 0.505 - 0.05 * max(0.0, math.cos(math.radians(lon))) ** 1.5
    off = CL + 0.022
    pc.mat = "M_Accent"
    pc.tube([T(l, z(l), off) for l in range(0, 360, 30)], [(0.0045, 0.0045)] * 12, sides=4, closed_loop=True)
    for lon in (-17, 17):
        pc.mat = "M_Trim"
        pc.blob(T(lon, z(lon) - 0.004, off + 0.005), 0.011, segs=5, rings=3)
    pc.mat = "M_Main"
    for lon, s in ((-34, 0.8), (0, 1.0), (34, 0.8)):
        hinge = T(lon, z(lon) - 0.003, off + 0.004)
        n = kit.torso_out(hinge)
        u = Vector((0, 0, 1)).cross(n).normalized()
        # scallop: a fan from the hinge; alternate rim points stand out, so the facets read as ribs
        fan = [hinge + (u * math.sin(a) - Vector((0, 0, 1)) * math.cos(a)) * 0.036 * s + n * (0.008 if k % 2 else 0.003)
               for k, a in enumerate(math.radians(d) for d in (-54, -36, -18, 0, 18, 36, 54))]
        h, vs = pc.v(hinge), [pc.v(p) for p in fan]
        for k in range(6):
            pc.f([h, vs[k], vs[k + 1]], hinge - n)


@part("acc_cat_ears", "accessory", "Cat ears", {"M_Main": ("outfit", 14), "M_Accent": ("outfit", 9)}, sharp=35, group="head", event="halloween")
def cat_ears(pc):
    """A thin band over the crown, resting on the hair, with two pointed ears: dark outside, pink inside."""
    pc.region = "head"
    lat = lambda lon: 52 + 6 * math.cos(math.radians(lon))
    off = lambda lon: band_off(lat(lon))
    pc.tube([hair_point(lat(l), l, off(l)) for l in range(-100, 101, 10)], [(0.004, 0.006)] * 21, sides=4, tip=False)
    for sx in (1, -1):
        lon = sx * 42
        base = hair_point(lat(lon), lon, off(lon))
        n = (base - HC).normalized()
        side = Vector((0, 0, 1)).cross(n).normalized() if abs(n.z) < 0.98 else Vector((1, 0, 0))
        front = n.cross(side).normalized()
        tip = base + n * 0.105 + side * sx * 0.014
        for mat, depth, shrink in (("M_Main", 0.012, 1.0), ("M_Accent", -0.004, 0.62)):
            pc.mat = mat
            w = 0.05 * shrink
            a, b = base + side * w - n * 0.004, base - side * w - n * 0.004
            c0 = base + front * depth
            t = base + (tip - base) * (0.92 if shrink < 1 else 1) + front * depth * 0.5
            va, vb, vc, vt = pc.v(a), pc.v(b), pc.v(c0), pc.v(t)
            cen = (a + b + c0 + t) / 4                     # a closed little pyramid: every face looks away from its middle
            for tri in ([va, vb, vt], [vb, vc, vt], [vc, va, vt], [va, vc, vb]):
                pc.f(tri, cen)
    pc.mat = "M_Main"


kit.build_parts(PARTS, rig, "accessories", "accessories")
print("ACCESSORIES_OK", len(PARTS))
