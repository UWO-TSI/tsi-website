"""Evidence renders for the R15 body (lane body-r15). Everything is imported from the exported GLBs, so the frames check
the exports, not the build scene.

  Blender -b --factory-startup -P art/characters/r15/render_r15.py -- <frames_dir> lineup
  Blender -b --factory-startup -P art/characters/r15/render_r15.py -- <frames_dir> bend
  Blender -b --factory-startup -P art/characters/r15/render_r15.py -- <frames_dir> clips <glb> <yaw> <action>[,<action>...] [<label>]

lineup: today's body and the three builds side by side (head and the engine's default hair on): stills at yaw 0, 90
        and 35 (front.png, side.png, three_quarter.png) and a 72-frame turntable (tt_###.png).
bend:   the three variants bending every R15 joint in turn (elbow, knee, waist twist, shoulder raise, hip lift).
clips:  a GLB with a rig and actions (the converter's or the retargeter's output), each action played in turn.
compare <name> <cz> <width> <glb>:<label>...: bodies side by side, front and three-quarter (the open questions).
Round 3: the R15 bodies are the girl (1.5 m, from David's reference) and the boy (1.55 m) (their _preview GLBs carry the hair).
"""
import bpy, json, math, os, sys
from mathutils import Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, ".."))
import kit  # noqa: E402

ARGS = sys.argv[sys.argv.index("--") + 1:]
OUT, MODE = ARGS[0], ARGS[1]
os.makedirs(OUT, exist_ok=True)
VARIANTS = ("girl", "boy")   # round 3: David's reference
LABEL = {"girl": "girl, 1.5 m", "boy": "boy, 1.55 m"}
HAIR = os.path.join(HERE, "..", "hair", "full", "hair_bob_pigtail.glb")   # the engine's default hairstyle
TODAY = os.path.join(HERE, "..", "base", "v8_clips.glb")

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.fps = 30
SUN = kit.render_setup(sc)
# Round 4: a key light at the camera's front left over a dimmer sky (as in David's mannequin image), so the forms read.
SUN.data.energy = 4.2
SUN.rotation_euler = (math.radians(50), 0, math.radians(-28))
next(n for n in sc.world.node_tree.nodes if n.type == "BACKGROUND").inputs[1].default_value = 0.55


def imported(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before]


def rest(rig):
    ad = rig.animation_data
    if ad:
        for tr in list(ad.nla_tracks): ad.nla_tracks.remove(tr)
        ad.action = None
    for pb in rig.pose.bones:
        pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0); pb.rotation_euler = (0, 0, 0)


def hair_on(rig, head_bone, dy):
    """The default hairstyle on a head bone: the hair GLB is authored on today's head, so it moves up with the head."""
    objs = []
    for o in imported(HAIR):
        if o.type == "MESH":
            for m in list(o.modifiers): o.modifiers.remove(m)
            o.parent = None
            o.data = o.data.copy()
            o.data.transform(__import__("mathutils").Matrix.Translation((0, 0, dy)))
            o.matrix_world.identity()
            o.vertex_groups.clear()
            g = o.vertex_groups.new(name=head_bone); g.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")
            o.parent = rig
            md = o.modifiers.new("Armature", "ARMATURE"); md.object = rig
            objs.append(o)
        else:
            bpy.data.objects.remove(o, do_unlink=True)
    return objs


def character(path, x, hair=True, keep_actions=False):
    """Import a character GLB under a turntable empty at x. Returns (turn, rig)."""
    new = imported(path)
    rig = next(o for o in new if o.type == "ARMATURE")
    if not keep_actions: rest(rig)
    for o in new:
        if o.type == "MESH" and o.name.startswith("V6_Hair"): o.hide_render = True
        if o.type == "EMPTY" and o.parent is None and o is not rig: pass
    if hair:   # today's character only: the R15 bodies' preview GLBs carry their (scaled) hair
        hair_on(rig, "mixamorig:Head", 0.0)
    turn = bpy.data.objects.new("Turn", None); sc.collection.objects.link(turn)
    for o in new:
        if o.parent is None and o.name in bpy.data.objects: o.parent = turn
    turn.location.x = x
    return turn, rig


def label(text, x, z=-0.13, size=0.085):
    cu = bpy.data.curves.new("L", "FONT"); cu.body = text; cu.size = size; cu.align_x = "CENTER"
    ob = bpy.data.objects.new("L_" + text, cu); sc.collection.objects.link(ob)
    ob.location = (x, 0, z); ob.rotation_euler = (math.radians(90), 0, 0)
    m = kit.material("Ink", "#2b2b30", rough=1.0); cu.materials.append(m)


def camera(width, cz, res=(1280, 720)):
    cd = bpy.data.cameras.new("Cam"); cd.type = "ORTHO"; cd.ortho_scale = width
    cam = bpy.data.objects.new("Cam", cd); sc.collection.objects.link(cam); sc.camera = cam
    cam.location, cam.rotation_euler = (0, -8.0, cz), (math.radians(90), 0, 0)
    sc.render.resolution_x, sc.render.resolution_y = res
    return cam


