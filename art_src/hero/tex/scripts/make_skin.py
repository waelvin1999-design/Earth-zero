# Build all hero skin textures: masters (2048, art_src/hero/tex/out) + runtime (1024, mma-manager/assets/hero).
# usage: python3 make_skin.py [--hero-only]
import sys, os, json, numpy as np, time
sys.path.insert(0, os.path.dirname(__file__))
import skin_gen as S
from noise3 import fbm, worley, smooth

P, NR, x, y, z, ax = S.P, S.NR, S.x, S.y, S.z, S.ax
OUT, ASSET = S.OUT, S.ASSET
os.makedirs(ASSET, exist_ok=True)
t0 = time.time()
MC = S.SCR + '/regions_cache.npz'
if os.path.exists(MC) and '--fresh' not in sys.argv:
    _z = np.load(MC); M = {k: _z[k] for k in _z.files}
else:
    M = S.regions(); np.savez(MC, **M)
print('regions', time.time() - t0)


def img(v):
    return S.dilate(S.to_img(v))


def albedo_img(col, tint):
    return S.lin2srgb(img(col * np.array(tint)))


def runtime_masks():
    jp = S.jp
    # R bruise susceptibility (orbital, cheekbone, jaw, ribs/liver, outer thighs, shins, upper arms)
    nb = 0.6 + 0.4 * fbm(P, 3.0, 3, seed=71)
    br = np.maximum.reduce([
        S.mirror_ell((0.33, 7.25, 1.4), (0.3, 0.22, 0.3), 0.6),
        S.mirror_ell((0.55, 7.0, 1.15), (0.25, 0.2, 0.3), 0.6),
        S.mirror_ell((0.55, 6.45, 0.9), (0.25, 0.22, 0.4), 0.6),
        S.soft_ell((-1.1, 3.4, 0.6), (0.6, 0.7, 0.9), 0.6),   # liver side (fighter's right)
        S.soft_ell((1.1, 3.4, 0.6), (0.6, 0.7, 0.9), 0.6),
        S.mirror_ell((1.9, -1.6, 0.2), (0.6, 1.4, 0.8), 0.6),  # outer thighs (leg kicks)
        S.mirror_ell((1.4, -1.8, 0.6), (0.55, 1.3, 0.6), 0.6),
        S.mirror_ell((2.3, 4.5, 0.3), (0.5, 0.6, 0.6), 0.6),   # upper arms (blocking)
        M['shin'] * 0.9,
    ]) * nb
    # G swelling (brow ridge, cheekbones, under-eye, lips, ears, forehead, nose)
    sw = np.maximum.reduce([
        S.mirror_ell((0.33, 7.5, 1.4), (0.3, 0.1, 0.25), 0.6),
        S.mirror_ell((0.33, 7.15, 1.4), (0.22, 0.1, 0.25), 0.6),
        S.mirror_ell((0.55, 6.98, 1.2), (0.22, 0.17, 0.3), 0.6),
        M['lips'], M['ear'] * 0.9, M['nose'] * 0.7,
        S.soft_ell((0, 7.8, 1.3), (0.45, 0.2, 0.3), 0.6) * 0.6,
    ]) * S.BODY
    # B cut sites: thin lines; value ramps to 1 at line core so `mask > 1 - severity` reveals cut progressively
    cut = np.zeros(len(P), np.float32)
    wob = 0.004 * fbm(P, 40, 2, seed=72)
    for a, b, w in [((0.2, 7.6, 1.42), (0.48, 7.53, 1.33), 0.03), ((-0.2, 7.6, 1.42), (-0.48, 7.53, 1.33), 0.03),
                    ((0.35, 7.05, 1.38), (0.6, 6.98, 1.2), 0.025), ((-0.35, 7.05, 1.38), (-0.6, 6.98, 1.2), 0.025),
                    ((-0.04, 7.15, 1.66), (0.05, 7.08, 1.7), 0.02), ((0.08, 6.6, 1.6), (0.12, 6.54, 1.57), 0.02),
                    ((-0.15, 7.85, 1.25), (0.15, 7.82, 1.27), 0.03), ((0.05, 6.33, 1.47), (-0.1, 6.3, 1.45), 0.02)]:
        d, t = S.seg_dist(a, b)
        taper = np.clip(np.sin(np.clip(t, 0, 1) * np.pi), 0, 1) ** 0.6
        cut = np.maximum(cut, (1 - smooth(0.0, w, d + wob)) * taper)
    # A flush (exertion redness): face, ears, neck, upper chest
    fl = np.clip(M['head'] * (1 - M['scalp']) * (0.6 + 0.4 * M['cheek']) + M['ear'] * 0.8 + M['neck'] * 0.6
                 + S.soft_ell((0, 4.9, 0.9), (1.2, 0.5, 0.8), 0.6) * 0.5, 0, 1) * (0.85 + 0.15 * fbm(P, 4, 2, seed=73))
    masks = np.stack([np.clip(br, 0, 1), np.clip(sw, 0, 1), np.clip(cut, 0, 1), np.clip(fl, 0, 1)], 1) * S.BODY[:, None]
    # sweat: R wet zone, G bead height, B bead id (reveal threshold), A drip runnels
    wet = np.clip(np.maximum.reduce([
        M['head'] * (1 - smooth(6.7, 6.5, y) * 0) * (0.6 + 0.4 * M['tzone']) * (1 - M['lips'] * 0.5),
        M['neck'] * 0.9, S.soft_ell((0, 4.4, 0.8), (1.3, 1.2, 0.9), 0.6) * 0.8,
        S.soft_ell((0, 4.0, -0.5), (1.4, 1.8, 0.8), 0.6) * 0.9, M['armpit'],
        S.soft_ell((0, 2.5, 0.9), (1.0, 1.0, 0.7), 0.6) * 0.6, M['shoulders'] * 0.6]), 0, 1) * S.BODY
    F1, F2, ID = worley(P, 55.0, seed=74, jitter=1.0)
    bead = (1 - smooth(0.0, 0.42, F1)) ** 1.5 * (ID < 0.55)
    F1b, _, IDb = worley(P, 22.0, seed=75)
    big = (1 - smooth(0.0, 0.32, F1b)) ** 1.5 * (IDb < 0.25)
    beads = np.clip(np.maximum(bead, big), 0, 1)
    bid = np.where(F1b < 0.32 * 1.0, IDb / 0.25, ID / 0.55)
    run = (1 - smooth(0.0, 0.05, np.abs(fbm(P * np.array([5, 0.25, 5], np.float32), 3.0, 2, seed=76)))) * smooth(0.0, 0.5, NR[:, 1] * -0 + 1 - np.abs(NR[:, 1]))
    sweat = np.stack([wet, beads * S.BODY, np.clip(bid, 0, 1), run * wet], 1)
    return masks, sweat


