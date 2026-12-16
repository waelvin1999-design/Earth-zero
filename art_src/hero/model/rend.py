"""Render helpers (bpy)."""
import bpy, math, mathutils, numpy as np

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def mesh_from_np(name, V, F, uv=None, ft=None, smooth=True):
    me = bpy.data.meshes.new(name)
    V = np.asarray(V, np.float32); F = np.asarray(F)
    me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel())
    if F.ndim == 2:
        loops = F.ravel(); counts = np.full(len(F), F.shape[1])
    else:
        counts = np.array([len(f) for f in F]); loops = np.concatenate(F)
    starts = np.concatenate([[0], np.cumsum(counts)[:-1]])
    me.loops.add(len(loops)); me.loops.foreach_set('vertex_index', loops.astype(np.int32))
    me.polygons.add(len(counts)); me.polygons.foreach_set('loop_start', starts.astype(np.int32))
    me.polygons.foreach_set('loop_total', counts.astype(np.int32))
    if uv is not None:
        l = me.uv_layers.new(name='UVMap')
        idx = np.asarray(ft).ravel() if np.asarray(ft).ndim == 2 else np.concatenate(ft)
        l.data.foreach_set('uv', np.asarray(uv, np.float32)[idx].ravel())
    me.update(calc_edges=True); me.validate()
    me.polygons.foreach_set('use_smooth', np.full(len(counts), smooth))
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob

def skin_mat(name='skin', col=(0.62, 0.42, 0.32), normal_img=None, ao_img=None, rough=0.5):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Subsurface Weight'].default_value = 0.25
    b.inputs['Subsurface Radius'].default_value = (1.0, 0.35, 0.2)
    b.inputs['Subsurface Scale'].default_value = 0.012
    if normal_img:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(normal_img); t.image.colorspace_settings.name = 'Non-Color'
        n = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t.outputs[0], n.inputs['Color']); nt.links.new(n.outputs[0], b.inputs['Normal'])
    if ao_img:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(ao_img); t.image.colorspace_settings.name = 'Non-Color'
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1.0
        mix.inputs[6].default_value = (*col, 1); nt.links.new(t.outputs[0], mix.inputs[7])
        nt.links.new(mix.outputs[2], b.inputs['Base Color'])
    return m

def simple_mat(name, col, rough=0.4, metal=0.0, transmission=0.0, ior=1.45, alpha=1.0, emission=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal; b.inputs['Transmission Weight'].default_value = transmission
    b.inputs['IOR'].default_value = ior; b.inputs['Alpha'].default_value = alpha
    return m

def setup_scene(res=(900, 1200), samples=48, engine='CYCLES'):
    sc = bpy.context.scene
    sc.render.engine = engine
    sc.cycles.samples = samples; sc.cycles.use_denoising = True
    try: sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception: pass
    sc.cycles.device = 'CPU'; sc.cycles.max_bounces = 6
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.film_transparent = False
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.05, 0.055, 0.06, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
    return sc

def clear_lights():
    for o in list(bpy.data.objects):
        if o.type == 'LIGHT' or o.name.startswith('_floor'): bpy.data.objects.remove(o)

def area(name, loc, target, energy, size, col=(1, 1, 1)):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = energy; l.size = size; l.color = col
    o = bpy.data.objects.new(name, l); bpy.context.scene.collection.objects.link(o)
    o.location = loc
    d = mathutils.Vector(target) - mathutils.Vector(loc)
    o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    return o

def spot(name, loc, target, energy, angle=0.6, col=(1, 1, 1), radius=0.05):
    l = bpy.data.lights.new(name, 'SPOT'); l.energy = energy; l.spot_size = angle; l.color = col
    l.shadow_soft_size = radius; l.spot_blend = 0.4
    o = bpy.data.objects.new(name, l); bpy.context.scene.collection.objects.link(o)
    o.location = loc
    d = mathutils.Vector(target) - mathutils.Vector(loc)
    o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    return o

def studio(center=(0, 0, 1.0)):
    clear_lights()
    cx, cy, cz = center
    area('key', (cx - 2.2, cy - 2.6, cz + 1.4), center, 900, 2.0, (1, 0.97, 0.93))
    area('fill', (cx + 2.8, cy - 1.8, cz + 0.4), center, 260, 3.0, (0.9, 0.95, 1.0))
    area('rim', (cx + 1.0, cy + 2.8, cz + 1.6), center, 700, 1.5)
    area('rim2', (cx - 1.8, cy + 2.4, cz + 0.6), center, 350, 1.5)
    floor()

def arena(center=(0, 0, 1.0)):
    clear_lights()
    cx, cy, cz = center
    spot('top', (cx + 0.3, cy - 0.6, cz + 4.5), (cx, cy, cz), 4500, 0.7, (1, 0.93, 0.82), 0.15)
    area('rimR', (cx + 2.5, cy + 2.2, cz + 1.2), center, 900, 1.0, (0.55, 0.7, 1.0))
    area('rimL', (cx - 2.5, cy + 2.0, cz + 1.0), center, 600, 1.0, (1.0, 0.55, 0.35))
    area('bounce', (cx, cy - 2.5, cz - 1.0), center, 60, 3.0, (1, 0.9, 0.8))
    floor((0.03, 0.03, 0.035))

def floor(col=(0.12, 0.12, 0.13)):
    bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0))
    o = bpy.context.active_object; o.name = '_floor'
    o.data.materials.append(simple_mat('floor', col, 0.6))

def camera(loc, target, lens=50):
    c = bpy.data.objects.get('Cam')
    if c is None:
        cd = bpy.data.cameras.new('Cam'); c = bpy.data.objects.new('Cam', cd)
        bpy.context.scene.collection.objects.link(c); bpy.context.scene.camera = c
    c.location = loc; c.data.lens = lens
    d = mathutils.Vector(target) - mathutils.Vector(loc)
    c.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    return c

def orbit_cam(target, dist, az_deg, el_deg=5, lens=50):
    az = math.radians(az_deg); el = math.radians(el_deg)
    tx, ty, tz = target
    loc = (tx + dist * math.sin(az) * math.cos(el), ty - dist * math.cos(az) * math.cos(el), tz + dist * math.sin(el))
    return camera(loc, target, lens)

def render(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)

def contact_sheet(paths, out, cols=4, w=450):
    from PIL import Image
    ims = [Image.open(p) for p in paths]
    h = int(w * ims[0].size[1] / ims[0].size[0])
    rows = (len(ims) + cols - 1) // cols
    S = Image.new('RGB', (cols * w, rows * h), (20, 20, 20))
    for i, im in enumerate(ims):
        S.paste(im.convert('RGB').resize((w, int(w * im.size[1] / im.size[0]))), ((i % cols) * w, (i // cols) * h))
    S.save(out)