def matte():
    for m in bpy.data.materials:
        if m.node_tree:
            for n in m.node_tree.nodes:
                if n.type == "BSDF_PRINCIPLED":
                    n.inputs["Roughness"].default_value = 0.9
                    if "Specular IOR Level" in n.inputs: n.inputs["Specular IOR Level"].default_value = 0.2
    kit.show_vertex_colors(sc)


def ground(w=6.0):
    bpy.ops.mesh.primitive_plane_add(size=1); g = bpy.context.object; g.scale = (w, 3, 1)
    g.data.materials.append(kit.material("Ground", "#a9bfa9", rough=1.0))


def render(path):
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


def bone_action(name, keys):
    """keys: {(bone, axis_index): [(frame, degrees), ...]} on Euler XYZ (bones point up, roll 0: X = the world's X
    (the character's left), Y = up (twist), Z = the world's -Y (the character's front))."""
    act = bpy.data.actions.new(name)
    return act, keys


def apply_keys(rig, keys):
    for pb in rig.pose.bones: pb.rotation_mode = "XYZ"
    for (bone, ax), ks in keys.items():
        pb = rig.pose.bones[bone]
        for f, deg in ks:
            e = list(pb.rotation_euler); e[ax] = math.radians(deg); pb.rotation_euler = e
            pb.keyframe_insert("rotation_euler", index=ax, frame=f)


if MODE in ("lineup", "stills"):
    xs = (-1.0, 0.0, 1.0)
    turns = [character(TODAY, xs[0])[0]]
    label("today, 1.0 m", xs[0])
    for v, x in zip(VARIANTS, xs[1:]):
        turns.append(character(os.path.join(HERE, "out", f"r15_{v}_dressed.glb"), x, hair=False)[0]); label(LABEL[v], x)   # the base layer on
    ground(); matte()
    camera(3.6, 0.78)
    for name, yaw in (("front", 0), ("side", 90), ("three_quarter", -35), ("back", 180)):
        for t in turns: t.rotation_euler.z = math.radians(yaw)
        render(os.path.join(OUT, f"{name}.png"))
    # the two versions of one body (design bible, Models 2): the world body and the close-up one it is decimated from
    for t in turns: t.hide_render = True; [c.__setattr__("hide_render", True) for c in t.children_recursive]
    for o in sc.objects:
        if o.name.startswith("L_"): o.hide_render = True
    pair = [character(os.path.join(HERE, "out", f), x, hair=False)[0] for f, x in (("r15_boy.glb", -0.4), ("r15_boy_hd.glb", 0.4))]
    label("world (778 tris)", -0.4); label("close-up (HD)", 0.4)
    matte(); camera(2.3, 0.75, (960, 720))
    for t in pair: t.rotation_euler.z = math.radians(-35)
    render(os.path.join(OUT, "hd_vs_world.png"))
    for t in pair: t.hide_render = True; [c.__setattr__("hide_render", True) for c in t.children_recursive]
    for o in sc.objects:
        if o.name.startswith("L_") and o.name not in ("L_world (778 tris)", "L_close-up (HD)"): o.hide_render = False
        elif o.name.startswith("L_"): o.hide_render = True
    for t in turns: t.hide_render = False; [c.__setattr__("hide_render", False) for c in t.children_recursive if c.type != "MESH" or not c.name.startswith("V6_Hair")]
    camera(3.6, 0.78, (960, 540))
    for i in range(72 if MODE == "lineup" else 0):
        for t in turns: t.rotation_euler.z = math.tau * i / 72
        render(os.path.join(OUT, f"tt_{i:03d}.png"))

