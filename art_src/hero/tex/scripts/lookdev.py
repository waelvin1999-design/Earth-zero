# Cycles lookdev for hero skin (+ optional gear). Run: python3 lookdev.py <shot> <light> <out.png> [variant]
#   shot: face | face3q | torso | back | hands | gloves | stance | kick ; light: studio | arena
import sys, os, math
import bpy
import numpy as np
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, '/home/user/Earth-zero/art_src/hero/gear')
import lib_body as LB, lib_render as LR
TEX = '/home/user/Earth-zero/art_src/hero/tex/out'
GEAR = '/home/user/Earth-zero/art_src/hero/gear/out'
shot, light, out = sys.argv[1], sys.argv[2], sys.argv[3]
variant = sys.argv[4] if len(sys.argv) > 4 else ''
SAMP = int(os.environ.get('SAMP', '96'))
RES = tuple(int(v) for v in os.environ.get('RES', '800x1000').split('x'))

LB.reset()
body, arm, helpers = LB.build_base()
sc = bpy.context.scene


def img(path, color=False):
    im = bpy.data.images.load(path, check_existing=True)
    im.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
    return im


def skin_mat(name='skin'):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; L = nt.links.new
    alb = f'{TEX}/skin_albedo_{variant}_2048.png' if variant else f'{TEX}/skin_albedo_2048.png'
    ta = nt.nodes.new('ShaderNodeTexImage'); ta.image = img(alb, True)
    tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = img(f'{TEX}/skin_detail_n_2048.png')
    to = nt.nodes.new('ShaderNodeTexImage'); to.image = img(f'{TEX}/skin_ort_2048.png')
    sep = nt.nodes.new('ShaderNodeSeparateColor'); L(to.outputs[0], sep.inputs[0])
    # cavity AO lightly into albedo
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
    mix.inputs['Factor'].default_value = 0.6
    L(ta.outputs[0], mix.inputs[6]); L(sep.outputs[0], mix.inputs[7])
    L(mix.outputs[2], b.inputs['Base Color'])
    L(sep.outputs[1], b.inputs['Roughness'])
    nm = nt.nodes.new('ShaderNodeNormalMap'); L(tn.outputs[0], nm.inputs['Color']); L(nm.outputs[0], b.inputs['Normal'])
    b.inputs['Subsurface Weight'].default_value = 1.0
    b.inputs['Subsurface Radius'].default_value = (1.0, 0.38, 0.2)
    mth = nt.nodes.new('ShaderNodeMath'); mth.operation = 'MULTIPLY_ADD'
    L(sep.outputs[2], mth.inputs[0]); mth.inputs[1].default_value = 0.008; mth.inputs[2].default_value = 0.006
    L(mth.outputs[0], b.inputs['Subsurface Scale'])
    try:
        b.subsurface_method = 'RANDOM_WALK_SKIN'
    except Exception:
        pass
    b.inputs['IOR'].default_value = 1.4
    return m


def helper_meshes(mat):
    V, VT, F = LB.parse_obj()
    keep = ('helper-l-eye', 'helper-r-eye', 'helper-upper-teeth', 'helper-lower-teeth', 'helper-tongue')
    for g in keep:
        fs = [idx for gg, idx in F if gg == g]
        vids = sorted({i for f in fs for i, _ in f}); remap = {v: k for k, v in enumerate(vids)}
        me = bpy.data.meshes.new(g)
        me.from_pydata([LB.conv(V[i]) for i in vids], [], [[remap[i] for i, _ in f] for f in fs])
        uv = me.uv_layers.new(name='UVMap'); li = 0
        for f in fs:
            for _, t in f:
                uv.data[li].uv = VT[t]; li += 1
        for p in me.polygons: p.use_smooth = True
        o = bpy.data.objects.new(g, me); sc.collection.objects.link(o)
        o.data.materials.append(mat)
        o.parent = arm; o.parent_type = 'BONE'; o.parent_bone = 'head'
        o.matrix_parent_inverse = (arm.matrix_world @ arm.pose.bones['head'].matrix).inverted()
        if 'eye' in g:  # cornea shell
            c = o.copy(); c.data = o.data.copy(); sc.collection.objects.link(c)
            c.scale = (1.0, 1.0, 1.0)
            cm = bpy.data.materials.new('cornea'); cm.use_nodes = True; cb = cm.node_tree.nodes['Principled BSDF']
            cb.inputs['Transmission Weight'].default_value = 1.0; cb.inputs['Roughness'].default_value = 0.0
            cb.inputs['IOR'].default_value = 1.376
            c.data.materials.clear(); c.data.materials.append(cm)
            sol = c.modifiers.new('s', 'DISPLACE'); sol.strength = 0.0006
        yield o


