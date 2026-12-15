"""Body + skeleton loader for gear fitting (reads MPFB CC0 *data files* only; never imports MPFB code).

Coordinate system: Blender Z-up, metres. base.obj (Y-up, decimetres) -> (x, -z, y) * 0.1, which matches
the default_position values stored in rig.game_engine.json.  glTF export converts back to Y-up.
"""
import json, os, math
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix

DATA = '/tmp/claude-0/s/820015355886/scratchpad/mpfb2/src/mpfb/data'
OBJ = os.path.join(DATA, '3dobjs/base.obj')
RIG = os.path.join(DATA, 'rigs/standard/rig.game_engine.json')
WTS = os.path.join(DATA, 'rigs/standard/weights.game_engine.json')
HERO_GLB = '/home/user/Earth-zero/mma-manager/assets/hero/hero_lod0.glb'


def conv(p):
    return Vector((p[0] * 0.1, -p[2] * 0.1, p[1] * 0.1))


def parse_obj():
    V, VT, F = [], [], []  # F: (group, [(vi, vti)])
    grp = None
    for l in open(OBJ):
        if l.startswith('v '):
            V.append(tuple(map(float, l.split()[1:4])))
        elif l.startswith('vt '):
            VT.append(tuple(map(float, l.split()[1:3])))
        elif l.startswith('g '):
            grp = l.split()[1].strip()
        elif l.startswith('f '):
            idx = []
            for t in l.split()[1:]:
                p = t.split('/')
                idx.append((int(p[0]) - 1, int(p[1]) - 1 if len(p) > 1 and p[1] else -1))
            F.append((grp, idx))
    return V, VT, F


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def build_base():
    """Returns (body_obj, arm_obj, helpers dict name->np.array of points (blender space))."""
    V, VT, F = parse_obj()
    rig = json.load(open(RIG))
    W = json.load(open(WTS))['weights']
    groups_v = {}
    for g, idx in F:
        groups_v.setdefault(g, set()).update(i for i, _ in idx)
    # body mesh (all vertices kept so weight indices stay valid; only body faces)
    me = bpy.data.meshes.new('body')
    verts = [conv(p) for p in V]
    bf = [f for f in F if f[0] == 'body']
    me.from_pydata(verts, [], [[i for i, _ in idx] for _, idx in bf])
    uv = me.uv_layers.new(name='UVMap')
    li = 0
    for _, idx in bf:
        for _, t in idx:
            uv.data[li].uv = VT[t] if t >= 0 else (0, 0)
            li += 1
    me.update()
    body = bpy.data.objects.new('body', me)
    bpy.context.scene.collection.objects.link(body)
    for bname, lst in W.items():
        vg = body.vertex_groups.new(name=bname)
        for vi, w in lst:
            vg.add([vi], w, 'REPLACE')
    helpers = {g: np.array([tuple(conv(V[i])) for i in sorted(s)]) for g, s in groups_v.items() if g.startswith('helper')}
    # armature
    def jpos(spec):
        if spec['strategy'] == 'CUBE':
            s = groups_v.get(spec['cube_name'])
            if s:
                return conv(np.mean([V[i] for i in s], axis=0))
            return Vector(spec['default_position'])
        return conv(np.mean([V[i] for i in spec['vertex_indices']], axis=0))
    ad = bpy.data.armatures.new('rig')
    arm = bpy.data.objects.new('rig', ad)
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for bn, b in rig.items():
        eb = ad.edit_bones.new(bn)
        eb.head = jpos(b['head']); eb.tail = jpos(b['tail'])
        if (eb.tail - eb.head).length < 1e-4:
            eb.tail = eb.head + Vector((0, 0, 0.05))
        eb.roll = b.get('roll', 0.0)
        if bn == 'Root':
            eb.head = Vector((0, 0, 0)); eb.tail = jpos(b['tail'])
    for bn, b in rig.items():
        if b['parent']:
            ad.edit_bones[bn].parent = ad.edit_bones[b['parent']]
            ad.edit_bones[bn].use_connect = b.get('use_connect', False)
    bpy.ops.object.mode_set(mode='OBJECT')
    # strip unused verts from body
    bm = bmesh.new(); bm.from_mesh(me)
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context='VERTS')
    bm.to_mesh(me); bm.free()
    body.parent = arm
    mod = body.modifiers.new('Armature', 'ARMATURE'); mod.object = arm
    for p in me.polygons:
        p.use_smooth = True
    return body, arm, helpers


def load_body():
    """Use the model agent's hero body if present, else the CC0 base mesh."""
    if os.path.exists(HERO_GLB) and os.environ.get('GEAR_USE_BASE') != '1':
        bpy.ops.import_scene.gltf(filepath=HERO_GLB)
        arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
        meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
        body = max(meshes, key=lambda o: len(o.data.vertices))
        body.name = 'body'
        # helpers (teeth) still come from base mesh, mapped by head bone offset
        _, _, F = None, None, None
        return body, arm, None, 'hero_lod0.glb'
    b, a, h = build_base()
    return b, a, h, 'base.obj'


def bone_world(arm, name):
    b = arm.data.bones[name]
    return arm.matrix_world @ b.head_local, arm.matrix_world @ b.tail_local


def evaluated_copy(obj, name):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev)
    o = bpy.data.objects.new(name, me)
    o.matrix_world = obj.matrix_world.copy()
    bpy.context.scene.collection.objects.link(o)
    return o
