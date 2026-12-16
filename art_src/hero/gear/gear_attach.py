# lookdev helper: append gear objects from gear_src.blend, bind to the given armature, assign Cycles PBR materials.
import bpy, os
SRC = os.path.dirname(os.path.abspath(__file__)) + '/out/gear_src.blend'
TEX = os.path.dirname(os.path.abspath(__file__)) + '/out'


def _mat(name):
    m = bpy.data.materials.new(name + '_ld'); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; L = nt.links.new
    p = f'{TEX}/{name}_albedo_1024.png'
    if not os.path.exists(p):
        b.inputs['Base Color'].default_value = (0.2, 0.2, 0.22, 1); return m
    ta = nt.nodes.new('ShaderNodeTexImage'); ta.image = bpy.data.images.load(p)
    tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = bpy.data.images.load(f'{TEX}/{name}_n_1024.png'); tn.image.colorspace_settings.name = 'Non-Color'
    to = nt.nodes.new('ShaderNodeTexImage'); to.image = bpy.data.images.load(f'{TEX}/{name}_orm_1024.png'); to.image.colorspace_settings.name = 'Non-Color'
    sp = nt.nodes.new('ShaderNodeSeparateColor'); L(to.outputs[0], sp.inputs[0])
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1.0
    L(ta.outputs[0], mx.inputs[6]); L(sp.outputs[0], mx.inputs[7]); L(mx.outputs[2], b.inputs['Base Color'])
    L(sp.outputs[1], b.inputs['Roughness']); L(sp.outputs[2], b.inputs['Metallic'])
    nm = nt.nodes.new('ShaderNodeNormalMap'); L(tn.outputs[0], nm.inputs['Color']); L(nm.outputs[0], b.inputs['Normal'])
    if name == 'gear_mouthguard':
        b.inputs['Subsurface Weight'].default_value = 0.6; b.inputs['Subsurface Scale'].default_value = 0.003
        b.inputs['Coat Weight'].default_value = 0.6
    if name == 'gear_shorts':
        b.inputs['Sheen Weight'].default_value = 0.3
    return m


def attach(arm, names=None):
    with bpy.data.libraries.load(SRC) as (src, dst):
        dst.objects = [n for n in src.objects if n.startswith('gear_')]
    out = []
    for o in dst.objects:
        if names and not any(n in o.name for n in names):
            continue
        bpy.context.scene.collection.objects.link(o)
        o.parent = arm
        for md in o.modifiers:
            if md.type == 'ARMATURE': md.object = arm
        o.data.materials.clear(); o.data.materials.append(_mat(o.name))
        out.append(o)
    return out
