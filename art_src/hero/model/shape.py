"""Hero body shape: MakeHuman CC0 targets (data only) -> original athletic middleweight.
Writes out/V_hero.npy (rest verts, blender metres) and out/wc_fly.npy / out/wc_heavy.npy deltas."""
import numpy as np, mh
OUT = 'out/'
MAC = dict(gender=1.0, age=0.5, muscle=0.82, weight=0.42, height=0.52, proportions=0.8, race=(0.30, 0.12, 0.58))
FACE = {  # original face: broad-jawed, slightly crooked boxer nose, heavy brow, deep-set eyes
 'nose/nose-hump-incr': .45, 'nose/nose-width2-incr': .35, 'nose/nose-width3-incr': .25, 'nose/nose-flaring-incr': .3,
 'nose/nose-point-width-incr': .3, 'nose/nose-trans-in': .08, 'nose/nose-greek-decr': .3, 'nose/nose-point-down': .15,
 'chin/chin-width-incr': .45, 'chin/chin-prominent-incr': .35, 'chin/chin-bones-incr': .55, 'chin/chin-height-incr': .15,
 'chin/chin-cleft-incr': .25, 'head/head-square': .45, 'head/head-fat-decr': .35, 'head/head-age-incr': .12,
 'forehead/forehead-nubian-incr': .25, 'forehead/forehead-temple-decr': .3,
 'eyebrows/eyebrows-trans-down': .3, 'eyebrows/eyebrows-angle-down': .25,
 'eyes/l-eye-push1-in': .25, 'eyes/r-eye-push1-in': .22, 'eyes/l-eye-height2-decr': .2, 'eyes/r-eye-height2-decr': .2,
 'eyes/l-eye-bag-decr': .3, 'eyes/r-eye-bag-decr': .3, 'eyes/l-eye-eyefold-down': .25, 'eyes/r-eye-eyefold-down': .25,
 'cheek/l-cheek-bones-incr': .4, 'cheek/r-cheek-bones-incr': .4, 'cheek/l-cheek-volume-decr': .45, 'cheek/r-cheek-volume-decr': .45,
 'cheek/l-cheek-inner-decr': .3, 'cheek/r-cheek-inner-decr': .3,
 'mouth/mouth-lowerlip-volume-incr': .2, 'mouth/mouth-upperlip-volume-decr': .15, 'mouth/mouth-scale-horiz-incr': .15,
 'mouth/mouth-angles-down': .12, 'mouth/mouth-laugh-lines-in': .25,
 'ears/l-ear-flap-incr': .35, 'ears/r-ear-flap-incr': .2, 'ears/l-ear-lobe-decr': .3, 'ears/r-ear-lobe-decr': .3,
 'ears/l-ear-wing-incr': .25, 'ears/r-ear-wing-incr': .15,
 'neck/neck-scale-horiz-incr': .55, 'neck/neck-scale-depth-incr': .35, 'neck/measure-neck-circ-incr': .5,
 'neck/neck-back-scale-depth-incr': .3,
 'torso/torso-vshape-incr': .55, 'torso/torso-muscle-dorsi-incr': .55, 'torso/torso-muscle-pectoral-incr': .45,
 'torso/measure-waist-circ-decr': .25, 'stomach/stomach-tone-incr': .6,
 'arms/l-upperarm-muscle-incr': .4, 'arms/r-upperarm-muscle-incr': .4, 'arms/l-lowerarm-muscle-incr': .45, 'arms/r-lowerarm-muscle-incr': .45,
 'arms/l-upperarm-shoulder-muscle-incr': .45, 'arms/r-upperarm-shoulder-muscle-incr': .45,
 'legs/l-upperleg-muscle-incr': .4, 'legs/r-upperleg-muscle-incr': .4, 'legs/l-lowerleg-muscle-incr': .45, 'legs/r-lowerleg-muscle-incr': .45,
 'legs/l-upperleg-fat-decr': .3, 'legs/r-upperleg-fat-decr': .3,
}
def build(mac_over=None, face=True):
    m = dict(MAC); m.update(mac_over or {})
    o = mh.load_obj(); V = o['v'].copy() + mh.macro_delta(**m)
    if face:
        import os
        for k, w in FACE.items():
            if os.path.exists(mh.T + '/' + k + '.target.gz'): V += w * mh.target(k)
            else: print('missing', k)
    return V
if __name__ == '__main__':
    V = build(); np.save(OUT + 'V_hero.npy', V)
    fly = build(dict(muscle=0.72, weight=0.30, height=0.30)); heavy = build(dict(muscle=0.92, weight=0.68, height=0.66))
    np.save(OUT + 'wc_fly.npy', fly - V); np.save(OUT + 'wc_heavy.npy', heavy - V)
    b = V[:13380]; print('height m', b[:, 2].max() - b[:, 2].min(), 'width', np.ptp(b[:, 0]))