def lights(kind):
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']

    def L(name, loc, energy, color, size, target=(0, 0, 1.0), shape='RECTANGLE', spot=None):
        if spot:
            ld = bpy.data.lights.new(name, 'SPOT'); ld.spot_size = math.radians(spot); ld.spot_blend = 0.6; ld.shadow_soft_size = size
        else:
            ld = bpy.data.lights.new(name, 'AREA'); ld.size = size; ld.shape = 'DISK' if shape == 'DISK' else 'RECTANGLE'
        ld.energy = energy; ld.color = color
        o = bpy.data.objects.new(name, ld); o.location = loc; sc.collection.objects.link(o)
        o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    if kind == 'studio':
        bg.inputs[0].default_value = (0.18, 0.18, 0.19, 1); bg.inputs[1].default_value = 0.35
        L('key', (1.3, -2.0, 2.2), 900, (1, 0.95, 0.9), 1.6, (0, 0, 1.2))
        L('fill', (-2.4, -1.8, 1.2), 220, (0.9, 0.95, 1.0), 2.5, (0, 0, 1.0))
        L('rim', (-0.9, 2.2, 2.0), 500, (1.0, 0.92, 0.85), 1.2, (0, 0, 1.2))
        L('rim2', (1.6, 1.8, 1.6), 300, (0.85, 0.9, 1.0), 1.0, (0, 0, 1.0))
    else:  # arena: hard overhead rig + cool bounce, dark surroundings, coloured rim
        bg.inputs[0].default_value = (0.02, 0.022, 0.03, 1); bg.inputs[1].default_value = 1.0
        L('top', (0.0, -0.3, 4.2), 2600, (1.0, 0.95, 0.88), 0.9, (0, 0, 0.9), spot=None)
        L('topb', (0.6, 0.5, 4.0), 1100, (1.0, 0.97, 0.92), 0.6, (0, 0, 0.9))
        L('canvas', (0, 0, -0.6), 80, (0.85, 0.88, 0.95), 4.0, (0, 0, 1.0))
        L('rimR', (-2.5, 2.0, 1.8), 700, (0.35, 0.55, 1.0), 0.6, (0, 0, 1.2))
        L('rimL', (2.5, 1.5, 2.0), 500, (1.0, 0.45, 0.25), 0.6, (0, 0, 1.2))
    # floor (canvas)
    bpy.ops.mesh.primitive_plane_add(size=14, location=(0, 0, LB.conv([0, -8.18, 0])[2]))
    fl = bpy.context.active_object; m = bpy.data.materials.new('floor'); m.use_nodes = True
    fb = m.node_tree.nodes['Principled BSDF']; fb.inputs['Base Color'].default_value = (0.32, 0.32, 0.33, 1) if kind == 'arena' else (0.1, 0.1, 0.11, 1)
    fb.inputs['Roughness'].default_value = 0.8; fl.data.materials.append(m)


def render_setup():
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMP
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = RES
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy' if False else 'None'
    sc.cycles.max_bounces = 6


mat = skin_mat()
body.data.materials.clear(); body.data.materials.append(mat)
list(helper_meshes(mat))
lights(light)
render_setup()
pose = os.environ.get('POSE', '')
if pose or shot in ('stance', 'kick', 'gloves', 'hands'):
    import posing
    posing.apply(arm, shot if not pose else pose)
gear_objs = []
if os.environ.get('GEAR'):
    import gear_attach
    gear_objs = gear_attach.attach(arm, os.environ['GEAR'].split(','))
cams = {
    'face': ((0.0, -0.78, 0.73), (0.0, -0.1, 0.70), 85),
    'face3q': ((0.45, -0.62, 0.75), (0.0, -0.08, 0.70), 85),
    'torso': ((0.35, -2.3, 0.4), (0.0, 0.0, 0.3), 50),
    'back': ((-0.4, 2.3, 0.45), (0.0, 0.0, 0.3), 50),
    'hands': ((0.9, -0.75, 0.35), (0.43, -0.2, 0.2), 60),
    'gloves': ((0.7, -1.3, 0.55), (0.0, -0.2, 0.4), 45),
    'stance': ((1.2, -3.6, 0.15), (0.0, 0.0, 0.0), 45),
    'kick': ((2.8, -2.6, 0.15), (0.0, 0.0, 0.05), 40),
    'shorts': ((0.6, -1.9, -0.05), (0.0, 0.0, -0.05), 50),
}
loc, tgt, lens = cams[shot]
if os.environ.get('CAM'):
    v = [float(a) for a in os.environ['CAM'].split(',')]; loc, tgt, lens = tuple(v[0:3]), tuple(v[3:6]), v[6]
LR.camera(loc, tgt, lens)
LR.render(out)
