import sys, json, struct, numpy as np, bpy, bmesh
sys.path.insert(0, '/home/user/Earth-zero/art_src/hero/gear')
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from scipy.spatial import cKDTree
import lib_body as LB
bpy.ops.wm.open_mainfile(filepath='/home/user/Earth-zero/art_src/hero/gear/out/gear_src.blend')
gear = {o.name: o for o in bpy.data.objects if o.name.startswith('gear_')}
body, arm, _ = LB.build_base()
M = json.load(open('meta.json')); BN = M['bones']; BI = {n: i for i, n in enumerate(BN)}
HP = np.fromfile('b_pos.bin', np.float32).reshape(-1, 3); HU = np.fromfile('b_uv.bin', np.float32).reshape(-1, 2)
# body triangles (rest, world)
bm = body.data; bm.calc_loop_triangles(); mw = body.matrix_world
BV = np.array([tuple(mw @ v.co) for v in bm.vertices]); uvl = bm.uv_layers.active.data
tris = [(t.vertices[:], t.loops[:]) for t in bm.loop_triangles]
bvh = BVHTree.FromPolygons([tuple(v) for v in BV], [t[0] for t in tris])
# map body loop uv -> HUMAN vertex (try v and 1-v)
lu = np.array([tuple(l.uv) for l in uvl])
best = None
for flip in (0, 1):
    q = lu.copy();
    if flip: q[:, 1] = 1 - q[:, 1]
    d, ix = cKDTree(HU).query(q)
    if best is None or np.median(d) < best[0]: best = (np.median(d), flip, ix, d)
med, flip, L2H, Ld = best
print('uv match median', med, 'flip', flip, 'p99', np.percentile(Ld, 99))
# fit H = s*R(B) + t ; B blender (x,y,z) -> base axes (x, z, -y)
lv = np.array([l.vertex_index for l in bm.loops])
Bc = BV[lv]; Bc = np.stack([Bc[:, 0], Bc[:, 2], -Bc[:, 1]], 1); Hc = HP[L2H]
ok = Ld < 1e-4
A = np.c_[Bc[ok], np.ones(ok.sum())]; s_fit = np.linalg.lstsq(np.c_[Bc[ok].reshape(-1, 1), np.tile(np.eye(3), (ok.sum(), 1))], Hc[ok].reshape(-1), rcond=None)[0]
s, t = s_fit[0], s_fit[1:]
res = np.linalg.norm(s * Bc[ok] + t - Hc[ok], axis=1); print('scale', s, 't', t, 'resid mean', res.mean(), 'p95', np.percentile(res, 95), 'max', res.max())
def toH(p): return np.array([p[0], p[2], -p[1]])
OUT = {}
DEC = {'gear_gloves': .45, 'gear_shorts': .6, 'gear_wraps': .7}
for name, ratio in DEC.items():
    o = gear[name]
    for m in list(o.modifiers): o.modifiers.remove(m)
    dm = o.modifiers.new('d', 'DECIMATE'); dm.ratio = ratio
    dg = bpy.context.evaluated_depsgraph_get(); me = o.evaluated_get(dg).to_mesh()
    me.calc_loop_triangles(); W = o.matrix_world; uv = me.uv_layers.active.data
    try: cn = [tuple(c.vector) for c in me.corner_normals]
    except Exception: me.calc_normals_split(); cn = [tuple(l.normal) for l in me.loops]
    vg = {g.index: g.name for g in o.vertex_groups}
    key = {}; verts = []; idx = []
    for tri in me.loop_triangles:
        for li in tri.loops:
            vi = me.loops[li].vertex_index; u = tuple(round(x, 5) for x in uv[li].uv)
            k = (vi, u)
            if k not in key: key[k] = len(verts); verts.append((vi, u, cn[li]))
            idx.append(key[k])
    n = len(verts); pos = np.zeros((n, 3)); nrm = np.zeros((n, 3)); UV = np.zeros((n, 2)); J = np.zeros((n, 4), np.uint8); Wt = np.zeros((n, 4), np.uint8)
    C3 = np.zeros((n, 3), np.uint16); BA = np.zeros((n, 3)); D = np.zeros((n, 3))
    for i, (vi, u, nn) in enumerate(verts):
        p = W @ me.vertices[vi].co; loc, nor, fi, dist = bvh.find_nearest(p)
        (a, b, c), (la, lb, lc) = tris[fi]
        A_, B_, C_ = (Vector(BV[a]), Vector(BV[b]), Vector(BV[c]))
        v0, v1, v2 = B_ - A_, C_ - A_, loc - A_; d00, d01, d11, d20, d21 = v0.dot(v0), v0.dot(v1), v1.dot(v1), v2.dot(v0), v2.dot(v1); den = d00 * d11 - d01 * d01
        bb = (d11 * d20 - d01 * d21) / den; cc = (d00 * d21 - d01 * d20) / den; aa = 1 - bb - cc
        C3[i] = [L2H[la], L2H[lb], L2H[lc]]; BA[i] = [aa, bb, cc]
        D[i] = s * toH(p - loc); UV[i] = u; nrm[i] = toH((W.to_3x3() @ Vector(nn)).normalized())
        ws = sorted([(g.weight, vg[g.group]) for g in me.vertices[vi].groups if vg[g.group] in BI], reverse=True)[:4]
        tot = sum(w for w, _ in ws) or 1
        for k, (w, bn_) in enumerate(ws): J[i, k] = BI[bn_]; Wt[i, k] = round(w / tot * 255)
        if not ws: J[i, 0] = 0; Wt[i, 0] = 255
    print(name, n, len(idx) // 3, 'max offset', np.abs(D).max())
    OUT[name] = dict(n=n, idx=np.array(idx, np.uint16), uv=UV.astype(np.float32), nrm=np.clip(np.round(nrm * 127), -127, 127).astype(np.int8),
                     c3=C3, ba=np.round(np.clip(BA, -1, 2) * 16383).astype(np.int16), d=np.round(np.clip(D, -.12, .12) / .12 * 32767).astype(np.int16), j=J, w=Wt)
np.save('fit.npy', OUT, allow_pickle=True)
