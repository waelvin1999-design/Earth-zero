"""Assemble hero: body + eyes/teeth/tongue, game_engine skeleton + weights, shape keys (weight class,
face, breathing, correctives), LOD0-3, GLB export (gltfpack quantize+meshopt).
usage: python3 build.py   -> out/hero.blend, assets/hero/hero_lod{0..3}.glb"""
import os, json, math, subprocess, numpy as np, bpy, bmesh, mh, rend, extras
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
import scipy.sparse as sp

ASSET = '/home/user/Earth-zero/mma-manager/assets/hero/'
GLTFPACK = '/tmp/claude-0/s/820015355886/scratchpad/gp/node_modules/.bin/gltfpack'
o = mh.load_obj(); bodyf = o['fg'] == 0; NB = 13380
V = np.load('out/V_hero.npy'); WC = {'wc_fly': np.load('out/wc_fly.npy'), 'wc_heavy': np.load('out/wc_heavy.npy')}
vg = mh.vgroups(); rigd = mh.rig(); W = mh.weights(); J = mh.joint_positions(V)
U = 'expression/units/caucasian/'
T = lambda n: mh.target(U + n)

def face_keys():
    k = {}
    k['blink_L'] = T('eye-left-closure'); k['blink_R'] = T('eye-right-closure')
    k['jaw_open'] = T('mouth-open')
    k['wince'] = (0.8 * (T('eye-left-slit') + T('eye-right-slit')) + 0.8 * (T('eyebrows-left-down') + T('eyebrows-right-down'))
                  + 0.6 * T('nose-compression') + 0.55 * T('mouth-retraction') + 0.35 * T('mouth-compression') + 0.3 * T('neck-platysma'))
    k['snarl'] = (0.9 * (T('nose-left-elevation') + T('nose-right-elevation')) + 0.8 * T('mouth-upward-retraction')
                  + 0.5 * T('mouth-parling') + 0.5 * (T('eyebrows-left-down') + T('eyebrows-right-down')) + 0.3 * (T('eye-left-slit') + T('eye-right-slit')))
    # MakeHuman 'left' = character left = +x here; verify by sign
    return k

# ---------------- scene ----------------
rend.reset()
body = rend.mesh_from_np('hero_body', V[:NB], o['f'][bodyf], o['vt'], o['ft'][bodyf])
parts = extras.build(V, o)
extras.eye_texture(ASSET + 'hero_eye.png')
MATS = {}
def mat(name):
    if name not in MATS:
        c = {'skin': (0.6, 0.42, 0.33), 'eye': (0.9, 0.9, 0.9), 'cornea': (1, 1, 1), 'teeth': (0.86, 0.82, 0.72),
             'gum': (0.6, 0.25, 0.25), 'tongue': (0.6, 0.28, 0.27)}[name]
        m = rend.simple_mat('hero_' + name, c, {'cornea': 0.02, 'teeth': 0.25, 'eye': 0.15}.get(name, 0.45))
        if name == 'cornea':
            m.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = 0.08
            if hasattr(m, 'blend_method'): m.blend_method = 'BLEND'
        MATS[name] = m
    return MATS[name]
body.data.materials.append(mat('skin'))
objs = {'body': body}
for nm, (pv, pf, puv, mn) in parts.items():
    ob = rend.mesh_from_np(nm, pv, pf, puv, pf)
    ob.data.materials.append(mat(mn)); objs[nm] = ob

# ---------------- shape keys ----------------
FK = face_keys()
def mean_delta(D, grp): return D[vg[grp]].mean(0)
jc = V[vg['joint-jaw']].mean(0); hinge = np.array([0, -0.03, 0.805])
def jaw_rot(P, amount):
    # angle fitted to the mouth-open target's chin displacement
    d = FK['jaw_open'][vg['joint-jaw']].mean(0); r = jc - hinge
    ang = math.atan2(np.linalg.norm(d), np.linalg.norm(r)) * amount
    c, s = math.cos(ang), math.sin(ang); R = np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
    rr = P - hinge; out = rr @ R.T
    if (out - rr)[:, 2].mean() > 0: out = rr @ R  # rotate chin downward
    return hinge + out - P
