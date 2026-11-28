"""Bram's fishing boat, made bigger for the 2 m player (art/pipeline/concepts/a/bigger-boat, sheet A, approved by
David): our own model, replacing acnh/props/boat.glb. A rounded open hull with a cream rim, a plank floor and a
foredeck, a cross bench, an outboard on the transom, a mast with a pennant, a life ring and a bow lantern.

  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P art/props/boat/build_boat.py [-- review <dir>]

Writes web/public/assets/game/props/boat.glb. Frame: game units at scale 1 (metres), the origin on the waterline at the
middle of the hull, the bow toward +z, the starboard side -x (it lies against the pier and she kneels there), y up.

Nodes: Hull (the shell and the transom), Rim, Floor (the plank floor and the foredeck), Bench, Motor, Propeller (its
origin at the hub), Mast, Pennant (its origin at the mast), LifeRing, Lantern, Lantern_Glass, and the sockets FX_Lantern,
FX_Wake, Seat, Kneel, BowLine, SternLine and MotorTop (empties, children of Hull). Materials are the game's shared
presets P_Paint, P_Wood, P_Metal, P_Cloth and P_Glass; every colour is a flat COLOR_0 (no textures), the soft top light
from tint_gradient.
"""
import math, os, sys
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import propkit as K  # noqa: E402

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

LENGTH = 4.2
BEAM = 2.2
KEEL = -0.35
SHEER = 0.6
FLOOR = 0.0
BENCH_TOP = 0.45
BENCH_Z = 0.1
BLUE = "#3B65AE"
RED = "#B8443F"
CREAM = "#F1E9D4"
PLANK = "#C7B28E"
BENCH = "#F6EFDC"
COWL = "#424342"
LEG = "#5A5B5C"
PROP = "#C9A96A"
MAST = "#C9CCCF"
PENNANT = "#C8383D"
RING = "#F0782D"
WHITE = "#FFFFFF"
LANTERN = "#B5332E"
GLASS = "#FFE2A8"

Z_STERN, Z_STEM = -LENGTH / 2, LENGTH / 2
STATIONS = 24
WALL = 0.06
RAKE = 0.08
FLARE = math.tan(math.radians(8.0))
STRIPE_LO, STRIPE_HI = 0.24, 0.30


