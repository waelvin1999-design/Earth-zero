# Hero fight gear: 4oz open-finger MMA gloves, hand wraps, fight shorts (+drawcord), mouthguard.
# Shells are derived from the CC0 base body surface (so they fit and inherit the body's skin weights 1:1),
# shaped by per-vertex offset fields, solidified, subdivided, UV-unwrapped, textured procedurally (gear_tex.py),
# and exported as skinned GLBs bound to the game_engine skeleton: gear_lod0/1/2.glb (no embedded images).
# run: python3 gear_build.py
import sys, os, math, json
import numpy as np
import bpy, bmesh
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import lib_body as LB
OUT = HERE + '/out'; os.makedirs(OUT, exist_ok=True)
ASSET = '/home/user/Earth-zero/mma-manager/assets/hero'


def sm(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)


LB.reset()
body, arm, helpers = LB.build_base()
me = body.data
CO = np.array([v.co for v in me.vertices], np.float64)
NO = np.array([v.normal for v in me.vertices], np.float64)
NV = len(CO)
VG = {g.index: g.name for g in body.vertex_groups}
WT = [[(VG[e.group], e.weight) for e in v.groups] for v in me.vertices]
FACES = [list(p.vertices) for p in me.polygons]
B = {b.name: (np.array(b.head_local), np.array(b.tail_local)) for b in arm.data.bones}


def seg(p, a, b):
    ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(p - (a + t[:, None] * ab), axis=1), t


def proj(p, a, b):  # unclamped param along a->b
    ab = b - a; return ((p - a) @ ab) / (ab @ ab)


def laplace(V, F, mask, it=6, lam=0.5):
    nb = [set() for _ in range(len(V))]
    for f in F:
        for i in range(len(f)):
            nb[f[i]].add(f[i - 1]); nb[f[i]].add(f[(i + 1) % len(f)])
    idx = [np.array(sorted(s)) for s in nb]
    V = V.copy()
    for _ in range(it):
        avg = np.array([V[i].mean(0) if len(i) else V[k] for k, i in enumerate(idx)])
        V = V + lam * mask[:, None] * (avg - V)
    return V


def shell(name, inc, off, attrs, solid=0.002, subsurf=1, smooth_it=6, solid_vg=None, keep=False):
    """inc: bool per body vert; off: per-vert offset (m); attrs: dict name->per-vert float (stored as vertex groups 'a_*')."""
    fl = [f for f in FACES if all(inc[i] for i in f)]
    vids = sorted({i for f in fl for i in f}); rm = {v: k for k, v in enumerate(vids)}
    F = [[rm[i] for i in f] for f in fl]
    V = CO[vids] + NO[vids] * off[vids][:, None]
    # boundary verts keep position (avoid shrink), interior smoothed
    edges = {}
    for f in F:
        for i in range(len(f)):
            e = tuple(sorted((f[i], f[(i + 1) % len(f)]))); edges[e] = edges.get(e, 0) + 1
    bnd = np.zeros(len(V), bool)
    for (a, b), c in edges.items():
        if c == 1: bnd[a] = bnd[b] = True
    V = laplace(V, F, (~bnd).astype(float) * 1.0, smooth_it)
    # anti-shrink: keep at least 85% of the requested clearance above the skin (no body poke-through)
    for _ in range(3 if keep else 0):
        dd = ((V - CO[vids]) * NO[vids]).sum(1)
        V = V + NO[vids] * np.maximum(0, off[vids] * 0.85 - dd)[:, None]
        V = laplace(V, F, (~bnd).astype(float) * 0.5, 1)
    if keep:
        dd = ((V - CO[vids]) * NO[vids]).sum(1)
        V = V + NO[vids] * np.maximum(0, off[vids] * 0.85 - dd)[:, None]
    m = bpy.data.meshes.new(name); m.from_pydata(V.tolist(), [], F); m.update()
    o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o)
    for p in m.polygons: p.use_smooth = True
    groups = {}
    for k, vi in enumerate(vids):
        for g, w in WT[vi]:
            if g not in groups: groups[g] = o.vertex_groups.new(name=g)
            groups[g].add([k], w, 'REPLACE')
    for an, av in attrs.items():
        vg = o.vertex_groups.new(name='a_' + an)
        for k, vi in enumerate(vids): vg.add([k], float(np.clip(av[vi], 0, 1)), 'REPLACE')
    bpy.context.view_layer.objects.active = o
    if solid:
        s = o.modifiers.new('solid', 'SOLIDIFY'); s.thickness = solid; s.offset = -1.0; s.use_even_offset = True
        s.use_rim = True; s.use_quality_normals = True
        if solid_vg:
            s.vertex_group = 'a_' + solid_vg; s.thickness_vertex_group = 0.25
        bpy.ops.object.modifier_apply(modifier='solid')
    if subsurf:
        s = o.modifiers.new('sub', 'SUBSURF'); s.levels = subsurf; s.render_levels = subsurf
        bpy.ops.object.modifier_apply(modifier='sub')
    return o


