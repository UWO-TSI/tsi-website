"""Her clips back to back on a scrolling ground (lane movement): the sprint start and stop, where the game moves her.

  SEQ='[[action, from_s, frames, rate, loop], ...]' TRAVEL='[m, ...]' \
    Blender -b --factory-startup -P specs/evidence/movement/render_seq.py -- <glb> <out_dir> side|back

Each step plays <frames> output frames of <action> from <from_s> seconds at <rate>, looping or held at its end. TRAVEL
gives how far she has gone (m) at each output frame: a row of floor stripes every 0.5 m moves back by it, so a planted
foot can be seen to hold the ground. The camera, light and look are render_cycle.py's; the default size is 576 x 512.
"""
import bpy, json, math, os, sys
from mathutils import Vector

A = sys.argv[sys.argv.index("--") + 1:]
GLB, OUT, VIEW = A[0], A[1], A[2]
W, H = 576, 512
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps = 30  # before the import: the importer keys the actions at this rate
bpy.ops.import_scene.gltf(filepath=GLB)
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
act = bpy.data.actions[json.loads(os.environ["SEQ"])[0][0]]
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
if VIEW == "side":
    cam_data.lens = float(os.environ.get("LENS", 106))  # 106: her hip-to-head length the reference's size (about 170 px)
    aim = float(os.environ.get("AIM", 0.62))  # page 3's taller gaits: AIM 0.95, LENS 85
    target = Vector((0, 0, aim))
    cam.location = Vector((7.2, 0, aim))
else:
    cam_data.lens = 35
    target = Vector((0, 0, 1.55))
    cam.location = Vector((1.0, 2.6, 1.9))
d = target - cam.location
cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


# A sequence: [[action, from_s, frames, rate]], and the ground's travel (m) per output frame, as JSON in env SEQ / TRAVEL.
seq = json.loads(os.environ["SEQ"]); travel = json.loads(os.environ["TRAVEL"])
bpy.ops.object.empty_add(location=(0, 0, 0)); gnd = bpy.context.object
mk = bpy.data.materials.new("mark"); mk.use_nodes = True
next(n for n in mk.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"].default_value = (0.9, 0.9, 0.85, 1)
for k in range(-60, 61):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, k * 0.5, 0.002)); c = bpy.context.object
    c.scale = (1.4, 0.04 if k % 2 else 0.08, 0.004); c.data.materials.append(mk); c.parent = gnd
i = 0
for name, t0, n, rate, loop in seq:
    a = bpy.data.actions[name]; arm.animation_data.action = a
    if hasattr(arm.animation_data, "action_slot") and a.slots: arm.animation_data.action_slot = a.slots[0]
    s0, s1 = a.frame_range
    for j in range(n):
        t = s0 + min(t0 * 30 + j * rate, s1 - s0) if not loop else s0 + (t0 * 30 + j * rate) % (s1 - s0)
        gnd.location.y = travel[i]
        sc.frame_set(int(t), subframe=t - int(t))
        sc.render.filepath = os.path.join(OUT, f"f_{i:04d}.png"); bpy.ops.render.render(write_still=True); i += 1
print("rendered", i)
