"""David's own body models (2026-11-15, art/characters/r15/models/, untracked) rigged on our Advanced R15 skeleton at 2.0 m.

  Blender -b --factory-startup -P art/characters/r15/build_models.py -- [boy|girl|all] [girth=20]

girth=N (lane character-run round 3, David: "the character looks too skinny"): the limbs and torso N% wider, pushed out
from each part's bone axis (joint to the next joint down the chain). Height, joints, rig and weights stay; the head,
hands and feet are not scaled. The torso widens half as much side to side as front to back, so it does not swallow
the shoulder joints. Writes out/r15_dl_<build>_g<N>.glb.
head=H (round 4): the head and its face H times bigger about the neck joint, a stand-in until David's head reference;
adds _h<H*100> to the name (girth=15 head=1.15 -> r15_dl_<build>_g15_h115.glb).

Each model is 15 rigid R15 parts in studs. Every part is skinned 100% to the bone of its own name; a joint sits at the
centroid of its part's end band (the top band of a limb, the bottom band of the head and the upper torso). A plain face
is placed at David's seven face markers. Writes out/r15_dl_<build>.glb (rig, parts, face; no clips).
"""
import bpy, os, sys
from mathutils import Matrix, Vector
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from build_body import TREE, PARTS, build_rig, imported, skin_to, export
OUT = os.path.join(HERE, "out")
SRC = {"boy": os.path.join(HERE, "models", "anime-boy.glb"), "girl": os.path.join(HERE, "models", "anime-girl.glb")}
HEIGHT = 2.0   # metres, the whole character (David, 2026-11-15)
BAND = 0.15    # a joint is the centroid of this share of its part's height at the joint end


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1.0,)

COLOURS = {"Skin": "#F6D5B8", "Face_Eye": "#2B2730", "Face_Shine": "#FFFFFF", "Face_Brow": "#5A3A2A", "Face_Mouth": "#8A3B3B", "Face_Blush": "#F4A3A8"}

def material(name):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = lin(COLOURS[name])
    bsdf.inputs["Roughness"].default_value = 1.0
    bsdf.inputs["Metallic"].default_value = 0.0
    return m


def band(ob, top):
    zs = [v.co.z for v in ob.data.vertices]
    lo, hi = min(zs), max(zs)
    cut = hi - BAND * (hi - lo) if top else lo + BAND * (hi - lo)
    vs = [v.co for v in ob.data.vertices if (v.co.z >= cut if top else v.co.z <= cut)]
    c = sum(vs, Vector()) / len(vs)
    return [c.x, c.z, -c.y]          # Blender (x, y back, z up) -> glTF (x, y up, z front)

def part_joints(P):
    J = {}
    for s in ("Left", "Right"):
        for part in ("UpperArm", "LowerArm", "Hand", "UpperLeg", "LowerLeg", "Foot"):
            J[s + part] = band(P[s + part], top=True)
    J["Head"] = band(P["Head"], top=False)
    J["UpperTorso"] = band(P["UpperTorso"], top=False)
    hip = (J["LeftUpperLeg"][1] + J["RightUpperLeg"][1]) / 2
    lz = band(P["LowerTorso"], top=True)[2]
    for n in ("Root", "HumanoidRootNode", "LowerTorso"):
        J[n] = [0.0, hip, lz]
    ut = [v.co.z for v in P["UpperTorso"].data.vertices]
    lo, hi = min(ut), max(ut)
    J["Spine"] = [0.0, lo + 0.35 * (hi - lo), J["UpperTorso"][2]]
    J["Chest"] = [0.0, lo + 0.60 * (hi - lo), J["UpperTorso"][2]]
    for s, sx in (("Left", 1), ("Right", -1)):
        sh = J[s + "UpperArm"]
        J[s + "Clavicle"] = [sx * 0.3 * abs(sh[0]), sh[1], sh[2]]
        fy = [v.co.y for v in P[s + "Foot"].data.vertices]
        back, front = max(fy), min(fy)                       # Blender -Y is the front
        J[s + "ToeBase"] = [J[s + "Foot"][0], 0.03, -(back + 0.65 * (front - back))]
    return J


FACE = {"Marker_Eye_L": ("Face_Eye_L", (0.08, 0.02, 0.12), "Face_Eye"),
        "Marker_Eye_R": ("Face_Eye_R", (0.08, 0.02, 0.12), "Face_Eye"),
        "Marker_Brow_L": ("Face_Brow_L", (0.085, 0.012, 0.02), "Face_Brow"),
        "Marker_Brow_R": ("Face_Brow_R", (0.085, 0.012, 0.02), "Face_Brow"),
        "Marker_Mouth": ("Face_Mouth", (0.05, 0.012, 0.018), "Face_Mouth"),
        "Marker_Blush_L": ("Face_Blush_L", (0.08, 0.008, 0.04), "Face_Blush"),
        "Marker_Blush_R": ("Face_Blush_R", (0.08, 0.008, 0.04), "Face_Blush")}


