"""LODs + GLB export. usage: python3 export.py  (needs out/hero.blend from build.py)"""
import os, subprocess, numpy as np, bpy, bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
A = '/home/user/Earth-zero/mma-manager/assets/hero/'
GP = '/tmp/claude-0/s/820015355886/scratchpad/gp/node_modules/.bin/gltfpack'
TMP = os.path.abspath('out')
bpy.ops.wm.open_mainfile(filepath=os.path.abspath('out/hero.blend'))
arm = bpy.data.objects['hero_rig']; src = bpy.data.objects['hero_mesh']
for m in src.modifiers:
    if m.type != 'ARMATURE': src.modifiers.remove(m)
SM = src.data; NV = len(SM.vertices)
S0 = np.zeros(NV * 3); SM.vertices.foreach_get('co', S0); S0 = S0.reshape(-1, 3)
KEYS = [k.name for k in SM.shape_keys.key_blocks[1:]]
KD = {k: (np.array([v.co for v in SM.shape_keys.key_blocks[k].data]) - S0) for k in KEYS}
G = [g.name for g in src.vertex_groups]; Wsrc = np.zeros((NV, len(G)))
for v in SM.vertices:
    for g in v.groups: Wsrc[v.index, g.group] = g.weight
tris = [(p.material_index, [l for l in p.vertices]) for p in SM.polygons]
SRC_T = []
for mi, vs in tris:
    for k in range(1, len(vs) - 1): SRC_T.append((mi, vs[0], vs[k], vs[k + 1]))
SRC_T = np.array(SRC_T)
MATN = [m.name for m in SM.materials]

def tri_count(me): return sum(len(p.vertices) - 2 for p in me.polygons)

def export(ob, name, keep_keys):
    for o in bpy.data.objects: o.select_set(False)
    arm.select_set(True); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    raw = f'{TMP}/{name}_raw.glb'
    bpy.ops.export_scene.gltf(filepath=raw, export_format='GLB', use_selection=True, export_skins=True,
                              export_morph=True, export_morph_normal=(name == 'hero_lod0'), export_morph_tangent=False,
                              export_image_format='NONE', export_animations=False, export_apply=False,
                              export_tangents=False, export_def_bones=False)
    out = A + name + '.glb'
    r = subprocess.run([GP, '-i', raw, '-o', out, '-cc', '-kn', '-km', '-ke', '-vp', '14', '-vt', '12', '-vn', '8'], capture_output=True, text=True)
    print(r.stdout[-400:], r.stderr[-400:])
    print(name, 'tris', tri_count(ob.data), 'keys', len(keep_keys), 'size', os.path.getsize(out))

def make_lod(name, target, drop_mats, keep_keys, ratio_scale=1.0):
    me = SM.copy(); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    ob.shape_key_clear()
    ob.vertex_groups.clear()
    bm = bmesh.new(); bm.from_mesh(me)
    dm = [MATN.index(m) for m in MATN if any(d in m for d in drop_mats)]
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in dm], context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(me); bm.free()
    cur = tri_count(me); d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, target / cur * ratio_scale)
    d.use_collapse_triangulate = True; d.use_symmetry = True; d.symmetry_axis = 'X'
    dg = bpy.context.evaluated_depsgraph_get(); nm_ = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    ob.modifiers.remove(d); ob.data = nm_; me = nm_
    # transfer weights + shape keys by barycentric lookup on LOD0 (same material only)
    P = np.array([v.co for v in me.vertices]); mi_v = np.zeros(len(P), int)
    for p in me.polygons:
        for v in p.vertices: mi_v[v] = p.material_index
    Wn = np.zeros((len(P), len(G))); Dn = {k: np.zeros((len(P), 3)) for k in keep_keys}
    for mi in np.unique(mi_v):
        T = SRC_T[SRC_T[:, 0] == mi][:, 1:]
        bvh = BVHTree.FromPolygons([tuple(v) for v in S0], T.tolist())
        for vi in np.nonzero(mi_v == mi)[0]:
            loc, n, fi, dist = bvh.find_nearest(Vector(P[vi]))
            a, b, c = S0[T[fi]]; v0, v1, v2 = b - a, c - a, np.array(loc) - a
            d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1
            den = d00 * d11 - d01 * d01 + 1e-18; wv = (d11 * d20 - d01 * d21) / den; ww = (d00 * d21 - d01 * d20) / den
            bc = np.clip([1 - wv - ww, wv, ww], 0, 1); bc /= bc.sum()
            Wn[vi] = bc @ Wsrc[T[fi]]
            for k in keep_keys: Dn[k][vi] = bc @ KD[k][T[fi]]
    idx = np.argsort(-Wn, 1)[:, 4:]; np.put_along_axis(Wn, idx, 0, 1); Wn /= np.maximum(Wn.sum(1, keepdims=True), 1e-9)
    for g in G: ob.vertex_groups.new(name=g)
    for vi in range(len(P)):
        for j in np.nonzero(Wn[vi] > 0.005)[0]: ob.vertex_groups[G[j]].add([int(vi)], float(Wn[vi, j]), 'REPLACE')
    ob.shape_key_add(name='Basis')
    for k in keep_keys:
        kb = ob.shape_key_add(name=k, from_mix=False); kb.data.foreach_set('co', (P + Dn[k]).astype(np.float32).ravel())
    ob.parent = arm; m = ob.modifiers.new('arm', 'ARMATURE'); m.object = arm
    return ob

FACE = ['blink_L', 'blink_R', 'jaw_open']
CORR = [k for k in KEYS if k.startswith('corr_') or k.startswith('bicep')]
src.name = 'hero_lod0'
export(src, 'hero_lod0', KEYS)
l1 = make_lod('hero_lod1', 12000, ['gum'], KEYS)
export(l1, 'hero_lod1', KEYS)
l2 = make_lod('hero_lod2', 5000, ['gum', 'teeth', 'tongue', 'cornea'], ['wc_fly', 'wc_heavy', 'breathe'] + FACE + CORR)
export(l2, 'hero_lod2', ['wc_fly', 'wc_heavy', 'breathe'] + FACE + CORR)
l3 = make_lod('hero_lod3', 1500, ['gum', 'teeth', 'tongue', 'cornea'], ['wc_fly', 'wc_heavy'])
export(l3, 'hero_lod3', ['wc_fly', 'wc_heavy'])
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('out/hero_lods.blend'))