def ease(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def half_width(z):
    """The gunwale's half width: 1.1 amidships, easing to 0.82 at the transom and to 0 at the stem."""
    if z < -0.6:
        return 1.1 - 0.28 * ease(-0.6, -2.1, z)
    if z > 0.2:
        u = (z - 0.2) / 1.9
        return 1.1 * math.sqrt(max(0.0, 1.0 - u * u))
    return 1.1


def sheer(z):
    """The gunwale's height: 0.6 amidships, rising to 0.82 at the stem and 0.66 at the transom."""
    return SHEER + 0.22 * ease(0.6, 2.1, z) + 0.06 * ease(-0.6, -2.1, z)


def keel_depth(z):
    """The keel's height: -0.35 amidships, easing up to -0.28 at the transom and to +0.1 at the stem (the spoon bow)."""
    if z < -1.4:
        return KEEL + 0.07 * ease(-1.4, -2.1, z)
    if z > 0.4:
        return KEEL + 0.45 * ease(0.4, 2.1, z)
    return KEEL


def section(w, s, k):
    """One side of the outer cross-section: 9 points (x, y) from the gunwale down to the keel centre. A straight side
    flaring out 8 degrees from vertical, a round bilge, a gently rounded bottom."""
    ws = max(0.008, w)
    sc = min(1.0, w / 1.1)
    x1 = max(0.0, ws - FLARE * 0.45 * (s - STRIPE_HI) * sc)
    x2 = max(0.0, ws - FLARE * (s - STRIPE_HI) * sc)
    x3 = max(0.0, ws - FLARE * (s - STRIPE_LO) * sc)
    pts = [(ws, s), (x1, s - 0.45 * (s - STRIPE_HI)), (x2, STRIPE_HI), (x3, STRIPE_LO)]
    for u in (0.22, 0.43, 0.64, 0.82, 1.0):
        pts.append((x3 * (1.0 - u ** 2.2) ** 0.62, STRIPE_LO - (STRIPE_LO - k) * u))
    return pts


def ring_at(z):
    """A whole outer cross-section, port gunwale to starboard gunwale; the transom station's top raked 0.08 further aft."""
    w, s, kl = half_width(z), sheer(z), keel_depth(z)
    side = section(w, s, kl)
    stern = z <= Z_STERN + 1e-9
    return [(x, y, z - (RAKE * (y - kl) / max(1e-6, s - kl) if stern else 0.0))
            for x, y in side + [(-x, y) for x, y in reversed(side[:-1])]]


def half_at(ring, y):
    """A ring's half width at height y, interpolated down its port side; None outside the ring's heights."""
    side = [(p[0], p[1]) for p in ring[:9]]
    if y > side[0][1] + 1e-9 or y < side[-1][1] - 1e-9:
        return None
    for (x0, y0), (x1, y1) in zip(side, side[1:]):
        if y1 - 1e-9 <= y <= y0 + 1e-9:
            t = 0.0 if abs(y0 - y1) < 1e-12 else (y - y0) / (y1 - y0)
            return x0 + (x1 - x0) * t
    return side[-1][0]


def offset_ring(ring, z):
    """The inner surface: every outer point moved WALL along that point's inward normal within the cross-section (the
    ring runs clockwise, so its inward normal is (dy, -dx)). Near the stem, where the half width is under 0.12, the
    offset is capped so no inner point crosses the centre line and each stays 0.03 above the keel line; the top is
    capped at the sheer so the inner edge never rises above the outer one."""
    pts = [(p[0], p[1]) for p in ring]
    area = sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]))
    w, s, k = half_width(z), sheer(z), keel_depth(z)
    out = []
    for i, (x, y) in enumerate(pts):
        ax, ay = pts[max(0, i - 1)]
        bx, by = pts[min(len(pts) - 1, i + 1)]
        t = Vector((bx - ax, by - ay)).normalized()
        n = Vector((t.y, -t.x)) if area < 0.0 else Vector((-t.y, t.x))
        q = Vector((x, y)) + n * WALL
        qx, qy = q.x, min(q.y, s)
        if w < 0.12:
            if x > 1e-9:
                qx = max(qx, 0.004)
            elif x < -1e-9:
                qx = min(qx, -0.004)
            qy = max(qy, k + 0.03)
        out.append((qx, qy, ring[i][2] + (WALL if z <= Z_STERN + 1e-9 else 0.0)))
    return out


def inner_x(z, y):
    """The inner surface's half width at height y: the outer ring at z moved WALL in along its inward normals."""
    hw = half_at(offset_ring(ring_at(z), z), y)
    return max(0.002, 0.002 if hw is None else hw)


def inner_outside(zs, rings_o, rings_i):
    """How many inner-shell points sit outside the outer shell: not 0.03 above the keel line, or not narrower at their
    height than the outer ring there."""
    bad = 0
    for z, ro, ri in zip(zs, rings_o, rings_i):
        for x, y, _ in ri:
            hw = half_at(ro, y)
            if hw is None or abs(x) >= hw or y < keel_depth(z) + 0.03 - 1e-9:
                bad += 1
    return bad


def band(y):
    """The hull's paint outside: red below the cream stripe, blue above it."""
    return RED if y < STRIPE_LO else CREAM if y < STRIPE_HI else BLUE


def dye(k, faces):
    """Paint faces in the hull's bands by their height."""
    for f in faces:
        c = (*K.lin(band(f.calc_center_median().z)), 1.0)
        for lp in f.loops:
            lp[k.col] = c


