"""Round 4 look renders: the girl and the boy (close-up body, our head and the default hair), front, three-quarter (the
angle of David's mannequin), side and back, for setting beside his reference while designing.

  Blender -b --factory-startup -P art/characters/r15/look_r15.py -- <out_dir> [build] [flat] [world] [bodies=girl,boy:<tag>,...]
                                                                   [labels=a|b|...] [views=front,three_quarter,side,back]

build: rebuild both bodies first (build_body.build). flat: flat shading (the reference is faceted). world: the world body
(778 tris) instead of the close-up one. <body>:<tag>: a tagged build (r15_<body>_<tag>_hd.glb), e.g. the head-size strip.
"""
import bpy, math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, ".."))
import kit  # noqa: E402
import build_body as bb  # noqa: E402

ARGS = sys.argv[sys.argv.index("--") + 1:]
OUT = ARGS[0]
FLAGS = set(a for a in ARGS[1:] if "=" not in a)
OPTS = dict(a.split("=", 1) for a in ARGS[1:] if "=" in a)
BODIES = OPTS.get("bodies", "girl,boy").split(",")
os.makedirs(OUT, exist_ok=True)
if "build" in FLAGS:
    for b in BODIES: bb.build(b)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sun = kit.render_setup(sc)
# A key light from the front left over a dimmer sky, as in David's mannequin image, so the forms read.
sun.data.energy = 4.2
sun.rotation_euler = (math.radians(50), 0, math.radians(-28))
bg = next(n for n in sc.world.node_tree.nodes if n.type == "BACKGROUND"); bg.inputs[1].default_value = 0.55


def imported(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before]


def alive(o):
    try: return bool(o.name)
    except ReferenceError: return False


def body(item, x):
    name, _, tag = item.partition(":")
    if tag:
        new = imported(os.path.join(HERE, "out", f"r15_{name}_{tag}_{'preview' if 'world' in FLAGS else 'hd'}.glb"))
    else:
        new = imported(os.path.join(HERE, "out", f"r15_{name}_preview.glb"))
        if "world" not in FLAGS:   # the close-up body under the preview's head and hair
            for o in [o for o in new if o.type == "MESH" and o.name.startswith("R15_Body")]: bpy.data.objects.remove(o, do_unlink=True)
            hd = imported(os.path.join(HERE, "out", f"r15_{name}_hd.glb"))
            for o in hd:
                if o.type == "MESH" and o.name.startswith("R15_Body"): o.parent = None; new.append(o)
                elif alive(o): bpy.data.objects.remove(o, do_unlink=True)
    turn = bpy.data.objects.new("Turn", None); sc.collection.objects.link(turn)
    new = [o for o in new if alive(o)]
    for o in new:
        if o.parent is None: o.parent = turn
        if o.type == "MESH" and o.name.startswith("R15_Body"):
            for p in o.data.polygons: p.use_smooth = "flat" not in FLAGS
    turn.location.x = x
    return turn


STEP = 0.84
turns = [body(b, (i - (len(BODIES) - 1) / 2) * STEP) for i, b in enumerate(BODIES)]
for i, text in enumerate(OPTS["labels"].split("|") if "labels" in OPTS else []):
    cu = bpy.data.curves.new("L", "FONT"); cu.body = text; cu.size = 0.07; cu.align_x = "CENTER"
    ob = bpy.data.objects.new("L_" + text, cu); sc.collection.objects.link(ob)
    ob.location = ((i - (len(BODIES) - 1) / 2) * STEP, -0.75, 0.0); ob.rotation_euler = (math.radians(90) - math.radians(8), 0, 0)
    cu.materials.append(kit.material("Ink", "#2b2b30", rough=1.0))
for m in bpy.data.materials:
    if m.node_tree:
        for n in m.node_tree.nodes:
            if n.type == "BSDF_PRINCIPLED": n.inputs["Roughness"].default_value = 0.9
kit.show_vertex_colors(sc)
bpy.ops.mesh.primitive_plane_add(size=1); g = bpy.context.object; g.scale = (6, 6, 1)
g.data.materials.append(kit.material("Ground", "#a9bfa9", rough=1.0))
cd = bpy.data.cameras.new("Cam"); cd.type = "ORTHO"; cd.ortho_scale = 1.9 + max(0, len(BODIES) - 2) * 0.84
cam = bpy.data.objects.new("Cam", cd); sc.collection.objects.link(cam); sc.camera = cam
pitch = math.radians(8)
cam.rotation_euler = (math.radians(90) - pitch, 0, 0)
cam.location = (0, -8 * math.cos(pitch), 0.8 + 8 * math.sin(pitch))
sc.render.resolution_x, sc.render.resolution_y = int(1000 * cd.ortho_scale / 1.9), 900
cd.sensor_fit = "VERTICAL"; cd.ortho_scale = 1.8
VIEWS = OPTS.get("views", "front,three_quarter,side,back").split(",")
for view, yaw in (("front", 0), ("three_quarter", -35), ("side", -90), ("back", 180)):
    if view not in VIEWS: continue
    for t in turns: t.rotation_euler.z = math.radians(yaw)
    sc.render.filepath = os.path.join(OUT, f"{view}.png")
    bpy.ops.render.render(write_still=True)
