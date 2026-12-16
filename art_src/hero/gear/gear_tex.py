# Procedural PBR textures for hero gear (rasterised in each piece's own UVs from rest-pose 3D positions).
# Outputs gear/out/<piece>_{albedo,n,orm,mask}_1024.png (+ runtime 1024/512 webp in assets/hero).
# run: python3 gear_tex.py
import sys, os, math, json
import numpy as np, bpy, cv2
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, '/home/user/Earth-zero/art_src/hero/tex/scripts')
from noise3 import fbm, worley, smooth
OUT = HERE + '/out'; ASSET = '/home/user/Earth-zero/mma-manager/assets/hero'
NRES = 1024
bpy.ops.wm.open_mainfile(filepath=OUT + '/gear_src.blend')


def raster(o):
    me = o.data; me.calc_loop_triangles()
    V = np.array([v.co for v in me.vertices]); VN = np.array([v.normal for v in me.vertices])
    uvl = me.uv_layers.active.data
    attrs = {}
    gi = {g.index: g.name[2:] for g in o.vertex_groups if g.name.startswith('a_')}
    A = np.zeros((len(V), max(len(gi), 1)), np.float32); names = list(gi.values())
    for v in me.vertices:
        for e in v.groups:
            if e.group in gi: A[v.index, names.index(gi[e.group])] = e.weight
    n = NRES
    P = np.zeros((n, n, 3), np.float32); NR = np.zeros((n, n, 3), np.float32); DU = np.zeros((n, n), np.float32); DV = np.zeros((n, n), np.float32)
    AT = np.zeros((n, n, A.shape[1]), np.float32); VAL = np.zeros((n, n), bool)
    for lt in me.loop_triangles:
        t = np.array(lt.vertices); uv = np.array([uvl[l].uv for l in lt.loops]) * n
        uv[:, 1] = n - uv[:, 1]
        x0 = max(int(np.floor(uv[:, 0].min())), 0); x1 = min(int(np.ceil(uv[:, 0].max())), n - 1)
        y0 = max(int(np.floor(uv[:, 1].min())), 0); y1 = min(int(np.ceil(uv[:, 1].max())), n - 1)
        if x1 < x0 or y1 < y0: continue
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
        a, b, c = uv
        d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(d) < 1e-12: continue
        w0 = ((b[1] - c[1]) * (xs - c[0]) + (c[0] - b[0]) * (ys - c[1])) / d
        w1 = ((c[1] - a[1]) * (xs - c[0]) + (a[0] - c[0]) * (ys - c[1])) / d
        w2 = 1 - w0 - w1
        m = (w0 >= -0.02) & (w1 >= -0.02) & (w2 >= -0.02)
        if not m.any(): continue
        yy = (ys[m] - .5).astype(int); xx = (xs[m] - .5).astype(int)
        W = np.stack([w0[m], w1[m], w2[m]], 1)
        P[yy, xx] = W @ V[t]; nn = W @ VN[t]; NR[yy, xx] = nn / (np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9)
        AT[yy, xx] = W @ A[t]
        e1 = V[t[1]] - V[t[0]]; e2 = V[t[2]] - V[t[0]]
        q1 = (uv[1] - uv[0]); q2 = (uv[2] - uv[0])
        det = q1[0] * q2[1] - q2[0] * q1[1]
        if abs(det) > 1e-9:
            du = (e1 * q2[1] - e2 * q1[1]) / det; dv = (e2 * q1[0] - e1 * q2[0]) / det
            DU[yy, xx] = np.linalg.norm(du); DV[yy, xx] = np.linalg.norm(dv)
        VAL[yy, xx] = True
    return dict(P=P, N=NR, DU=DU, DV=DV, A=AT, names=names, VAL=VAL)


