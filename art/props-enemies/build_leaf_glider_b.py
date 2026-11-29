"""The glider leaf for the 2 m body (lane body-2m, reference specs/evidence/body-2m/leaf-ref/leaf-sheet-b.png): a round cupped blade with a wavy raised rim, a raised midrib and lighter veins (texture, not geometry), on a thin curved stem that ends below the fist in a fern curl.
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P art/props-enemies/build_leaf_glider_b.py [-- render <dir>]
Writes web/public/assets/game/props/leaf-glider-b.glb. Rig units (the engine draws it at 1.3 x 1.4 for her), Blender Z up, her front is -Y, the origin is the grip (her right fist, raised overhead in the Glide clip), +X her left."""
import bpy, math, os, sys
import numpy as np
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "art", "characters"))
import kit  # noqa: E402

OUT = os.path.join(ROOT, "web", "public", "assets", "game", "props", "leaf-glider-b.glb")
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

C = Vector((0.0, -0.05, 0.27))     # blade centre from the grip: her fist is over her head in the Glide clip
R = 0.385                          # blade radius (about 1.4 m across in game)
TILT = math.radians(-12)           # about X: the tip (front, -Y) raised
CUP = 0.12                         # how far the edge rises above the centre
RIM_UP, WAVE_Z, WAVE_R, LOBES = 0.03, 0.015, 0.04, 9
MIDRIB_UP = 0.012
RHO = [0.0, 0.3, 0.6, 0.85, 0.95, 1.0]                 # rings, centre to rim
BACK = math.pi / 2                                     # the base notch's angle (+Y, behind her head)

bpy.ops.wm.read_factory_settings(use_empty=True)


def ang(d):
    """Wrap an angle into (-pi, pi]."""
    d = math.fmod(d + math.pi, 2 * math.pi)
    if d <= 0:
        d += 2 * math.pi
    return d - math.pi


def blade_local(rho, th):
    """The blade with its centre at the origin: a round disc whose rim waves and lifts, a notch at the base and a
    raised midrib along the front-back axis."""
    r = R * rho * (1 + WAVE_R * math.sin(LOBES * th + 1.0) * rho ** 3) * (1 - 0.18 * math.exp(-(ang(th - BACK) / 0.25) ** 2))
    z = CUP * rho ** 2 + (RIM_UP + WAVE_Z * math.sin(LOBES * th)) * (1.0 if rho >= 1.0 else 0.0)
    if abs(ang(th + math.pi / 2)) <= 0.001 or abs(ang(th - BACK)) <= 0.001:
        z += MIDRIB_UP * (1 - rho)
    return Vector((r * math.cos(th), r * math.sin(th), z))


def blade_point(rho, th):
    return Matrix.Rotation(TILT, 3, "X") @ blade_local(rho, th) + C


def uv_of(rho, th):
    r = R * rho
    return (0.5 + r * math.cos(th) / (2.2 * R), 0.5 + r * math.sin(th) / (2.2 * R))


# ---- the veins as a texture: a midrib base to tip, five pairs of side veins branching off (face colour, on the image)
VEIN_PX = 256
rgba = np.ones((VEIN_PX, VEIN_PX, 4))
rgba[..., :3] = (0x86 / 255, 0xC4 / 255, 0x6A / 255)
gx, gy = np.meshgrid((np.arange(VEIN_PX) + 0.5) / VEIN_PX * 2.2 * R - 1.1 * R,
                     1.1 * R - (np.arange(VEIN_PX) + 0.5) / VEIN_PX * 2.2 * R)


def vein_mask(pts, hw0, hw1):
    m = np.zeros(gx.shape, bool)
    for i, (a, b_) in enumerate(zip(pts[:-1], pts[1:])):
        dx, dy = b_[0] - a[0], b_[1] - a[1]
        t = np.clip(((gx - a[0]) * dx + (gy - a[1]) * dy) / (dx * dx + dy * dy), 0.0, 1.0)
        d = np.hypot(gx - (a[0] + t * dx), gy - (a[1] + t * dy))
        m |= d < hw0 + (hw1 - hw0) * (i + t) / (len(pts) - 1)
    return m


