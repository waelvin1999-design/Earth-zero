# usage: python3 quick_view.py verts.npy out_prefix [views]
import sys, numpy as np, mh, rend, bpy
V = np.load(sys.argv[1]); out = sys.argv[2]
views = sys.argv[3].split(',') if len(sys.argv) > 3 else ['0', '90', '180', '35', 'face']
o = mh.load_obj(); body = o['fg'] == list(o['gnames']).index('body')
V = V - [0, 0, V[:13380, 2].min()]
rend.reset(); rend.setup_scene((600, 900), 24)
ob = rend.mesh_from_np('body', V, o['f'][body], o['vt'], o['ft'][body])
ob.data.materials.append(rend.skin_mat())
m = ob.modifiers.new('s', 'SUBSURF'); m.levels = 1; m.render_levels = 1
H = V[:13380, 2].max(); rend.studio((0, 0, H / 2))
paths = []
for v in views:
    if v == 'face':
        bpy.context.scene.render.resolution_x = 700; bpy.context.scene.render.resolution_y = 800
        rend.orbit_cam((0, 0, H - 0.12), 0.85, 25, 3, 85)
    elif v == 'face0':
        rend.orbit_cam((0, 0, H - 0.12), 0.85, 0, 3, 85)
    elif v == 'face90':
        rend.orbit_cam((0, 0, H - 0.12), 0.85, 90, 3, 85)
    else:
        bpy.context.scene.render.resolution_x = 600; bpy.context.scene.render.resolution_y = 900
        rend.orbit_cam((0, 0, H / 2), 5.2, float(v), 3, 50)
    p = f'{out}_{v}.png'; rend.render(p); paths.append(p)
rend.contact_sheet(paths, out + '_sheet.png', cols=len(paths), w=360)
