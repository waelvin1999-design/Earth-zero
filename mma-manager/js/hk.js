// ===== Realistic human kit: loads the CC0 MakeHuman-derived model (js/vendor/human.js) and
// drives its 52-bone skeleton from the procedural pose rig so every existing animation works. =====
const HK = (() => {
  const H = window.HUMAN, T = window.THREE;
  const kit = { ok: false, ready: false, cbs: [], onReady(f) { if (kit.ready) f(); else kit.cbs.push(f); } };
  if (!H || !T || typeof DecompressionStream === 'undefined') return kit;
  kit.ok = true;
  const BI = {}; H.bones.forEach((b, i) => BI[b] = i);
  const HP = H.head.map(h => new T.Vector3(h[0], h[1], h[2]));
  const K = 1.8 / H.height;
  let G = {}, MA = null, MB = null, MC = null, MD = null;

  function arr(buf, name) {
    const [off, n, dt] = H.meta[name];
    const C = { float32: Float32Array, int16: Int16Array, uint16: Uint16Array, uint8: Uint8Array, int8: Int8Array }[dt];
    return new C(buf, off, n);
  }
  function geo(buf, p, keys, uv) {
    const g = new T.BufferGeometry();
    const pos = new Float32Array(arr(buf, p + 'pos')), nv = pos.length / 3;
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    const n = arr(buf, p + 'nrm'), nf = new Float32Array(n.length); for (let i = 0; i < n.length; i++) nf[i] = n[i] / 32767;
    g.setAttribute('normal', new T.BufferAttribute(nf, 3));
    if (uv) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(arr(buf, p + 'uv')), 2));
    g.setAttribute('skinIndex', new T.BufferAttribute(new Uint16Array(arr(buf, p + 'j')), 4));
    const w = arr(buf, p + 'w'), wf = new Float32Array(w.length); for (let i = 0; i < w.length; i++) wf[i] = w[i] / 255;
    g.setAttribute('skinWeight', new T.BufferAttribute(wf, 4));
    const idx = new Uint16Array(arr(buf, p + 'idx'));
    if (H.meta[p + 'band']) { // split into two material groups (main / band)
      const band = arr(buf, p + 'band'), a = [], b = [];
      for (let i = 0; i < idx.length; i += 3) (band[idx[i]] && band[idx[i + 1]] && band[idx[i + 2]] ? b : a).push(idx[i], idx[i + 1], idx[i + 2]);
      g.setIndex(new T.BufferAttribute(new Uint16Array(a.concat(b)), 1)); g.addGroup(0, a.length, 0); g.addGroup(a.length, b.length, 1);
    } else g.setIndex(new T.BufferAttribute(idx, 1));
    if (keys && keys.length) {
      const mp = [], mn = []; let anyN = false;
      for (const k of keys) {
        const I = arr(buf, `${p}m_${k}_i`), P = arr(buf, `${p}m_${k}_p`), ap = new Float32Array(nv * 3), an = new Float32Array(nv * 3);
        for (let j = 0; j < I.length; j++) for (let c = 0; c < 3; c++) ap[I[j] * 3 + c] = P[j * 3 + c] * .15 / 32767;
        if (H.meta[`${p}m_${k}_n`]) { anyN = true; const N = arr(buf, `${p}m_${k}_n`); for (let j = 0; j < I.length; j++) for (let c = 0; c < 3; c++) an[I[j] * 3 + c] = N[j * 3 + c] / 127; }
        mp.push(new T.BufferAttribute(ap, 3)); mn.push(new T.BufferAttribute(an, 3));
      }
      g.morphAttributes.position = mp; if (anyN) g.morphAttributes.normal = mn;
      g.morphTargetsRelative = true;
    }
    g.computeBoundingSphere(); g.boundingSphere.radius *= 1.6;
    return g;
  }
  function imgData(src) {
    return new Promise(res => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); res(x.getImageData(0, 0, c.width, c.height).data); }; im.src = src; });
  }
  (async () => {
    try {
      const bin = Uint8Array.from(atob(H.bin), c => c.charCodeAt(0));
      const buf = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      G.body = geo(buf, 'b_', H.morphs, true); G.eyes = geo(buf, 'e_', H.morphs); G.shorts = geo(buf, 's_', H.sub); G.gloves = geo(buf, 'g_', H.sub);
      for (const g of [G.body, G.eyes, G.shorts, G.gloves]) g._shared = true;
      { const P = G.eyes.attributes.position.array, ms = G.eyes.morphAttributes.position; G.eyeMD = ms.map(m => H.eyes.map(e => { const a = [0, 0, 0]; let n = 0; for (let i = 0; i < P.length / 3; i++) if (Math.sign(P[i * 3]) === Math.sign(e[0])) { for (let c = 0; c < 3; c++) a[c] += m.array[i * 3 + c]; n++; } return a.map(v => v / Math.max(1, n)); })); }
      { const idx = new Uint16Array(arr(buf, 'c_idx')), reg = new Float32Array(arr(buf, 'c_reg')); G.crowd = {};
        for (const k of ['stand', 'cheer', 'sit']) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(arr(buf, 'c_' + k)), 3)); g.setAttribute('reg', new T.BufferAttribute(reg, 1)); g.setIndex(new T.BufferAttribute(idx, 1)); g.computeVertexNormals(); g._shared = true; G.crowd[k] = g; } }
      { const si = G.body.attributes.skinIndex.array, sw = G.body.attributes.skinWeight.array, n = si.length / 4; G.dom = new Array(n);
        for (let i = 0; i < n; i++) { let b = 0; for (let k = 1; k < 4; k++) if (sw[i * 4 + k] > sw[i * 4 + b]) b = k; G.dom[i] = H.bones[si[i * 4 + b]]; } }
      { const P = G.body.attributes.position.array, n = G.dom.length, fw = new Float32Array(n); let hz = 0, hy = 0, c = 0;
        for (let i = 0; i < n; i++) if (G.dom[i] === 'head') { hy += P[i * 3 + 1]; hz += P[i * 3 + 2]; c++; }
        hy /= c; hz /= c;
        for (let i = 0; i < n; i++) if (G.dom[i] === 'head') { const z = P[i * 3 + 2] - hz, y = P[i * 3 + 1] - hy; fw[i] = Math.max(0, Math.min(1, (z - .01) / .05)) * Math.max(0, Math.min(1, (y + .1) / .05)) * Math.max(0, Math.min(1, (.09 - y) / .04)); }
        G.body.setAttribute('aFace', new T.BufferAttribute(fw, 1)); }
      G.sc = new Uint8Array(arr(buf, 'b_sc'));
      G.needPalm = true; G.bd = new Uint8Array(arr(buf, 'b_bd'));
      [MA, MB, MC, MD] = await Promise.all([imgData(H.maskA), imgData(H.maskB), imgData(H.maskC), imgData(H.maskD)]);
      { const uv = G.body.attributes.uv.array, nr = G.body.attributes.normal.array; G.palm = {};
        for (const sd of ['l', 'r']) { const d = new T.Vector3(); let n = 0;
          for (let i = 0; i < G.dom.length; i++) { const b = G.dom[i]; if (!b.endsWith('_' + sd) || !/^(index|middle|ring|pinky)_03/.test(b)) continue;
            const px = Math.min(1023, Math.max(0, Math.floor(uv[i * 2] * 1024))), py = Math.min(1023, Math.max(0, Math.floor((1 - uv[i * 2 + 1]) * 1024)));
            if (MB[(py * 1024 + px) * 4] > 120) { d.x += nr[i * 3]; d.y += nr[i * 3 + 1]; d.z += nr[i * 3 + 2]; n++; } }
          G.palm[sd] = n ? d.negate().normalize() : new T.Vector3(0, 0, 1); } }
      H.bin = null;
      kit.ready = true; kit.cbs.splice(0).forEach(f => { try { f(); } catch (e) { console.error(e); } });
    } catch (e) { console.error('human load failed', e); kit.ok = false; }
  })();

  // ---- skin texture compositing (cached per look) ----
  const texCache = new Map();
  const hex = c => { const o = new T.Color(c); return [o.r * 255, o.g * 255, o.b * 255]; };
  const lightOf = h => { const c = parseInt(String(h || '#222').slice(1), 16), r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255; return (Math.max(r, g, b) + Math.min(r, g, b)) / 510; };
  const hash = s => [...String(s)].reduce((t, c) => (t * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const sst = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  // fill in hairstyle / beard / tattoo / eye colour deterministically for any look (old saves, NPCs)
  function fillLook(look, fid) {
    if (look.hfix && look.hs != null && look.bs != null && look.tat != null && look.eye) return look;
    const q = rng(hash(fid || look.skin + look.hair)), dk = 1 - lightOf(look.skin);
    if (!look.hfix && dk > .45 && lightOf(look.hair) > .2) look.hair = ['#1b1410', '#222', '#2a1a10'][Math.floor(q() * 3)];
    look.hfix = 1;
    if (look.hs == null) look.hs = look.bald ? (q() < .6 ? 0 : 1) : dk > .55 ? [1, 1, 2, 4, 4, 7, 0, 6][Math.floor(q() * 8)] : [1, 2, 2, 3, 3, 5, 6, 8, 1, 2][Math.floor(q() * 10)];
    if (look.bs == null) look.bs = look.beard ? [1, 2, 2, 3, 4, 5][Math.floor(q() * 6)] : q() < .35 ? 1 : 0;
    if (look.tat == null) { const t = q(); look.tat = t < .45 ? 0 : t < .6 ? 1 : t < .72 ? 2 : t < .82 ? 4 : t < .92 ? 3 : 7; look.tsd = Math.floor(q() * 1e6); }
    if (!look.eye) look.eye = dk < .35 && q() < .45 ? ['#4b6f8f', '#5e7d4a', '#6c8aa8', '#7a6a42'][Math.floor(q() * 4)] : ['#3b2a1e', '#2a1d14', '#4a3222'][Math.floor(q() * 3)];
    return look;
  }
  kit.fillLook = fillLook;
  // ---- crowd of real (low-poly) people: one InstancedMesh per pose, per-instance clothing colours ----
  const SKINS = ['#f1c9a5', '#e0ac85', '#c68e65', '#a86f4a', '#7d4f32', '#5a3a26', '#f5d5b8'], HAIRS = ['#1b1410', '#3b2516', '#6b4423', '#a07240', '#d8b36a', '#222', '#777'];
  const SHIRTS = ['#111', '#1d1d1d', '#e8e8e8', '#b3261e', '#1d3f9a', '#2f6b4f', '#555', '#8a3b3b', '#d8b33a', '#3a5f8f', '#6b3fa0', '#222'], PANTS = ['#1a2333', '#222', '#3b3f46', '#2a3d5c', '#4a4038', '#111'];
  function crowdMat(dim) {
    const m = new T.MeshLambertMaterial({ color: '#ffffff' });
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float reg; attribute vec3 cSkin; attribute vec3 cShirt; attribute vec3 cPants; attribute vec3 cHair; varying vec3 vCol;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCol = reg < .5 ? cSkin : reg < 1.5 ? cShirt : reg < 2.5 ? cPants : reg < 3.5 ? vec3(.06) : cHair;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCol;').replace('vec4 diffuseColor = vec4( diffuse, opacity );', `vec4 diffuseColor = vec4( diffuse * vCol * ${dim ? '.55' : '1.0'}, opacity );`);
    };
    return m;
  }
  kit.crowd = (pts, dim) => { // pts: [x, y, z, standing]; returns {meshes, list}
    if (!G.crowd) return null;
    const n = pts.length, col = new T.Color(), mk = k => { const a = new Float32Array(n * 3); return [a, k]; };
    const attrs = [mk('cSkin'), mk('cShirt'), mk('cPants'), mk('cHair')];
    pts.forEach((p, i) => { [SKINS, SHIRTS, PANTS, HAIRS].forEach((L, j) => { col.set(L[Math.floor(Math.random() * L.length)]).convertSRGBToLinear(); col.toArray(attrs[j][0], i * 3); }); });
    const mat = crowdMat(dim), meshes = {};
    for (const k of ['stand', 'cheer', 'sit']) {
      const g = G.crowd[k].clone(); for (const [a, nm] of attrs) g.setAttribute(nm, new T.InstancedBufferAttribute(a, 3));
      const im = new T.InstancedMesh(g, mat, n); im.frustumCulled = false; im.castShadow = false; meshes[k] = im;
    }
    const list = pts.map(([x, y, z, st]) => ({ x, y, z, base: st ? 'stand' : 'sit', s: .9 + Math.random() * .18, ry: Math.atan2(-x, -z) + (Math.random() - .5) * .5, ph: Math.random() * 6.3, cheer: 0 }));
    return { meshes, list };
  };
  const m4c = new T.Matrix4(), qc = new T.Quaternion(), vc = new T.Vector3(), sc0 = new T.Vector3(), zero = new T.Vector3(0, 0, 0), up = new T.Vector3(0, 1, 0);
  kit.crowdUpdate = (cr, t, dt, hype) => {
    const { meshes, list } = cr;
    list.forEach((p, i) => {
      if (p.cheer > 0) p.cheer -= dt; else if (Math.random() < hype * dt * .6) p.cheer = 1 + Math.random() * 2;
      const k = p.cheer > 0 ? 'cheer' : p.base, bob = p.cheer > 0 ? Math.abs(Math.sin(t * 9 + p.ph)) * .08 : Math.sin(t * 1.5 + p.ph) * .006;
      qc.setFromAxisAngle(up, p.ry);
      for (const m of ['stand', 'cheer', 'sit']) { vc.set(p.x, p.y + (m === k ? bob : -50), p.z); sc0.setScalar(m === k ? p.s : .0001); m4c.compose(vc, qc, sc0); meshes[m].setMatrixAt(i, m4c); }
    });
    for (const m of Object.values(meshes)) m.instanceMatrix.needsUpdate = true;
  };

  function skinTex(look, cav) {
    const key = [look.skin, look.hair, look.hs, look.bs, look.tat, look.tsd, cav].join('|');
    if (texCache.has(key)) return texCache.get(key);
    const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S;
    const x = cv.getContext('2d'), id = x.createImageData(S, S), d = id.data;
    const sk = hex(look.skin).map((v, i, a) => { const L = (a[0] + a[1] + a[2]) / 765; return Math.min(255, v * (L < .3 ? 1.28 : L < .42 ? 1.1 : 1)); }), hr = hex(look.hair || '#222');
    const lum = (sk[0] * .3 + sk[1] * .59 + sk[2] * .11) / 255;
    const hs = look.hs, hairA = [.12, .8, .92, .95, .95, .25, .9, .95, .95][hs] ?? .9;
    const bs = look.bs, beardA = [0, .25, .88, .95, 0, .22][bs] || 0, gtA = bs === 4 || bs === 5 ? .72 : 0;
    const brow = hex(new T.Color(look.hair || '#222').multiplyScalar(lum > .5 ? .7 : .5));
    const tq = rng(look.tsd || 1), k1 = 30 + tq() * 50, k2 = 20 + tq() * 40, k3 = 25 + tq() * 45, k4 = 15 + tq() * 30, tat = 0;
    const ink = [28, 34, 46], inkA = .78 - lum * .1;
    const cs = cav;
    let seed = 1;
    for (let i = 0; i < S * S; i++) {
      const o = i * 4;
      seed = (seed * 16807) % 2147483647; const nz = seed / 2147483647;
      let r = sk[0], g = sk[1], b = sk[2]; { const L = r * .3 + g * .59 + b * .11; r += (L - r) * .18; g += (L - g) * .18; b += (L - b) * .1; }
      const v = .97 + nz * .05; r *= v; g *= v; b *= v;
      // muscle definition: concave = darker, convex = slightly lighter
      const c = MC[o + 1] / 255 - .5 + .07, sh = 1 - c * cs * 1.4; r *= sh; g *= sh * .99; b *= sh * .98;
      const lips = MA[o] / 255 * .55; r += (sk[0] * .78 + 20 - r) * lips; g += (sk[1] * .5 - g) * lips; b += (sk[2] * .52 - b) * lips;
      const lid = MB[o + 2] / 255 * .25; r *= 1 - lid * .3; g *= 1 - lid * .35; b *= 1 - lid * .3;
      const ar = MB[o + 1] / 255 * .6; r += (sk[0] * .62 - r) * ar; g += (sk[1] * .45 - g) * ar; b += (sk[2] * .42 - b) * ar;
      const nl = MB[o] / 255 * .55; r += (235 - r) * nl * .5; g += (200 - g) * nl * .5; b += (190 - b) * nl * .5;
      if (tat) {
        const reg = ((tat & 1) ? MD[o] : 0) + ((tat & 2) ? MD[o + 1] : 0) + ((tat & 4) ? MD[o + 2] : 0);
        if (reg > 60) {
          const u = (i % S) / S, w = Math.floor(i / S) / S;
          const f = Math.sin(u * k1 + Math.sin(w * k2) * 3) * Math.sin(w * k3 + Math.sin(u * k4) * 2.5);
          const af = Math.abs(f), a = ((look.tsd & 1) ? sst(.3, .34, af) - sst(.4, .44, af) + sst(.7, .74, af) : sst(.55, .6, af) - sst(.66, .71, af) + sst(.9, .93, af)) * sst(60, 160, reg) * inkA;
          r += (ink[0] - r) * a; g += (ink[1] - g) * a; b += (ink[2] - b) * a;
        }
      }
      let scA = hairA;
      if (hs === 7) { const u = (i % S) / S; scA *= .55 + .45 * Math.sin(u * 260) ** 2; }
      const sc = MA[o + 1] / 255 * scA * (.7 + nz * .45), bd = Math.max(MA[o + 2] / 255 * beardA, MC[o + 2] / 255 * gtA) * (.55 + nz * .6), bw = MC[o] / 255 * .9 * (.6 + nz * .5);
      const ha = Math.min(1, Math.max(sc, bd));
      r += (hr[0] - r) * ha; g += (hr[1] - g) * ha; b += (hr[2] - b) * ha;
      const ba = Math.min(1, bw); r += (brow[0] - r) * ba; g += (brow[1] - g) * ba; b += (brow[2] - b) * ba;
      d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
    }
    x.putImageData(id, 0, 0);
    const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    if (texCache.size > 40) { const k0 = texCache.keys().next().value; texCache.get(k0).dispose(); texCache.delete(k0); }
    texCache.set(key, t); return t;
  }
  // ---- hair / beard shells: offset copies of the scalp / jaw triangles ----
  let strand = null;
  function strandTex() {
    if (strand) return strand;
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
    x.fillStyle = '#bbb'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { const l = 140 + Math.random() * 115 | 0; x.strokeStyle = `rgba(${l},${l},${l},.55)`; x.lineWidth = .6 + Math.random(); const px = Math.random() * 256, py = Math.random() * 256; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.random() * 4 - 2, py + 8 + Math.random() * 14); x.stroke(); }
    strand = new T.CanvasTexture(cv); strand.wrapS = strand.wrapT = T.RepeatWrapping; strand.repeat.set(14, 14); strand.encoding = T.sRGBEncoding;
    return strand;
  }
  function shell(key, wfn) {
    if (G[key] !== undefined) return G[key];
    const src = G.body, P = src.attributes.position.array, N = src.attributes.normal.array, nv = P.length / 3;
    const ez = (H.eyes[0][2] + H.eyes[1][2]) / 2, ey = (H.eyes[0][1] + H.eyes[1][1]) / 2;
    const tk = new Float32Array(nv);
    for (let i = 0; i < nv; i++) tk[i] = wfn(i, P[i * 3], P[i * 3 + 1] - ey, P[i * 3 + 2] - ez);
    const idx = src.index.array, map = new Int32Array(nv).fill(-1), keep = [], tri = [];
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i], b = idx[i + 1], c = idx[i + 2];
      if (tk[a] <= 0 && tk[b] <= 0 && tk[c] <= 0) continue;
      for (const v of [a, b, c]) { if (map[v] < 0) { map[v] = keep.length; keep.push(v); } tri.push(map[v]); }
    }
    if (!tri.length) return (G[key] = null);
    const g = new T.BufferGeometry(), n = keep.length;
    const cp = (attr, sz, off) => { const A = new attr.array.constructor(n * sz); keep.forEach((v, j) => { for (let c = 0; c < sz; c++) A[j * sz + c] = attr.array[v * sz + c] + (off ? off(v, c) : 0); }); return new T.BufferAttribute(A, sz); };
    g.setAttribute('position', cp(src.attributes.position, 3, (v, c) => N[v * 3 + c] * Math.max(0, tk[v])));
    g.setAttribute('normal', cp(src.attributes.normal, 3)); g.setAttribute('uv', cp(src.attributes.uv, 2));
    g.setAttribute('skinIndex', cp(src.attributes.skinIndex, 4)); g.setAttribute('skinWeight', cp(src.attributes.skinWeight, 4));
    g.setIndex(tri);
    g.morphAttributes.position = src.morphAttributes.position.map(m => cp(m, 3)); g.morphTargetsRelative = true;
    g.computeBoundingSphere(); g.boundingSphere.radius *= 1.6; g._shared = true;
    return (G[key] = g);
  }
  const HAIRW = {
    2: (s, x, y, z) => .006 + .006 * sst(.03, .1, y),
    3: (s, x, y, z) => .004 + .03 * sst(.04, .11, y) * sst(-.09, .0, z),
    4: (s, x, y, z) => .035 + .02 * sst(.03, .12, y),
    5: (s, x, y, z) => Math.abs(x) < .028 ? .045 * (1 - sst(.012, .028, Math.abs(x))) * sst(.0, .06, y) + .002 : -1,
    6: (s, x, y, z) => .008, 7: (s, x, y, z) => .003, 8: (s, x, y, z) => .01 + .004 * sst(.04, .1, y),
  };
  const TOP = new Set(['spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r', 'upperarm_l', 'upperarm_r', 'neck_01']), BOT = new Set(['pelvis', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r']), FEET = new Set(['foot_l', 'foot_r', 'ball_l', 'ball_r']);
  const clothGeo = k => k === 'shirt' ? shell('shirt', (i, x, y) => TOP.has(G.dom[i]) && (G.dom[i] !== 'neck_01' || y < -.17) ? .011 : -1)
    : k === 'pants' ? shell('pants', i => BOT.has(G.dom[i]) ? .013 : -1) : shell('shoes', i => FEET.has(G.dom[i]) ? .01 : -1);
  function hairGeo(hs) { const f = HAIRW[hs]; if (!f) return null; return shell('hair' + hs, (i, x, y, z) => { const s = G.sc[i] / 255; return s < .12 ? -1 : f(s, x, y, z) * sst(.12, .55, s); }); }
  function beardGeo(bs) {
    return null; // beards are painted into the skin: shells looked like masks
    return shell('beard' + bs, (i, x, y, z) => { let s = G.bd[i] / 255; if (bs === 4) s *= sst(.03, .017, Math.abs(x)); return s < .2 ? -1 : (bs === 3 ? .007 : bs === 4 ? .0018 : .003) * sst(.2, .6, s); });
  }


  // ---- studio reflections (per renderer) ----
  const envs = new WeakMap();
  function env(r) {
    if (envs.has(r)) return envs.get(r);
    const sc = new T.Scene(), box = new T.Mesh(new T.BoxGeometry(20, 12, 20), new T.MeshBasicMaterial({ color: new T.Color(.05, .045, .045), side: T.BackSide })); sc.add(box);
    const panel = (w, h, col, p, ry, rx) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: col, side: T.DoubleSide })); m.position.set(...p); m.rotation.set(rx || 0, ry || 0, 0); sc.add(m); };
    panel(8, 8, new T.Color(4, 3.8, 3.5), [0, 5.9, 0], 0, Math.PI / 2);   // overhead softbox
    panel(3, 7, new T.Color(1.6, 1.3, 1.1), [-9.9, 1, 2], Math.PI / 2);   // warm side strip
    panel(3, 7, new T.Color(.9, 1, 1.3), [9.9, 1, -2], -Math.PI / 2);     // cool rim strip
    panel(14, 3, new T.Color(.25, .07, .05), [0, -2, -9.9]);               // red bounce from the crowd
    const pm = new T.PMREMGenerator(r), t = pm.fromScene(sc, .03).texture; pm.dispose(); envs.set(r, t); return t;
  }
  // ---- fine skin detail (pores) as a normal map in body-UV space ----
  let poreTex = null;
  function pores() {
    if (poreTex) return poreTex;
    const N = 512, h = new Float32Array(N * N), r = rng(77);
    for (let i = 0; i < N * N; i++) h[i] = r();
    const bl = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let a = 0; for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) a += h[((y + k + N) % N) * N + (x + j + N) % N]; bl[y * N + x] = a / 9; }
    const cv = document.createElement('canvas'); cv.width = cv.height = N; const cx = cv.getContext('2d'), im = cx.createImageData(N, N), d = im.data;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = (bl[y * N + (x + 1) % N] - bl[y * N + (x + N - 1) % N]) * 2.2, dy = (bl[((y + 1) % N) * N + x] - bl[((y + N - 1) % N) * N + x]) * 2.2, l = Math.hypot(dx, dy, 1);
      d[i * 4] = (-dx / l * .5 + .5) * 255; d[i * 4 + 1] = (-dy / l * .5 + .5) * 255; d[i * 4 + 2] = (1 / l * .5 + .5) * 255; d[i * 4 + 3] = 255; }
    cx.putImageData(im, 0, 0); poreTex = new T.CanvasTexture(cv); return poreTex;
  }
  // ---- skin: soft light bleed through the skin (subsurface look), sweat and facial damage ----
  const SSS = T.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
    '{ float nl = dot( geometry.normal, directLight.direction ); vec3 w = vec3( .42, .2, .14 ); vec3 wr = clamp( ( vec3( nl ) + w ) / ( 1. + w ), 0., 1. ); wr *= mix( vec3( 1. ), vec3( 1., .78, .7 ), smoothstep( .5, -.1, nl ) ); reflectedLight.directDiffuse += wr * directLight.color * BRDF_Lambert( material.diffuseColor ); }');
  function skinMat(look, cav) {
    const m = new T.MeshPhysicalMaterial({ map: skinTex(look, cav), normalMap: pores(), normalScale: new T.Vector2(.06, .06), roughness: .5, clearcoat: .12, clearcoatRoughness: .45, sheen: .3, sheenRoughness: .6, sheenColor: new T.Color(look.skin).lerp(new T.Color('#ff9a80'), .35).multiplyScalar(.45), envMapIntensity: .6 });
    const u = { uSweat: { value: 0 }, uDmg: { value: 0 } }; m.userData.u = u;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'attribute float aFace; varying float vFace;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFace = aFace;');
      sh.fragmentShader = 'uniform float uSweat, uDmg; varying float vFace;\n' + sh.fragmentShader
        .replace('#include <lights_physical_pars_fragment>', SSS)
        .replace('#include <color_fragment>', '#include <color_fragment>\n { float k = vFace * uDmg; diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 1.02, .52, .5 ) + vec3( .05, 0., .01 ), clamp( k * .75, 0., .75 ) ); }')
        .replace('float roughnessFactor = roughness;', 'float roughnessFactor = mix( roughness, .26, uSweat );');
    };
    m.customProgramCacheKey = () => 'hkskin2';
    return m;
  }
  function wear(c, sweat, dmg) { const m = c.hm && c.hm.skinM; if (!m) return; m.userData.u.uSweat.value = sweat; m.userData.u.uDmg.value = dmg; m.clearcoat = .12 + sweat * .6; m.clearcoatRoughness = .45 - sweat * .28; }
  // ---- build a human for a procedural rig ----
  function attach(c, look, o) {
    const hk = new T.Group(); hk.scale.setScalar(K); c.root.add(hk);
    const bones = H.bones.map(() => new T.Bone());
    H.bones.forEach((n, i) => { const p = H.parent[i]; const h = HP[i]; if (p >= 0) { bones[i].position.copy(h).sub(HP[p]); bones[p].add(bones[i]); } else bones[i].position.copy(h); });
    const rootB = bones.filter((b, i) => H.parent[i] < 0);
    fillLook(look, o.fid);
    const mus0 = o.mus ?? .45, fat0 = o.fat ?? .22, cav = Math.round(Math.max(.15, Math.min(1.1, .25 + mus0 * 1.3 - fat0 * 1.6)) * 4) / 4;
    const skinM = skinMat(look, cav);
    const body = new T.SkinnedMesh(G.body, skinM);
    rootB.forEach(b => body.add(b)); body.updateMatrixWorld(true);
    const skel = new T.Skeleton(bones); body.bind(skel);
    const parts = [body];
    const add = (g, m) => { const s = new T.SkinnedMesh(g, m); s.bind(skel, body.bindMatrix); parts.push(s); return s; };
    add(G.eyes, new T.MeshPhysicalMaterial({ color: '#9d9489', roughness: .35, clearcoat: .8, clearcoatRoughness: .08, envMapIntensity: .7 }));
    const shc = new T.Color(look.shorts || '#333'), dark = lightOf(look.shorts) > .45;
    const fabM = (c, sh) => new T.MeshPhysicalMaterial({ color: c, roughness: .82, sheen: sh, sheenRoughness: .45, sheenColor: c.clone().lerp(new T.Color('#fff'), .4), side: T.DoubleSide, envMapIntensity: .6 });
    const shorts = add(G.shorts, [fabM(shc, .6), fabM(shc.clone().multiplyScalar(dark ? .82 : .78), .3)]); shorts.material[1].visible = false; // waistband tabs looked like blocks
    const gc = o.noGloves ? '#f1f1f1' : (o.gloves || '#b3261e');
    const gloves = add(G.gloves, [new T.MeshPhysicalMaterial({ color: gc, roughness: o.noGloves ? .9 : .38, clearcoat: o.noGloves ? 0 : .55, clearcoatRoughness: .3, envMapIntensity: 1.1 }), new T.MeshStandardMaterial({ color: o.noGloves ? '#e8e8e8' : '#1b1b1b', roughness: .6 })]);
    const hairM = new T.MeshStandardMaterial({ color: new T.Color(look.hair || '#222').multiplyScalar(.85), map: strandTex(), roughness: .78 });
    const hg = hairGeo(look.hs), bg = beardGeo(look.bs), hairParts = [];
    if (hg) hairParts.push(add(hg, hairM)); if (bg) hairParts.push(add(bg, hairM));
    if (o.outfit) { // dressed person (referee): shirt, trousers, shoes; no shorts/gloves
      const fab = c => new T.MeshStandardMaterial({ color: c, roughness: .85 });
      hairParts.push(add(clothGeo('shirt'), fab(o.outfit.shirt)), add(clothGeo('pants'), fab(o.outfit.pants)), add(clothGeo('shoes'), new T.MeshStandardMaterial({ color: '#0c0c0c', roughness: .4 })));
      shorts.visible = false; gloves.visible = false;
    }
    for (const p of parts) { p.castShadow = true; p.receiveShadow = false; p.frustumCulled = false; hk.add(p); }
    // irises
    const hb = bones[BI.head], iris = new T.MeshStandardMaterial({ color: look.eye || '#3b2a1e', roughness: .15 });
    if (look.hs === 6 || look.hs === 8) { // bun / ponytail
      let top = -9, back = 9; const P = G.body.attributes.position.array; for (let i = 0; i < G.sc.length; i++) if (G.sc[i] > 200) { top = Math.max(top, P[i * 3 + 1]); back = Math.min(back, P[i * 3 + 2]); }
      const hm = new T.MeshStandardMaterial({ color: hairM.color, map: hairM.map, roughness: .78 });
      const m = look.hs === 6 ? new T.Mesh(new T.SphereGeometry(.034, 14, 10), hm) : new T.Mesh(new T.CapsuleGeometry(.022, .16, 4, 10), hm);
      if (look.hs === 6) m.position.set(0, top - .035, back + .035); else { m.position.set(0, top - .12, back - .03); m.rotation.x = .35; }
      m.position.sub(HP[BI.head]); m.castShadow = true; hb.add(m);
    }
    const pup = new T.MeshBasicMaterial({ color: '#050505' });
    const irisM = [];
    for (const [j, e] of H.eyes.entries()) {
      const ic = new T.Mesh(new T.CircleGeometry(H.eyeR * .56, 18), iris); ic.position.set(e[0], e[1], e[2] + H.eyeR * 1.01).sub(HP[BI.head]); hb.add(ic);
      const pc = new T.Mesh(new T.CircleGeometry(H.eyeR * .2, 12), pup); pc.position.copy(ic.position); pc.position.z += .0004; hb.add(pc); irisM.push([ic, pc, j, ic.position.clone()]);
    }
    // body shape morphs
    const mus = o.mus ?? .45, fat = o.fat ?? .22;
    const mu = Math.max(-1, Math.min(1, (mus - .35) / .45)), wt = Math.max(-1, Math.min(1, (fat - .22) / .3));
    const gm = {}; const a = Math.abs(mu), b = Math.abs(wt), mk = mu < 0 ? 'min' : 'max', wk = wt < 0 ? 'min' : 'max';
    gm[`${mk}_ave`] = a * (1 - b); gm[`ave_${wk}`] = (1 - a) * b; gm[`${mk}_${wk}`] = a * b;
    const setM = (mesh, keys, vals) => { mesh.morphTargetInfluences = keys.map(k => vals[k] || 0); };
    const hv = hash(o.fid || look.skin + look.hair), q = rng(hv), rv = [...Array(40)].map(() => q() * 2 - 1), r = i => rv[i];
    const cty = o.cty || '', dk = 1 - (lightOf(look.skin));
    const fv = { ...gm, afr: Math.max(0, Math.min(1, (dk - .55) * 3)), asn: ['JPN', 'KOR', 'CHN'].includes(cty) ? .9 : 0,
      square: r(1) * .6, oval: r(2) * .4, chin: r(3) * .5, jaw: .2 + r(4) * .4, nose: r(5) * .5, cheek: r(6) * .5, brow: .3 + r(7) * .3, lips: r(8) * .3, age: Math.max(0, ((o.age || 25) - 30) / 14),
      [['round', 'rect', 'diamond', 'tri'][Math.floor((r(9) + 1) * 1.999)]]: .3 + (r(10) + 1) * .3,
      hump: r(11) * .6, nvol: r(12) * .5, nlen: r(13) * .5, flare: r(14) * .5 + (dk > .55 ? .3 : 0), ears: r(15) * .5, eyes: r(16) * .35, eyeup: r(17) * .4,
      lipv: r(18) * .4 + (dk > .55 ? .3 : 0), fhead: r(19) * .5,
      neck: Math.max(0, mu) * .7 + r(20) * .2, vshape: Math.max(0, mu) * .7 + r(21) * .15, pecs: Math.max(0, mu) * .6, lats: Math.max(0, mu) * .5, abs: Math.max(0, Math.min(1, mu - wt * 1.2)) * .8 };
    setM(body, H.morphs, fv); setM(shorts, H.sub, gm); setM(gloves, H.sub, gm); for (const hp of hairParts) setM(hp, H.morphs, fv);
    const eyeMesh = parts[1]; setM(eyeMesh, H.morphs, fv);
    irisM.forEach(([ic, pc, j, base]) => { const d = [0, 0, 0]; H.morphs.forEach((k, mi) => { const w = fv[k] || 0; if (w) for (let c = 0; c < 3; c++) d[c] += G.eyeMD[mi][j][c] * w; }); ic.position.copy(base).add(new T.Vector3(...d)); pc.position.copy(ic.position); pc.position.z += .0004; });
    // fists
    const fist = (side) => {
      const pm = G.palm[side];
      for (const f of ['index', 'middle', 'ring', 'pinky', 'thumb']) for (let st = 1; st <= 3; st++) {
        const id = BI[`${f}_0${st}_${side}`]; if (id == null) continue; const bn = bones[id], nx = BI[`${f}_0${st + 1}_${side}`];
        const d = (nx != null ? HP[nx].clone() : HP[id].clone().multiplyScalar(2).sub(HP[BI[`${f}_0${st - 1}_${side}`] ?? BI['hand_' + side]])).sub(HP[id]).normalize();
        const tgt = f === 'thumb' ? HP[BI['middle_02_' + side]].clone().sub(HP[id]).normalize().add(pm.clone().multiplyScalar(.6)) : pm;
        const pp = tgt.clone().addScaledVector(d, -d.dot(tgt)).normalize(), ax = new T.Vector3().crossVectors(d, pp).normalize();
        bn.quaternion.setFromAxisAngle(ax, f === 'thumb' ? [0, .55, .6, .5][st] : [0, 1.4, 1.55, 1.2][st]);
      }
    };
    fist('l'); fist('r');
    c.hm = { hk, bones, parts, skel, skinM };
    // hide procedural meshes (keep groups + barbell)
    c.root.traverse(m => { if (m.isMesh && !m.isSkinnedMesh && !hkHas(hk, m) && !isBar(c, m)) m.visible = false; });
  }
  const hkHas = (hk, m) => { let p = m; while (p) { if (p === hk) return true; p = p.parent; } return false; };
  const isBar = (c, m) => { let p = m; while (p) { if (p === c.bar) return true; p = p.parent; } return false; };

  // ---- retarget procedural pose -> skeleton ----
  const inv = new T.Matrix4(), M = new T.Matrix4(), tq = new T.Quaternion(), tv = new T.Vector3(), ts = new T.Vector3();
  const BD = (a, b) => HP[BI[b]].clone().sub(HP[BI[a]]).normalize();
  const bind = { ual: BD('upperarm_l', 'lowerarm_l'), uar: BD('upperarm_r', 'lowerarm_r'), lal: BD('lowerarm_l', 'hand_l'), lar: BD('lowerarm_r', 'hand_r'), thl: BD('thigh_l', 'calf_l'), thr: BD('thigh_r', 'calf_r'), cal: BD('calf_l', 'foot_l'), car: BD('calf_r', 'foot_r') };
  const loc = (g, out) => { M.multiplyMatrices(inv, g.matrixWorld); return out.setFromMatrixPosition(M); };
  const locQ = (g, out) => { M.multiplyMatrices(inv, g.matrixWorld); M.decompose(tv, out, ts); return out; };
  const V = () => new T.Vector3();
  const P = { b: V(), s: [V(), V()], e: [V(), V()], h: [V(), V()], hp: [V(), V()], k: [V(), V()], f: [V(), V()] };
  const Q = { b: new T.Quaternion(), w: new T.Quaternion(), p: new T.Quaternion(), l: new T.Quaternion(), d: V() };
  function aim(bone, parentW, bd, target, outW) {
    Q.d.copy(target).normalize().applyQuaternion(Q.p.copy(parentW).invert());
    bone.quaternion.setFromUnitVectors(bd, Q.d);
    outW.copy(parentW).multiply(bone.quaternion);
  }
  const TW = { f: new T.Vector3(), p: new T.Vector3(), w: new T.Vector3(), c: new T.Vector3(), side: new T.Vector3(), dn: new T.Vector3(0, -.6, 0) };
  const hand0 = new T.Vector3(0, -.27, 0), foot0 = new T.Vector3(0, -.43, 0);
  function sync(c) {
    const h = c.hm; if (!h) return;
    const J = c.J, B = h.bones;
    c.root.updateMatrixWorld(true); inv.copy(c.root.matrixWorld).invert();
    loc(J.body, P.b); locQ(J.body, Q.b);
    ['l', 'r'].forEach((s, i) => {
      loc(J[s + 'S'], P.s[i]); loc(J[s + 'E'], P.e[i]); loc(J[s + 'H'], P.hp[i]); loc(J[s + 'K'], P.k[i]);
      P.h[i].copy(hand0).applyMatrix4(J[s + 'E'].matrixWorld).applyMatrix4(inv);
      P.f[i].copy(foot0).applyMatrix4(J[s + 'K'].matrixWorld).applyMatrix4(inv);
    });
    const pel = B[BI.pelvis];
    pel.position.set(P.b.x / K, P.b.y / .95 * HP[BI.pelvis].y, P.b.z / K);
    pel.quaternion.copy(Q.b);
    B[BI.spine_01].quaternion.copy(J.spine.quaternion);
    B[BI.spine_02].quaternion.identity();
    B[BI.spine_03].quaternion.copy(J.chest.quaternion);
    B[BI.head].quaternion.copy(J.head.quaternion);
    const wPel = Q.b, wSp = new T.Quaternion().copy(wPel).multiply(B[BI.spine_01].quaternion).multiply(B[BI.spine_02].quaternion).multiply(B[BI.spine_03].quaternion);
    const W1 = new T.Quaternion(), W2 = new T.Quaternion();
    ['l', 'r'].forEach((s, i) => {
      const cw = new T.Quaternion().copy(wSp).multiply(B[BI['clavicle_' + s]].quaternion);
      aim(B[BI['upperarm_' + s]], cw, bind['ua' + s], tv.copy(P.e[i]).sub(P.s[i]), W1);
      aim(B[BI['lowerarm_' + s]], W1, bind['la' + s], tv.copy(P.h[i]).sub(P.e[i]), W2);
      { const fw = TW.f.copy(bind['la' + s]).applyQuaternion(W2), pw = TW.p.copy(G.palm[s]).applyQuaternion(W2);
        const want = TW.w; // palm faces the body midline (and a little down)
        TW.side.set(s === 'l' ? -1 : 1, 0, 0).applyQuaternion(Q.b); want.copy(TW.side).add(TW.dn);
        pw.addScaledVector(fw, -fw.dot(pw)); want.addScaledVector(fw, -fw.dot(want));
        let ang = 0; if (pw.lengthSq() > 1e-5 && want.lengthSq() > 1e-5) { pw.normalize(); want.normalize(); ang = Math.atan2(TW.c.crossVectors(pw, want).dot(fw), pw.dot(want)); }
        B[BI['hand_' + s]].quaternion.setFromAxisAngle(bind['la' + s], Math.max(-2.4, Math.min(2.4, ang))); }
      aim(B[BI['thigh_' + s]], wPel, bind['th' + s], tv.copy(P.k[i]).sub(P.hp[i]), W1);
      aim(B[BI['calf_' + s]], W1, bind['ca' + s], tv.copy(P.f[i]).sub(P.k[i]), W2);
    });
  }
  function syncAll(scene) { scene.traverse(o => { if (o.userData.hmc) sync(o.userData.hmc); }); }
  function dispose(c) { if (!c.hm) return; for (const p of c.hm.parts) { const ms = Array.isArray(p.material) ? p.material : [p.material]; ms.forEach(m => { if (m.map !== undefined && m.map && !texShared(m.map)) m.map.dispose(); m.dispose(); }); } c.hm.skel.dispose(); }
  const texShared = t => [...texCache.values()].includes(t);
  Object.assign(kit, { attach, sync, syncAll, dispose, env, wear });
  return kit;
})();