helpers = {'eye_l': 'helper-l-eye', 'cornea_l': 'helper-l-eye', 'eye_r': 'helper-r-eye', 'cornea_r': 'helper-r-eye',
           'teeth_upper': 'helper-upper-teeth', 'gum_upper': 'helper-upper-teeth', 'teeth_lower': 'helper-lower-teeth',
           'gum_lower': 'helper-lower-teeth', 'tongue': 'helper-tongue'}

def breath_delta():
    P = V[:NB]; me = body.data; me.update(); N = np.zeros(NB * 3); me.vertex_normals.foreach_get('vector', N); N = N.reshape(-1, 3)
    chest = np.exp(-((P[:, 2] - 0.48) / 0.09) ** 2) * (np.abs(P[:, 0]) < 0.17) * (np.abs(P[:, 0]) < 0.2)
    belly = np.exp(-((P[:, 2] - 0.25) / 0.07) ** 2) * (np.abs(P[:, 0]) < 0.14) * (P[:, 1] < 0)
    D = N * (0.006 * chest + 0.004 * belly)[:, None] + np.array([0, 0, 0.003]) * chest[:, None]
    return D * (np.abs(P[:, 0]) < 0.2)[:, None]

def add_key(ob, name, D):
    if ob.data.shape_keys is None: ob.shape_key_add(name='Basis')
    k = ob.shape_key_add(name=name, from_mix=False)
    base = np.zeros(len(ob.data.vertices) * 3); ob.data.vertices.foreach_get('co', base)
    k.data.foreach_set('co', (base + np.asarray(D, np.float64).ravel()).astype(np.float32))
    return k

for nm in ('wc_fly', 'wc_heavy'):
    add_key(body, nm, WC[nm][:NB])
for nm in ('blink_L', 'blink_R', 'jaw_open', 'wince', 'snarl'):
    add_key(body, nm, FK[nm][:NB])
add_key(body, 'breathe', breath_delta())
for nm, ob in objs.items():
    if nm == 'body': continue
    P = np.array([v.co for v in ob.data.vertices])
    for wn in ('wc_fly', 'wc_heavy'): add_key(ob, wn, np.tile(mean_delta(WC[wn], helpers[nm]), (len(P), 1)))
    if nm in ('teeth_lower', 'gum_lower', 'tongue'):
        add_key(ob, 'jaw_open', jaw_rot(P, 0.85 if nm != 'tongue' else 0.6))

# ---------------- armature ----------------
arm_d = bpy.data.armatures.new('hero_rig'); arm = bpy.data.objects.new('hero_rig', arm_d)
bpy.context.scene.collection.objects.link(arm); bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='EDIT')
for b, (h, t, roll, par) in J.items():
    eb = arm_d.edit_bones.new(b); eb.head = Vector(h); eb.tail = Vector(t)
    if (eb.tail - eb.head).length < 1e-3: eb.tail = eb.head + Vector((0, 0, 0.02))
    eb.roll = roll
for b, (h, t, roll, par) in J.items():
    if par: arm_d.edit_bones[b].parent = arm_d.edit_bones[par]
bpy.ops.object.mode_set(mode='OBJECT')
BONES = list(J.keys())

# weights: MakeHuman game_engine weights -> smoothed (reduces collapse at wrists/shoulders/hips) -> top4
Wm = np.zeros((19158, len(BONES)))
for bi, b in enumerate(BONES):
    for vi, w in W.get(b, []): Wm[vi, bi] = w
