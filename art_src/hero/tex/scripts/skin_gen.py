# Procedural hero skin texture generator (own code; reads only CC0 data via raster_2048.npz + Blender AO bakes).
# All patterns are evaluated on 3D surface positions (MakeHuman base.obj coords, decimetres, Y-up) so they are
# continuous across UV seams; empty texels are filled by nearest-texel dilation (no seam bleed at any mip).
# usage: python3 skin_gen.py [variant_id ...]   (default: hero)
import numpy as np, sys, os, json, time
sys.path.insert(0, os.path.dirname(__file__))
from noise3 import fbm, perlin, worley, smooth
import cv2
from PIL import Image

ROOT = '/home/user/Earth-zero/art_src/hero/tex'
OUT = ROOT + '/out'; os.makedirs(OUT, exist_ok=True)
ASSET = '/home/user/Earth-zero/mma-manager/assets/hero'
SCR = '/tmp/claude-0/s/820015355886/scratchpad'
N = 2048
R = np.load(ROOT + '/raster_2048.npz')
GID = R['GID']; NAMES = list(R['names'])
VALID = GID >= 0
yy, xx = np.where(VALID)
P = R['P'][yy, xx].astype(np.float32); NR = R['N'][yy, xx].astype(np.float32)
DU = R['DU'][yy, xx]; DV = R['DV'][yy, xx]
G = GID[yy, xx]
J = np.load(ROOT + '/joints.npy', allow_pickle=True).item()
TEXEL = (np.linalg.norm(DU, axis=1) + np.linalg.norm(DV, axis=1)) * 0.5 / N + 1e-6  # dm per texel
x, y, z = P[:, 0], P[:, 1], P[:, 2]
ax = np.abs(x)
gname = np.array(NAMES)[G]
BODY = G == 0

VARIANTS = json.load(open(os.path.join(os.path.dirname(__file__), 'variants.json')))


def ell(c, r, p=P):
    d = ((p - np.array(c, np.float32)) / np.array(r, np.float32)) ** 2
    return np.sqrt(d.sum(1))


def soft_ell(c, r, edge=0.35):
    return 1 - smooth(1 - edge, 1 + edge, ell(c, r))


def mirror_ell(c, r, edge=0.35):
    c2 = (-c[0], c[1], c[2])
    return np.maximum(soft_ell(c, r, edge), soft_ell(c2, r, edge))


def seg_dist(a, b, p=P):
    a = np.array(a, np.float32); b = np.array(b, np.float32)
    ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    q = a + t[:, None] * ab
    return np.linalg.norm(p - q, axis=1), t


def jp(n):
    return np.array(J['joint-' + n], np.float32)


