// ===== Fight FX: pooled particles (one Points mesh), impact flashes/shock rings (one instanced quad mesh),
// persistent canvas decals (one overlay mesh on the mat), camera shake, slow-motion and KO flash.
// No per-frame allocation: everything lives in typed arrays created in FX.init().
const FX = (() => {
  const T = window.THREE, NOP = () => {};
  if (!T) return { ok: false, init: NOP, update: NOP, impact: NOP, blood: NOP, dust: NOP, decal: NOP, feet: NOP, shake: NOP, slowmo: NOP, flash: NOP, ko: NOP, reset: NOP, dispose: NOP, timeScale: 1, gore: 1 };
  const LOW = (() => { try { return localStorage.getItem('mmaGfx') === 'lo'; } catch (e) { return false; } })();
  const NP = LOW ? 192 : 448, NR = 12, DS = LOW ? 256 : 512;
  const rnd = (a, b) => a + Math.random() * (b - a), cl = (x, a, b) => x < a ? a : x > b ? b : x;
  // particle kinds
  const SWEAT = 0, BLOOD = 1, DUST = 2, NODEC = 8;

  const PV = 'attribute vec4 aC; attribute float aS; uniform float uH; varying vec4 vC;\n' +
    'void main(){ vC = aC; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv;\n' +
    ' gl_PointSize = aC.a <= 0. ? 0. : max(2., aS * uH * projectionMatrix[1][1] / max(.05, -mv.z)); }';
  const PF = 'varying vec4 vC;\nvoid main(){ vec2 q = gl_PointCoord - .5; float d = length(q); if (d > .5) discard;\n' +
    ' float a = smoothstep(.5, .28, d) * vC.a; vec3 c = vC.rgb * (1. + .9 * smoothstep(.2, .0, length(q + vec2(.13, .13))));\n' +
    ' gl_FragColor = vec4(c, a);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}';
  const RV = 'attribute vec3 iPos; attribute vec4 iA; attribute vec3 iC; varying vec2 vP; varying vec4 vA; varying vec3 vC;\n' +
    'void main(){ vP = position.xy * 2.; vA = iA; vC = iC; float s = iA.y; vec4 mv;\n' +
    ' if (iA.z > 1.5) mv = viewMatrix * vec4(iPos + vec3(position.x * s, 0., -position.y * s), 1.);\n' +
    ' else { mv = viewMatrix * vec4(iPos, 1.); mv.xy += position.xy * s; mv.z += .3; }\n' +
    ' gl_Position = projectionMatrix * mv; }';
  const RF = 'varying vec2 vP; varying vec4 vA; varying vec3 vC;\nvoid main(){ float r = length(vP); if (r > 1.) discard; float t = vA.x, a;\n' +
    ' if (vA.z < .5) { float rr = 1. - pow(1. - t, 3.); a = exp(-pow((r - rr * .9) / (.05 + .12 * t), 2.)) * (1. - t) * (1. - t); }\n' +
    ' else if (vA.z < 1.5) { a = (exp(-r * r * 14.) * 1.6 + exp(-r * r * 3.) * .2 + (max(0., 1. - abs(vP.y) * 16.) * max(0., 1. - abs(vP.x)) + max(0., 1. - abs(vP.x) * 16.) * max(0., 1. - abs(vP.y))) * .55) * pow(1. - t, 2.); }\n' +
    ' else { float rr = 1. - pow(1. - t, 2.); a = exp(-pow((r - rr * .9) / (.08 + .16 * t), 2.)) * (1. - t); }\n' +
    ' gl_FragColor = vec4(vC * a * vA.w, 1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}';

  let S = null;
  const tmpV = new T.Vector2();

  function dispose() {
    if (!S) return;
    for (const o of [S.pts, S.rng, S.dec]) { if (!o) continue; o.parent && o.parent.remove(o); o.geometry.dispose(); o.material.dispose(); }
    S.tex && S.tex.dispose(); S.fl && S.fl.remove(); S = null;
  }
  // scene: fight scene; o: { renderer, host (element for the KO flash overlay), R (mat radius, 4.4), y (mat top, 0), square (bool: rope-ring tarp), cx, cz }
  function init(scene, o = {}) {
    dispose();
    const R = o.R || 4.4, y = o.y || 0;
    // --- particles ---
    const pg = new T.BufferGeometry(), P = new Float32Array(NP * 3), C = new Float32Array(NP * 4), Z = new Float32Array(NP);
    pg.setAttribute('position', new T.BufferAttribute(P, 3).setUsage(T.DynamicDrawUsage));
    pg.setAttribute('aC', new T.BufferAttribute(C, 4).setUsage(T.DynamicDrawUsage));
    pg.setAttribute('aS', new T.BufferAttribute(Z, 1).setUsage(T.DynamicDrawUsage));
    pg.setDrawRange(0, 0);
    const pm = new T.ShaderMaterial({ uniforms: { uH: { value: 400 } }, vertexShader: PV, fragmentShader: PF, transparent: true, depthWrite: false });
    const pts = new T.Points(pg, pm); pts.frustumCulled = false; pts.renderOrder = 10; scene.add(pts);
    // --- rings / flashes ---
    const base = new T.PlaneGeometry(1, 1), rg = new T.InstancedBufferGeometry();
    rg.index = base.index; rg.setAttribute('position', base.attributes.position); rg.setAttribute('uv', base.attributes.uv);
    const iP = new Float32Array(NR * 3), iA = new Float32Array(NR * 4), iC = new Float32Array(NR * 3);
    rg.setAttribute('iPos', new T.InstancedBufferAttribute(iP, 3).setUsage(T.DynamicDrawUsage));
    rg.setAttribute('iA', new T.InstancedBufferAttribute(iA, 4).setUsage(T.DynamicDrawUsage));
    rg.setAttribute('iC', new T.InstancedBufferAttribute(iC, 3).setUsage(T.DynamicDrawUsage));
    rg.instanceCount = NR;
    const rm = new T.ShaderMaterial({ vertexShader: RV, fragmentShader: RF, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
    const rng = new T.Mesh(rg, rm); rng.frustumCulled = false; rng.renderOrder = 11; scene.add(rng);
    // --- decal overlay: transparent canvas over the mat, accumulates for the whole fight ---
    const cv = document.createElement('canvas'); cv.width = cv.height = DS;
    const ctx = cv.getContext('2d'), tex = new T.CanvasTexture(cv); tex.encoding = T.sRGBEncoding; tex.anisotropy = 4;
    const dm = new T.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: .55, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const dec = new T.Mesh(o.square ? new T.PlaneGeometry(2 * R, 2 * R) : new T.CircleGeometry(R * .97, 40), dm);
    dec.rotation.x = -Math.PI / 2; dec.position.set(o.cx || 0, y + .003, o.cz || 0); dec.receiveShadow = true; dec.renderOrder = 1; scene.add(dec);
    // --- KO flash overlay (DOM, costs nothing on the GPU) ---
    let fl = null;
    if (o.host) { fl = document.createElement('div'); fl.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:4;background:#fff;opacity:0;mix-blend-mode:screen'; o.host.appendChild(fl); }
    S = { scene, r: o.renderer || null, R, y, cx: o.cx || 0, cz: o.cz || 0, sq: !!o.square,
      pts, P, C, Z, V: new Float32Array(NP * 3), L: new Float32Array(NP), M: new Float32Array(NP), K: new Uint8Array(NP), SZ: new Float32Array(NP), A: new Float32Array(NP), pn: 0, hi: 0,
      rng, iP, iA, iC, rl: new Float32Array(NR), rm: new Float32Array(NR), rs: new Float32Array(NR), rk: new Float32Array(NR), rn: 0,
      dec, cv, ctx, tex, dirty: false, dT: 0, fl, flk: 0, flc: '',
      tr: 0, st: 0, sm: 0, smd: 0, sms: 1, ts: 1, ft: [{ x: 0, z: 0, d: -1, s: 1 }, { x: 0, z: 0, d: -1, s: 1 }] };
    return api;
  }

  // ---------- particles ----------
  function spawn(kind, x, y, z, vx, vy, vz, size, life, r, g, b, a) {
    const i = S.pn; S.pn = (S.pn + 1) % NP; if (i + 1 > S.hi) S.hi = i + 1;
    const i3 = i * 3, i4 = i * 4;
    S.P[i3] = x; S.P[i3 + 1] = y; S.P[i3 + 2] = z; S.V[i3] = vx; S.V[i3 + 1] = vy; S.V[i3 + 2] = vz;
    S.L[i] = S.M[i] = life; S.K[i] = kind; S.SZ[i] = S.Z[i] = size; S.A[i] = a;
    S.C[i4] = r; S.C[i4 + 1] = g; S.C[i4 + 2] = b; S.C[i4 + 3] = a;
  }
  function ring(type, x, y, z, size, life, r, g, b, k) {
    const i = S.rn; S.rn = (S.rn + 1) % NR;
    S.iP[i * 3] = x; S.iP[i * 3 + 1] = y; S.iP[i * 3 + 2] = z;
    S.iC[i * 3] = r; S.iC[i * 3 + 1] = g; S.iC[i * 3 + 2] = b;
    S.iA[i * 4] = 0; S.iA[i * 4 + 1] = size; S.iA[i * 4 + 2] = type; S.iA[i * 4 + 3] = k;
    S.rl[i] = S.rm[i] = life;
  }
  // dir: number (+1/-1 along x, the fight axis) or a Vector3
  let dX = 1, dY = 0, dZ = 0;
  function setDir(dir) { if (typeof dir === 'number') { dX = dir || 1; dY = 0; dZ = 0; } else if (dir) { const l = Math.hypot(dir.x, dir.y, dir.z) || 1; dX = dir.x / l; dY = dir.y / l; dZ = dir.z / l; } else { dX = 1; dY = dZ = 0; } }

  // one landed strike. kind: 'head' | 'body' | 'leg' | 'ground'. power ~ .3 (jab) .55 (normal) 1 (big) 1.4 (KO). live=false (replay) writes no decals
  function impact(pos, dir, power = .55, kind = 'head', live = true) {
    if (!S) return; setDir(dir);
    const p = cl(power, 0, 1.6), big = p >= .9, x = pos.x, y = pos.y, z = pos.z, nd = live ? 0 : NODEC, lo = LOW ? .5 : 1;
    const ns = Math.round((kind === 'leg' ? 4 + 10 * p : 6 + 24 * p) * lo);
    for (let k = 0; k < ns; k++) {
      const sp = rnd(.8, 4.2) * p, gl = Math.random() < .2;
      spawn(SWEAT | nd, x, y, z, dX * sp + rnd(-.25, .25) * p * 3, dY * sp + rnd(-.2, 2.3), dZ * sp + rnd(-1.4, 1.4) * p,
        rnd(.012, .032), rnd(.35, .7), gl ? 1.7 : .7, gl ? 1.8 : .8, gl ? 1.9 : .95, rnd(.55, .85));
    }
    if (kind === 'body' || kind === 'ground' || kind === 'leg') { // sweat mist / chalk dust puff off the torso or mat
      const nd2 = Math.round((kind === 'body' ? 5 + 8 * p : 3 + 4 * p) * lo);
      for (let k = 0; k < nd2; k++) spawn(DUST | NODEC, x + rnd(-.06, .06), y + rnd(-.06, .06), z + rnd(-.08, .08), dX * rnd(.2, .9) * p + rnd(-.3, .3), rnd(-.1, .5), dZ * rnd(.2, .9) * p + rnd(-.3, .3),
        rnd(.07, .14), rnd(.45, .85), .85, .8, .72, .22);
    }
    if (kind === 'body') ring(0, x, y, z, .35 + .35 * p, .32, .9, .85, .75, .45 + .4 * p); // ripple through the torso
    if (kind === 'ground') { ring(2, x, S.y + .02, z, .7 + .5 * p, .5, .5, .45, .38, .5); }
    if (big) { ring(0, x, y, z, .3 + .25 * p, .22, 1, .85, .6, .45); ring(1, x, y, z, .08 + .06 * p, .05, 1.2, 1.1, .95, .5); } // brief hot core: contact stays readable
    else if (kind !== 'body') ring(0, x, y, z, .14 + .12 * p, .16, 1, .95, .85, .2);
    shake(big ? .28 * p : .08 * p);
  }
  // blood droplets from a cut (amt 0..1); they leave small spots where they land on the canvas
  function blood(pos, amt = .5, dir, live = true) {
    if (!S || !(api.gore > 0)) return; setDir(dir);
    const n = Math.round((3 + 9 * cl(amt, 0, 1)) * api.gore * (LOW ? .6 : 1)), nd = live ? 0 : NODEC;
    for (let k = 0; k < n; k++) { const sp = rnd(.5, 2); spawn(BLOOD | nd, pos.x, pos.y, pos.z, dX * sp + rnd(-.3, .3), rnd(0, 1.6) + dY * sp, dZ * sp + rnd(-.7, .7), rnd(.01, .022), rnd(.6, 1), .24, .012, .01, .95); }
  }
  // takedown / slam / KO fall: dust ring on the mat
  function dust(x, z, k = 1) {
    if (!S) return; const n = Math.round((4 + 8 * k) * (LOW ? .5 : 1));
    for (let i = 0; i < n; i++) { const a = rnd(0, 6.283); spawn(DUST | NODEC, x + Math.cos(a) * .2, S.y + .05, z + Math.sin(a) * .2, Math.cos(a) * rnd(.4, 1.2) * k, rnd(.05, .4), Math.sin(a) * rnd(.4, 1.2) * k, rnd(.1, .2), rnd(.6, 1.1), .8, .76, .68, .2); }
    ring(2, x, S.y + .02, z, .8 + .6 * k, .55, .45, .4, .34, .55);
  }

  // ---------- decals (canvas overlay) ----------
  // kind: 'blood' | 'smear' | 'sweat' | 'scuff' | 'foot'; a = angle (radians, world xz), s = scale
  function decal(x, z, kind = 'blood', a = 0, s = 1) {
    if (!S) return;
    const ppm = DS / (2 * S.R), u = (x - S.cx) * ppm + DS / 2, v = (z - S.cz) * ppm + DS / 2, c = S.ctx;
    const rr = (S.sq ? DS / 2 : DS / 2 * .97) - 2; if (!S.sq && Math.hypot(u - DS / 2, v - DS / 2) > rr) return; if (S.sq && (u < 0 || v < 0 || u > DS || v > DS)) return;
    c.save(); c.translate(u, v); c.rotate(a);
    if (kind === 'blood') {
      if (!(api.gore > 0)) { c.restore(); return; }
      const r0 = ppm * rnd(.012, .028) * s;
      c.fillStyle = `rgba(${78 + Math.random() * 25 | 0},10,10,${.45 + Math.random() * .2})`; c.beginPath(); c.ellipse(0, 0, r0 * rnd(1, 1.5), r0, 0, 0, 7); c.fill();
      for (let k = 0; k < 3; k++) { const d = r0 * rnd(1.6, 3.2); c.beginPath(); c.arc(d, rnd(-r0, r0), r0 * rnd(.15, .35), 0, 7); c.fill(); }
    } else if (kind === 'smear') {
      if (!(api.gore > 0)) { c.restore(); return; }
      const g = c.createLinearGradient(-ppm * .15 * s, 0, ppm * .15 * s, 0); g.addColorStop(0, 'rgba(90,12,10,0)'); g.addColorStop(.3, 'rgba(90,12,10,.28)'); g.addColorStop(1, 'rgba(90,12,10,0)');
      c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, ppm * .15 * s, ppm * .025 * s, 0, 0, 7); c.fill();
    } else if (kind === 'sweat') {
      c.fillStyle = `rgba(70,62,52,${.05 + Math.random() * .04})`; c.beginPath(); c.ellipse(0, 0, ppm * rnd(.02, .05) * s, ppm * rnd(.015, .035) * s, 0, 0, 7); c.fill();
    } else if (kind === 'scuff') {
      c.strokeStyle = `rgba(55,50,45,${.05 + Math.random() * .05})`; c.lineCap = 'round'; c.lineWidth = ppm * rnd(.02, .05) * s;
      const R0 = ppm * rnd(.15, .4); c.beginPath(); c.arc(0, R0, R0, -1.57 - .35, -1.57 + .35); c.stroke();
    } else { // foot: sole + heel, pointing along +x of the rotated frame
      c.fillStyle = `rgba(60,54,48,${.035 + Math.random() * .03})`;
      c.beginPath(); c.ellipse(ppm * .04 * s, 0, ppm * .085 * s, ppm * .042 * s, 0, 0, 7); c.fill();
      c.beginPath(); c.ellipse(-ppm * .09 * s, 0, ppm * .04 * s, ppm * .033 * s, 0, 0, 7); c.fill();
    }
    c.restore(); S.dirty = true;
  }
  // feed each fighter's root position every frame: lays footprints as they move and scuffs on sharp pivots
  function feet(i, x, z, face) {
    if (!S) return; const f = S.ft[i]; if (!f) return;
    if (f.d < 0) { f.x = x; f.z = z; f.d = 0; return; }
    const dx = x - f.x, dz = z - f.z, d = Math.hypot(dx, dz);
    if (d < .02) return;
    f.d += d; f.x = x; f.z = z;
    if (d > .9) { f.d = 0; return; } // teleport / reset, not a step
    if (f.d > .3) {
      f.d = 0; f.s = -f.s; const a = face != null ? face : Math.atan2(dz, dx), px = -Math.sin(a), pz = Math.cos(a), o = .11 * f.s;
      decal(x + px * o, z + pz * o, 'foot', a + rnd(-.35, .35));
      if (d > .06 || Math.random() < .25) decal(x + px * o, z + pz * o, 'scuff', rnd(0, 6.28));
    }
  }

  // ---------- camera / time ----------
  function shake(k) { if (S) S.tr = Math.min(1, S.tr + k); }
  // slow-motion: time scale drops to `scale` and eases back to 1 over the last 40% of `dur` (real seconds)
  function slowmo(dur = 1.4, scale = .3) { if (!S) return; S.sm = S.smd = dur; S.sms = scale; }
  function flash(k = .6, color = '#fff') { if (!S || !S.fl) return; S.flk = Math.max(S.flk, k); if (color !== S.flc) { S.flc = color; S.fl.style.background = color; } }
  function ko(pos, dir) {
    if (!S) return;
    impact(pos, dir, 1.5, 'head', true);
    ring(0, pos.x, pos.y, pos.z, 1.6, .5, 1, .9, .7, .8); ring(1, pos.x, pos.y, pos.z, 1.1, .3, 3, 2.7, 2.2, 1.2);
    shake(1); slowmo(1.6, .25); flash(.55);
  }

  // dt: game time step (already slowed by hit-stop / slow-mo); cam: fight camera, AFTER the game positioned and aimed it; rdt: real time step
  function update(dt, cam, rdt = dt) {
    if (!S) return;
    // particles
    const P = S.P, V = S.V, C = S.C, Z = S.Z, fy = S.y + .01;
    let hi = 0;
    for (let i = 0; i < S.hi; i++) {
      if (S.L[i] <= 0) continue;
      const i3 = i * 3, k = S.K[i] & 7, l = (S.L[i] -= dt);
      if (l <= 0) { C[i * 4 + 3] = 0; continue; }
      hi = i + 1;
      const f = l / S.M[i];
      if (k === DUST) {
        const dr = Math.max(0, 1 - dt * 3); V[i3] *= dr; V[i3 + 1] = V[i3 + 1] * dr + .25 * dt; V[i3 + 2] *= dr;
        Z[i] = S.SZ[i] * (1 + (1 - f) * 2.2); C[i * 4 + 3] = S.A[i] * f * Math.min(1, (1 - f) * 8);
      } else {
        V[i3 + 1] -= 9.5 * dt; const dr = Math.max(0, 1 - dt * .6); V[i3] *= dr; V[i3 + 2] *= dr;
        C[i * 4 + 3] = S.A[i] * Math.min(1, f * 4);
      }
      P[i3] += V[i3] * dt; P[i3 + 1] += V[i3 + 1] * dt; P[i3 + 2] += V[i3 + 2] * dt;
      if (P[i3 + 1] < fy && k !== DUST) { // landed on the mat
        if (!(S.K[i] & NODEC)) { if (k === BLOOD) decal(P[i3], P[i3 + 2], 'blood', rnd(0, 6.28), .8 + Math.hypot(V[i3], V[i3 + 2]) * .25); else if (Math.random() < .3) decal(P[i3], P[i3 + 2], 'sweat', rnd(0, 6.28)); }
        S.L[i] = 0; C[i * 4 + 3] = 0;
      }
    }
    S.hi = hi; if (S.pn > hi && hi === 0) S.pn = 0;
    const g = S.pts.geometry; g.setDrawRange(0, hi);
    if (hi) { g.attributes.position.needsUpdate = true; g.attributes.aC.needsUpdate = true; g.attributes.aS.needsUpdate = true; }
    if (S.r) { S.r.getDrawingBufferSize(tmpV); S.pts.material.uniforms.uH.value = tmpV.y * .5; }
    // rings
    let ra = false;
    for (let i = 0; i < NR; i++) {
      if (S.rl[i] <= 0) continue; ra = true;
      S.rl[i] -= dt; if (S.rl[i] <= 0) { S.iA[i * 4 + 1] = 0; S.iA[i * 4 + 3] = 0; } else S.iA[i * 4] = 1 - S.rl[i] / S.rm[i];
    }
    if (ra) { const rg = S.rng.geometry; rg.attributes.iPos.needsUpdate = true; rg.attributes.iA.needsUpdate = true; rg.attributes.iC.needsUpdate = true; }
    S.rng.visible = ra; S.pts.visible = hi > 0;
    // decal upload, throttled (a 512² texture upload at most ~4x a second)
    S.dT += rdt; if (S.dirty && S.dT > .25) { S.tex.needsUpdate = true; S.dirty = false; S.dT = 0; }
    // slow-mo (real time)
    if (S.sm > 0) { S.sm = Math.max(0, S.sm - rdt); const p = 1 - S.sm / S.smd, e = p < .6 ? 0 : (p - .6) / .4; S.ts = S.sms + (1 - S.sms) * e * e * (3 - 2 * e); } else S.ts = 1;
    // camera shake: trauma² drives rotational noise (the game re-aims the camera every frame, so nothing accumulates)
    S.st += rdt;
    if (S.tr > 0 && cam) {
      const a = S.tr * S.tr, t = S.st;
      cam.rotateY(a * .03 * (Math.sin(t * 37.3) + .5 * Math.sin(t * 61.1 + 1.3)));
      cam.rotateX(a * .025 * (Math.sin(t * 43.7 + 2.1) + .5 * Math.sin(t * 71.9)));
      cam.rotateZ(a * .02 * Math.sin(t * 29.3 + .7));
      S.tr = Math.max(0, S.tr - rdt * 1.5);
    }
    // KO flash overlay
    if (S.fl && (S.flk > 0 || S.flo)) { S.flk = Math.max(0, S.flk - rdt * 2.2); S.fl.style.opacity = S.flk.toFixed(3); S.flo = S.flk > 0; }
  }
  function reset() {
    if (!S) return;
    S.L.fill(0); S.C.fill(0); S.hi = S.pn = 0; S.pts.geometry.setDrawRange(0, 0);
    S.rl.fill(0); S.iA.fill(0); S.rng.geometry.attributes.iA.needsUpdate = true;
    S.ctx.clearRect(0, 0, DS, DS); S.tex.needsUpdate = true; S.dirty = false;
    S.tr = 0; S.sm = 0; S.ts = 1; S.flk = 0; if (S.fl) S.fl.style.opacity = 0;
    for (const f of S.ft) { f.d = -1; f.s = 1; }
  }

  const api = { ok: true, LOW, init, update, impact, blood, dust, decal, feet, shake, slowmo, flash, ko, reset, dispose, gore: 1,
    get timeScale() { return S ? S.ts : 1; }, get active() { return !!S; }, _s: () => S };
  return api;
})();
window.FX = FX;
