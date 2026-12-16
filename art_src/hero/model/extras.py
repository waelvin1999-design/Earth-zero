"""Procedural eyes (sclera+iris / cornea), teeth, gums and tongue for the hero.
Placed from the MakeHuman helper volumes of the shaped body (helpers are NOT shipped)."""
import numpy as np, mh
from PIL import Image

def _sphere(nu, nv, cap=np.pi):
    """sphere around +fwd axis (local z = forward). returns verts (unit), faces(quads), theta"""
    th = np.linspace(0, cap, nv + 1); ph = np.linspace(0, 2 * np.pi, nu, endpoint=False)
    T, P = np.meshgrid(th, ph, indexing='ij')
    X = np.stack([np.sin(T) * np.cos(P), np.sin(T) * np.sin(P), np.cos(T)], -1).reshape(-1, 3)
    F = []
    for i in range(nv):
        for j in range(nu):
            a = i * nu + j; b = i * nu + (j + 1) % nu
            F.append([a, a + nu, b + nu, b])
    # collapse pole duplicates: keep as degenerate-free by welding first ring
    return X, np.array(F), T.ravel()

def weld(V, F, tol=1e-7):
    key = np.round(V / tol).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inv = inv.ravel(); Fn = inv[F]
    tris = []
    for f in Fn:
        u = [f[0]]
        for k in f[1:]:
            if k != u[-1] and k != u[0]: u.append(k)
        if len(u) == 3: tris.append(u + [u[2]])
        elif len(u) == 4: tris.append(u)
    keep = np.unique(np.array(tris).ravel())
    remap = -np.ones(len(first), int); remap[keep] = np.arange(len(keep))
    return V[first][keep], remap[np.array(tris)], first[keep]

def eye(c, r, side):
    """eyeball with recessed flat iris + separate cornea dome. local forward = -Y (blender)."""
    X, F, T = _sphere(28, 20)
    ti = np.arcsin(0.0058 / r)
    Xs = X.copy()
    inside = T < ti
    Xs[inside, 2] = np.cos(ti) - 0.0006 / r  # flat, slightly recessed iris plane
    # UV: front projection (iris centred at 0.5,0.5; iris radius = 0.25 uv)
    uv = 0.5 + Xs[:, :2] / (np.sin(ti)) * 0.25 * np.array([1, 1])
    back = X[:, 2] < 0
    uv[back] = 0.5 + X[back, :2] / np.maximum(np.linalg.norm(X[back, :2], axis=1, keepdims=True), 1e-6) * 0.49
    # cornea: front cap with bulge
    Xc, Fc, Tc = _sphere(28, 9, cap=np.radians(52))
    bulge = 1.0 + 0.085 * np.clip(np.cos(Tc / np.radians(52) * np.pi / 2), 0, 1) ** 2
    Xc = Xc * (1.012 * bulge)[:, None]
    def place(P):
        # local z -> -Y (forward), local x -> X, local y -> Z ; slight outward splay (3 deg)
        a = np.radians(3) * (1 if side == 'l' else -1)
        Q = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1)
        R = np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]])
        return c + (Q @ R.T) * r
    Ve, Fe, ke = weld(place(Xs), F); uve = uv[ke]
    Vc, Fcw, kc = weld(place(Xc), Fc); uvc = (0.5 + Xc[kc, :2] * 0.3)
    return (Ve, Fe, uve), (Vc, Fcw, uvc)

def superellipsoid(nu=8, nv=6):
    th = np.linspace(-np.pi / 2, np.pi / 2, nv + 1); ph = np.linspace(-np.pi, np.pi, nu, endpoint=False)
    T, P = np.meshgrid(th, ph, indexing='ij')
    e = 0.45
    f = lambda w, m: np.sign(np.sin(w) if m else np.cos(w)) * np.abs(np.sin(w) if m else np.cos(w)) ** e
    X = np.stack([f(T, 0) * f(P, 0), f(T, 0) * f(P, 1), f(T, 1)], -1).reshape(-1, 3)
    F = []
    for i in range(nv):
        for j in range(nu):
            a = i * nu + j; b = i * nu + (j + 1) % nu
            F.append([a, b, b + nu, a + nu])
    return X, np.array(F)