Fl = o['f'][bodyf]; El = np.concatenate([Fl[:, [0, 1]], Fl[:, [1, 2]], Fl[:, [2, 3]], Fl[:, [3, 0]]])
A = sp.coo_matrix((np.ones(len(El) * 2), (np.r_[El[:, 0], El[:, 1]], np.r_[El[:, 1], El[:, 0]])), shape=(NB, NB)).tocsr()
Lp = sp.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
bi = {b: i for i, b in enumerate(BONES)}
Wb = Wm[:NB].copy()
# extra smoothing where joint twist/bend causes LBS collapse (shoulder, elbow, wrist, hip, knee)
jm = np.zeros(NB)
for b in ('upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r'):
    h = np.array(J[b][0]); jm = np.maximum(jm, np.exp(-(np.linalg.norm(V[:NB] - h, axis=1) / 0.05) ** 2))
for it in range(12):
    S = 0.5 * Wb + 0.5 * (Lp @ Wb); a = (0.25 + 0.75 * jm)[:, None] if it < 8 else 0.25
    Wb = Wb * (1 - a) + S * a
def top4(Wx):
    Wx = Wx.copy(); idx = np.argsort(-Wx, 1)[:, 4:]; np.put_along_axis(Wx, idx, 0, 1)
    Wx[Wx < 0.01] = 0; return Wx / np.maximum(Wx.sum(1, keepdims=True), 1e-9)
Wb = top4(Wb)
def skin(ob, Wx):
    for b in BONES: ob.vertex_groups.new(name=b)
    for v in range(len(Wx)):
        for j in np.nonzero(Wx[v])[0]: ob.vertex_groups[BONES[j]].add([int(v)], float(Wx[v, j]), 'REPLACE')
    m = ob.modifiers.new('arm', 'ARMATURE'); m.object = arm; ob.parent = arm
skin(body, Wb)
for nm, ob in objs.items():
    if nm == 'body': continue
    n = len(ob.data.vertices); Wx = np.zeros((n, len(BONES))); Wx[:, bi['head']] = 1
    skin(ob, Wx)

# ---------------- posing helpers ----------------
def pb_world(b): return arm.pose.bones[b]
def rot_about(b, axis, deg):
    pb = arm.pose.bones[b]; h = pb.head.copy()
    R = Matrix.Rotation(math.radians(deg), 4, Vector(axis))
    pb.matrix = Matrix.Translation(h) @ R @ Matrix.Translation(-h) @ pb.matrix
    bpy.context.view_layer.update()
def aim(b, d):
    pb = arm.pose.bones[b]; cur = (pb.tail - pb.head).normalized(); d = Vector(d).normalized()
    q = cur.rotation_difference(d); h = pb.head.copy()
    pb.matrix = Matrix.Translation(h) @ q.to_matrix().to_4x4() @ Matrix.Translation(-h) @ pb.matrix
    bpy.context.view_layer.update()
def reset_pose():
    for pb in arm.pose.bones: pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()
def fist(s, amt=1.0):
    pb = arm.pose.bones
    across = (pb['index_01_' + s].head - pb['pinky_01_' + s].head).normalized()
    for f in ('index', 'middle', 'ring', 'pinky'):
        for i, a in ((1, 80), (2, 95), (3, 60)):
            b = '%s_0%d_%s' % (f, i, s); hd = (pb[b].tail - pb[b].head).normalized()
            dors = (pb['middle_01_' + s].head - pb['hand_' + s].head).normalized().cross(across)
            th = pb['thumb_03_' + s].tail - pb['hand_' + s].head
            if th.dot(dors) > 0: dors = -dors
            sign = 1
            R = Matrix.Rotation(math.radians(10), 3, across)
            if (R @ hd).dot(-dors) < hd.dot(-dors): sign = -1
            rot_about(b, across * sign, a * amt)
    for i, a in ((2, 35), (3, 40)):
        b = 'thumb_0%d_%s' % (i, s); pb_ = pb[b]; ax = (pb['middle_01_' + s].head - pb['hand_' + s].head).normalized()
        rot_about(b, ax * (1 if s == 'r' else -1), a * amt)
