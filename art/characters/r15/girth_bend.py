"""Bent-pose check for the girth variants (lane character-run round 3): the girl at girth 0, 20 and 40 side by side,
elbows bent forward, the left hip lifted with the knee bent, so the elbow and knee creases show.

  Blender -b --factory-startup -P art/characters/r15/girth_bend.py -- <out_dir> [build] [tags]

tags (round 5): comma-separated build suffixes after r15_dl_<build>, "0" for the plain model, e.g. "g15_h115";
default "0,g20,g40". One tag frames that body alone and closer.

Writes <out_dir>/bend_<build>_<yaw>.png for a three-quarter (30) and a side (90) view.
"""
import bpy, math, os, sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, ".."))
import kit  # noqa: E402

ARGS = sys.argv[sys.argv.index("--") + 1:]
OUT = ARGS[0]
BUILD = ARGS[1] if len(ARGS) > 1 else "girl"
TAGS = (ARGS[2] if len(ARGS) > 2 else "0,g20,g40").split(",")
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
SUN = kit.render_setup(sc)
SUN.data.energy = 4.2
SUN.rotation_euler = (math.radians(50), 0, math.radians(-28))
next(n for n in sc.world.node_tree.nodes if n.type == "BACKGROUND").inputs[1].default_value = 0.55

POSE = {("LeftLowerArm", 0): -110, ("RightLowerArm", 0): -125, ("LeftUpperLeg", 0): -80, ("LeftLowerLeg", 0): 100,
        ("RightLowerLeg", 0): 30, ("RightUpperArm", 0): -25}
turns = []
for i, g in enumerate(TAGS):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(HERE, "out", f"r15_dl_{BUILD}{'' if g == '0' else '_' + g}.glb"))
    new = [o for o in bpy.data.objects if o not in before]
    rig = next(o for o in new if o.type == "ARMATURE")
    for pb in rig.pose.bones:
        pb.rotation_mode = "XYZ"
    for (bone, ax), deg in POSE.items():
        e = list(rig.pose.bones[bone].rotation_euler); e[ax] = math.radians(deg); rig.pose.bones[bone].rotation_euler = e
    turn = bpy.data.objects.new("Turn", None); sc.collection.objects.link(turn)
    for o in new:
        if o.parent is None: o.parent = turn
    turn.location.x = (i - (len(TAGS) - 1) / 2) * 1.0
    turns.append(turn)
    cu = bpy.data.curves.new("L", "FONT"); cu.body = "girth 0" if g == "0" else g.replace("g", "girth ").replace("_h", ", head x0."); cu.size = 0.09; cu.align_x = "CENTER"
    lb = bpy.data.objects.new("L", cu); sc.collection.objects.link(lb)
    lb.location = ((i - (len(TAGS) - 1) / 2) * 1.0, -0.6, -0.16); lb.rotation_euler = (math.radians(90), 0, 0)
    cu.materials.append(kit.material("Ink", "#2b2b30", rough=1.0))
bpy.ops.mesh.primitive_plane_add(size=1); gr = bpy.context.object; gr.scale = (6, 4, 1)
gr.data.materials.append(kit.material("Ground", "#a9bfa9", rough=1.0))
cd = bpy.data.cameras.new("Cam"); cd.type = "ORTHO"; cd.ortho_scale = 3.9 if len(TAGS) > 1 else 2.0
cam = bpy.data.objects.new("Cam", cd); sc.collection.objects.link(cam); sc.camera = cam
cam.location, cam.rotation_euler = (0, -8.0, 1.02 if len(TAGS) > 1 else 0.95), (math.radians(90), 0, 0)
sc.render.resolution_x, sc.render.resolution_y = (1500, 900) if len(TAGS) > 1 else (900, 1000)
for yaw in (30, 90):
    for t in turns: t.rotation_euler.z = math.radians(yaw)
    sc.render.filepath = os.path.join(OUT, f"bend_{BUILD}{'' if len(TAGS) > 1 else '_' + TAGS[0]}_{yaw}.png")
    bpy.ops.render.render(write_still=True)
print("BEND DONE")