UPPER = [(8.6, 'i'), (6.6, 'i'), (7.6, 'c'), (7.0, 'p'), (6.6, 'p'), (10.2, 'm'), (9.0, 'm')]
LOWER = [(5.3, 'i'), (5.9, 'i'), (6.8, 'c'), (7.0, 'p'), (7.1, 'p'), (11.0, 'm'), (10.4, 'm')]

def dental_arch(P, upper):
    """teeth + gum along an arch fitted to helper teeth volume P"""
    c = P.mean(0); lo, hi = P.min(0), P.max(0)
    W = (hi[0] - lo[0]) / 2 * 0.86; yf = lo[1] + 0.002; yb = hi[1] - 0.004
    zc = (lo[2] + hi[2]) / 2
    # arch: y = yf + (yb-yf)*(x/W)^2 (parabola), param by arc length
    xs = np.linspace(0, W, 400); ys = yf + (yb - yf) * (xs / W) ** 1.8
    L = np.concatenate([[0], np.cumsum(np.hypot(np.diff(xs), np.diff(ys)))])
    teeth = UPPER if upper else LOWER
    tot = sum(t[0] for t in teeth) * 1e-3; scale = L[-1] / tot
    U, Fq = superellipsoid()
    Vs, Fs = [], []; n0 = 0
    for sx in (1, -1):
        s = 0.0
        for w, kind in teeth:
            w = w * 1e-3 * scale; sm = s + w / 2; s += w
            x = np.interp(sm, L, xs); y = np.interp(sm, L, ys)
            k = np.searchsorted(L, sm); tx, ty = xs[min(k + 1, 399)] - xs[max(k - 1, 0)], ys[min(k + 1, 399)] - ys[max(k - 1, 0)]
            tng = np.array([tx, ty]) / np.hypot(tx, ty)
            h = {'i': 0.0105, 'c': 0.0115, 'p': 0.0085, 'm': 0.0075}[kind] * (0.92 if not upper else 1)
            d = {'i': 0.0032, 'c': 0.0045, 'p': 0.0045, 'm': 0.0052}[kind]
            Q = U * np.array([w * 0.48, d, h / 2])
            if kind in 'ic':  # incisal edge thinner, canine pointed
                zf = (Q[:, 2] / (h / 2))
                tipz = zf if upper else -zf
                Q[:, 1] *= np.clip(1 - 0.55 * np.clip(-tipz, 0, 1), 0.3, 1)
                if kind == 'c': Q[:, 0] *= np.clip(1 - 0.6 * np.clip(-tipz, 0, 1) ** 2, 0.25, 1)
            # orient: x along tangent, y outward normal
            nrm2 = np.array([-tng[1], tng[0]])
            if nrm2[1] > 0: nrm2 = -nrm2
            px = np.array([tng[0], tng[1], 0]); py = np.array([nrm2[0], nrm2[1], 0]); pz = np.array([0, 0, 1.0])
            off = -(h / 2 - 0.0035) if upper else (h / 2 - 0.0035)
            Pw = np.array([x * sx, y, zc + off]) + np.outer(Q[:, 0], px * [sx, 1, 1]) + np.outer(Q[:, 1], py * [sx, 1, 1]) + np.outer(Q[:, 2], pz)
            f = Fq.copy()
            if sx < 0: f = f[:, ::-1]
            Vs.append(Pw); Fs.append(f + n0); n0 += len(Pw)
    TV = np.concatenate(Vs); TF = np.concatenate(Fs)
    if not upper: TF = TF[:, ::-1]
    TV, TF, _ = weld(TV, TF, 1e-9) if False else (TV, TF, None)
    # gum: tube segment along arch above (upper) / below (lower) the teeth crowns
    gs = np.linspace(-L[-1], L[-1], 40); prof = np.linspace(0, np.pi, 7)
    GV = []
    for s_ in gs:
        x = np.interp(abs(s_), L, xs) * np.sign(s_ if s_ != 0 else 1); y = np.interp(abs(s_), L, ys)
        for a in prof:
            r = 0.0052
            gz = zc + (0.0045 if upper else -0.0045) + (r * 0.8 * np.sin(a)) * (1 if upper else -1)
            gy = y + r * np.cos(a) * 1.0
            GV.append([x * 0.99, gy, gz])
    GV = np.array(GV); m = len(prof); GF = []
    for i in range(len(gs) - 1):
        for j in range(m - 1):
            a = i * m + j; GF.append([a, a + 1, a + m + 1, a + m])
    GF = np.array(GF)
    if not upper: GF = GF[:, ::-1]
    return (TV, TF), (GV, GF)