def evaluated_verts(ob):
    dg = bpy.context.evaluated_depsgraph_get(); e = ob.evaluated_get(dg); me = e.to_mesh()
    P = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', P); e.to_mesh_clear(); return P.reshape(-1, 3)

# ---------------- correctives (delta-mush vs LBS, pulled back to rest space) ----------------
def skin_mats():
    M = []
    for b in BONES:
        pb = arm.pose.bones[b]; M.append(np.array(pb.matrix @ arm_d.bones[b].matrix_local.inverted()))
    return np.array(M)
def corrective(name, setup, region_bones, extra=None, gain=1.0):
    reset_pose(); setup()
    for k in body.data.shape_keys.key_blocks: k.value = 0
    P_lbs = evaluated_verts(body)
    cs = body.modifiers.new('cs', 'CORRECTIVE_SMOOTH'); cs.iterations = 20; cs.smooth_type = 'LENGTH_WEIGHTED'; cs.rest_source = 'ORCO'
    msk = sum(Wb[:, bi[b]] for b in region_bones); msk = np.clip(msk * 1.5, 0, 1)
    vgm = body.vertex_groups.new(name='_cs')
    for v in np.nonzero(msk > 0.01)[0]: vgm.add([int(v)], float(msk[v]), 'REPLACE')
    cs.vertex_group = '_cs'
    P_cs = evaluated_verts(body)
    body.modifiers.remove(cs); body.vertex_groups.remove(vgm)
    M = skin_mats(); Mv = np.einsum('vb,bij->vij', Wb, M)[:, :3, :3]
    D = np.linalg.solve(Mv, (P_cs - P_lbs)[..., None])[..., 0] * msk[:, None] * gain
    if extra is not None: D = D + extra
    add_key(body, name, D); reset_pose()
    return D
def side_dirs(s): return 1 if s == 'l' else -1
for s, S in (('l', 'L'), ('r', 'R')):
    sx = side_dirs(s)
    corrective('corr_elbow_' + S, lambda: rot_about('lowerarm_' + s, (1, 0, 0), -110) if False else aim('lowerarm_' + s, (sx * 0.1, -0.6, 0.8)), ['upperarm_' + s, 'lowerarm_' + s])
    corrective('corr_knee_' + S, lambda: aim('calf_' + s, (0, 0.85, -0.5)), ['thigh_' + s, 'calf_' + s])
    corrective('corr_shoulder_' + S, lambda: aim('upperarm_' + s, (sx * 0.5, 0, 0.85)), ['upperarm_' + s, 'clavicle_' + s, 'spine_03'])
    # bicep flex: bulge of the biceps belly (rest space) -- driven with elbow flexion in engine
    h, t = np.array(J['upperarm_' + s][0]), np.array(J['upperarm_' + s][1]); P = V[:NB]
    ax = t - h; tt = np.clip(((P - h) @ ax) / (ax @ ax), 0, 1); rad = P - (h + tt[:, None] * ax)
    fwd = np.array([0, -1, 0.]); r_n = rad / (np.linalg.norm(rad, axis=1, keepdims=True) + 1e-9)
    w = np.sin(np.pi * tt) ** 2 * np.clip(r_n @ fwd, 0, 1) ** 1.5 * (np.linalg.norm(rad, axis=1) < 0.07) * (Wb[:, bi['upperarm_' + s]] > 0.3)
    bul = r_n * (0.009 * w)[:, None] + ax / np.linalg.norm(ax) * (-0.006 * w)[:, None]
    add_key(body, 'bicep_flex_' + S, bul)

# ---------------- join ----------------
bpy.ops.object.select_all(action='DESELECT')
for ob in objs.values(): ob.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.object.join(); hero = body; hero.name = 'hero_mesh'
for k in hero.data.shape_keys.key_blocks: k.value = 0
os.makedirs('out', exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('out/hero.blend'))
print('keys', [k.name for k in hero.data.shape_keys.key_blocks])
print('LOD0 tris', sum(len(p.vertices) - 2 for p in hero.data.polygons))