# ---------------------------------------------------------------- gloves + wraps
def hand_fields(s):
    h0, h1 = B['hand_' + s]; w = h0
    i1 = B['index_01_' + s][0]; p1 = B['pinky_01_' + s][0]
    fdir = (i1 + p1) / 2 - w; L = np.linalg.norm(fdir); fdir /= L
    across = p1 - i1
    n = np.cross(across, fdir); n /= np.linalg.norm(n)
    if np.dot(B['thumb_03_' + s][1] - w, n) > 0: n = -n
    dors = NO @ n
    t_hand = ((CO - w) @ fdir) / L            # 0 wrist .. 1 knuckles
    lat = (CO - w) - np.outer((CO - w) @ fdir, fdir)
    near = np.linalg.norm(CO - (w + fdir * L * 0.5), axis=1) < 0.13
    # fingers 2-5 proximal segment params
    fin_t = np.full(NV, -1.0); fin_d = np.full(NV, 9.0)
    for f in ('index', 'middle', 'ring', 'pinky'):
        a = B[f'{f}_01_{s}'][0]; b = B[f'{f}_02_{s}'][0]
        d, t = seg(CO, a, b); tt = proj(CO, a, b)
        better = d < fin_d
        fin_d = np.where(better, d, fin_d); fin_t = np.where(better, tt, fin_t)
    th_d, th_t = seg(CO, B['thumb_01_' + s][0], B['thumb_03_' + s][1])
    fore = proj(CO, B['lowerarm_' + s][0], w)  # 1 at wrist
    fore_d, _ = seg(CO, B['lowerarm_' + s][0], w)
    return dict(dors=dors, t=t_hand, near=near, fin_t=fin_t, fin_d=fin_d, th_d=th_d, th_t=th_t, fore=fore, fore_d=fore_d,
                larm=np.linalg.norm(w - B['lowerarm_' + s][0]))


def glove(s):
    H = hand_fields(s)
    side = np.sign(CO[:, 0]) == (1 if s == 'l' else -1)
    larm = H['larm']
    cuff_t = (1 - H['fore']) * larm    # metres up the forearm from wrist
    cuff = side & (H['fore_d'] < 0.06) & (cuff_t > -0.01) & (cuff_t < 0.085)
    handr = side & H['near'] & (H['t'] > -0.05) & (H['t'] < 1.08) & (H['fin_d'] > 0.0)
    palm = H['dors'] < -0.15
    palm_band = palm & (H['t'] < 0.32)                        # palm cover near wrist (open palm above)
    dorsal_hand = handr & (H['dors'] > -0.35)
    fing = side & (H['fin_d'] < 0.016) & (H['fin_t'] > -0.05) & (H['fin_t'] < 0.8)
    loop = fing & (H['fin_t'] > 0.25) & (H['fin_t'] < 0.72)
    fing_dors = fing & (H['dors'] > -0.25)
    thumb = side & (H['th_d'] < 0.02) & (H['th_t'] < 0.45) & (H['dors'] > -0.6)
    inc = cuff | (handr & (dorsal_hand | palm_band)) | fing_dors | loop | thumb
    # padding field: knuckles thickest
    kn = sm(0.55, 0.95, H['t']) * (1 - sm(1.0, 1.3, H['t'])) + sm(-0.05, 0.1, H['fin_t']) * (1 - sm(0.2, 0.75, H['fin_t'])) * fing
    pad = np.clip(np.maximum(kn, 0), 0, 1) * sm(-0.1, 0.4, H['dors'])
    off = 0.003 + 0.0035 * dorsal_hand + 0.011 * pad + 0.004 * cuff
    off = np.where(loop & (H['dors'] < -0.1), 0.0025, off)
    strap = cuff & (cuff_t > 0.012) & (cuff_t < 0.07)
    off = off + 0.003 * strap
    attrs = dict(pad=pad, cuff=cuff.astype(float), strap=strap.astype(float), loop=(loop & ~fing_dors | (loop & (H['dors'] < 0))).astype(float),
                 palm=(palm_band & ~cuff).astype(float), thumb=thumb.astype(float), thick=np.clip(off / 0.02, 0, 1))
    o = shell('gloves_' + s, inc, off, attrs, solid=0.02, subsurf=1, smooth_it=8, solid_vg='thick')
    return o


