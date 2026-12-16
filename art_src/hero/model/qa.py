"""QA renders. usage: python3 qa.py prefix shot[,shot...]   shot = view@light  (light: studio|arena)
views: front side back q3 face hands feet blink jaw wince snarl fly heavy  or a pose name (stance jab kick sprawl guard)"""
import sys, os, numpy as np, bpy, rend, poses
A = '/home/user/Earth-zero/mma-manager/assets/hero/'
bpy.ops.wm.open_mainfile(filepath=os.path.abspath('out/hero.blend'))
sc = bpy.context.scene; hero = bpy.data.objects['hero_mesh']; arm = bpy.data.objects['hero_rig']
def img(p, nc=False):
    i = bpy.data.images.load(p)
    if nc: i.colorspace_settings.name = 'Non-Color'
    return i
def skin():
    m = bpy.data.materials['hero_skin']; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = img(A + 'skin_albedo.jpg') if os.path.exists(A + 'skin_albedo.jpg') else None
    ao = nt.nodes.new('ShaderNodeTexImage'); ao.image = img(A + 'hero_body_ao.png', True)
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs['Factor'].default_value = 1
    if t.image: nt.links.new(t.outputs[0], mix.inputs[6])
    else: mix.inputs[6].default_value = (0.55, 0.38, 0.29, 1)
    nt.links.new(ao.outputs[0], mix.inputs[7]); nt.links.new(mix.outputs[2], b.inputs['Base Color'])
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = img(A + 'hero_body_n.png', True)
    nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(n.outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = 0.6; b.inputs['Subsurface Weight'].default_value = 0.2
    b.inputs['Subsurface Radius'].default_value = (1.0, 0.35, 0.2); b.inputs['Subsurface Scale'].default_value = 0.01
    b.inputs['Specular IOR Level'].default_value = 0.45
    e = bpy.data.materials['hero_eye']; nt = e.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = img(A + 'hero_eye.png')
    nt.links.new(t.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color'])
    c = bpy.data.materials['hero_cornea'].node_tree.nodes['Principled BSDF']
    c.inputs['Alpha'].default_value = 1.0; c.inputs['Transmission Weight'].default_value = 1.0; c.inputs['Roughness'].default_value = 0.0; c.inputs['IOR'].default_value = 1.376
skin()
rend.setup_scene((600, 820), 28)
sc.view_settings.look = 'AgX - Base Contrast' if False else sc.view_settings.look
KEYS = {'blink': {'blink_L': 1, 'blink_R': 1}, 'jaw': {'jaw_open': 1}, 'wince': {'wince': 1}, 'snarl': {'snarl': 1},
        'fly': {'wc_fly': 1}, 'heavy': {'wc_heavy': 1}}
def ground():
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get(); e = hero.evaluated_get(dg); me = e.to_mesh()
    P = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); e.to_mesh_clear()
    arm.location.z -= P[:, 2].min(); bpy.context.view_layer.update()
    return P - [0, 0, P[:, 2].min()]
pre = sys.argv[1]; out = []
for shot in sys.argv[2].split(','):
    view, light = (shot.split('@') + ['studio'])[:2]
    poses.reset(arm); arm.location = (0, 0, 0); arm.rotation_euler = (0, 0, 0)
    for k in hero.data.shape_keys.key_blocks: k.value = 0
    for k, v in KEYS.get(view, {}).items(): hero.data.shape_keys.key_blocks[k].value = v
    if view in poses.POSES or view == 'fist':
        poses.POSES['guard' if view == 'fist' else view](arm)
        # drive correctives like the engine would
        kb = hero.data.shape_keys.key_blocks
        for s, S in (('l', 'L'), ('r', 'R')):
            pb = arm.pose.bones
            ang = lambda a, b: (pb[a].tail - pb[a].head).normalized().angle((pb[b].tail - pb[b].head).normalized())
            kb['corr_elbow_' + S].value = min(1, ang('upperarm_' + s, 'lowerarm_' + s) / 1.9)
            kb['bicep_flex_' + S].value = min(1, ang('upperarm_' + s, 'lowerarm_' + s) / 2.2)
            kb['corr_knee_' + S].value = min(1, ang('thigh_' + s, 'calf_' + s) / 2.1)
            up = (pb['upperarm_' + s].tail - pb['upperarm_' + s].head).normalized()
            kb['corr_shoulder_' + S].value = max(0, min(1, (up.z + 0.3) / 1.1))
    P = ground(); c = (P.min(0) + P.max(0)) / 2; H = P[:, 2].max()
    (rend.studio if light == 'studio' else rend.arena)(tuple(c))
    if light == 'studio':
        for l in bpy.data.lights: l.energy *= 0.4
    sc.render.resolution_x, sc.render.resolution_y = 600, 820
    if view in ('front', 'side', 'back', 'q3', 'fly', 'heavy') or view in poses.POSES:
        az = {'front': 0, 'side': 90, 'back': 180, 'q3': 35, 'fly': 20, 'heavy': 20}.get(view, 30)
        ext = max(H, np.ptp(P[:, 0]) * 1.2, np.ptp(P[:, 1]) * 1.2)
        rend.orbit_cam(tuple(c), ext * 2.4, az, 6, 50)
    elif view in ('face', 'blink', 'jaw', 'wince', 'snarl'):
        rend.orbit_cam((0, -0.08, H - 0.13), 0.75, 20, 3, 85)
    elif view == 'hands':
        hp = np.array(arm.matrix_world @ arm.pose.bones['hand_l'].head); rend.orbit_cam(tuple(hp + [0.02, -0.04, -0.05]), 0.6, 55, 10, 60)
    elif view == 'fist':
        hp = np.array(arm.matrix_world @ arm.pose.bones['hand_l'].head); rend.orbit_cam(tuple(hp + [0, -0.02, 0.03]), 0.5, 25, 5, 60)
    elif view == 'feet':
        rend.orbit_cam((0.0, -0.1, 0.06), 0.9, 25, 25, 50)
    p = f'{pre}_{view}_{light}.png'; rend.render(p); out.append(p)
rend.contact_sheet(out, pre + '_sheet.png', cols=min(4, len(out)), w=400)
