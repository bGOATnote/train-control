# Renders a generic NYC-style stainless subway train (2 cars) for Train Control's Drive screen.
# Usage: pip install bpy (Blender as a Python module), then python3 tools/blender_train.py [samples].
# Writes train.png and marks.json (route sign position) to the paths below; crop and export to img/train.webp.
import bpy, math, json, sys
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
def mat(name, col, metal=0.0, rough=0.5, emit=None, alpha=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 6
    return m
STEEL = mat('steel', (0.50, 0.53, 0.58), 1.0, 0.34)
STEEL2 = mat('steel2', (0.30, 0.32, 0.36), 1.0, 0.42)
GLASS = mat('glass', (0.006, 0.008, 0.014), 0.0, 0.22)
DARK = mat('dark', (0.035, 0.037, 0.045), 0.2, 0.6)
RUBBER = mat('rubber', (0.01, 0.01, 0.012), 0.0, 0.8)
SIGN = mat('sign', (0.0, 0.0, 0.0), 0.0, 0.3)
LAMP = mat('lamp', (1, 0.93, 0.7), 0.0, 0.2, emit=(1, 0.9, 0.6))
def box(name, loc, size, m, bevel=0.0, seg=3):
    bpy.ops.mesh.primitive_cube_add(location=loc); o = bpy.context.object; o.name = name
    o.scale = (size[0]/2, size[1]/2, size[2]/2); bpy.ops.object.transform_apply(scale=True)
    if bevel:
        bv = o.modifiers.new('bv', 'BEVEL'); bv.width = bevel; bv.segments = seg; bv.limit_method = 'ANGLE'
        bpy.ops.object.shade_smooth()
    o.data.materials.append(m); return o
def cyl(name, loc, r, depth, m, rot=(math.pi/2, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, location=loc, rotation=rot, vertices=32); o = bpy.context.object
    o.name = name; o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o
L, Wd, H0, H1 = 15.6, 2.7, 0.95, 3.65   # car length, width, body bottom, body top (m)
marks = {}
def car(x0, front):
    cx = x0 + L/2
    box('body', (cx, 0, (H0+H1)/2), (L, Wd, H1-H0), STEEL, bevel=0.16, seg=4)
    box('skirt', (cx, 0, H0-0.18), (L-0.6, Wd-0.25, 0.42), DARK, bevel=0.04)
    for zz in (1.55, 3.25):  # belt rails
        box('rail', (cx, -Wd/2-0.012, zz), (L-0.5, 0.03, 0.05), STEEL2)
    doors = [x0 + L*f for f in (0.14, 0.38, 0.62, 0.86)]
    for dx in doors:
        box('door', (dx, -Wd/2-0.006, 2.1), (1.3, 0.03, 2.25), STEEL2, bevel=0.03)
        for s in (-0.33, 0.33):
            box('dwin', (dx+s, -Wd/2-0.02, 2.55), (0.48, 0.03, 0.75), GLASS, bevel=0.05)
    for a, b in zip(doors, doors[1:]):
        for f in (0.33, 0.67):
            box('win', (a+(b-a)*f, -Wd/2-0.015, 2.55), (1.15, 0.03, 0.8), GLASS, bevel=0.07)
    for f in (0.25, 0.5, 0.75):  # roof AC units
        box('ac', (x0+L*f, 0, H1+0.16), (2.4, 1.9, 0.32), STEEL2, bevel=0.12)
    for bx in (x0+2.3, x0+L-2.3):  # trucks and wheels
        box('truck', (bx, 0, 0.55), (2.6, Wd-0.5, 0.35), DARK, bevel=0.05)
        for w in (-0.95, 0.95):
            cyl('wheel', (bx+w, -Wd/2+0.38, 0.45), 0.44, 0.14, RUBBER)
            cyl('hub', (bx+w, -Wd/2+0.30, 0.45), 0.16, 0.06, STEEL2)
    if front:
        fx = x0 + L
        box('fwin', (fx+0.01, 0, 2.45), (0.05, 1.5, 0.95), GLASS, bevel=0.06)
        sg = box('sign', (fx+0.03, -0.62, 3.25), (0.04, 0.5, 0.42), SIGN, bevel=0.04)
        for y in (-0.95, 0.95):
            box('lamp', (fx+0.03, y, 1.35), (0.04, 0.28, 0.2), LAMP, bevel=0.05)
        box('coupler', (fx+0.25, 0, 0.95), (0.5, 0.35, 0.25), DARK)
        marks['sign'] = Vector((fx+0.06, -0.62, 3.25)); marks['lamp'] = Vector((fx+0.06, -0.95, 1.35))
car(0.0, False); car(L+0.45, True)
box('diaphragm', (L+0.22, 0, 2.3), (0.5, 1.6, 2.4), RUBBER, bevel=0.05)
# ground shadow
bpy.ops.mesh.primitive_plane_add(size=80, location=(L, 0, 0)); g = bpy.context.object; g.is_shadow_catcher = True
# lights
bpy.ops.object.light_add(type='SUN', rotation=(math.radians(52), math.radians(10), math.radians(-35))); bpy.context.object.data.energy = 2.2
bpy.ops.object.light_add(type='AREA', location=(L, -14, 9)); a = bpy.context.object; a.data.energy = 3500; a.data.size = 14
a.rotation_euler = (math.radians(55), 0, 0)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bgn = w.node_tree.nodes['Background']; bgn.inputs['Color'].default_value = (0.20, 0.25, 0.38, 1); bgn.inputs['Strength'].default_value = 0.55
# camera: orthographic, low three-quarter view from the front-right side
bpy.ops.object.camera_add(); cam = bpy.context.object; sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = (2*L)*math.cos(math.radians(27)) + 4.5
yaw, tilt = math.radians(27), math.radians(6)
target = Vector((L+0.2, 0, 1.9)); dist = 60
dirv = Vector((math.sin(yaw), -math.cos(yaw), math.sin(tilt))).normalized()
cam.location = target + dirv*dist
cam.rotation_euler = (dirv*-1).to_track_quat('-Z', 'Y').to_euler()
r = sc.render; r.engine = 'CYCLES'; sc.cycles.samples = int(sys.argv[-1]) if sys.argv[-1].isdigit() else 64
sc.cycles.use_denoising = True; r.film_transparent = True
r.resolution_x, r.resolution_y = 1600, 420; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'AgX'
try:
    sc.view_settings.look = 'AgX - Medium High Contrast'
except Exception: pass
r.filepath = 'train.png'
bpy.ops.render.render(write_still=True)
px = {k: [round(v.x*r.resolution_x, 1), round((1-v.y)*r.resolution_y, 1)] for k, v in ((k, world_to_camera_view(sc, cam, p)) for k, p in marks.items())}
json.dump(px, open('marks.json', 'w')); print('MARKS', px)
