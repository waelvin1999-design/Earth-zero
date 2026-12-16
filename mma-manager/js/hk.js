// ===== Realistic human kit: loads the CC0 MakeHuman-derived model (js/vendor/human.js) and
// drives its 52-bone skeleton from the procedural pose rig so every existing animation works. =====
const HK = (() => {
  const H = window.HUMAN, T = window.THREE;
  const kit = { ok: false, ready: false, cbs: [], onReady(f) { if (kit.ready) f(); else kit.cbs.push(f); } };
  if (!H || !T || typeof DecompressionStream === 'undefined') return kit;
  kit.ok = true; kit.dbg = {};
  const BI = {}; H.bones.forEach((b, i) => BI[b] = i);
  const HP = H.head.map(h => new T.Vector3(h[0], h[1], h[2]));
  const K = 1.8 / H.height;
  let G = {}, MA = null, MB = null, MC = null, MD = null, HN = null, SD = null;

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
      if (window.HERO_GEAR && !kit.dbg.noGear) try { G.shorts = gearGeo('shorts'); G.gear = 1; } catch (e) { console.warn('gear', e); } // fitted gloves crumple in a closed fist (modelled on an open hand): shell gloves kept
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
      if (window.HERO_N && !kit.dbg.noHeroN) try { HN = await imgData(window.HERO_N); } catch (e) { HN = null; }
      if (window.SKIN_D && !kit.dbg.noSkinD) try { SD = await imgData(window.SKIN_D); } catch (e) { SD = null; }
      { const uv = G.body.attributes.uv.array, nv = uv.length / 2; G.brw = new Float32Array(nv); G.gt = new Float32Array(nv);
        for (let i = 0; i < nv; i++) { const px = Math.min(1023, Math.max(0, Math.floor(uv[i * 2] * 1024))), py = Math.min(1023, Math.max(0, Math.floor((1 - uv[i * 2 + 1]) * 1024))), o = (py * 1024 + px) * 4;
          if (G.dom[i] === 'head') { G.brw[i] = MC[o] / 255; G.gt[i] = MC[o + 2] / 255; } }
        // smoothed per-vertex hair / beard densities: procedural front hairline, ears and lips kept bare
        const P = G.body.attributes.position.array, I = G.body.index.array, deg = new Uint8Array(nv), nb = [];
        for (let i = 0; i < nv; i++) nb.push([]);
        for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = I[t + k], b = I[t + (k + 1) % 3]; nb[a].push(b); nb[b].push(a); }
        const smooth = (A, it) => { for (let n = 0; n < it; n++) { const B = A.slice(); for (let i = 0; i < nv; i++) { if (!nb[i].length) continue; let s = B[i] * 2; for (const j of nb[i]) s += B[j]; A[i] = s / (nb[i].length + 2); } } return A; };
        const ey = H.eyes[0][1], ez = H.eyes[0][2]; G.scf = new Float32Array(nv); G.bdf = new Float32Array(nv); G.gtf = new Float32Array(nv); G.bdx = new Float32Array(nv);
        for (let i = 0; i < nv; i++) { if (G.dom[i] !== 'head' && G.dom[i] !== 'neck_01') continue;
          const px = Math.min(1023, Math.max(0, Math.floor(uv[i * 2] * 1024))), py = Math.min(1023, Math.max(0, Math.floor((1 - uv[i * 2 + 1]) * 1024))), lip = MA[(py * 1024 + px) * 4] / 255;
          const X = P[i * 3], Y = P[i * 3 + 1] - ey, Z = P[i * 3 + 2] - ez, ear = earX(X, Y, Z);
          G.scf[i] = Math.max(G.sc[i] / 255, hairExt(X, Y, Z)) * (1 - ear); { const nn = napeLine(X, Y + .012, Z); if (nn >= 0) G.scf[i] = nn * (1 - ear); } // shell reaches a little below the line: the fur shader cuts the real, irregular edge
          G.bdf[i] = G.bd[i] / 255 * (1 - sst(.05, .25, lip)) * (1 - ear); G.bdx[i] = Math.max(G.bdf[i], beardExt(X, Y, Z, 3) * (1 - sst(.05, .25, lip))); G.gtf[i] = G.gt[i] * (1 - sst(.05, .25, lip)); }
        smooth(G.scf, 2); smooth(G.bdf, 3); smooth(G.gtf, 3); smooth(G.bdx, 2);
        { const th = new Float32Array(nv); for (let i = 0; i < nv; i++) th[i] = /^(index|middle|ring|pinky|thumb)/.test(G.dom[i]) ? 1 : 0; G.body.setAttribute('aThin', new T.BufferAttribute(th, 1)); }
        // damage weights: x = bruise/swelling (orbits, cheekbones, brow), y = nose, z = lips, w = ear (cauliflower)
        let nt = 0; for (let i = 0; i < nv; i++) if (G.dom[i] === 'head' && P[i * 3 + 2] > P[nt * 3 + 2]) nt = i;
        const NY = P[nt * 3 + 1] - ey, NZ = P[nt * 3 + 2] - ez, dm = new Float32Array(nv * 4);
        for (let i = 0; i < nv; i++) { if (G.dom[i] !== 'head') continue;
          const X = P[i * 3], Y = P[i * 3 + 1] - ey, Z = P[i * 3 + 2] - ez, ax = Math.abs(X), fr = sst(-.045, -.015, Z);
          const de = Math.hypot(ax - .0293, (Y + .004) * 1.2), orb = sst(.036, .02, de) * sst(.012, .02, de) * (Y < 0 ? 1 : .7);
          const chk = sst(.026, .008, Math.hypot(ax - .044, Y + .03, (Z + .015) * .6)), brw = sst(.018, .006, Math.hypot(ax - .03, (Y - .021) * 1.6));
          const px = Math.min(1023, Math.max(0, Math.floor(uv[i * 2] * 1024))), py = Math.min(1023, Math.max(0, Math.floor((1 - uv[i * 2 + 1]) * 1024)));
          dm[i * 4] = Math.min(1, (orb + chk * .8 + brw * .7) * fr); dm[i * 4 + 1] = sst(.03, .008, Math.hypot(X, Y - NY, Z - NZ)); dm[i * 4 + 2] = MA[(py * 1024 + px) * 4] / 255; dm[i * 4 + 3] = earX(X, Y, Z); }
        G.body.setAttribute('aDm', new T.BufferAttribute(dm, 4)); G.NT = [P[nt * 3], P[nt * 3 + 1], P[nt * 3 + 2]]; }
      { const uv = G.body.attributes.uv.array, nr = G.body.attributes.normal.array; G.palm = {};
        for (const sd of ['l', 'r']) { const d = new T.Vector3(); let n = 0;
          for (let i = 0; i < G.dom.length; i++) { const b = G.dom[i]; if (!b.endsWith('_' + sd) || !/^(index|middle|ring|pinky)_03/.test(b)) continue;
            const px = Math.min(1023, Math.max(0, Math.floor(uv[i * 2] * 1024))), py = Math.min(1023, Math.max(0, Math.floor((1 - uv[i * 2 + 1]) * 1024)));
            if (MB[(py * 1024 + px) * 4] > 120) { d.x += nr[i * 3]; d.y += nr[i * 3 + 1]; d.z += nr[i * 3 + 2]; n++; } }
          G.palm[sd] = n ? d.negate().normalize() : new T.Vector3(0, 0, 1); } }
      H.bin = null;
      kit.ready = true; bake(null, 0, 'P', () => posMapGen(512), () => { }); // quick lookup built in background slices before the first fighter needs it
      kit.cbs.splice(0).forEach(f => { try { f(); } catch (e) { console.error(e); } });
    } catch (e) { console.error('human load failed', e); kit.ok = false; }
  })();

  // ---- skin texture compositing (cached per look) ----
  const hex = c => { const o = new T.Color(c); return [o.r * 255, o.g * 255, o.b * 255]; };
  const lightOf = h => { const c = parseInt(String(h || '#222').slice(1), 16), r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255; return (Math.max(r, g, b) + Math.min(r, g, b)) / 510; };
  const hash = s => [...String(s)].reduce((t, c) => (t * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const sst = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  // fill in hairstyle / beard / tattoo / eye colour deterministically for any look (old saves, NPCs)
  // procedural hairline extension (forehead / temples) and ear exclusion, in eye-relative metres
  const hairExt = (X, Y, Z) => Z > -.06 ? sst(.072, .082, Y - 7 * X * X) * sst(-.06, -.04, Z) + (Z <= -.04 ? 0 : 0) : 0;
  // nape hairline: irregular, slightly lower in the middle with soft wisps (eye-relative metres); -1 = not in the nape zone
  const napeLine = (X, Y, Z) => { if (Z > -.075 || Y > -.025 || Y < -.1 || Math.abs(X) > .075) return -1;
    const yl = -.066 - .006 * Math.exp(-((X / .022) ** 2)) + .004 * sst(.03, .06, Math.abs(X)) + (vnoise(X * 70 + 7, Z * 40, 1.3) - .5) * .012 + (vnoise(X * 430, Z * 60, 2) - .5) * .009 + .006 * sst(.035, .07, Math.abs(X));
    return sst(yl - .002, yl + .008, Y) * sst(-.025, -.03, Y + 0) + sst(-.03, -.025, Y); };
  // full / short beards: cheek line rising from the mustache corner to the sideburn, with a ragged edge
  // cheek line: a soft S from the mustache corner up to the sideburn, a slight dip mid-cheek, ragged at two scales
  const beardTop = (X, Z) => { const ax = Math.abs(X), t = Math.min(1, Math.max(0, (ax - .028) / .042));
    return -.04 + .032 * t * t * (3 - 2 * t) - .005 * Math.sin(Math.PI * t) + .02 * sst(.066, .072, ax) + (vnoise(X * 50, Z * 40, 5) - .5) * .012 + (vnoise(X * 380, Z * 120, 7) - .5) * .009; };
  const beardExt = (X, Y, Z, bs) => { if ((bs !== 2 && bs !== 3) || Z < -.07) return 0; const ax = Math.abs(X); if (ax < .028) return 0;
    const yt = beardTop(X, Z); return sst(yt + .003, yt - .005, Y) * sst(-.105, -.085, Y) * (1 - earX(X, Y, Z)) * sst(-.07, -.055, Z); };
  const earX = (X, Y, Z) => sst(.07, .076, Math.abs(X)) * sst(-.055, -.045, Y) * sst(.04, .03, Y) * sst(-.12, -.11, Z) * sst(-.045, -.055, Z);
  // eyebrows as a tapered arch above each eye (eye-relative metres); bs = [height offset, thickness, arch]
  function browAt(X, Y, Z, bs) {
    if (Z < -.04) return 0; const t = (Math.abs(X) - .009) / .047; if (t < 0 || t > 1) return 0;
    const yc = .0188 + bs[0] + (.0028 + bs[2] * .6) * Math.sin(Math.PI * Math.min(1, t * 1.25)) - .003 * t, hw = .0072 * bs[1] * (1 - t * .55);
    return sst(hw, hw * .45, Math.abs(Y - yc)) * sst(0, .12, t) * sst(1, .8, t) * .92;
  }
  function fillLook(look, fid) {
    if (look.hfix && look.hs != null && look.bs != null && look.tat != null && look.eye) return look;
    const q = rng(hash(fid || look.skin + look.hair)), dk = 1 - lightOf(look.skin);
    if (!look.hfix && dk > .45 && lightOf(look.hair) > .2) look.hair = ['#1b1410', '#222', '#2a1a10'][Math.floor(q() * 3)];
    look.hfix = 1;
    if (look.hs == null) look.hs = look.bald ? (q() < .6 ? 0 : 1) : dk > .55 ? [1, 1, 2, 4, 4, 7, 0, 6, 9, 9, 10, 10, 5, 11][Math.floor(q() * 14)] : [1, 2, 2, 3, 3, 5, 6, 8, 1, 2, 9, 9, 11][Math.floor(q() * 13)];
    if (look.bs == null) look.bs = look.beard ? [1, 2, 2, 3, 4, 5][Math.floor(q() * 6)] : q() < .35 ? 1 : 0;
    if (look.tat == null) { const t = q(); look.tat = t < .45 ? 0 : t < .6 ? 1 : t < .72 ? 2 : t < .82 ? 4 : t < .92 ? 3 : 7; look.tsd = Math.floor(q() * 1e6); }
    if (!look.eye) look.eye = dk < .35 && q() < .45 ? ['#4b6f8f', '#5e7d4a', '#6c8aa8', '#7a6a42'][Math.floor(q() * 4)] : ['#3b2a1e', '#2a1d14', '#4a3222'][Math.floor(q() * 3)];
    return look;
  }
  kit.fillLook = fillLook;
  // ---- crowd of real (low-poly) people: one InstancedMesh per pose, per-instance clothing colours ----
  const SKINS = ['#f1c9a5', '#e0ac85', '#c68e65', '#a86f4a', '#7d4f32', '#5a3a26', '#f5d5b8', '#d9a07a', '#3e2a1e'], HAIRS = ['#1b1410', '#3b2516', '#6b4423', '#a07240', '#d8b36a', '#222', '#777', '#bbb'];
  const SHIRTS = ['#111', '#1d1d1d', '#e8e8e8', '#b3261e', '#1d3f9a', '#2f6b4f', '#555', '#8a3b3b', '#d8b33a', '#3a5f8f', '#6b3fa0', '#222', '#e86a1a', '#7a8b99', '#f2f2f2', '#14324f'], PANTS = ['#1a2333', '#222', '#3b3f46', '#2a3d5c', '#4a4038', '#111', '#5b5346'];
  const HATS = ['#111', '#b3261e', '#1d3f9a', '#e8e8e8', '#2f6b4f', '#d8b33a', '#333'];
  function crowdMat(dim) {
    const m = new T.MeshLambertMaterial({ color: '#ffffff' });
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float reg; attribute vec3 cSkin; attribute vec3 cShirt; attribute vec3 cPants; attribute vec3 cHair; attribute vec3 cAcc; attribute vec2 cPat; varying vec3 vCol; varying vec3 vAcc; varying vec3 vCp; varying float vPat;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCol = ( reg < .5 ? cSkin : reg < 1.5 ? cShirt : reg < 2.5 ? cPants : reg < 3.5 ? vec3(.06) : cHair ) * cPat.y; vAcc = cAcc * cPat.y; vCp = position; vPat = reg > .5 && reg < 1.5 ? cPat.x : 0.;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCol; varying vec3 vAcc; varying vec3 vCp; varying float vPat;').replace('vec4 diffuseColor = vec4( diffuse, opacity );', `vec3 cc = vCol;
        if ( vPat > .5 ) { float y = vCp.y, k = 0.;
          if ( vPat < 1.5 ) k = step( .5, fract( y * 16. ) );                 // hoops
          else if ( vPat < 2.5 ) k = step( .165, abs( vCp.x ) );                // contrast sleeves
          else if ( vPat < 3.5 ) k = step( abs( vCp.x ), .035 );               // centre stripe
          else k = step( .5, fract( ( vCp.x + y ) * 9. ) );                     // diagonal print
          cc = mix( cc, vAcc, k ); }
        vec4 diffuseColor = vec4( diffuse * cc * ${dim ? '.55' : '1.0'}, opacity );`);
    };
    return m;
  }
  let signTex = null;
  function signs() { // generic hand-made boards: colour blocks and shapes, no lettering
    if (signTex) return signTex;
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const x = cv.getContext('2d'), r = rng(31);
    for (let k = 0; k < 4; k++) { const ox = (k % 2) * 128, oy = Math.floor(k / 2) * 128;
      x.fillStyle = '#f4f1ea'; x.fillRect(ox + 2, oy + 2, 124, 124); x.fillStyle = ['#b3261e', '#1d3f9a', '#111', '#d8b33a'][k];
      if (k === 0) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 - 1.57, rr = i % 2 ? 22 : 50; x.lineTo(ox + 64 + Math.cos(a) * rr, oy + 66 + Math.sin(a) * rr); } x.fill(); }
      else if (k === 1) { for (let i = 0; i < 4; i++) x.fillRect(ox + 10, oy + 14 + i * 28, 108, 14); }
      else if (k === 2) { x.lineWidth = 9; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(ox + 14, oy + 30 + i * 32); for (let j = 1; j < 8; j++) x.lineTo(ox + 14 + j * 15, oy + 30 + i * 32 + (r() - .5) * 16); x.stroke(); } }
      else { x.beginPath(); x.arc(ox + 64, oy + 64, 44, 0, 7); x.fill(); x.fillStyle = '#f4f1ea'; x.beginPath(); x.arc(ox + 64, oy + 64, 24, 0, 7); x.fill(); } }
    signTex = new T.CanvasTexture(cv); signTex.encoding = T.sRGBEncoding; signTex._shared = true; return signTex;
  }
  kit.crowd = (pts, dim) => { // pts: [x, y, z, standing]; returns {meshes, list}
    if (!G.crowd) return null;
    const n = pts.length, col = new T.Color(), mk = k => { const a = new Float32Array(n * 3); return [a, k]; };
    const attrs = [mk('cSkin'), mk('cShirt'), mk('cPants'), mk('cHair'), mk('cAcc')], pat = new Float32Array(n * 2);
    pts.forEach((p, i) => {
      [SKINS, SHIRTS, PANTS, HAIRS, SHIRTS].forEach((L, j) => { col.set(L[Math.floor(Math.random() * L.length)]).convertSRGBToLinear(); col.toArray(attrs[j][0], i * 3); });
      if (Math.random() < .22) { col.set(HATS[Math.floor(Math.random() * HATS.length)]).convertSRGBToLinear(); col.toArray(attrs[3][0], i * 3); } // caps / beanies
      pat[i * 2] = Math.random() < .55 ? 0 : 1 + Math.floor(Math.random() * 4); pat[i * 2 + 1] = .78 + Math.random() * .3;
    });
    const mat = crowdMat(dim), meshes = {};
    for (const k of ['stand', 'cheer', 'sit']) {
      const g = G.crowd[k].clone(); for (const [a, nm] of attrs) g.setAttribute(nm, new T.InstancedBufferAttribute(a, 3)); g.setAttribute('cPat', new T.InstancedBufferAttribute(pat, 2));
      const im = new T.InstancedMesh(g, mat, n); im.frustumCulled = false; im.castShadow = false; meshes[k] = im;
    }
    const list = pts.map(([x, y, z, st]) => ({ x, y, z, base: st ? 'stand' : 'sit', s: .9 + Math.random() * .18, ry: Math.atan2(-x, -z) + (Math.random() - .5) * .5, ph: Math.random() * 6.3, cheer: 0, sign: st && Math.random() < .07 ? 1 + Math.floor(Math.random() * 4) : 0 }));
    // a few fans hold up boards while cheering: one instanced quad mesh, UV-picked per board
    const holders = list.filter(p => p.sign);
    if (holders.length) {
      if (!G.signY) { const P = G.crowd.cheer.attributes.position.array; let my = 0; for (let i = 1; i < P.length; i += 3) my = Math.max(my, P[i]); G.signY = my; }
      const g = new T.PlaneGeometry(.55, .4), uo = new Float32Array(holders.length * 2);
      holders.forEach((p, k) => { p.si = k; uo[k * 2] = ((p.sign - 1) % 2) * .5; uo[k * 2 + 1] = (Math.floor((p.sign - 1) / 2) ? 0 : .5); });
      g.setAttribute('uOff', new T.InstancedBufferAttribute(uo, 2));
      const sm = new T.MeshLambertMaterial({ map: signs(), side: T.DoubleSide });
      sm.onBeforeCompile = sh => { sh.vertexShader = 'attribute vec2 uOff;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vUv = vUv * .5 + uOff;'); };
      sm.customProgramCacheKey = () => 'hksign' + (dim ? 1 : 0); if (dim) sm.color.setScalar(.55);
      const im = new T.InstancedMesh(g, sm, holders.length); im.frustumCulled = false; meshes.sign = im;
    }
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
      if (p.sign && meshes.sign) { const up = k === 'cheer'; vc.set(0, up ? G.signY * p.s + .12 + bob : -50, .06).applyQuaternion(qc); vc.x += p.x; vc.y += up ? p.y : 0; vc.z += p.z; sc0.setScalar(up ? p.s : .0001); m4c.compose(vc, qc, sc0); meshes.sign.setMatrixAt(p.si, m4c); }
    });
    for (const m of Object.values(meshes)) m.instanceMatrix.needsUpdate = true;
  };

  // ---- bind-pose "position map": every texel of the body UV knows its 3D rest position, normal and bone.
  // Built once per resolution (512 quick / 1024 full), time-sliced; lets tattoos, veins, freckles and blush be designed in 3D
  // (seam-free) yet baked into textures. Compact storage: positions as int16 (1/16 mm), normals x/z as int8, smooth fields at half res. ----
  const LOW = (() => { try { return localStorage.getItem('mmaGfx') === 'lo'; } catch (e) { return false; } })();
  const PMs = { 512: null, 1024: null }, PQ = 1 / 16000;
  const pmFor = S => PMs[1024] || (S <= 512 ? PMs[512] : null);
  // background job queue: generators advanced in small slices so baking never stalls a frame for long
  const jobs = []; let jobT = 0;
  const runAll = g => { let r; while (!(r = g.next()).done); return r.value; };
  function pump() {
    jobT = 0; const t0 = performance.now();
    while (jobs.length && performance.now() - t0 < 9) { const j = jobs[0], r = j.g.next(); if (r.done) { jobs.shift(); try { j.done(r.value); } catch (e) { console.error(e); } } }
    if (jobs.length) jobT = setTimeout(pump, 6);
  }
  function queue(g, done) { jobs.push({ g, done }); if (!jobT) jobT = setTimeout(pump, 40); }
  kit.flush = () => { while (jobs.length) { const j = jobs.shift(); j.done(runAll(j.g)); } };
  kit.busy = () => jobs.length;
  const h3 = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  function vnoise(x, y, z) {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
    const l = (a, b, t) => a + (b - a) * t;
    return l(l(l(h3(ix, iy, iz), h3(ix + 1, iy, iz), u), l(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), u), v),
      l(l(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), u), l(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), u), v), w);
  }
  const JP = n => HP[BI[n]];
  // cylinder frame along a limb segment; seam placed on the side facing `inward`
  function cylFrame(a, b, out) {
    const A = JP(a), B = JP(b), d = B.clone().sub(A), L = d.length(); d.divideScalar(L);
    const e1 = out.clone().addScaledVector(d, -out.dot(d)).normalize(), e2 = new T.Vector3().crossVectors(d, e1);
    return { A, d, L, e1, e2 };
  }
  function cylUV(f, x, y, z) { // -> [angle 0..1 (0.5 = `out` side), t along segment in metres, radius]
    const px = x - f.A.x, py = y - f.A.y, pz = z - f.A.z, t = px * f.d.x + py * f.d.y + pz * f.d.z;
    const rx = px - f.d.x * t, ry = py - f.d.y * t, rz = pz - f.d.z * t;
    const a = Math.atan2(rx * f.e2.x + ry * f.e2.y + rz * f.e2.z, rx * f.e1.x + ry * f.e1.y + rz * f.e1.z);
    return [a / (2 * Math.PI) + .5, t, Math.hypot(rx, ry, rz)];
  }
  function* posMapGen(S) {
    if (PMs[S]) return PMs[S];
    const t0 = performance.now(); let tw = 0, ts = performance.now(); // tw: pure work time (excludes time spent yielded)
    const brk = () => { tw += performance.now() - ts; }, go = () => { ts = performance.now(); };
    const n = S * S, pos = new Int16Array(n * 3), nrm = new Int8Array(n * 2), bone = new Uint8Array(n).fill(255), m = 1024 / S;
    const A = G.body.attributes, P = A.position.array, N = A.normal.array, U = A.uv.array, I = G.body.index.array, db = G.dom.map(b => BI[b]);
    for (let t = 0; t < I.length; t += 3) {
      if (t % 6000 === 0 && t) { brk(); yield; go(); }
      const a = I[t], b = I[t + 1], c = I[t + 2];
      const ax = U[a * 2] * S - .5, ay = (1 - U[a * 2 + 1]) * S - .5, bx = U[b * 2] * S - .5, by = (1 - U[b * 2 + 1]) * S - .5, cx = U[c * 2] * S - .5, cy = (1 - U[c * 2 + 1]) * S - .5;
      const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(den) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(S - 1, Math.ceil(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(S - 1, Math.ceil(Math.max(ay, by, cy)));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const w0 = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / den, w1 = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / den, w2 = 1 - w0 - w1;
        if (w0 < -.03 || w1 < -.03 || w2 < -.03) continue;
        const i = y * S + x;
        for (let k = 0; k < 3; k++) pos[i * 3 + k] = Math.round((P[a * 3 + k] * w0 + P[b * 3 + k] * w1 + P[c * 3 + k] * w2) / PQ);
        nrm[i * 2] = Math.round((N[a * 3] * w0 + N[b * 3] * w1 + N[c * 3] * w2) * 126); nrm[i * 2 + 1] = Math.round((N[a * 3 + 2] * w0 + N[b * 3 + 2] * w1 + N[c * 3 + 2] * w2) * 126);
        bone[i] = db[w0 >= w1 && w0 >= w2 ? a : w1 >= w2 ? b : c];
      }
    }
    const core = new Uint8Array(n).fill(255); // core = island interior (1px eroded): edge texels carry anti-aliased mask junk
    for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) { const i = y * S + x; if (bone[i] !== 255 && bone[i - 1] !== 255 && bone[i + 1] !== 255 && bone[i - S] !== 255 && bone[i + S] !== 255) core[i] = bone[i]; }
    for (let pass = 0; pass < 4; pass++) { // dilate islands so seams never show unpainted texels
      brk(); yield; go();
      const prev = bone.slice();
      for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) {
        const i = y * S + x; if (prev[i] !== 255) continue;
        const j = prev[i - 1] !== 255 ? i - 1 : prev[i + 1] !== 255 ? i + 1 : prev[i - S] !== 255 ? i - S : prev[i + S] !== 255 ? i + S : -1;
        if (j < 0) continue; bone[i] = prev[j]; for (let k = 0; k < 3; k++) pos[i * 3 + k] = pos[j * 3 + k]; nrm[i * 2] = nrm[j * 2]; nrm[i * 2 + 1] = nrm[j * 2 + 1];
      }
    }
    // landmarks from the mesh itself
    const hv = []; for (let i = 0; i < G.dom.length; i++) if (G.dom[i] === 'head') hv.push(i);
    let nose = hv[0]; for (const i of hv) if (P[i * 3 + 2] > P[nose * 3 + 2]) nose = i;
    const NT = new T.Vector3(P[nose * 3], P[nose * 3 + 1], P[nose * 3 + 2]);
    let earL = hv[0]; for (const i of hv) if (P[i * 3] > P[earL * 3]) earL = i;
    const EAR = new T.Vector3(P[earL * 3], P[earL * 3 + 1], P[earL * 3 + 2]);
    const ar = [new T.Vector3(), new T.Vector3()], an = [0, 0];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x; if (MB[((y * m) * 1024 + x * m) * 4 + 1] > 140 && bone[i] !== 255) { const s = pos[i * 3] > 0 ? 0 : 1; ar[s].x += pos[i * 3] * PQ; ar[s].y += pos[i * 3 + 1] * PQ; ar[s].z += pos[i * 3 + 2] * PQ; an[s]++; } }
    ar.forEach((v, s) => v.divideScalar(Math.max(1, an[s])));
    // shared fields: mottling + blush/redness (smooth: stored at half resolution), veins (full)
    const S2 = S >> 1, mot = new Uint8Array(S2 * S2), red = new Uint8Array(S2 * S2), vein = new Uint8Array(n);
    const blobs = [[NT.x, NT.y - .004, NT.z - .008, .022, .55], [.042, NT.y + .006, NT.z - .05, .03, .5], [-.042, NT.y + .006, NT.z - .05, .03, .5], [EAR.x - .01, EAR.y, EAR.z, .03, .6], [-EAR.x + .01, EAR.y, EAR.z, .03, .6], [0, NT.y - .075, NT.z - .035, .022, .25]];
    for (const s of ['l', 'r']) {
      for (const f of ['index', 'middle', 'ring', 'pinky']) { const p = JP(`${f}_01_${s}`); blobs.push([p.x, p.y, p.z, .014, .75]); const q = JP(`${f}_02_${s}`); blobs.push([q.x, q.y, q.z, .009, .45]); }
      const e = JP('lowerarm_' + s); blobs.push([e.x, e.y + .01, e.z - .04, .035, .6]);
      const k = JP('calf_' + s); blobs.push([k.x, k.y + .01, k.z + .05, .045, .5]);
      const f = JP('ball_' + s); blobs.push([f.x, f.y + .02, f.z + .06, .04, .45]);
      const h = JP('hand_' + s); blobs.push([h.x, h.y, h.z, .045, .25]);
    }
    const vfr = ['l', 'r'].map(s => ({ s, fa: cylFrame('lowerarm_' + s, 'hand_' + s, new T.Vector3(s === 'l' ? 1 : -1, 0, 0)), ua: cylFrame('upperarm_' + s, 'lowerarm_' + s, new T.Vector3(0, 0, 1)),
      lb: BI['lowerarm_' + s], hb: BI['hand_' + s], ub: BI['upperarm_' + s] }));
    const VEINS = [[.32, 1.3, .03, .2], [.55, 1.8, .035, 1.4], [.75, 1.1, .025, 2.6], [.43, 2.4, .02, 4]];
    // blobs only tested against texels of nearby bones
    const bb = H.bones.map(() => []);
    for (const bl of blobs) { let best = 0, bd = 1e9; H.bones.forEach((nm, k) => { const p = HP[k], d = (p.x - bl[0]) ** 2 + (p.y - bl[1]) ** 2 + (p.z - bl[2]) ** 2; if (d < bd) { bd = d; best = k; } });
      H.bones.forEach((nm, k) => { const p = HP[k], d = Math.sqrt((p.x - bl[0]) ** 2 + (p.y - bl[1]) ** 2 + (p.z - bl[2]) ** 2); if (k === best || d < bl[3] * 2 + .13) bb[k].push(bl); }); }
    bb[BI.head] = blobs.slice(0, 6); for (const k of ['neck_01', 'spine_03', 'clavicle_l', 'clavicle_r']) bb[BI[k]] = [];
    for (let hy = 0; hy < S2; hy++) {
      if (hy % 32 === 0) { brk(); yield; go(); }
      for (let hx = 0; hx < S2; hx++) {
        let i = hy * 2 * S + hx * 2; if (bone[i] === 255) i++; if (bone[i] === 255) i += S; if (bone[i] === 255) i--; const b = bone[i]; if (b === 255) continue;
        const x = pos[i * 3] * PQ, y = pos[i * 3 + 1] * PQ, z = pos[i * 3 + 2] * PQ;
        mot[hy * S2 + hx] = Math.min(255, (vnoise(x * 18, y * 18, z * 18) * .65 + vnoise(x * 55 + 9, y * 55, z * 55) * .35) * 255);
        let rd = 0;
        for (const [bx, by, bz, br, bs] of bb[b]) { const dx = x - bx, dy = y - by, dz = z - bz, d2 = dx * dx + dy * dy + dz * dz; if (d2 < br * br * 4) rd += bs * Math.exp(-d2 / (br * br)); }
        red[hy * S2 + hx] = Math.min(255, rd * 255);
      }
    }
    const armB = new Set(vfr.flatMap(F => [F.lb, F.hb, F.ub]));
    for (let i = 0; i < n; i++) {
      if (i % (S * 64) === 0) { brk(); yield; go(); }
      const b = bone[i]; if (!armB.has(b)) continue;
      const x = pos[i * 3] * PQ, y = pos[i * 3 + 1] * PQ, z = pos[i * 3 + 2] * PQ;
      for (const F of vfr) {
        let v = 0;
        if (b === F.lb || b === F.hb) { // forearm: a few winding veins on the outer/top side
          const [a, t, r] = cylUV(F.fa, x, y, z), tn = t / F.fa.L;
          if (tn > -.05 && tn < 1.15) for (const [a0, fr, am, ph] of VEINS) {
            const ac = a0 + Math.sin(tn * fr * 3 + ph) * am + (tn - .5) * .06, d = Math.abs(((a - ac + 1.5) % 1) - .5) * 2 * Math.PI * r;
            v = Math.max(v, sst(.006, .0015, d) * sst(-.05, .25, tn) * sst(1.15, .85, tn) * sst(.25, .6, vnoise(tn * 6 + ph * 3, a0 * 9, 1.5)));
          }
        } else if (b === F.ub) { // biceps: cephalic vein
          const [a, t, r] = cylUV(F.ua, x, y, z), tn = t / F.ua.L, ac = .5 + (F.s === 'l' ? 1 : -1) * (.08 + Math.sin(tn * 5) * .025);
          const d = Math.abs(((a - ac + 1.5) % 1) - .5) * 2 * Math.PI * r; v = sst(.0048, .0014, d) * sst(.25, .55, tn) * sst(1.05, .85, tn);
        }
        if (v) vein[i] = Math.max(vein[i], v * 255);
      }
    }
    brk(); kit._pmMs = tw; kit._pmWall = performance.now() - t0;
    const pm = { S, pos, nrm, bone, core, mot, red, vein, ar, NT, EAR };
    PMs[S] = pm; if (S === 1024) PMs[512] = null; // the full map also serves quick bakes (stride 2)
    return pm;
  }
  // ---- procedural tattoos: original designs drawn on small canvases, wrapped onto limbs / torso in 3D ----
  const INK = '#15191f', INKS = ['#15191f', '#15191f', '#1b2a3a'];
  function drawCanvas(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); fn(x, w, h); return { w, h, d: x.getImageData(0, 0, w, h).data }; }
  function swoosh(x, q, px, py, ang, len, wid, curl) { // tapered tribal blade
    const L = [], R = []; let a = ang, cx = px, cy = py; const st = 24;
    for (let i = 0; i <= st; i++) { const t = i / st, w = wid * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.15)), .75) * (1 - t * .5) + .4;
      const nx = -Math.sin(a), ny = Math.cos(a); L.push([cx + nx * w, cy + ny * w]); R.push([cx - nx * w, cy - ny * w]);
      cx += Math.cos(a) * len / st; cy += Math.sin(a) * len / st; a += curl / st * (1 + t); }
    x.beginPath(); L.forEach(p => x.lineTo(p[0], p[1])); R.reverse().forEach(p => x.lineTo(p[0], p[1])); x.closePath(); x.fill();
  }
  function scriptLine(x, q, x0, y0, len, hgt, lw) { // illegible cursive flourish (no real text)
    x.lineWidth = lw; x.lineCap = 'round'; x.beginPath(); let px = x0; x.moveTo(px, y0);
    while (px < x0 + len) { const k = q(); if (k < .18) { px += hgt * .5; x.moveTo(px, y0); continue; }
      const lh = hgt * (k > .8 ? 1.6 : .7 + q() * .4), wd = hgt * (.35 + q() * .35);
      x.bezierCurveTo(px + wd * .2, y0 - lh, px + wd * .9, y0 - lh, px + wd * .6, y0); px += wd * .7;
      if (q() < .3) { x.bezierCurveTo(px + wd * .1, y0 + lh * .5, px - wd * .2, y0 + lh * .6, px + wd * .3, y0); } }
    x.stroke();
  }
  function rose(x, q, cx, cy, r) {
    x.save(); x.lineWidth = Math.max(1, r * .07); x.strokeStyle = INK;
    const g = x.createRadialGradient(cx, cy, r * .1, cx, cy, r * 1.05); g.addColorStop(0, 'rgba(21,25,31,.75)'); g.addColorStop(1, 'rgba(21,25,31,.15)'); x.fillStyle = g;
    x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
    for (let i = 0; i < 7; i++) { const rr = r * (1 - i * .13), a0 = q() * 6.28; x.beginPath(); x.arc(cx + (q() - .5) * r * .1, cy + (q() - .5) * r * .1, rr, a0, a0 + 3.6 + q()); x.stroke(); }
    x.fillStyle = INK; for (let i = 0; i < 3; i++) { const a = q() * 6.28; x.save(); x.translate(cx + Math.cos(a) * r * 1.25, cy + Math.sin(a) * r * 1.25); x.rotate(a); x.beginPath(); x.ellipse(0, 0, r * .5, r * .2, 0, 0, 7); x.fill(); x.restore(); }
    x.restore();
  }
  function mandala(x, q, cx, cy, r) {
    x.save(); x.strokeStyle = INK; x.fillStyle = INK; x.lineWidth = Math.max(2, r * .05);
    const rings = 3 + Math.floor(q() * 3);
    for (let k = 0; k < rings; k++) { const rr = r * (k + 1) / rings, np = 8 + 4 * Math.floor(q() * 3), sty = Math.floor(q() * 3);
      x.beginPath(); x.arc(cx, cy, rr, 0, 7); x.stroke();
      for (let i = 0; i < np; i++) { const a = i / np * 6.283; x.save(); x.translate(cx + Math.cos(a) * rr * .82, cy + Math.sin(a) * rr * .82); x.rotate(a);
        if (sty === 0) { x.beginPath(); x.ellipse(0, 0, rr / rings * .5, rr * .14, 0, 0, 7); x.stroke(); }
        else if (sty === 1) { x.beginPath(); x.arc(0, 0, r * .03, 0, 7); x.fill(); }
        else { x.beginPath(); x.moveTo(-rr / rings * .4, -rr * .12); x.lineTo(rr / rings * .5, 0); x.lineTo(-rr / rings * .4, rr * .12); x.fill(); }
        x.restore(); } }
    x.beginPath(); x.arc(cx, cy, r * .12, 0, 7); x.fill(); x.restore();
  }
  function star(x, cx, cy, r, fill) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 - Math.PI / 2, rr = i % 2 ? r * .45 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.closePath(); if (fill) { x.fillStyle = fill; x.fill(); } x.lineWidth = Math.max(1.2, r * .12); x.strokeStyle = INK; x.stroke(); }
  function polyBand(x, q, y0, y1, w, kind) {
    x.fillStyle = INK; x.strokeStyle = INK; const h = y1 - y0;
    if (kind === 0) { const n = Math.round(w / (h * .8)); for (let i = 0; i < n; i++) { const a = i * w / n; x.beginPath(); x.moveTo(a, y1); x.lineTo(a + w / n / 2, y0); x.lineTo(a + w / n, y1); x.fill(); } } // shark teeth
    else if (kind === 1) { x.lineWidth = h * .22; x.beginPath(); const n = Math.round(w / h); for (let i = 0; i <= n; i++) x.lineTo(i * w / n, i % 2 ? y0 + h * .2 : y1 - h * .2); x.stroke(); } // zigzag
    else if (kind === 2) { for (let k = 0; k < 3; k++) x.fillRect(0, y0 + k * h / 3, w, h / 7); } // pinstripes
    else if (kind === 3) { const n = Math.round(w / (h * .6)); for (let i = 0; i < n; i++) { x.beginPath(); x.arc((i + .5) * w / n, (y0 + y1) / 2, h * .2, 0, 7); x.fill(); } } // dots
    else if (kind === 4) { x.fillRect(0, y0 + h * .3, w, h * .4); } // bar
    else { const n = Math.round(w / h); for (let i = 0; i < n; i++) { const a = i * w / n; x.beginPath(); x.moveTo(a, (y0 + y1) / 2); x.lineTo(a + w / n * .5, y0); x.lineTo(a + w / n, (y0 + y1) / 2); x.lineTo(a + w / n * .5, y1); x.fill(); } } // diamonds
  }
  // sleeve canvas: x = around the limb (wraps; centre = outer side), y = shoulder (top, incl. shoulder cap) -> wrist (bottom)
  function sleeveDesign(style, seed, cover) {
    const q = rng(seed), sd0 = seed;
    return drawCanvas(256, 640, (x, w, h) => {
      const y0 = h * .02, y1 = h * (cover === 0 ? .52 : cover === 1 ? .97 : .97), yA = cover === 2 ? h * .58 : y0;
      x.fillStyle = INK; x.strokeStyle = INK;
      const wrap = f => { for (const o of [-w, 0, w]) { x.save(); x.translate(o, 0); f(); x.restore(); } };
      if (style === 0) { // tribal blades
        const n = 18 + Math.floor(q() * 10);
        for (let i = 0; i < n; i++) { const px = q() * w, py = yA + q() * (y1 - yA) * .85, a = (q() < .5 ? 1 : -1) * (.6 + q() * 1.4) + Math.PI / 2 * (q() < .5 ? 1 : -1), L = 50 + q() * 110, W = 5 + q() * 9, c = (q() - .5) * 3.4;
          wrap(() => swoosh(x, q, px, py, a, L, W, c)); }
      } else if (style === 1) { // polynesian bands
        let y = yA; while (y < y1 - 10) { const bh = 10 + q() * 26; wrap(() => polyBand(x, q, y, Math.min(y1, y + bh), w, Math.floor(q() * 6))); y += bh + 4 + q() * 8; }
      } else if (style === 2) { // blackwork: soft grey wash + roses + stars
        for (let i = 0; i < 22; i++) { const px = q() * w, py = yA + q() * (y1 - yA), r = 30 + q() * 55; wrap(() => { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(21,25,31,.45)'); g.addColorStop(1, 'rgba(21,25,31,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }); }
        const nr = 3 + Math.floor(q() * 3); for (let i = 0; i < nr; i++) { const px = w * (.15 + q() * .7), py = yA + 40 + q() * (y1 - yA - 80), r = 24 + q() * 18; wrap(() => rose(x, rng(sd0 + i), px, py, r)); }
        for (let i = 0; i < 4; i++) star(x, w * (.2 + q() * .6), yA + q() * (y1 - yA), 6 + q() * 7, INK);
      } else if (style === 3) { // geometric / mandala on the shoulder + linework
        mandala(x, q, w / 2, yA + (cover === 2 ? 70 : 80), 62 + q() * 15);
        x.lineWidth = 4; for (let i = 0; i < 6; i++) { const yy = yA + 160 + i * 18; if (yy > y1) break; wrap(() => { x.beginPath(); x.moveTo(0, yy); x.lineTo(w, yy + (i % 2 ? 6 : -6)); x.stroke(); }); }
        for (let i = 0; i < 140; i++) { const yy = yA + 150 + q() * (y1 - yA - 150); x.beginPath(); x.arc(w * (.2 + q() * .6), yy, 1.8 + q() * 1.5, 0, 7); x.fill(); }
        for (let i = 0; i < 3; i++) { const yy = yA + 230 + i * 70; if (yy > y1 - 20) break; wrap(() => polyBand(x, q, yy, yy + 16, w, 5)); }
      } else { // old school flash pieces with a little colour
        const cols = ['#8e1b1b', '#245a3c', '#b38a1c', '#2b4c7e'];
        const no = cover === 0 ? 3 : 5; for (let i = 0; i < no; i++) { const py = yA + 50 + i * (y1 - yA - 90) / (no - 1), px = w * ((i % 2 ? .28 : .62) + q() * .12), r = 30 + q() * 14, k = Math.floor(q() * 3), c = cols[Math.floor(q() * cols.length)];
          if (k === 0) star(x, px, py, r, c);
          else if (k === 1) { x.beginPath(); x.moveTo(px, py - r); x.lineTo(px + r * .7, py); x.lineTo(px, py + r); x.lineTo(px - r * .7, py); x.closePath(); x.fillStyle = c; x.fill(); x.lineWidth = 4; x.strokeStyle = INK; x.stroke(); }
          else { x.fillStyle = c; x.beginPath(); x.arc(px, py, r * .7, 0, 7); x.fill(); x.lineWidth = 4; x.strokeStyle = INK; x.stroke(); x.beginPath(); x.arc(px, py, r * .35, 0, 7); x.stroke(); }
          for (let j = 0; j < 4; j++) { x.fillStyle = INK; x.beginPath(); x.arc(px + (q() - .5) * r * 3, py + (q() - .5) * r * 2, 2 + q() * 2, 0, 7); x.fill(); } }
      }
      if (cover !== 0 && q() < .5) { x.fillStyle = INK; for (const yy of [y1 - 14, y1 - 4]) wrap(() => x.fillRect(0, yy, w, 4)); } // wrist bands
    });
  }
  // torso canvases (x across, y down); drawn as half + mirror for symmetric pieces
  function torsoDesign(kind, seed, w, h) {
    const q = rng(seed);
    return drawCanvas(w, h, (x) => {
      x.fillStyle = INK; x.strokeStyle = INK;
      const mirror = f => { f(); x.save(); x.translate(w, 0); x.scale(-1, 1); f(rng(seed)); x.restore(); };
      if (kind === 'wings') mirror((qq = rng(seed + 1)) => {
        for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) { const t = i / 8, a = -.35 - t * 1.1 + row * .18, L = (55 - row * 12) * (1 - t * .35) * w / 512, px = w * .47 - Math.cos(t * 1.3) * w * (.08 + row * .05) - t * w * .3, py = h * (.3 + row * .14) + Math.sin(t * 2.2) * h * .12;
          x.save(); x.translate(px, py); x.rotate(Math.PI - a); x.beginPath(); x.ellipse(L * .5, 0, L * .55, L * .14, 0, 0, 7); x.globalAlpha = .55 + row * .15; x.fill(); x.restore(); } x.globalAlpha = 1; });
      else if (kind === 'tribal') mirror((qq = rng(seed + 2)) => { for (let i = 0; i < 7; i++) swoosh(x, qq, w * (.5 - qq() * .35), h * (.25 + qq() * .5), Math.PI + (qq() - .5) * 1.6, w * (.1 + qq() * .16), 5 + qq() * 9, (qq() - .5) * 3); });
      else if (kind === 'script') { const lines = 1 + Math.floor(q() * 2); for (let i = 0; i < lines; i++) scriptLine(x, q, w * .12 + q() * 20, h * (.45 + i * .3), w * .72, h * .16, 2.6); }
      else if (kind === 'mandala') mandala(x, q, w / 2, h / 2, Math.min(w, h) * .42);
      else if (kind === 'cross') { const cx = w / 2; x.fillRect(cx - w * .03, h * .08, w * .06, h * .84); x.fillRect(cx - w * .16, h * .28, w * .32, w * .06); rose(x, q, cx, h * .78, w * .07); }
    });
  }
  const tatCache = new Map();
  function tattooPlan(look) {
    const key = look.tat + '|' + look.tsd;
    if (tatCache.has(key)) { const v = tatCache.get(key); tatCache.delete(key); tatCache.set(key, v); return v; }
    const tat = look.tat | 0, q = rng((look.tsd | 0) + 11), style = Math.floor(q() * 5), plan = [];
    const sleeve = s => { const cover = Math.floor(q() * 3), sd = Math.floor(q() * 1e6), D = sleeveDesign(q() < .7 ? style : Math.floor(q() * 5), sd, cover);
      const out = new T.Vector3(s === 'l' ? 1 : -1, 0, 0);
      const ua = cylFrame('upperarm_' + s, 'lowerarm_' + s, out), fa = cylFrame('lowerarm_' + s, 'hand_' + s, out);
      plan.push({ type: 'arm', D, ua, fa, bones: new Set(['clavicle_' + s, 'upperarm_' + s, 'lowerarm_' + s, 'hand_' + s].map(b => BI[b])), side: s === 'l' ? 1 : -1 }); };
    if (tat & 1) sleeve('l'); if (tat & 2) sleeve('r');
    if (tat & 4) {
      const kinds = ['wings', 'tribal', 'mandala', 'cross', 'script'], k1 = kinds[Math.floor(q() * kinds.length)], front = q() < .6;
      const D = torsoDesign(k1, Math.floor(q() * 1e6), 512, k1 === 'script' ? 160 : 320);
      plan.push({ type: 'plane', D, cx: 0, cy: front ? 1.33 : 1.3, w: front ? .4 : .44, h: (front ? .4 : .44) * D.h / D.w, nz: front ? 1 : -1 });
      if (q() < .4) { const D2 = torsoDesign(front ? 'wings' : 'script', Math.floor(q() * 1e6), 512, front ? 320 : 160); plan.push({ type: 'plane', D: D2, cx: 0, cy: front ? 1.3 : 1.12, w: front ? .44 : .3, h: (front ? .44 : .3) * D2.h / D2.w, nz: front ? -1 : 1 }); }
    }
    if (tat && q() < .35) { // ribs script
      const D = torsoDesign('script', Math.floor(q() * 1e6), 512, 160), s = q() < .5 ? 1 : -1;
      plan.push({ type: 'side', D, cz: .0, cy: 1.15, w: .22, h: .22 * D.h / D.w, sx: s });
    }
    tatCache.set(key, plan); if (tatCache.size > 8) tatCache.delete(tatCache.keys().next().value); return plan;
  }
  function sampleD(D, u, v) { // -> [alpha, r, g, b]
    if (u < 0 || u >= 1 || v < 0 || v >= 1) return null;
    const o = (Math.floor(v * D.h) * D.w + Math.floor(u * D.w)) * 4, a = D.d[o + 3]; return a ? [a / 255, D.d[o], D.d[o + 1], D.d[o + 2]] : null;
  }
  function tattooAt(plan, b, x, y, z, nx, ny, nz) {
    for (const p of plan) {
      if (p.type === 'arm') {
        if (!p.bones.has(b) || x * p.side < .14) continue;
        let a, v;
        const [a1, t1] = cylUV(p.ua, x, y, z), tn = t1 / p.ua.L;
        if (tn < 1.02) { a = a1; v = .12 + Math.max(-.12, tn) * .4; if (tn < -.12) continue; }
        else { const [a2, t2] = cylUV(p.fa, x, y, z); a = a2; v = .52 + Math.min(1, t2 / p.fa.L) * .48; }
        const r = sampleD(p.D, (a + 1) % 1, v); if (r) { r[0] *= sst(.03, .12, v); return r; }
      } else if (p.type === 'plane') {
        if (nz * p.nz < .2 || b === BI.head) continue;
        const r = sampleD(p.D, ((x - p.cx) * p.nz) / p.w + .5, (p.cy - y) / p.h + .5); if (r) return r;
      } else if (p.type === 'side') {
        if (nx * p.sx < .45 || b === BI.head) continue;
        const r = sampleD(p.D, ((z - p.cz) * p.sx * -1) / p.w + .5, (p.cy - y) / p.h + .5); if (r) return r;
      }
    }
    return null;
  }

  // ---- skin albedo bake (time-sliced generator). S = output size; reads the position map with stride pm.S / S ----
  const texLo = new Map(), texHi = new Map();
  const skinKey = (look, cav, ageB) => [look.skin, look.hair, look.hs, look.bs, look.tat, look.tsd, cav, ageB].join('|');
  function mkTex(d, S, srgb) {
    const t = new T.DataTexture(d, S, S, T.RGBAFormat); t.flipY = true; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 4;
    if (srgb) t.encoding = T.sRGBEncoding; t.needsUpdate = true; t._shared = true; return t;
  }
  function cachePut(C, key, t, max) { if (C.size >= max) { const k0 = C.keys().next().value; C.get(k0).dispose(); C.delete(k0); } C.set(key, t); return t; }
  function* skinGen(look, cav, ageB, S) {
    let pm = pmFor(S); if (!pm && S <= 512) { finishNow('P'); pm = pmFor(S); } if (!pm) pm = yield* posMapGen(Math.max(512, S));
    const PB = pm.bone, PP = pm.pos, PN = pm.nrm, PS = pm.S, k = PS / S, m = 1024 / S, S2 = PS >> 1, CORE = pm.core;
    const d = new Uint8ClampedArray(S * S * 4), done = new Uint8Array(S * S);
    const sk = hex(look.skin).map((v, i, a) => { const L = (a[0] + a[1] + a[2]) / 765; return Math.min(255, v * (L < .3 ? 1.28 : L < .42 ? 1.1 : 1)); }), hr = hex(look.hair || '#222');
    new Uint32Array(d.buffer).fill((255 << 24 | sk[2] << 16 | sk[1] << 8 | sk[0]) >>> 0);
    const lum = (sk[0] * .3 + sk[1] * .59 + sk[2] * .11) / 255;
    const hs = look.hs, hairA = [.12, .8, .92, .95, .95, .25, .9, .95, .95, .9, .9, .92][hs] ?? .9;
    const bs = look.bs, beardA = [0, .36, .88, .95, 0, .3][bs] || 0, gtA = bs === 4 || bs === 5 ? .72 : 0;
    { const gy = [0, .14, .3, .42][ageB | 0] || 0; if (gy) { const l = (hr[0] + hr[1] + hr[2]) / 3; for (let c = 0; c < 3; c++) hr[c] += (Math.max(l, 150) - hr[c]) * gy * .9; } } // greying under the fur, so grey strands don't sit on a dark base
    const brow = hex(new T.Color(look.hair || '#222').multiplyScalar(lum > .5 ? .7 : .5));
    const fq = rng((look.tsd | 0) + 5), frk = lum > .55 && fq() < .4 ? .35 + fq() * .5 : 0, mot = .07 + fq() * .05, bh = lum > .4 && lightOf(look.hair) < .45 && fq() < .35 ? .5 + fq() * .5 : 0;
    const BHB = new Set(['spine_01', 'spine_02', 'spine_03', 'pelvis', 'lowerarm_l', 'lowerarm_r', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r'].map(b => BI[b])), sp3 = BI.spine_03, sp2 = BI.spine_02, sp1 = BI.spine_01, pel = BI.pelvis, HD = BI.head, NK = BI.neck_01;
    const vs = sst(.45, 1.05, cav), plan = tattooPlan(look), tatB = new Set();
    for (const p of plan) if (p.bones) p.bones.forEach(b => tatB.add(b)); else ['spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r', 'neck_01', 'pelvis', 'upperarm_l', 'upperarm_r'].forEach(b => tatB.add(BI[b]));
    const redK = .32 + lum * .35, [A0, A1] = pm.ar, arR = .0125 + fq() * .003;
    const sc3 = 1 / .0065, ey0 = H.eyes[0][1], ez0 = H.eyes[0][2], bseed = [fq() * .003 - .0015, .85 + fq() * .35, fq() * .004];
    const cutTop = hs === 9 || hs === 11; // faded / undercut sides
    let seed = 1;
    for (let y = 0; y < S; y++) {
      if (y % 24 === 0 && y) yield;
      for (let x = 0; x < S; x++) {
        const pi = (y * k) * PS + x * k, bn = CORE[pi]; if (bn === 255) continue;
        const i = y * S + x, o = i * 4, mo = ((y * m) * 1024 + x * m) * 4, hi2 = ((y * k) >> 1) * S2 + ((x * k) >> 1); done[i] = 1;
        seed = (seed * 16807) % 2147483647; const nz = seed / 2147483647;
        const MOT = pm.mot[hi2] / 255 - .5;
        let r = sk[0], g = sk[1], b = sk[2]; { const L = r * .3 + g * .59 + b * .11, kk = lum > .7 ? .06 : .16; r += (L - r) * kk; g += (L - g) * kk; b += (L - b) * kk * .6; }
        const v = .975 + nz * .04 + MOT * mot; r *= v; g *= v * (1 - MOT * .03); b *= v;
        // muscle definition: concave = darker, convex = slightly lighter
        const PX = PP[pi * 3] * PQ, PY = PP[pi * 3 + 1] * PQ, PZ = PP[pi * 3 + 2] * PQ, X = PX, Y = PY - ey0, Z = PZ - ez0;
        const ub = sst(-.01, -.05, PZ) * sst(1.2, 1.3, PY) * sst(1.58, 1.5, PY); // blotchy cavity bake on the upper back: mostly ignored
        const c = (MC[mo + 1] / 255 - .5) * (1 - ub * .8) + .07, sh = 1 - c * cav * 1.4; r *= sh; g *= sh * .99; b *= sh * .98;
        // blush / redness on nose, cheeks, ears, knuckles, elbows, knees
        const rd = pm.red[hi2] / 255 * redK; if (rd > 0) { r *= 1 + rd * .05; g *= 1 - rd * .22; b *= 1 - rd * .2; }
        const lips = MA[mo] / 255 * .5; r += (sk[0] * .74 + 8 - r) * lips; g += (sk[1] * .5 - g) * lips; b += (sk[2] * .54 - b) * lips;
        if (ageB && bn === HD) { // forehead lines + crow's feet + nasolabial shading for veterans
          let wr = 0;
          if (Z > -.03 && Y > .035 && Y < .075 && Math.abs(X) < .05) wr = Math.pow(Math.abs(Math.sin((Y + X * X * 2) * 520)), 12) * sst(.05, .03, Math.abs(X)) * sst(.035, .045, Y) * sst(.075, .062, Y);
          const ax = Math.abs(X); if (ax > .04 && ax < .065 && Math.abs(Y) < .014 && Z > -.05) wr = Math.max(wr, Math.pow(Math.abs(Math.sin(Math.atan2(Y, ax - .03) * 9)), 10) * sst(.04, .047, ax) * sst(.065, .055, ax) * .8);
          if (Y < -.03 && Y > -.075 && Z > -.01) wr = Math.max(wr, sst(.006, .001, Math.abs(ax - .024 + (Y + .03) * .25)) * .6);
          wr *= ageB * .22; r *= 1 - wr; g *= 1 - wr * 1.1; b *= 1 - wr * 1.1;
        }
        const lid = MB[mo + 2] / 255 * .25; r *= 1 - lid * .3; g *= 1 - lid * .35; b *= 1 - lid * .3;
        if (bn === sp3) { // areolae
          const C = PX > 0 ? A0 : A1, dd = Math.hypot(PX - C.x, PY - C.y, PZ - C.z);
          if (dd < arR * 1.3) { const a = sst(arR, arR * .7, dd) * .55 + sst(.0045, .003, dd) * .25; r += (sk[0] * .66 - r) * a; g += (sk[1] * .46 - g) * a; b += (sk[2] * .44 - b) * a; }
        }
        // veins: faint blue-green under fair skin
        const vn = pm.vein[pi]; if (vn) { const a = vn / 255 * vs * (.1 + lum * .22); r *= 1 - a * 1.1; g *= 1 - a * .7; b *= 1 - a * .25; }
        // freckles
        if (frk && PY > 1.2) {
          const cx = Math.floor(PX * sc3), cy = Math.floor(PY * sc3), cz = Math.floor(PZ * sc3);
          if (h3(cx, cy, cz) < frk * .5) { const jx = (cx + .2 + h3(cy, cz, cx) * .6) / sc3, jy = (cy + .2 + h3(cz, cx, cy) * .6) / sc3, jz = (cz + .2 + h3(cx + 7, cy, cz) * .6) / sc3, dd = Math.hypot(PX - jx, PY - jy, PZ - jz);
            const a = sst(.0016, .0007, dd) * (.25 + h3(cx, cy + 3, cz) * .3); r *= 1 - a * .25; g *= 1 - a * .42; b *= 1 - a * .55; }
        }
        // body hair: chest, belly line, forearms, legs (short dark hairs read as fine speckle)
        if (bh && BHB.has(bn)) {
          let w = 0;
          if (bn === sp3 || bn === sp2 || bn === sp1 || bn === pel) { if (PN[pi * 2 + 1] > 30) w = Math.exp(-(PX * PX) / .0045 - (PY - 1.3) * (PY - 1.3) / .006) * .9 + (PY < 1.16 && PY > .96 ? Math.exp(-(PX * PX) / .00025) * .8 : 0); }
          else if (bn === BI.lowerarm_l || bn === BI.lowerarm_r) w = .45; else w = .45 * sst(.08, .2, PY);
          if (w > .02) { const hv = h3(Math.floor(PX * 420), Math.floor(PY * 160), Math.floor(PZ * 420));
            if (hv > .45) { const a = w * bh * (hv - .45) * 1.1 * (.7 + nz * .3); r += (hr[0] - r) * a; g += (hr[1] - g) * a; b += (hr[2] - b) * a; } }
        }
        // tattoos (ink sits under the skin: multiply, slightly blurred by the dermis)
        if (plan.length && tatB.has(bn)) {
          const tt = tattooAt(plan, bn, PX, PY, PZ, PN[pi * 2] / 126, 0, PN[pi * 2 + 1] / 126);
          if (tt) { const a = tt[0] * (.82 + nz * .1) * (.9 - lum * .08), kr = Math.max(.1, tt[1] / 255 * 1.6), kg = Math.max(.12, tt[2] / 255 * 1.6), kb = Math.max(.15, tt[3] / 255 * 1.6);
            r *= 1 - a * (1 - Math.min(1, kr)); g *= 1 - a * (1 - Math.min(1, kg)); b *= 1 - a * (1 - Math.min(1, kb)); }
        }
        const nl = MB[mo] / 255 * .55; r += (235 - r) * nl * .5; g += (200 - g) * nl * .5; b += (190 - b) * nl * .5;
        let sc = 0, bd = 0, bw = 0;
        if (bn === HD || bn === NK) {
          let scA = hairA;
          if (hs === 7) scA *= .55 + .45 * Math.sin(x / S * 260) ** 2;
          else if (hs === 10) scA *= .5 + .5 * Math.sin((X * 1.15 + Math.abs(X) * .4) * 520) ** 2; // cornrows running front to back
          if (cutTop) scA *= hs === 9 ? .12 + .88 * sst(-.005, .055, Y + (Z < -.07 ? .015 : 0)) : .1 + .9 * sst(.045, .055, Y);
          let scm = MA[mo + 1] / 255; if (hs > 0 && hs !== 5 && hs !== 7) { scm = Math.max(scm, hairExt(X, Y, Z)) * (1 - earX(X, Y, Z)); const nn = napeLine(X, Y, Z); if (nn >= 0) scm = nn; }
          if (hs === 5) scm *= 1 - earX(X, Y, Z);
          sc = scm * scA * (.7 + nz * .45);
          bd = Math.max(Math.max(MA[mo + 2] / 255, beardExt(X, Y, Z, bs)) * beardA, MC[mo + 2] / 255 * gtA) * (.55 + nz * .6) * (1 - sst(.05, .3, MA[mo] / 255));
          if ((bs === 2 || bs === 3) && Z > -.075 && Math.abs(X) > .031 && Y > -.06) { const yt = beardTop(X, Z); bd *= sst(yt + .003, yt - .003, Y) * sst(.031, .036, Math.abs(X)) + 1 - sst(.031, .036, Math.abs(X)); }
          if (bn === HD) bw = browAt(X, Y, Z, bseed) * (.62 + nz * .38);
        }
        const ha = Math.min(1, Math.max(sc, bd));
        r += (hr[0] - r) * ha; g += (hr[1] - g) * ha; b += (hr[2] - b) * ha;
        const ba = Math.min(1, bw); r += (brow[0] - r) * ba; g += (brow[1] - g) * ba; b += (brow[2] - b) * ba;
        d[o] = r; d[o + 1] = g; d[o + 2] = b;
      }
    }
    // real skin detail (scan-derived ratio map): pores, blotches, nipples, lips, knuckle creases
    if (SD) { const mm = 1024 / S, kd = look.skinDK ?? 1; for (let y = 0; y < S; y++) { if (y % 128 === 0 && y) yield; for (let x = 0; x < S; x++) { const i = y * S + x; if (!done[i]) continue; const o = i * 4, q = ((y * mm | 0) * 1024 + (x * mm | 0)) * 4;
      d[o] *= 1 + (SD[q] / 128 - 1) * kd; d[o + 1] *= 1 + (SD[q + 1] / 128 - 1) * kd; d[o + 2] *= 1 + (SD[q + 2] / 128 - 1) * kd; } } }
    // moles: a few small dark spots stamped in UV space
    { const nm = 3 + Math.floor(fq() * 9), sz = S / 1024;
      for (let kk = 0, tries = 0; kk < nm && tries < 400; tries++) { const i = Math.floor(fq() * S * S), cx = i % S, cy = Math.floor(i / S), bn = CORE[(cy * k) * PS + cx * k]; if (bn === 255 || /^(index|middle|ring|pinky|thumb|ball|foot)/.test(H.bones[bn])) continue;
        kk++; const rr = (.8 + fq() * 1.4) * Math.max(.6, sz);
        for (let yy = -3; yy <= 3; yy++) for (let xx = -3; xx <= 3; xx++) { const dd = Math.hypot(xx, yy); if (dd > rr + 1) continue; const a = Math.min(1, rr + .5 - dd) * .55, o = ((cy + yy) * S + cx + xx) * 4;
          if (o < 0 || o >= d.length) continue; d[o] *= 1 - a * .45; d[o + 1] *= 1 - a * .55; d[o + 2] *= 1 - a * .6; } } }
    yield;
    dilate(d, done, S, 7);
    return mkTex(new Uint8Array(d.buffer), S, true);
  }
  function dilate(d, fill, S, passes) { // push island colours outward so filtering / mips never pick up off-island texels
    for (let p = 0; p < passes; p++) { const nf = fill.slice();
      for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) { const i = y * S + x; if (fill[i]) continue;
        const j = fill[i - 1] ? i - 1 : fill[i + 1] ? i + 1 : fill[i - S] ? i - S : fill[i + S] ? i + S : -1; if (j < 0) continue;
        d[i * 4] = d[j * 4]; d[i * 4 + 1] = d[j * 4 + 1]; d[i * 4 + 2] = d[j * 4 + 2]; d[i * 4 + 3] = d[j * 4 + 3]; nf[i] = 1; }
      fill = nf; }
  }
  // Texture levels: 0 = draft (256, baked synchronously, ~1/4 cost), 1 = quick (512, baked in the background job queue),
  // 2 = full (1024, background, only once a fighter is seen large; never on LOWGFX). A material whose fighter becomes large
  // on screen while still on a draft finishes its pending bake on the spot (one-shot renders such as portraits stay sharp).
  const texDr = new Map(), pend = new Map();
  function bake(cache, max, pk, mk, cb) { // pk: pending-job key; mk(): generator; cb(tex) when ready
    if (pend.has(pk)) return pend.get(pk).cbs.push(cb);
    const p = { cbs: [cb], job: null }; pend.set(pk, p);
    p.job = { g: mk(), done: t => { pend.delete(pk); if (cache) cachePut(cache, pk.slice(2), t, max); p.cbs.forEach(f => f(t)); } };
    jobs.push(p.job); if (!jobT) jobT = setTimeout(pump, 40);
  }
  function finishNow(pk) { const p = pend.get(pk); if (!p) return; const i = jobs.indexOf(p.job); if (i >= 0) jobs.splice(i, 1); p.job.done(runAll(p.job.g)); }
  function skinTex(look, cav, ageB, hi) { // -> [texture, level]
    ageB = ageB || 0; const key = skinKey(look, cav, ageB);
    if (texHi.has(key)) return [texHi.get(key), 2];
    if (hi) return [cachePut(texHi, key, runAll(skinGen(look, cav, ageB, 1024)), 4), 2];
    if (texLo.has(key)) return [texLo.get(key), 1];
    if (texDr.has(key)) return [texDr.get(key), 0];
    return [cachePut(texDr, key, runAll(skinGen(look, cav, ageB, 256)), 24), 0];
  }
  const skinTexLo = (look, cav, ageB, cb) => { const key = skinKey(look, cav, ageB); if (texLo.has(key)) return cb(texLo.get(key)); const L = { ...look };
    bake(texLo, LOW ? 8 : 12, 'L|' + key, () => skinGen(L, cav, ageB, 512), t => { cb(t); const d = texDr.get(key); if (d) { texDr.delete(key); d.dispose(); } }); }; // draft no longer needed
  function skinTexHi(look, cav, ageB, cb) {
    const key = skinKey(look, cav, ageB); if (texHi.has(key)) return cb(texHi.get(key));
    const L = { ...look }; bake(texHi, 4, 'H|' + key, () => skinGen(L, cav, ageB, 1024), cb);
  }
  // ---- baked detail normal map (muscle definition, veins, nipples) + roughness variation in alpha ----
  // Cav-independent: muscle relief is baked at unit strength and scaled per fighter in the shader (uCavS), so at most two maps exist
  // (with / without forearm veins) instead of one per muscularity level.
  const nrmLo = [null, null], nrmHi = [null, null];
  function* nrmGen(vv, S) {
    let pm = pmFor(S); if (!pm && S <= 512) { finishNow('P'); pm = pmFor(S); } if (!pm) pm = yield* posMapGen(Math.max(512, S));
    const PS = pm.S, k = PS / S, m = 1024 / S, n = S * S, hgt = new Float32Array(n), [A0, A1] = pm.ar, sp3 = BI.spine_03, HD = BI.head, PP = pm.pos;
    let fill = new Uint8Array(n);
    for (let y = 0; y < S; y++) {
      if (y % 64 === 0 && y) yield;
      for (let x = 0; x < S; x++) { const i = y * S + x, pi = (y * k) * PS + x * k, bn = pm.core[pi]; if (bn === 255) continue; // heights only from island interiors
        const mo = ((y * m) * 1024 + x * m) * 4, py = PP[pi * 3 + 1] * PQ, pz = PP[pi * 3 + 2] * PQ;
        // the source cavity bake is blotchy across the upper back / trapezius: keep only a little of it there
        const ub = sst(-.01, -.05, pz) * sst(1.2, 1.3, py) * sst(1.58, 1.5, py);
        let h = (MC[mo + 1] / 255 - .5) * 1.6 * (1 - ub * .75) + (vv ? pm.vein[pi] / 255 * .13 : 0);
        if (bn === sp3) { const px = PP[pi * 3] * PQ, C = px > 0 ? A0 : A1, dd = Math.hypot(px - C.x, py - C.y, pz - C.z); h += sst(.0055, .002, dd) * .65 + sst(.013, .009, dd) * .12; }
        hgt[i] = h; fill[i] = 1; }
    }
    const inner = fill.slice(); // dilate first, then blur: blurring across island borders left bright seam rims
    for (let p = 0; p < 6; p++) { yield; const nf = fill.slice(); for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) { const i = y * S + x; if (fill[i]) continue;
      let a = 0, c = 0; if (fill[i - 1]) { a += hgt[i - 1]; c++; } if (fill[i + 1]) { a += hgt[i + 1]; c++; } if (fill[i - S]) { a += hgt[i - S]; c++; } if (fill[i + S]) { a += hgt[i + S]; c++; } if (c) { hgt[i] = a / c; nf[i] = 1; } } fill = nf; }
    yield;
    { const tmp = new Float32Array(n); // soften: 3-tap blur both ways (kills stretch-mark-like streaks)
      for (let y = 0; y < S; y++) for (let x = 1; x < S - 1; x++) { const i = y * S + x; tmp[i] = (hgt[i - 1] + hgt[i] * 2 + hgt[i + 1]) / 4; }
      for (let y = 1; y < S - 1; y++) for (let x = 0; x < S; x++) { const i = y * S + x; hgt[i] = (tmp[i - S] + tmp[i] * 2 + tmp[i + S]) / 4; } }
    const d = new Uint8Array(n * 4), NT = pm.NT, gk = 2.2 * S / 1024, e = Math.max(1, S >> 9);
    for (let y = 0; y < S; y++) {
      if (y % 128 === 0) yield;
      for (let x = 0; x < S; x++) {
        const i = y * S + x, pi = (y * k) * PS + x * k, mo = ((y * m) * 1024 + x * m) * 4, xl = x > 0 ? i - 1 : i, xr = x < S - 1 ? i + 1 : i, yu = y > 0 ? i - S : i, yd = y < S - 1 ? i + S : i;
        // fade relief within a couple of texels of a UV seam so the two sides meet flat
        const ef = inner[i] && inner[x >= e ? i - e : i] && inner[x < S - e ? i + e : i] && inner[y >= e ? i - S * e : i] && inner[y < S - e ? i + S * e : i] ? 1 : .25;
        const dx = (hgt[xr] - hgt[xl]) * gk * ef, dy = (hgt[yd] - hgt[yu]) * gk * ef, o = i * 4;
        let nx = -dx, ny = dy, nz = 1;
        if (HN) { const hw = HNW * ef; nx = nx * HNP + (HN[mo] / 127.5 - 1) * hw; ny = ny * HNP + (HN[mo + 1] / 127.5 - 1) * hw * HNY; } // whiteout blend with the hero sculpt bake
        const l = Math.hypot(nx, ny, nz);
        d[o] = (nx / l * .5 + .5) * 255; d[o + 1] = (ny / l * .5 + .5) * 255; d[o + 2] = (nz / l * .5 + .5) * 255;
        // roughness multiplier (x1.5 in shader): oily T-zone, glossy lips, matte elsewhere
        let rf = 1;
        if (pm.bone[pi] === HD) { const px = PP[pi * 3] * PQ, py = PP[pi * 3 + 1] * PQ, pz = PP[pi * 3 + 2] * PQ;
          if (Math.abs(px) < .03 && pz > NT.z - .06 && py > NT.y - .02) rf = .82; rf -= MA[mo] / 255 * .3; rf += MA[mo + 1] / 255 * .15; }
        d[o + 3] = Math.max(0, Math.min(255, rf / 1.5 * 255));
      }
    }
    return mkTex(d, S, false);
  }
  const HNW = 2, HNP = .5, HNY = 1; // hero sculpt weight, procedural relief weight, green sign
  let flatN = null; // placeholder until the first normal map is baked: flat, neutral roughness
  function nrmTex(vv) {
    vv = vv ? 1 : 0;
    if (nrmHi[vv]) return [nrmHi[vv], 2];
    if (nrmLo[vv]) return [nrmLo[vv], 1];
    if (!flatN) { const d = new Uint8Array(16 * 4); for (let i = 0; i < 16; i++) d.set([128, 128, 255, 170], i * 4); flatN = mkTex(d, 4, false); }
    return [flatN, 0];
  }
  const nrmTexLo = (vv, cb) => { vv = vv ? 1 : 0; if (nrmLo[vv]) return cb(nrmLo[vv]); bake(null, 0, 'N' + vv, () => nrmGen(vv, 512), t => { nrmLo[vv] = t; cb(t); }); };
  function nrmTexHi(vv, cb) {
    vv = vv ? 1 : 0; if (nrmHi[vv]) return cb(nrmHi[vv]);
    bake(null, 0, 'M' + vv, () => nrmGen(vv, 1024), t => { nrmHi[vv] = t; if (nrmLo[vv]) { nrmLo[vv].dispose(); nrmLo[vv] = null; } cb(t); });
  }
  // ---- hair / beard shells: offset copies of the scalp / jaw triangles ----
  let strand = null;
  let braidT = null;
  function braidTex() { // interlocking plaits: offset chevrons
    if (braidT) return braidT;
    const cv = document.createElement('canvas'); cv.width = 32; cv.height = 64; const x = cv.getContext('2d'); x.fillStyle = '#9a9a9a'; x.fillRect(0, 0, 32, 64);
    for (let k = 0; k < 4; k++) { const y = k * 16; for (const sd of [0, 1]) { const g = x.createLinearGradient(0, y, 0, y + 14); g.addColorStop(0, '#5a5a5a'); g.addColorStop(.5, '#d0d0d0'); g.addColorStop(1, '#4a4a4a'); x.fillStyle = g;
      x.beginPath(); x.ellipse(sd ? 24 : 8, y + (sd ? 15 : 7), 9, 7, sd ? -.6 : .6, 0, 7); x.fill(); } }
    braidT = new T.CanvasTexture(cv); braidT._shared = true; braidT.wrapS = braidT.wrapT = T.RepeatWrapping; braidT.repeat.set(2, 5); braidT.encoding = T.sRGBEncoding; return braidT;
  }
  function strandTex() {
    if (strand) return strand;
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
    x.fillStyle = '#bbb'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { const l = 140 + Math.random() * 115 | 0; x.strokeStyle = `rgba(${l},${l},${l},.55)`; x.lineWidth = .6 + Math.random(); const px = Math.random() * 256, py = Math.random() * 256; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.random() * 4 - 2, py + 8 + Math.random() * 14); x.stroke(); }
    strand = new T.CanvasTexture(cv); strand._shared = true; strand.wrapS = strand.wrapT = T.RepeatWrapping; strand.repeat.set(14, 14); strand.encoding = T.sRGBEncoding;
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
    { const mk = [], ma = []; src.morphAttributes.position.forEach((m, k) => { let nz = false; for (const v of keep) { if (m.array[v * 3] || m.array[v * 3 + 1] || m.array[v * 3 + 2]) { nz = true; break; } } if (nz) { mk.push(H.morphs[k]); ma.push(cp(m, 3)); } });
      if (ma.length) { g.morphAttributes.position = ma; g.morphTargetsRelative = true; } g.userData.mk = mk; } // only the morphs that move these vertices
    g.computeBoundingSphere(); g.boundingSphere.radius *= 1.6; g._shared = true;
    return (G[key] = g);
  }
  // ---- fur shells: L stacked copies of the scalp / beard / brow triangles, alpha-tested against a strand noise ----
  let furNoise = null;
  function furTex() { // every mip level is fresh noise (not an average) so strand coverage holds at any distance
    if (furNoise) return furNoise;
    const r = rng(4242), lv = [];
    for (let N = 256; N >= 1; N >>= 1) { const d = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const v = r() * 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; } lv.push({ data: d, width: N, height: N }); }
    furNoise = new T.DataTexture(lv[0].data, 256, 256, T.RGBAFormat); furNoise.mipmaps = lv; furNoise.generateMipmaps = false;
    furNoise.wrapS = furNoise.wrapT = T.RepeatWrapping; furNoise.magFilter = T.NearestFilter; furNoise.minFilter = T.NearestMipmapLinearFilter; furNoise.needsUpdate = true;
    return furNoise;
  }
  function furGeo(key, wfn, L) { // wfn(i, x, y, z) -> [thickness, density] or null
    if (G[key] !== undefined) return G[key];
    const src = G.body, P = src.attributes.position.array, N = src.attributes.normal.array, nv = P.length / 3;
    const ez = (H.eyes[0][2] + H.eyes[1][2]) / 2, ey = (H.eyes[0][1] + H.eyes[1][1]) / 2;
    const tk = new Float32Array(nv), dn = new Float32Array(nv);
    for (let i = 0; i < nv; i++) { const r = wfn(i, P[i * 3], P[i * 3 + 1] - ey, P[i * 3 + 2] - ez); if (r) { tk[i] = r[0]; dn[i] = r[1]; } else tk[i] = -1; }
    const idx = src.index.array, map = new Int32Array(nv).fill(-1), keep = [], tri = [];
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i], b = idx[i + 1], c = idx[i + 2];
      if (tk[a] <= 0 && tk[b] <= 0 && tk[c] <= 0) continue;
      for (const v of [a, b, c]) { if (map[v] < 0) { map[v] = keep.length; keep.push(v); } tri.push(map[v]); }
    }
    if (!tri.length) return (G[key] = null);
    const n = keep.length, g = new T.BufferGeometry(), all = [];
    for (let l = 0; l < L; l++) for (const t of tri) all.push(t + l * n);
    const cp = (attr, sz, off) => { const A = new attr.array.constructor(n * sz * L); for (let l = 0; l < L; l++) keep.forEach((v, j) => { for (let c = 0; c < sz; c++) A[(l * n + j) * sz + c] = attr.array[v * sz + c] + (off ? off(v, c, l) : 0); }); return new T.BufferAttribute(A, sz); };
    g.setAttribute('position', cp(src.attributes.position, 3, (v, c, l) => N[v * 3 + c] * Math.max(0, tk[v]) * (l + 1) / L));
    g.setAttribute('normal', cp(src.attributes.normal, 3)); g.setAttribute('uv', cp(src.attributes.uv, 2));
    g.setAttribute('skinIndex', cp(src.attributes.skinIndex, 4)); g.setAttribute('skinWeight', cp(src.attributes.skinWeight, 4));
    const fa = new Float32Array(n * L * 2); for (let l = 0; l < L; l++) keep.forEach((v, j) => { fa[(l * n + j) * 2] = (l + 1) / L; fa[(l * n + j) * 2 + 1] = tk[v] > 0 ? dn[v] : 0; });
    g.setAttribute('aFur', new T.BufferAttribute(fa, 2));
    g.setIndex(all);
    { const mk = [], ma = []; src.morphAttributes.position.forEach((m, k) => { let nz = false; for (const v of keep) { if (m.array[v * 3] || m.array[v * 3 + 1] || m.array[v * 3 + 2]) { nz = true; break; } } if (nz) { mk.push(H.morphs[k]); ma.push(cp(m, 3)); } });
      if (ma.length) { g.morphAttributes.position = ma; g.morphTargetsRelative = true; } g.userData.mk = mk; } // only the morphs that move these vertices
    g.computeBoundingSphere(); g.boundingSphere.radius *= 1.6; g._shared = true;
    return (G[key] = g);
  }
  function furMat(col, rep, base, tip, kind, grey, recede) { // base/tip: fraction of strands missing at the innermost / outermost layer (uniforms: one shared program)
    const m = new T.MeshLambertMaterial({ color: col }); // fur: diffuse only (cheap, avoids grey plastic sheen on dark hair)
    const u = { uFur: { value: furTex() }, uFurP: { value: new T.Vector3(rep, base, tip) }, uFurG: { value: new T.Vector2(grey || 0, recede || 0) }, uEye: { value: new T.Vector2(H.eyes[0][1], H.eyes[0][2]) }, uFurK: { value: kind || 0 } };
    m.userData.fu = u;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'attribute vec2 aFur; uniform vec3 uFurP; varying vec2 vFur; varying vec2 vFuv; varying vec3 vRp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFur = aFur; vFuv = uv * uFurP.x; vRp = position;');
      sh.fragmentShader = 'uniform sampler2D uFur; uniform vec3 uFurP; uniform vec2 uFurG, uEye; uniform float uFurK; varying vec2 vFur; varying vec2 vFuv; varying vec3 vRp;\n' + NOISE_GLSL + sh.fragmentShader
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          float fn = texture2D( uFur, vFuv ).r, fl = vFur.x;
          float rc = 0.; if ( uFurG.y > 0. ) { float Y = vRp.y - uEye.x, Z = vRp.z - uEye.y; float rec = .074 + uFurG.y * ( .6 + 400. * vRp.x * vRp.x ); rc = smoothstep( -.075, -.03, Z ) * ( 1. - smoothstep( rec, rec + .012, Y - 3. * vRp.x * vRp.x ) ); }
          float rg = ( hkn3( vRp * 260. ) * .55 + hkn3( vRp * 85. ) * .45 - .5 ) * 1.5 * smoothstep( .02, .45, 1. - vFur.y ); // ragged, tufted edges
          float cut = 0.; { float X = vRp.x, Y = vRp.y - uEye.x, Z = vRp.z - uEye.y, ax = abs( X );
            if ( uFurK == 1. && Z < -.06 && Y < -.015 ) { // irregular nape: slightly lower centre, wispy strand ends
              float yl = -.067 - .006 * exp( -X * X / .0004 ) + .006 * smoothstep( .035, .07, ax ) + ( hkn3( vec3( X * 55., Z * 30., 1.3 ) ) - .5 ) * .014 + ( hkn3( vec3( X * 430., Z * 60., 2. ) ) - .5 ) * .009;
              cut = 1. - smoothstep( yl - .003, yl + .005 + fl * .004, Y + ( fn - .5 ) * .005 ); }
            if ( uFurK == 2. && Z > -.075 && ax > .031 && Y > -.06 ) { // natural cheek line on full beards (mustache corners untouched)
              float t = clamp( ( ax - .028 ) / .042, 0., 1. ), yt = -.04 + .032 * t * t * ( 3. - 2. * t ) - .005 * sin( 3.1416 * t ) + .02 * smoothstep( .066, .072, ax )
                + ( hkn3( vec3( X * 50., Z * 40., 5. ) ) - .5 ) * .012 + ( hkn3( vec3( X * 380., Z * 120., 7. ) ) - .5 ) * .009 + ( fn - .5 ) * .006;
              cut = smoothstep( yt - .004 - fl * .003, yt + .003, Y ) * smoothstep( .031, .036, ax ); } }
          float fth = mix( uFurP.y, uFurP.z, fl ) + ( 1. - vFur.y ) * .95 + rc + rg + cut * 1.5, faw = fwidth( fn ) * 1.2 + .015, fa = smoothstep( fth - faw, fth + faw, fn ); if ( fa < .03 ) discard;`)
        .replace('#include <output_fragment>', 'diffuseColor.a *= fa;\n#include <output_fragment>')
        .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'float gl = uFurG.x * ( .6 + .8 * hkn3( vRp * 40. ) ); vec3 gcol = mix( diffuse, vec3( .27, .26, .25 ), clamp( gl * .6, 0., .6 ) ); gcol = mix( gcol, vec3( .3, .29, .28 ), step( 1. - gl, fract( fn * 7.31 ) ) * .22 );\n float lv = smoothstep( .05, .25, dot( gcol, vec3( .3, .59, .11 ) ) ); // light / grey hair: less layer darkening (read as salt-and-pepper speckle)\n vec4 diffuseColor = vec4( gcol * mix( .55 + .45 * fl, .78 + .22 * fl, lv ) * mix( .8 + .4 * fn, .92 + .16 * fn, lv ), opacity );');
    };
    m.alphaToCoverage = true; m.customProgramCacheKey = () => 'hkfur6';
    return m;
  }
  const HAIRW = {
    2: (s, x, y, z) => .006 + .006 * sst(.03, .1, y),
    3: (s, x, y, z) => .004 + .03 * sst(.04, .11, y) * sst(-.09, .0, z),
    4: (s, x, y, z) => .02 + .012 * sst(.03, .12, y),
    5: (s, x, y, z) => Math.abs(x) < .028 ? .045 * (1 - sst(.012, .028, Math.abs(x))) * sst(.0, .06, y) + .002 : -1,
    6: (s, x, y, z) => .008, 7: (s, x, y, z) => .003, 8: (s, x, y, z) => .01 + .004 * sst(.04, .1, y),
  };
  const FURH = { 1: { L: 2, base: .1, tip: .5 }, 2: { L: 5, base: .05, tip: .7 }, 3: { L: 6, base: .05, tip: .7 }, 4: { L: 8, base: 0, tip: .45 }, 5: { L: 6, base: .05, tip: .7 }, 6: { L: 4, base: .05, tip: .65 }, 7: { L: 2, base: .2, tip: .6 }, 8: { L: 5, base: .05, tip: .65 }, 9: { L: 3, base: .08, tip: .55 }, 10: { L: 2, base: .15, tip: .55 }, 11: { L: 5, base: .05, tip: .65 } };
  HAIRW[9] = (s, x, y, z) => [.0025 + .0075 * sst(.04, .1, y), sst(.01, .065, y + (z < -.07 ? .015 : 0))]; // skin fade: buzzed sides blending into a short top
  HAIRW[10] = () => .0022; // cornrows (+ hanging braids)
  HAIRW[11] = (s, x, y, z) => [.008 + .007 * sst(.05, .1, y), sst(.042, .056, y)]; // undercut: top only, bun added below
  HAIRW[1] = () => .0028;
  function hairFur(hs) { const f = HAIRW[hs], F = FURH[hs]; if (!f || !F) return null;
    return furGeo('fh' + hs, (i, x, y, z) => { const s = G.scf[i]; if (s < .1) return null; let t = f(s, x, y, z), dm = 1; if (Array.isArray(t)) { dm = t[1]; t = t[0]; } return t > 0 && dm > .02 ? [t * sst(.1, .5, s), sst(.1, .55, s) * dm] : null; }, F.L); }
  const FURB = { 2: [4, .0045, 1, .1, .72], 3: [6, .01, 1, .05, .7], 4: [3, .0035, .9, .15, .72], 5: [3, .0035, .9, .15, .72] }; // L, thickness, density, base, tip
  function beardFur(bs) { const F = FURB[bs]; if (!F) return null;
    return furGeo('fb' + bs, (i, x, y, z) => { let s = bs === 2 || bs === 3 ? G.bdx[i] : G.bdf[i]; if (bs === 4 || bs === 5) s = G.gtf[i] * .85; if (s < .15) return null;
      return [F[1] * sst(.15, .6, s) * (bs === 3 ? .5 + .5 * sst(-.07, -.1, y) : 1), sst(.15, .6, s) * F[2]]; }, F[0]); }
  function browFur() { return furGeo('fbrow', i => { const s = G.brw[i]; return s > .25 ? [.0014 * sst(.25, .7, s), sst(.25, .8, s) * .8] : null; }, 2); }
  const TOP = new Set(['spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r', 'upperarm_l', 'upperarm_r', 'neck_01']), BOT = new Set(['pelvis', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r']), FEET = new Set(['foot_l', 'foot_r', 'ball_l', 'ball_r']);
  const clothGeo = k => k === 'shirt' ? shell('shirt', (i, x, y) => TOP.has(G.dom[i]) && (G.dom[i] !== 'neck_01' || y < -.17) ? .011 : -1)
    : k === 'pants' ? shell('pants', i => BOT.has(G.dom[i]) ? .013 : -1) : shell('shoes', i => FEET.has(G.dom[i]) ? .01 : -1);
  const WAIST = new Set(['pelvis', 'spine_01', 'spine_02', 'thigh_l', 'thigh_r']);
  function waistGeo() { return shell('waist', (i, x, y) => WAIST.has(G.dom[i]) && Math.abs(x) < .22 && y + H.eyes[0][1] > .97 && y + H.eyes[0][1] < 1.055 ? .019 : -1); }
  const ANK = new Set(['calf_l', 'calf_r', 'foot_l', 'foot_r']);
  function ankleGeo() { return shell('ankle', (i, x, y) => ANK.has(G.dom[i]) && y + H.eyes[0][1] > .035 && y + H.eyes[0][1] < .19 ? .0035 : -1); }
  const ANKLE_FRAG = `{ float y = vRp.y; if ( y < .045 || y > .175 ) discard; diffuseColor.rgb *= .9 + .1 * step( .5, fract( y * 260. ) ); diffuseColor.rgb = mix( diffuseColor.rgb, uTrim, step( .162, y ) ); }`;
  let HF = null;
  function handFrame() { // left-hand frame in the bind pose (gloves are mirrored with abs(x))
    if (HF) return HF; const c = JP('hand_l').clone().add(JP('middle_01_l')).multiplyScalar(.5), d = JP('middle_01_l').clone().sub(JP('hand_l')).normalize(), n = G.palm.l.clone().negate();
    n.addScaledVector(d, -n.dot(d)).normalize(); return (HF = { c, d, n });
  }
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
    cx.putImageData(im, 0, 0); poreTex = new T.CanvasTexture(cv); poreTex.wrapS = poreTex.wrapT = T.RepeatWrapping; return poreTex;
  }
  // ---- sweat beads: tiling normal map (xy) + bead mask (alpha) ----
  let dropTex = null;
  function drops() {
    if (dropTex) return dropTex;
    const N = 256, d = new Uint8Array(N * N * 4), r = rng(99), hx = new Float32Array(N * N);
    for (let k = 0; k < 140; k++) { const cx = r() * N, cy = r() * N, rr = 1.2 + r() * r() * 4.5, el = 1 + r() * .8;
      for (let y = -12; y <= 12; y++) for (let x = -8; x <= 8; x++) { const dd = Math.hypot(x / rr, y / (rr * el)); if (dd >= 1) continue; const i = ((Math.floor(cy) + y + N) % N) * N + (Math.floor(cx) + x + N) % N; hx[i] = Math.max(hx[i], Math.sqrt(1 - dd * dd) * rr); } }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = (hx[y * N + (x + 1) % N] - hx[y * N + (x + N - 1) % N]) * .5, dy = (hx[((y + 1) % N) * N + x] - hx[((y + N - 1) % N) * N + x]) * .5, l = Math.hypot(dx, dy, 1);
      d[i * 4] = (-dx / l * .5 + .5) * 255; d[i * 4 + 1] = (dy / l * .5 + .5) * 255; d[i * 4 + 2] = 255; d[i * 4 + 3] = hx[i] > 0 ? 255 : 0; }
    dropTex = new T.DataTexture(d, N, N, T.RGBAFormat); dropTex.wrapS = dropTex.wrapT = T.RepeatWrapping; dropTex.magFilter = T.LinearFilter; dropTex.minFilter = T.LinearMipmapLinearFilter; dropTex.generateMipmaps = true; dropTex.needsUpdate = true;
    return dropTex;
  }
  // ---- skin: soft light bleed through the skin (subsurface look), backlit ears, sweat and facial / body damage ----
  const SSS = T.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
    `{ float nl = dot( geometry.normal, directLight.direction ); vec3 w = vec3( .42, .2, .14 ); vec3 wr = clamp( ( vec3( nl ) + w ) / ( 1. + w ), 0., 1. ); wr *= mix( vec3( 1. ), vec3( 1., .78, .7 ), smoothstep( .5, -.1, nl ) ); reflectedLight.directDiffuse += wr * directLight.color * BRDF_Lambert( material.diffuseColor );
      float bk = pow( clamp( dot( geometry.viewDir, -directLight.direction ), 0., 1. ), 3. ) * ( vDm.w * .85 + vThin * .35 ); // light through ears / nose / fingers
      reflectedLight.directDiffuse += bk * directLight.color * material.diffuseColor * vec3( 1., .32, .2 ) * .8; }`);
  const NOISE_GLSL = `float hkh3( vec3 p ) { p = fract( p * .1031 ); p += dot( p, p.yzx + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
    float hkn3( vec3 x ) { vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3. - 2. * f );
      return mix( mix( mix( hkh3( i ), hkh3( i + vec3( 1., 0., 0. ) ), f.x ), mix( hkh3( i + vec3( 0., 1., 0. ) ), hkh3( i + vec3( 1., 1., 0. ) ), f.x ), f.y ),
        mix( mix( hkh3( i + vec3( 0., 0., 1. ) ), hkh3( i + vec3( 1., 0., 1. ) ), f.x ), mix( hkh3( i + vec3( 0., 1., 1. ) ), hkh3( i + 1. ), f.x ), f.y ), f.z ); }\n`;
  const _v2 = new T.Vector2(), _wp = new T.Vector3(), _cp = new T.Vector3();
  function skinMat(look, cav, ageB) {
    const vv = cav >= .75 ? 1 : 0, key = skinKey(look, cav, ageB || 0);
    const [st, sl] = skinTex(look, cav, ageB), [nt, nl] = nrmTex(vv);
    const m = new T.MeshPhysicalMaterial({ map: st, normalMap: nt, normalScale: new T.Vector2(1, 1), roughness: .55, ior: 1.4, clearcoat: .07, clearcoatRoughness: .45, sheen: .3, sheenRoughness: .6, sheenColor: new T.Color(look.skin).lerp(new T.Color('#ff9a80'), .35).multiplyScalar(.45), envMapIntensity: .6 });
    const u = { uSweat: { value: 0 }, uDmg: { value: 0 }, uPore: { value: pores() }, uDrop: { value: drops() }, uCaul: { value: 0 }, uCut: { value: new T.Vector3() }, uNose: { value: new T.Vector3(...G.NT) },
      uCavS: { value: (.6 + 1.6 * cav) / 1.6 }, uBody: { value: new T.Vector4(0, 0, 1, 1) }, uEyeY: { value: H.eyes[0][1] } };
    m.userData.u = u; m.userData.hk = { look: { ...look }, cav, ageB: ageB || 0, vv, sl, nl, hi: sl === 2 && nl === 2, req: false, fr: 0 };
    { const s = m.userData.hk; if (sl < 1) skinTexLo(look, cav, ageB || 0, t => { if (s.sl < 1) { m.map = t; s.sl = 1; } }); if (nl < 1) nrmTexLo(vv, t => { if (s.nl < 1) { m.normalMap = t; s.nl = 1; } }); }
    if (kit.dbg.nm != null) m.normalScale.setScalar(kit.dbg.nm); if (kit.dbg.sheen != null) m.sheen = kit.dbg.sheen; if (kit.dbg.env != null) m.envMapIntensity = kit.dbg.env;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'attribute float aFace, aThin; attribute vec4 aDm; uniform float uDmg, uCaul; uniform vec4 uBody; varying float vFace, vThin; varying vec4 vDm; varying vec3 vRp;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vFace = aFace; vDm = aDm; vRp = position; vThin = aThin;
        float sw = 1. + uBody.w * sign( position.x ) * .55; // swelling favours the side that ate more shots
        transformed += normal * ( aDm.x * smoothstep( .3, 1., uDmg ) * .0026 * sw + aDm.y * smoothstep( .6, 1., uDmg ) * .002
          + aDm.w * uCaul * ( .0028 + .0016 * sin( position.y * 900. ) * sin( position.z * 700. + position.x * 300. ) ) );`);
      sh.fragmentShader = 'uniform float uSweat, uDmg, uCavS, uEyeY; uniform vec4 uBody; uniform vec3 uCut, uNose; uniform sampler2D uPore, uDrop; varying float vFace, vThin; varying vec4 vDm; varying vec3 vRp;\n' + NOISE_GLSL + sh.fragmentShader
        .replace('vec3 mapN = texture2D( normalMap, vUv ).xyz * 2.0 - 1.0;', 'vec3 mapN = nrmS.xyz * 2.0 - 1.0;')
        .replace('mapN.xy *= normalScale;', `mapN.xy *= normalScale * mix( uCavS, .22, smoothstep( 1.5, 1.58, vRp.y ) ); mapN.xy += ( texture2D( uPore, vUv * 18. ).xy * 2. - 1. ) * ${(kit.dbg.np ?? .22).toFixed(3)};
          mapN.xy += ( drp.xy * 2. - 1. ) * drp.a * swt * 1.6;`)
        .replace('#include <lights_physical_pars_fragment>', SSS)
        .replace('material.clearcoat = clearcoat;', 'material.clearcoat = clearcoat * ( 1. - scalp * .85 );')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float blood = 0.;
          { float k = vFace * uDmg; diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 1.02, .55, .52 ) + vec3( .04, 0., .01 ), clamp( k * .6, 0., .6 ) );
            float sd = 1. + uBody.w * sign( vRp.x ) * .45, bz = clamp( vDm.x * smoothstep( .2, .85, uDmg ) * sd, 0., 1. );
            vec3 fresh = vec3( 1.05, .62, .6 ), old = vec3( .62, .36, .48 ); // red & puffy first, purple as it builds
            diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * mix( fresh, old, smoothstep( .45, .9, uDmg ) ), bz * ( .55 + .2 * smoothstep( .45, .9, uDmg ) ) );
            diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( .9, .5, .5 ), vDm.y * smoothstep( .4, .9, uDmg ) * .6 );
            if ( uDmg > .45 && vFace > .01 ) { // cut over the brow + a trickle of blood running down
              vec3 q = vRp - uCut; float on = smoothstep( .45, .6, uDmg ), len = .012 + smoothstep( .5, 1., uDmg ) * .07;
              float gash = smoothstep( .0016, .0006, abs( q.y + q.x * .25 ) ) * step( abs( q.x ), .007 );
              float wx = q.x - sin( q.y * 140. ) * .0018 + q.y * .06, wd = .0016 * ( 1. + q.y / len );
              float tr = smoothstep( wd, wd * .4, abs( wx ) ) * step( q.y, 0. ) * smoothstep( -len, -len * .8, q.y );
              blood = max( gash, tr * .9 ) * on; }
            if ( uDmg > .7 ) { vec3 q = vRp - uNose; float ln = smoothstep( .7, 1., uDmg ) * .03; float wx = abs( abs( q.x ) - .0065 - q.y * .05 );
              blood = max( blood, smoothstep( .0022, .0008, wx ) * step( q.y, -.012 ) * smoothstep( -.012 - ln, -.01 - ln * .8, q.y ) * step( 0., q.z + .03 ) ); }
            diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .28, .015, .02 ), blood ); }
          { // red welts from body kicks (ribs / liver) and leg kicks (outer thigh, calf) on the side facing the kicker
            vec3 p = vRp; float sx = p.x * uBody.z, n = hkn3( p * 38. ) * .6 + hkn3( p * 95. ) * .4;
            float rib = smoothstep( .07, .0, length( vec2( ( sx - .12 ) * .9, ( p.y - 1.16 ) * .55 ) ) ) * smoothstep( -.05, .05, p.z + .02 );
            float thg = smoothstep( .085, .0, length( vec2( ( p.x * uBody.z * -1. - .17 ) * 1.6, ( p.y - .7 ) * .35 ) ) ) + smoothstep( .05, .0, length( vec2( ( abs( p.x ) - .13 ) * 2., ( p.y - .38 ) * .5 ) ) ) * .6 * step( 0., -p.x * uBody.z );
            float wm = clamp( rib * uBody.x + thg * uBody.y, 0., 1. ) * smoothstep( .25, .65, n );
            diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 1.06, .66, .64 ), wm * .7 ); }`)
        .replace('float roughnessFactor = roughness;', `float scalp = smoothstep( uEyeY + .045, uEyeY + .085, vRp.y ), swt = uSweat * ( 1. - scalp * .55 );
          vec4 nrmS = texture2D( normalMap, vUv ), drp = texture2D( uDrop, vUv * 9. ); // sweat: a sheen, not a varnish (the bare scalp catches the key light most, so it stays satin)
          float roughnessFactor = mix( mix( roughness * nrmS.a * 1.5, .44 + scalp * .2, swt * .75 ), .2 + scalp * .22, max( blood, drp.a * swt * ( 1. - scalp * .5 ) ) );`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          { float fr = pow( 1. - clamp( dot( normal, normalize( vViewPosition ) ), 0., 1. ), 3. ); // soft scattering rim
            reflectedLight.indirectDiffuse += fr * diffuseColor.rgb * vec3( 1., .5, .38 ) * .22 * ( .4 + .6 * length( reflectedLight.directDiffuse ) ); }`);
    };
    m.customProgramCacheKey = () => 'hkskin7';
    return m;
  }
  // upgrade to the full-resolution textures (background bake) once this fighter has been on screen at a size that needs them
  function wantHi(mesh, r, cam, m) {
    const s = m.userData.hk; if (!s || s.hi || !cam.isPerspectiveCamera) return;
    mesh.getWorldPosition(_wp); _cp.setFromMatrixPosition(cam.matrixWorld);
    const sz = mesh.matrixWorld.getMaxScaleOnAxis() * H.height; _wp.y += sz * .5;
    const px = sz * cam.projectionMatrix.elements[5] / Math.max(.05, _wp.distanceTo(_cp)) * r.getDrawingBufferSize(_v2).y / 2;
    if ((s.sl < 1 || s.nl < 1) && (px > 300 || kit.dbg.hi)) { // seen large on a draft: finish the quick bake right now
      finishNow('L|' + skinKey(s.look, s.cav, s.ageB)); finishNow('N' + s.vv); }
    if (LOW || s.req || (++s.fr < 3 && !kit.dbg.hi)) return;
    if (px < 420 && !kit.dbg.hi) return;
    s.req = true; skinTexHi(s.look, s.cav, s.ageB, t => { m.map = t; s.sl = 2; }); nrmTexHi(s.vv, t => { m.normalMap = t; s.nl = 2; });
    if (kit.dbg.hi === 2) { finishNow('H|' + skinKey(s.look, s.cav, s.ageB)); finishNow('M' + s.vv); } // test rigs: full res on the first frame
  }
  function wear(c, sweat, dmg) {
    const m = c.hm && c.hm.skinM; if (!m) return; const u = m.userData.u, h = c.hm;
    u.uSweat.value = sweat; u.uDmg.value = dmg; m.clearcoat = .07 + sweat * .17; m.clearcoatRoughness = .45 - sweat * .12;
    // body / leg welts: from explicit hits if wired (kit.hit), else a little from the fight's length (sweat) and damage taken
    const tb = sst(.35, 1, sweat) * h.wq * .45 + dmg * .15;
    u.uBody.value.x = Math.min(1, Math.max(h.hb[0], tb)); u.uBody.value.y = Math.min(1, Math.max(h.hb[1], tb * .9));
  }
  kit.hit = (c, zone, pw) => { const h = c && c.hm; if (!h) return; const k = zone === 'body' ? 0 : zone === 'leg' ? 1 : -1; if (k >= 0) h.hb[k] = Math.min(1, h.hb[k] + (pw || .5) * .12); };
  // ---- clothing / gloves detail: patterns computed in the bind pose (rest position varying), no textures ----
  function restPatch(m, key, uni, frag, vtx) {
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, uni);
      sh.vertexShader = 'varying vec3 vRp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRp = position;' + (vtx || ''));
      sh.fragmentShader = 'varying vec3 vRp;\n' + Object.keys(uni).map(k => `uniform ${uni[k].t || 'float'} ${k};`).join('\n') + '\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + frag);
    };
    m.customProgramCacheKey = () => key;
    return m;
  }
  const ACC = ['#f2f2f2', '#111111', '#d8b33a', '#b3261e', '#1d3f9a', '#2f6b4f', '#6b3fa0', '#e86a1a', '#9aa3ad'];
  function shortsStyle(look, fid) {
    const q = rng(hash('sh' + (fid || look.skin + look.hair) + look.shorts)), base = new T.Color(look.shorts || '#333'), lb = lightOf(look.shorts);
    let acc = new T.Color(ACC[Math.floor(q() * ACC.length)]); if (Math.abs(lightOf('#' + acc.getHexString()) - lb) < .18) acc = new T.Color(lb > .45 ? '#111' : '#f2f2f2');
    const trim = q() < .5 ? new T.Color(lb > .45 ? '#151515' : '#efefef') : acc.clone().lerp(new T.Color('#fff'), .3);
    return { pat: Math.floor(q() * 7), acc, trim, sd: q() * 6.28, band: q() < .5 ? base.clone().multiplyScalar(.55) : acc.clone() };
  }
  const SHORTS_FRAG = `{
    vec3 p = vRp; if ( p.y > .99 ) discard; float lx = abs( p.x ) - .105, a = atan( lx, p.z - .01 ), ou = abs( a - 1.62 ), y = p.y;
    float m = 0., t = 0.;
    if ( uPat < .5 ) { m = step( ou, .42 ); t = step( abs( ou - .42 ), .035 ); }
    else if ( uPat < 1.5 ) { t = step( abs( ou - .14 ), .035 ) + step( abs( ou - .3 ), .035 ); }
    else if ( uPat < 2.5 ) { m = step( y, .745 ); t = step( abs( y - .752 ), .005 ); }
    else if ( uPat < 3.5 ) { float d = y - ( .69 + max( 0., abs( p.x ) - .08 ) * 1.93 ); m = step( d, 0. ); t = step( abs( d ), .006 ); }
    else if ( uPat < 4.5 ) { float d = y - ( .765 + .035 * sin( a * 4. + uSd ) + .015 * sin( a * 11. + uSd * 2. ) ) - step( ou, .5 ) * ( .07 + .04 * sin( y * 30. + uSd ) ); m = step( d, 0. ); t = step( abs( d ), .005 ); }
    else if ( uPat < 5.5 ) { m = step( ou, .3 ) * step( .5, fract( ( y + ou * .12 ) * 13. ) ); t = step( abs( ou - .3 ), .03 ); }
    else { m = step( ou, .55 ) * step( .5, fract( y * 22. ) ) * step( .8, y ); t = step( abs( y - .695 ), .006 ); }
    diffuseColor.rgb = mix( diffuseColor.rgb, uAcc, clamp( m, 0., 1. ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, uTrim, clamp( t, 0., 1. ) );
    diffuseColor.rgb *= 1. - .45 * step( ou, .02 ) * step( y, .73 ); // side slit
    diffuseColor.rgb *= 1. - .25 * step( abs( y - .69 ), .0016 ); // hem stitch
  }`;
  const BAND_FRAG = `{ float y = vRp.y; if ( y < .982 || y > 1.036 ) discard;
    diffuseColor.rgb = mix( diffuseColor.rgb, uTrim, step( abs( y - .99 ), .0022 ) + step( abs( y - 1.029 ), .0022 ) );
    diffuseColor.rgb *= .9 + .1 * step( .5, fract( atan( vRp.x, vRp.z ) * 60. ) ); // elastic ribs
    if ( abs( vRp.x ) < .045 && vRp.z > 0. ) diffuseColor.rgb *= .78; }`; // velcro flap
  const GLOVE_FRAG = `{ vec3 p = vRp; p.x = abs( p.x ); vec3 r = p - uHc;
    float al = dot( r, uHd ), nn = dot( r, uHn ), sd = dot( r, cross( uHd, uHn ) );
    float seam = smoothstep( .0026, .0008, abs( nn + .004 ) );
    float stitch = step( .45, fract( al * 260. + sd * 260. ) ) * smoothstep( .0042, .0028, abs( nn + .0005 ) ) * step( nn, .005 );
    diffuseColor.rgb *= 1. - .45 * seam - .25 * stitch;
    diffuseColor.rgb = mix( diffuseColor.rgb, uAcc, uPanel * smoothstep( .004, .002, abs( sd ) - .012 ) * step( .03, al ) * step( .0, nn ) );
  }`;
  const WRAP_FRAG = `{ vec3 p = vRp; float w = sin( dot( p, vec3( 1.7, 2.3, .9 ) ) * 260. ) * .5 + .5, w2 = sin( dot( p, vec3( -1.2, 2.6, 1.4 ) ) * 190. ) * .5 + .5;
    diffuseColor.rgb *= .86 + .1 * w + .06 * w2; }`;
  // ---- eyes: iris + pupil painted on a spherical cap that hugs the eyeball (polar texture: x = angle, y = radius) ----
  let irisG = null; const irisC = new Map();
  function irisGeo() { if (!irisG) { irisG = new T.SphereGeometry(H.eyeR * 1.012, 28, 8, 0, Math.PI * 2, 0, .43); irisG.rotateX(Math.PI / 2); irisG._shared = true; } return irisG; }
  function irisTex(col) {
    if (irisC.has(col)) return irisC.get(col);
    const W = 128, Hh = 64, q = rng(hash(col)), c = new T.Color(col), cv = document.createElement('canvas'); cv.width = W; cv.height = Hh;
    const x = cv.getContext('2d'), im = x.createImageData(W, Hh), d = im.data, base = [c.r * 255, c.g * 255, c.b * 255], fib = [...Array(W)].map(() => q());
    for (let y = 0; y < Hh; y++) for (let i = 0; i < W; i++) {
      const r = y / (Hh - 1), o = (y * W + i) * 4, f = (fib[i] * .6 + fib[(i + 1) % W] * .4);
      let k = .75 + f * .5 - r * .15; if (r > .3 && r < .45) k *= 1.25; // lighter collarette around the pupil
      let R = base[0] * k, Gc = base[1] * k, B = base[2] * k;
      const lim = sst(.74, .9, r); R *= 1 - lim * .75; Gc *= 1 - lim * .75; B *= 1 - lim * .7; // dark limbal ring
      const pu = sst(.3, .26, r); R *= 1 - pu * .97; Gc *= 1 - pu * .97; B *= 1 - pu * .97; // pupil
      const sc = sst(.92, 1, r); R += (205 - R) * sc; Gc += (196 - Gc) * sc; B += (186 - B) * sc; // fade into the sclera
      d[o] = R; d[o + 1] = Gc; d[o + 2] = B; d[o + 3] = 255;
    }
    x.putImageData(im, 0, 0); const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; t._shared = true; irisC.set(col, t); return t;
  }
  // fitted fight gear (js/vendor/gear.js): rebuild each gear vertex on the in-game body triangle it was fitted to, so shape morphs carry over
  let gearTx = null;
  function gearTex() {
    if (gearTx) return gearTx; const HG = window.HERO_GEAR, L = new T.TextureLoader(); gearTx = {};
    for (const k in HG.tex) { const t = L.load(HG.tex[k]); t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; t._shared = true; gearTx[k] = t; }
    HG.tex = {}; return gearTx;
  }
  function gearGeo(k) {
    const HG = window.HERO_GEAR, L = HG.lay[k], bin = HG._b || (HG._b = Uint8Array.from(atob(HG.bin), c => c.charCodeAt(0)).buffer);
    const A = (f, C) => new C(bin, L[f][0], L[f][1]), n = L.n;
    const idx = A('idx', Uint16Array), uv = A('uv', Float32Array), nr = A('nrm', Int8Array), c3 = A('c3', Uint16Array), ba = A('ba', Int16Array), dd = A('d', Int16Array), j = A('j', Uint8Array), w = A('w', Uint8Array);
    const BP = G.body.attributes.position.array, BM = G.body.morphAttributes.position, nm = H.sub.length;
    const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uvs = new Float32Array(n * 2), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), mp = [...Array(nm)].map(() => new Float32Array(n * 3));
    for (let i = 0; i < n; i++) {
      const b0 = ba[i * 3] / 16383, b1 = ba[i * 3 + 1] / 16383, b2 = ba[i * 3 + 2] / 16383, v0 = c3[i * 3] * 3, v1 = c3[i * 3 + 1] * 3, v2 = c3[i * 3 + 2] * 3;
      for (let c = 0; c < 3; c++) { pos[i * 3 + c] = BP[v0 + c] * b0 + BP[v1 + c] * b1 + BP[v2 + c] * b2 + dd[i * 3 + c] / 32767 * .12; nrm[i * 3 + c] = nr[i * 3 + c] / 127;
        for (let m = 0; m < nm; m++) { const M = BM[m].array; mp[m][i * 3 + c] = M[v0 + c] * b0 + M[v1 + c] * b1 + M[v2 + c] * b2; } }
      uvs[i * 2] = uv[i * 2]; uvs[i * 2 + 1] = 1 - uv[i * 2 + 1];
      for (let c = 0; c < 4; c++) { si[i * 4 + c] = j[i * 4 + c]; sw[i * 4 + c] = w[i * 4 + c] / 255; }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nrm, 3));
    const ua = new T.BufferAttribute(uvs, 2); g.setAttribute('uv', ua); g.setAttribute('uv2', ua);
    g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4));
    g.setIndex(new T.BufferAttribute(idx.slice(), 1));
    const g1 = L.g1 || idx.length; g.addGroup(0, g1, 0); if (g1 < idx.length) g.addGroup(g1, idx.length - g1, 1);
    g.morphAttributes.position = mp.map(a => new T.BufferAttribute(a, 3)); g.morphTargetsRelative = true;
    g.computeBoundingSphere(); g.boundingSphere.radius *= 1.6; g.userData.gear = k; g._shared = true;
    return g;
  }
  function gearMat(m, k, rough) { // add the gear's normal + ORM detail to an existing material (colours stay per fighter)
    if (!G.gear || !m) return m; const t = gearTex();
    m.normalMap = t[k + '_n']; m.normalScale = new T.Vector2(1, -1); m.roughnessMap = t[k + '_orm']; m.roughness = rough; m.aoMap = t[k + '_orm']; m.aoMapIntensity = .8; return m;
  }
  // ---- build a human for a procedural rig ----
  function attach(c, look, o) {
    const hk = new T.Group(); hk.scale.setScalar(K); c.root.add(hk);
    const bones = H.bones.map(() => new T.Bone());
    H.bones.forEach((n, i) => { const p = H.parent[i]; const h = HP[i]; if (p >= 0) { bones[i].position.copy(h).sub(HP[p]); bones[p].add(bones[i]); } else bones[i].position.copy(h); });
    const rootB = bones.filter((b, i) => H.parent[i] < 0);
    fillLook(look, o.fid);
    const mus0 = o.mus ?? .45, fat0 = o.fat ?? .22, age0 = o.age || 25, oldK = sst(33, 44, age0); // veterans: a little softer definition
    const cav = Math.round(Math.max(.15, Math.min(1.1, .25 + mus0 * 1.3 - fat0 * 1.6 - oldK * .15)) * 4) / 4;
    const skinM = skinMat(look, cav, Math.max(0, Math.min(3, Math.floor(((o.age || 25) - 29) / 4))));
    { const q = rng(hash('dm' + (o.fid || look.skin))), sd = q() < .5 ? 1 : -1, ey = H.eyes[0][1], ez = H.eyes[0][2];
      skinM.userData.u.uCut.value.set(sd * (.022 + q() * .016), ey + .024 + q() * .008, ez + .006);
      skinM.userData.u.uCaul.value = o.caul != null ? o.caul : (o.age || 25) > 29 && q() < .45 ? .5 + q() * .5 : q() < .08 ? .6 : 0; }
    const body = new T.SkinnedMesh(G.body, skinM); body.onBeforeRender = (r, sc, cam) => wantHi(body, r, cam, skinM);
    { const q = rng(hash('bw' + (o.fid || look.skin))); skinM.userData.u.uBody.value.z = q() < .5 ? 1 : -1; skinM.userData.u.uBody.value.w = (q() - .5) * 1.2; }
    rootB.forEach(b => body.add(b)); body.updateMatrixWorld(true);
    const skel = new T.Skeleton(bones); body.bind(skel);
    const parts = [body];
    const add = (g, m) => { const s = new T.SkinnedMesh(g, m); s.bind(skel, body.bindMatrix); parts.push(s); return s; };
    add(G.eyes, new T.MeshPhysicalMaterial({ color: '#9d9489', roughness: .35, clearcoat: .8, clearcoatRoughness: .08, envMapIntensity: .7 }));
    const shc = new T.Color(look.shorts || '#333'), st = shortsStyle(look, o.fid);
    const fabM = (c, sh) => new T.MeshPhysicalMaterial({ color: c, roughness: .82, sheen: sh, sheenRoughness: .45, sheenColor: c.clone().lerp(new T.Color('#fff'), .4), side: T.DoubleSide, envMapIntensity: .6 });
    const shorts = add(G.shorts, [restPatch(fabM(shc, .6), 'hkshorts', { uAcc: { value: st.acc, t: 'vec3' }, uTrim: { value: st.trim, t: 'vec3' }, uPat: { value: st.pat }, uSd: { value: st.sd } }, SHORTS_FRAG), fabM(shc, .3)]);
    shorts.material[1].visible = false; // the source mesh's waistband tabs looked like blocks: replaced by a band shell
    gearMat(shorts.material[0], 'shorts', 1);
    const wb = !o.outfit && !G.gear && waistGeo(); if (wb) { const bmat = restPatch(fabM(st.band, .4), 'hkband', { uTrim: { value: st.trim, t: 'vec3' } }, BAND_FRAG); bmat.polygonOffset = true; bmat.polygonOffsetFactor = -2; bmat.polygonOffsetUnits = -4; const bm = add(wb, bmat); bm.userData.band = 1; }
    const gc = o.noGloves ? '#f1f1f1' : (o.gloves || '#b3261e'), gq = rng(hash('gl' + (o.fid || '')));
    if (!o.outfit && gq() < .3) { const ag = ankleGeo(); if (ag) { const ac = new T.Color(['#111', '#1a1a1a', '#e9e9e9', '#3a3a3a'][Math.floor(gq() * 4)]); const am = add(ag, restPatch(fabM(ac, .3), 'hkankle', { uTrim: { value: gq() < .5 ? st.trim : ac, t: 'vec3' } }, ANKLE_FRAG)); am.userData.band = 1; } }
    const gm0 = new T.MeshPhysicalMaterial({ color: gc, roughness: o.noGloves ? .9 : .38, clearcoat: o.noGloves ? 0 : .55, clearcoatRoughness: .3, envMapIntensity: 1.1 });
    const gm1 = new T.MeshStandardMaterial({ color: o.noGloves ? '#e8e8e8' : '#1b1b1b', roughness: .6 });
    if (o.noGloves) { restPatch(gm0, 'hkwrap', {}, WRAP_FRAG); restPatch(gm1, 'hkwrap', {}, WRAP_FRAG); }
    else { const hf = handFrame(); restPatch(gm0, 'hkglove', { uHc: { value: hf.c, t: 'vec3' }, uHd: { value: hf.d, t: 'vec3' }, uHn: { value: hf.n, t: 'vec3' }, uAcc: { value: new T.Color(gq() < .5 ? '#111' : '#eee'), t: 'vec3' }, uPanel: { value: gq() < .6 ? 1 : 0 } }, GLOVE_FRAG); }
    const gloves = add(G.gloves, [gm0, gm1]);
    const hcol = new T.Color(look.hair || '#222'), hairParts = [];
    const ag = o.age || 25, aq = rng(hash('age' + (o.fid || look.skin))), grey = ag > 33 ? Math.min(.45, (ag - 33) * .04 + aq() * .08) : 0, recede = ag > 30 && aq() < .45 ? Math.min(.03, (ag - 28) * .0025 + aq() * .008) : 0;
    { const F = FURH[look.hs], hg = hairFur(look.hs); if (hg) hairParts.push(add(hg, furMat(hcol, 6, F.base, F.tip, [3, 5, 7, 10].includes(look.hs) ? 0 : 1, grey * .7, look.hs === 5 || look.hs === 7 ? 0 : recede))); }
    { const F = FURB[look.bs], bg = beardFur(look.bs); if (bg) hairParts.push(add(bg, furMat(hcol.clone().multiplyScalar(.9), 7, F[3], F[4], look.bs === 2 || look.bs === 3 ? 2 : 0, grey))); }
    if (o.outfit) { // dressed person (referee): shirt, trousers, shoes; no shorts/gloves
      const fab = c => new T.MeshStandardMaterial({ color: c, roughness: .85 });
      hairParts.push(add(clothGeo('shirt'), fab(o.outfit.shirt)), add(clothGeo('pants'), fab(o.outfit.pants)), add(clothGeo('shoes'), new T.MeshStandardMaterial({ color: '#0c0c0c', roughness: .4 })));
      shorts.visible = false; gloves.visible = false;
    }
    for (const p of parts) { p.castShadow = true; p.receiveShadow = false; p.frustumCulled = false; hk.add(p); }
    // irises
    const hb = bones[BI.head];
    if (look.hs === 6 || look.hs === 8 || look.hs === 10 || look.hs === 11) { // bun / ponytail / braids / top knot
      if (G.scTop == null) { let top = -9, back = 9; const P = G.body.attributes.position.array; for (let i = 0; i < G.sc.length; i++) if (G.sc[i] > 200) { top = Math.max(top, P[i * 3 + 1]); back = Math.min(back, P[i * 3 + 2]); } G.scTop = top; G.scBack = back; }
      const top = G.scTop, back = G.scBack, hcl = new T.Color(look.hair || '#222').multiplyScalar(.7);
      const put = (m, x, y, z) => { m.position.set(x, y, z).sub(HP[BI.head]); m.castShadow = true; hb.add(m); return m; };
      if (look.hs === 10) { // a row of hanging braids from the back of the head
        const bm = new T.MeshLambertMaterial({ color: hcl.clone().multiplyScalar(1.3).lerp(new T.Color('#5a4434'), .3), map: braidTex() }), q = rng(hash('br' + (o.fid || look.skin))), nb = 7 + Math.floor(q() * 4);
        for (let k = 0; k < nb; k++) { const t = k / (nb - 1) - .5, len = .12 + q() * .08, th = .26 + q() * .1, g = new T.CapsuleGeometry(.0072, len, 3, 8);
          const ty = H.eyes[0][1] - .03 - Math.abs(t) * .025, tz = back + .01 + Math.abs(t) * .04; // root on the occipital curve, hanging down and away from the neck
          const m = put(new T.Mesh(g, bm), t * .1, ty - len / 2 * Math.cos(th), tz - len / 2 * Math.sin(th));
          m.rotation.set(th, 0, -t * .45); }
      } else {
        const hm = new T.MeshLambertMaterial({ color: hcl, map: strandTex() });
        if (look.hs === 6) put(new T.Mesh(new T.SphereGeometry(.034, 14, 10), hm), 0, top - .035, back + .035);
        else if (look.hs === 11) { const m = put(new T.Mesh(new T.SphereGeometry(.03, 14, 10), hm), 0, top - .006, back + .07); m.scale.set(1, .8, 1); put(new T.Mesh(new T.TorusGeometry(.017, .004, 6, 16), new T.MeshLambertMaterial({ color: '#141414' })), 0, top - .022, back + .072).rotation.x = Math.PI / 2 - .5; }
        else { const m = put(new T.Mesh(new T.CapsuleGeometry(.022, .16, 4, 10), hm), 0, top - .12, back - .03); m.rotation.x = .35; }
      }
    }
    const irisM = [], icap = irisGeo(), imat = new T.MeshPhysicalMaterial({ map: irisTex(look.eye || '#3b2a1e'), roughness: .45, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.2 });
    for (const [j, e] of H.eyes.entries()) {
      const ic = new T.Mesh(icap, imat); ic.position.set(e[0], e[1], e[2]).sub(HP[BI.head]); hb.add(ic); irisM.push([ic, j, ic.position.clone()]);
    }
    // body shape morphs
    // body type: muscle / fat from the fighter, pushed by frame size (bulk ~ BMI: flyweights lean and narrow, heavyweights broad and heavy)
    const mus = o.mus ?? .45, fat = o.fat ?? .22, bk = o.bulk ?? 1 + (fat - .22) * .5 + (mus - .45) * .3, bb = Math.max(-.2, Math.min(.4, bk - 1));
    const mu = Math.max(-1, Math.min(1, (mus - .35) / .45 + bb * .9)), wt = Math.max(-1, Math.min(1, (fat - .22) / .3 + Math.max(0, bb - .12) * 1.4 + Math.min(0, bb) * 1.5 + oldK * .2));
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
    setM(body, H.morphs, fv); setM(shorts, H.sub, gm); setM(gloves, H.sub, gm); for (const hp of hairParts) setM(hp, hp.geometry.userData.mk || H.morphs, fv); for (const p of parts) if (p.userData.band) setM(p, p.geometry.userData.mk || H.morphs, fv);
    const eyeMesh = parts[1]; setM(eyeMesh, H.morphs, fv);
    irisM.forEach(([ic, j, base]) => { const d = [0, 0, 0]; H.morphs.forEach((k, mi) => { const w = fv[k] || 0; if (w) for (let c = 0; c < 3; c++) d[c] += G.eyeMD[mi][j][c] * w; }); ic.position.copy(base).add(new T.Vector3(...d)); });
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
    // deferred material dispose: releasing a fighter's materials at once would free its shader programs and the next fighter
    // (e.g. every roster portrait) would recompile ~10 large shaders. Held ~20 s, then released normally (programs + heap).
    hk.traverse(m => { if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => { if (!kit.dbg.noKeep) x.dispose = keepProg; }); });
    // frame: per-bone scales on top of the morphs (bind rotations are identity, so scales are per world axis). Each bone gets an
    // "own" scale; the local scale divides out the parent's, so joint offsets spread (wider shoulders / hips) while children keep size.
    { const wp = Math.max(0, wt), own = {
        spine_03: [1 + .34 * bb + .05 * mu, 1, 1 + .2 * bb + .05 * Math.max(0, mu) + .04 * wp],
        spine_02: [1 + .26 * bb + .08 * wp + .03 * oldK, 1, 1 + .2 * bb + .14 * wp + .05 * oldK],
        spine_01: [1 + .22 * bb + .1 * wp + .04 * oldK, 1, 1 + .18 * bb + .18 * wp + .07 * oldK],
        pelvis: [1 + .09 * bb + .04 * wp, 1, 1 + .08 * bb + .05 * wp],
        neck_01: [1 + .3 * bb + .08 * mu, 1, 1 + .26 * bb + .06 * mu],
        clavicle_l: [1, 1 + .14 * bb + .06 * mu, 1 + .12 * bb + .05 * mu], clavicle_r: [1, 1 + .14 * bb + .06 * mu, 1 + .12 * bb + .05 * mu] };
      const girth = { upperarm: .2 * bb + .06 * mu, lowerarm: .12 * bb + .03 * mu, thigh: .11 * bb + .05 * mu + .03 * wp, calf: .1 * bb + .03 * mu };
      for (const [k, g] of Object.entries(girth)) for (const sd of ['l', 'r']) { // limbs: thicken across the bone only
        const a = HP[BI[k + '_' + sd]], ch = H.bones.findIndex((n, i) => H.parent[i] === BI[k + '_' + sd]), d = HP[ch].clone().sub(a).normalize(), v = [1 + g, 1 + g, 1 + g];
        const ax = [Math.abs(d.x), Math.abs(d.y), Math.abs(d.z)], m = ax.indexOf(Math.max(...ax)); if (ax[m] > .8) { v[m] = 1; own[k + '_' + sd] = v; } }
      const eff = H.bones.map(() => null);
      H.bones.forEach((n, i) => { const o2 = own[n] || [1, 1, 1], pe = H.parent[i] >= 0 ? eff[H.parent[i]] : [1, 1, 1]; eff[i] = o2;
        if (o2 !== pe && (o2[0] !== pe[0] || o2[1] !== pe[1] || o2[2] !== pe[2])) bones[i].scale.set(o2[0] / pe[0], o2[1] / pe[1], o2[2] / pe[2]); });
      hk.updateMatrixWorld(true); }
    c.hm = { hk, bones, parts, skel, skinM, hb: [0, 0], wq: .35 + rng(hash('wq' + (o.fid || look.skin)))() * .65 };
    // hide procedural meshes (keep groups + barbell)
    c.root.traverse(m => { if (m.isMesh && !m.isSkinnedMesh && !hkHas(hk, m) && !isBar(c, m)) m.visible = false; });
  }
  function keepProg() { const m = this; m.dispose = () => { }; setTimeout(() => T.Material.prototype.dispose.call(m), 20000); }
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
  function syncRB(c) { sync(c); if (c.rbf && typeof RBF !== "undefined") RBF.follow(c); }
  function syncAll(scene) { scene.traverse(o => { if (o.userData.hmc) syncRB(o.userData.hmc); }); }
  function dispose(c) { if (c.rbf && typeof RBF !== "undefined") RBF.dispose(c); if (!c.hm) return; for (const p of c.hm.parts) { const ms = Array.isArray(p.material) ? p.material : [p.material]; ms.forEach(m => { if (m.map !== undefined && m.map && !texShared(m.map)) m.map.dispose(); m.dispose(); }); } c.hm.skel.dispose(); }
  const texShared = t => !!t._shared;
  Object.assign(kit, { attach, sync, syncAll, dispose, env, wear, _G: G, _skinTex: skinTex, _skinBake: (L, c, a, S) => runAll(skinGen(L, c, a || 0, S)), _nrmBake: (v, S) => runAll(nrmGen(v, S)), _posMap: S => runAll(posMapGen(S || 1024)), LOW });
  return kit;
})();
