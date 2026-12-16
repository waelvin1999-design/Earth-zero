"""Bake hi sculpt (out/hi_*.npy) -> tangent normal + AO on base.obj body UVs.
usage: python3 bake.py [res]"""
import sys, numpy as np, bpy, mh, rend
RES = int(sys.argv[1]) if len(sys.argv) > 1 else 2048
OUTDIR = '/home/user/Earth-zero/mma-manager/assets/hero/'
o = mh.load_obj(); body = o['fg'] == 0
V = np.load('out/V_hero.npy')[:13380]
rend.reset(); sc = rend.setup_scene((64, 64), 1)
low = rend.mesh_from_np('low', V, o['f'][body], o['vt'], o['ft'][body])
Vh = np.load('out/hi_V.npy'); Fh = np.load('out/hi_F.npy'); UV = np.load('out/hi_UV.npy')
hi = rend.mesh_from_np('hi', Vh, Fh)
l = hi.data.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', UV.ravel())

def bake(kind, name, samples):
    img = bpy.data.images.new(name, RES, RES, alpha=False, float_buffer=True)
    img.colorspace_settings.name = 'Non-Color'
    for ob in (low,):
        ob.data.materials.clear()
        m = bpy.data.materials.new('b_' + name); m.use_nodes = True
        t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; m.node_tree.nodes.active = t
        ob.data.materials.append(m)
    hi.data.materials.clear(); hi.data.materials.append(rend.simple_mat('h', (0.8, 0.8, 0.8)))
    bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); low.select_set(True)
    bpy.context.view_layer.objects.active = low
    sc.cycles.samples = samples
    b = sc.render.bake; b.use_selected_to_active = True; b.cage_extrusion = 0.012; b.max_ray_distance = 0.03
    b.margin = 24; b.margin_type = 'EXTEND'
    if kind == 'NORMAL': b.normal_space = 'TANGENT'
    bpy.ops.object.bake(type=kind)
    a = np.array(img.pixels[:]).reshape(RES, RES, 4)[::-1, :, :3]
    return a

from PIL import Image
n = bake('NORMAL', 'nrm', 1)
Image.fromarray((np.clip(n, 0, 1) * 255 + 0.5).astype(np.uint8)).save(OUTDIR + 'hero_body_n.png', optimize=True)
# AO: low mesh gets no geometry of its own in the bake (selected_to_active) -> occlusion of hi sculpt
sc.world.light_settings.distance = 0.12
ao = bake('AO', 'ao', 48)[..., 0]
ao = np.clip(0.35 + 0.65 * ao, 0, 1) ** 0.9  # soften: AO is multiplied into the albedo/occlusion in engine
Image.fromarray((ao * 255 + 0.5).astype(np.uint8), 'L').save(OUTDIR + 'hero_body_ao.png', optimize=True)
print('baked', RES)
import subprocess; subprocess.run(['python3', 'fixn.py'])