elif MODE == "bend":
    xs = (-0.55, 0.55)
    rigs = []
    for v, x in zip(VARIANTS, xs):
        turn, rig = character(os.path.join(HERE, "out", f"r15_{v}_preview.glb"), x, hair=False); rigs.append(rig); label(LABEL[v], x)
        turn.rotation_euler.z = math.radians(30)
    ground(); matte(); camera(3.1, 0.84)
    S = 36   # frames per move
    keys = {}
    def seg(bone, ax, start, peak, sign=1, hold=0):
        keys.setdefault((bone, ax), []).extend([(start, 0), (start + S // 2, peak * sign), (start + S // 2 + hold, peak * sign), (start + S + hold, 0)])
    t = 1
    moves = []
    for side in ("Left", "Right"): seg(side + "LowerArm", 0, t, -125, hold=8)            # elbows forward
    moves.append(("elbow", t)); t += S + 8
    seg("LeftLowerLeg", 0, t, 115, hold=8); seg("RightLowerLeg", 0, t + 4, 0)            # knee back
    moves.append(("knee", t)); t += S + 8
    keys.setdefault(("UpperTorso", 1), []).extend([(t, 0), (t + 14, 45), (t + 34, -45), (t + 48, 0)])   # waist twist
    moves.append(("waist twist", t)); t += 48
    seg("LeftUpperArm", 2, t, 165, hold=8); seg("RightUpperArm", 2, t, -165, hold=8)    # shoulders up over the head
    moves.append(("shoulder raise", t)); t += S + 8
    seg("LeftUpperLeg", 0, t, -95, hold=8); seg("LeftLowerLeg", 0, t, 90, hold=8)       # hip lift, knee bent
    moves.append(("hip lift", t)); t += S + 8
    seg("LeftClavicle", 2, t, 22, hold=8); seg("RightClavicle", 2, t, -22, hold=8)      # the collarbones: a shrug
    moves.append(("collarbone shrug", t)); t += S + 8
    seg("LeftClavicle", 1, t, 25, hold=8); seg("RightClavicle", 1, t, -25, hold=8)      # the collarbones: shoulders forward
    seg("LeftUpperArm", 0, t, -30, hold=8); seg("RightUpperArm", 0, t, -30, hold=8)
    moves.append(("collarbone reach", t)); t += S + 8
    seg("LeftToeBase", 0, t, -40, hold=8); seg("RightToeBase", 0, t, -40, hold=8)      # the toes bend up
    moves.append(("toes", t)); t += S + 8
    for rig in rigs:
        rig.animation_data_create(); apply_keys(rig, keys)
    cap = None
    for f in range(1, t + 1, 2):
        sc.frame_set(f)
        now = [m for m, s in moves if s <= f][-1]
        if cap: bpy.data.objects.remove(cap, do_unlink=True)
        label(now, 0, z=1.6, size=0.065); cap = bpy.data.objects["L_" + now]
        render(os.path.join(OUT, f"bend_{f:03d}.png"))

elif MODE == "clips":
    glb, yaw, actions = ARGS[2], float(ARGS[3]), ARGS[4].split(",")
    title = ARGS[5] if len(ARGS) > 5 else ""
    turn, rig = character(glb, 0.0, hair=False, keep_actions=True)   # clip GLBs are built on the preview bodies (hair on)
    turn.rotation_euler.z = math.radians(yaw)
    ground(); matte(); camera(1.9, 0.8, (720, 720))
    ad = rig.animation_data or rig.animation_data_create()
    for tr in list(ad.nla_tracks): ad.nla_tracks.remove(tr)
    n = 0
    cap = None
    measured = {}

    def measure(rig):
        """Each bone's local rotation as the GLB states it (glTF axes; the rest is unrotated), and LowerTorso's move (m)."""
        D = {pb.name: pb.matrix @ pb.bone.matrix_local.inverted() for pb in rig.pose.bones}
        out = {}
        for pb in rig.pose.bones:
            q = ((D[pb.parent.name].inverted() if pb.parent else Matrix.Identity(4)) @ D[pb.name]).to_quaternion()
            out[pb.name] = [q.x, q.z, -q.y, q.w]    # Blender (x, y, z) -> glTF (x, z, -y)
        lt = rig.pose.bones["LowerTorso"] if "LowerTorso" in rig.pose.bones else None
        if lt:
            d = lt.head - lt.bone.head_local
            out["LowerTorso_move"] = [d.x, d.z, -d.y]
        return out
    for name in actions:
        act = next(a for a in bpy.data.actions if a.name == name or a.name.startswith(name + "_"))
        ad.action = act
        if hasattr(ad, "action_slot") and len(getattr(act, "slots", [])): ad.action_slot = act.slots[0]
        f0, f1 = (int(round(x)) for x in act.frame_range)
        if cap: bpy.data.objects.remove(cap, do_unlink=True)
        text = f"{title} {name}".strip()
        label(text, 0, z=1.62, size=0.06); cap = bpy.data.objects["L_" + text]
        reps = 2 if f1 - f0 < 45 else 1
        for _ in range(reps):
            for f in range(f0, f1 + 1):
                sc.frame_set(f)
                measured.setdefault(name, []).append(measure(rig))
                render(os.path.join(OUT, f"clip_{n:04d}.png")); n += 1
    json.dump(measured, open(os.path.join(OUT, "measured.json"), "w"))

elif MODE == "compare":
    # compare <name> <cz> <width> <glb>:<label> ...: side by side, front and three-quarter (the open questions' stills)
    name, cz, width = ARGS[2], float(ARGS[3]), float(ARGS[4])
    items = [a.split(":", 1) for a in ARGS[5:]]
    step = width / (len(items) + 0.4)
    turns = []
    for i, (glb, text) in enumerate(items):
        x = (i - (len(items) - 1) / 2) * step
        turns.append(character(os.path.join(HERE, "out", glb), x, hair=False)[0]); label(text, x, z=cz + width * 0.29, size=width * 0.02)
    ground(); matte(); camera(width, cz, (1200, 800))
    for view, yaw in (("front", 0), ("three_quarter", 35)):
        for t in turns: t.rotation_euler.z = math.radians(yaw)
        render(os.path.join(OUT, f"{name}_{view}.png"))
