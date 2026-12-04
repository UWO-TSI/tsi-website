# Blender: her keypoints projected through the side camera (render_cycle.py's), as JSON per frame, image pixels.
import bpy, sys, json, os
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
A = sys.argv[sys.argv.index("--") + 1:]
GLB, ACT, OUT, N = A[0], A[1], A[2], int(A[3]); START = float(os.environ.get("START", 0))
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.fps = 30
bpy.ops.import_scene.gltf(filepath=GLB)
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE"); act = bpy.data.actions[ACT]
arm.animation_data_create(); arm.animation_data.action = act
if act.slots: arm.animation_data.action_slot = act.slots[0]
sc.render.resolution_x, sc.render.resolution_y = 576, 512
cd = bpy.data.cameras.new("c"); cam = bpy.data.objects.new("c", cd); sc.collection.objects.link(cam); sc.camera = cam
cd.lens = 106; cam.location = Vector((7.2, 0, 0.62)); cam.rotation_euler = (Vector((0, 0, 0.62)) - cam.location).to_track_quat("-Z", "Y").to_euler()
def px(p):
    v = world_to_camera_view(sc, cam, p); return [round(v.x * 576, 1), round((1 - v.y) * 512, 1)]
B = arm.pose.bones; W = arm.matrix_world
def head(n): return W @ B[n].head
def tail(n): return W @ B[n].tail
start, end = act.frame_range; span = end - start; out = []
for i in range(N):
    t = start + (START + i) % span; sc.frame_set(int(t), subframe=t - int(t))
    hd = head("Head"); ht = tail("Head")
    k = {"head": px(hd + (ht - hd) * 0.55), "hip": px((head("LeftUpperLeg") + head("RightUpperLeg")) / 2),
         "neck": px(hd), "shoulder": px((head("LeftUpperArm") + head("RightUpperArm")) / 2),
         "lfoot": px((head("LeftFoot") + head("LeftToeBase")) / 2), "rfoot": px((head("RightFoot") + head("RightToeBase")) / 2), "lhand": px(head("LeftHand") + (head("LeftHand") - head("LeftLowerArm")).normalized() * 0.1), "rhand": px(head("RightHand") + (head("RightHand") - head("RightLowerArm")).normalized() * 0.1),
         "lknee": px(head("LeftLowerLeg")), "rknee": px(head("RightLowerLeg")), "lelbow": px(head("LeftLowerArm")), "relbow": px(head("RightLowerArm")),
         "lankle": px(head("LeftFoot")), "rankle": px(head("RightFoot")), "lsh": px(head("LeftUpperArm")), "rsh": px(head("RightUpperArm")),
         "lhipj": px(head("LeftUpperLeg")), "rhipj": px(head("RightUpperLeg"))}
    out.append(k)
json.dump(out, open(OUT, "w")); print("keypts", len(out), "head bone len", (ht - hd).length)