# ------------------------------------------------------------------ region masks (computed once)
def regions():
    M = {}
    head = smooth(5.95, 6.3, y) * BODY
    M['head'] = head
    hc = np.array([0, 7.35, 0.12])
    th = np.arctan2(x, z - 0.12)  # 0 front, +-pi back
    ath = np.abs(th)
    # ears: lateral head band
    ear = (smooth(0.62, 0.72, ax) * smooth(6.75, 6.9, y) * (1 - smooth(7.55, 7.7, y)) *
           smooth(-0.45, -0.3, z) * (1 - smooth(0.55, 0.7, z))) * head
    M['ear'] = ear
    # hairline height around the head
    Hk = np.interp(ath, [0, 0.45, 0.8, 1.05, 1.25, 1.6, 2.1, 2.6, np.pi], [7.98, 7.92, 7.72, 7.5, 7.18, 7.55, 7.05, 6.62, 6.55])
    Hk = Hk + 0.035 * fbm(P, 6.0, 3, seed=11)
    scalp = smooth(-0.08, 0.1, y - Hk) * head * (1 - ear)
    M['scalp'] = scalp
    front = smooth(0.7, 1.05, z) * head
    lips = soft_ell((0, 6.625, 1.52), (0.25, 0.085, 0.22), 0.25) * smooth(1.3, 1.45, z)
    M['lips'] = lips * BODY
    # beard/stubble zone: chin, jaw, upper lip, cheeks below cheekbone, front neck under jaw
    Hb = np.interp(ax, [0, 0.2, 0.3, 0.42, 0.55, 0.68, 0.8], [6.8, 6.79, 6.74, 6.62, 6.78, 7.0, 7.1]) + 0.02 * fbm(P, 9.0, 2, seed=12)
    beard = (1 - smooth(-0.12, 0.06, y - Hb)) * smooth(6.0, 6.25, y) * smooth(-0.1, 0.25, z) * (1 - lips)
    beard *= 1 - smooth(0.2, 0.35, -NR[:, 1]) * soft_ell((0, 6.83, 1.6), (0.2, 0.06, 0.2))  # nostril underside
    neckbeard = smooth(6.0, 6.25, y) * (1 - smooth(6.35, 6.5, y)) * smooth(0.3, 0.8, z)
    M['beard'] = np.clip(np.maximum(beard, neckbeard * 0.6) * BODY * (1 - ear), 0, 1)
    # brows
    brow = np.maximum(soft_ell((0.36, 7.56, 1.38), (0.25, 0.055, 0.25), 0.4), soft_ell((-0.36, 7.56, 1.38), (0.25, 0.055, 0.25), 0.4))
    brow *= smooth(1.15, 1.3, z)
    M['brow'] = brow * BODY
    tz_fore = smooth(7.45, 7.6, y) * (1 - smooth(7.95, 8.05, y)) * (1 - smooth(0.35, 0.55, ax)) * smooth(1.1, 1.25, z)
    tz_nose = (1 - smooth(0.18, 0.3, ax)) * smooth(6.8, 6.9, y) * (1 - smooth(7.4, 7.5, y)) * smooth(1.4, 1.55, z)
    tz_chin = soft_ell((0, 6.33, 1.45), (0.2, 0.12, 0.2), 0.4)
    M['tzone'] = np.clip(tz_fore + tz_nose + 0.6 * tz_chin, 0, 1) * BODY
    M['nose'] = soft_ell((0, 7.0, 1.6), (0.17, 0.3, 0.25), 0.4) * BODY
    M['nosetip'] = soft_ell((0, 6.92, 1.66), (0.14, 0.1, 0.12), 0.5) * BODY
    M['cheek'] = mirror_ell((0.48, 6.95, 1.22), (0.25, 0.2, 0.3), 0.6) * BODY
    eyes = mirror_ell((0.31, 7.28, 1.45), (0.24, 0.14, 0.25), 0.5)
    M['eyesocket'] = eyes * BODY
    M['undereye'] = mirror_ell((0.33, 7.16, 1.45), (0.2, 0.07, 0.2), 0.6) * BODY
    M['lid'] = mirror_ell((0.31, 7.33, 1.52), (0.17, 0.06, 0.14), 0.4) * BODY
    # hands
    hand = {}
    for s, sg in (('l', 1), ('r', -1)):
        hc_ = (jp(s + '-hand-2') + jp(s + '-finger-3-1')) * 0.5
        d = np.linalg.norm(P - hc_, axis=1)
        hand[s] = (1 - smooth(1.0, 1.25, d)) * smooth(1.2, 1.4, y * 0 + d * 0 + 1.5) * BODY
        hand[s] *= smooth(3.6, 3.9, ax)
    M['hand'] = np.maximum(hand['l'], hand['r'])
    # dorsal direction per hand: normal of plane through finger bases, oriented away from palm.
    dors = np.zeros(len(P), np.float32)
    knuck = np.zeros(len(P), np.float32); crease = np.zeros(len(P), np.float32); nails = np.zeros(len(P), np.float32)
    for s in ('l', 'r'):
        a = jp(s + '-finger-2-1'); b = jp(s + '-finger-5-1'); w = jp(s + '-hand')
        fdir = (a + b) / 2 - w; across = b - a
        n = np.cross(across, fdir); n /= np.linalg.norm(n)
        # ensure n points away from thumb-tip side (palm faces thumb-ish/forward): back of hand = away from finger-1-4
        if np.dot(jp(s + '-finger-1-4') - w, n) > 0: n = -n
        DH = (NR @ n)
        dors = np.where(hand[s] > 0, DH, dors)
        for f in range(2, 6):
            j1 = jp(f'{s}-finger-{f}-1'); j2 = jp(f'{s}-finger-{f}-2'); j3 = jp(f'{s}-finger-{f}-3'); j4 = jp(f'{s}-finger-{f}-4')
            knuck = np.maximum(knuck, (1 - smooth(0.06, 0.16, np.linalg.norm(P - (j1 + (j1 - w) * 0.03), axis=1))) * smooth(-0.1, 0.4, DH))
            for jj in (j2, j3):
                crease = np.maximum(crease, (1 - smooth(0.03, 0.09, np.linalg.norm(P - jj, axis=1))))
            tipdir = (j4 - j3) / np.linalg.norm(j4 - j3)
            t = (P - j3) @ tipdir
            dd, _ = seg_dist(j3 + tipdir * 0.04, j4 + tipdir * 0.05)
            nails = np.maximum(nails, (1 - smooth(0.075, 0.1, dd)) * smooth(0.25, 0.45, DH) * smooth(0.02, 0.06, t))
        # thumb
        j3 = jp(s + '-finger-1-3'); j4 = jp(s + '-finger-1-4'); td = (j4 - j3) / np.linalg.norm(j4 - j3)
        tn = np.cross(td, n); tn /= np.linalg.norm(tn)
        dd, _ = seg_dist(j3 + td * 0.06, j4 + td * 0.05)
        cand = (1 - smooth(0.085, 0.11, dd)) * smooth(0.0, 0.06, (P - j3) @ td)
        # thumb nail faces roughly along (n rotated): choose side by normal dot with (n - td component)
        tnorm = n - np.dot(n, td) * td; tnorm /= np.linalg.norm(tnorm)
        side = NR @ tnorm
        nails = np.maximum(nails, cand * np.maximum(smooth(0.2, 0.45, side), smooth(0.2, 0.45, NR @ tn)) * (hand[s] > 0))
    M['dorsal'] = dors; M['knuckle'] = knuck * M['hand']; M['fcrease'] = crease * M['hand']; M['nails'] = nails * M['hand']
    M['palm'] = smooth(0.0, -0.4, dors) * M['hand']
    # feet / toenails / soles
    foot = smooth(-7.0, -7.3, -y * 0 + -y + -14.6) if False else (1 - smooth(-7.3, -7.0, y)) * BODY
    M['foot'] = foot
    M['sole'] = foot * smooth(0.2, 0.7, -NR[:, 1])
    tn = np.zeros(len(P), np.float32)
    for s in ('l', 'r'):
        for t_ in range(1, 6):
            j3 = jp(f'{s}-toe-{t_}-3') if t_ > 1 else jp(f'{s}-toe-1-2'); j4 = jp(f'{s}-toe-{t_}-4') if t_ > 1 else jp(f'{s}-toe-1-3')
            dd, tt = seg_dist(j3, j4 + (j4 - j3) * 0.4)
            rr = 0.1 if t_ == 1 else 0.05
            tn = np.maximum(tn, (1 - smooth(rr, rr * 1.4, dd)) * smooth(0.3, 0.6, NR[:, 1]) * smooth(0.25, 0.4, tt))
    M['toenail'] = tn * foot
    # nipples / areola
    for s, sg in (('l', 1), ('r', -1)):
        pass
    chest = BODY * smooth(4.2, 4.4, y) * (1 - smooth(4.95, 5.1, y)) * (1 - smooth(1.4, 1.6, ax)) * smooth(0.5, 0.9, ax)
    idx = np.where(chest > 0.5)[0]
    nip = np.zeros(len(P), np.float32)
    for sg in (1, -1):
        ii = idx[np.sign(x[idx]) == sg]
        c = P[ii[np.argmax(z[ii])]]
        c = c + np.array([0, -0.15, 0], np.float32)  # nipple a little below chest peak
        nip = np.maximum(nip, 1 - smooth(0.11, 0.16, np.linalg.norm(P - c, axis=1)))
        M['nipc' + str(sg)] = c
    M['areola'] = nip * BODY
    M['knee'] = np.maximum(soft_ell(jp('l-knee') + np.array([0, 0, 0.45]), (0.45, 0.5, 0.4), 0.6), soft_ell(jp('r-knee') + np.array([0, 0, 0.45]), (0.45, 0.5, 0.4), 0.6)) * BODY
    M['elbow'] = np.maximum(soft_ell(jp('l-elbow') + np.array([0.1, 0, -0.3]), (0.35, 0.35, 0.3), 0.6), soft_ell(jp('r-elbow') + np.array([-0.1, 0, -0.3]), (0.35, 0.35, 0.3), 0.6)) * BODY
    # shins (fighter: bruised/rough)
    shin = np.zeros(len(P), np.float32)
    for s in ('l', 'r'):
        dd, t = seg_dist(jp(s + '-knee') + np.array([0, -0.5, 0.35]), jp(s + '-ankle') + np.array([0, 0.6, 0.4]))
        shin = np.maximum(shin, (1 - smooth(0.25, 0.45, dd)) * smooth(0.3, 0.8, NR[:, 2]))
    M['shin'] = shin * BODY
    # forearm/hand veins zone, upper back/shoulders (freckles), sun exposure
    fore = np.zeros(len(P), np.float32)
    for s in ('l', 'r'):
        dd, t = seg_dist(jp(s + '-elbow'), jp(s + '-hand'))
        fore = np.maximum(fore, (1 - smooth(0.45, 0.6, dd)) * smooth(0.05, 0.25, t))
    M['forearm'] = fore * BODY
    M['shoulders'] = BODY * smooth(4.6, 5.2, y) * (1 - smooth(5.6, 6.0, y))
    M['sunexp'] = np.clip(M['head'] * 0.8 + M['shoulders'] * 0.6 + M['forearm'] * 0.7 + M['hand'] * 0.5, 0, 1)
    M['neck'] = BODY * smooth(5.4, 5.8, y) * (1 - smooth(6.2, 6.4, y))
    M['groin'] = BODY * soft_ell((0, 0.2, 0.4), (1.1, 0.9, 1.0), 0.5)
    M['armpit'] = np.maximum(soft_ell(jp('l-shoulder') + np.array([0, -0.5, -0.1]), (0.35, 0.4, 0.4), 0.6), soft_ell(jp('r-shoulder') + np.array([0, -0.5, -0.1]), (0.35, 0.4, 0.4), 0.6)) * BODY
    return M


