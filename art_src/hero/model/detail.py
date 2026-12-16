"""Procedural anatomical detail field for the hero high-res sculpt.
compute(Vh, Nh, Lop, ctx) -> per-vertex height (metres, along normal).
All anatomy is placed relative to rig joints / MakeHuman joint cubes of the shaped body, so it
follows the weight-class shape.  Left side features are built then mirrored (x -> -x)."""
import numpy as np
from scipy.spatial import cKDTree

def nrm(v):
    v = np.asarray(v, float); return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)

class Field:
    def __init__(s, Vh, Nh, surf, J, C):
        s.V, s.N, s.surf, s.J, s.C = Vh, Nh, surf, J, C
        s.H = np.zeros(len(Vh)); s.M = np.zeros(len(Vh))  # M: muscle mass accumulator
        s.kd = cKDTree(Vh)
        s.rng = np.random.default_rng(7)

    # ---------- primitives ----------
    def _near(s, pts, rad):
        lo = pts.min(0) - rad; hi = pts.max(0) + rad
        return np.where(np.all((s.V > lo) & (s.V < hi), 1))[0]

    def capsule(s, A, B, r, amp=1.0, r2=None, tgt='M', face=None):
        """soft muscle belly: bump inside radius around segment AB (radius tapers r->r2 ends rounded)"""
        A, B = np.asarray(A), np.asarray(B); r2 = r if r2 is None else r2
        idx = s._near(np.stack([A, B]), max(r, r2))
        if not len(idx): return
        P = s.V[idx]; ab = B - A; L2 = ab @ ab
        t = np.clip(((P - A) @ ab) / L2, 0, 1)
        d = np.linalg.norm(P - (A + t[:, None] * ab), axis=1)
        rr = r + (r2 - r) * t
        # belly profile: fuller in the middle of the muscle, tapering to tendons
        taper = np.sin(np.pi * np.clip(t, 0, 1)) ** 0.6
        x = np.clip(1 - (d / rr) ** 2, 0, None) ** 2 * taper
        if face is not None:  # only the side facing 'face' direction
            x *= np.clip((s.N[idx] @ nrm(face)) * 1.6, 0, 1)
        getattr(s, tgt)[idx] += amp * x

    def line(s, pts, w, amp, step=0.0012, noise=0.0, taper=True, mask_dir=None):
        """ridge (amp>0, veins/tendons) or groove (amp<0) along a 3D polyline on the surface"""
        pts = np.asarray(pts, float)
        seg = np.linalg.norm(np.diff(pts, axis=0), axis=1); L = np.concatenate([[0], np.cumsum(seg)])
        n = max(2, int(L[-1] / step)); u = np.linspace(0, L[-1], n)
        P = np.stack([np.interp(u, L, pts[:, k]) for k in range(3)], 1)
        tt = u / L[-1]
        wv = w * (1 + noise * np.sin(tt * 37 + s.rng.uniform(0, 6)) * 0.5)
        av = amp * (np.sin(np.pi * np.clip(tt, 0, 1)) ** 0.35 if taper else np.ones(n))
        idx = s._near(P, 3 * w)
        if not len(idx): return
        kd = cKDTree(P); d, j = kd.query(s.V[idx], distance_upper_bound=3 * w)
        ok = np.isfinite(d); d, j, ii = d[ok], j[ok], idx[ok]
        h = av[j] * np.exp(-(d / wv[j]) ** 2)
        if mask_dir is not None: h *= np.clip(s.N[ii] @ nrm(mask_dir) * 2, 0, 1)
        s.H[ii] += h

    def bump(s, c, r, amp, tgt='H'):
        idx = s._near(np.asarray([c]), r)
        if not len(idx): return
        d = np.linalg.norm(s.V[idx] - c, axis=1)
        getattr(s, tgt)[idx] += amp * np.clip(1 - (d / r) ** 2, 0, None) ** 2

    # ---------- helpers on bones ----------
    def bone(s, b):
        h, t, roll, p = s.J[b]; return np.asarray(h), np.asarray(t)

    def at(s, b, t):
        h, tl = s.bone(b); return h + (tl - h) * t

    def ring(s, b, t, ang, ref, inset=0.0):
        """surface point of limb bone b at param t, around the axis at angle ang (deg) from reference dir"""
        h, tl = s.bone(b); ax = nrm(tl - h); o = h + (tl - h) * t
        r0 = nrm(ref - (ref @ ax) * ax); r1 = np.cross(ax, r0)
        a = np.radians(ang); d = np.cos(a) * r0 + np.sin(a) * r1
        p = s.surf(o, d)
        return p - d * inset if p is not None else o

    def path(s, b, spec, ref, inset=0.0, wig=0.0):
        pts = []
        for t, a in spec:
            p = s.ring(b, t, a, ref, inset)
            if wig: p = p + s.rng.normal(0, wig, 3)
            pts.append(p)
        return np.array(pts)