def dilate_fn(VAL):
    inv = (~VAL).astype(np.uint8)
    _, lab = cv2.distanceTransformWithLabels(inv, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    zy, zx = np.where(inv == 0)
    LY = np.zeros(lab.max() + 1, np.int32); LX = np.zeros(lab.max() + 1, np.int32)
    LY[lab[zy, zx]] = zy; LX[lab[zy, zx]] = zx
    iy, ix = LY[lab], LX[lab]
    return lambda im: im[iy, ix]


def normal(H, VAL, DU, DV, strength):
    def diff(axis):
        f = np.roll(H, -1, axis); b = np.roll(H, 1, axis); fv = np.roll(VAL, -1, axis); bv = np.roll(VAL, 1, axis)
        return np.where(fv & bv, (f - b) * 0.5, np.where(fv, f - H, np.where(bv, H - b, 0)))
    gx = diff(1) / (DU + 1e-6); gy = diff(0) / (DV + 1e-6)
    n = np.stack([-gx * strength, gy * strength, np.ones_like(gx)], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


def lin2srgb(c):
    c = np.clip(c, 0, 1); return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def save(a, name, kind):
    a8 = (np.clip(np.nan_to_num(a), 0, 1) * 255 + .5).astype(np.uint8)
    Image.fromarray(a8).save(f'{OUT}/{name}_{kind}_1024.png', optimize=True)
    for r in (1024, 512):
        im = Image.fromarray(cv2.resize(a8, (r, r), interpolation=cv2.INTER_AREA))
        lossless = kind in ('mask',)
        im.save(f'{ASSET}/{name}_{kind}_{r}.webp', quality=92, lossless=lossless, method=6)


def line(f, c, w):  # iso-line band of field f at value c
    return 1 - smooth(0.0, w, np.abs(f - c))


def build(name, R):
    VAL = R['VAL']; m = VAL
    P = R['P'][m].astype(np.float64); Nn = R['N'][m]; A = {k: R['A'][..., i][m] for i, k in enumerate(R['names'])}
    nv = len(P); ones = np.ones(nv)
    H = np.zeros(nv); rough = np.full(nv, 0.5); metal = np.zeros(nv); ao = np.ones(nv)
    mask = np.zeros((nv, 3))
    Ps = P * 10.0  # metres -> decimetres for noise frequencies
    if name == 'gear_gloves':
        pad, cuff, strap, loop, palm = A['pad'], A['cuff'], A['strap'], A['loop'], A['palm']
        prim = np.array([0.028, 0.028, 0.032]); acc = np.array([0.30, 0.025, 0.03]); grip = np.array([0.09, 0.085, 0.08])
        sec = np.clip(cuff * (1 - strap), 0, 1)
        col = prim * ones[:, None]
        col = col * (1 - sec[:, None]) + acc * sec[:, None]
        col = col * (1 - palm[:, None]) + grip * palm[:, None]
        # piping/trim: iso-lines at panel borders + strap edge piping
        trim = np.clip(line(pad, 0.35, 0.05) * 0.8 + line(strap, 0.5, 0.12) + line(cuff, 0.5, 0.1), 0, 1)
        F1, _, ID = worley(Ps, 40.0, seed=3)
        stitch = trim * (F1 < 0.42) * (ID < 0.85)
        col = col * (1 - stitch[:, None] * 0.85) + np.array([0.55, 0.52, 0.48]) * stitch[:, None] * 0.85
        # leather grain + quilted pad lines over knuckles
        g1, g2, _ = worley(Ps, 70.0, seed=5)
        grain = smooth(0.0, 0.25, g2 - g1)
        quilt = line(np.sin(Ps[:, 0] * 2 * np.pi / 0.22) * 0.5 + 0.5, 0.5, 0.06) * smooth(0.4, 0.7, pad)
        H = 0.25 * grain - 0.8 * trim + 0.4 * stitch - 0.6 * quilt
        velcro = strap * (0.5 + 0.5 * fbm(Ps, 260.0, 2, seed=7))
        H += 0.35 * velcro * (1 - trim)
        # wear: scuffs on knuckle peaks, creases
        wear = smooth(0.3, 0.8, fbm(Ps, 9.0, 4, seed=9)) * smooth(0.5, 0.9, pad)
        col = col * (1 - wear[:, None] * 0.6) + np.array([0.12, 0.11, 0.1]) * wear[:, None] * 0.6
        crease = smooth(0.85, 0.98, np.abs(np.sin(fbm(Ps, 4.0, 2, seed=11) * 9))) * (1 - cuff)
        H -= 0.5 * crease
        rough = 0.38 + 0.15 * grain + 0.25 * wear + 0.35 * strap + 0.3 * palm - 0.05 * sec + 0.1 * crease
        mask = np.stack([np.clip(1 - sec - palm, 0, 1), sec, np.clip(trim + stitch, 0, 1)], 1)
        strength = 0.6
    elif name == 'gear_shorts':
        hem, vent, panel, wb = A['hem'], A['vent'], A['panel'], A['wb']
        cord = (A['hem'] == 0) & (A['panel'] == 0) & (A['wb'] == 0) & (np.linalg.norm(P[:, :2], axis=1) < 0) if False else np.zeros(nv)
        prim = np.array([0.022, 0.024, 0.03]); acc = np.array([0.32, 0.03, 0.035]); trimc = np.array([0.62, 0.6, 0.56])
        binding = smooth(0.9, 0.96, hem) + line(vent, 0.55, 0.12) * 0.9
        sec = np.clip(panel, 0, 1)
        col = prim * ones[:, None]
        col = col * (1 - sec[:, None]) + acc * sec[:, None]
        col = col * (1 - wb[:, None]) + np.array([0.03, 0.03, 0.035]) * wb[:, None]
        tr = np.clip(binding + line(wb, 0.5, 0.08) * 0.0, 0, 1)
        col = col * (1 - tr[:, None]) + trimc * tr[:, None]
        seam = np.clip(line(panel, 0.5, 0.08) + line(wb, 0.5, 0.06) + line(hem, 0.85, 0.03), 0, 1)
        F1, _, ID = worley(Ps, 45.0, seed=13)
        stitch = seam * (F1 < 0.4)
        col = col * (1 - 0.5 * stitch[:, None]) + np.array([0.4, 0.4, 0.4]) * 0.5 * stitch[:, None]
        # folds (normal + AO): drape lines down the leg, crotch radiating, waistband gathers
        fd = fbm(Ps * np.array([1.0, 1.0, 0.4]), 2.5, 3, seed=15)
        folds = np.sin(fd * 3.0) * (1 - wb)
        crotch = np.sin(np.arctan2(Ps[:, 2] + 0.2, np.abs(Ps[:, 0]) + 0.05) * 14 + fd * 3) * smooth(0.6, 0.0, np.abs(Ps[:, 0])) * (1 - wb)
        rib = np.sin(Ps[:, 2] * 2 * np.pi / 0.05) * wb
        weave = 0.2 * fbm(Ps, 150.0, 2, seed=17)
        H = 2.0 * folds + 1.2 * crotch + 0.4 * rib - 0.6 * seam + 0.3 * stitch + weave
        ao = np.clip(1 - 0.25 * smooth(0.2, 1.0, -folds) - 0.2 * smooth(0.3, 1.0, -crotch), 0, 1)
        rough = 0.72 - 0.08 * sec + 0.08 * wb - 0.1 * tr + 0.03 * weave
        mask = np.stack([np.clip(1 - sec - tr - wb, 0, 1), sec, np.clip(tr + wb * 0.5 + stitch, 0, 1)], 1)
        strength = 0.4
    elif name == 'gear_wraps':
        t = A['t']
        bands = np.sin((Ps[:, 0] * 0.8 + Ps[:, 1] * 0.5 + Ps[:, 2]) * 2 * np.pi / 0.45 + fbm(Ps, 1.5, 2, seed=19))
        edge = line(bands, 0.9, 0.12)
        col = np.array([0.70, 0.68, 0.63]) * (0.9 + 0.1 * fbm(Ps, 60, 2, seed=21))[:, None]
        dirt = smooth(0.2, 0.8, fbm(Ps, 6, 3, seed=23)) * 0.25
        col = col * (1 - dirt[:, None]) + np.array([0.38, 0.33, 0.27]) * dirt[:, None]
        weave = np.sin(Ps[:, 0] * 2 * np.pi / 0.03) * np.sin(Ps[:, 2] * 2 * np.pi / 0.03)
        H = 0.8 * edge + 0.15 * weave; ao = 1 - 0.2 * edge
        rough = 0.85 * ones
        mask = np.stack([ones, 0 * ones, 0 * ones], 1)
        strength = 0.4
    else:  # mouthguard
        col = np.array([0.40, 0.03, 0.04]) * (0.92 + 0.08 * fbm(Ps, 20, 2, seed=25))[:, None]
        bite = smooth(0.6, 0.9, fbm(Ps, 80, 2, seed=27))
        H = -0.4 * bite; rough = 0.18 + 0.2 * bite
        mask = np.stack([ones, 0 * ones, 0 * ones], 1)
        strength = 0.3
    n = NRES
    D = dilate_fn(VAL)

    def img(v):
        v = np.asarray(v); im = np.zeros((n, n) + v.shape[1:], np.float32); im[m] = v; return D(im)
    Him = img(H)
    nm = normal(Him, VAL, R['DU'] * 1000, R['DV'] * 1000, strength)  # DU in m/texel(uv*n) -> mm
    # cavity AO from height
    cav = np.clip(1 + 0.5 * np.minimum(Him - cv2.GaussianBlur(Him, (0, 0), 3), 0), 0.6, 1)
    save(lin2srgb(img(col)), name, 'albedo')
    save(D(nm * 0.5 + 0.5), name, 'n')
    save(np.stack([img(ao) * cav, img(np.clip(rough, 0.05, 1)), img(metal)], -1), name, 'orm')
    save(img(mask), name, 'mask')
    print(name, 'ok', int(VAL.sum()))


for o in [o for o in bpy.data.objects if o.name.startswith('gear_') and o.type == 'MESH']:
    build(o.name, raster(o))