SCARS = [  # (a, b, width dm, kind) in base.obj coords: original hero's history
    ((0.18, 7.62, 1.43), (0.42, 7.55, 1.36), 0.018, 'cut'),     # left brow split (classic cut scar)
    ((-0.05, 7.12, 1.66), (0.06, 7.06, 1.7), 0.012, 'cut'),     # nose bridge
    ((-0.55, 6.42, 1.15), (-0.45, 6.3, 1.23), 0.01, 'cut'),     # right chin/jaw
    ((-3.45, 3.0, 0.62), (-3.85, 2.75, 1.05), 0.03, 'healed'),  # right forearm
    ((1.4, -3.55, 0.73), (1.62, -4.4, 0.85), 0.04, 'surgical'), # left knee (scope scar)
    ((-0.9, 2.0, 1.25), (-0.55, 2.35, 1.32), 0.05, 'graze'),    # abdomen old graze
]


def scar_field():
    s = np.zeros(len(P), np.float32); h = np.zeros(len(P), np.float32)
    wob = 0.006 * fbm(P, 30.0, 3, seed=5)
    for a, b, w, k in SCARS:
        d, t = seg_dist(a, b)
        d = d + wob
        taper = np.clip(np.sin(np.clip(t, 0, 1) * np.pi), 0, 1) ** 0.5
        ww = w * (0.4 + 0.6 * taper)
        prof = 1 - smooth(0.3, 1.0, d / ww)
        if k == 'surgical':  # suture dots
            dots = 0.5 + 0.5 * np.cos(t * 2 * np.pi * 7)
            prof = np.maximum(prof, (1 - smooth(0.6, 1.0, np.abs(d - 0.0) / (w * 1.8))) * smooth(0.8, 0.95, dots) * 0.6)
        if k == 'graze':
            prof = prof * (0.6 + 0.4 * fbm(P, 60, 2, seed=9))
        s = np.maximum(s, prof)
        h += prof * (0.6 if k in ('cut', 'surgical') else -0.3)
    return np.clip(s, 0, 1), h


