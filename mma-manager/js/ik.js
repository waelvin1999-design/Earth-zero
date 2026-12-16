// ===== Inverse kinematics post-pass for the fight view =====
// Runs after poses are applied (and after HK.syncAll retargets them onto the skinned skeleton):
//   1. foot planting: two-bone leg IK keeps planted feet fixed on the canvas (no slide/sink/float), knee pole
//      from the posed knee, foot rotated flat to the floor (rear heel slightly up in a fighting stance), small
//      procedural re-steps when the fighter moves. Released for the kicking leg, spins, jumps and ground work.
//   2. strike reach: during punches / kicks / knees the striking limb blends towards the opponent's head, body
//      or lead leg around impact, clamped to the limb's max reach (out of range = full extension, never stretch).
//   3. head look-at towards the opponent's head (skipped in LOWGFX).
// API: IK.apply(charA, charB, v, dt)  v = fight view ({ tp: [pose, pose] }, POSES objects or names); pass null
//      (replay / ring walk) to release everything and restore the feet. IK.enabled toggles the pass.
//      IK.reset(c) drops a character's IK state. IK.stats = { ms } last frame cost.
//      Optional strike control on v (from the 3D strike choreography): v.ikw[i] = reach weight 0..1 (overrides the
//      built-in timing), v.ikt[i] = world target (Vector3, e.g. a guard glove on a blocked shot or the spot a slipped
//      head left), v.ikr[i] = its contact radius. After apply, c._ik.gap = limb surface distance to its target (m).
// Allocation-free per frame: all vectors / quaternions are module scratch, per-character state built once.
const IK = (() => {
  const T = window.THREE;
  const kit = { enabled: true, lite: false, stats: { ms: 0 }, apply() {}, reset() {} };
  if (!T) return kit;
  try { kit.lite = window.LOWGFX === true || localStorage.getItem('mmaGfx') === 'lo'; } catch (e) { }
  const V = () => new T.Vector3(), Q = () => new T.Quaternion();
  const vG = V(), vA = V(), vB = V(), vC = V(), vT = V(), vU = V(), vN = V(), vK = V(), v1 = V(), v2 = V(), vS = V(), vP = V(), vF = V(), vE = V();
  const qA = Q(), qB = Q(), qP = Q(), qD = Q(), qY = Q(), qX = Q(), qF = Q();
  const UP = new T.Vector3(0, 1, 0), XA = new T.Vector3(1, 0, 0), ZF = new T.Vector3(0, 0, 1);
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const wq = (o, out) => { o.matrixWorld.decompose(vS, out, vP); return out; }; // world quaternion (scale-safe)
  const wp = (o, out) => out.setFromMatrixPosition(o.matrixWorld);
  const upd = o => { o.updateMatrix(); o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); };

  // pose classes
  const GROUND = new Set(['bottom', 'top', 'gnpUp', 'gnpDn', 'subTop', 'ko', 'shoot', 'sprawl']);
  const SPIN = new Set(['sbk', 'shk', 'sbf']);
  const STANCE = new Set(['guard', 'jab', 'cross', 'hook', 'upper', 'hit', 'slip', 'knee', 'head', 'leg', 'body']); // rear heel up
  // strike -> limb ('lA','rA' arm, 'rL' leg, 'rN' knee) and zone, contact radius on the target
  const STRIKE = { jab: ['lA', 'head'], cross: ['rA', 'head'], hook: ['lA', 'head'], upper: ['rA', 'head'], sbf: ['rA', 'head'], gnpDn: ['rA', 'head'],
    head: ['rL', 'head'], shk: ['rL', 'head'], body: ['rL', 'body'], sbk: ['rL', 'body'], leg: ['rL', 'leg'], knee: ['rN', 'body'] };
  const RAD = { head: .1, body: .14, leg: .075 };
  let PN = null;
  const pname = p => { if (!p) return 'guard'; if (typeof p === 'string') return p; if (!PN && window.POSES) PN = new Map(Object.entries(POSES).map(([k, x]) => [x, k])); return (PN && PN.get(p)) || 'guard'; };

  // ---- rig adapter: HK skinned skeleton if present, else the procedural proxy rig ----
  function rig(c) {
    if (c._ik) return c._ik;
    const H = window.HUMAN, hm = c.hm, st = { hk: !!hm, f: [null, null], pose: '', tp: 0, sw: 0, limb: null, zone: 'head', off: false };
    if (hm) {
      const B = hm.bones, I = n => B[H.bones.indexOf(n)], hp = n => H.head[H.bones.indexOf(n)];
      st.up = hm.parts[0]; // body SkinnedMesh: parent of the bone tree
      st.head = I('head'); st.chest = I('spine_03'); st.spine = I('spine_02'); st.oppLeg = [I('thigh_l'), I('calf_l')];
      st.headOff = new T.Vector3(0, .1, .03);
      for (const [k, s] of [[0, 'l'], [1, 'r']]) {
        const fb = hp('foot_' + s), bb = hp('ball_' + s);
        st.f[k] = { b1: I('thigh_' + s), b2: I('calf_' + s), ft: I('foot_' + s), end: I('foot_' + s).position, ballOff: new T.Vector3(bb[0] - fb[0], bb[1] - fb[1], bb[2] - fb[2]), ballY: bb[1], hasFoot: true };
        st['a' + k] = { b1: I('upperarm_' + s), b2: I('lowerarm_' + s), end: I('hand_' + s).position.clone().multiplyScalar(1.35) };
        st['k' + k] = { end: I('foot_' + s).position.clone().multiplyScalar(.8) };
      }
    } else {
      const J = c.J; st.up = c.root; st.head = J.head; st.chest = J.chest; st.spine = J.spine; st.oppLeg = [J.lH, J.lK]; st.headOff = new T.Vector3(0, .11, 0);
      for (const [k, s] of [[0, 'l'], [1, 'r']]) {
        st.f[k] = { b1: J[s + 'H'], b2: J[s + 'K'], ft: null, end: new T.Vector3(0, -.43, 0), ballOff: new T.Vector3(0, 0, 0), ballY: .053, hasFoot: false };
        st['a' + k] = { b1: J[s + 'S'], b2: J[s + 'E'], end: new T.Vector3(0, -.27 * 1.3, 0) };
        st['k' + k] = { end: new T.Vector3(0, -.43 * .8, 0) };
      }
    }
    for (const f of st.f) Object.assign(f, { w: 0, state: 0, bx: 0, bz: 0, yaw: 0, pitch: 0, sx: 0, sz: 0, syaw: 0, tx: 0, tz: 0, tyaw: 0, sp: 1 });
    return (c._ik = st);
  }
  const vPo = new T.Vector3();
  const scl = (c, st) => st.hk ? c.root.scale.x * c.hm.hk.scale.x : c.root.scale.x; // world size of one local unit

  // ---- two-bone solver: moves b2-local point `end` towards world `t` (clamped to reach), bend plane from current knee/elbow + pole
  function solve2(b1, b2, end, t, pole, pw = .04) {
    wp(b1, vA); wp(b2, vB); vC.copy(end).applyMatrix4(b2.matrixWorld);
    const l1 = vA.distanceTo(vB), l2 = vB.distanceTo(vC);
    vU.subVectors(t, vA); let d = vU.length(); if (d < 1e-5) return; vU.divideScalar(d);
    d = clamp(d, Math.abs(l1 - l2) + 1e-3, (l1 + l2) * .995);
    vN.subVectors(vB, vA); vN.addScaledVector(vU, -vN.dot(vU));
    if (pole) { v1.copy(pole).addScaledVector(vU, -pole.dot(vU)); vN.addScaledVector(v1, pw); }
    if (vN.lengthSq() < 1e-10) return; vN.normalize();
    const ca = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca);
    vK.copy(vA).addScaledVector(vU, l1 * ca).addScaledVector(vN, l1 * sa); // new mid joint
    // upper bone
    v1.subVectors(vB, vA).normalize(); v2.subVectors(vK, vA).normalize(); qD.setFromUnitVectors(v1, v2);
    wq(b1.parent, qP); wq(b1, qA); qA.premultiply(qD); b1.quaternion.copy(qP.invert()).multiply(qA); upd(b1); upd(b2);
    // lower bone
    vC.copy(end).applyMatrix4(b2.matrixWorld); wp(b2, vB);
    vT.copy(vA).addScaledVector(vU, d);
    v1.subVectors(vC, vB).normalize(); v2.subVectors(vT, vB).normalize(); qD.setFromUnitVectors(v1, v2);
    wq(b1, qP); wq(b2, qB); qB.premultiply(qD); b2.quaternion.copy(qP.invert()).multiply(qB); upd(b2);
  }
  // flat-foot world orientation: heading yaw, heel pitch (rotation about the ball)
  const footQ = (yaw, pitch, out) => out.setFromAxisAngle(UP, yaw).multiply(qX.setFromAxisAngle(XA, pitch));

  function legs(c, st, name, dt, o) {
    const S = scl(c, st), ground = GROUND.has(name), spin = SPIN.has(name), sk = STRIKE[name], kickLeg = sk && (sk[0] === 'rL' || sk[0] === 'rN') ? 1 : -1;
    const ry = c.root.rotation.y;
    // body velocity (smoothed) -> feet step to where the body is going, not where it was (step-in jabs, drag-steps, circling)
    const rx = c.root.position.x, rz = c.root.position.z;
    if (st.vx == null || dt <= 0 || dt > .2) { st.vx = 0; st.vz = 0; } else { const k = Math.min(1, dt * 14); st.vx += ((rx - st.px) / dt - st.vx) * k; st.vz += ((rz - st.pz) / dt - st.vz) * k; }
    st.px = rx; st.pz = rz; const spd = Math.hypot(st.vx, st.vz), lead = Math.min(.2, .34 / Math.max(.5, spd) * .3 + .08);
    let shx = st.vx * lead, shz = st.vz * lead; const sl = Math.hypot(shx, shz); if (sl > .32) { shx *= .32 / sl; shz *= .32 / sl; }
    for (let k = 0; k < 2; k++) {
      const f = st.f[k];
      if (f.ft) f.ft.quaternion.identity(), upd(f.ft);
      wp(f.b2, vF); vE.copy(f.end).applyMatrix4(f.b2.matrixWorld); // FK ankle
      // FK heading
      if (f.hasFoot) { wq(f.b2, qF); v1.copy(ZF).applyQuaternion(qF); } else v1.set(Math.sin(ry), 0, Math.cos(ry));
      const fyaw = v1.x * v1.x + v1.z * v1.z > .04 ? Math.atan2(v1.x, v1.z) : ry;
      const floorA = (f.hasFoot ? -f.ballOff.y + f.ballY : f.ballY) * S; // flat ankle height (world)
      const ok = !o.off && !ground && !spin && k !== kickLeg && vE.y < floorA + .14;
      const pitchT = k === 1 && STANCE.has(name) ? .28 : 0;
      // natural ball spot under the FK ankle
      footQ(fyaw, 0, qY); v2.copy(f.ballOff).multiplyScalar(S).applyQuaternion(qY);
      const nx = vE.x + v2.x + shx, nz = vE.z + v2.z + shz;
      if (ok) {
        if (f.w < .01) { f.bx = nx; f.bz = nz; f.yaw = fyaw; f.state = 1; f.pitch = pitchT; }
        f.w = Math.min(1, f.w + dt * 9);
      } else f.w = Math.max(0, f.w - dt * 16);
      f.pitch += (pitchT - f.pitch) * Math.min(1, dt * 8);
      if (f.w <= 0) { // released: only keep the foot out of the canvas
        if (!o.off && vE.y < floorA) { vT.copy(vE); vT.y = floorA; solve2(f.b1, f.b2, f.end, vT, null); }
        f.state = 0; continue;
      }
      // re-step when the body has moved away from the plant (or the leg would over-extend)
      wp(f.b1, vA); const drift = Math.hypot(nx - f.bx, nz - f.bz), dy = Math.abs(((f.yaw - fyaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      const other = st.f[1 - k];
      if (f.state === 1 && (drift > .11 || dy > .32 || (vA.distanceTo(vE) > 0 && Math.hypot(nx - f.bx, vA.y - floorA, nz - f.bz) > vA.distanceTo(vF) + vF.distanceTo(vE) * .98)) && (other.state !== 2 || drift > .14 || (spd > .8 && other.sp > .45))) {
        f.state = 2; f.sp = 0; f.sx = f.bx; f.sz = f.bz; f.syaw = f.yaw;
      }
      let lift = 0;
      if (f.state === 2) {
        f.sp = Math.min(1, f.sp + dt / (spd > 1 || drift > .25 ? .085 : .14)); const p = sstep(0, 1, f.sp);
        f.bx = f.sx + (nx - f.sx) * p; f.bz = f.sz + (nz - f.sz) * p; f.yaw = f.syaw + (((fyaw - f.syaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * p;
        lift = Math.sin(Math.PI * f.sp) * .06; if (f.sp >= 1) f.state = 1;
      } else if (o.pivot && k !== kickLeg) f.yaw += (((fyaw - f.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 10); // support foot pivots on kicks
      // ankle target from the planted ball
      footQ(f.yaw, f.pitch, qY);
      vT.copy(f.ballOff).multiplyScalar(-S).applyQuaternion(qY); vT.x += f.bx; vT.z += f.bz; vT.y += f.ballY * S + lift;
      vT.lerp(vE, 1 - f.w);
      vPo.set(Math.sin(f.yaw), 0, Math.cos(f.yaw)); solve2(f.b1, f.b2, f.end, vT, vPo, .35); // knee tracks over the toes
      if (f.ft) { // foot flat on the floor
        wq(f.ft, qF); qF.slerp(qY, f.w); wq(f.b2, qP); f.ft.quaternion.copy(qP.invert()).multiply(qF); upd(f.ft);
      }
    }
  }

  // target point on the opponent for a zone, written to out; returns contact radius
  function target(oc, ost, zone, out) {
    if (zone === 'head') out.copy(ost.headOff).applyMatrix4(ost.head.matrixWorld);
    else if (zone === 'body') wp(ost.spine, out).lerp(wp(ost.chest, vP), .35);
    else wp(ost.oppLeg[0], out).lerp(wp(ost.oppLeg[1], vP), .5); // mid-thigh
    return RAD[zone];
  }
  function reach(c, st, oc, ost, name, dt, o) {
    const sk = STRIKE[name];
    if (sk && !o.off) { if (st.limb !== sk[0] || st.pose !== name) { st.limb = sk[0]; st.zone = sk[1]; } st.sw = o.w != null ? o.w : sstep(.03, .12, st.tp) * (o.miss ? .35 : 1); }
    else st.sw *= Math.exp(-dt * 12);
    if (!st.limb || st.sw < .01) { if (st.sw < .01) st.limb = null; st.gap = 9; return; }
    const L = st.limb, side = L[0] === 'l' ? 0 : 1;
    let rad; if (o.tgt) { vT.copy(o.tgt); rad = o.rad || .06; } else rad = target(oc, ost, st.zone, vT);
    vG.copy(vT); const r0 = rad;
    if (L[1] === 'A') {
      const a = st['a' + side]; wp(a.b1, vA); vE.copy(a.end).applyMatrix4(a.b2.matrixWorld);
      vU.subVectors(vT, vA).normalize(); vT.addScaledVector(vU, -rad);
      // don't wrench the arm far off its strike line
      v1.subVectors(vE, vA).normalize(); const w = st.sw * sstep(-.2, .45, v1.dot(vU));
      vT.lerp(vE, 1 - w); solve2(a.b1, a.b2, a.end, vT, null);
      st.gap = v1.copy(a.end).applyMatrix4(a.b2.matrixWorld).distanceTo(vG) - r0;
    } else {
      const f = st.f[side], kk = st['k' + side];
      if (L[1] === 'N') { // knee: aim the thigh so the knee drives into the target
        wp(f.b1, vA); wp(f.b2, vB); vU.subVectors(vT, vA); const d = vU.length(); vU.normalize(); vT.addScaledVector(vU, -rad);
        v1.subVectors(vB, vA).normalize(); v2.copy(vU); const w = st.sw * sstep(-.2, .5, v1.dot(v2)) * (d < .75 ? 1 : .5);
        v2.lerp(v1, 1 - w).normalize(); qD.setFromUnitVectors(v1, v2); wq(f.b1.parent, qP); wq(f.b1, qA); qA.premultiply(qD); f.b1.quaternion.copy(qP.invert()).multiply(qA); upd(f.b1); upd(f.b2);
        st.gap = wp(f.b2, v1).distanceTo(vG) - r0 - .05;
      } else {
        wp(f.b1, vA); vE.copy(kk.end).applyMatrix4(f.b2.matrixWorld);
        vU.subVectors(vT, vA).normalize(); vT.addScaledVector(vU, -rad);
        v1.subVectors(vE, vA).normalize(); const w = o.w != null ? st.sw : st.sw * sstep(-.1, .5, v1.dot(vU)); // choreographed kicks: trust the caller's timing
        vT.lerp(vE, 1 - w); solve2(f.b1, f.b2, kk.end, vT, null);
        st.gap = v1.copy(kk.end).applyMatrix4(f.b2.matrixWorld).distanceTo(vG) - r0 - .045;
      }
      if (f.ft) upd(f.ft);
    }
  }
  function look(c, st, oc, ost, name, dt) {
    const want = !GROUND.has(name) && !SPIN.has(name) && name !== 'hit' && name !== 'win' && name !== 'sad' ? .55 : 0;
    st.lw = (st.lw || 0) + (want - (st.lw || 0)) * Math.min(1, dt * 6);
    if (st.lw < .01) return;
    wq(st.head, qA); v1.copy(ZF).applyQuaternion(qA);
    wp(st.head, vA); vT.copy(ost.headOff).applyMatrix4(ost.head.matrixWorld); v2.subVectors(vT, vA).normalize();
    const ang = Math.acos(clamp(v1.dot(v2), -1, 1)); if (ang < 1e-3) return;
    const lim = Math.min(ang, .5) / ang * st.lw; v2.lerp(v1, 1 - lim).normalize();
    qD.setFromUnitVectors(v1, v2); qA.premultiply(qD); wq(st.head.parent, qP); st.head.quaternion.copy(qP.invert()).multiply(qA); upd(st.head);
  }

  const OPT = { off: false, pivot: false, miss: false, fwd: V(), w: null, tgt: null, rad: 0 };
  function release(c) { const st = c && c._ik; if (!st) return; for (const f of st.f) { f.w = 0; f.state = 0; if (f.ft) f.ft.quaternion.identity(); } st.sw = 0; st.limb = null; st.lw = 0; }
  kit.reset = c => { release(c); if (c) c._ik = null; };
  kit.apply = function (cA, cB, v, dt) {
    if (!cA || !cB) return;
    if (!kit.enabled || !v) { if (cA._ik) release(cA); if (cB._ik) release(cB); return; }
    const t0 = performance.now(); dt = Math.min(dt || 0, .1);
    const C = [cA, cB], S = [rig(cA), rig(cB)];
    for (let i = 0; i < 2; i++) { if (S[i].hk) { C[i].root.updateMatrixWorld(false); S[i].up.updateMatrixWorld(true); } else C[i].root.updateMatrixWorld(true); }
    const N0 = pname(v.tp && v.tp[0]), N1 = pname(v.tp && v.tp[1]), NM = [N0, N1];
    for (let i = 0; i < 2; i++) { const st = S[i]; if (st.pose !== NM[i]) { st.pose = NM[i]; st.tp = 0; } else st.tp += dt; }
    for (let i = 0; i < 2; i++) {
      const c = C[i], st = S[i], nm = NM[i], sk = STRIKE[nm];
      OPT.off = false; OPT.pivot = !!sk && (sk[0] === 'rL' || sk[0] === 'rN'); OPT.miss = NM[1 - i] === 'slip';
      wp(C[1 - i].root, vP); wp(c.root, OPT.fwd); OPT.fwd.subVectors(vP, OPT.fwd); OPT.fwd.y = 0; if (OPT.fwd.lengthSq() < 1e-6) OPT.fwd.set(1, 0, 0); OPT.fwd.normalize();
      legs(c, st, nm, dt, OPT);
    }
    for (let i = 0; i < 2; i++) { OPT.off = false; OPT.miss = NM[1 - i] === 'slip'; OPT.w = v.ikw ? v.ikw[i] : null; OPT.tgt = v.ikt ? v.ikt[i] : null; OPT.rad = v.ikr ? v.ikr[i] : 0;
      reach(C[i], S[i], C[1 - i], S[1 - i], NM[i], dt, OPT); }
    OPT.w = OPT.tgt = null;
    if (!kit.lite) for (let i = 0; i < 2; i++) look(C[i], S[i], C[1 - i], S[1 - i], NM[i], dt);
    kit.stats.ms = performance.now() - t0;
  };
  return kit;
})();
window.IK = IK;
