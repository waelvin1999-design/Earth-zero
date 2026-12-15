"""Render/pose helpers for gear QA (Cycles CPU, headless)."""
import math, bpy
from mathutils import Vector, Matrix, Quaternion

def setup_scene(res=(900, 1100), samples=48):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    try:
        sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception:
        pass
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.film_transparent = False
    sc.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in sc.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
    sc.view_settings.look = 'None'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.045, 0.047, 0.055, 1); bg.inputs[1].default_value = 1.0
    def light(name, typ, loc, energy, color=(1, 1, 1), size=1.0):
        ld = bpy.data.lights.new(name, typ); ld.energy = energy; ld.color = color
        if typ == 'AREA': ld.size = size
        o = bpy.data.objects.new(name, ld); o.location = loc
        sc.collection.objects.link(o)
        d = Vector((0, 0, 0.2)) - Vector(loc)
        o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        return o
    light('key', 'AREA', (1.6, -2.4, 2.0), 380, (1, 0.96, 0.92), 1.4)
    light('fill', 'AREA', (-2.2, -1.6, 0.8), 110, (0.85, 0.9, 1.0), 2.0)
    light('rim', 'AREA', (-0.8, 2.4, 1.8), 300, (1.0, 0.55, 0.45), 1.0)
    light('rim2', 'AREA', (1.5, 2.0, 1.2), 160, (0.75, 0.85, 1.0), 1.0)
    # floor
    bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0, -0.818))
    fl = bpy.context.active_object; m = bpy.data.materials.new('floor'); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (0.09, 0.09, 0.1, 1); b.inputs['Roughness'].default_value = 0.6
    fl.data.materials.append(m)
    return sc

def skin_material(obj):
    m = bpy.data.materials.new('skin'); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.55, 0.36, 0.27, 1)
    b.inputs['Roughness'].default_value = 0.5
    try:
        b.inputs['Subsurface Weight'].default_value = 0.15
        b.inputs['Subsurface Radius'].default_value = (0.9, 0.4, 0.25)
        b.inputs['Subsurface Scale'].default_value = 0.01
    except Exception:
        pass
    obj.data.materials.clear(); obj.data.materials.append(m)

def camera(loc, target, lens=50):
    sc = bpy.context.scene
    cd = bpy.data.cameras.new('cam'); cd.lens = lens
    c = bpy.data.objects.new('cam', cd); sc.collection.objects.link(c)
    c.location = loc
    c.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = c
    return c

def render(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)

# ---------- posing (world-space rotations about bone heads) ----------
def _upd():
    bpy.context.view_layer.update()

def rot(arm, bone, axis, deg):
    pb = arm.pose.bones[bone]
    _upd()
    M = arm.matrix_world.inverted()
    h = pb.head.copy()  # armature space
    R = Matrix.Rotation(math.radians(deg), 4, Vector(axis))
    pb.matrix = Matrix.Translation(h) @ R @ Matrix.Translation(-h) @ pb.matrix
    _upd()

def aim(arm, bone, target_dir, twist=0.0):
    """Rotate bone so its y-axis points along target_dir (armature space)."""
    _upd()
    pb = arm.pose.bones[bone]
    cur = (pb.tail - pb.head).normalized()
    q = cur.rotation_difference(Vector(target_dir).normalized())
    h = pb.head.copy()
    pb.matrix = Matrix.Translation(h) @ q.to_matrix().to_4x4() @ Matrix.Translation(-h) @ pb.matrix
    _upd()
    if twist:
        rot(arm, bone, Vector(target_dir).normalized(), twist)

def reset_pose(arm):
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    _upd()

def fist(arm, side, amt=1.0):
    for f in ('index', 'middle', 'ring', 'pinky'):
        for i, a in ((1, 85), (2, 95), (3, 60)):
            b = f'{f}_0{i}_{side}'
            pb = arm.pose.bones[b]
            pb.rotation_mode = 'XYZ'
            pb.rotation_euler = (math.radians(a * amt), 0, 0)
    for i, a in ((2, 35), (3, 40)):
        pb = arm.pose.bones[f'thumb_0{i}_{side}']; pb.rotation_mode = 'XYZ'
        pb.rotation_euler = (math.radians(a * amt), 0, 0)
    _upd()