def melanin_rgb(m):
    """linear albedo for melanin fraction m (0 very fair .. 1 very dark)."""
    lo = np.log(np.array([0.78, 0.56, 0.45])); hi = np.log(np.array([0.13, 0.065, 0.04]))
    m = np.asarray(m)[..., None]
    t = m ** 0.9
    return np.exp(lo * (1 - t) + hi * t)


def build(var, M=None):
    t0 = time.time()
    if M is None: M = regions()
    rs = var['seed']
    mel = var['melanin']; hb = var['hemo']
    n = len(P)
    # --- multi-scale mottling (melanin) and vascular (haemoglobin) variation
    mot_l = fbm(P, 0.9, 3, seed=rs)            # large blotches
    mot_m = fbm(P, 5.0, 4, seed=rs + 1, texel=TEXEL)
    mot_s = fbm(P, 28.0, 3, seed=rs + 2, texel=TEXEL)
    vasc = fbm(P, 3.0, 4, seed=rs + 3, texel=TEXEL)
    m = mel * (1 + 0.06 * mot_l + 0.07 * mot_m + 0.04 * mot_s)
    m = m * (1 + 0.12 * M['sunexp'] - 0.35 * M['palm'] - 0.38 * M['sole'] + 0.06 * M['knuckle'] + 0.1 * M['elbow'] + 0.08 * M['knee']
             + 0.1 * M['armpit'] + 0.12 * M['groin'] + 0.05 * M['undereye'])
    m = m + 0.2 * M['areola'] * (1 - mel) + 0.05 * M['areola']
    # freckles (shoulders/face/forearms) and moles
    F1, F2, ID = worley(P, 26.0, seed=rs + 4)
    frz = np.clip(var['freckles'] * (0.4 * M['head'] * (1 - M['scalp']) + M['shoulders'] + 0.6 * M['forearm'] + 0.3), 0, 1)
    frk = (1 - smooth(0.12, 0.3, F1)) * (ID < 0.35 * frz) * (0.4 + 0.6 * smooth(-0.2, 0.6, fbm(P, 2.0, 2, seed=rs + 5)))
    m = m + frk * 0.22 * (1 - 0.5 * mel)
    G1, _, GI = worley(P, 3.2, seed=rs + 6)
    mole = (1 - smooth(0.035, 0.065, G1)) * (GI < var['moles'])
    hem = hb * (1 + 0.25 * vasc)
    hem = hem * (1 + 0.9 * M['cheek'] + 1.1 * M['nosetip'] + 0.6 * M['nose'] + 1.2 * M['ear'] + 0.6 * M['knuckle'] + 0.7 * M['elbow']
                 + 0.5 * M['knee'] + 0.9 * M['lips'] + 0.5 * M['palm'] + 0.4 * M['sole'] + 0.35 * M['lid'] + 0.4 * M['neck'] * 0.5
                 + 0.25 * M['fcrease'] + 0.3 * M['hand'] + 0.5 * M['areola'])
    col = melanin_rgb(np.clip(m, 0, 1))
    # haemoglobin: absorbs green/blue
    col = col * np.stack([1 - 0.05 * hem, 1 - 0.42 * hem, 1 - 0.34 * hem], 1)
    # veins: bluish-green ridges (forearms, hands, lower biceps, temples, chest)
    vz = np.clip(M['forearm'] + M['hand'] * (M['dorsal'] > 0.1) + 0.3 * M['eyesocket'] + 0.25 * soft_ell((0, 4.6, 0.8), (1.4, 0.6, 1.0)), 0, 1)
    v1, v2, _ = worley(P * np.array([1, 0.35, 1], np.float32), 6.0, seed=rs + 7)
    vein = (1 - smooth(0.0, 0.07, v2 - v1)) * smooth(-0.2, 0.3, fbm(P, 3, 2, seed=rs + 8))
    vein *= vz * var['veins']
    col = col * (1 - vein[:, None] * np.array([0.10, 0.06, -0.02]))
    # lips
    lipc = col * np.array([1.05, 0.72, 0.74]) * (0.85 + 0.1 * fbm(P, 60, 2, seed=rs + 9, texel=TEXEL))[:, None]
    col = col * (1 - M['lips'][:, None] * 0.85) + lipc * (M['lips'][:, None] * 0.85)
    # stubble / buzzcut (sub-surface hair shadow, slightly blue-grey for dark hair)
    hairc = np.array(var['hair_rgb'])
    hs = worley(P, 140.0, seed=rs + 10)[0] if False else None
    _sf, _, _sid = worley(P, 70.0, seed=rs + 11)
    stub_n = np.clip((1 - smooth(0.1, 0.45, _sf)) * (0.5 + 0.5 * _sid) * 1.3 + 0.15 * fbm(P, 9, 2, seed=rs + 41), 0, 1)
    stub = np.clip(var['stubble'] * M['beard'] * (0.35 + 0.65 * stub_n) * 0.75 + var['buzz'] * M['scalp'] * (0.45 + 0.55 * stub_n), 0, 1)
    brow = M['brow'] * (0.6 + 0.4 * smooth(-0.3, 0.3, fbm(P * np.array([0.4, 3, 1], np.float32), 90, 2, seed=rs + 12)))
    stub = np.maximum(stub, brow * var['brow'])
    col = col * (1 - stub[:, None]) + (col * 0.25 + hairc * 2.0) * stub[:, None]
    # scars: paler, pinker, less melanin
    sc, sh = scar_field()
    sc *= var['scars']
    scc = melanin_rgb(np.clip(m * 0.55, 0, 1)) * np.array([1.0, 0.85, 0.85])
    col = col * (1 - sc[:, None] * 0.8) + scc * (sc[:, None] * 0.8)
    # moles
    col = col * (1 - mole[:, None] * 0.75) + np.array([0.06, 0.035, 0.025]) * mole[:, None] * 0.75
    # nails (pink nail bed, pale lunula/free edge)
    nailc = np.clip(col * np.array([1.25, 1.0, 1.0]) * 0.9 + 0.12, 0, 0.9) * np.array([1.0, 0.82, 0.8])
    nm = np.maximum(M['nails'], M['toenail'])
    col = col * (1 - nm[:, None]) + nailc * nm[:, None]
    # dirt/sweat grime in creases very subtle on palms/soles
    col = col * (1 - 0.15 * M['sole'] * (0.5 + 0.5 * fbm(P, 8, 3, seed=rs + 13)))[:, None]
    # --- helpers: eyes / teeth / tongue / lashes in atlas
    col = helpers_albedo(col, var)
    # ---------- height (detail normal) in "micro units"
    h = np.zeros(n, np.float32)
    face = M['head'] * (1 - M['scalp'])
    pd = np.clip(0.35 + 0.9 * M['nose'] + 0.8 * M['cheek'] + 0.6 * M['tzone'] + 0.3 * face, 0, 1.6)
    Pf1, _, Pid = worley(P, 85.0, seed=rs + 14)
    pore_ok = smooth(0.9, 1.6, (1 / 85.0) / (TEXEL * 1.5))
    pores = (1 - smooth(0.05, 0.38, Pf1)) * (Pid < 0.85) * pd * pore_ok
    Bf1, _, _ = worley(P, 40.0, seed=rs + 15)
    bodyp = (1 - smooth(0.05, 0.4, Bf1)) * smooth(0.9, 1.6, (1 / 40.0) / (TEXEL * 1.5)) * (1 - face) * 0.6
    h -= (pores + bodyp) * 0.6 * (1 - M['lips'])
    # fine skin grain (cross-hatched micro relief) band-limited
    grain = fbm(P, 60.0, 3, seed=rs + 16, texel=TEXEL, minfeat=2.0)
    h += 0.18 * grain
    # wrinkles: forehead lines, crow's feet, under-eye, neck rings, finger/knuckle creases, palm lines
    age = var['age']
    fl = np.sin(y * 2 * np.pi / 0.085 + 0.6 * fbm(P, 3, 2, seed=rs + 17))
    fore = smooth(7.55, 7.65, y) * (1 - smooth(7.85, 7.95, y)) * (1 - smooth(0.45, 0.6, ax)) * smooth(1.15, 1.3, z)
    h -= fore * smooth(0.6, 0.98, fl) * 0.35 * age * smooth(-0.3, 0.5, fbm(P, 4, 2, seed=rs + 40))
    for sg in (1, -1):
        cc = np.array([0.62 * sg, 7.28, 1.22], np.float32)
        d = P - cc; ang = np.arctan2(d[:, 1], d[:, 2] * sg)
        r = np.linalg.norm(d, axis=1)
        cf = (1 - smooth(0.06, 0.22, r)) * smooth(0.02, 0.06, r) * smooth(0.55, 0.65, ax)
        h -= cf * smooth(0.7, 0.98, np.sin(ang * 9 + 1.5 * fbm(P, 6, 2, seed=rs + 18))) * 0.8 * age
    ue = M['undereye'] * smooth(0.6, 0.97, np.sin((y - 7.1) * 2 * np.pi / 0.03 + 2 * fbm(P, 10, 2, seed=rs + 19)))
    h -= ue * 0.5 * age
    nk = M['neck'] * smooth(0.0, 0.5, NR[:, 2]) * smooth(0.75, 0.98, np.sin(y * 2 * np.pi / 0.22 + 1.5 * fbm(P, 2, 2, seed=rs + 20)))
    h -= nk * 0.6
    # finger creases: lines perpendicular to finger axis at joints
    for s in ('l', 'r'):
        for f in range(1, 6):
            for k in (2, 3) if f > 1 else (3,):
                a = jp(f'{s}-finger-{f}-{k}'); b = jp(f'{s}-finger-{f}-{k+1}')
                ax_ = (b - a) / np.linalg.norm(b - a)
                d = (P - a) @ ax_
                rad = np.linalg.norm((P - a) - d[:, None] * ax_, axis=1)
                band = (1 - smooth(0.0, 0.07, np.abs(d))) * (1 - smooth(0.12, 0.2, rad))
                lines = smooth(0.4, 0.95, np.cos(d * 2 * np.pi / 0.025 + 0.4 * fbm(P, 30, 2, seed=rs + 21)))
                h -= band * lines * 0.9 * M['hand']
    # knuckle callus bumps & palm creases
    h += M['knuckle'] * (0.6 + 0.4 * fbm(P, 40, 2, seed=rs + 22, texel=TEXEL)) * 0.3
    pl = M['palm'] * (1 - smooth(0.0, 0.012, np.abs(fbm(P, 2.5, 2, seed=rs + 23)))) * 0.9
    h -= pl
    # elbow / knee wrinkle patches
    ek = np.maximum(M['elbow'], M['knee'] * 0.7)
    h -= ek * smooth(0.5, 0.95, np.abs(fbm(P * np.array([1, 4, 1], np.float32), 12, 2, seed=rs + 24))) * 0.6
    # scars relief
    h += sh * 0.9 * var['scars']
    # veins raised
    h += vein * 0.9
    # stubble roughness bumps
    h += stub * 0.25 * stub_n
    # lips vertical micro furrows
    lf = smooth(0.6, 0.98, np.sin(x * 2 * np.pi / 0.03 + 0.8 * fbm(P, 20, 2, seed=rs + 25)))
    h -= M['lips'] * lf * 0.35
    # nails smooth
    h = h * (1 - nm * 0.85)
    # ---------- roughness
    rough = 0.52 + 0.04 * mot_m
    rough += -0.12 * M['tzone'] - 0.06 * M['nose'] - 0.18 * M['lips'] + 0.06 * M['palm'] + 0.1 * M['knuckle'] + 0.08 * M['elbow']
    rough += 0.08 * M['knee'] + 0.12 * M['sole'] + 0.06 * stub - 0.25 * nm - 0.08 * sc + 0.05 * pores + 0.06 * M['shin']
    rough -= 0.05 * M['eyesocket'] * M['lid']
    rough = helpers_rough(rough)
    # ---------- translucency (thin -> 1)
    thick = BK['thick']
    trans = np.clip(1 - thick, 0, 1)
    trans = np.clip(trans * 1.25 + 0.5 * M['ear'] + 0.2 * M['nose'] * M['nosetip'], 0, 1)
    # ---------- cavity AO
    hc = h - blur_field(h, 3)
    cav = np.clip(1 + 0.35 * np.minimum(hc, 0), 0.5, 1)
    ao = np.clip(BK['ao_local'], 0, 1) ** 0.6 * cav
    print('build', var['id'], round(time.time() - t0, 1), 's')
    return dict(col=col, h=h, rough=np.clip(rough, 0.15, 0.95), trans=trans, ao=ao, M=M, sc=sc, stub=stub)


