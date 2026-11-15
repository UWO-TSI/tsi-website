import bpy, sys, math
from mathutils import Vector
out = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
for i, b in enumerate(("boy", "girl")):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f"art/characters/r15/out/r15_dl_{b}_walk.glb")
    for o in set(bpy.data.objects) - before:
        if o.parent is None: o.location.x += (i - 0.5) * 1.4
for o in bpy.data.objects:
    if o.animation_data: o.animation_data.action = None
    if o.type == "ARMATURE":
        for pb in o.pose.bones: pb.matrix_basis.identity()
sc = bpy.context.scene
sc.render.engine = "BLENDER_WORKBENCH"
sc.display.shading.light = "STUDIO"
sc.display.shading.color_type = "MATERIAL"
sc.render.resolution_x, sc.render.resolution_y = 1600, 900
cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
sc.collection.objects.link(cam); sc.camera = cam
cam.location = Vector((0, -6.5, 1.1)); cam.rotation_euler = (math.radians(90), 0, 0)
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
