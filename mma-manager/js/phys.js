// ===== Physics ragdolls for knockouts / knockdowns (Jolt Physics, MIT: js/vendor/jolt/) =====
// Lazy: the 3 MB Jolt wasm-compat build is only injected + compiled on PHYS.init() (first fight), never for menus.
// Works only on the realistic HK skeleton (c.hm); every call returns false when Jolt is missing/failed/loading,
// LOWGFX is on, or the character has no HK body, so the caller keeps its existing KO pose animation.
//   PHYS.init({arena:'cage'|'ring'}) -> Promise<bool>   start loading (idempotent) and set the arena walls
//   PHYS.ready()                                      true once Jolt is up
//   PHYS.track(chars)                                 optional: sample bone motion so ragdolls inherit velocity
//   PHYS.ragdoll(c, dir, strength, o)                 limp ragdoll from the pose on screen + impulse (dir: {x,y,z})
//   PHYS.recover(c, ms)                               knockdown: wait to settle, then blend back to animation, then clear
//   PHYS.step(dt, now)                                after HK.syncAll, before render: simulate + drive bones
//   PHYS.show(now)                                    instead of step() during the KO replay: replays recorded ragdoll frames
//   PHYS.has(c) / PHYS.clear(c) / PHYS.reset() / PHYS.dispose()
const PHYS = (() => {
  const T = window.THREE;
  const SRC = (() => { try { const s = document.currentScript && document.currentScript.src; if (s) return s.replace(/phys\.js(\?.*)?$/, 'vendor/jolt/jolt-physics.wasm-compat.js'); } catch (e) {} return 'js/vendor/jolt/jolt-physics.wasm-compat.js'; })();
  const LO = () => window.LOWGFX === true || (() => { try { return localStorage.getItem('mmaGfx') === 'lo'; } catch (e) { return false; } })();
  const no = () => false;
  if (!T) return { init: () => Promise.resolve(false), ready: no, track: no, ragdoll: no, recover: no, step: no, show: no, has: no, clear: no, reset: no, dispose: no };
  const H = window.HUMAN;
  const S = { J: null, load: null, failed: false, jolt: null, ps: null, bi: null, gft: null, statics: [], arena: null, rags: [], acc: 0, clock: 0, gid: 1, tracked: [], ms: 0, dbg: null };
  const HZ = 1 / 60, MAXSUB = 3;

  // ---- ragdoll layout (model space of HUMAN, bind pose has identity bone rotations) ----
  // part: primary bone, parent part, shape {cap:[toBone|point, radius]} | {box:[half, centre]}, joint
  const PARTS = [
    { n: 'pelvis', b: 'pelvis', box: [[.13, .085, .1], [0, -.02, 0]] },
    { n: 'abd', b: 'spine_01', p: 'pelvis', box: [[.12, .07, .09], [0, .065, .02]], j: { st: [.45, .3, .3], tw: [0, 1, 0], pl: [0, 0, 1], tilt: [0, 0, 0], fr: 6 } },
    { n: 'chest', b: 'spine_03', p: 'abd', box: [[.15, .155, .1], [0, .17, .03]], j: { st: [.45, .3, .3], tw: [0, 1, 0], pl: [0, 0, 1], fr: 6 } },
    { n: 'head', b: 'neck_01', p: 'chest', cap: [[0, .25, .03], .095, [0, .055, 0]], j: { st: [.7, .45, .9], tw: [0, 1, 0], pl: [0, 0, 1], tilt: [.15, 0, 0], fr: 1.2 } },
    ...['l', 'r'].flatMap(s => [
      { n: 'ua' + s, b: 'upperarm_' + s, p: 'chest', cap: ['lowerarm_' + s, .05], j: { st: [1.45, 1.25, 1.0], pl: [0, 0, 1], fr: 1 } },
      { n: 'la' + s, b: 'lowerarm_' + s, p: 'ua' + s, cap: ['middle_01_' + s, .045], j: { hinge: 'elbow', lim: [-.75, 1.9], fr: .4 } },
      { n: 'th' + s, b: 'thigh_' + s, p: 'pelvis', cap: ['calf_' + s, .07], j: { st: [1.1, .55, .5], pl: [0, 0, 1], tilt: [-.5, 0, 0], fr: 4 } },
      { n: 'ca' + s, b: 'calf_' + s, p: 'th' + s, cap: ['foot_' + s, .052], j: { hinge: 'knee', lim: [-.1, 2.45], fr: 1.5 } },
      { n: 'ft' + s, b: 'foot_' + s, p: 'ca' + s, box: [[.045, .033, .11], [0, -.038, .055]], j: { st: [.55, .3, .25], tw: [0, -.45, 1], pl: [0, 1, 0], fr: .8 } },
    ]),
  ];
  const PI_ = {}; PARTS.forEach((p, i) => PI_[p.n] = i);
  const NOCOL = [['pelvis', 'abd'], ['abd', 'chest'], ['pelvis', 'chest'], ['chest', 'head'], ['pelvis', 'thl'], ['pelvis', 'thr'], ['abd', 'thl'], ['abd', 'thr'],
    ...['l', 'r'].flatMap(s => [['chest', 'ua' + s], ['abd', 'ua' + s], ['ua' + s, 'la' + s], ['th' + s, 'ca' + s], ['ca' + s, 'ft' + s], ['head', 'ua' + s], ['chest', 'la' + s], ['head', 'la' + s]])];
  let BI = null, HP = null, CH = null; // bone index, bind head positions, bone chain (ancestors of driven bones, in order)
  function layout() {
    if (BI || !H) return !!BI;
    BI = {}; H.bones.forEach((b, i) => BI[b] = i); HP = H.head.map(h => new T.Vector3(h[0], h[1], h[2]));
    const need = new Set(); PARTS.forEach(p => { let i = BI[p.b]; while (i >= 0) { need.add(i); i = H.parent[i]; } });
    CH = [...need].sort((a, b) => a - b); // HUMAN bones are topologically ordered (parent index < child index)
    PARTS.forEach(p => { p.bi = BI[p.b]; p.pi = p.p ? PI_[p.p] : -1; });
    return true;
  }

  // ---- loading ----
  function lib() {
    if (S.J) return Promise.resolve(S.J);
    if (S.load) return S.load;
    S.load = new Promise((res, rej) => {
      if (window.Jolt) return res();
      const s = document.createElement('script'); s.src = SRC; s.async = true; s.onload = () => res(); s.onerror = () => rej(new Error('jolt load failed')); document.head.appendChild(s);
    }).then(() => window.Jolt()).then(J => (S.J = J)).catch(e => { S.failed = true; console.warn('PHYS: Jolt unavailable', e && e.message); return null; });
    return S.load;
  }
  function world() {
    if (S.jolt) return true;
    const J = S.J; if (!J) return false;
    const st = new J.JoltSettings(); st.mMaxBodies = 256; st.mMaxBodyPairs = 1024; st.mMaxContactConstraints = 1024; st.mMaxWorkerThreads = 1;
    const of = new J.ObjectLayerPairFilterTable(2); of.EnableCollision(0, 1); of.EnableCollision(1, 1);
    const bp = new J.BroadPhaseLayerInterfaceTable(2, 2); bp.MapObjectToBroadPhaseLayer(0, new J.BroadPhaseLayer(0)); bp.MapObjectToBroadPhaseLayer(1, new J.BroadPhaseLayer(1));
    st.mObjectLayerPairFilter = of; st.mBroadPhaseLayerInterface = bp;
    st.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(st.mBroadPhaseLayerInterface, 2, st.mObjectLayerPairFilter, 2);
    S.jolt = new J.JoltInterface(st); J.destroy(st);
    S.ps = S.jolt.GetPhysicsSystem(); S.bi = S.ps.GetBodyInterface();
    const pss = S.ps.GetPhysicsSettings(); pss.mTimeBeforeSleep = .35; pss.mPointVelocitySleepThreshold = .04; pss.mNumVelocitySteps = 8; pss.mNumPositionSteps = 3; S.ps.SetPhysicsSettings(pss);
    S.gft = new J.GroupFilterTable(PARTS.length); S.gft.AddRef();
    NOCOL.forEach(([a, b]) => S.gft.DisableCollision(PI_[a], PI_[b]));
    S.v1 = new J.Vec3(0, 0, 0); S.v2 = new J.Vec3(0, 0, 0); S.r1 = new J.RVec3(0, 0, 0); S.q1 = new J.Quat(0, 0, 0, 1);
    S.arenaBuilt = null; arenaBuild();
    return true;
  }
  const v3 = (v, x, y, z) => (v.Set(x, y, z), v);
  function staticBox(hx, hy, hz, x, y, z, ry) {
    const J = S.J, sh = new J.BoxShape(new J.Vec3(hx, hy, hz), .02);
    const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), ry || 0);
    const bcs = new J.BodyCreationSettings(sh, new J.RVec3(x, y, z), new J.Quat(q.x, q.y, q.z, q.w), J.EMotionType_Static, 0);
    bcs.mFriction = .9; bcs.mRestitution = 0;
    const b = S.bi.CreateBody(bcs); J.destroy(bcs); S.bi.AddBody(b.GetID(), J.EActivation_DontActivate); S.statics.push(b);
  }
  function arenaBuild() {
    const a = S.arena || { kind: 'cage' }; const key = JSON.stringify(a);
    if (!S.jolt || S.arenaBuilt === key) return; S.arenaBuilt = key;
    for (const b of S.statics) { S.bi.RemoveBody(b.GetID()); S.bi.DestroyBody(b.GetID()); } S.statics = [];
    const fy = a.floor || 0;
    staticBox(20, .5, 20, 0, fy - .5, 0, 0); // mat / floor, top at y = floor
    if (a.kind === 'ring') { const R = a.R || 4.2, h = a.h || 1.3; for (let k = 0; k < 4; k++) { const ang = k * Math.PI / 2; staticBox(R + .2, h / 2, .15, Math.sin(ang) * (R + .15), fy + h / 2, Math.cos(ang) * (R + .15), ang); } }
    else if (a.kind !== 'none') { const R = a.R || 4.4, ap = R * Math.cos(Math.PI / 8), side = 2 * R * Math.sin(Math.PI / 8), h = a.h || 1.8;
      for (let k = 0; k < 8; k++) { const ang = k * Math.PI / 4; staticBox(side / 2 + .1, h / 2, .15, Math.sin(ang) * (ap + .15), fy + h / 2, Math.cos(ang) * (ap + .15), ang); } }
  }
  function init(o = {}) {
    if (o.arena) { S.arena = typeof o.arena === 'string' ? { kind: o.arena } : o.arena; arenaBuild(); }
    if (LO() || S.failed || !H || !layout()) return Promise.resolve(false);
    return lib().then(J => !!J && world() && (arenaBuild(), true));
  }
  const ready = () => !!(S.jolt && !LO());

  // ---- helpers ----
  const tq = new T.Quaternion(), tq2 = new T.Quaternion(), tv = new T.Vector3(), tv2 = new T.Vector3(), tm = new T.Matrix4(), tsc = new T.Vector3();
  const Y = new T.Vector3(0, 1, 0);
  const find = c => S.rags.find(r => r.c === c);
  const has = c => !!find(c);
  function boneWorld(bone, pos, quat) { bone.matrixWorld.decompose(pos, quat, tsc); return tsc.x; }
  function track(chars) { S.tracked = (Array.isArray(chars) ? chars : [chars]).filter(c => c && c.hm).map(c => ({ c, p: new Float32Array(PARTS.length * 3), ok: false })); return true; }
  function sample(t) { const B = t.c.hm.bones; PARTS.forEach((p, i) => { const e = B[p.bi].matrixWorld.elements; t.p[i * 3] = e[12]; t.p[i * 3 + 1] = e[13]; t.p[i * 3 + 2] = e[14]; }); t.ok = true; }

  // ---- build ----
  function ragdoll(c, dir, strength = 1, o = {}) {
    if (!ready() || !c || !c.hm || !layout()) return false;
    if (has(c)) clear(c);
    const J = S.J, B = c.hm.bones, gid = S.gid++, n = PARTS.length;
    const pos = [], rot = [], bodies = [];
    let sc = 1;
    const tr = S.tracked.find(t => t.c === c && t.ok), vdt = Math.max(1 / 120, S.lastDt || 1 / 30);
    try {
      for (let i = 0; i < n; i++) {
        const p = PARTS[i], P = new T.Vector3(), Q = new T.Quaternion(); sc = boneWorld(B[p.bi], P, Q); pos.push(P); rot.push(Q);
        let shape;
        if (p.box) { const [h, ce] = p.box; shape = new J.RotatedTranslatedShapeSettings(new J.Vec3(ce[0] * sc, ce[1] * sc, ce[2] * sc), new J.Quat(0, 0, 0, 1), new J.BoxShapeSettings(new J.Vec3(h[0] * sc, h[1] * sc, h[2] * sc), .02)); }
        else {
          const [to, r, off] = p.cap, d = typeof to === 'string' ? tv.copy(HP[BI[to]]).sub(HP[p.bi]) : tv.set(to[0], to[1], to[2]);
          const L = d.length(), hh = Math.max(.005, (L / 2 - r * .45)) * sc, q = tq.setFromUnitVectors(Y, tv2.copy(d).normalize());
          const ce = tv2.copy(d).multiplyScalar(.5); if (off) ce.add(tv.set(off[0], off[1], off[2]));
          shape = new J.RotatedTranslatedShapeSettings(new J.Vec3(ce.x * sc, ce.y * sc, ce.z * sc), new J.Quat(q.x, q.y, q.z, q.w), new J.CapsuleShapeSettings(hh, r * sc));
        }
        const bcs = new J.BodyCreationSettings(shape, new J.RVec3(P.x, P.y, P.z), new J.Quat(Q.x, Q.y, Q.z, Q.w), J.EMotionType_Dynamic, 1);
        bcs.mCollisionGroup = new J.CollisionGroup(S.gft, gid, i);
        bcs.mFriction = .85; bcs.mRestitution = 0; bcs.mLinearDamping = .08; bcs.mAngularDamping = .6; bcs.mMaxAngularVelocity = 25; bcs.mMaxLinearVelocity = 20;
        bcs.mMotionQuality = p.n === 'head' ? J.EMotionQuality_LinearCast : J.EMotionQuality_Discrete;
        if (tr) { const k = i * 3, vx = (P.x - tr.p[k]) / vdt, vy = (P.y - tr.p[k + 1]) / vdt, vz = (P.z - tr.p[k + 2]) / vdt, m = Math.hypot(vx, vy, vz), cl = m > 4 ? 4 / m : 1; bcs.mLinearVelocity = new J.Vec3(vx * cl, vy * cl, vz * cl); }
        const b = S.bi.CreateBody(bcs); J.destroy(bcs); bodies.push(b);
      }
      const cons = [];
      for (let i = 0; i < n; i++) {
        const p = PARTS[i]; if (!p.j) continue;
        const a = bodies[p.pi], b = bodies[i], Qa = rot[p.pi], Qb = rot[i], P = pos[i], j = p.j;
        const tilt = j.tilt ? new T.Quaternion().setFromEuler(new T.Euler(j.tilt[0], j.tilt[1], j.tilt[2])) : new T.Quaternion();
        let twist;
        if (j.tw) twist = new T.Vector3(...j.tw).normalize(); else { const ch = PARTS.find(q => q.p === p.n); twist = (p.cap && typeof p.cap[0] === 'string' ? HP[BI[p.cap[0]]].clone() : HP[ch.bi].clone()).sub(HP[p.bi]).normalize(); }
        let cs;
        if (j.hinge) {
          const u = HP[BI[PARTS[p.pi].cap[0]]].clone().sub(HP[PARTS[p.pi].bi]).normalize(); // parent segment direction
          const ax = j.hinge === 'knee' ? new T.Vector3(1, 0, 0) : new T.Vector3().crossVectors(u, new T.Vector3(0, 0, 1)).normalize();
          const nrm = new T.Vector3().crossVectors(ax, new T.Vector3(0, 0, 1)).normalize();
          cs = new J.HingeConstraintSettings(); cs.mSpace = J.EConstraintSpace_WorldSpace;
          cs.mPoint1 = cs.mPoint2 = new J.RVec3(P.x, P.y, P.z);
          const h1 = ax.clone().applyQuaternion(Qa), h2 = ax.clone().applyQuaternion(Qb), n1 = nrm.clone().applyQuaternion(Qa), n2 = nrm.clone().applyQuaternion(Qb);
          cs.mHingeAxis1 = new J.Vec3(h1.x, h1.y, h1.z); cs.mHingeAxis2 = new J.Vec3(h2.x, h2.y, h2.z); cs.mNormalAxis1 = new J.Vec3(n1.x, n1.y, n1.z); cs.mNormalAxis2 = new J.Vec3(n2.x, n2.y, n2.z);
          cs.mLimitsMin = j.lim[0]; cs.mLimitsMax = j.lim[1]; cs.mMaxFrictionTorque = j.fr * sc;
        } else {
          const pl = new T.Vector3(...j.pl); pl.addScaledVector(twist, -pl.dot(twist)).normalize();
          const t1 = twist.clone().applyQuaternion(tilt).applyQuaternion(Qa), p1 = pl.clone().applyQuaternion(tilt).applyQuaternion(Qa), t2 = twist.clone().applyQuaternion(Qb), p2 = pl.clone().applyQuaternion(Qb);
          cs = new J.SwingTwistConstraintSettings(); cs.mSpace = J.EConstraintSpace_WorldSpace;
          cs.mPosition1 = cs.mPosition2 = new J.RVec3(P.x, P.y, P.z);
          cs.mTwistAxis1 = new J.Vec3(t1.x, t1.y, t1.z); cs.mPlaneAxis1 = new J.Vec3(p1.x, p1.y, p1.z); cs.mTwistAxis2 = new J.Vec3(t2.x, t2.y, t2.z); cs.mPlaneAxis2 = new J.Vec3(p2.x, p2.y, p2.z);
          cs.mPlaneHalfConeAngle = j.st[0]; cs.mNormalHalfConeAngle = j.st[1]; cs.mTwistMinAngle = -j.st[2]; cs.mTwistMaxAngle = j.st[2]; cs.mMaxFrictionTorque = j.fr * sc;
        }
        const con = cs.Create(a, b); J.destroy(cs); S.ps.AddConstraint(con); cons.push(con);
      }
      for (const b of bodies) S.bi.AddBody(b.GetID(), J.EActivation_Activate);
      const r = { c, bodies, cons, gid, sc, t: 0, t0: o.now != null ? o.now : S.clock, rec: [], cache: new Float32Array(CH.length * 4 + 3), cached: false, asleep: false, blend: null, mesh: B[0].parent };
      S.rags.push(r);
      // knock: impulse to head (+ chest) along dir, with a little lift so the legs fold instead of sliding
      if (dir && strength > 0) {
        const d = new T.Vector3(dir.x || 0, dir.y || 0, dir.z || 0); if (d.lengthSq() < 1e-6) d.set(0, 0, 1); d.normalize();
        const s = Math.min(2, strength), zone = o.zone || 'head';
        const kick = (nm, dv) => { const bd = bodies[PI_[nm]], m = 1 / Math.max(1e-4, bd.GetMotionProperties().GetInverseMass()); S.bi.AddImpulse(bd.GetID(), v3(S.v1, d.x * dv * m, d.y * dv * m, d.z * dv * m)); };
        if (zone === 'body') { kick('chest', 2.2 * s); kick('abd', 2 * s); kick('head', 1.2 * s); }
        else if (zone === 'leg') { kick('thl', 2.5 * s); kick('thr', 2.5 * s); kick('cal', 2 * s); kick('car', 2 * s); }
        else { kick('head', 4.2 * s); kick('chest', 1.6 * s); kick('abd', .6 * s); }
        // legs buckle: knees get pushed forward a touch so the body crumples rather than toppling like a plank
        for (const k of ['cal', 'car']) { const bd = bodies[PI_[k]], m = 1 / bd.GetMotionProperties().GetInverseMass(); S.bi.AddImpulse(bd.GetID(), v3(S.v1, -d.x * .8 * m * s, 0, -d.z * .8 * m * s)); }
      }
      if (S.dbg) dbgAdd(r);
      return true;
    } catch (e) { console.warn('PHYS.ragdoll failed', e); try { for (const b of bodies) { if (b.IsInBroadPhase()) S.bi.RemoveBody(b.GetID()); S.bi.DestroyBody(b.GetID()); } } catch (e2) {} return false; }
  }

  // ---- per-frame ----
  const wq = new Array(80).fill(0).map(() => new T.Quaternion()), drv = new Map();
  const qa = new T.Quaternion(), pa = new T.Vector3(), mInv = new T.Matrix4();
  function computeLocals(r) { // ragdoll bodies -> bone local quats (cache) + pelvis local position
    const B = r.c.hm.bones, J = S.J;
    drv.clear(); PARTS.forEach((p, i) => drv.set(p.bi, i));
    r.mesh.getWorldQuaternion(qa);
    let k = 0;
    for (const bi of CH) {
      const pi = H.parent[bi], parentQ = pi < 0 ? qa : wq[pi], di = drv.get(bi);
      if (di != null) { const q = r.bodies[di].GetRotation(); wq[bi].set(q.GetX(), q.GetY(), q.GetZ(), q.GetW()); tq.copy(parentQ).invert().multiply(wq[bi]); }
      else { tq.copy(B[bi].quaternion); wq[bi].copy(parentQ).multiply(tq); }
      r.cache[k * 4] = tq.x; r.cache[k * 4 + 1] = tq.y; r.cache[k * 4 + 2] = tq.z; r.cache[k * 4 + 3] = tq.w; k++;
    }
    const pp = r.bodies[0].GetPosition(); pa.set(pp.GetX(), pp.GetY(), pp.GetZ());
    r.mesh.updateWorldMatrix(true, false); pa.applyMatrix4(mInv.copy(r.mesh.matrixWorld).invert());
    r.cache[k * 4] = pa.x; r.cache[k * 4 + 1] = pa.y; r.cache[k * 4 + 2] = pa.z; r.cached = true;
  }
  function apply(r, buf, w = 1) { // write cached locals onto the skeleton (w < 1: blend with the animation already there)
    const B = r.c.hm.bones; let k = 0;
    for (const bi of CH) { tq.set(buf[k * 4], buf[k * 4 + 1], buf[k * 4 + 2], buf[k * 4 + 3]); if (w >= 1) B[bi].quaternion.copy(tq); else B[bi].quaternion.slerp(tq, w); k++; }
    tv.set(buf[k * 4], buf[k * 4 + 1], buf[k * 4 + 2]); if (w >= 1) B[0].position.copy(tv); else B[0].position.lerp(tv, w);
  }
  function step(dt, now) {
    if (!S.jolt) return false;
    const t0 = performance.now();
    dt = Math.max(0, Math.min(.1, dt || 0)); S.lastDt = dt || S.lastDt; S.clock = now != null ? now : S.clock + dt;
    let live = false;
    for (const r of S.rags) if (!r.asleep && !r.blend) live = true;
    if (live) {
      S.acc += dt; let n = 0;
      while (S.acc >= HZ && n < MAXSUB) { S.jolt.Step(HZ, 1); S.acc -= HZ; n++; }
      if (n === MAXSUB) S.acc = Math.min(S.acc, HZ);
    } else S.acc = 0;
    for (const r of S.rags.slice()) {
      r.t += dt;
      if (!r.blend) {
        if (!r.asleep || !r.cached) { computeLocals(r); r.asleep = r.t > .5 && !r.bodies.some(b => b.IsActive()); }
        if (r.rcv && (r.asleep || r.t - r.rcv.at > (r.rcv.wait || 1.4))) { r.blend = { t: 0, ms: r.rcv.ms }; freeze(r); }
      }
      if (r.blend) {
        r.blend.t += dt * 1000; const x = Math.min(1, r.blend.t / Math.max(1, r.blend.ms)), w = 1 - x * x * (3 - 2 * x);
        if (x >= 1) { clear(r.c); continue; } apply(r, r.cache, w);
      } else apply(r, r.cache, 1);
      if (!r.blend) { r.rec.push(S.clock, ...r.cache); const L = r.cache.length + 1; while (r.rec.length > L * 400 || (r.rec.length > L && S.clock - r.rec[0] > 6)) r.rec.splice(0, L); }
    }
    for (const t of S.tracked) if (!has(t.c)) sample(t);
    if (S.dbg) dbgUpd();
    S.ms = S.ms * .9 + (performance.now() - t0) * .1;
    return true;
  }
  function show(now) { // replay: pose each ragdolled fighter from the frame recorded at `now` (before its KO: leave the animation)
    if (!S.jolt) return false;
    for (const r of S.rags) {
      const L = r.cache.length + 1, rec = r.rec; if (!rec.length || now < rec[0]) continue;
      let i = 0; while (i + L < rec.length && rec[i + L] <= now) i += L;
      apply(r, rec.subarray ? rec.subarray(i + 1, i + L) : rec.slice(i + 1, i + L), 1);
    }
    return true;
  }
  function recover(c, ms = 700, o = {}) { const r = find(c); if (!r) return false; if (!r.rcv) r.rcv = { ms, at: r.t, wait: o.wait }; return true; }
  function freeze(r) { // stop simulating: remove bodies, keep the cached pose for the blend-out
    if (!r.bodies.length) return;
    for (const con of r.cons) S.ps.RemoveConstraint(con); r.cons = [];
    for (const b of r.bodies) { S.bi.RemoveBody(b.GetID()); S.bi.DestroyBody(b.GetID()); } r.bodies = [];
  }
  function clear(c) { const r = find(c); if (!r) return false; freeze(r); S.rags.splice(S.rags.indexOf(r), 1); if (r.dbg) r.dbg.forEach(m => m.parent && m.parent.remove(m)); return true; }
  function reset() { S.rags.slice().forEach(r => clear(r.c)); S.tracked = []; S.acc = 0; return true; }
  function dispose() {
    reset(); if (!S.jolt) return false; const J = S.J;
    for (const b of S.statics) { S.bi.RemoveBody(b.GetID()); S.bi.DestroyBody(b.GetID()); } S.statics = [];
    try { S.gft.Release(); [S.v1, S.v2, S.r1, S.q1].forEach(o => J.destroy(o)); J.destroy(S.jolt); } catch (e) {}
    S.jolt = S.ps = S.bi = S.gft = null; S.arenaBuilt = null; return true;
  }
  // ---- debug: wireframe proxies (PHYS.debug(scene)) ----
  function dbgAdd(r) {
    r.dbg = PARTS.map((p, i) => { const m = new T.Mesh(new T.SphereGeometry(.05 * r.sc / .98, 6, 4), new T.MeshBasicMaterial({ color: '#0f0', wireframe: true })); S.dbg.add(m); return m; });
  }
  function dbgUpd() { for (const r of S.rags) if (r.dbg && r.bodies.length) r.bodies.forEach((b, i) => { const p = b.GetCenterOfMassPosition(); r.dbg[i].position.set(p.GetX(), p.GetY(), p.GetZ()); }); }
  function debug(scene) { S.dbg = scene || null; }
  return { init, ready, track, ragdoll, recover, step, show, has, clear, reset, dispose, debug, get ms() { return S.ms; }, _S: S };
})();
window.PHYS = PHYS;