EYE_C = {}


def helpers_albedo(col, var):
    col = col.copy()
    # teeth
    for g in ('helper-upper-teeth', 'helper-lower-teeth'):
        k = gname == g
        tn = fbm(P[k], 30, 3, seed=31)
        tc = np.array([0.72, 0.66, 0.55]) * (0.92 + 0.06 * tn)[:, None]
        gum = smooth(0.1, -0.05, (P[k, 1] - 6.7) * (1 if g.endswith('upper-teeth') else -1) + 0.0) * 0
        col[k] = tc
    k = gname == 'helper-tongue'
    col[k] = np.array([0.45, 0.13, 0.13]) * (0.85 + 0.15 * fbm(P[k], 40, 2, seed=32))[:, None]
    for s, sg in (('l', 1), ('r', -1)):
        k = gname == f'helper-{s}-eye'
        if not k.any(): continue
        c = P[k].mean(0); fwd = np.array([0, 0, 1.0])
        rr = np.linalg.norm(P[k] - c, axis=1).mean()
        EYE_C[s] = (c, rr)
        d = P[k] - c; dn = d / np.linalg.norm(d, axis=1, keepdims=True)
        ang = np.degrees(np.arccos(np.clip(dn @ fwd, -1, 1)))
        col[k] = eye_shade(ang, np.arctan2(dn[:, 1], dn[:, 0]), var, P[k])
    for g in NAMES:
        if 'eyelash' in g:
            col[gname == g] = np.array(var['hair_rgb']) * 0.5
    return col


