"""Checks a Studio rig FBX against Roblox's own R15 FBX as Blender reads both: the same bone names and tree, studs in
the file, Roblox's 15 <Part>_Geo meshes (skinned) and _Att attachments on the same bones. Exits 1 on a difference.

  Blender -b --factory-startup -P art/characters/r15/check_studio.py -- art/characters/r15/out/r15_between.fbx
"""
import bpy, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))


def read(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=path)
    arm = next(o for o in bpy.context.scene.objects if o.type == "ARMATURE")
    k = 1 / 0.01   # Blender reads the file's cm as m/100: x100 gives the file's numbers (studs)
    bones = {b.name: (b.parent.name if b.parent else None, tuple(round(c * k, 2) for c in (arm.matrix_world @ b.head_local))) for b in arm.data.bones}
    geo = {o.name: (o.parent_bone or None, sorted(g.name for g in o.vertex_groups), sum(len(p.vertices) - 2 for p in o.data.polygons))
           for o in bpy.context.scene.objects if o.type == "MESH" and o.name.endswith("_Geo")}
    att = {o.name: o.parent_bone for o in bpy.context.scene.objects if o.name.endswith("_Att")}
    return bones, geo, att


ours_path = sys.argv[sys.argv.index("--") + 1]
ref = read(os.path.join(HERE, "ref", "R15_Block.fbx"))
ours = read(ours_path)
bad = []
if {n: p for n, (p, _) in ref[0].items()} != {n: p for n, (p, _) in ours[0].items()}: bad.append("bone tree differs")
if set(ref[1]) != set(ours[1]): bad.append(f"meshes differ: {sorted(set(ref[1]) ^ set(ours[1]))}")
missing = {n: b for n, b in ref[2].items() if n not in ours[2] or ours[2][n] != b}
if missing: bad.append(f"attachments missing or on another bone: {missing}")
unskinned = [n for n, (_, groups, _) in ours[1].items() if not groups]
if unskinned: bad.append(f"meshes not skinned: {unskinned}")
print("BONE  reference (studs)  ours (studs)")
for n, (p, pos) in ref[0].items(): print(f"  {n:18s} {str(pos):26s} {ours[0].get(n, ('', 'MISSING'))[1]}")
print("GEO   ours:", {n: (t, len(g)) for n, (_, g, t) in sorted(ours[1].items())})
print("ATT   ours:", len(ours[2]), "of which Roblox's:", len([n for n in ref[2] if n in ours[2]]), "/", len(ref[2]))
print("CHECK", "FAIL " + "; ".join(bad) if bad else "OK")
sys.exit(1 if bad else 0)