def compute(Vh, Nh, surf, J, C, smooth_fn, mirror_x=True):
    F = Field(Vh, Nh, surf, J, C)
    FWD = np.array([0, -1, 0.]); UP = np.array([0, 0, 1.]); BACK = -FWD
    for side, sx in (('l', 1), ('r', -1)):
        LAT = np.array([sx, 0, 0.])
        jb = lambda n: n + '_' + side
        cube = lambda n: C['joint-%s-%s' % (side, n)]
        sh_h, sh_t = F.bone(jb('upperarm')); el = sh_t
        ua = sh_t - sh_h; la_h, la_t = F.bone(jb('lowerarm')); wr = la_t
        cl_h, cl_t = F.bone(jb('clavicle'))
        th_h, kn = F.bone(jb('thigh')); ca_h, an = F.bone(jb('calf'))
        # ---------------- muscles (mass field) ----------------
        # pectoralis major: fan of fibres from sternum/clavicle to humerus
        ins = sh_h + ua * 0.18 + FWD * 0.03 - LAT * 0.01
        for z, w in ((0.585, 1.0), (0.54, 1.1), (0.495, 1.15), (0.455, 1.0)):
            o = np.array([sx * 0.015, -0.11, z]); o = F.surf(o + BACK * 0.15, FWD) - FWD * 0.022
            F.capsule(o, ins, 0.045, 0.9 * w, r2=0.028)
        F.capsule(cl_h + LAT * 0.04 + FWD * 0.02, ins + UP * 0.02, 0.035, 0.6)  # clavicular head
        # deltoid heads
        acr = cl_t + UP * 0.01; tub = sh_h + ua * 0.45
        F.capsule(acr + FWD * 0.045 - LAT * 0.015, tub + FWD * 0.012, 0.038, 1.0, r2=0.018)
        F.capsule(acr + LAT * 0.03 + UP * 0.01, tub + LAT * 0.015, 0.04, 1.1, r2=0.018)
        F.capsule(acr + BACK * 0.05 - LAT * 0.01, tub + BACK * 0.012, 0.038, 0.9, r2=0.018)
        # biceps / brachialis / triceps
        armfwd = nrm(np.cross(ua, LAT * 1.0)) * (-1)  # anterior direction of the arm in A-pose
        if armfwd @ FWD < 0: armfwd = -armfwd
        F.capsule(sh_h + ua * 0.25 + armfwd * 0.028, el - ua * 0.12 + armfwd * 0.025, 0.033, 1.25, r2=0.02)
        F.capsule(sh_h + ua * 0.55 + armfwd * 0.01 + LAT * 0.02, el - ua * 0.05 + armfwd * 0.01, 0.026, 0.7)
        F.capsule(sh_h + ua * 0.15 - armfwd * 0.03, el - ua * 0.25 - armfwd * 0.025, 0.032, 1.0, r2=0.02)  # long head
        F.capsule(sh_h + ua * 0.2 - armfwd * 0.02 + LAT * 0.022, el - ua * 0.3 - armfwd * 0.02 + LAT * 0.01, 0.028, 1.0, r2=0.015)  # lateral
        # forearm: brachioradialis + extensors + flexors
        fa = wr - el; ffw = nrm(np.cross(fa, LAT)); ffw = ffw if ffw @ FWD < 0 else -ffw
        F.capsule(el - ua * 0.18 + LAT * 0.02, el + fa * 0.6 + LAT * 0.01, 0.026, 1.1, r2=0.012)
        F.capsule(el + fa * 0.05 + LAT * 0.025 - ffw * 0.01, el + fa * 0.7 - ffw * 0.01, 0.024, 1.0, r2=0.01)
        F.capsule(el + fa * 0.05 - LAT * 0.025 + ffw * 0.01, el + fa * 0.65 - LAT * 0.01, 0.026, 1.0, r2=0.01)
        # trapezius upper fibres + middle
        nb = np.array([0, 0.03, 0.74]); F.capsule(nb + LAT * 0.03, acr - LAT * 0.03 + BACK * 0.02, 0.04, 0.9, face=BACK + UP)
        F.capsule(np.array([0, 0.09, 0.56]), acr + BACK * 0.05 - LAT * 0.04, 0.045, 0.6, face=BACK)
        # lats + teres + infraspinatus
        F.capsule(np.array([sx * 0.05, 0.1, 0.3]), sh_h + ua * 0.12 + BACK * 0.02, 0.06, 0.9, r2=0.03, face=BACK + LAT)
        F.capsule(np.array([sx * 0.1, 0.1, 0.5]), sh_h + BACK * 0.04, 0.03, 0.8, face=BACK)
        F.capsule(np.array([sx * 0.07, 0.11, 0.55]), sh_h + BACK * 0.04 + UP * 0.02, 0.035, 0.7, face=BACK)
        # erector spinae column
        F.capsule(np.array([sx * 0.032, 0.1, 0.12]), np.array([sx * 0.03, 0.09, 0.5]), 0.03, 1.0, r2=0.022, face=BACK)
        # serratus anterior fingers (interdigitate with obliques)
        for k in range(4):
            z = 0.47 - k * 0.035; c0 = np.array([sx * 0.125, -0.025 + k * 0.0, z])
            p = F.surf(np.array([0, 0.0, z]), nrm(LAT + FWD * (0.55 - k * 0.05)))
            if p is not None:
                d = nrm(LAT + FWD * 0.5)
                F.capsule(p - d * 0.012 + BACK * 0.02 + UP * 0.012, p - d * 0.012 + FWD * 0.012 - UP * 0.01, 0.013, 0.9)
        # external oblique
        F.capsule(np.array([sx * 0.13, -0.04, 0.33]), np.array([sx * 0.1, -0.07, 0.12]), 0.045, 0.7, face=LAT + FWD)
        # rectus abdominis blocks
        rows = [(0.385, 0.33), (0.322, 0.268), (0.26, 0.205), (0.196, 0.06)]
        for (z0, z1) in rows:
            zc = (z0 + z1) / 2; h = (z0 - z1)
            p = F.surf(np.array([sx * 0.036, 0.0, zc]), FWD)
            if p is None: continue
            a = p - FWD * 0.015 + UP * (h / 2 - 0.012); b = p - FWD * 0.015 - UP * (h / 2 - 0.012)
            F.capsule(a, b, 0.03, 1.0 if z1 > 0.1 else 0.55)
        # glutes
        F.capsule(np.array([sx * 0.05, 0.1, 0.12]), np.array([sx * 0.13, 0.06, -0.02]), 0.08, 0.6, face=BACK)
        # thigh: quads (rectus fem., vastus lat., vastus med. teardrop), sartorius, adductors, hamstrings
        tl = kn - th_h; tfw = FWD; tlat = nrm(LAT - (LAT @ nrm(tl)) * nrm(tl))
        F.capsule(th_h + tl * 0.12 + tfw * 0.06, kn - tl * 0.12 + tfw * 0.045, 0.04, 1.0, r2=0.025)
        F.capsule(th_h + tl * 0.18 + tfw * 0.02 + tlat * 0.06, kn - tl * 0.08 + tfw * 0.02 + tlat * 0.045, 0.045, 1.0, r2=0.022)
        F.capsule(kn - tl * 0.42 + tfw * 0.03 - tlat * 0.04, kn - tl * 0.06 + tfw * 0.03 - tlat * 0.05, 0.034, 1.25, r2=0.026)
        F.capsule(th_h + tl * 0.2 - tlat * 0.06 + tfw * 0.01, kn - tl * 0.35 - tlat * 0.06 - tfw * 0.02, 0.045, 0.8, face=-LAT)
        F.capsule(th_h + tl * 0.15 + BACK * 0.06, kn - tl * 0.12 + BACK * 0.05 + tlat * 0.025, 0.04, 0.9, face=BACK)
        F.capsule(th_h + tl * 0.15 + BACK * 0.06 - tlat * 0.02, kn - tl * 0.12 + BACK * 0.05 - tlat * 0.03, 0.04, 0.9, face=BACK)
        # lower leg: gastrocnemius heads, soleus, tibialis anterior, peroneals
        cl = an - ca_h
        F.capsule(ca_h + cl * 0.08 + BACK * 0.04 - tlat * 0.022, ca_h + cl * 0.5 + BACK * 0.035 - tlat * 0.012, 0.034, 1.3, r2=0.012)
        F.capsule(ca_h + cl * 0.08 + BACK * 0.04 + tlat * 0.02, ca_h + cl * 0.42 + BACK * 0.035 + tlat * 0.012, 0.03, 1.1, r2=0.012)
        F.capsule(ca_h + cl * 0.4 + BACK * 0.03, ca_h + cl * 0.78 + BACK * 0.025, 0.035, 0.6)
        F.capsule(ca_h + cl * 0.12 + FWD * 0.025 + tlat * 0.022, ca_h + cl * 0.7 + FWD * 0.02 + tlat * 0.012, 0.022, 0.8, r2=0.01)
        F.capsule(ca_h + cl * 0.15 + tlat * 0.04, ca_h + cl * 0.7 + tlat * 0.03 + BACK * 0.01, 0.02, 0.6)
        # neck: sternocleidomastoid (mastoid behind ear -> sternum)
        mast = np.array([sx * 0.055, 0.0, 0.83]); stn = np.array([sx * 0.018, -0.085, 0.665])
        F.capsule(mast, stn, 0.022, 1.0, r2=0.014)

        # ---------------- grooves / bony landmarks (height field) ----------------
        # clavicle ridge + supraclavicular fossa
        cpts = [F.surf(cl_h + (cl_t - cl_h) * t + BACK * 0.05, nrm(FWD + UP * 0.6)) for t in np.linspace(0.08, 0.95, 12)]
        cpts = np.array([p for p in cpts if p is not None])
        if len(cpts) > 3:
            F.line(cpts, 0.006, 0.0022)
            F.line(cpts + UP * 0.02 + BACK * 0.01, 0.01, -0.0022)
        # deltopectoral groove & pec lower border
        F.line(np.array([F.surf(p + BACK * 0.1, FWD) for p in np.linspace(cl_t - LAT * 0.04, sh_h + ua * 0.3 - LAT * 0.0, 6)]), 0.006, -0.0018)
        pb = []
        for t in np.linspace(0, 1, 14):
            x = sx * (0.02 + t * 0.14); z = 0.425 + 0.06 * t ** 2
            p = F.surf(np.array([x, 0.0, z]), nrm(FWD + LAT * t * 0.8))
            if p is not None: pb.append(p)
        F.line(np.array(pb), 0.007, -0.0024)
        # ribs hint on the flank below the pec
        for k, z in enumerate((0.42, 0.39, 0.36)):
            rp = [F.surf(np.array([0, 0.0, z - t * 0.03]), nrm(LAT + FWD * (0.9 - t * 0.6))) for t in np.linspace(0, 1, 8)]
            rp = np.array([p for p in rp if p is not None])
            if len(rp) > 2: F.line(rp, 0.004, -0.0007)
        # inguinal (iliac) V-line
        vl = [F.surf(np.array([sx * (0.1 - t * 0.075), 0.0, 0.17 - t * 0.14]), nrm(FWD + LAT * (0.6 - t * 0.5))) for t in np.linspace(0, 1, 10)]
        F.line(np.array([p for p in vl if p is not None]), 0.008, -0.0028)
        # semilunar line (lateral border of rectus)
        sl = [F.surf(np.array([sx * 0.072, 0.0, z]), nrm(FWD + LAT * 0.25)) for z in np.linspace(0.39, 0.1, 10)]
        F.line(np.array([p for p in sl if p is not None]), 0.006, -0.0016)
        # elbow: olecranon bump + lateral epicondyle; wrist ulna head
        F.bump(F.surf(el + armfwd * 0.0, -armfwd) - (-armfwd) * 0.004, 0.012, 0.0018)
        F.bump(F.surf(wr - fa * 0.05, -ffw + LAT * 0.0), 0.008, 0.0012)
        # knee: patella outline + tendon
        pat = F.surf(kn + UP * 0.0 + BACK * 0.02, FWD)
        if pat is not None:
            ang = np.linspace(-0.5, np.pi + 0.5, 18)
            ring = np.array([pat + tlat * 0.024 * np.cos(a) + UP * 0.028 * np.sin(a) for a in ang])
            ring = np.array([F.surf(p + BACK * 0.08, FWD) for p in ring])
            F.line(ring, 0.006, -0.0008)
            F.line(np.array([F.surf(pat + UP * t + BACK * 0.08, FWD) for t in np.linspace(-0.03, -0.075, 6)]), 0.006, 0.0012)
        # tibia crest (shin)
        F.line(np.array([F.surf(ca_h + cl * t + BACK * 0.0, nrm(FWD - tlat * 0.2)) for t in np.linspace(0.12, 0.85, 10)]), 0.005, 0.0008)
        # achilles tendon with hollows either side + malleoli
        ac = np.array([F.surf(ca_h + cl * t, BACK) for t in np.linspace(0.72, 1.02, 8)])
        F.line(ac, 0.006, 0.0018)
        F.line(ac + tlat * 0.016 + FWD * 0.004, 0.006, -0.0018); F.line(ac - tlat * 0.016 + FWD * 0.004, 0.006, -0.0018)
        F.bump(F.surf(an, tlat), 0.012, 0.002); F.bump(F.surf(an + UP * 0.008, -tlat), 0.012, 0.002)
        # wrist flexor tendons (palmar), hand extensor tendons + knuckles + nails
        hh, ht = F.bone(jb('hand'))
        mcp = {f: F.bone(jb(f + '_01'))[0] for f in ('index', 'middle', 'ring', 'pinky')}
        across = mcp['index'] - mcp['pinky']; hdir = nrm(mcp['middle'] - hh)
        dors = nrm(np.cross(across, hdir)); thumb_tip = F.bone(jb('thumb_03'))[1]
        if (thumb_tip - hh) @ dors > 0: dors = -dors
        for k, off in enumerate((-0.006, 0.0, 0.007)):
            pts = [F.surf(wr - fa * t + nrm(across) * off, -dors) for t in np.linspace(0.05, 0.35, 6)]
            pts = np.array([p for p in pts if p is not None])
            if len(pts) > 2: F.line(pts, 0.0028, 0.0011 if k != 1 else 0.0015)
        for f, base in mcp.items():
            pts = [F.surf(hh + (base - hh) * t, dors) for t in np.linspace(0.3, 0.95, 7)]
            pts = np.array([p for p in pts if p is not None])
            if len(pts) > 2: F.line(pts, 0.0034, 0.0006)
            k = F.surf(base, dors)
            if k is not None: F.bump(k, 0.011, 0.0022)
        F.digits = getattr(F, 'digits', [])
        for f in ('thumb', 'index', 'middle', 'ring', 'pinky'):
            segs = [F.bone(jb('%s_0%d' % (f, i))) for i in (1, 2, 3)]
            tip = segs[2][1]
            for i, (a, b) in enumerate(segs):
                ax = nrm(b - a); dd = nrm(dors - (dors @ ax) * ax)
                if f == 'thumb': dd = nrm(np.cross(ax, nrm(across)) * (1 if sx > 0 else -1)); dd = dd if dd @ dors > -0.2 else -dd
                if i >= 1:  # knuckle creases at PIP/DIP (dorsal) and palmar flexion creases
                    c = F.surf(a, dd); cp = F.surf(a, -dd)
                    lat = nrm(np.cross(ax, dd))
                    if c is not None:
                        for o in (-0.0022, 0.0, 0.0022):
                            F.line(np.array([c + ax * o - lat * 0.006, c + ax * o + dd * 0.001, c + ax * o + lat * 0.006]), 0.0008, -0.0004)
                        F.bump(c, 0.006, 0.0008)
                    if cp is not None:
                        F.line(np.array([cp - lat * 0.007, cp - dd * 0.001, cp + lat * 0.007]), 0.0011, -0.0008)
                if i == 2: F.digits.append((a, b, dd))
        # toes: nails from MakeHuman toe joint cubes
        for t in range(1, 6):
            last = 3 if t == 1 else 4
            a = cube('toe-%d-%d' % (t, last - 1)); b = cube('toe-%d-%d' % (t, last))
            F.digits.append((a, b + (b - a) * 0.25, np.array([0, 0, 1.0])))
        # forearm / hand veins
        vref = -dors
        cep = F.path(jb('lowerarm'), [(0.05, 60), (0.3, 40), (0.55, 30), (0.8, 10), (0.98, -10)], -armfwd * 0 + LAT, wig=0.002)
        F.line(cep, 0.0022, 0.0012, noise=0.3)
        bas = F.path(jb('lowerarm'), [(0.1, 150), (0.35, 160), (0.6, 175), (0.9, 185)], LAT, wig=0.002)
        F.line(bas, 0.0022, 0.0011, noise=0.3)
        med = F.path(jb('lowerarm'), [(0.08, 95), (0.35, 105), (0.65, 115), (0.85, 130)], LAT, wig=0.002)
        F.line(med, 0.002, 0.001, noise=0.3)
        F.line(np.array([cep[1], med[1]]), 0.0018, 0.0009)
        upv = F.path(jb('upperarm'), [(0.35, 80), (0.6, 75), (0.85, 70), (1.0, 65)], LAT, wig=0.002)
        F.line(upv, 0.0022, 0.0011, noise=0.3)
        # dorsal hand venous arch
        arch = [F.surf(hh + (mcp[f] - hh) * 0.55, dors) for f in ('index', 'middle', 'ring', 'pinky')]
        arch = np.array([p for p in arch if p is not None])
        if len(arch) > 2:
            F.line(arch, 0.002, 0.0011, noise=0.4)
            for p in arch[[0, 2]]:
                q = F.surf(hh - fa * 0.08 + (p - hh) * 0.2, dors)
                if q is not None: F.line(np.array([p, (p + q) / 2 + dors * 0.001, q]), 0.0019, 0.001)
        # foot dorsal veins / tendons
        fh, ft = F.bone(jb('foot'))
        for k, t in enumerate((1, 3, 5)):
            tip = cube('toe-%d-1' % t)
            pts = [F.surf(an + (tip - an) * s_ + BACK * 0.0, UP) for s_ in np.linspace(0.35, 0.92, 6)]
            pts = np.array([p for p in pts if p is not None])
            if len(pts) > 2: F.line(pts, 0.0026, 0.0009)
        # lower-abdomen vein
        lv = [F.surf(np.array([sx * (0.085 - t * 0.04), 0.0, 0.14 - t * 0.12]), FWD) for t in np.linspace(0, 1, 8)]
        F.line(np.array([p for p in lv if p is not None]) + s_rng(F, 0.0015, 8), 0.0022, 0.0009, noise=0.3)
        # face: eyelid crease, under-eye, nasolabial fold, lip border, temple vein, ear rim
        ec = cube('eye')
        lat = LAT
        crease = [F.surf(ec, nrm(FWD + UP * 0.55 * np.sin(a) + lat * 0.75 * np.cos(a))) for a in np.linspace(0.25, np.pi - 0.15, 12)]
        F.line(np.array([p for p in crease if p is not None]), 0.0012, -0.0009)
        under = [F.surf(ec, nrm(FWD - UP * 0.7 * np.sin(a) + lat * 0.8 * np.cos(a))) for a in np.linspace(0.35, np.pi - 0.5, 10)]
        F.line(np.array([p for p in under if p is not None]), 0.0018, -0.0006)
        nl = [F.surf(np.array([sx * (0.018 + 0.012 * t), -0.05, 0.815 - t * 0.04]), nrm(FWD + lat * 0.3)) for t in np.linspace(0, 1, 8)]
        F.line(np.array([p for p in nl if p is not None]), 0.0025, -0.0011)
    return F


def s_rng(F, sd, n):
    return F.rng.normal(0, sd, (n, 3))