def eye_shade(ang, phi, var, Pk=None):
    """ang: degrees from eye axis, phi: polar angle. iris radius ~ 30deg, pupil ~11deg."""
    ir = np.array(var['iris_rgb']); ir2 = np.array(var['iris2_rgb'])
    rnorm = ang / 30.0
    # fibres: radial streaks
    rng = np.random.RandomState(7)
    fib = np.zeros_like(ang)
    for k, a in zip((60, 97, 151), (0.5, 0.3, 0.2)):
        ph = rng.rand() * 6.28
        fib += a * np.sin(phi * k + ph + 3 * np.sin(phi * 7 + rnorm * 4))
    collar = np.exp(-((rnorm - 0.55) / 0.12) ** 2)
    iris = ir[None] * (0.75 + 0.25 * fib[:, None]) * (1 - 0.35 * np.clip(rnorm, 0, 1)[:, None])
    iris = iris * (1 - collar[:, None] * 0.5) + ir2[None] * collar[:, None] * 0.5 * (1 + 0.3 * fib[:, None])
    limbal = smooth(0.82, 1.0, rnorm)
    iris = iris * (1 - 0.7 * limbal[:, None])
    pupil = 1 - smooth(0.33, 0.38, rnorm)
    sclera = np.array([0.80, 0.74, 0.70])
    # veins: thin red lines growing from periphery
    vv = np.abs(np.sin(phi * 13 + 2.5 * np.sin(phi * 5 + ang * 0.05))) ** 40 * smooth(45, 90, ang)
    vv2 = np.abs(np.sin(phi * 29 + 1.7 + 2 * np.sin(ang * 0.11))) ** 60 * smooth(55, 95, ang)
    sc = sclera[None] * (1 - 0.06 * smooth(40, 110, ang)[:, None])
    sc = sc * (1 - np.clip(vv + vv2 * 0.7, 0, 1)[:, None] * np.array([0.1, 0.45, 0.45])[None] * var.get('eye_red', 0.5))
    isr = 1 - smooth(1.0, 1.08, rnorm)
    out = sc * (1 - isr[:, None]) + iris * isr[:, None]
    out = out * (1 - pupil[:, None]) + np.array([0.012, 0.01, 0.01]) * pupil[:, None]
    return out