veins = vein_mask([(0, 0.92 * R), (0, 0.3 * R), (0, -0.3 * R), (0, -0.97 * R)], 0.016, 0.006)
for s in (-1, 1):
    for y0, a in [(0.55, 0.5), (0.3, 0.75), (0.05, 0.95), (-0.2, 1.05), (-0.45, 1.1)]:
        p0, p1, p2 = ((0, y0 * R),
                      (s * 0.5 * R * math.sin(a), (y0 - 0.12 * math.cos(a)) * R),
                      (s * 0.85 * R * math.sin(a), (y0 - 0.45 * math.cos(a) - 0.08) * R))
        veins |= vein_mask([((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
                             (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1])
                            for t in [i / 8 for i in range(9)]], 0.009, 0.004)
rgba[veins] = (0xC8 / 255, 0xE5 / 255, 0x9A / 255, 1)
if "render" in ARGS:
    os.makedirs(ARGS[ARGS.index("render") + 1], exist_ok=True)
    kit.image("T_LeafVeins_review", rgba, os.path.join(ARGS[ARGS.index("render") + 1], "leafb_veins.png"))
img = kit.image("T_LeafVeins", rgba)
mats = {"M_Leaf": kit.material("M_Leaf", image=img), "M_Vein": kit.material("M_Vein", "#C8E59A"),
        "M_Stem": kit.material("M_Stem", "#6F9A45")}

SPOKES = [2 * math.pi * k / 32 for k in range(32)]

pc = kit.Piece(region="torso", mat="M_Leaf")
below = C - Vector((0, 0, 1))
uvs = {}


def bv(p, rho, th):
    vert = pc.v(p)
    uvs[vert] = uv_of(rho, th)
    return vert


n = len(SPOKES)
centre = bv(blade_point(0, 0), 0, 0)
rings = [[bv(blade_point(rho, th), rho, th) for th in SPOKES] for rho in RHO[1:]]
for k in range(n):
    pc.mat = "M_Leaf"
    fan = [centre, rings[0][k], rings[0][(k + 1) % n]]
    pc.f(fan, below, uv=[uvs[v] for v in fan])
for i in range(len(rings) - 1):
    for k in range(n):
        k2 = (k + 1) % n
        pc.mat = "M_Vein" if i == len(rings) - 2 else "M_Leaf"
        quad = [rings[i][k], rings[i][k2], rings[i + 1][k2], rings[i + 1][k]]
        pc.f(quad, below, uv=[uvs[v] for v in quad])

# The stem: a fern curl under the fist, up through it, then a smooth rise and bend back to the notch.
pc.mat = "M_Stem"
pc.tube([(0.03, 0, -0.045), (0.04, 0, -0.058), (0.033, 0, -0.075), (0.012, 0, -0.072), (0.0, 0, -0.05),
         (0.0, 0, 0.0), (0.0, 0, 0.06), (0.0, 0.03, 0.12), (0.0, 0.08, 0.165), (0.0, 0.14, 0.195),
         (0.0, 0.2, 0.21), (0.0, 0.25, 0.215), tuple(blade_point(0.9, BACK) - Vector((0, 0, 0.01)))],
        [0.006, 0.008, 0.009, 0.01, 0.011, 0.012, 0.012, 0.012, 0.0115, 0.011, 0.0105, 0.01, 0.009], sides=5, tip=False)

leaf = pc.finish("leaf-glider-b", None, mats, sharp=50, grad=(0.82, 1.0))
print(f"MODEL leaf-glider-b tris={kit.ntris(leaf)}")
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.object.select_all(action="DESELECT")
leaf.select_set(True)
bpy.context.view_layer.objects.active = leaf
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_yup=True, export_normals=True,
                          export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_skins=False, export_animations=False)


# ================================================================ review sheet: the leaf alone
if "render" in ARGS:
    out = ARGS[ARGS.index("render") + 1]
    os.makedirs(out, exist_ok=True)
    sc = bpy.context.scene
    kit.render_setup(sc)
    sc.render.film_transparent = False
    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
    cam.data.type = "ORTHO"
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.render.resolution_x = sc.render.resolution_y = 420

    def shot(name, target, yaw, elev, scale):
        e, a = math.radians(elev), math.radians(yaw)
        d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
        cam.location = Vector(target) + d * 10
        cam.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
        cam.data.ortho_scale = scale
        cam.data.clip_end = 40
        kit.show_vertex_colors(sc)
        sc.render.filepath = os.path.join(out, name)
        bpy.ops.render.render(write_still=True)

    shot("leafb_top.png", C, 25, 62, 1.2)
    shot("leafb_front.png", (0.1, 0, 0.15), 0, 8, 1.0)
    shot("leafb_side.png", (0.1, 0, 0.15), -90, 8, 1.0)
    print("RENDER_OK", out)