def build(V, base):
    vg = mh.vgroups(); out = {}
    for side in 'lr':
        P = V[vg['helper-%s-eye' % side]]; c = (P.min(0) + P.max(0)) / 2
        r = 0.0146
        (Ve, Fe, uve), (Vc, Fc, uvc) = eye(c, r, side)
        out['eye_' + side] = (Ve, Fe, uve, 'eye'); out['cornea_' + side] = (Vc, Fc, uvc, 'cornea')
    for nm, up in (('upper', True), ('lower', False)):
        (TV, TF), (GV, GF) = dental_arch(V[vg['helper-%s-teeth' % nm]], up)
        out['teeth_' + nm] = (TV, TF, np.zeros((len(TV), 2)) + 0.5, 'teeth')
        out['gum_' + nm] = (GV, GF, np.zeros((len(GV), 2)) + 0.5, 'gum')
    # tongue from helper surface (base topology) -- shrunk slightly to sit inside the mouth
    fi = np.where(base['fg'] == list(base['gnames']).index('helper-tongue'))[0]
    f = base['f'][fi]; u = np.unique(f); remap = -np.ones(len(V), int); remap[u] = np.arange(len(u))
    TV = V[u].copy(); cc = TV.mean(0); TV = cc + (TV - cc) * [0.9, 0.95, 0.75] + [0, 0.004, -0.004]
    out['tongue'] = (TV, remap[f], np.zeros((len(TV), 2)) + 0.5, 'tongue')
    return out

def eye_texture(path, n=256, seed=3):
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:n, 0:n] / (n - 1) * 2 - 1; r = np.hypot(x, y); a = np.arctan2(y, x)
    sclera = np.stack([0.93 - 0.08 * r, 0.89 - 0.12 * r, 0.86 - 0.13 * r], -1)
    # veins in sclera
    vein = np.zeros((n, n))
    for k in range(26):
        a0 = rng.uniform(-np.pi, np.pi); w = rng.uniform(0.004, 0.012)
        ang = a0 + 0.15 * np.sin(r * rng.uniform(8, 20) + rng.uniform(0, 6))
        d = np.abs(np.angle(np.exp(1j * (a - ang)))) * r
        vein = np.maximum(vein, np.exp(-(d / w) ** 2) * np.clip((r - rng.uniform(0.55, 0.8)) * 4, 0, 1))
    sclera = sclera * (1 - 0.35 * vein[..., None]) + vein[..., None] * np.array([0.55, 0.12, 0.1]) * 0.35
    ri = r / 0.5  # iris radius 0.25uv -> r=0.5
    fib = 0.5 + 0.5 * np.sin(a * 90 + 6 * np.sin(a * 7) + ri * 3)
    fib2 = 0.5 + 0.5 * np.sin(a * 37 + 3 * ri)
    base = np.array([0.30, 0.19, 0.09]) * (0.75 + 0.35 * fib[..., None] * fib2[..., None])
    inner = np.array([0.50, 0.36, 0.14]) * (0.8 + 0.3 * fib[..., None])
    iris = base + (inner - base) * np.clip(1 - (ri - 0.28) / 0.25, 0, 1)[..., None]
    iris *= (1 - 0.6 * np.clip((ri - 0.86) / 0.14, 0, 1))[..., None]  # limbal ring
    pupil = ri < 0.30
    col = np.where((ri < 1.0)[..., None], iris, sclera)
    col[pupil] = 0.015
    sm = np.clip((ri - 0.97) / 0.06, 0, 1)[..., None]
    col = np.where((ri < 1.03)[..., None] & (ri >= 0.97)[..., None], iris * (1 - sm) + sclera * sm, col)
    Image.fromarray((np.clip(col, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(path)
