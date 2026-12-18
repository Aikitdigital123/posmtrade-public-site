"""The stand before the artwork («3D до друку», owner 2026-12-18): plain brown board with baked soft shadows, so shelves stay readable.

blender -b --python build/plain-stand.py -- <printed stand .glb in metres> <out .glb in millimetres>
then mail-orchestrator/tools/ar_stojan.py makes the .glb / .usdz / .jpg for the phone from it (see AGENTS.md, «3D page»).
"""

import sys

import bpy
from mathutils import Matrix

SIZE = 1024
BOARD = (0.60, 0.42, 0.25)  # linear colour of brown board
src, out = sys.argv[sys.argv.index("--") + 1 :][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.data.objects if o.type == "MESH"]
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 64
scene.world = bpy.data.worlds.new("w")
scene.world.light_settings.distance = 0.35
scene.render.bake.margin = 6


def alpha(o):
    node = next(n for n in o.data.materials[0].node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    return node.inputs["Alpha"].default_value


board = [o for o in meshes if alpha(o) > 0.99]  # a transparent film stays a film
for o in meshes:
    o.hide_render = o not in board
for number, o in enumerate(board):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    while o.data.uv_layers:
        o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name="UVMap")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.004)
    bpy.ops.object.mode_set(mode="OBJECT")
    material = bpy.data.materials.new(f"board{number}")
    material.use_nodes = True
    tree = material.node_tree
    image = bpy.data.images.new(f"board{number}", SIZE, SIZE)
    picture = tree.nodes.new("ShaderNodeTexImage")
    picture.image = image
    tree.nodes.active = picture
    o.data.materials.clear()
    o.data.materials.append(material)
    bpy.ops.object.bake(type="AO")
    pixels = list(image.pixels)
    for i in range(0, len(pixels), 4):
        shade = 0.30 + 0.70 * pixels[i]
        for k in range(3):
            # the picture is stored as sRGB, the colour above is linear
            pixels[i + k] = (BOARD[k] * shade) ** (1 / 2.2)
    image.pixels = pixels
    image.pack()
    surface = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    tree.links.new(picture.outputs["Color"], surface.inputs["Base Color"])
for o in meshes:
    o.hide_render = False
    o.data.transform(Matrix.Scale(1000, 4) @ o.matrix_world)
    o.matrix_world = Matrix.Identity(4)
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True)
