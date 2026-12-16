// ===== Realistic fighter body (scanned): a skinned human with photographic skin + a choice of real head textures
// (js/vendor/rbf_data.js, Microsoft Rocketbox, MIT). The procedural MakeHuman rig (hk.js) still runs underneath,
// hidden, so every pose / IK / ragdoll keeps working: each frame this body copies the hidden rig's bone rotations. =====
const RBF = (() => {
  const T = window.THREE, D = window.RBF_DATA, kit = { ready: false, live: new Set() };
  try { if (localStorage.getItem('mmaRBF') === '0') return kit; } catch (e) { }
  if (!T || !D || !window.HUMAN) return kit;
  const dec = (s, C) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new C(u.buffer); };
  const tl = new T.TextureLoader(), headT = new Map();
  const ltex = (u, srgb) => { const t = tl.load(u); if (srgb) t.encoding = T.sRGBEncoding; t.anisotropy = 4; t._shared = true; return t; };
  // hidden-rig bone -> scanned-body bone
  const MAP = { pelvis: 'Pelvis', spine_01: 'Spine', spine_02: 'Spine1', spine_03: 'Spine2', neck_01: 'Neck', head: 'Head' };
  for (const [s, S] of [['l', 'L'], ['r', 'R']]) Object.assign(MAP, { ['clavicle_' + s]: S + '_Clavicle', ['upperarm_' + s]: S + '_UpperArm', ['lowerarm_' + s]: S + '_Forearm', ['hand_' + s]: S + '_Hand', ['thigh_' + s]: S + '_Thigh', ['calf_' + s]: S + '_Calf', ['foot_' + s]: S + '_Foot', ['ball_' + s]: S + '_Toe0',
    ['thumb_01_' + s]: S + '_Finger0', ['thumb_02_' + s]: S + '_Finger01', ['thumb_03_' + s]: S + '_Finger02', ['index_01_' + s]: S + '_Finger1', ['index_02_' + s]: S + '_Finger11', ['index_03_' + s]: S + '_Finger12',
    ['middle_01_' + s]: S + '_Finger2', ['middle_02_' + s]: S + '_Finger21', ['middle_03_' + s]: S + '_Finger22', ['ring_01_' + s]: S + '_Finger3', ['ring_02_' + s]: S + '_Finger31', ['ring_03_' + s]: S + '_Finger32',
    ['pinky_01_' + s]: S + '_Finger4', ['pinky_02_' + s]: S + '_Finger41', ['pinky_03_' + s]: S + '_Finger42' });
  let geo = null, TX = null, INV = null, ORDER = null, SM01 = null;
  const lin = c => c.map(v => Math.pow(v, 2.2));
  function init() {
    geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(dec(D.pos, Float32Array), 3));
    geo.setAttribute('normal', new T.BufferAttribute(dec(D.nrm, Int8Array), 3, true));
    geo.setAttribute('uv', new T.BufferAttribute(dec(D.uv, Float32Array), 2));
    geo.setAttribute('skinIndex', new T.BufferAttribute(dec(D.si, Uint8Array), 4));
    geo.setAttribute('skinWeight', new T.BufferAttribute(dec(D.sw, Uint8Array), 4, true));
    D.groups.forEach(g => geo.addGroup(g.start, g.count, g.materialIndex));
    geo.computeBoundingSphere(); geo.computeTangents && 0;
    TX = { body: ltex(D.body, true), bodyN: ltex(D.bodyN), headN: ltex(D.headN), trunk: ltex(D.trunk) };
    INV = []; for (let i = 0; i < D.bones.length; i++) INV.push(new T.Matrix4().fromArray(D.inv, i * 16));
    const depth = i => D.bones[i].p < 0 ? 0 : 1 + depth(D.bones[i].p); ORDER = D.bones.map((b, i) => i).sort((a, b) => depth(a) - depth(b));
    SM01 = lin(D.heads[0].tone);
    kit.ready = true;
  }
  const headTex = i => { if (!headT.has(i)) headT.set(i, ltex(D.heads[i].t, true)); return headT.get(i); };
  const hexRGB = h => { const c = new T.Color(h || '#c89a7c'); return [c.r, c.g, c.b]; }; // Color() is linear-converted? (r149: no, sRGB-as-is)
  // pick the scanned head whose skin tone is nearest the fighter's skin colour; fid spreads ties across faces
  function pickHead(look, fid) {
    const s = hexRGB(look.skin); let best = [];
    D.heads.forEach((h, i) => { const d = Math.hypot(h.tone[0] - s[0], h.tone[1] - s[1], h.tone[2] - s[2]); best.push([d, i]); });
    best.sort((a, b) => a[0] - b[0]); const near = best.filter(b => b[0] < best[0][0] + .14).slice(0, 6);
    let hsh = 0; const k = String(fid || look.skin); for (let i = 0; i < k.length; i++) hsh = (hsh * 31 + k.charCodeAt(i)) >>> 0;
    return near[hsh % near.length][1];
  }
  const SKIN_FRAG = `float tk = texture2D(uTrunk, vUv).r; vec3 bc = diffuseColor.rgb;
    diffuseColor.rgb = mix(bc * uTone, uShorts * (.25 + 1.6 * dot(bc, vec3(.3333))), smoothstep(.25, .75, tk) * uIsBody);`;
  function skinMat(body, tone, shorts) {
    const m = new T.MeshPhysicalMaterial({ map: body ? TX.body : null, normalMap: body ? TX.bodyN : TX.headN, normalScale: new T.Vector2(1, -1), roughness: .52, clearcoat: .06, clearcoatRoughness: .5, sheen: .25, sheenRoughness: .55, sheenColor: new T.Color('#ff9a80').multiplyScalar(.25), envMapIntensity: .55 });
    const u = { uTone: { value: new T.Vector3(...tone) }, uShorts: { value: new T.Color(shorts) }, uTrunk: { value: TX.trunk }, uIsBody: { value: body ? 1 : 0 } };
    m.userData.u = u;
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u);
      sh.fragmentShader = 'uniform vec3 uTone; uniform vec3 uShorts; uniform sampler2D uTrunk; uniform float uIsBody;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + SKIN_FRAG); };
    m.customProgramCacheKey = () => 'rbfskin';
    return m;
  }
  // scanned Muay Thai fighter (js/vendor/mtf_data.js, CC-BY 3dUVpro): one photographic body skinned to the same skeleton
  const M = window.MTF_DATA; let mgeo = null, MINV = null, MTEX = null; const MT_TONE = lin([.647, .478, .373]);
  function initMT() {
    mgeo = new T.BufferGeometry();
    mgeo.setAttribute('position', new T.BufferAttribute(dec(M.pos, Float32Array), 3));
    mgeo.setAttribute('normal', new T.BufferAttribute(dec(M.nrm, Int8Array), 3, true));
    mgeo.setAttribute('uv', new T.BufferAttribute(dec(M.uv, Float32Array), 2));
    mgeo.setAttribute('skinIndex', new T.BufferAttribute(dec(M.si, Uint8Array), 4));
    if (M.hb) mgeo.setAttribute('hb', new T.BufferAttribute(dec(M.hb, Uint8Array), 3, true));
    mgeo.setAttribute('skinWeight', new T.BufferAttribute(dec(M.sw, Uint8Array), 4, true));
    mgeo.setIndex(new T.BufferAttribute(dec(M.idx, Uint16Array), 1)); mgeo.computeBoundingSphere();
    MINV = []; for (let i = 0; i < D.bones.length; i++) MINV.push(new T.Matrix4().fromArray(M.inv, i * 16));
    MTEX = ltex(M.tex, true); MTEX.flipY = false;
  }
  // recolour the red trunks to the fighter's colour (keeps folds/shading), nudge skin toward the fighter's tone
  const MT_FRAG = `vec3 bc = diffuseColor.rgb; float mx = max(bc.r, max(bc.g, bc.b)), mn = min(bc.r, min(bc.g, bc.b));
    float red = smoothstep(.8, .9, (bc.r - max(bc.g, bc.b)) / max(mx, .02)) * smoothstep(.04, .1, bc.r);
    float skin = 1. - red;
    vec3 c2 = mix(bc, bc * uTone, skin);
    float hn = fract(sin(dot(floor(vUv * 1500.), vec2(12.9898, 78.233))) * 43758.5453);
    float hsc = smoothstep(uHS.y, uHS.y + .22, vHB.x) * uHS.x, hbd = smoothstep(.3, .75, vHB.y) * uHS.z + smoothstep(.25, .7, vHB.z) * uHS.w;
    float hcov = clamp(max(hsc, hbd), 0., 1.); c2 = mix(c2, uHair * mix(.6, 1.25, hn), hcov * mix(.55, 1., hn));
    diffuseColor.rgb = mix(c2, uShorts * (.12 + 2.2 * bc.r), red);`;
  // hair/beard styles from the fighter's look (hs 0-11 hairstyles, bs 0-5 beards): density, scalp-mask threshold (hairline), beard, moustache
  const HS = [[0, .5], [.32, .45], [.7, .5], [.95, .4], [.9, .72], [1, .3], [.85, .6], [.6, .5], [1, .5], [.95, .55], [.8, .7], [1, .45]];
  const BS = [[0, 0], [.32, .25], [.7, .6], [1, 1], [.3, .9], [1, 1]];
  function mtMat(tone, shorts, look) {
    const m = new T.MeshPhysicalMaterial({ map: MTEX, roughness: .62, sheen: .12, sheenRoughness: .7, sheenColor: new T.Color('#ff9a80').multiplyScalar(.15), envMapIntensity: .3 });
    const hs = HS[(look && look.hs) | 0] || HS[2], bs = BS[(look && look.bs) | 0] || BS[0];
    const u = { uTone: { value: new T.Vector3(...tone) }, uShorts: { value: new T.Color(shorts) }, uHair: { value: new T.Color((look && look.hair) || '#1b1410').multiplyScalar(.8) }, uHS: { value: new T.Vector4(hs[0], hs[1], bs[0], bs[1]) } }; m.userData.u = u;
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); sh.vertexShader = 'attribute vec3 hb; varying vec3 vHB;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHB = hb;'); sh.fragmentShader = 'uniform vec3 uTone; uniform vec3 uShorts; uniform vec3 uHair; uniform vec4 uHS; varying vec3 vHB;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + MT_FRAG); };
    m.customProgramCacheKey = () => 'mtskin'; return m;
  }
  const _v = new T.Vector3(), _m = new T.Matrix4(), _inv = new T.Matrix4(), _p = new T.Vector3(), _s = new T.Vector3(), _q = new T.Quaternion(), _q2 = new T.Quaternion();
  function attach(c, look, o) {
    if (!kit.ready) init();
    if (!c.hm) return false;
    const SC = 1.8 / 180.37, g = new T.Group(); g.scale.setScalar(SC); c.root.add(g);
    const bones = D.bones.map(d => { const b = new T.Bone(); b.name = d.n; if (d.m) { _m.fromArray(d.m); _m.decompose(b.position, b.quaternion, b.scale); } else { b.position.fromArray(d.t); b.quaternion.fromArray(d.q); } return b; });
    D.bones.forEach((d, i) => { if (d.p >= 0) bones[d.p].add(bones[i]); });
    const hi = pickHead(look, o.fid), ht = lin(D.heads[hi].tone), tg = lin(hexRGB(look.skin || '#c98f62'));
    const tf = ht.map((v, i) => Math.min(1.45, Math.max(.75, Math.sqrt(tg[i] / Math.max(v, 1e-3))))); // nudge the scan toward the fighter's skin colour
    const tone = [0, 1, 2].map(i => ht[i] / SM01[i] * tf[i]);
    const useMT = M && !o.rbClassic; if (useMT && !mgeo) initMT();
    let mesh, bm, hm;
    if (useMT) { const tl2 = hexRGB(look.skin || '#c98f62'), st = tl2.map((v, i) => Math.min(1.6, Math.max(.3, v / MT_TONE[i]))); /* hexRGB is already linear */ bm = hm = mtMat(st, look.shorts || '#b3261e', look); mesh = new T.SkinnedMesh(mgeo, bm); }
    else { bm = skinMat(true, tone, look.shorts || '#222'); hm = skinMat(false, tf, '#000'); hm.map = headTex(hi); mesh = new T.SkinnedMesh(geo, [bm, hm]); } mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
    bones.forEach((b, i) => { if (D.bones[i].p < 0) mesh.add(b); });
    g.add(mesh); mesh.bind(new T.Skeleton(bones, (useMT ? MINV : INV).map(m => m.clone())), new T.Matrix4());
    // rest offsets: hidden rig rests with identity bone rotations, so offset = scanned bone's rest rotation (relative to the fighter root)
    if (!o.noGloves && !useMT) addGloves(bones, o);
    c.root.updateMatrixWorld(true); _inv.copy(c.root.matrixWorld).invert();
    const HB = HUMAN.bones, pairs = new Array(bones.length).fill(null);
    for (const k in MAP) { const ri = D.bones.findIndex(b => b.n === 'Bip01_' + MAP[k]), mi = HB.indexOf(k); if (ri < 0 || mi < 0) continue;
      _m.multiplyMatrices(_inv, bones[ri].matrixWorld); _m.decompose(_p, _q, _s); pairs[ri] = { mi, off: _q.clone() }; }
    const pi = D.bones.findIndex(b => b.n === 'Bip01_Pelvis'); _m.multiplyMatrices(_inv, bones[pi].matrixWorld); const pRest = new T.Vector3().setFromMatrixPosition(_m);
    _m.multiplyMatrices(_inv, c.hm.bones[HB.indexOf('pelvis')].matrixWorld); const mRest = new T.Vector3().setFromMatrixPosition(_m);
    // hide the procedural body and its fitted gear (the scanned body carries skin, face, eyes and shorts)
    for (const p of c.hm.parts) p.visible = false;
    c.rbf = { g, mesh, bones, pairs, pi, pOff: pRest.sub(mRest), SC, bm, hm, wq: [], head: hi };
    kit.live.add(c); return true;
  }
  // MMA gloves: a padded fist shell + wrist cuff parented to each scanned hand bone (cm units, hand-local frame from the finger bones)
  let GG = null;
  function addGloves(bones, o) {
    if (!GG) { const fist = new T.SphereGeometry(1, 20, 14), cuff = new T.CylinderGeometry(1, 1.06, 1, 18, 1, true); GG = { fist, cuff }; }
    const col = new T.Color(o.gloves || '#b3261e'), mat = new T.MeshPhysicalMaterial({ color: col, roughness: .42, clearcoat: .35, clearcoatRoughness: .4, sheen: .2, envMapIntensity: .6 }),
      cm = new T.MeshPhysicalMaterial({ color: new T.Color('#151515'), roughness: .7, envMapIntensity: .4 });
    for (const sd of ['L', 'R']) {
      const h = bones.find(b => b.name === 'Bip01_' + sd + '_Hand'), f = n => bones.find(b => b.name === 'Bip01_' + sd + '_Finger' + n);
      if (!h || !f(2) || !f(1) || !f(4)) continue;
      const len = f(2).position.length(), ax = f(2).position.clone().normalize(), sx = f(4).position.clone().sub(f(1).position); sx.addScaledVector(ax, -sx.dot(ax)).normalize();
      const nx = new T.Vector3().crossVectors(sx, ax), basis = new T.Matrix4().makeBasis(sx, ax, nx), q = new T.Quaternion().setFromRotationMatrix(basis);
      const gr = new T.Group(); gr.quaternion.copy(q); h.add(gr);
      const fm = new T.Mesh(GG.fist, mat); fm.scale.set(5.4, 6.4, 5.0); fm.position.set(0, len * .85, 0); fm.castShadow = true; gr.add(fm);
      const cf = new T.Mesh(GG.cuff, cm); cf.scale.set(4.4, 8, 3.8); cf.position.set(0, -1.5, 0); cf.castShadow = true; gr.add(cf);
      const bandM = new T.Mesh(GG.cuff, mat); bandM.scale.set(4.55, 2.2, 3.95); bandM.position.set(0, 2.6, 0); gr.add(bandM);
    }
  }
  function follow(c) {
    const R = c.rbf, B = R.bones, H = c.hm.bones; if (!R || !R.g.parent) return;
    c.root.updateMatrixWorld(true); _inv.copy(c.root.matrixWorld).invert();
    const W = R.wq;
    for (const i of ORDER) {
      const b = B[i], pr = R.pairs[i], par = D.bones[i].p;
      const pw = par < 0 ? null : W[par];
      if (pr) {
        _m.multiplyMatrices(_inv, H[pr.mi].matrixWorld); _m.decompose(_p, _q, _s);
        const wq = (W[i] || (W[i] = new T.Quaternion())).copy(_q).multiply(pr.off);
        if (pw) b.quaternion.copy(_q2.copy(pw).invert().multiply(wq)); else b.quaternion.copy(wq);
        if (par < 0) { _p.add(_v.copy(R.pOff).applyQuaternion(_q)); b.position.copy(_p).multiplyScalar(1 / R.SC); }
      } else { const wq = (W[i] || (W[i] = new T.Quaternion())); if (pw) wq.copy(pw).multiply(b.quaternion); else wq.copy(b.quaternion); }
    }
    R.g.updateMatrixWorld(true);
  }
  function followAll() { for (const c of kit.live) { if (!c.rbf || !c.root.parent) { if (c.rbf && !c.root.parent) continue; kit.live.delete(c); continue; } try { follow(c); } catch (e) { } } }
  function dispose(c) { const R = c.rbf; if (!R) return; R.bm.dispose(); R.hm.dispose(); R.mesh.skeleton.dispose(); R.g.parent && R.g.parent.remove(R.g); c.rbf = null; kit.live.delete(c); }
  Object.assign(kit, { attach, follow, followAll, dispose, pickHead });
  return kit;
})();