def main(hero_only=False):
    vars_ = S.VARIANTS
    hero = vars_[0]
    R = S.build(hero, M)
    alb = albedo_img(R['col'], hero['tint'])
    S.save(alb, OUT + '/skin_albedo_2048.png')
    S.save(alb, ASSET + '/skin_albedo.webp', 1024)
    S.save(alb, ASSET + '/skin_albedo.jpg', 1024)
    nrm = S.normal_from_height(R['h'], 0.0028)
    nimg = img(nrm * 0.5 + 0.5)
    S.save(nimg, OUT + '/skin_detail_n_2048.png'); S.save(nimg, ASSET + '/skin_detail_n.png', 1024)
    orm = np.stack([R['ao'], R['rough'], R['trans']], 1)
    oimg = img(orm)
    S.save(oimg, OUT + '/skin_ort_2048.png'); S.save(oimg, ASSET + '/skin_ort.png', 1024)
    np.save(S.SCR + '/hero_height.npy', S.to_img(R['h']))
    masks, sweat = runtime_masks()
    mimg = img(masks); S.save(mimg, OUT + '/skin_masks_2048.png'); S.save(mimg, ASSET + '/skin_masks.png', 1024)
    simg = img(sweat); S.save(simg, OUT + '/skin_sweat_2048.png'); S.save(simg, ASSET + '/skin_sweat.png', 1024)
    if not hero_only:
        for v in vars_[1:]:
            Rv = S.build(v, M)
            a = albedo_img(Rv['col'], v['tint'])
            S.save(a, OUT + f'/skin_albedo_{v["id"]}_2048.png')
            S.save(a, ASSET + f'/skin_albedo_{v["id"]}.webp', 1024)
    json.dump(vars_, open(ASSET + '/skin_variants.json', 'w'), indent=1)
    print('done', time.time() - t0)


if __name__ == '__main__':
    main('--hero-only' in sys.argv)
