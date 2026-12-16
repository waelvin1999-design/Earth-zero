"""Minimal reader for CC0 MakeHuman/MPFB data files (obj, targets, rig json).
Own code: reads data files only; never imports MPFB python."""
import gzip, json, os, numpy as np
DATA = os.environ.get('MPFB_DATA', '/tmp/claude-0/s/820015355886/scratchpad/mpfb2/src/mpfb/data')
T = DATA + '/targets'
CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cache'); os.makedirs(CACHE, exist_ok=True)

def to_blender(a):
    a = np.asarray(a, dtype=np.float64)
    return np.stack([a[..., 0], -a[..., 2], a[..., 1]], -1) * 0.1

def load_obj():
    cp = os.path.join(CACHE, 'base_obj.npz')
    if os.path.exists(cp):
        z = np.load(cp, allow_pickle=True)
        return {k: z[k] for k in z.files}
    V, VT, F, FT, G = [], [], [], [], []
    g = 'body'; gid = {}
    for line in open(DATA + '/3dobjs/base.obj'):
        if line.startswith('v '):
            V.append([float(x) for x in line.split()[1:4]])
        elif line.startswith('vt '):
            VT.append([float(x) for x in line.split()[1:3]])
        elif line.startswith('g '):
            g = line.split()[1]
        elif line.startswith('f '):
            p = [x.split('/') for x in line.split()[1:]]
            F.append([int(a[0]) - 1 for a in p]); FT.append([int(a[1]) - 1 for a in p])
            G.append(gid.setdefault(g, len(gid)))
    d = dict(v=to_blender(V), vt=np.array(VT), f=np.array(F, np.int32), ft=np.array(FT, np.int32),
             fg=np.array(G, np.int32), gnames=np.array(list(gid.keys())))
    np.savez(cp, **d)
    return d

def vgroups():
    g = json.load(open(DATA + '/mesh_metadata/basemesh_vertex_groups.json'))
    out = {}
    for k, rs in g.items():
        out[k] = np.concatenate([np.arange(a, b + 1) for a, b in rs]) if rs else np.zeros(0, int)
    return out

def mirror_table():
    m = np.zeros(19158, int); side = np.zeros(19158, '<U1')
    for line in open(DATA + '/mesh_metadata/hm08.mirror'):
        a, b, s = line.split(); m[int(a)] = int(b); side[int(a)] = s
    return m, side

_tc = {}
def target(rel):
    """rel e.g. 'nose/nose-hump-incr' -> dense (19158,3) delta in blender metres"""
    if rel in _tc: return _tc[rel]
    p = T + '/' + rel + ('' if rel.endswith('.gz') else '.target.gz')
    D = np.zeros((19158, 3))
    with gzip.open(p, 'rt') as fh:
        rows = [l.split() for l in fh if l.strip() and not l.startswith('#')]
    if rows:
        a = np.array(rows, dtype=np.float64)
        D[a[:, 0].astype(int)] = to_blender(a[:, 1:4])
    _tc[rel] = D
    return D

def _pair(x, lo, hi):
    # returns weights {lo:..., mid..., hi:...} MakeHuman style for value in [0,1]
    if x < 0.5: return {lo: (0.5 - x) * 2, 'mid': 1 - (0.5 - x) * 2}
    return {'mid': 1 - (x - 0.5) * 2, hi: (x - 0.5) * 2}

def macro_delta(gender=1.0, age=0.5, muscle=0.5, weight=0.5, height=0.5, proportions=0.5,
                race=(1/3, 1/3, 1/3), cup=0.5, firm=0.5):
    G = {'female': 1 - gender, 'male': gender}
    if age < 0.1875: A = {'baby': 1 - age / 0.1875, 'child': age / 0.1875}
    elif age < 0.5: A = {'child': 1 - (age - 0.1875) / (0.5 - 0.1875), 'young': (age - 0.1875) / (0.5 - 0.1875)}
    else: A = {'young': 1 - (age - 0.5) / 0.5, 'old': (age - 0.5) / 0.5}
    M = {('averagemuscle' if k == 'mid' else k): v for k, v in _pair(muscle, 'minmuscle', 'maxmuscle').items()}
    W = {('averageweight' if k == 'mid' else k): v for k, v in _pair(weight, 'minweight', 'maxweight').items()}
    R = dict(zip(['african', 'asian', 'caucasian'], race))
    D = np.zeros((19158, 3))
    for r, rw in R.items():
        for g, gw in G.items():
            for a, aw in A.items():
                w = rw * gw * aw
                if w > 1e-6: D += w * target(f'macrodetails/{r}-{g}-{a}')
    for g, gw in G.items():
        for a, aw in A.items():
            for m, mw in M.items():
                for wt, ww in W.items():
                    w0 = gw * aw * mw * ww
                    if w0 < 1e-6: continue
                    D += w0 * target(f'macrodetails/universal-{g}-{a}-{m}-{wt}')
                    if height < 0.5: D += w0 * (0.5 - height) * 2 * target(f'macrodetails/height/{g}-{a}-{m}-{wt}-minheight')
                    elif height > 0.5: D += w0 * (height - 0.5) * 2 * target(f'macrodetails/height/{g}-{a}-{m}-{wt}-maxheight')
                    if a != 'baby':
                        if proportions > 0.5: D += w0 * (proportions - 0.5) * 2 * target(f'macrodetails/proportions/{g}-{a}-{m}-{wt}-idealproportions')
                        elif proportions < 0.5: D += w0 * (0.5 - proportions) * 2 * target(f'macrodetails/proportions/{g}-{a}-{m}-{wt}-uncommonproportions')
                    # breast (cup/firmness) average for male
                    p = f'breast/{g}-{a}-{m}-{wt}-averagecup-averagefirmness'
                    if os.path.exists(T + '/' + p + '.target.gz'): D += w0 * target(p)
    return D

def rig():
    return json.load(open(DATA + '/rigs/standard/rig.game_engine.json'))

def weights():
    return json.load(open(DATA + '/rigs/standard/weights.game_engine.json'))['weights']

def joint_positions(V, rigd=None, vg=None):
    rigd = rigd or rig(); vg = vg or vgroups()
    def pos(spec):
        if spec['strategy'] == 'CUBE': return V[vg[spec['cube_name']]].mean(0)
        return V[spec['vertex_indices']].mean(0)
    return {b: (pos(d['head']), pos(d['tail']), d['roll'], d['parent']) for b, d in rigd.items()}