def wraps(s):
    H = hand_fields(s)
    side = np.sign(CO[:, 0]) == (1 if s == 'l' else -1)
    cuff_t = (1 - H['fore']) * H['larm']
    wrist = side & (H['fore_d'] < 0.06) & (cuff_t > -0.01) & (cuff_t < 0.1)
    handr = side & H['near'] & (H['t'] > -0.05) & (H['t'] < 1.02) & (H['fin_d'] > 0.004)
    thumb = side & (H['th_d'] < 0.02) & (H['th_t'] < 0.3)
    inc = wrist | handr | thumb
    off = np.full(NV, 0.0018)
    return shell('wraps_' + s, inc, off, dict(t=np.clip(H['t'], 0, 1)), solid=0.0012, subsurf=0, smooth_it=3)


# ---------------------------------------------------------------- shorts
def shorts():
    pel = B['pelvis'][0]
    z = CO[:, 2]
    waist_z = B['spine_01'][0][2] + 0.035
    inc = np.zeros(NV, bool); off = np.zeros(NV); hem = np.zeros(NV); vent = np.zeros(NV); panel = np.zeros(NV); wb = np.zeros(NV)
    torso = (z < waist_z) & (np.abs(CO[:, 0]) < 0.3)
    for s, sg in (('l', 1), ('r', -1)):
        a, b = B['thigh_' + s]
        t = proj(CO, a, b); d, _ = seg(CO, a, b)
        leg = (np.sign(CO[:, 0]) == sg) | (np.abs(CO[:, 0]) < 0.02)
        hem_t = 0.6 - 0.05 * ((CO[:, 0] - a[0]) * sg / 0.08)       # hem slightly higher on outside
        legm = leg & (d < 0.16) & (t < hem_t) & (t > -0.3)
        inc |= legm
        hem = np.where(legm, np.maximum(hem, sm(hem_t - 0.12, hem_t, t)), hem)
        outer = (CO[:, 0] - a[0]) * sg / 0.09
        # side vent: notch on outer seam in the last 7cm
        lat = np.abs(CO[:, 1] - a[1] + 0.005)
        notch = legm & (outer > 0.35) & (lat < 0.012 * sm(hem_t - 0.18, hem_t, t) * 1.0 + 0.001) & (t > hem_t - 0.17)
        vlim = 0.004 + 0.03 * sm(hem_t - 0.16, hem_t, t)
        vent = np.maximum(vent, legm * sm(0.2, 0.5, outer) * (1 - sm(vlim * 0.6, vlim, lat)) * sm(hem_t - 0.17, hem_t - 0.12, t))
        panel = np.maximum(panel, legm * (1 - sm(0.035, 0.05, lat)) * sm(0.0, 0.3, outer))  # outer side panel
        # looseness grows towards hem
        off = np.where(legm, np.maximum(off, 0.006 + 0.02 * sm(0.0, hem_t, t) ** 1.5), off)
    inc |= torso & (z > pel[2] - 0.12)
    off = np.where(torso & ~(off > 0), 0.006, off)
    wb = sm(waist_z - 0.055, waist_z - 0.045, z)
    off = off + 0.004 * wb
    # baked folds: crotch radiating + leg drape, small geometric amplitude
    fold = np.sin(CO[:, 0] * 90 + np.sin(CO[:, 2] * 40) * 2.0) * (1 - wb) * 0.0025 * sm(0.0, 0.2, hem)
    gather = np.sin(np.arctan2(CO[:, 0], CO[:, 1] - 0.01) * 26) * wb * 0.0012
    off = off + fold + gather
    o = shell('shorts', inc, off, dict(hem=hem, vent=vent, panel=panel, wb=wb), solid=0.0025, subsurf=1, smooth_it=5, keep=True)
    return o, waist_z


