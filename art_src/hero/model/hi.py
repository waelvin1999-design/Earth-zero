"""Build the high-res anatomical sculpt (subdiv L3 + procedural anatomy) from out/V_hero.npy.
Writes out/hi_V.npy (displaced high verts), out/hi_F.npy, out/hi_uv*.npy and optional previews.
usage: python3 hi.py [preview_prefix]"""
import sys, numpy as np, bpy, mh, rend, detail
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree
import scipy.sparse as sp

LEVEL = int(__import__('os').environ.get('HI_LEVEL', 3))
o = mh.load_obj(); body = o['fg'] == 0
V = np.load('out/V_hero.npy'); vg = mh.vgroups()
rend.reset()
low = rend.mesh_from_np('low', V[:13380], o['f'][body], o['vt'], o['ft'][body])
m = low.modifiers.new('s', 'SUBSURF'); m.levels = LEVEL; m.render_levels = LEVEL; m.uv_smooth = 'PRESERVE_CORNERS'
dg = bpy.context.evaluated_depsgraph_get(); ev = low.evaluated_get(dg)
me = bpy.data.meshes.new_from_object(ev)
nv = len(me.vertices); Vh = np.zeros(nv * 3); me.vertices.foreach_get('co', Vh); Vh = Vh.reshape(-1, 3)
Nh = np.zeros(nv * 3); me.vertex_normals.foreach_get('vector', Nh); Nh = Nh.reshape(-1, 3)
ne = len(me.edges); E = np.zeros(ne * 2, np.int32); me.edges.foreach_get('vertices', E); E = E.reshape(-1, 2)
nl = len(me.loops); LV = np.zeros(nl, np.int32); me.loops.foreach_get('vertex_index', LV)
UV = np.zeros(nl * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', UV); UV = UV.reshape(-1, 2)
npoly = len(me.polygons); Fh = LV.reshape(-1, 4)
print('hi verts', nv, 'faces', npoly)
bvh = BVHTree.FromPolygons([tuple(v) for v in Vh], Fh.tolist())

def surf(p, d, maxd=0.5):
    loc, n, i, dist = bvh.ray_cast(Vector(p), Vector(np.asarray(d, float) / np.linalg.norm(d)), maxd)
    return None if loc is None else np.array(loc)

J = mh.joint_positions(V)
C = {k: V[v].mean(0) for k, v in vg.items() if k.startswith('joint-')}
F = detail.compute(Vh, Nh, surf, J, C, None)
# adjacency/laplacian
A = sp.coo_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), shape=(nv, nv)).tocsr()
deg = np.asarray(A.sum(1)).ravel(); Lop = sp.diags(1 / deg) @ A
def smooth(X, it):
    for _ in range(it): X = 0.5 * X + 0.5 * (Lop @ X)
    return X
# ---- muscle mass -> relief (keep grooves, remove the broad mean) ----
Mf = 1 - np.exp(-1.3 * F.M)
kdl = cKDTree(V[:13380]); _, nn = kdl.query(Vh)
lowM = np.zeros(13380); cnt = np.zeros(13380); np.add.at(lowM, nn, Mf); np.add.at(cnt, nn, 1); lowM /= np.maximum(cnt, 1)
# low-mesh laplacian
Fl = o['f'][body]; El = np.concatenate([Fl[:, [0, 1]], Fl[:, [1, 2]], Fl[:, [2, 3]], Fl[:, [3, 0]]])
Al = sp.coo_matrix((np.ones(len(El) * 2), (np.r_[El[:, 0], El[:, 1]], np.r_[El[:, 1], El[:, 0]])), shape=(13380, 13380)).tocsr()
Ll = sp.diags(1 / np.maximum(np.asarray(Al.sum(1)).ravel(), 1)) @ Al
bl = lowM.copy()
for _ in range(25): bl = 0.5 * bl + 0.5 * (Ll @ bl)
d, k4 = kdl.query(Vh, 4); w = 1 / (d + 1e-4); w /= w.sum(1, keepdims=True)
blurH = (bl[k4] * w).sum(1)
Hm = 0.009 * (smooth(Mf, 6) - 0.7 * blurH)
H = Hm + F.H
# ---- nails (fingers + toes) ----
for a, b, dd in F.digits:
    ax = b - a; L = np.linalg.norm(ax); ax /= L
    idx = F._near(np.stack([a, b]), 0.02)
    P = Vh[idx] - a; t = (P @ ax) / L; rad = P - np.outer(P @ ax, ax)
    dor = rad @ dd; lat = np.cross(ax, dd); s = rad @ lat
    near = (t > 0.3) & (t < 0.7); r = np.median(np.linalg.norm(rad[near], axis=1)) if near.sum() > 3 else 0.007
    hw = 0.66 * r; e = (np.abs((t - 0.68) / 0.44)) ** 3 + (np.abs(s / hw)) ** 3
    dm = np.clip((dor / r - 0.1) * 3, 0, 1)
    inside = 1 / (1 + np.exp(-(1 - e) / 0.06))
    edge = np.exp(-((e - 1.0) / 0.14) ** 2) * (t < 0.95)
    H[idx] += dm * (0.00045 * inside - 0.0006 * edge)
    F.M[idx] += 0  # nothing
    np.save if False else None
