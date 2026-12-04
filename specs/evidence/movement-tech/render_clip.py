"""Her movement-tech clips rendered in place (lane movement-tech): the dashes, the slide set, the strafes.

  Blender -b --factory-startup -P specs/evidence/movement-tech/render_clip.py -- <glb> <action> <out_dir> <frames> <view> [w h]

<view>: "left" (level at her hip, from her left), "right", "front", "back", "q" (three-quarter front left, a little
above). One-shots are held on their last frame past their end (env LOOP=1 wraps them). env RATE as render_cycle.py.
A ground grid every 0.5 m shows where the feet and hands meet the floor. Writes <out_dir>/f_0000.png and on.
"""
import bpy, math, os, sys
from mathutils import Vector

A = sys.argv[sys.argv.index("--") + 1:]
GLB, ACTION, OUT, N, VIEW = A[0], A[1], A[2], int(A[3]), A[4]
W, H = (int(A[5]), int(A[6])) if len(A) > 6 else (576, 512)
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps = 30  # before the import: the importer keys the actions at this rate
bpy.ops.import_scene.gltf(filepath=GLB)
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
act = bpy.data.actions.get(ACTION)
if act is None:
    raise SystemExit(f"no action {ACTION}: {[a.name for a in bpy.data.actions]}")
arm.animation_data_create()
arm.animation_data.action = act
if hasattr(arm.animation_data, "action_slot") and act.slots:
    arm.animation_data.action_slot = act.slots[0]
for t in arm.animation_data.nla_tracks[:]:
    arm.animation_data.nla_tracks.remove(t)

sc = bpy.context.scene
sc.render.fps = 30
sc.render.resolution_x, sc.render.resolution_y = W, H
for eng in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE"):
    try:
        sc.render.engine = eng
        break
    except TypeError:
        pass
sc.render.film_transparent = False
# The target's look: a pale sky, a dark blue-grey floor, one soft sun casting the blob of shadow under her.
world = bpy.data.worlds.new("w")
sc.world = world
world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs[0].default_value = (0.55, 0.75, 0.92, 1)
bg.inputs[1].default_value = 0.9
bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, 0))
floor = bpy.context.object
m = bpy.data.materials.new("floor")
m.use_nodes = True
p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
p.inputs["Base Color"].default_value = (0.16, 0.18, 0.24, 1)
p.inputs["Roughness"].default_value = 0.9
floor.data.materials.append(m)
# A light grid on the floor every 0.5 m (contacts read against it).
gm = bpy.data.materials.new("grid"); gm.use_nodes = True
gp = next(n for n in gm.node_tree.nodes if n.type == "BSDF_PRINCIPLED"); gp.inputs["Base Color"].default_value = (0.5, 0.55, 0.65, 1)
for k in range(-12, 13):
    for rot, loc in (((0, 0, 0), (k * 0.5, 0, 0.002)), ((0, 0, math.pi / 2), (0, k * 0.5, 0.002))):
        bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=rot)
        o = bpy.context.object; o.scale = (0.012, 12, 1); o.data.materials.append(gm)
if os.environ.get("ALPHA"):  # her alone on a transparent ground, for silhouette overlays
    sc.render.film_transparent = True
    floor.hide_render = True
bpy.ops.object.light_add(type="SUN", location=(0, 0, 10))
sun = bpy.context.object
sun.data.energy = 3.5
sun.rotation_euler = (math.radians(20), math.radians(-10), 0)

# She faces Blender -Y (glTF +Z), so her left is +X.
cam_data = bpy.data.cameras.new("cam")
cam = bpy.data.objects.new("cam", cam_data)
sc.collection.objects.link(cam)
sc.camera = cam
VIEWS = {  # camera location, look-at (she faces Blender -Y, her left is +X), lens
    "left": ((7.2, 0, 0.75), (0, 0, 0.75), 70), "right": ((-7.2, 0, 0.75), (0, 0, 0.75), 70),
    "front": ((0, -7.2, 0.75), (0, 0, 0.75), 70), "back": ((0, 7.2, 0.75), (0, 0, 0.75), 70),
    "q": ((4.6, -5.2, 2.2), (0, 0, 0.6), 60),
}
loc, aim, lens = VIEWS[VIEW]
cam_data.lens = lens
target = Vector(aim)
cam.location = Vector(loc)
d = target - cam.location
cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()

start, end = act.frame_range
span = end - start
for i in range(N):
    u = float(os.environ.get("START", 0)) + i * float(os.environ.get("RATE", 1))
    t = start + ((u % span) if os.environ.get("LOOP") else min(u, span)) if span > 0 else start
    sc.frame_set(int(t), subframe=t - int(t))
    sc.render.filepath = os.path.join(OUT, f"f_{i:04d}.png")
    bpy.ops.render.render(write_still=True)
print("rendered", N, "frames of", ACTION, act.frame_range)