def finish_kit(kit):
    """The shared finish: the soft top light, then smooth shading with crisp corners."""
    kit.tint_gradient(0.86, 1.0, KEEL, 2.4)
    return kit.finish(smooth_deg=40)


def strip_uvs(n, rows):
    return [[(j / (n - 1), i / (rows - 1)) for j in range(n)] for i in range(rows)]


def rail(kit, path, r, squash, mat, col, n=10, v_len=0.4):
    """A closed rail through path, r across and r * squash up: a soft flat-topped gunwale cap. Round rings, so it is
    an ellipse of 2r by 2r * squash (the ellipses' parallel-transported frame, as Kit.tube's)."""
    Q = [Vector(p) for p in path]
    m = len(Q)
    rings, uvs, prev, run = [], [], None, 0.0
    for i in range(m + 1):
        d = (Q[(i + 1) % m] - Q[(i - 1) % m]).normalized()
        if i == m:
            rings.append(rings[0])
            uvs.append([(k / n, (run + (Q[0] - Q[-1]).length) / v_len) for k in range(n + 1)])
            break
        ref = Vector((0, 1, 0)) if abs(d.y) < 0.9 else Vector((1, 0, 0))
        n1 = (prev if prev is not None else d.cross(ref)).normalized()
        n1 = (n1 - d * n1.dot(d)).normalized()
        prev = n1
        n2 = d.cross(n1)
        rings.append([tuple(Q[i] + n1 * (math.cos(K.TAU * k / n) * r) + n2 * (math.sin(K.TAU * k / n) * r * squash))
                      for k in range(n)])
        uvs.append([(k / n, run / v_len) for k in range(n + 1)])
        run += (Q[(i + 1) % m] - Q[i]).length
    return kit.ring_grid(rings, uvs, mat, col)


def export_all(parts, sockets, path):
    """propkit's export deselects everything but its own list, so the socket empties are added by a second pass over the
    same GLB settings, with the empties selected alongside the parts."""
    K.export(parts, path)
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts + sockets:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.export_scene.gltf(filepath=os.path.join(K.OUT, os.path.basename(path)), export_format="GLB",
                              use_selection=True, export_yup=True, export_normals=True, export_texcoords=True,
                              export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_skins=False,
                              export_animations=False, export_image_format="JPEG", export_jpeg_quality=88,
                              export_materials="EXPORT")