# ---- geometric sharpening on the head (ears cartilage, eyelids, lips, nostrils) ----
head = np.clip((Vh[:, 2] - 0.73) / 0.03, 0, 1)
ear = np.zeros(nv)
for sx in (1, -1):
    hv = np.where((Vh[:, 2] > 0.8) & (Vh[:, 2] < 0.9) & (Vh[:, 0] * sx > 0))[0]
    top = hv[np.argsort(-Vh[hv, 0] * sx)[:200]]; ec = Vh[top].mean(0)
    ear += np.clip(1 - np.linalg.norm(Vh - ec, axis=1) / 0.045, 0, 1)
lap = Vh - smooth(Vh.copy(), 12)
cav = (lap * Nh).sum(1)
H += (0.9 * head + 2.2 * ear) * cav
# hands/feet cavity sharpening (tendons, knuckles)
H += 0.4 * cav * (np.abs(Vh[:, 0]) > 0.45)
np.save('out/hi_H.npy', H)
Vd = Vh + Nh * H[:, None]
np.save('out/hi_V.npy', Vd.astype(np.float32)); np.save('out/hi_F.npy', Fh); np.save('out/hi_UV.npy', UV)
print('H range', H.min(), H.max())

if len(sys.argv) > 1:
    pre = sys.argv[1]; views = sys.argv[2].split(',') if len(sys.argv) > 2 else ['torso', 'back', 'arm', 'hand', 'face', 'leg']
    rend.reset(); sc = rend.setup_scene((700, 900), 20)
    zmin = Vd[:, 2].min(); Vs = Vd - [0, 0, zmin]
    ob = rend.mesh_from_np('hi', Vs, Fh)
    ob.data.materials.append(rend.simple_mat('clay', (0.55, 0.45, 0.4), 0.55))
    rend.studio((0, 0, 1.0))
    for l in bpy.data.lights: l.energy *= 0.35
    shots = {'full': ((0, 0, 0.95), 4.6, 0, 5, 50), 'torso': ((0, 0, 0.45 - zmin), 1.5, 15, 5, 50),
             'back': ((0, 0, 0.5 - zmin), 1.5, 180, 8, 50), 'arm': ((0.42, -0.1, 0.42 - zmin), 0.9, 60, 5, 50),
             'hand': ((0.55, -0.3, 0.22 - zmin), 0.45, 40, 20, 50), 'face': ((0, -0.08, 0.84 - zmin), 0.6, 25, 3, 60),
             'leg': ((0.15, 0, -0.45 - zmin), 1.6, 20, 0, 50), 'foot': ((0.2, -0.15, -0.79 - zmin), 0.5, 30, 30, 50),
             'ear': ((0.07, -0.02, 0.84 - zmin), 0.3, 80, 3, 60)}
    for v in views:
        rend.orbit_cam(*shots[v]); rend.render(f'{pre}_{v}.png')
    rend.contact_sheet([f'{pre}_{v}.png' for v in views], pre + '_sheet.png', cols=3, w=420)
