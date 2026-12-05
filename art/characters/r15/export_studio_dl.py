"""Her body (lane body-2m) as a Studio rig: r15_dl_<build>_g15_h115.glb written as an FBX laid out the way build_body's
export_studio lays out the R15 bodies (15 <Part>_Geo pieces skinned to Advanced R15 bones, _Att empties, studs, the
origin at the hips), so Studio imports her the way it imported the kit's bodies and her clips are authored on her
own proportions (2026-11-28, page 2: "run through roblox studio for all animations").

  Blender -b --factory-startup -P art/characters/r15/export_studio_dl.py -- [girl|boy] [tag=_g15_h115]

Studs: her hip is RTHRO_HIP studs up (metres a stud = hip / RTHRO_HIP, as export_studio), so roblox-anim's --hip stays
in studs of the rig the clips were keyed on. The painted face features are left out (Studio drops material colours).
Writes out/r15_dl_<build><tag>.fbx and prints her hip in studs.
"""
import bpy, os, sys
from mathutils import Matrix, Vector
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from build_body import TREE, PARTS, RTHRO_HIP, build_rig, add_empties, imported

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
name = next((a for a in args if "=" not in a), "girl")
tag = dict(a.split("=", 1) for a in args if "=" in a).get("tag", "_g15_h115")
stem = os.path.join(HERE, "out", f"r15_dl_{name}{tag}")

bpy.ops.wm.read_factory_settings(use_empty=True)
objs = imported(stem + ".glb")
arm = next(o for o in objs if o.type == "ARMATURE")
J = {}
for b in arm.data.bones:
    h = arm.matrix_world @ b.head_local
    J[b.name] = [h.x, h.z, -h.y]                       # Blender -> glTF (x, y up, z front)
parts = {}
for o in objs:
    if o.type == "MESH" and o.name.endswith("_Geo"):
        o.data = o.data.copy(); o.data.transform(o.matrix_world)
        for m in list(o.modifiers): o.modifiers.remove(m)
        o.parent = None; o.matrix_world = Matrix.Identity(4)
        parts[o.name[:-4]] = o
assert sorted(parts) == sorted(PARTS), sorted(parts)
for o in objs:
    if o.name not in [p.name for p in parts.values()]:
        bpy.data.objects.remove(o, do_unlink=True)


def ext(part, axis):
    vs = [v.co for v in parts[part].data.vertices]
    return min(v[axis] for v in vs), max(v[axis] for v in vs)


def at_height(part, z, front):
    """The front (or back) surface of a part near height z, as glTF z (front +)."""
    vs = [v.co for v in parts[part].data.vertices if abs(v.co.z - z) < 0.06] or [v.co for v in parts[part].data.vertices]
    return -min(v.y for v in vs) if front else -max(v.y for v in vs)


hip = J["LowerTorso"][1]
k = hip / RTHRO_HIP                                    # metres a stud on her body
ut_lo, ut_hi = ext("UpperTorso", 2)
hd_lo, hd_hi = ext("Head", 2)
head_c = (hd_lo + hd_hi) / 2
A = {"RootAttachment": [0, hip, 0], "WaistCenterAttachment": [0, hip, 0],
     "WaistFrontAttachment": [0, hip, at_height("LowerTorso", hip, True)], "WaistBackAttachment": [0, hip, at_height("LowerTorso", hip, False)],
     "BodyFrontAttachment": [0, (ut_lo + ut_hi) / 2, at_height("UpperTorso", (ut_lo + ut_hi) / 2, True)],
     "BodyBackAttachment": [0, (ut_lo + ut_hi) / 2, at_height("UpperTorso", (ut_lo + ut_hi) / 2, False)],
     "NeckAttachment": list(J["Head"]), "HairAttachment": [0, hd_hi, 0], "HatAttachment": [0, hd_hi, 0],
     "FaceCenterAttachment": [0, head_c, 0], "FaceFrontAttachment": [0, head_c, at_height("Head", head_c, True)]}
for s in ("Left", "Right"):
    sh = J[s + "UpperArm"]
    A[s + "CollarAttachment"] = [0.6 * sh[0], J["Head"][1], 0]
    A[s + "ShoulderAttachment"] = [sh[0], ext(s + "UpperArm", 2)[1], sh[2]]
    lo, hi = ext(s + "Hand", 2)
    A[s + "GripAttachment"] = [J[s + "Hand"][0], hi - 0.55 * (hi - lo), J[s + "Hand"][2]]   # in the closed hand
    A[s + "FootAttachment"] = [J[s + "Foot"][0], 0, J[s + "Foot"][2]]

studs = lambda P: {n: [x / k for x in p] for n, p in P.items()}
Js, As = studs(J), studs(A)
h = Js["LowerTorso"][1]
studio = build_rig({n: [p[0], p[1] - h, p[2]] for n, p in Js.items()}, 0.01, "Armature")   # Blender metres = studs / 100
for n, ob in parts.items():
    ob.data.transform(Matrix.Scale(0.01 / k, 4) @ Matrix.Translation((0, 0, -hip)))
    ob.vertex_groups.clear()
    ob.vertex_groups.new(name=n).add(list(range(len(ob.data.vertices))), 1.0, "REPLACE")
    ob.parent = studio; ob.matrix_parent_inverse.identity()
    ob.modifiers.new("Armature", "ARMATURE").object = studio
    ob.name = n + "_Geo"
bpy.context.view_layer.update()
atts = add_empties(studio, {n: [p[0], p[1] - h, p[2]] for n, p in As.items()}, 0.01, "_Att")
bpy.ops.object.select_all(action="DESELECT")
for ob in [studio, *parts.values(), *atts]: ob.select_set(True)
bpy.ops.export_scene.fbx(filepath=stem + ".fbx", use_selection=True, add_leaf_bones=False, bake_anim=False,
                         object_types={"ARMATURE", "MESH", "EMPTY"}, primary_bone_axis="Y", secondary_bone_axis="X",
                         axis_forward="-Z", axis_up="Y", path_mode="COPY", embed_textures=True)
top = max((ob.matrix_world @ v.co).z for ob in parts.values() for v in ob.data.vertices) * 100
print("EXPORTED", stem + ".fbx", "stud_m", round(k, 5), "hip_studs", round(h, 4), "top_above_hip_studs", round(top, 3),
      "height_studs", round(top + h, 3), "tris", sum(len(ob.data.polygons) for ob in parts.values()))