def drawcord(waist_z):
    y0 = -0.13  # front of waist: find body front at waist height
    sel = (np.abs(CO[:, 2] - (waist_z - 0.03)) < 0.01) & (np.abs(CO[:, 0]) < 0.02)
    if sel.any(): y0 = CO[sel, 1].min() - 0.013
    pts_l = [(0.012, y0, waist_z - 0.03), (0.02, y0 - 0.004, waist_z - 0.06), (0.024, y0 - 0.006, waist_z - 0.1), (0.03, y0 - 0.006, waist_z - 0.135)]
    objs = []
    for sg in (1, -1):
        cd = bpy.data.curves.new('cord', 'CURVE'); cd.dimensions = '3D'; cd.bevel_depth = 0.0022; cd.bevel_resolution = 2
        sp = cd.splines.new('NURBS'); sp.points.add(len(pts_l) - 1)
        for p, q in zip(sp.points, pts_l): p.co = (q[0] * sg, q[1], q[2], 1)
        sp.use_endpoint_u = True; sp.order_u = 3; sp.resolution_u = 6
        co = bpy.data.objects.new('cord', cd); bpy.context.scene.collection.objects.link(co)
        bpy.context.view_layer.objects.active = co
        for ob in bpy.context.selected_objects: ob.select_set(False)
        co.select_set(True); bpy.ops.object.convert(target='MESH')
        objs.append(bpy.context.active_object)
    # aglet ends / knot: small spheres
    for ob in objs[1:]:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; objs[0].select_set(True)
    bpy.ops.object.join(); c = bpy.context.active_object; c.name = 'shorts_cord'
    vg = c.vertex_groups.new(name='pelvis'); vg.add(list(range(len(c.data.vertices))), 1.0, 'REPLACE')
    return c


def mouthguard():
    T = helpers['helper-upper-teeth']
    c = T.mean(0)
    bm = bmesh.new()
    for p in T:
        q = c + (p - c) * 1.12 + np.array([0, -0.0015, -0.001])
        bm.verts.new(q)
    bmesh.ops.convex_hull(bm, input=bm.verts)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0008)
    m = bpy.data.meshes.new('mouthguard'); bm.to_mesh(m); bm.free()
    o = bpy.data.objects.new('mouthguard', m); bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    s = o.modifiers.new('rm', 'REMESH'); s.mode = 'SMOOTH'; s.octree_depth = 5; s.use_smooth_shade = True
    bpy.ops.object.modifier_apply(modifier='rm')
    s = o.modifiers.new('sm', 'SMOOTH'); s.iterations = 6; bpy.ops.object.modifier_apply(modifier='sm')
    vg = o.vertex_groups.new(name='head'); vg.add(list(range(len(m.vertices))), 1.0, 'REPLACE')
    for p in m.polygons: p.use_smooth = True
    return o


def unwrap(o, margin=0.01):
    for ob in bpy.context.selected_objects: ob.select_set(False)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=margin, area_weight=0.0, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')


if __name__ == '__main__':
    objs = {}
    for s in ('l', 'r'):
        objs['gloves_' + s] = glove(s)
        objs['wraps_' + s] = wraps(s)
    objs['shorts'], wz = shorts()
    objs['shorts_cord'] = drawcord(wz)
    objs['mouthguard'] = mouthguard()
    # join L/R gloves & wraps into single objects (one material each)
    for base in ('gloves', 'wraps'):
        for ob in bpy.context.selected_objects: ob.select_set(False)
        objs[base + '_l'].select_set(True); objs[base + '_r'].select_set(True)
        bpy.context.view_layer.objects.active = objs[base + '_l']; bpy.ops.object.join()
        o = bpy.context.active_object; o.name = 'gear_' + base; objs[base] = o
        del objs[base + '_l'], objs[base + '_r']
    for ob in bpy.context.selected_objects: ob.select_set(False)
    objs['shorts'].select_set(True); objs['shorts_cord'].select_set(True); bpy.context.view_layer.objects.active = objs['shorts']
    bpy.ops.object.join(); objs['shorts'] = bpy.context.active_object; objs['shorts'].name = 'gear_shorts'; del objs['shorts_cord']
    objs['mouthguard'].name = 'gear_mouthguard'
    for k, o in objs.items():
        unwrap(o, 0.012 if k != 'mouthguard' else 0.02)
        o.parent = arm
        md = o.modifiers.new('Armature', 'ARMATURE'); md.object = arm
        mat = bpy.data.materials.new('gear_' + k.replace('gear_', '')); o.data.materials.clear(); o.data.materials.append(mat)
    bpy.data.objects.remove(body)
    bpy.ops.wm.save_as_mainfile(filepath=OUT + '/gear_src.blend')
    stats = {k: len(o.data.polygons) for k, o in objs.items()}
    print('STATS', json.dumps(stats))
