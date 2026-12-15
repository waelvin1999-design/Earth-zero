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
  let G = {}, MA = null, MB = null, MC = null;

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
      G.body = geo(buf, 'b_', H.morphs, true); G.eyes = geo(buf, 'e_'); G.shorts = geo(buf, 's_', H.sub); G.gloves = geo(buf, 'g_', H.sub);
      for (const g of Object.values(G)) g._shared = true;
      [MA, MB, MC] = await Promise.all([imgData(H.maskA), imgData(H.maskB), imgData(H.maskC)]);
      H.bin = null;
      kit.ready = true; kit.cbs.splice(0).forEach(f => { try { f(); } catch (e) { console.error(e); } });
    } catch (e) { console.error('human load failed', e); kit.ok = false; }
  })();

  // ---- skin texture compositing (cached per look) ----
  const texCache = new Map();
  const hex = c => { const o = new T.Color(c); return [o.r * 255, o.g * 255, o.b * 255]; };
  function skinTex(look) {
    const key = [look.skin, look.hair, look.hs, look.beard].join('|');
    if (texCache.has(key)) return texCache.get(key);
    const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S;
    const x = cv.getContext('2d'), id = x.createImageData(S, S), d = id.data;
    const sk = hex(look.skin), hr = hex(look.hair || '#222');
    const lum = (sk[0] * .3 + sk[1] * .59 + sk[2] * .11) / 255;
    const hs = look.hs ?? 2, hairA = [.12, .55, .9, .88, .9, .9][hs] ?? .9, beardA = look.beard ? .62 : .14;
    const brow = hex(new T.Color(look.hair || '#222').multiplyScalar(lum > .5 ? .7 : .5));
    let seed = 1;
    for (let i = 0; i < S * S; i++) {
      const o = i * 4;
      seed = (seed * 16807) % 2147483647; const nz = seed / 2147483647;
      let r = sk[0], g = sk[1], b = sk[2]; { const L = r * .3 + g * .59 + b * .11; r += (L - r) * .18; g += (L - g) * .18; b += (L - b) * .1; }
      const v = .97 + nz * .05; r *= v; g *= v; b *= v;
      const lips = MA[o] / 255 * .55; r += (sk[0] * .78 + 20 - r) * lips; g += (sk[1] * .5 - g) * lips; b += (sk[2] * .52 - b) * lips;
      const lid = MB[o + 2] / 255 * .25; r *= 1 - lid * .3; g *= 1 - lid * .35; b *= 1 - lid * .3;
      const ar = MB[o + 1] / 255 * .6; r += (sk[0] * .62 - r) * ar; g += (sk[1] * .45 - g) * ar; b += (sk[2] * .42 - b) * ar;
      const nl = MB[o] / 255 * .55; r += (235 - r) * nl * .5; g += (200 - g) * nl * .5; b += (190 - b) * nl * .5;
      const sc = MA[o + 1] / 255 * hairA * (.7 + nz * .45), bd = MA[o + 2] / 255 * beardA * (.55 + nz * .6), bw = MC[o] / 255 * .9 * (.6 + nz * .5);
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

  // ---- build a human for a procedural rig ----
  const hash = s => [...String(s)].reduce((t, c) => (t * 31 + c.charCodeAt(0)) >>> 0, 7);
  function attach(c, look, o) {
    const hk = new T.Group(); hk.scale.setScalar(K); c.root.add(hk);
    const bones = H.bones.map(() => new T.Bone());
    H.bones.forEach((n, i) => { const p = H.parent[i]; const h = HP[i]; if (p >= 0) { bones[i].position.copy(h).sub(HP[p]); bones[p].add(bones[i]); } else bones[i].position.copy(h); });
    const rootB = bones.filter((b, i) => H.parent[i] < 0);
    const skinM = new T.MeshPhysicalMaterial({ map: skinTex(look), roughness: .5, clearcoat: .12, clearcoatRoughness: .45 });
    const body = new T.SkinnedMesh(G.body, skinM);
    rootB.forEach(b => body.add(b)); body.updateMatrixWorld(true);
    const skel = new T.Skeleton(bones); body.bind(skel);
    const parts = [body];
    const add = (g, m) => { const s = new T.SkinnedMesh(g, m); s.bind(skel, body.bindMatrix); parts.push(s); return s; };
    add(G.eyes, new T.MeshStandardMaterial({ color: '#cdc4b8', roughness: .25 }));
    const shc = new T.Color(look.shorts || '#333'), dark = shc.getHSL({}).l > .45;
    const shorts = add(G.shorts, [new T.MeshStandardMaterial({ color: shc, roughness: .7, side: T.DoubleSide }), new T.MeshStandardMaterial({ color: dark ? '#141414' : '#ececec', roughness: .6, side: T.DoubleSide })]);
    const gc = o.noGloves ? '#f1f1f1' : (o.gloves || '#b3261e');
    const gloves = add(G.gloves, [new T.MeshStandardMaterial({ color: gc, roughness: o.noGloves ? .9 : .45 }), new T.MeshStandardMaterial({ color: o.noGloves ? '#e8e8e8' : '#1b1b1b', roughness: .6 })]);
    for (const p of parts) { p.castShadow = true; p.receiveShadow = true; p.frustumCulled = false; hk.add(p); }
    // irises
    const hb = bones[BI.head], iris = new T.MeshStandardMaterial({ color: look.eye || '#3b2a1e', roughness: .15 }), pup = new T.MeshBasicMaterial({ color: '#050505' });
    for (const e of H.eyes) {
      const ic = new T.Mesh(new T.CircleGeometry(H.eyeR * .5, 16), iris); ic.position.set(e[0], e[1], e[2] + H.eyeR * .93).sub(HP[BI.head]); hb.add(ic);
      const pc = new T.Mesh(new T.CircleGeometry(H.eyeR * .2, 12), pup); pc.position.copy(ic.position); pc.position.z += .0004; hb.add(pc);
    }
    // body shape morphs
    const mus = o.mus ?? .45, fat = o.fat ?? .22;
    const mu = Math.max(-1, Math.min(1, (mus - .35) / .45)), wt = Math.max(-1, Math.min(1, (fat - .22) / .3));
    const gm = {}; const a = Math.abs(mu), b = Math.abs(wt), mk = mu < 0 ? 'min' : 'max', wk = wt < 0 ? 'min' : 'max';
    gm[`${mk}_ave`] = a * (1 - b); gm[`ave_${wk}`] = (1 - a) * b; gm[`${mk}_${wk}`] = a * b;
    const setM = (mesh, keys, vals) => { mesh.morphTargetInfluences = keys.map(k => vals[k] || 0); };
    const hv = hash(o.fid || look.skin + look.hair), r = i => ((hv >>> (i * 3)) % 97) / 96 * 2 - 1;
    const cty = o.cty || '', dk = 1 - (new T.Color(look.skin).getHSL({}).l);
    const fv = { ...gm, afr: Math.max(0, Math.min(1, (dk - .55) * 3)), asn: ['JPN', 'KOR', 'CHN'].includes(cty) ? .9 : 0,
      square: r(1) * .6, oval: r(2) * .4, chin: r(3) * .5, jaw: .2 + r(4) * .4, nose: r(5) * .5, cheek: r(6) * .5, brow: .3 + r(7) * .3, lips: r(8) * .3, age: Math.max(0, ((o.age || 25) - 30) / 14) };
    setM(body, H.morphs, fv); setM(shorts, H.sub, gm); setM(gloves, H.sub, gm);
    // fists
    const fist = (side) => {
      for (const f of ['index', 'middle', 'ring', 'pinky', 'thumb']) for (let s = 1; s <= 3; s++) {
        const bn = bones[BI[`${f}_0${s}_${side}`]]; if (!bn) continue;
        const nx = BI[`${f}_0${s + 1}_${side}`], dir = (nx != null ? HP[nx].clone() : HP[BI[`${f}_0${s}_${side}`]].clone().multiplyScalar(2).sub(HP[BI[`${f}_0${s - 1}_${side}`] ?? BI['hand_' + side]])).sub(HP[BI[`${f}_0${s}_${side}`]]).normalize();
        const palm = HP[BI['index_01_' + side]].clone().sub(HP[BI['pinky_01_' + side]]).normalize();
        const ax = palm.multiplyScalar(side === 'l' ? 1 : -1);
        bn.quaternion.setFromAxisAngle(ax, (f === 'thumb' ? .5 : [0, 1.35, 1.5, 1.2][s]) * (side === 'l' ? -1 : 1));
      }
    };
    fist('l'); fist('r');
    c.hm = { hk, bones, parts, skel };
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
      aim(B[BI['thigh_' + s]], wPel, bind['th' + s], tv.copy(P.k[i]).sub(P.hp[i]), W1);
      aim(B[BI['calf_' + s]], W1, bind['ca' + s], tv.copy(P.f[i]).sub(P.k[i]), W2);
    });
  }
  function syncAll(scene) { scene.traverse(o => { if (o.userData.hmc) sync(o.userData.hmc); }); }
  function dispose(c) { if (!c.hm) return; for (const p of c.hm.parts) { const ms = Array.isArray(p.material) ? p.material : [p.material]; ms.forEach(m => { if (m.map !== undefined && m.map && !texShared(m.map)) m.map.dispose(); m.dispose(); }); } c.hm.skel.dispose(); }
  const texShared = t => [...texCache.values()].includes(t);
  Object.assign(kit, { attach, sync, syncAll, dispose });
  return kit;
})();
