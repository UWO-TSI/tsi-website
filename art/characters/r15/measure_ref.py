"""Measure Roblox's official R15 reference rig (github.com/Roblox/avatar Legacy/rigs/R15_Block.fbx, fetched into the
untracked ref/ folder) and write r15_reference.json: the joint tree, the joint (bone head) positions, each part's box and
the attachments, in studs, glTF axes (Y up, the face toward +Z). Numbers only: no Roblox mesh is kept or shipped.

  Blender -b --factory-startup -P art/characters/r15/measure_ref.py
"""
import bpy, json, os
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=os.path.join(HERE, "ref", "R15_Block.fbx"))
arm = next(o for o in bpy.context.scene.objects if o.type == "ARMATURE")
K = 1.0 / arm.scale.x  # the FBX armature is scaled 0.01: its local units are studs


def g(v):  # Blender world (Z up, face -Y) -> glTF (Y up, face +Z), studs
    v = Vector(v) * K
    return [round(v.x, 4), round(v.z, 4), round(-v.y, 4)]


joints = {}
for b in arm.data.bones:
    joints[b.name] = {"parent": b.parent.name if b.parent else None, "pos": g(arm.matrix_world @ b.head_local)}
parts, atts = {}, {}
for o in bpy.context.scene.objects:
    if o.type != "MESH":
        continue
    cs = [o.matrix_world @ Vector(c) for c in o.bound_box]
    lo, hi = g([min(c[i] for c in cs) for i in range(3)]), g([max(c[i] for c in cs) for i in range(3)])
    box = {"min": [min(a, b) for a, b in zip(lo, hi)], "max": [max(a, b) for a, b in zip(lo, hi)]}
    if o.name.endswith("_Geo"):
        parts[o.name[:-4]] = box
    elif o.name.endswith("_Att"):
        atts[o.name[:-4]] = {"bone": o.parent_bone, "pos": g(o.matrix_world.translation)}
floor = min(p["min"][1] for p in parts.values())
out = {"source": "Roblox's official R15 reference rig, github.com/Roblox/avatar Legacy/rigs/R15_Block.fbx (measured by measure_ref.py)",
       "units": "studs, glTF axes (Y up, face +Z); the FBX's floor is y = %.4f" % floor,
       "floor": round(floor, 4), "joints": joints, "parts": parts, "attachments": atts}
json.dump(out, open(os.path.join(HERE, "r15_reference.json"), "w"), indent=1)
print("WROTE", len(joints), "joints", len(parts), "parts", len(atts), "attachments, floor", floor)
