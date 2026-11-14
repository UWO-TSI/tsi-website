"""Checks a Studio rig FBX as Blender reads it, against Roblox's public character specification
(create.roblox.com/docs/avatar/character-bodies/specifications) and, locally only, against Roblox's own R15 FBX:
  - the bone tree is R15's with the Advanced R15 bones the specification documents (UpperTorso > Spine > Chest > Head,
    Chest > Left/RightClavicle > Left/RightUpperArm, Left/RightFoot > Left/RightToeBase);
  - Root and LowerTorso sit at 0, 0, 0 and the file's numbers are studs;
  - the 15 <Part>_Geo meshes, each skinned, no vertex with more than 4 influences and none on Root;
  - every attachment Roblox's own FBX has, on the same bone (when ref/R15_Block.fbx is present: a local dev check, as
    making a file Studio imports is a Roblox-platform use; the FBX is never committed). Exits 1 on a difference.

  Blender -b --factory-startup -P art/characters/r15/check_studio.py -- art/characters/r15/out/r15_snatched.fbx
"""
import bpy, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
R15 = {"Root": None, "HumanoidRootNode": "Root", "LowerTorso": "HumanoidRootNode", "UpperTorso": "LowerTorso", "Head": "UpperTorso"}
for s in ("Left", "Right"):
    R15.update({s + "UpperArm": "UpperTorso", s + "LowerArm": s + "UpperArm", s + "Hand": s + "LowerArm",
                s + "UpperLeg": "LowerTorso", s + "LowerLeg": s + "UpperLeg", s + "Foot": s + "LowerLeg"})
ADVANCED = dict(R15, Spine="UpperTorso", Chest="Spine", Head="Chest")    # the specification's optional bones we use
for s in ("Left", "Right"):
    ADVANCED.update({s + "Clavicle": "Chest", s + "UpperArm": s + "Clavicle", s + "ToeBase": s + "Foot"})
PARTS = {"Head", "UpperTorso", "LowerTorso"} | {s + p for s in ("Left", "Right") for p in ("UpperArm", "LowerArm", "Hand", "UpperLeg", "LowerLeg", "Foot")}


def read(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=path)
    arm = next(o for o in bpy.context.scene.objects if o.type == "ARMATURE")
    k = 100   # Blender reads the file's cm as m/100: x100 gives the file's numbers (studs)
    bones = {b.name: (b.parent.name if b.parent else None, tuple(round(c * k, 2) for c in (arm.matrix_world @ b.head_local))) for b in arm.data.bones}
    geo = {}
    for o in bpy.context.scene.objects:
        if o.type == "MESH" and o.name.endswith("_Geo"):
            names = [g.name for g in o.vertex_groups]
            infl = max((len([g for g in v.groups if g.weight > 0]) for v in o.data.vertices), default=0)
            root = any(names[g.group] == "Root" and g.weight > 0 for v in o.data.vertices for g in v.groups)
            geo[o.name[:-4]] = dict(groups=sorted(names), tris=sum(len(p.vertices) - 2 for p in o.data.polygons), infl=infl, root=root)
    att = {o.name: o.parent_bone for o in bpy.context.scene.objects if o.name.endswith("_Att")}
    return bones, geo, att


ours_path = sys.argv[sys.argv.index("--") + 1]
bones, geo, att = read(ours_path)
bad = []
tree = {n: p for n, (p, _) in bones.items()}
if tree != ADVANCED: bad.append(f"bone tree differs from Advanced R15: {sorted(set(tree.items()) ^ set(ADVANCED.items()))}")
for n in ("Root", "LowerTorso"):
    if any(abs(c) > 0.01 for c in bones[n][1]): bad.append(f"{n} is not at 0, 0, 0: {bones[n][1]}")
if set(geo) != PARTS: bad.append(f"meshes differ: {sorted(set(geo) ^ PARTS)}")
for n, g in geo.items():
    if not g["groups"]: bad.append(f"{n}_Geo is not skinned")
    if g["infl"] > 4: bad.append(f"{n}_Geo has a vertex with {g['infl']} influences")
    if g["root"]: bad.append(f"{n}_Geo has weight on Root")
height = max(p[2] for _, p in bones.values()) - min(p[2] for _, p in bones.values())
print("BONES  ", {n: pos for n, (_, pos) in bones.items()})
print("GEO    ", {n: g["tris"] for n, g in sorted(geo.items())}, "max influences", max(g["infl"] for g in geo.values()))
ref = os.path.join(HERE, "ref", "R15_Block.fbx")
if os.path.exists(ref):
    rb, rg, ra = read(ref)
    missing = {n: b for n, b in ra.items() if att.get(n) != b}
    if missing: bad.append(f"attachments missing or on another bone than in Roblox's FBX: {missing}")
    print("ATT    ", len(att), "of which in Roblox's FBX:", len([n for n in ra if n in att]), "/", len(ra))
else:
    print("ATT    ", len(att), "(ref/R15_Block.fbx absent: attachment comparison skipped)")
print("CHECK", "FAIL " + "; ".join(bad) if bad else "OK")
sys.exit(1 if bad else 0)