def helpers_rough(r):
    r = r.copy()
    for g, v in (('helper-upper-teeth', 0.2), ('helper-lower-teeth', 0.2), ('helper-tongue', 0.35), ('helper-l-eye', 0.05), ('helper-r-eye', 0.05)):
        r[gname == g] = v
    return r


# ---------------------------------------------------------------- image helpers
def to_img(vals, ch=None, fill=0.0):
    vals = np.asarray(vals, np.float32)
    shp = (N, N) if vals.ndim == 1 else (N, N, vals.shape[1])
    im = np.full(shp, fill, np.float32); im[yy, xx] = vals
    return im


_LAB = None


def dilate(im):
    """fill every non-covered texel with the value of the nearest covered texel (seam-safe at all mips)."""
    global _LAB
    if _LAB is None:
        inv = (~VALID).astype(np.uint8)
        _, lab = cv2.distanceTransformWithLabels(inv, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
        zy, zx = np.where(inv == 0)
        # labels index zero pixels in raster order
        LY = np.zeros(lab.max() + 1, np.int32); LX = np.zeros(lab.max() + 1, np.int32)
        LY[lab[zy, zx]] = zy; LX[lab[zy, zx]] = zx
        _LAB = (LY[lab], LX[lab])
    return im[_LAB[0], _LAB[1]]


def blur_field(v, sig):
    im = dilate(to_img(v))
    b = cv2.GaussianBlur(im, (0, 0), sig)
    return b[yy, xx]


def normal_from_height(h, strength):
    """tangent-space (OpenGL, +Y = +V) normal from per-texel height; mask-aware differences so islands never sample
    across seams. h in micro units, strength scales to world slope."""
    H = to_img(h); V_ = VALID
    def diff(axis):
        f = np.roll(H, -1, axis); b = np.roll(H, 1, axis)
        fv = np.roll(V_, -1, axis); bv = np.roll(V_, 1, axis)
        return np.where(fv & bv, (f - b) * 0.5, np.where(fv, f - H, np.where(bv, H - b, 0)))
    gx = diff(1)[yy, xx]; gy = diff(0)[yy, xx]
    lu = np.linalg.norm(DU, axis=1) / N; lv = np.linalg.norm(DV, axis=1) / N
    sx = -gx / (lu + 1e-6) * strength
    sy = gy / (lv + 1e-6) * strength  # image y down == -v
    n = np.stack([sx, sy, np.ones_like(sx)], 1); n /= np.linalg.norm(n, axis=1, keepdims=True)
    return n


def lin2srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def save(img, path, size=None):
    a = np.clip(np.nan_to_num(img), 0, 1)
    if size and size != a.shape[0]:
        a = cv2.resize(a, (size, size), interpolation=cv2.INTER_AREA)
    a8 = (a * 255 + 0.5).astype(np.uint8)
    ext = os.path.splitext(path)[1].lower()
    mode = 'L' if a8.ndim == 2 else ('RGBA' if a8.shape[2] == 4 else 'RGB')
    im = Image.fromarray(a8, mode)
    if ext == '.webp':
        im.save(path, quality=90, method=6)
    elif ext == '.jpg':
        im.save(path, quality=90, optimize=True, subsampling=0)
    else:
        im.save(path, optimize=True)
    return path


# ---------------------------------------------------------------- AO / thickness bakes (Blender 1024 -> 2048)
def _bk(n):
    a = np.load(SCR + '/bk_%s.npy' % n) if os.path.exists(SCR + '/bk_%s.npy' % n) else None
    if a is None:
        import bpy
        im = bpy.data.images.load(ROOT + '/bake/bake_%s.exr' % n)
        w, hh = im.size; a = np.array(im.pixels[:], np.float32).reshape(hh, w, 4)[::-1, :, 0]
        np.save(SCR + '/bk_%s.npy' % n, a)
    a = cv2.resize(a, (N, N), interpolation=cv2.INTER_CUBIC)
    return a[yy, xx]


BK = {k: _bk(k) for k in ('ao_local', 'ao_wide', 'thick')}