def sphere(name, loc, scale, rot, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=1.0)
    ob = bpy.context.object
    ob.name = name
    ob.location = loc
    ob.rotation_mode = "QUATERNION"
    ob.rotation_quaternion = rot
    ob.scale = scale
    ob.data.materials.clear(); ob.data.materials.append(material(mat))
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.shade_smooth()
    return ob


def face(head, markers):
    out = []
    for mname, mloc in markers.items():
        ok, loc, nor, _ = head.closest_point_on_mesh(head.matrix_world.inverted() @ mloc)
        loc = head.matrix_world @ loc
        nor = (head.matrix_world.to_3x3() @ nor).normalized()
        name, scale, mat = FACE[mname]
        rot = nor.to_track_quat("-Y", "Z")
        eye = loc + nor * 0.004
        out.append(sphere(name, eye, scale, rot, mat))
        if name.startswith("Face_Eye_"):
            out.append(sphere("Face_Shine_" + name[-1], eye + nor * 0.022 + Vector((0.03, 0.0, 0.05)),
                              (0.028, 0.012, 0.028), rot, "Face_Shine"))
    return out


# Each widened part: its axis from its own joint to the joint below it (glTF joint coordinates from part_joints).
GIRTH_AXIS = {"LowerTorso": ("LowerTorso", "UpperTorso"), "UpperTorso": ("UpperTorso", "Head")}
for _s in ("Left", "Right"):
    GIRTH_AXIS.update({_s + "UpperArm": (_s + "UpperArm", _s + "LowerArm"), _s + "LowerArm": (_s + "LowerArm", _s + "Hand"),
                       _s + "UpperLeg": (_s + "UpperLeg", _s + "LowerLeg"), _s + "LowerLeg": (_s + "LowerLeg", _s + "Foot")})
TORSO_SIDE = 0.5   # share of the girth the torso takes side to side


def widen(P, J, g):
    bl = lambda j: Vector((j[0], -j[2], j[1]))
    for part, (a, b) in GIRTH_AXIS.items():
        p0, p1 = bl(J[a]), bl(J[b])
        ax = (p1 - p0).normalized()
        torso = part.endswith("Torso")
        for v in P[part].data.vertices:
            c = p0 + ax * (v.co - p0).dot(ax)
            d = v.co - c
            if torso:
                v.co = c + Vector((d.x * (1 + (g - 1) * TORSO_SIDE), d.y * g, d.z * g))
            else:
                v.co = c + d * g


def build(name, girth=0, head=1.0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    objs = imported(SRC[name])
    markers = {o.name: o.matrix_world.translation.copy() for o in objs if o.name.startswith("Marker_")}
    keep = []
    for o in list(objs):
        if o.name.startswith("Marker_") or o.type != "MESH":
            bpy.data.objects.remove(o, do_unlink=True)
        else:
            keep.append(o)
    for ob in keep:
        ob.data = ob.data.copy(); ob.data.transform(ob.matrix_world); ob.parent = None; ob.matrix_world = Matrix.Identity(4)
    P = {n: bpy.data.objects[n] for n in PARTS}
    feats = face(P["Head"], markers)
    top = max(v.co.z for v in P["Head"].data.vertices); k = HEIGHT / top
    for ob in list(P.values()) + feats:
        ob.data.transform(Matrix.Scale(k, 4))
    for ob in P.values():
        ob.data.materials.clear(); ob.data.materials.append(material("Skin"))
    fm = {n: m for n, _, m in FACE.values()}
    for ob in feats:
        ob.data.materials.clear(); ob.data.materials.append(material(fm.get(ob.name, "Face_Shine")))
    J = part_joints(P)
    if girth: widen(P, J, 1 + girth / 100)
    if head != 1.0:
        neck = Vector((J["Head"][0], -J["Head"][2], J["Head"][1]))
        for ob in [P["Head"], *feats]:
            for v in ob.data.vertices: v.co = neck + (v.co - neck) * head
    rig = build_rig(J, 1.0)
    for n, ob in P.items():
        skin_to(ob, rig, {n: 1.0})
    for ob in feats:
        skin_to(ob, rig, {"Head": 1.0})
    os.makedirs(OUT, exist_ok=True)
    for n, ob in P.items():
        ob.name = n + "_Geo"   # a mesh node must not share its bone's name: the clip writer finds the bone by name
    tag = (f"_g{girth}" if girth else "") + (f"_h{round(head * 100)}" if head != 1.0 else "")
    export(os.path.join(OUT, f"r15_dl_{name}{tag}.glb"), [rig, *P.values(), *feats])
    print("BUILT", name, "height", round(max(v.co.z for v in P["Head"].data.vertices), 3), "joints", {n: [round(x, 3) for x in p] for n, p in J.items()})


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    which = args[0] if args else "all"
    girth = int(next((a.split("=")[1] for a in args if a.startswith("girth=")), 0))
    head = float(next((a.split("=")[1] for a in args if a.startswith("head=")), 1.0))
    for b in (("boy", "girl") if which == "all" else (which,)):
        build(b, girth, head)
