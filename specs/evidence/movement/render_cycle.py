"""Her clips rendered in place, framed like David's movement target (lane movement), for the side-by-side videos.

  Blender -b --factory-startup -P specs/evidence/movement/render_cycle.py -- <glb> <action> <out_dir> <frames> <view> [w h]

<frames>: how many frames at 30 fps, from the action's start (it loops), played at env RATE (default 1: the game's
rate for that gait, e.g. her walk at 7.4 u/s is 7.4 / 3.3693). <view>: "side" (the target's sprint camera:
level at her chest, from her left, she runs to screen left) or "back" (its fight camera: behind her left shoulder,
three-quarter). Writes <out_dir>/f_0000.png and on; the default size is 576 x 512 (the target's scene band).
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
    cam_data.lens = float(os.environ.get("LENS", 106))  # her hip-to-head length the same size as the reference's (about 170 px)
    aim = float(os.environ.get("AIM", 0.62))  # 0.62 frames page 1's low run; her round 2 gaits ride higher (0.8)
    target = Vector((0, 0, aim))
    cam.location = Vector((7.2, 0, aim))
else:
    cam_data.lens = 35
    target = Vector((0, 0, 1.55))
    cam.location = Vector((1.0, 2.6, 1.9))
d = target - cam.location
cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()

# env SMEAR=1: the game's smear (web/components/game/character/limbSmear.ts, the same numbers and rules). The game's
# 60 Hz update is replayed from 0.4 s before each frame: when the limbs' fastest tip crosses `fast`, for `hold` s the
# moving limbs are hidden, the torso ghosted, and each limb drawn as crescents (one per point along it) over the last
# `span` s, stretched; otherwise a limb faster than `slow` trails a short fringe. Crescents face the camera.
SM = {"span": 0.07, "fringe": 0.04, "samples": 10, "slow": 5.0, "fast": 10.0, "hold": 0.04, "stretch": 1.1, "bow": 0.3, "reach": 0.8}
STRANDS = (0.6, 1.25, 1.9, 2.7)
LIMBS = [(f"{s}UpperLeg", f"{s}LowerLeg", f"{s}Foot", f"{s}ToeBase", 0.085) for s in ("Left", "Right")] + \
    [(f"{s}UpperArm", f"{s}LowerArm", f"{s}Hand", None, 0.06) for s in ("Left", "Right")]
smear = None
if os.environ.get("SMEAR"):
    def sstep(x, a, b):
        u = min(1.0, max(0.0, (x - a) / (b - a)))
        return u * u * (3 - 2 * u)
    def brush_alpha(u, v):
        r = math.floor(v * 31.999)
        h = (math.sin(r * 12.9898) * 43758.5453) % 1.0
        s0 = 0.15 + 0.6 * h
        return sstep(u, s0 - 0.08, s0)
    def taper(u):
        return math.sin(math.pi * min(1.0, max(0.0, 0.06 + 0.9 * u))) ** 0.6
    img = bpy.data.images.new("brush", 64, 32, alpha=True)
    px = []
    for y in range(32):
        for x in range(64):
            a = brush_alpha(x / 63, y / 31)
            px += [a, a, a, a]
    img.pixels = px
    sm_me = bpy.data.meshes.new("smear")
    smear = bpy.data.objects.new("smear", sm_me)
    sc.collection.objects.link(smear)
    mat = bpy.data.materials.new("smear")
    mat.use_nodes = True
    for attr, val in (("surface_render_method", "BLENDED"), ("blend_method", "BLEND")):
        try:
            setattr(mat, attr, val)
        except (AttributeError, TypeError):
            pass
    nt = mat.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    mix = nt.nodes.new("ShaderNodeMixShader")
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (1, 1, 1, 1)
    em.inputs["Strength"].default_value = 1.6
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "a"
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    uvn = nt.nodes.new("ShaderNodeUVMap")
    uvn.uv_map = "uv"
    mul = nt.nodes.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    nt.links.new(uvn.outputs["UV"], tex.inputs["Vector"])
    nt.links.new(vc.outputs["Alpha"], mul.inputs[0])
    nt.links.new(tex.outputs["Color"], mul.inputs[1])
    nt.links.new(mul.outputs[0], mix.inputs["Fac"])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    sm_me.materials.append(mat)
    # The limbs' meshes (hidden on the smear frame) and the torso's (ghosted: a see-through copy of its material).
    limb_objs = [[bpy.data.objects.get(f"{n}_Geo") for n in L[:3]] for L in LIMBS]
    ghosts = []
    for n in ("LowerTorso_Geo", "UpperTorso_Geo"):
        o = bpy.data.objects.get(n)
        if o is None or not o.material_slots:
            continue
        own = o.material_slots[0].material
        g = own.copy()
        for attr, val in (("surface_render_method", "BLENDED"), ("blend_method", "BLEND")):
            try:
                setattr(g, attr, val)
            except (AttributeError, TypeError):
                pass
        bsdf = next((n_ for n_ in g.node_tree.nodes if n_.type == "BSDF_PRINCIPLED"), None)
        if bsdf is not None:
            bsdf.inputs["Alpha"].default_value = 0.45
        ghosts.append((o, own, g))

def chain(names):
    pts = [arm.matrix_world @ arm.pose.bones[n].head for n in names[:3]]
    if names[3]:
        toe = arm.matrix_world @ arm.pose.bones[names[3]].head
        pts.append(toe + 0.6 * (toe - pts[2]))
    else:
        pts.append(pts[2] + 0.6 * (pts[2] - pts[1]))
    return pts

def strands(names):
    c = chain(names)
    out = []
    for a in STRANDS:
        i = min(2, int(math.floor(a)))
        out.append(c[i].lerp(c[i + 1], a - i))
    out.append(c[0])  # the root joint: the crescents bow out from it
    return out

def smear_at(t, rate):
    # The game's update replayed at 60 Hz up to clip frame t: each tick's strand points, then the smear state machine.
    dt = 1 / 60
    ticks = 24
    hist = []  # per tick: (time s, [per limb strand points])
    for k in range(ticks + 1):
        tk = t - (ticks - k) * dt * 30 * rate
        sc.frame_set(math.floor(tk), subframe=tk - math.floor(tk))
        hist.append(((k - ticks) * dt, [strands(L) for L in LIMBS]))
    full, armed, speeds = 0.0, True, [0.0] * len(LIMBS)
    for k in range(1, ticks + 1):
        full = max(0.0, full - dt)
        speeds = [(hist[k][1][li][-2] - hist[k - 1][1][li][-2]).length / dt for li in range(len(LIMBS))]
        if max(speeds) < SM["slow"]:
            armed = True
        if armed and max(speeds) >= SM["fast"]:
            full, armed = SM["hold"], False
    on = full > 0
    for li, objs in enumerate(limb_objs):
        for o in objs:
            if o is not None:
                o.hide_render = on and speeds[li] >= SM["slow"]
    for o, own, g in ghosts:
        o.material_slots[0].material = g if on else own
    def point(li, s, tt):
        if tt <= hist[0][0]:
            return hist[0][1][li][s]
        for k in range(len(hist) - 1, 0, -1):
            if hist[k - 1][0] <= tt:
                a, b = hist[k - 1], hist[k]
                return a[1][li][s].lerp(b[1][li][s], (tt - a[0]) / (b[0] - a[0]))
        return hist[-1][1][li][s]
    n = SM["samples"]
    verts, faces, alphas, uvs = [], [], [], []
    cam_at = cam.matrix_world.translation
    for li, L in enumerate(LIMBS):
        moving = speeds[li] >= SM["slow"]
        alpha = 1.0 if on and moving else (sstep(speeds[li], SM["slow"], SM["fast"]) if moving else 0.0)
        if alpha <= 0.01:
            continue
        span = SM["span"] if on else SM["fringe"]
        for s in range(len(STRANDS)):
            now = hist[-1][1][li][s]
            line = [now + (point(li, s, -span * (1 - i / (n - 1))) - now) * SM["stretch"] for i in range(n)]
            run = 0.0
            for i in range(n - 2, -1, -1):
                seg = (line[i] - line[i + 1]).length
                if run + seg > SM["reach"]:
                    line[i] = line[i + 1] + (line[i] - line[i + 1]) * (max(0.0, SM["reach"] - run) / seg)
                    run = SM["reach"]
                else:
                    run += seg
            mid = (line[0] + line[-1]) * 0.5
            out_ = (mid - hist[-1][1][li][-1]).normalized()
            chord = (line[-1] - line[0]).length
            line = [p_ + out_ * (SM["bow"] * chord * math.sin(math.pi * i / (n - 1))) for i, p_ in enumerate(line)]
            base = len(verts)
            for i, c in enumerate(line):
                u = i / (n - 1)
                d = line[min(n - 1, i + 1)] - line[max(0, i - 1)]
                side = d.cross(cam_at - c)
                side = side.normalized() * L[4] * taper(u) if side.length > 1e-9 else Vector((0, 0, 0))
                for e, sg in ((0, -1), (1, 1)):
                    verts.append(tuple(c + side * sg))
                    alphas.append(alpha)
                    uvs.append((u, e))
            for i in range(n - 1):
                a = base + i * 2
                faces.append((a, a + 2, a + 3, a + 1))
    sm_me.clear_geometry()
    sm_me.from_pydata(verts, [], faces)
    ca = sm_me.color_attributes.new("a", "FLOAT_COLOR", "POINT")
    for i, a in enumerate(alphas):
        ca.data[i].color = (1, 1, 1, a)
    uvl = sm_me.uv_layers.new(name="uv")
    for poly in sm_me.polygons:
        for li_ in poly.loop_indices:
            uvl.data[li_].uv = uvs[sm_me.loops[li_].vertex_index]
    sm_me.update()

start, end = act.frame_range
span = end - start
rate = float(os.environ.get("RATE", 1))
for i in range(N):
    t = start + ((float(os.environ.get("START", 0)) + i * rate) % span if span > 0 else 0)
    if smear is not None:
        smear_at(t, rate)
    sc.frame_set(int(t), subframe=t - int(t))
    sc.render.filepath = os.path.join(OUT, f"f_{i:04d}.png")
    bpy.ops.render.render(write_still=True)
print("rendered", N, "frames of", ACTION, act.frame_range)
