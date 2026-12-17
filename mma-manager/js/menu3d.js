// ===== Main-menu backdrop: cinematic night arena (wired from r3d.js titleRender) =====
// MENU3D.build(scene, ctx) / update(dt, t, cam) / dispose()
// ctx: { makeChar, applyPose, POSE3, disposeObj, beam?, octagon?, low, env? }. Action sits right of frame; left/centre stays dark for UI.
const MENU3D = (() => {
  const T = window.THREE; if (!T || typeof GYM3D === 'undefined' || !GYM3D._kit) return { ok: false };
  const PI = Math.PI, V3 = T.Vector3, K = GYM3D._kit;
  const rnd = (a, b) => a + Math.random() * (b - a), pk = a => a[Math.floor(Math.random() * a.length)];
  let S = null;
  function build(scene, ctx) {
    if (S) dispose();
    const low = !!ctx.low, tx = K.TX(low), P3 = ctx.POSE3, PX = K.poses(P3);
    const root = new T.Group(); root.name = 'menu3d'; scene.add(root);
    S = { scene, ctx, root, mats: [], own: [], actors: [], anims: [], beams: [], t: 0, bg: scene.background, fog: scene.fog, env: scene.environment, hidden: [] };
    scene.children.forEach(o => { if (o.isLight && o.visible && o.parent === scene) { o.visible = false; S.hidden.push(o); } });
    scene.background = new T.Color('#050409'); scene.fog = new T.FogExp2('#050409', .075);
    if (ctx.env) scene.environment = ctx.env;
    const M = (col, r = .7, x = {}) => { const m = new T.MeshStandardMaterial({ color: col, roughness: r, metalness: 0, ...x }); S.mats.push(m); return m; };
    const B = K.batcher(), BN = K.batcher();
    // floor: glossy dark arena floor
    const fg = new T.CircleGeometry(30, 48); S.own.push(fg); const fl = new T.Mesh(fg, M('#0b0a0e', .32, { metalness: .35, envMapIntensity: .6 })); fl.rotation.x = -PI / 2; fl.receiveShadow = true; root.add(fl);
    // cage (shared octagon builder from r3d when given)
    const R = 4.2;
    if (ctx.octagon) { const o = ctx.octagon(root, R, 'IRON WILL', 'IRON WILL'); S.oct = o; }
    else { B.put(M('#d8d4cc', .9), K.UC8, [0, .12, 0], [R, .25, R], [0, PI / 8, 0]); }
    // seating bowl: instanced crowd silhouettes on rising tiers
    const tiers = low ? 5 : 8, perRow = low ? 34 : 56, nC = tiers * perRow;
    const cm = M('#ffffff', .9, { envMapIntensity: 0 }), body = new T.CapsuleGeometry(.2, .45, 3, 6); S.own.push(body);
    const crowd = new T.InstancedMesh(body, cm, nC), m4 = new T.Matrix4(), q = new T.Quaternion(), col = new T.Color();
    let i = 0; for (let r = 0; r < tiers; r++) for (let k = 0; k < perRow; k++) {
      const a = k / perRow * PI * 2 + r * .05, rad = 9 + r * 1.1, y = .5 + r * .62;
      m4.compose(new V3(Math.sin(a) * rad + rnd(-.1, .1), y + .45, Math.cos(a) * rad), q.setFromEuler(new T.Euler(0, a + PI, 0)), new V3(1, rnd(.9, 1.1), 1));
      crowd.setMatrixAt(i, m4); crowd.setColorAt(i, col.setHSL(rnd(0, 1), .2, rnd(.015, .05))); i++;
    }
    root.add(crowd); S.crowd = crowd;
    { const pr = [new T.Vector2(8.6, 0)]; for (let r = 0; r < tiers; r++) { const x = 8.6 + r * 1.1, y = .5 + r * .62; pr.push(new T.Vector2(x, y), new T.Vector2(x + 1.1, y)); } pr.push(new T.Vector2(8.6 + tiers * 1.1 + 1, 12)); // stepped seating bowl
      const lg = new T.LatheGeometry(pr, 48); S.own.push(lg); const bowl = new T.Mesh(lg, M('#09080c', .9, { side: T.BackSide, envMapIntensity: 0 })); bowl.receiveShadow = true; root.add(bowl); }
    // phone lights / flashes in the crowd
    const nP = low ? 60 : 160, pg = new T.BufferGeometry(), pp = new Float32Array(nP * 3); S.own.push(pg);
    for (let k = 0; k < nP; k++) { const a = Math.random() * PI * 2, r = Math.floor(Math.random() * tiers), rad = 9 + r * 1.1 - .3; pp[k * 3] = Math.sin(a) * rad; pp[k * 3 + 1] = 1.1 + r * .62; pp[k * 3 + 2] = Math.cos(a) * rad; }
    pg.setAttribute('position', new T.BufferAttribute(pp, 3)); const pm = new T.PointsMaterial({ color: '#cfe3ff', size: .09, map: tx.glow, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .8 }); S.mats.push(pm);
    S.phones = new T.Points(pg, pm); root.add(S.phones);
    // lighting rig: octagonal truss above the cage with lamp heads
    const truss = M('#1c1c20', .5, { metalness: .6 }), lampM = M('#fff', .3, { emissive: '#fff4e0', emissiveIntensity: 4 });
    for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2, a2 = a + PI / 8, rr = 5.6, x = Math.sin(a2) * rr, z = Math.cos(a2) * rr; B.put(truss, K.UB, [x, 7.5, z], [2 * rr * Math.sin(PI / 8), .3, .3], [0, a2, 0]); BN.put(lampM, K.UC, [Math.sin(a) * rr, 7.25, Math.cos(a) * rr], [.16, .1, .16]); }
    // LED ring board around the bowl + big screens
    const ledT = K.nameTex('IRON WILL', 2); S.ltex = ledT; ledT.wrapS = T.RepeatWrapping; ledT.repeat.set(6, 1);
    const ledM = new T.MeshBasicMaterial({ map: ledT, color: '#ffffff', side: T.BackSide, fog: false }); S.mats.push(ledM); S.ledM = ledM;
    const rg = new T.CylinderGeometry(8.7, 8.7, .55, 64, 1, true); S.own.push(rg); { const u = rg.attributes.uv; for (let k = 0; k < u.count; k++) u.setX(k, 1 - u.getX(k)); } const ring = new T.Mesh(rg, ledM); ring.position.y = .5; root.add(ring);
    const scrT = K.nameTex('IRON WILL', 2); S.stex = scrT; const scrM = new T.MeshBasicMaterial({ map: scrT, color: '#bbb', fog: false }); S.mats.push(scrM);
    for (const a of [PI * .85, PI * 1.25]) { const s = new T.Mesh(K.UP, scrM); s.scale.set(6, 1.5, 1); s.position.set(Math.sin(a) * 15, 7.5, Math.cos(a) * 15); s.lookAt(0, 6.5, 0); root.add(s); }
    // lights
    root.add(new T.AmbientLight(0xffffff, .06));
    const key = new T.SpotLight(0xfff1dc, 5, 0, .5, .65, 1); key.position.set(0, 10, 1); key.target.position.set(.6, 0, 0); key.castShadow = true; key.shadow.mapSize.set(low ? 512 : 1024, low ? 512 : 1024); key.shadow.bias = -.0004; root.add(key); root.add(key.target);
    const rimA = new T.DirectionalLight(0xff3a2a, 1.2); rimA.position.set(-4, 3, -5); root.add(rimA);
    const rimB = new T.DirectionalLight(0x3a7bff, .9); rimB.position.set(5, 2.5, -4); root.add(rimB);
    S.pulse = new T.PointLight(0xff4a2a, 0, 14, 2); S.pulse.position.set(0, 3, -6); root.add(S.pulse);
    // volumetric beams from the rig, slowly sweeping
    if (ctx.beam) {
      const bc = low ? 3 : 5, cols = [0xfff1dc, 0xff6a4a, 0xfff1dc, 0x9fc0ff, 0xfff1dc];
      for (let k = 0; k < bc; k++) { const a = k / bc * PI * 2 + .3, from = new V3(Math.sin(a) * 5.6, 7.25, Math.cos(a) * 5.6); const b = ctx.beam(root, from, new V3(Math.sin(a) * 1.2, 0, Math.cos(a) * 1.2), cols[k], 1.1, .7); S.beams.push({ m: b, a, from, k }); }
      S.beams.push({ m: ctx.beam(root, new V3(0, 7.4, .6), new V3(.6, 0, .2), 0xfff4e6, 2.2, 1.1), fixed: true });
    }
    // haze: soft camera-facing billboards drifting through the light
    const hz = K.tex('haze', 256, 256, (c, w, h) => { for (let k = 0; k < 40; k++) { const x = rnd(40, 216), y = rnd(40, 216), r = rnd(30, 90), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); } }, false);
    S.haze = [];
    for (let k = 0; k < (low ? 4 : 9); k++) { const m = new T.SpriteMaterial({ map: hz, color: pk(['#ffe7cc', '#ffb3a0', '#b8ccff']), transparent: true, opacity: rnd(.12, .25), depthWrite: false, blending: T.AdditiveBlending, fog: false }); S.mats.push(m); const sp = new T.Sprite(m); const s = rnd(5, 9); sp.scale.set(s, s * .6, 1); sp.position.set(rnd(-6, 6), rnd(2, 6), rnd(-9, -3.5)); sp.userData.v = rnd(.05, .15) * (Math.random() < .5 ? -1 : 1); root.add(sp); S.haze.push(sp); }
    // dust motes in the key light
    const nD = low ? 120 : 320, dg = new T.BufferGeometry(), dp = new Float32Array(nD * 3); S.own.push(dg);
    for (let k = 0; k < nD; k++) { dp[k * 3] = rnd(-2.5, 3.5); dp[k * 3 + 1] = rnd(0, 7); dp[k * 3 + 2] = rnd(-2.5, 3); }
    dg.setAttribute('position', new T.BufferAttribute(dp, 3)); const dm = new T.PointsMaterial({ color: '#ffe9c8', size: .03, transparent: true, opacity: .6, depthWrite: false, blending: T.AdditiveBlending }); S.mats.push(dm);
    S.dust = new T.Points(dg, dm); root.add(S.dust);
    B.build(root, true, true); BN.build(root, false, false);
    // fighters: main fighter on pads with a coach (right of frame), second fighter shadowboxing behind
    const mk = (look, o) => { const c = ctx.makeChar(look, o); root.add(c.root); S.actors.push(c); return c; };
    const SK = ['#f1c9a5', '#e0ac85', '#c68e65', '#a86f4a', '#7d4f32', '#5a3a26'], HR = ['#1b1410', '#3b2516', '#6b4423', '#222'];
    const a = mk({ skin: pk(SK), hair: pk(HR), shorts: pk(['#b3261e', '#111', '#1d3f9a', '#e8c547']) }, { h: 1.82, bulk: 1.1, fat: .1, mus: .85, fid: 'm3a' + Math.floor(Math.random() * 1e6), gloves: '#111' });
    const co = mk({ skin: pk(SK), hair: pk(HR), shorts: '#222', bald: true, beard: true }, { h: 1.78, bulk: 1.15, noGloves: true, shirt: '#111', outfit: { shirt: '#111', pants: '#1a1b1f' }, fid: 'm3c' + Math.floor(Math.random() * 1e6), mus: .45, fat: .3, age: 44 });
    const b = mk({ skin: pk(SK), hair: pk(HR), shorts: pk(['#2f6b4f', '#111', '#e8e8e8']) }, { h: 1.78, bulk: 1.0, fat: .12, mus: .7, fid: 'm3b' + Math.floor(Math.random() * 1e6), gloves: '#b3261e' });
    const padM = M('#151515', .5), padR = M('#c22a20', .5);
    for (const s of ['lE', 'rE']) { const pd = new T.Mesh(K.UB, padM); pd.scale.set(.13, .2, .07); pd.position.set(0, -.3, -.06); co.J[s].add(pd); const rr = new T.Mesh(K.UC, padR); rr.scale.set(.04, .075, .04); rr.rotation.x = PI / 2; rr.position.set(0, -.3, -.1); co.J[s].add(rr); }
    a.root.position.set(-.25, 0, -.75); a.root.rotation.y = Math.atan2(.85, -.6); co.root.position.set(.6, 0, -1.35); co.root.rotation.y = Math.atan2(-.85, .6);
    b.root.position.set(-.9, 0, -3.1); b.root.rotation.y = .5;
    const seq = ['guard', 'jab', 'cross', 'guard', 'hook', 'cross', 'guard', 'jab', 'jab', 'cross', 'guard', 'leg', 'guard', 'slip', 'upper', 'hook', 'guard'];
    const sh = ['guard', 'jab', 'guard', 'slip', 'cross', 'guard', 'hook', 'guard', 'guard', 'body'];
    S.anims.push((t, dt) => {
      const bt = t * 2.6, q = seq[Math.floor(bt) % seq.length], ph = bt % 1, hit = q !== 'guard' && q !== 'slip';
      ctx.applyPose(a, P3[q], Math.min(1, dt * 14)); a.J.body.position.y += Math.sin(t * 5.2) * .012;
      ctx.applyPose(co, q === 'leg' ? PX.padLow : hit && ph < .45 ? PX.padHit : PX.padUp, Math.min(1, dt * 12));
      const sw = Math.sin(t * .5) * .12; a.root.position.x = -.25 + sw; co.root.position.x = .6 + sw + (hit && ph < .4 ? .04 : 0);
      ctx.applyPose(b, P3[sh[Math.floor(t * 2.1 + 3) % sh.length]], Math.min(1, dt * 11)); b.J.body.position.y += Math.sin(t * 4.8 + 1) * .012; b.root.rotation.y = .5 + Math.sin(t * .4) * .5;
    });
    const sm = new T.MeshBasicMaterial({ map: tx.blob, transparent: true, depthWrite: false, opacity: .6 }); S.mats.push(sm);
    for (const c of [a, co, b]) { const s = new T.Mesh(K.UP, sm); s.rotation.x = -PI / 2; s.scale.set(1, 1, 1); s.position.y = .012; c.root.add(s); }
    return S;
  }
  const _p = new V3(), _t = new V3();
  function update(dt, t, cam) {
    if (!S) return; dt = Math.min(dt, .1); S.t += dt; t = S.t;
    for (const fn of S.anims) fn(t, dt);
    for (const b of S.beams) if (!b.fixed) { const a = b.a + Math.sin(t * .23 + b.k) * .5, r = 1.2 + Math.sin(t * .31 + b.k * 2) * 1.6; const d = new V3(Math.sin(a) * r, 0, Math.cos(a) * r).sub(b.from); b.m.quaternion.setFromUnitVectors(new V3(0, -1, 0), d.normalize()); }
    for (const h of S.haze) { h.position.x += h.userData.v * dt; if (h.position.x > 6) h.position.x = -6; if (h.position.x < -6) h.position.x = 6; h.material.rotation += dt * .02; }
    const p = S.dust.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) + dt * .07; if (y > 7) y = 0; p.setY(i, y); } p.needsUpdate = true;
    S.phones.material.opacity = .55 + Math.sin(t * 7) * .1 + (Math.random() < .03 ? .4 : 0);
    S.ltex.offset.x = (t * .02) % 1; S.pulse.intensity = 2 + Math.sin(t * 1.7) * 1.5;
    if (cam) { // slow cinematic drift; subject framed right-of-centre
      _p.set(1.7 + Math.sin(t * .07) * .45, 1.5 + Math.sin(t * .09) * .12, 3.0 + Math.cos(t * .05) * .25); _t.set(-1.2 + Math.sin(t * .06) * .15, 1.1, -.9);
      cam.position.copy(_p); cam.lookAt(_t);
    }
  }
  function dispose() {
    if (!S) return; const { scene, root, ctx } = S; scene.remove(root);
    for (const c of S.actors) { try { if (window.HK && HK.dispose && c.hm) HK.dispose(c); } catch (e) { } }
    root.traverse(o => { if ((o.isMesh || o.isInstancedMesh || o.isPoints) && o.geometry && !o.geometry._shared) o.geometry.dispose(); if (o.isLight && o.dispose) o.dispose(); if (o.isInstancedMesh) o.dispose(); });
    (ctx.disposeObj || (() => { }))(root);
    S.mats.forEach(m => m.dispose()); S.own.forEach(g => g.dispose()); S.ltex.dispose(); S.stex.dispose();
    S.beams.forEach(b => b.m.material.dispose());
    S.hidden.forEach(o => o.visible = true); scene.background = S.bg; scene.fog = S.fog; scene.environment = S.env;
    S = null;
  }
  return { ok: true, build, update, dispose, get built() { return !!S; } };
})();