def build():
    K.reset()
    M = {
        "paint": K.Mat("P_Paint", rough=0.45),
        "wood": K.Mat("P_Wood", rough=0.9),
        "metal": K.Mat("P_Metal", rough=0.4),
        "cloth": K.Mat("P_Cloth", rough=1.0),
        "glass": K.Mat("P_Glass", rough=0.08),
    }
    # Mat's emission takes an image (propkit line 260), and this model carries no textures: the glass's glow is set on
    # the BSDF instead, the flat GLASS hex at strength 0 for the engine to raise at night.
    bs = next(nd for nd in M["glass"].m.node_tree.nodes if nd.type == "BSDF_PRINCIPLED")
    bs.inputs["Emission Color"].default_value = (*K.lin(GLASS), 1.0)
    bs.inputs["Emission Strength"].default_value = 0.0

    zs = [Z_STERN + LENGTH * i / (STATIONS - 1) for i in range(STATIONS)]

    # ---- Hull: the shell, 24 stations from the transom to the stem, its wall 0.06 thick, and the raked transom.
    k = K.Kit("Hull")

    rings_o = [ring_at(z) for z in zs]
    rings_i = [offset_ring(rings_o[i], zs[i]) for i in range(STATIONS)]
    dye(k, k.ring_grid(rings_o, strip_uvs(17, STATIONS), M["paint"], WHITE, closed=False))
    k.ring_grid(rings_i, strip_uvs(17, STATIONS), M["paint"], CREAM, closed=False)
    # The wall's top edge, outer gunwale to inner, all round the sheer.
    for i in range(STATIONS - 1):
        for j in (0, 16):
            k.face([k.vert(rings_o[i][j]), k.vert(rings_o[i + 1][j]), k.vert(rings_i[i + 1][j]),
                    k.vert(rings_i[i][j])], [(0, 0), (0.02, 0), (0.02, 1), (0, 1)], M["paint"], CREAM)
    # and across the transom's top, from the outer gunwale to the inner one.
    k.face([k.vert(rings_o[0][0]), k.vert(rings_o[0][16]), k.vert(rings_i[0][16]), k.vert(rings_i[0][0])],
           [(0, 0), (1, 0), (1, 1), (0, 1)], M["paint"], CREAM)

    def transom(ring, col):
        """The stern panel: horizontal rows across the section's own points, so the paint bands stay crisp."""
        rows = [[ring[8]]]
        uvs = [[(0.5, 0.0)]]
        for x, y, z in reversed(ring[:8]):
            rows.append([(-x, y, z), (0.0, y, z), (x, y, z)])
            uvs.append([(0.0, y), (0.5, y), (1.0, y)])
        return k.ring_grid(rows, uvs, M["paint"], col, closed=False)

    dye(k, transom(rings_o[0], WHITE))
    transom(rings_i[0], CREAM)

    # ---- Rim: a thick, soft, flat-topped cream cap on the wall's top edge, all round the sheer and across the
    # transom top: 0.13 wide and 0.078 tall, its top 0.04 above the edge.
    kr = K.Kit("Rim")
    rail_x = lambda z: max(0.03, half_width(z) - 0.03)
    path = [(-rail_x(z), sheer(z), z - (RAKE if i == 0 else 0.0)) for i, z in enumerate(zs)]
    path += [(rail_x(z), sheer(z), z - (RAKE if i == 0 else 0.0)) for i, z in reversed(list(enumerate(zs)))]
    rx, rz = half_width(Z_STERN) - 0.03, Z_STERN - RAKE
    path += [(0.6 * rx, sheer(Z_STERN), rz), (0.0, sheer(Z_STERN), rz), (-0.6 * rx, sheer(Z_STERN), rz)]
    rail(kr, path, 0.065, 0.6, M["paint"], CREAM, n=10, v_len=0.4)

    # ---- Floor: six boards along z with shallow grooves, then the cream foredeck over the bow.
    kf = K.Kit("Floor")

    def floor_ring(z):
        xf = max(0.02, inner_x(z, FLOOR) - 0.005)
        top = [(-xf, FLOOR, z)]
        for b in range(1, 6):
            xb = -xf + 2 * xf * b / 6
            top += [(xb - 0.01, FLOOR, z), (xb, FLOOR - 0.012, z), (xb + 0.01, FLOOR, z)]
        top.append((xf, FLOOR, z))
        return top + [(xf, FLOOR - 0.03, z), (-xf, FLOOR - 0.03, z)]

    fzs = [-1.8 + 3.15 * i / 13 for i in range(14)]
    kf.ring_grid([[(0.0, FLOOR - 0.015, fzs[0])]] + [floor_ring(z) for z in fzs] + [[(0.0, FLOOR - 0.015, fzs[-1])]],
                 [[(0.5, 0.0)]] + [[(j / 19 * 2.0, z / 0.6) for j in range(20)] for z in fzs] + [[(0.5, 1.0)]],
                 M["wood"], PLANK)

    def deck_ring(z):
        yt, xt = sheer(z) - 0.06, max(0.012, inner_x(z, sheer(z) - 0.06) - 0.004)
        return ([(-xt + 2 * xt * j / 8, yt, z) for j in range(9)] +
                [(xt - 2 * xt * j / 8, yt - 0.04, z) for j in range(9)])

    dzs = [1.45 + 0.63 * i / 7 for i in range(8)]
    kf.ring_grid([[(0.0, sheer(1.45) - 0.08, 1.45)]] + [deck_ring(z) for z in dzs] +
                 [[(0.0, sheer(Z_STEM) - 0.08, Z_STEM)]],
                 [[(0.5, 0.0)]] + [[(j / 18, z / 0.6) for j in range(19)] for z in dzs] + [[(0.5, 1.0)]],
                 M["paint"], CREAM)

    # ---- Bench: a thick plank across the boat at the bench station, two block feet down to the floor.
    kb = K.Kit("Bench")
    kb.rbox((0.0, BENCH_TOP - 0.05, BENCH_Z), (2.03, 0.1, 0.42), 0.03, M["paint"], BENCH)
    for sx in (-0.55, 0.55):
        kb.rbox((sx, 0.175, BENCH_Z), (0.12, 0.35, 0.3), 0.02, M["paint"], BENCH)

    # ---- Motor: the outboard clamped to the transom: a rounded cowl, the tiller, the leg and its lower unit.
    km = K.Kit("Motor")
    km.rbox((0.0, 0.95, -2.35), (0.36, 0.42, 0.48), 0.08, M["paint"], COWL)
    km.beam((0.0, 0.88, -2.28), (0.0, 0.9, -1.85), 0.06, 0.07, 0.02, M["paint"], COWL)
    km.beam((0.0, 0.76, -2.35), (0.0, -0.42, -2.4), 0.1, 0.14, 0.03, M["metal"], LEG, up=(0, 0, 1))
    km.lathe((0.0, -0.42, -2.41), [(0.0, -0.1), (0.045, -0.085), (0.065, -0.03), (0.065, 0.03), (0.045, 0.08),
                                   (0.0, 0.095)], M["metal"], LEG, d=(0, 0, 1), n=10)

    # ---- Propeller: three rounded blades about the hub, its own node at the hub so the engine can spin it.
    kp = K.Kit("Propeller")
    kp.lathe((0.0, -0.42, -2.52), [(0.0, -0.05), (0.04, -0.04), (0.045, 0.0), (0.04, 0.04), (0.0, 0.05)],
             M["metal"], PROP, d=(0, 0, 1), n=8)
    for j in range(3):
        a = math.tau * j / 3
        kp.rbox((0.13 * math.cos(a), -0.42 + 0.13 * math.sin(a), -2.52), (0.2, 0.11, 0.03), 0.014,
                M["metal"], PROP, rot=K.game_rot(roll=a))

    # ---- Mast: a pole from the floor by the stern up past the rim, a ball on top.
    kmast = K.Kit("Mast")
    kmast.tube([(0.32, 0.0, -1.85), (0.32, 2.4, -1.85)], 0.035, M["metal"], MAST, n=8, v_len=0.5)
    kmast.lathe((0.32, 2.4, -1.85), [(0.0, -0.045), (0.028, -0.035), (0.05, 0.0), (0.028, 0.035), (0.0, 0.045)],
                M["metal"], MAST, n=8)

    # ---- Pennant: a flat triangle flying aft from the mast, a white disc on each face.
    kpenn = K.Kit("Pennant")
    kpenn.extrude([(0.0, -0.19), (0.0, 0.19), (-0.6, 0.0)], -0.03, 0.03, M["cloth"], PENNANT,
                  rot=K.game_rot(yaw=-math.pi / 2), at=(0.32, 2.14, -1.85))
    for sx in (0.0315, -0.0315):
        kpenn.lathe((0.32 + sx, 2.16, -2.03), [(0.0, 0.0), (0.09, 0.0)], M["cloth"], WHITE,
                    d=(1 if sx > 0 else -1, 0, 0), n=10)

    # ---- Life ring: a torus lying on the foredeck, tilted with it, four white bands.
    klr = K.Kit("LifeRing")
    c = Vector((-0.35, sheer(1.65) + 0.02, 1.65))
    R = K.game_rot(pitch=math.radians(-15.0))
    path = [tuple(c + R @ Vector((0.22 * math.cos(a), 0.0, 0.22 * math.sin(a))))
            for a in (math.tau * i / 20 for i in range(20))]
    faces = klr.tube(path, 0.065, M["paint"], RING, n=8, closed_path=True, v_len=0.3)
    for idx, f in enumerate(faces):
        if idx // 8 % 5 < 2:
            for lp in f.loops:
                lp[klr.col] = (*K.lin(WHITE), 1.0)

    # ---- Lantern: a base, the glass (its own kit) and a cap, on the foredeck.
    lant_y = sheer(1.75)
    klant = K.Kit("Lantern")
    klant.lathe((0.3, lant_y, 1.75), [(0.0, -0.06), (0.085, -0.06), (0.085, -0.03), (0.06, 0.0), (0.06, 0.02),
                                      (0.0, 0.02)], M["metal"], LANTERN, n=12)
    klant.lathe((0.3, lant_y + 0.18, 1.75), [(0.0, 0.0), (0.075, 0.0), (0.09, 0.02), (0.09, 0.045), (0.05, 0.06),
                                             (0.02, 0.07), (0.0, 0.075)], M["metal"], LANTERN, n=12)
    kglass = K.Kit("Lantern_Glass")
    kglass.lathe((0.3, lant_y + 0.02, 1.75), [(0.0, 0.0), (0.06, 0.0), (0.06, 0.16), (0.0, 0.16)],
                 M["glass"], GLASS, n=12)

    # ---- Finish every part, put the two moving parts' origins on their pivots, and the sockets on the hull.
    hull, rim, floor, bench, motor = finish_kit(k), finish_kit(kr), finish_kit(kf), finish_kit(kb), finish_kit(km)
    prop, mast, pennant = finish_kit(kp), finish_kit(kmast), finish_kit(kpenn)
    ring, lantern, glass = finish_kit(klr), finish_kit(klant), finish_kit(kglass)
    for ob, at in ((prop, (0.0, -0.42, -2.52)), (pennant, (0.32, 2.14, -1.85))):
        hb = K.G(*at)
        ob.data.transform(Matrix.Translation(-hb))
        ob.location = hb

    obs = [hull, rim, floor, bench, motor, prop, mast, pennant, ring, lantern, glass]
    sockets = []
    for name, at in (("FX_Lantern", (0.3, lant_y + 0.1, 1.75)), ("FX_Wake", (0.0, 0.0, -2.2)),
                     ("Seat", (0.0, BENCH_TOP, BENCH_Z)), ("Kneel", (-0.62, FLOOR, 0.55)),
                     ("BowLine", (-0.95, sheer(1.4), 1.4)), ("SternLine", (-1.0, sheer(-1.5), -1.5)),
                     ("MotorTop", (0.0, 1.18, -2.35))):
        e = bpy.data.objects.new(name, None)
        bpy.context.scene.collection.objects.link(e)
        e.parent = hull
        e.location = K.G(*at)
        e.empty_display_size = 0.12
        sockets.append(e)

    export_all(obs, sockets, "game/props/boat.glb")

    lo_x, hi_x = min(v.co.x for v in hull.data.vertices), max(v.co.x for v in hull.data.vertices)
    lo_z, hi_z = min(v.co.y for v in hull.data.vertices), max(v.co.y for v in hull.data.vertices)
    print("BOAT", {"length": round(hi_z - lo_z, 2), "beam": round(hi_x - lo_x, 2), "sheer": SHEER,
                   "tris": K.tris(obs)})
    print("INNER_OK", inner_outside(zs, rings_o, rings_i) == 0)
    return obs


if __name__ == "__main__":
    obs = build()
    if "review" in ARGS:
        K.review(obs, os.path.join(ARGS[ARGS.index("review") + 1], "boat.png"), views=((35, 22), (90, 4), (200, 30)), size=420)
