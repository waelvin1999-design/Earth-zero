import numpy as np, base64, json
O = np.load('fit_s.npy', allow_pickle=True).item(); A = '/home/user/Earth-zero/mma-manager/assets/hero/'
blob = bytearray(); lay = {}
for name, d in O.items():
    k = name[5:]; L = {'n': int(d['n']), 'g1': int(d.get('g1', 0))}
    for f in ['idx', 'uv', 'nrm', 'c3', 'ba', 'd', 'j', 'w']:
        while len(blob) % 4: blob.append(0)
        a = np.ascontiguousarray(d[f]); L[f] = [len(blob), int(a.size)]; blob += a.tobytes()
    lay[k] = L
tex = {f'{k}_{m}': 'data:image/webp;base64,' + base64.b64encode(open(A + f'gear_{k}_{m}_512.webp', 'rb').read()).decode() for k in ['shorts'] for m in ['n', 'orm']}
s = "// Fight gear (gloves, shorts, wraps) fitted to the in-game body: each vertex is tied to a body triangle (c3 + bary ba) plus an offset d,\n// so it follows every fighter's shape and morphs. Built by art_src/hero/gear/fit_game.py + pack_game.py from the original gear meshes. Original work.\n"
s += 'window.HERO_GEAR=' + json.dumps({'lay': lay, 'bin': base64.b64encode(bytes(blob)).decode(), 'tex': tex}) + ';\n'
open('/home/user/Earth-zero/mma-manager/js/vendor/gear.js', 'w').write(s); print(len(s))
