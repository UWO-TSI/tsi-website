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

# env SMEAR=1: the game's smear streak (web/components/game/character/limbSmear.ts, the same numbers): each limb's chain
# of joints over the last 0.09 s as a white sheet (trailing 1.6 times the path it swept), opaque where its tip moved faster than 5 to 10 m/s, its trailing edge
# ragged (brushAlpha).
SM = {"span": 0.09, "samples": 7, "slow": 5.0, "fast": 10.0, "stretch": 1.6}
LIMBS = [(f"{s}UpperLeg", f"{s}LowerLeg", f"{s}Foot", f"{s}ToeBase") for s in ("Left", "Right")] + \
    [(f"{s}UpperArm", f"{s}LowerArm", f"{s}Hand", None) for s in ("Left", "Right")]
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

def chain(names):
    pts = [arm.matrix_world @ arm.pose.bones[n].head for n in names[:3]]
    if names[3]:
        toe = arm.matrix_world @ arm.pose.bones[names[3]].head
        pts.append(toe + 0.6 * (toe - pts[2]))
    else:
        pts.append(pts[2] + 0.6 * (pts[2] - pts[1]))
    return pts

def smear_at(t, rate):
    n, dt = SM["samples"], SM["span"] / (SM["samples"] - 1)
    hist = []
    for k in range(n):
        tk = t - (n - 1 - k) * dt * 30 * rate
        sc.frame_set(math.floor(tk), subframe=tk - math.floor(tk))
        hist.append([chain(l) for l in LIMBS])
    verts, faces, alphas, uvs = [], [], [], []
    for li in range(len(LIMBS)):
        base = len(verts)
        for k in range(n):
            v = (hist[k][li][3] - hist[k - 1][li][3]).length / dt if k > 0 else None
            inten = sstep(v, SM["slow"], SM["fast"]) if v is not None else 0.0
            if k == 0:
                v1 = (hist[1][li][3] - hist[0][li][3]).length / dt
                inten = sstep(v1, SM["slow"], SM["fast"])
            for j in range(4):
                now = hist[n - 1][li][j]
                verts.append(tuple(now + (hist[k][li][j] - now) * SM["stretch"]))
                alphas.append(inten * (0.5 + 0.5 * (k + 1) / n))
                uvs.append((k / (n - 1), j / 3))
        for k in range(n - 1):
            for j in range(3):
                a = base + k * 4 + j
                faces.append((a, a + 4, a + 5, a + 1))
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
