// ===== Living gym: facility-tier 3D gym with training fighters (wired from r3d.js gymRender) =====
// GYM3D.build(scene, ctx) / update(dt, t, cam, view) / dispose(); labels(); roots()
// ctx: { makeChar, applyPose, POSE3, disposeObj, beam?, renderer?, fac: G.fac, gymName, fighters: [f], charOpts: f => makeChar opts, low }
const GYM3D = (() => {
  const T = window.THREE; if (!T) return { ok: false };
  const PI = Math.PI, V3 = T.Vector3;
  const rnd = (a, b) => a + Math.random() * (b - a), pk = a => a[Math.floor(Math.random() * a.length)], cl = (v, a, b) => Math.max(a, Math.min(b, v));
  let seed = 1; const sr = () => (seed = (seed * 16807) % 2147483647) / 2147483647, srf = (a, b) => a + sr() * (b - a);

  // ---------- shared kit (also used by MENU3D) ----------
  const UB = new T.BoxGeometry(1, 1, 1), UC = new T.CylinderGeometry(1, 1, 1, 16), UC8 = new T.CylinderGeometry(1, 1, 1, 8), UP = new T.PlaneGeometry(1, 1), US = new T.SphereGeometry(1, 12, 8), UT = new T.TorusGeometry(1, .12, 6, 18);
  [UB, UC, UC8, UP, US, UT].forEach(g => g._shared = true);
  const TXC = {}; // module texture cache: generated once, survives build/dispose cycles (flagged _shared)
  function ctx2(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
  function tex(key, w, h, draw, srgb = true) {
    if (TXC[key]) return TXC[key];
    const t = new T.CanvasTexture(ctx2(w, h, draw)); if (srgb) t.encoding = T.sRGBEncoding; t.anisotropy = 4; t.wrapS = t.wrapT = T.RepeatWrapping; t._shared = true;
    return TXC[key] = t;
  }
  const noise = (c, w, h, n, a, b, alpha) => { for (let i = 0; i < n; i++) { const l = rnd(a, b); c.fillStyle = `rgba(${l},${l},${l},${alpha})`; const s = Math.random() * 2 + 1; c.fillRect(Math.random() * w, Math.random() * h, s, s); } };
  const blotch = (c, w, h, n, col, r0, r1) => { for (let i = 0; i < n; i++) { const x = Math.random() * w, y = Math.random() * h, r = rnd(r0, r1), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); } };
  function TX(low) {
    const S = low ? 256 : 512, k = S / 512;
    return {
      concrete: tex('conc' + S, S, S, (c, w, h) => { c.fillStyle = '#77736c'; c.fillRect(0, 0, w, h); blotch(c, w, h, 40, 'rgba(40,35,30,.18)', 20 * k, 90 * k); blotch(c, w, h, 25, 'rgba(160,155,145,.15)', 20 * k, 70 * k); noise(c, w, h, 9000 * k, 30, 200, .25); c.strokeStyle = 'rgba(20,18,16,.6)'; c.lineWidth = 2 * k; c.strokeRect(0, 0, w, h); c.strokeStyle = 'rgba(25,22,20,.35)'; c.lineWidth = 1; c.beginPath(); let x = w * .3, y = 0; c.moveTo(x, y); while (y < h) { x += rnd(-14, 14) * k; y += rnd(8, 20) * k; c.lineTo(x, y); } c.stroke(); blotch(c, w, h, 4, 'rgba(10,8,5,.35)', 15 * k, 40 * k); }),
      polish: tex('pol' + S, S, S, (c, w, h) => { c.fillStyle = '#5d6064'; c.fillRect(0, 0, w, h); blotch(c, w, h, 60, 'rgba(30,32,36,.22)', 30 * k, 120 * k); blotch(c, w, h, 40, 'rgba(140,142,146,.14)', 30 * k, 100 * k); for (let i = 0; i < 2600 * k; i++) { const l = rnd(70, 200); c.fillStyle = `rgba(${l},${l},${l - 6},.5)`; c.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); } c.fillStyle = 'rgba(15,15,18,.7)'; c.fillRect(0, 0, w, 2 * k); c.fillRect(0, 0, 2 * k, h); }),
      rubber: tex('rub' + S, S, S, (c, w, h) => { c.fillStyle = '#1c1c1e'; c.fillRect(0, 0, w, h); for (let i = 0; i < 9000 * k; i++) { c.fillStyle = pk(['#2b2b2e', '#38383c', '#4a4a4e', '#7a2622', '#26406e']); c.globalAlpha = .55; c.fillRect(Math.random() * w, Math.random() * h, 1.6, 1.6); } c.globalAlpha = 1; c.fillStyle = '#0a0a0b'; for (let i = 0; i <= 2; i++) { c.fillRect(i * w / 2 - k, 0, 2 * k, h); c.fillRect(0, i * h / 2 - k, w, 2 * k); } blotch(c, w, h, 12, 'rgba(120,120,120,.08)', 30 * k, 90 * k); }),
      puzzle: tex('puz' + S, S, S, (c, w, h) => { const n = 2, s = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { c.fillStyle = (i + j) % 2 ? '#2f4f8a' : '#9b2a22'; c.fillRect(i * s, j * s, s, s); } c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 3 * k; for (let i = 0; i <= n; i++) { c.beginPath(); for (let y = 0; y <= h; y += s / 6) c.lineTo(i * s + ((y / (s / 6)) % 2 ? 9 * k : -9 * k), y); c.stroke(); c.beginPath(); for (let x = 0; x <= w; x += s / 6) c.lineTo(x, i * s + ((x / (s / 6)) % 2 ? 9 * k : -9 * k)); c.stroke(); } blotch(c, w, h, 30, 'rgba(210,200,180,.13)', 20 * k, 70 * k); blotch(c, w, h, 16, 'rgba(0,0,0,.2)', 15 * k, 50 * k); noise(c, w, h, 5000 * k, 100, 255, .12); }),
      matBlue: tex('mb' + S, S, S, (c, w, h) => { c.fillStyle = '#1f3f7a'; c.fillRect(0, 0, w, h); blotch(c, w, h, 30, 'rgba(255,255,255,.05)', 40 * k, 140 * k); blotch(c, w, h, 20, 'rgba(0,0,0,.12)', 30 * k, 90 * k); noise(c, w, h, 4000 * k, 0, 60, .08); c.fillStyle = 'rgba(8,16,35,.85)'; c.fillRect(0, 0, w, 3 * k); c.fillRect(0, 0, 3 * k, h); }),
      matBlack: tex('mk' + S, S, S, (c, w, h) => { c.fillStyle = '#18191c'; c.fillRect(0, 0, w, h); blotch(c, w, h, 30, 'rgba(255,255,255,.035)', 40 * k, 140 * k); noise(c, w, h, 3000 * k, 60, 120, .06); c.fillStyle = '#000'; c.fillRect(0, 0, w, 3 * k); c.fillRect(0, 0, 3 * k, h); c.fillStyle = '#b3261e'; c.fillRect(0, h * .92, w, h * .08); }),
      block: tex('blk' + S, S, S, (c, w, h) => { c.fillStyle = '#5f5d58'; c.fillRect(0, 0, w, h); const bw = w / 2, bh = h / 4; for (let y = 0; y < 4; y++) for (let x = -1; x < 3; x++) { const ox = x * bw + (y % 2) * bw / 2; const l = rnd(108, 128); c.fillStyle = `rgb(${l},${l - 2},${l - 7})`; c.fillRect(ox + 3 * k, y * bh + 3 * k, bw - 6 * k, bh - 6 * k); } noise(c, w, h, 9000 * k, 40, 180, .2); for (let i = 0; i < 6; i++) { const x = Math.random() * w, gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(60,45,30,.25)'); gr.addColorStop(1, 'rgba(60,45,30,0)'); c.fillStyle = gr; c.fillRect(x, rnd(0, h * .5), rnd(3, 10) * k, rnd(60, 220) * k); } }),
      brick: tex('brk' + S, S, S / 2, (c, w, h) => { c.fillStyle = '#c9c3b8'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32 * k) for (let x = -64 * k + ((y / (32 * k)) % 2) * 32 * k; x < w; x += 64 * k) { const l = rnd(-12, 10); c.fillStyle = `rgb(${226 + l},${221 + l},${212 + l})`; c.fillRect(x + 2 * k, y + 2 * k, 60 * k, 28 * k); } noise(c, w, h, 6000 * k, 80, 200, .12); blotch(c, w, h, 10, 'rgba(90,80,60,.1)', 20 * k, 80 * k); }),
      acoustic: tex('aco' + S, S, S, (c, w, h) => { c.fillStyle = '#1d1e21'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16 * k) { c.fillStyle = '#2a2b2f'; c.fillRect(x, 0, 10 * k, h); c.fillStyle = 'rgba(255,255,255,.04)'; c.fillRect(x, 0, 2 * k, h); } c.fillStyle = '#0c0c0e'; c.fillRect(0, h - 4 * k, w, 4 * k); c.fillRect(w - 3 * k, 0, 3 * k, h); }),
      corr: tex('cor' + S, S, S, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, 24 * k); g.addColorStop(0, '#8b8e8f'); g.addColorStop(.5, '#c4c7c6'); g.addColorStop(1, '#6a6d6e'); c.fillStyle = g; for (let y = 0; y < h; y += 24 * k) { c.save(); c.translate(0, y); c.fillRect(0, 0, w, 24 * k); c.restore(); } blotch(c, w, h, 14, 'rgba(110,70,40,.22)', 20 * k, 70 * k); noise(c, w, h, 5000 * k, 40, 200, .15); }),
      turf: tex('turf' + S, S, S, (c, w, h) => { c.fillStyle = '#2f5a2c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 20000 * k; i++) { c.fillStyle = pk(['#3b6d36', '#264b24', '#45793e', '#1f3f1d']); c.fillRect(Math.random() * w, Math.random() * h, 1, 3); } c.fillStyle = 'rgba(240,240,240,.85)'; c.fillRect(0, h * .04, w, 6 * k); c.fillRect(0, h * .9, w, 6 * k); c.fillRect(w * .5 - 3 * k, 0, 6 * k, h); }),
      wood: tex('wd' + S, S, S, (c, w, h) => { c.fillStyle = '#a9794b'; c.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { c.strokeStyle = `rgba(${rnd(60, 110)},${rnd(35, 60)},20,.25)`; c.lineWidth = rnd(1, 3); c.beginPath(); const y = Math.random() * h; c.moveTo(0, y); c.bezierCurveTo(w * .3, y + rnd(-8, 8), w * .6, y + rnd(-8, 8), w, y + rnd(-6, 6)); c.stroke(); } }),
      leather: tex('lea' + S, S / 2, S / 2, (c, w, h) => { c.fillStyle = '#6e1712'; c.fillRect(0, 0, w, h); blotch(c, w, h, 20, 'rgba(0,0,0,.25)', 10 * k, 40 * k); blotch(c, w, h, 12, 'rgba(255,180,150,.08)', 10 * k, 40 * k); noise(c, w, h, 3000 * k, 0, 80, .15); c.strokeStyle = 'rgba(0,0,0,.6)'; c.setLineDash([4 * k, 3 * k]); c.lineWidth = 1.5; [h * .1, h * .9].forEach(y => { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }); c.beginPath(); c.moveTo(w * .5, 0); c.lineTo(w * .5, h); c.stroke(); c.setLineDash([]); c.fillStyle = 'rgba(150,150,150,.75)'; c.fillRect(0, h * .45, w, h * .1); noise(c, w, h, 400, 100, 220, .2); }),
      vinylBag: tex('vbg' + S, S / 2, S / 2, (c, w, h) => { c.fillStyle = '#151517'; c.fillRect(0, 0, w, h); blotch(c, w, h, 16, 'rgba(255,255,255,.05)', 10 * k, 40 * k); c.fillStyle = '#b3261e'; c.fillRect(0, h * .42, w, h * .16); c.fillStyle = '#e8e8e8'; c.fillRect(0, h * .47, w, h * .06); }),
      blob: tex('blob', 128, 128, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(.45, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }, false),
      grad: tex('grad', 8, 128, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.8)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }, false),
      glow: tex('glow', 128, 128, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }, false),
      poster: tex('pst', 256, 384, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#16161a'); g.addColorStop(1, '#5a120e'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,.7)'; [[70, 1], [186, -1]].forEach(([x, d]) => { c.beginPath(); c.arc(x, 150, 34, 0, 7); c.fill(); c.fillRect(x - 45, 185, 90, 150); c.fillRect(x + d * 20, 190, d * 75, 26); }); c.fillStyle = '#f2f2f2'; c.font = 'italic 900 46px Arial'; c.textAlign = 'center'; c.fillText('FIGHT', w / 2, 60); c.fillStyle = '#e8c547'; c.fillText('NIGHT', w / 2, 102); c.fillStyle = '#ddd'; c.font = 'bold 18px Arial'; c.fillText('LIVE · SATURDAY', w / 2, 365); noise(c, w, h, 2500, 150, 255, .12); }),
      board: tex('wb', 256, 160, (c, w, h) => { c.fillStyle = '#eceeee'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2348a8'; c.lineWidth = 2; c.font = 'bold 15px Arial'; c.fillStyle = '#2348a8'; ['3x3 JAB-CROSS', '5x SPRAWL', 'ROPE 3 MIN', 'BAG 6 RDS'].forEach((s, i) => c.fillText(s, 14, 28 + i * 24)); c.strokeStyle = '#b3261e'; c.beginPath(); c.arc(200, 60, 28, 0, 6); c.stroke(); blotch(c, w, h, 8, 'rgba(60,60,80,.08)', 10, 40); c.strokeStyle = '#888'; c.lineWidth = 6; c.strokeRect(0, 0, w, h); }),
    };
  }
  // banner / LED wall carrying the gym's name and an original abstract mark (per build: disposed)
  function markDraw(c, x, y, r, col) {
    c.save(); c.translate(x, y); c.lineWidth = r * .14; c.strokeStyle = col; c.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + PI / 6; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.stroke();
    c.fillStyle = col; for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(i * r * .36 - r * .12, -r * .62); c.lineTo(i * r * .36 + r * .1, -r * .62); c.lineTo(i * r * .36 + r * .02 - r * .18, r * .62); c.lineTo(i * r * .36 - r * .2 - r * .18, r * .62); c.closePath(); c.fill(); }
    c.restore();
  }
  function nameTex(name, style) {
    const c = ctx2(1024, 256, (c, w, h) => {
      if (style === 2) { c.fillStyle = '#050507'; c.fillRect(0, 0, w, h); const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#ff3b22'); g.addColorStop(1, '#ffb347'); markDraw(c, 150, 128, 88, '#ff4a2a'); c.fillStyle = g; c.font = 'italic 900 92px Arial'; c.textBaseline = 'middle'; c.fillText(name.toUpperCase().slice(0, 16), 280, 112); c.fillStyle = '#d8d8d8'; c.font = 'bold 30px Arial'; c.fillText('P E R F O R M A N C E   A C A D E M Y', 284, 190); c.fillStyle = 'rgba(0,0,0,.45)'; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1.5); for (let x = 0; x < w; x += 4) c.fillRect(x, 0, 1.5, h); }
      else if (style === 1) { c.fillStyle = '#b3261e'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; c.fillRect(0, h - 26, w, 26); markDraw(c, 120, 118, 70, '#fff'); c.fillStyle = '#fff'; c.font = 'italic 900 100px Arial'; c.textBaseline = 'middle'; c.fillText(name.toUpperCase().slice(0, 16), 220, 118); noise(c, w, h, 3000, 180, 255, .08); }
      else { c.fillStyle = '#e9e4d8'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a1a1a'; c.font = 'bold 96px Impact, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name.toUpperCase().slice(0, 16), w / 2, 120); c.font = 'bold 34px Arial'; c.fillStyle = '#9b2a22'; c.fillText('FIGHT CLUB · EST. THIS YEAR', w / 2, 205); blotch(c, w, h, 20, 'rgba(90,70,40,.18)', 20, 90); }
    });
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
  }
  // geometry batching: merge many transformed primitives into one mesh per material
  const _q = new T.Quaternion(), _e = new T.Euler(), _v = new V3(), _s = new V3(), _n3 = new T.Matrix3();
  function batcher() {
    const L = new Map();
    return {
      put(m, g, p, s, r, uv) { const m4 = new T.Matrix4().compose(_v.set(p[0], p[1], p[2]), _q.setFromEuler(_e.set(r ? r[0] : 0, r ? r[1] : 0, r ? r[2] : 0)), _s.set(s[0], s[1], s[2])); (L.get(m) || L.set(m, []).get(m)).push([g, m4, uv]); },
      build(parent, shadow = true, recv = true) { const out = []; for (const [m, a] of L) { const me = new T.Mesh(merge(a), m); me.castShadow = shadow; me.receiveShadow = recv; parent.add(me); out.push(me); } L.clear(); return out; },
    };
  }
  function merge(arr) {
    let nv = 0, ni = 0; for (const [g] of arr) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let vo = 0, io = 0; const v = new V3();
    for (const [g, m4, uv] of arr) {
      _n3.getNormalMatrix(m4); const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, su = uv ? uv[0] : 1, sv = uv ? uv[1] : 1;
      for (let i = 0; i < p.count; i++) { const o = (vo + i) * 3; v.fromBufferAttribute(p, i).applyMatrix4(m4); P[o] = v.x; P[o + 1] = v.y; P[o + 2] = v.z; v.fromBufferAttribute(n, i).applyMatrix3(_n3).normalize(); N[o] = v.x; N[o + 1] = v.y; N[o + 2] = v.z; U[(vo + i) * 2] = u.getX(i) * su; U[(vo + i) * 2 + 1] = u.getY(i) * sv; }
      if (g.index) for (let i = 0; i < g.index.count; i++) I[io + i] = g.index.getX(i) + vo; else for (let i = 0; i < p.count; i++) I[io + i] = i + vo;
      vo += p.count; io += g.index ? g.index.count : p.count;
    }
    const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('normal', new T.BufferAttribute(N, 3)); G.setAttribute('uv', new T.BufferAttribute(U, 2)); G.setIndex(new T.BufferAttribute(I, 1)); G.computeBoundingSphere(); return G;
  }
  // soft contact shadows / AO decals (one instanced draw)
  function blobs(parent, tx, list, op = 1) {
    if (!list.length) return null;
    const m = new T.MeshBasicMaterial({ map: tx.blob, transparent: true, depthWrite: false, opacity: op, polygonOffset: true, polygonOffsetFactor: -2 });
    const im = new T.InstancedMesh(UP, m, list.length), m4 = new T.Matrix4(), q = new T.Quaternion().setFromEuler(new T.Euler(-PI / 2, 0, 0));
    list.forEach(([x, z, sx, sz, y = .012], i) => im.setMatrixAt(i, m4.compose(_v.set(x, y, z), q, _s.set(sx, sz, 1))));
    im.renderOrder = 1; parent.add(im); return im;
  }
  // custom poses built on POSE3 (deep clone + override)
  const PZ = (b, o) => { const r = JSON.parse(JSON.stringify(b)); for (const k in o) r[k] = o[k]; return r; };
  let PX = null;
  function poses(P3) {
    if (PX && PX._src === P3) return PX;
    const st = P3.stand;
    PX = {
      _src: P3,
      padUp: PZ(st, { h: .96, sp: [.12, 0, 0], ry: 0, lS: [-1.25, 0, .45], lE: [-1.55, 0, 0], rS: [-1.25, 0, .45], rE: [-1.55, 0, 0], lH: [-.15, 0, .1], lK: [.25, 0, 0], rH: [.2, 0, .1], rK: [.3, 0, 0] }),
      padHit: PZ(st, { h: .95, sp: [.02, 0, 0], ry: 0, lS: [-1.05, 0, .45], lE: [-1.9, 0, 0], rS: [-1.15, 0, .45], rE: [-1.8, 0, 0], lH: [-.1, 0, .1], lK: [.3, 0, 0], rH: [.25, 0, .1], rK: [.35, 0, 0] }),
      padLow: PZ(st, { h: .9, sp: [.35, 0, 0], ry: .3, lS: [-.7, 0, .25], lE: [-1.2, 0, 0], rS: [-.75, 0, .25], rE: [-1.1, 0, 0], lH: [-.25, 0, .1], lK: [.45, 0, 0], rH: [.2, 0, .1], rK: [.45, 0, 0] }),
      skipA: PZ(st, { h: 1, sp: [.05, 0, 0], lS: [.1, 0, .5], lE: [-.85, 0, 0], rS: [.1, 0, .5], rE: [-.85, 0, 0], lH: [-.05, 0, .04], rH: [-.05, 0, .04], lK: [.1, 0, 0], rK: [.1, 0, 0] }),
      skipB: PZ(st, { h: .97, sp: [.08, 0, 0], lS: [.18, 0, .45], lE: [-.95, 0, 0], rS: [.18, 0, .45], rE: [-.95, 0, 0], lH: [-.25, 0, .04], rH: [-.25, 0, .04], lK: [.5, 0, 0], rK: [.5, 0, 0] }),
      sled1: PZ(P3.run1, { h: .86, sp: [.8, 0, 0], hd: [-.6, 0, 0], lS: [-1.35, 0, .2], lE: [-.5, 0, 0], rS: [-1.35, 0, .2], rE: [-.5, 0, 0] }),
      sled2: PZ(P3.run2, { h: .86, sp: [.8, 0, 0], hd: [-.6, 0, 0], lS: [-1.35, 0, .2], lE: [-.5, 0, 0], rS: [-1.35, 0, .2], rE: [-.5, 0, 0] }),
      arms: PZ(st, { sp: [-.03, 0, 0], lS: [-.5, 0, .55], lE: [-2.05, 0, 0], rS: [-.5, 0, .55], rE: [-2.05, 0, 0], lH: [0, 0, .12], rH: [0, 0, .12] }),
      point: PZ(st, { sp: [.05, 0, 0], rS: [-1.45, 0, .25], rE: [-.15, 0, 0], lS: [-.4, 0, .4], lE: [-1.6, 0, 0], lH: [0, 0, .12], rH: [0, 0, .12] }),
      clap: PZ(st, { lS: [-1.1, 0, .2], lE: [-1.3, 0, 0], rS: [-1.1, 0, .2], rE: [-1.3, 0, 0] }),
      tub: PZ(st, { lS: [-.15, 0, 1.25], lE: [-.4, 0, 0], rS: [-.15, 0, 1.25], rE: [-.4, 0, 0], hd: [.1, 0, 0] }),
      press: PZ(st, { h: 1, lS: [-3.0, 0, .35], lE: [-.2, 0, 0], rS: [-3.0, 0, .35], rE: [-.2, 0, 0] }),
      pressD: PZ(st, { h: .98, lS: [-2.4, 0, 1.2], lE: [-2.4, 0, 0], rS: [-2.4, 0, 1.2], rE: [-2.4, 0, 0] }),
    };
    return PX;
  }

  // ---------- state ----------
  let S = null;
  const facOf = (fac, id) => (fac && fac[id]) || 0;
  function build(scene, ctx) {
    if (S) dispose();
    seed = 12345;
    const low = !!ctx.low, tx = TX(low), fac = ctx.fac || {}, L = id => facOf(fac, id);
    const P3 = ctx.POSE3, PX = poses(P3);
    const sl = cl(L('size') || 1, 1, 5), style = sl <= 2 ? 0 : sl === 3 ? 1 : 2, top = sl === 5;
    const [W, D, H] = [null, [9, 7, 3.4], [12, 8.5, 3.8], [17, 11, 5], [21, 13, 6.5], [26, 16, 8]][sl], hw = W / 2, hd = D / 2;
    const root = new T.Group(); root.name = 'gym3d'; scene.add(root);
    S = { scene, ctx, root, tx, low, mats: [], own: [], actors: [], anims: [], bags: [], W, D, H, hw, hd, style, sl, t: 0, cam: null, userT: 0, last: null, shot: 0, shotT: 0, labels: [], dyn: null, hidden: [], bg: scene.background, fog: scene.fog, env: scene.environment };
    // hide the host scene's own lights (we light the room ourselves); restored on dispose
    scene.children.forEach(o => { if (o.isLight && o.visible) { o.visible = false; S.hidden.push(o); } });
    const M = (col, r = .7, x = {}) => { const m = new T.MeshStandardMaterial({ color: col, roughness: r, metalness: 0, ...x }); S.mats.push(m); return m; };
    const B = batcher(), BN = batcher(); // BN: no shadow casting (flat decals, emissive)
    const blobL = [];
    // palette per tier
    const mt = {
      floor: style === 2 ? M('#8e9298', .5, { map: tx.polish, metalness: .02, envMapIntensity: .6 }) : style === 1 ? M('#ffffff', .85, { map: tx.rubber }) : M('#d0c8bc', .92, { map: tx.concrete }),
      wall: style === 2 ? M('#ffffff', .8, { map: tx.acoustic }) : style === 1 ? M('#ffffff', .9, { map: tx.brick }) : M('#ffffff', .95, { map: tx.block }),
      steel: M('#3a3c40', .45, { metalness: .7 }), chrome: M('#b8bcc2', .25, { metalness: .9 }), black: M('#151516', .6), rubberB: M('#1b1b1c', .85),
      red: M('#b3261e', .6), white: M('#e8e6e2', .6), wood: M('#ffffff', .7, { map: tx.wood }), padW: M('#1b1c1f', .55),
      bag: style === 0 ? M('#ffffff', .65, { map: tx.leather }) : M('#ffffff', .5, { map: tx.vinylBag }),
      lamp: M('#ffffff', .4, { emissive: '#ffffff', emissiveIntensity: style === 0 ? 2.2 : 2.6 }), lampWarm: M('#ffffff', .4, { emissive: '#ffe3b8', emissiveIntensity: 2.4 }),
      glass: M('#a9c7d6', .05, { transparent: true, opacity: .18, metalness: .2, depthWrite: false }),
      matA: M('#ffffff', .85, { map: style === 0 ? tx.puzzle : style === 1 ? tx.matBlue : tx.matBlack }), matB: M('#ffffff', .85, { map: tx.matBlue }),
      orange: M('#d9692b', .85), turf: M('#ffffff', .95, { map: tx.turf }), plate: M('#202022', .55), plateC: [M('#b3261e', .5), M('#2a59b5', .5), M('#d8b02b', .5), M('#2f8a3e', .5)],
      cool: M('#dff3fb', .05, { emissive: '#7cc9e6', emissiveIntensity: .35, transparent: true, opacity: .85 }), tubW: M('#f3f3f1', .25), canvas: M('#e9e7e1', .9),
    };
    // ---------- room shell ----------
    const flG = new T.PlaneGeometry(W, D); S.own.push(flG); const fl = new T.Mesh(flG, mt.floor); fl.rotation.x = -PI / 2; fl.receiveShadow = true; root.add(fl);
    const fr = style === 2 ? 4 : 3;
    { const uv = fl.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * W / fr, uv.getY(i) * D / fr); }
    const wallH = H, ws = style === 2 ? 2.5 : style === 1 ? 4 : 2.4;
    B.put(mt.wall, UB, [0, wallH / 2, -hd - .1], [W + .4, wallH, .2], null, [W / ws, wallH / ws * (style === 1 ? 2 : 1)]);
    B.put(mt.wall, UB, [-hw - .1, wallH / 2, 0], [.2, wallH, D], null, [D / ws, wallH / ws * (style === 1 ? 2 : 1)]);
    B.put(mt.wall, UB, [hw + .1, wallH / 2, 0], [.2, wallH, D], null, [D / ws, wallH / ws * (style === 1 ? 2 : 1)]);
    // skirting + wall-base AO strips
    B.put(style === 2 ? mt.black : mt.rubberB, UB, [0, .06, -hd + .01], [W, .12, .03]);
    const ao = new T.MeshBasicMaterial({ map: tx.grad, transparent: true, depthWrite: false, opacity: .75 }); S.mats.push(ao);
    const aoStrip = (p, s, r) => BN.put(ao, UP, p, s, r);
    aoStrip([0, .01, -hd + .45], [W, .9, 1], [-PI / 2, 0, PI]); aoStrip([-hw + .45, .01, 0], [D, .9, 1], [-PI / 2, 0, -PI / 2]); aoStrip([hw - .45, .01, 0], [D, .9, 1], [-PI / 2, 0, PI / 2]);
    aoStrip([0, .45, -hd + .005], [W, .9, 1], [0, 0, 0]); aoStrip([-hw + .005, .45, 0], [D, .9, 1], [0, PI / 2, 0]); aoStrip([hw - .005, .45, 0], [D, .9, 1], [0, -PI / 2, 0]);
    aoStrip([0, H - .45, -hd + .005], [W, .9, 1], [0, 0, PI]);
    // name sign
    const nt = nameTex(ctx.gymName || 'GYM', style); S.ntex = nt;
    const signM = style === 2 ? M('#000', .4, { emissive: '#ffffff', emissiveMap: nt, emissiveIntensity: 1.6, map: nt }) : M('#ffffff', .8, { map: nt });
    const signW = style === 2 ? Math.min(W * .42, 10) : style === 1 ? 6 : 4;
    const sign = new T.Mesh(UP, signM); sign.scale.set(signW, signW / 4, 1); sign.position.set(style === 2 ? 0 : -hw * .15, H * (style === 2 ? .7 : .72), -hd + .03); root.add(sign); S.led = style === 2 ? signM : null;
    if (style === 2) { B.put(mt.black, UB, [sign.position.x, sign.position.y, -hd + .01], [signW + .3, signW / 4 + .3, .04]); }
    // ---------- zones ----------
    const frontZ = hd - 2.7, sled = style === 2 && (L('weights') >= 4 || L('cardio') >= 4), backEndZ = sled ? frontZ - 1.4 : frontZ;
    const ml = L('mats'), matW = cl(W * (.18 + ml * .035), 2.4, 8), matD = cl((backEndZ + hd) * (.6 + ml * .08), 2.4, backEndZ + hd - .4);
    const mx0 = -hw + .25, mz0 = -hd + .25, mcx = mx0 + matW / 2, mcz = mz0 + matD / 2;
    const bl = L('bags'), nbMax = Math.max(1, Math.floor((backEndZ + hd - .8) / 1.5)), nb = Math.min(nbMax, style === 0 ? Math.max(1, Math.ceil(bl / 2)) : bl + (style === 2 ? 1 : 0));
    const bagX = hw - .85;
    const cx = (mx0 + matW + bagX - 1.2) / 2, cspan = bagX - 1.2 - (mx0 + matW);
    // mats (grappling / wrestling room)
    const matH = style === 0 ? .03 : .08;
    B.put(mt.matA, UB, [mcx, matH / 2, mcz], [matW, matH, matD], null, [matW / (style === 0 ? 1.2 : 2), matD / (style === 0 ? 1.2 : 2)]);
    blobL.push([mcx, mcz, matW + .4, matD + .4, .006]);
    if (style >= 1) for (const [p, s] of [[[mx0 + .02, .9, mcz], [.06, 1.8, matD]], [[mcx, .9, mz0 + .02], [matW, 1.8, .06]]]) B.put(mt.padW, UB, p, s); // wall pads
    if (style === 2 && ml >= 4) { // glass partition = separate wrestling room
      const gx = mx0 + matW + .05; BN.put(mt.glass, UB, [gx, 1.4, mcz + .2], [.03, 2.8, matD - .8]); B.put(mt.steel, UB, [gx, 2.82, mcz + .2], [.06, .06, matD - .8]); B.put(mt.steel, UB, [gx, .02, mcz + .2], [.06, .05, matD - .8]);
      for (let z = mz0 + .4; z < mz0 + matD - .3; z += 1.6) B.put(mt.steel, UB, [gx, 1.4, z], [.05, 2.8, .05]);
    }
    if (style === 0) { // tape boundary & worn second mat square
      B.put(M('#e0d6a8', .8), UB, [mcx, matH + .002, mz0 + matD - .02], [matW, .004, .05]);
    }
    // youth zone (front-left corner of the mats)
    // ring / cage
    const cg = L('cage'), ringS = cl(Math.min(cspan * .8, (backEndZ + hd) * .75), 3.4, 6.2);
    S.spar = null; S.pads = null;
    const czRing = -hd + ringS / 2 + .7;
    const both = cg >= 5 && cspan > 11;
    const ringAt = (x, z, s) => { // boxing ring: raised platform, corner posts, ropes, turnbuckle pads
      const ph = .55; B.put(M('#e2ddd0', .9), UB, [x, ph / 2, z], [s, ph, s], null, [2, 2]); B.put(mt.black, UB, [x, ph / 2 - .02, z], [s + .3, ph - .04, s + .3]);
      const ropeM = M('#c22a20', .5), r2 = s / 2 - .1;
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { B.put(mt.chrome, UC, [x + a * r2, ph + .7, z + b * r2], [.05, 1.4, .05]); B.put(mt.red, UB, [x + a * (r2 - .08), ph + .75, z + b * (r2 - .08)], [.12, .7, .12]); }
      for (const y of [.45, .85, 1.25]) { B.put(ropeM, UC8, [x, ph + y, z - r2], [.025, s - .2, .025], [0, 0, PI / 2]); B.put(ropeM, UC8, [x, ph + y, z + r2], [.025, s - .2, .025], [0, 0, PI / 2]); B.put(ropeM, UC8, [x - r2, ph + y, z], [.025, s - .2, .025], [PI / 2, 0, 0]); B.put(ropeM, UC8, [x + r2, ph + y, z], [.025, s - .2, .025], [PI / 2, 0, 0]); }
      for (const a of [-1, 1]) B.put(mt.black, UB, [x + a * .6, .15, z + s / 2 + .25], [.5, .3, .5]); // steps
      blobL.push([x, z, s + 1.4, s + 1.4, .006]);
      return { x, z, y: ph, r: s / 2 - .5 };
    };
    const cageAt = (x, z, R) => { // octagon: canvas floor, padded posts, chain-link fence, top rail
      const ph = .25, chain = tex('chainL2', 64, 64, (c, w, h) => { c.strokeStyle = '#e0e0e0'; c.lineWidth = 7; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, h); c.moveTo(w, 0); c.lineTo(0, h); c.stroke(); }, false);
      B.put(mt.canvas, UC8, [x, ph / 2, z], [R, ph, R], [0, PI / 8, 0]); B.put(mt.black, UC8, [x, ph / 2 - .01, z], [R + .2, ph - .02, R + .2], [0, PI / 8, 0]);
      const logoM = M('#b3261e', .7); B.put(logoM, UC, [x, ph + .003, z], [R * .35, .004, R * .35]); B.put(mt.canvas, UC, [x, ph + .005, z], [R * .27, .004, R * .27]);
      const fm = new T.MeshStandardMaterial({ map: chain, alphaMap: chain, color: '#b9b9b9', transparent: true, alphaTest: .3, side: T.DoubleSide, roughness: .4, metalness: .6, depthWrite: false }); S.mats.push(fm);
      const fh = 1.7, rr = R * Math.cos(PI / 8), side = 2 * R * Math.sin(PI / 8);
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * PI * 2, ax = x + Math.sin(a) * R, az = z + Math.cos(a) * R; B.put(mt.black, UC, [ax, ph + fh / 2, az], [.07, fh + .1, .07]); B.put(mt.padW, UC, [ax, ph + .7, az], [.1, .9, .1]);
        const am = a + PI / 8, mxp = x + Math.sin(am) * rr, mzp = z + Math.cos(am) * rr; if (i === 0) continue; // door side faces camera: open
        const f = new T.Mesh(UP, fm); f.position.set(mxp, ph + fh / 2 + .1, mzp); f.rotation.y = am; f.scale.set(side, fh - .2, 1); f.material.map.repeat.set(1, 1); root.add(f);
        B.put(mt.black, UB, [mxp, ph + fh, mzp], [side, .07, .07], [0, am, 0]); B.put(mt.padW, UB, [mxp, ph + .18, mzp], [side, .25, .1], [0, am, 0]);
      }
      chain.repeat.set(side / .2, (fh - .2) / .2);
      blobL.push([x, z, R * 2.5, R * 2.5, .006]);
      return { x, z, y: ph, r: R * .45 };
    };
    if (cg >= 3 && both) { S.spar = cageAt(cx - ringS * .5, czRing, ringS * .5); S.ring2 = ringAt(cx + ringS * .62, czRing, ringS * .78); }
    else if (cg >= 3) S.spar = cageAt(cx, czRing, ringS * .55);
    else if (cg >= 1) S.spar = ringAt(cx, czRing, ringS * (cg === 1 ? .85 : 1));
    else if (style === 0) { B.put(M('#d8cf8f', .8), UB, [cx, .002, czRing], [2.6, .004, .05]); B.put(M('#d8cf8f', .8), UB, [cx, .002, czRing + 2.6], [2.6, .004, .05]); } // taped "ring"
    // heavy bags along the right wall
    const rail = [bagX, H - .25]; if (nb) B.put(mt.steel, UB, [bagX, rail[1], -hd + .8 + (nb - 1) * .75], [.14, .14, nb * 1.5]);
    if (style >= 1 && nb) for (let i = 0; i < 2; i++) B.put(mt.steel, UB, [bagX + .4, rail[1], -hd + .8 + i * (nb - 1) * 1.5], [.8, .1, .1]);
    for (let i = 0; i < nb; i++) {
      const z = -hd + .8 + i * 1.5, g = new T.Group(); g.position.set(bagX, rail[1], z); root.add(g);
      const water = top && i % 3 === 2, bh = water ? .9 : 1.15, by = 1.0;
      const chainL = rail[1] - by - bh / 2 - .05;
      const ch = new T.Mesh(UC8, mt.chrome); ch.scale.set(.012, chainL, .012); ch.position.y = -chainL / 2; g.add(ch);
      const bg = new T.Mesh(water ? US : UC, water ? M('#2a6fb0', .25, { transparent: true, opacity: .92 }) : mt.bag); bg.castShadow = true;
      if (water) { bg.scale.set(.32, .5, .32); bg.position.y = -chainL - .5; } else { bg.scale.set(.2, bh, .2); bg.position.y = -chainL - bh / 2; }
      g.add(bg); const cap = new T.Mesh(UC, mt.black); cap.scale.set(.205, .06, .205); cap.position.y = -chainL - .03; g.add(cap);
      S.bags.push({ g, ax: 0, az: 0, vx: 0, vz: 0, x: bagX, z, by: rail[1] - chainL - bh / 2 });
      blobL.push([bagX, z, .9, .9]);
    }
    if (bl >= 3 && style >= 1) { // speed bag platform + double-end bag
      const z = -hd + .8 + nb * 1.5 + .2; if (z < backEndZ - .5) { B.put(mt.wood, UB, [hw - .35, 2.05, z], [.6, .06, .7]); B.put(mt.steel, UB, [hw - .05, 1.9, z], [.06, .3, .3]); const sb = new T.Mesh(US, M('#7a1b16', .4)); sb.scale.set(.1, .14, .1); sb.position.set(hw - .4, 1.82, z); root.add(sb); S.speed = sb; }
    }
    // ---------- front strip: recovery, physio, kitchen, cardio, strength (left → right) ----------
    const blocks = [];
    if (L('youth')) blocks.push(['youth', 2.4]);
    const ni = L('ice'); if (ni) blocks.push(['ice', ni * 1.25 + .2]);
    if (L('sauna')) blocks.push(['sauna', 2.3]);
    if (L('medical')) blocks.push(['med', 2.1]);
    if (L('kitchen') && style >= 1) blocks.push(['kitchen', 1.9]);
    const nc = Math.min(L('cardio'), style === 0 ? 1 : 4); if (nc) blocks.push(['cardio', nc * 1.05 + .2]);
    const wl = L('weights'); if (wl) blocks.push(['weights', 1.6 + wl * 1.2]);
    if (style === 0) blocks.push(['clutter', 2.2]);
    let need = blocks.reduce((s, b) => s + b[1] + .3, 0), avail = W - .6, kx = Math.min(1, avail / need), bx = -hw + .3;
    const fz = (frontZ + hd) / 2 + .1;
    S.slots = { lift: [], run: [], tub: [], skip: [], free: [] };
    for (const [id, w0] of blocks) {
      const w = w0 * kx, x0 = bx; bx += (w0 + .3) * kx; const xc = x0 + w / 2;
      if (id === 'youth') { B.put(mt.orange, UB, [xc, .04, fz], [w, .08, 2.2], null, [2, 2]); S.slots.skip.push([xc, fz + .2]); blobL.push([xc, fz, w + .3, 2.5, .006]); }
      if (id === 'ice') for (let i = 0; i < ni; i++) { const x = x0 + .7 + i * 1.25 * kx; B.put(mt.tubW, UC, [x, .38, fz], [.52, .76, .52]); B.put(mt.chrome, UC, [x, .77, fz], [.54, .03, .54]); BN.put(mt.cool, UC, [x, .7, fz], [.47, .02, .47]); S.slots.tub.push([x, fz]); blobL.push([x, fz, 1.5, 1.5]); }
      if (id === 'sauna') { B.put(mt.wood, UB, [xc, 1.15, fz - .1], [w, 2.3, 2], null, [2, 2]); const gl = M('#ffcf8a', .3, { emissive: '#ff9b3d', emissiveIntensity: 1.2 }); BN.put(gl, UB, [xc + .3, 1.2, fz + .91], [.5, 1.3, .02]); B.put(mt.wood, UB, [xc - .3, 1.05, fz + .92], [.8, 2, .04]); blobL.push([xc, fz, w + .8, 2.8]); }
      if (id === 'med') { B.put(mt.steel, UB, [xc, .35, fz], [.6, .7, 1.8]); B.put(M('#2f5f8f', .5), UB, [xc, .75, fz], [.7, .12, 1.9]); B.put(M('#f0f0f0', .7), UB, [xc, .82, fz - .7], [.5, .06, .4]); B.put(mt.white, UB, [xc + .75, .6, fz - .5], [.5, 1.2, .5]); const cr = M('#d23', .4, { emissive: '#c11', emissiveIntensity: .8 }); BN.put(cr, UB, [xc + .75, 1.55, fz - .5], [.36, .1, .02]); BN.put(cr, UB, [xc + .75, 1.55, fz - .5], [.1, .36, .02]); blobL.push([xc, fz, 1.4, 2.6]); }
      if (id === 'kitchen') { B.put(mt.wood, UB, [xc, .55, fz], [w, 1.1, .7], null, [2, 1]); B.put(mt.white, UB, [xc, 1.12, fz], [w + .1, .05, .8]); for (let i = 0; i < 3; i++) B.put(M(['#7ad13b', '#ff8a1f', '#e84a8a'][i], .3), UC, [xc - .5 + i * .45, 1.27, fz], [.06, .25, .06]); B.put(mt.chrome, UB, [xc + .55, 1.3, fz - .1], [.25, .35, .25]); blobL.push([xc, fz, w + .6, 1.4]); }
      if (id === 'cardio') for (let i = 0; i < nc; i++) { // treadmills (assault bike at odd slots in style 2)
        const x = x0 + .6 + i * 1.05 * kx, z = fz; B.put(mt.black, UB, [x, .12, z], [.75, .24, 1.9]); B.put(mt.rubberB, UB, [x, .245, z + .1], [.55, .01, 1.6]); B.put(mt.steel, UB, [x - .33, .75, z - .75], [.05, 1.1, .05]); B.put(mt.steel, UB, [x + .33, .75, z - .75], [.05, 1.1, .05]); B.put(mt.black, UB, [x, 1.32, z - .82], [.75, .28, .22], [-.5, 0, 0]);
        BN.put(M('#7fe0ff', .3, { emissive: '#36a6d8', emissiveIntensity: 1.2 }), UP, [x, 1.36, z - .7], [.4, .14, 1], [-.5 - PI / 2 + PI / 2, 0, 0]);
        S.slots.run.push([x, z + .05]); blobL.push([x, z, 1.3, 2.4]);
      }
      if (id === 'weights') {
        const nr = wl >= 5 ? 3 : wl >= 4 ? 2 : wl >= 3 ? 1 : 0, sx = x0 + .3;
        if (style >= 1) { B.put(M('#ffffff', .8, { map: tx.rubber }), UB, [xc, .015, fz], [w, .03, 2.3], null, [w / 2, 1.2]); }
        let px = sx;
        for (let r = 0; r < nr; r++) { // squat rack w/ platform, bar & plates
          const x = px + .9; px += 1.9 * kx;
          if (style === 2) B.put(mt.wood, UB, [x, .025, fz], [1.8, .05, 2.2], null, [1, 1]);
          for (const a of [-1, 1]) for (const b of [-1, 1]) B.put(mt.steel, UB, [x + a * .6, 1.15, fz - .55 + b * .35], [.07, 2.3, .07]);
          for (const a of [-1, 1]) B.put(mt.steel, UB, [x + a * .6, 2.3, fz - .55], [.07, .07, .77]);
          B.put(mt.steel, UB, [x, 2.3, fz - .2], [1.27, .07, .07]); B.put(mt.chrome, UC, [x, 1.4, fz - .55], [.018, 1.9, .018], [0, 0, PI / 2]);
          for (const a of [-1, 1]) for (let k = 0; k < 3; k++) B.put(k ? mt.plate : mt.plateC[r % 4], UC, [x + a * (.75 + k * .05), 1.4, fz - .55], [.22 - k * .02, .04, .22 - k * .02], [0, 0, PI / 2]);
          S.slots.lift.push([x, fz + .1]); blobL.push([x, fz - .3, 2, 2.2]);
        }
        // dumbbell rack + bench (always) and plate tree
        const dx = px + .2; B.put(mt.steel, UB, [dx + .7, .45, fz - .7], [1.5, .06, .4]); B.put(mt.steel, UB, [dx + .7, .25, fz - .7], [1.5, .5, .06]);
        for (let i = 0; i < 6; i++) for (const a of [-1, 1]) B.put(mt.black, UC8, [dx + .1 + i * .24 + a * .07, .53, fz - .7], [.05 + i * .006, .07, .05 + i * .006], [0, 0, PI / 2]);
        B.put(mt.black, UB, [dx + .7, .25, fz + .3], [.3, .45, 1.1]); B.put(mt.padW, UB, [dx + .7, .5, fz + .3], [.32, .08, 1.15]);
        if (!nr) S.slots.lift.push([dx + .7, fz + 1.05]);
        blobL.push([dx + .7, fz - .2, 2.2, 2.2]);
        if (wl >= 2) { const tx0 = Math.min(dx + 1.75, x0 + w - .3); B.put(mt.steel, UC, [tx0, .6, fz + .6], [.04, 1.2, .04]); for (let k = 0; k < 5; k++) B.put(k % 2 ? mt.plate : mt.plateC[k % 4], UC, [tx0, .25 + k * .2, fz + .6], [.24 - k * .02, .04, .24 - k * .02], [PI / 2, 0, 0]); }
        S.slots.skip.push([xc - .4, fz - 1.7]);
      }
      if (id === 'clutter') { // garage clutter: tyre stack, boxes, folding chair, whiteboard, water jug, kettlebells
        for (let k = 0; k < 3; k++) B.put(mt.rubberB, UT, [xc - .5, .13 + k * .24, fz - .3], [.38, .38, 1.6], [PI / 2, 0, k * .3]);
        B.put(M('#a88a5c', .9), UB, [xc + .5, .25, fz - .6], [.6, .5, .5], [0, .2, 0]); B.put(M('#b39466', .9), UB, [xc + .45, .7, fz - .6], [.5, .4, .45], [0, -.15, 0]);
        for (let k = 0; k < 3; k++) B.put(mt.black, US, [xc + .2 + k * .3, .12, fz + .5], [.12, .12, .12]);
        B.put(M('#6fa7c8', .1, { transparent: true, opacity: .8 }), UC, [xc - .2, .3, fz + .6], [.14, .45, .14]);
        blobL.push([xc, fz, 2.4, 2]);
      }
    }
    if (style >= 1 && (L('weights') >= 3 || L('cardio') >= 3)) {
      const fx0 = cx + Math.min(cspan * .25, 3), fz0 = Math.min(frontZ - (sled ? 2.2 : 1), czRing + ringS * .5 + 1.6);
      for (let k = 0; k < 3; k++) B.put(mt.wood, UB, [fx0 + k * .75, .2 + k * .1, fz0], [.6, .4 + k * .2, .5], [0, k * .2, 0]);
      for (let k = 0; k < 2; k++) B.put(mt.black, UC, [fx0 - 1.2, .4, fz0 - .4 + k * .3], [.02, 3, .02], [PI / 2, 0, (k - .5) * .1]);
      B.put(mt.steel, UB, [fx0 - 1.2, .25, fz0 - 1.9], [.3, .5, .3]);
      for (let k = 0; k < 4; k++) { B.put(mt.black, US, [fx0 + 2.6 + k * .32, .13, fz0 + .2], [.13, .13, .13]); B.put(mt.black, UT, [fx0 + 2.6 + k * .32, .3, fz0 + .2], [.06, .06, .06]); }
      blobL.push([fx0 + .7, fz0, 3, 1.4], [fx0 - 1.2, fz0 - .4, .8, 3.2]);
    }
    // free spots for skipping / shadow boxing
    S.slots.skip.push([cx + (S.spar ? ringS * .65 : 0), Math.min(frontZ - .9, czRing + ringS * .5 + 1.1)]);
    if (style === 0) S.slots.skip.push([cx + .3, czRing + 1.2]);
    // sled lane
    if (sled) {
      const lz = frontZ - .7, lx0 = mx0 + 1, lw = Math.min(W * .55, 12);
      B.put(mt.turf, UB, [lx0 + lw / 2, .01, lz], [lw, .02, 1.2], null, [lw / 3, 1]);
      S.sled = { x0: lx0 + .8, x1: lx0 + lw - 1.2, z: lz };
    }
    // ---------- walls: decor ----------
    if (style === 0) { // roll-up door, workbench, whiteboard, poster, exposed conduit
      const dx = hw * .35; B.put(M('#ffffff', .5, { map: tx.corr, metalness: .4 }), UB, [dx, 1.3, -hd + .02], [2.8, 2.6, .05], null, [1, 4]); B.put(mt.steel, UB, [dx, 2.65, -hd + .1], [3, .22, .22]);
      B.put(M('#ffffff', .7, { map: tx.board }), UB, [-hw + .02, 1.6, frontZ - 1.6], [.04, .9, 1.4]);
      B.put(M('#ffffff', .7, { map: tx.poster }), UB, [hw - .02, 1.9, frontZ - .2], [.03, 1.05, .7]);
      B.put(mt.steel, UB, [0, H - .3, -hd + .08], [W, .05, .05]); B.put(mt.steel, UB, [-hw + .08, H - .3, 0], [.05, .05, D]);
    }
    if (style === 1) { // mirror wall, windows w/ daylight, posters
      const mir = M('#c8d4dc', .03, { metalness: 1, envMapIntensity: 1.4 }); B.put(mir, UB, [hw - .03, 1.3, frontZ - 2.4], [.02, 1.8, Math.min(4, D * .3)]);
      const win = M('#bcd8f0', .2, { emissive: '#9cc4e8', emissiveIntensity: 1.5 }); for (const x of [-hw * .55, hw * .45]) { BN.put(win, UB, [x, H - 1.1, -hd + .02], [2.4, 1, .04]); B.put(mt.black, UB, [x, H - 1.1, -hd + .01], [2.55, 1.15, .03]); }
      for (let i = 0; i < 2; i++) B.put(M('#ffffff', .7, { map: tx.poster }), UB, [-hw + .03, 2.1, mcz + matD / 2 + .9 + i * 1], [.03, 1.05, .7]);
    }
    if (style === 2) { // LED accent strips, wall frame, lockers (amen)
      const led = M('#000', .5, { emissive: '#ff3b22', emissiveIntensity: 2.2 }); S.ledStrip = led;
      BN.put(led, UB, [0, H - .5, -hd + .04], [W, .04, .03]); BN.put(led, UB, [-hw + .04, H - .5, 0], [.03, .04, D]); BN.put(led, UB, [hw - .04, H - .5, 0], [.03, .04, D]); BN.put(led, UB, [0, .14, -hd + .04], [W, .03, .02]);
      if (L('amen')) { const n = Math.min(L('amen') * 3, 14), lx = sign.position.x + signW / 2 + .6; for (let i = 0; i < n; i++) { const x = lx + i * .5; if (x > bagX - 1.5) break; B.put(M(i % 2 ? '#2a2c31' : '#33363c', .5, { metalness: .4 }), UB, [x, 1, -hd + .3], [.48, 2, .5]); } }
      // glass-walled office / film room (scout)
      if (L('scout') && !both) { const ox = -hw * .2; BN.put(mt.glass, UB, [ox, 1.3, -hd + 1.5], [3, 2.6, .03]); for (let i = 0; i < 2; i++) BN.put(M('#000', .3, { emissive: '#3a78c8', emissiveIntensity: 1 }), UB, [ox - .6 + i * 1.2, 1.4, -hd + .1], [1, .6, .04]); }
    } else if (L('amen')) { const n = Math.min(L('amen') * 2, 8); for (let i = 0; i < n; i++) B.put(M(i % 2 ? '#47536a' : '#3d475c', .5, { metalness: .3 }), UB, [-hw + .3, .95, frontZ - .5 - i * .5 - (style === 0 ? 2 : 0)], [.5, 1.9, .48]); }
    if (L('scout') && style < 2) { B.put(mt.wood, UB, [hw - 1.8, .75, -hd + .5], [1.6, .05, .7]); B.put(M('#000', .3, { emissive: '#3a78c8', emissiveIntensity: 1 }), UB, [hw - 1.8, 1.15, -hd + .25], [.8, .5, .04]); }
    // trophies / belts shelf
    const belts = ctx.belts || 0;
    if (belts) { const sx0 = sign.position.x - signW / 2 + .2; B.put(mt.wood, UB, [sx0 + .9, sign.position.y - signW / 8 - .4, -hd + .15], [2, .06, .3]); for (let i = 0; i < Math.min(belts, 6); i++) B.put(M('#e8c547', .2, { metalness: .9 }), UB, [sx0 + .2 + i * .3, sign.position.y - signW / 8 - .25, -hd + .2], [.22, .24, .04]); }
    // ---------- lighting ----------
    const hemi = new T.HemisphereLight(style === 0 ? 0xcfe0ff : 0xfff1e0, style === 2 ? 0x2a2a30 : 0x3a2c25, style === 0 ? .32 : style === 1 ? .55 : .35); root.add(hemi);
    const sun = new T.DirectionalLight(style === 2 ? 0xfff0dc : style === 0 ? 0xe8f2ff : 0xfff4e6, style === 0 ? .9 : style === 1 ? 1.05 : 1.15);
    sun.position.set(style === 2 ? -W * .25 : 2, H + 8, style === 2 ? -2 : 4); sun.target.position.set(0, 0, 0); root.add(sun); root.add(sun.target); sun.castShadow = true;
    const sc = Math.max(hw, hd) + 1; Object.assign(sun.shadow.camera, { left: -sc, right: sc, top: sc, bottom: -sc, near: 1, far: H + 20 }); sun.shadow.mapSize.set(low ? 512 : 1024, low ? 512 : 1024); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; S.sun = sun;
    { const cg = new T.Mesh(UP, M(style === 2 ? '#111114' : style === 1 ? '#2a2622' : '#3a3936', .9)); cg.rotation.x = PI / 2; cg.scale.set(W, D, 1); cg.position.y = H; root.add(cg); }
    // ceiling fixtures
    const fx = style === 0 ? 2 : style === 1 ? 3 : 4, fzN = style === 0 ? 2 : 3;
    for (let i = 0; i < fx; i++) for (let j = 0; j < fzN; j++) {
      const x = -hw + (i + .5) * W / fx, z = -hd + (j + .5) * (D - (style === 1 ? 3.5 : 1)) / fzN, y = H - (style === 0 ? .35 : .5);
      if (style === 0) { B.put(mt.steel, UB, [x, y + .05, z], [1.3, .06, .2]); if (i === 1 && j === 0) { const fm = M('#ffffff', .4, { emissive: '#e8f4ff', emissiveIntensity: 2.2 }); S.flick = fm; BN.put(fm, UC8, [x, y, z], [.03, 1.2, .03], [0, 0, PI / 2]); } else BN.put(mt.lamp, UC8, [x, y, z], [.03, 1.2, .03], [0, 0, PI / 2]); B.put(mt.steel, UB, [x, (y + H) / 2, z], [.01, H - y, .01]); }
      else if (style === 1) { B.put(mt.steel, UC, [x, y + .1, z], [.35, .25, .35]); BN.put(mt.lampWarm, UC, [x, y - .03, z], [.3, .02, .3]); B.put(mt.steel, UB, [x, (y + H) / 2 + .1, z], [.015, H - y, .015]); }
      else { B.put(mt.black, UB, [x, y + .03, z], [2.2, .06, .1]); BN.put(mt.lamp, UB, [x, y - .005, z], [2.1, .02, .07]); }
    }
    // a few warm/cool point lights to model the space
    const pl = (col, int, p, dist) => { const l = new T.PointLight(col, int, dist, 2); l.position.set(p[0], p[1], p[2]); root.add(l); return l; };
    if (!low) {
      if (style === 0) S.flickL = pl(0xdbe9ff, 3, [-hw + W / 4, H - .6, -hd + (D - 1) / 4], 9);
      if (style === 1) { pl(0xffd9a8, 6, [cx, H - .7, czRing], 12); pl(0xffd9a8, 4, [mcx, H - .7, mcz], 10); }
      if (style === 2) { pl(0xff4a2a, 6, [sign.position.x, 1.6, -hd + 1.4], 10); pl(0xfff0e0, 8, [cx, H - 1, czRing], 16); }
    }
    // skylights + volumetric shafts (top tier)
    S.beams = [];
    if (style === 2) {
      const sk = M('#ffffff', .2, { emissive: '#fff6e8', emissiveIntensity: 3 });
      const sks = top ? [[-hw * .45, -hd * .35], [0, -hd * .35], [hw * .45, -hd * .35], [-hw * .45, hd * .2], [hw * .45, hd * .2]] : [[-hw * .3, -hd * .3], [hw * .3, -hd * .3]];
      for (const [x, z] of sks) { BN.put(sk, UP, [x, H - .02, z], [2.4, 1.6, 1], [PI / 2, 0, 0]); if (!low && ctx.beam && z < 0) S.beams.push(ctx.beam(root, new V3(x, H, z), new V3(x + W * .06, 0, z + 1.2), 0xfff1dc, 1.5, top ? .7 : .5)); }
      // fake glossy reflections of the LED sign + skylights on the polished floor
      const rm = new T.MeshBasicMaterial({ map: tx.glow, color: '#ff6a3a', transparent: true, opacity: .22, depthWrite: false, blending: T.AdditiveBlending }); S.mats.push(rm);
      BN.put(rm, UP, [sign.position.x, .015, -hd + 1.4], [signW * 1.1, 2.6, 1], [-PI / 2, 0, 0]);
      const rm2 = new T.MeshBasicMaterial({ map: tx.glow, color: '#fff4e6', transparent: true, opacity: .06, depthWrite: false, blending: T.AdditiveBlending }); S.mats.push(rm2);
      for (const [x, z] of sks) BN.put(rm2, UP, [x + W * .06, .016, z + 1.2], [3.2, 2.4, 1], [-PI / 2, 0, 0]);
      scene.fog = new T.FogExp2(0x121216, .012);
    } else scene.fog = null;
    scene.background = new T.Color(style === 2 ? '#0c0c0f' : style === 1 ? '#1b1513' : '#141414');
    if (ctx.env) scene.environment = ctx.env; S.mt = mt;
    B.build(root, true, true); BN.build(root, false, true);
    S.statBlob = blobs(root, tx, blobL, .55);
    // ---------- characters ----------
    buildActors(ctx, PX);
    // camera framing
    S.R = Math.max(W, D * 1.25);
    S.target = new V3(0, .9, 0);
    S.shots = tourShots();
    return S;
  }

  // ---------- actors: fighters + members + coaches with looping drills ----------
  const SKN = ['#f1c9a5', '#e0ac85', '#c68e65', '#a86f4a', '#7d4f32', '#5a3a26', '#f5d5b8'], HR = ['#1b1410', '#3b2516', '#6b4423', '#a07240', '#222'];
  function person(ctx, kind, f) {
    let c;
    if (f) c = ctx.makeChar(f.look, ctx.charOpts ? ctx.charOpts(f) : { fid: f.id });
    else if (kind === 'coach') { const shc = pk(['#111', '#1d1f24', '#b3261e']); c = ctx.makeChar({ skin: pk(SKN), hair: pk(HR), shorts: '#222', bald: Math.random() < .35, beard: Math.random() < .5 }, { h: rnd(1.7, 1.88), bulk: rnd(1, 1.2), noGloves: true, shirt: shc, outfit: { shirt: shc, pants: pk(['#16171a', '#2a2d33']) }, fid: 'coach' + Math.floor(Math.random() * 1e6), mus: .4, fat: rnd(.2, .4), age: Math.floor(rnd(32, 55)) }); }
    else { const shc = pk(['#555', '#3a5f8f', '#777', '#4a4a6a', '#8a3b3b', '#2f6b4f', '#111', '#ddd']); const shirtless = kind === 'fighter'; c = ctx.makeChar({ skin: pk(SKN), hair: pk(HR), shorts: pk(['#111', '#1d3f9a', '#b3261e', '#333', '#2f6b4f']), bald: Math.random() < .3, beard: Math.random() < .3 }, shirtless ? { h: rnd(1.7, 1.9), bulk: rnd(.95, 1.15), fid: 'm' + Math.floor(Math.random() * 1e6), mus: rnd(.45, .75), fat: rnd(.08, .2), gloves: pk(['#b3261e', '#111', '#1d3f9a']) } : { h: rnd(1.62, 1.9), bulk: rnd(.85, 1.15), noGloves: true, shirt: shc, outfit: { shirt: shc, pants: pk(['#222', '#2a3d5c', '#3b3f46', '#111']) }, fid: 'm' + Math.floor(Math.random() * 1e6), mus: rnd(.3, .6), fat: rnd(.1, .4), age: Math.floor(rnd(18, 45)) }); }
    if (f) { c.f = f; c.root.userData.fid = f.id; } S.root.add(c.root); c.ph = Math.random() * 10; S.actors.push(c); return c;
  }
  function buildActors(ctx, PX) {
    const P3 = ctx.POSE3, sl = S.sl, cap = Math.round([0, 4, 6, 9, 12, 15][sl] * (S.low ? .6 : 1));
    const fighters = (ctx.fighters || []).slice(0, cap), fq = fighters.slice();
    const takeF = pref => { let i = fq.findIndex(f => !f.inj && pref.includes((f.focus || 'balanced'))); if (i < 0) i = fq.findIndex(f => !f.inj); return i >= 0 ? fq.splice(i, 1)[0] : null; };
    let n = 0; const room = k => n + k <= cap;
    const A = (kind, fn) => { S.anims.push(fn); };
    const look = (c, x, z) => Math.atan2(x - c.root.position.x, z - c.root.position.z);
    const place = (c, x, y, z, ry) => { c.root.position.set(x, y, z); c.root.rotation.y = ry; c.bx = x; c.bz = z; c.by = y; };
    const strike = ['jab', 'cross', 'hook', 'jab', 'cross', 'upper', 'leg', 'body'];
    // 1) pads: coach + fighter (mats centre, or ring when no mats space)
    const padSpot = S.spar && !S.ring2 && S.sl <= 2 ? S.spar : null;
    const J = {}; J.pads = () => { if (!room(2)) return;
      const f = takeF(['striking', 'balanced']), a = person(ctx, 'fighter', f), co = person(ctx, 'coach'); n += 2;
      const p = padSpot || { x: -S.hw + .25 + Math.min(S.W * .3, 5) * .5 + .2, z: S.sl <= 2 ? -.2 : -S.hd * .25, y: S.style === 0 ? .03 : .08 };
      place(a, p.x - .55, p.y, p.z, PI / 2); place(co, p.x + .55, p.y, p.z, -PI / 2);
      const padM = new T.MeshStandardMaterial({ color: '#1a1a1a', roughness: .5 }); S.mats.push(padM); const padR = new T.MeshStandardMaterial({ color: '#c22a20', roughness: .5 }); S.mats.push(padR);
      for (const s of ['lE', 'rE']) { const pd = new T.Mesh(UB, padM); pd.scale.set(.13, .2, .07); pd.position.set(0, -.3, -.06); co.J[s].add(pd); const ring = new T.Mesh(UC, padR); ring.scale.set(.04, .075, .04); ring.rotation.x = PI / 2; ring.position.set(0, -.3, -.1); co.J[s].add(ring); }
      const seq = ['guard', 'jab', 'cross', 'guard', 'hook', 'cross', 'guard', 'jab', 'jab', 'cross', 'guard', 'leg', 'guard', 'slip', 'hook'];
      A('pads', (t, dt) => {
        const b = Math.floor((t + a.ph) * 2.8), q = seq[b % seq.length], ph = ((t + a.ph) * 2.8) % 1;
        ctx.applyPose(a, P3[q], Math.min(1, dt * 14)); a.J.body.position.y += Math.sin(t * 6) * .012;
        const hitting = q !== 'guard' && q !== 'slip';
        ctx.applyPose(co, q === 'leg' ? PX.padLow : hitting && ph < .45 ? PX.padHit : PX.padUp, Math.min(1, dt * 12));
        const sway = Math.sin(t * .6 + a.ph) * .25; a.root.position.z = a.bz + sway; co.root.position.z = co.bz + sway + Math.sin(t * 1.3) * .05;
        co.root.position.x = co.bx + (hitting && ph < .4 ? .05 : 0);
      });
    };
    // 2) heavy bags
    J.bag = i => { const bg = S.bags[i];
      if (!bg || !room(1)) return;
      const f = takeF(['striking', 'balanced', 'sparring']), c = person(ctx, 'fighter', f); n++;
      place(c, bg.x - .78, 0, bg.z + .05, PI / 2); c.ph = i * 1.7;
      let lastB = -1;
      A('bag', (t, dt) => {
        const tt = t * (2.2 + (i % 3) * .3) + c.ph, b = Math.floor(tt), q = b % 3 === 0 ? 'guard' : strike[(b * 7 + i) % strike.length];
        ctx.applyPose(c, P3[q], Math.min(1, dt * 13)); c.J.body.position.y += Math.sin(t * 5 + i) * .01;
        if (b !== lastB) { lastB = b; if (q !== 'guard') { const k = q === 'leg' || q === 'body' ? 1.6 : q === 'hook' ? 1.1 : .8; bg.vx += .9 * k; bg.vz += (q === 'hook' ? .9 : (Math.random() - .5) * .5) * k; } }
        c.root.position.x = c.bx - Math.max(0, bg.ax) * .5 * 1.1; c.root.position.z = c.bz + Math.sin(t * .7 + i) * .12;
      });
    };
    // 3) sparring pair in cage/ring (+ second ring pair)
    J.spar = sp => {
      if (!sp || !room(2)) return;
      const a = person(ctx, 'fighter', takeF(['sparring', 'balanced', 'striking'])), b = person(ctx, 'fighter', takeF(['sparring', 'balanced', 'striking'])); n += 2;
      const off = Math.random() * 6;
      const SA = ['guard', 'jab', 'cross', 'guard', 'slip', 'hook', 'guard', 'leg', 'guard', 'jab', 'body', 'guard'], SB = ['guard', 'slip', 'hit', 'guard', 'jab', 'guard', 'cross', 'guard', 'guard', 'slip', 'hit', 'guard'];
      A('spar', (t, dt) => {
        const th = (t + off) * .35, r = Math.min(.8, sp.r), dx = Math.sin(th) * r, dz = Math.cos(th) * r;
        a.root.position.set(sp.x - dx, sp.y, sp.z - dz); b.root.position.set(sp.x + dx, sp.y, sp.z + dz);
        a.root.rotation.y = Math.atan2(dx, dz); b.root.rotation.y = Math.atan2(-dx, -dz);
        const k = Math.floor((t + off) * 2.2), sw = Math.floor((t + off) / 6) % 2;
        ctx.applyPose(sw ? b : a, P3[SA[k % SA.length]], Math.min(1, dt * 12)); ctx.applyPose(sw ? a : b, P3[SB[k % SB.length]], Math.min(1, dt * 12));
        a.J.body.position.y += Math.sin(t * 5.5) * .012; b.J.body.position.y += Math.sin(t * 5.5 + 1.3) * .012;
      });
    };
    // 4) wrestling drill (shoot/sprawl) and BJJ pair on the mats
    const mW = cl(S.W * (.18 + (facOf(S.ctx.fac, 'mats')) * .035), 2.4, 8), mcx = -S.hw + .25 + mW / 2, my = S.style === 0 ? .03 : .08;
    J.wrestle = () => { if (facOf(S.ctx.fac, 'mats') < 2 || !room(2)) return;
      const a = person(ctx, 'fighter', takeF(['wrestling', 'balanced'])), b = person(ctx, 'fighter', takeF(['wrestling', 'grappling', 'balanced'])); n += 2;
      const z = -S.hd + 1.4; place(a, mcx - .6, my, z, PI / 2); place(b, mcx + .6, my, z, -PI / 2);
      A('wrestle', (t, dt) => {
        const ph = (t * .7) % 2, shoot = ph > 1 && ph < 1.55;
        ctx.applyPose(a, shoot ? P3.shoot : P3.guard, Math.min(1, dt * 9)); ctx.applyPose(b, shoot && ph > 1.15 ? P3.sprawl : P3.guard, Math.min(1, dt * 9));
        a.root.position.x = a.bx + (shoot ? .35 : 0) * Math.min(1, (ph - 1) * 4);
      });
    };
    J.bjj = () => { if (facOf(S.ctx.fac, 'mats') < 3 || !room(2)) return;
      const a = person(ctx, 'fighter', takeF(['grappling', 'balanced'])), b = person(ctx, 'fighter', takeF(['grappling', 'wrestling', 'balanced'])); n += 2;
      const z = Math.min(-S.hd + 3.6, S.hd - 4); place(a, mcx, my, z, 0); place(b, mcx, my, z + .05, 0);
      A('bjj', (t, dt) => {
        const ph = Math.floor(t / 3.5) % 3; ctx.applyPose(a, P3[ph === 2 ? 'subTop' : ph === 1 ? 'gnpUp' : 'top'], Math.min(1, dt * 5)); ctx.applyPose(b, P3.bottom, Math.min(1, dt * 5));
        a.J.body.position.y += Math.sin(t * 2) * .01; b.root.position.z = b.bz - .55;
      });
    };
    // 5) strength: squats / overhead press
    J.lift = i => { if (!S.slots.lift[i]) return; const [x, z] = S.slots.lift[i];
      if (!room(1)) return; const c = person(ctx, i % 2 ? 'member' : 'fighter', takeF(['strength'])); n++;
      place(c, x, 0, z - .45, PI); c.bar.visible = true;
      A('lift', (t, dt) => { const ph = Math.sin((t + i * 1.3) * 1.5); ctx.applyPose(c, ph > 0 ? P3.squatU : P3.squatD, Math.min(1, dt * 3.2)); });
    };
    // 6) cardio: treadmill runners
    J.run = i => { if (!S.slots.run[i]) return; const [x, z] = S.slots.run[i];
      if (!room(1)) return; const c = person(ctx, 'member', takeF(['cardio'])); n++;
      place(c, x, .25, z, PI);
      A('run', (t, dt) => { ctx.applyPose(c, P3[Math.floor((t + i * .2) * 5.5) % 2 ? 'run1' : 'run2'], Math.min(1, dt * 12)); c.J.body.position.y += Math.abs(Math.sin((t + i * .2) * 5.5 * PI)) * .03; });
    };
    // 7) sled push
    J.sled = () => { if (!S.sled || !room(1)) return;
      const c = person(ctx, 'fighter', takeF(['cardio', 'strength', 'balanced'])); n++;
      const sl = new T.Group(); S.root.add(sl); const sm = new T.Mesh(UB, S.mt.black); sm.scale.set(.9, .15, .7); sm.position.y = .08; sl.add(sm);
      for (const a of [-1, 1]) { const p = new T.Mesh(UC, S.mt.steel); p.scale.set(.03, 1.1, .03); p.position.set(.35, .6, a * .25); p.rotation.z = -.35; sl.add(p); const pl = new T.Mesh(UC, S.mt.plateC[0]); pl.scale.set(.22, .05, .22); pl.position.set(-.2 + a * .05, .22 + (a + 1) * .03, 0); sl.add(pl); }
      sl.traverse(o => { if (o.isMesh) o.castShadow = true; });
      A('sled', (t, dt) => {
        const L = S.sled.x1 - S.sled.x0, u = (t * .55) % (2 * L), dir = u < L ? 1 : -1, x = S.sled.x0 + (u < L ? u : 2 * L - u);
        if (dir > 0) { sl.position.set(x + .85, 0, S.sled.z); c.root.position.set(x, 0, S.sled.z); c.root.rotation.y = PI / 2; ctx.applyPose(c, Math.floor(t * 3.2) % 2 ? PX.sled1 : PX.sled2, Math.min(1, dt * 8)); }
        else { sl.position.set(S.sled.x1 + .85, 0, S.sled.z); c.root.position.set(x, 0, S.sled.z - .9); c.root.rotation.y = -PI / 2; ctx.applyPose(c, P3[Math.floor(t * 3) % 2 ? 'walkA' : 'walkB'], Math.min(1, dt * 6)); }
      });
    };
    // 8) cold tubs
    J.tub = i => { if (!S.slots.tub[i]) return; const [x, z] = S.slots.tub[i];
      if (!room(1) || i > 1) return; const f = fq.find(f => f.inj) || null; if (f) fq.splice(fq.indexOf(f), 1);
      const c = person(ctx, 'fighter', f); n++; place(c, x, -.5, z, PI * .9);
      A('tub', (t, dt) => { ctx.applyPose(c, PX.tub, Math.min(1, dt * 4)); c.J.head.rotation.y = Math.sin(t * .3 + i) * .4; });
    };
    // 9) skipping rope (fill remaining slots)
    J.skip = i => { if (!S.slots.skip[i]) return; const [x, z] = S.slots.skip[i];
      if (!room(1)) return; const c = person(ctx, 'fighter', takeF(['cardio', 'balanced', 'striking'])); n++;
      place(c, x, 0, z, -.4 + i * .5);
      const pts = []; for (let k = 0; k <= 16; k++) { const a = k / 16 * PI; pts.push(new V3(-.3 - Math.sin(a) * .15 + (k / 16) * .6 + Math.sin(a) * .3 * (k / 16 - .5) * 0, -Math.sin(a) * 1.05, 0)); }
      pts.forEach((p, k) => { p.x = -.32 + .64 * k / 16; });
      const rg = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 20, .007, 4, false); S.own.push(rg);
      const rope = new T.Mesh(rg, S.mt.red); const piv = new T.Group(); piv.position.set(0, .82, .12); piv.add(rope); c.root.add(piv);
      A('skip', (t, dt) => { const w = (t + i) * 2.4; piv.rotation.x = -w * PI * 2; const up = Math.abs(Math.sin(w * PI)); ctx.applyPose(c, up > .5 ? PX.skipA : PX.skipB, Math.min(1, dt * 14)); c.root.position.y = up * .07; });
    };
    const order = [['pads'], ['spar', S.spar], ['bag', 0], ['bag', 1], ['wrestle'], ['lift', 0], ['run', 0], ['sled'], ['skip', 0], ['bjj'], ['spar', S.ring2], ['bag', 2], ['tub', 0], ['run', 1], ['lift', 1], ['skip', 1], ['bag', 3], ['tub', 1], ['lift', 2], ['bag', 4], ['run', 2], ['skip', 2], ['bag', 5], ['run', 3]];
    for (const [k, a] of order) J[k](a);
    // 10) any leftover roster fighters shadowbox around the free floor
    while (fq.length && room(1)) {
      const f = fq.shift(), c = person(ctx, 'fighter', f); n++; const x = rnd(-S.hw * .3, S.hw * .3), z = rnd(S.hd - 4, S.hd - 3);
      place(c, x, 0, z, rnd(-1, 1)); const sq = ['guard', 'jab', 'cross', 'guard', 'slip', 'hook', 'guard', 'leg']; const o = Math.random() * 5;
      A('shadow', (t, dt) => { ctx.applyPose(c, P3[f.inj ? 'crutch' : sq[Math.floor((t + o) * 2.4) % sq.length]], Math.min(1, dt * 12)); if (!f.inj) c.root.rotation.y += Math.sin(t * .5 + o) * dt * .3; });
    }
    // 11) roaming coach: walks between drills, watches with arms folded, points
    if (room(1) || S.sl >= 3) {
      const co = person(ctx, 'coach'); const tg = S.actors.filter(c => c !== co).map(c => [c.root.position.x, c.root.position.z]);
      let tgt = 0, wait = 2, x = tg.length ? tg[0][0] + 1.2 : 0, z = tg.length ? tg[0][1] + 1.2 : 1; co.root.position.set(x, 0, z);
      A('coach', (t, dt) => {
        if (!tg.length) { ctx.applyPose(co, PX.arms, Math.min(1, dt * 4)); return; }
        const [gx, gz] = tg[tgt % tg.length], ax = gx + .9, az = gz + 1.1, dx = ax - x, dz = az - z, d = Math.hypot(dx, dz);
        if (d > .15) { x += dx / d * dt * 1.0; z += dz / d * dt * 1.0; co.root.rotation.y = Math.atan2(dx, dz); ctx.applyPose(co, ctx.POSE3[Math.floor(t * 3.4) % 2 ? 'walkA' : 'walkB'], Math.min(1, dt * 7)); }
        else { co.root.rotation.y += (Math.atan2(gx - x, gz - z) - co.root.rotation.y) * Math.min(1, dt * 3); wait -= dt; ctx.applyPose(co, Math.floor(t / 2.2) % 3 === 2 ? PX.point : PX.arms, Math.min(1, dt * 5)); if (wait < 0) { wait = rnd(3, 6); tgt = (tgt + 1 + Math.floor(Math.random() * 2)) % tg.length; } }
        co.root.position.set(x, 0, z);
      });
    }
    // dynamic contact shadows under every actor
    const m = new T.MeshBasicMaterial({ map: S.tx.blob, transparent: true, depthWrite: false, opacity: .5, polygonOffset: true, polygonOffsetFactor: -3 }); S.mats.push(m);
    S.dyn = new T.InstancedMesh(UP, m, Math.max(1, S.actors.length)); S.dyn.renderOrder = 2; S.dyn.frustumCulled = false; S.root.add(S.dyn);
  }

  // ---------- camera: user orbit, idle cinematic tour, home drift ----------
  function tourShots() {
    const { hw, hd, H } = S, sp = S.spar, b0 = S.bags[0], sh = [];
    sh.push({ p: [0, H * .6 + 1.5, hd + S.R * .25], t: [0, .8, -hd * .25], d: [1.6, 0, 0] }); // establishing
    if (sp) sh.push({ p: [sp.x + 2.4, 1.3 + sp.y, sp.z + 3.2], t: [sp.x, 1.1 + sp.y, sp.z], d: [-.8, .1, 0] });
    if (b0) sh.push({ p: [b0.x - 3, 1.25, b0.z + 2.4], t: [b0.x - .6, 1.1, b0.z], d: [0, 0, -.6] });
    sh.push({ p: [-hw * .2, 1.6, -hd * .25 + 3], t: [-hw + 2, .9, -hd * .25], d: [0, .2, .5] }); // mats/pads
    if (S.slots.lift.length) { const [x, z] = S.slots.lift[0]; sh.push({ p: [x - 2.2, 1.0, z + 2.6], t: [x, 1.2, z - .4], d: [.6, 0, 0] }); }
    if (S.sled) sh.push({ p: [S.sled.x0 - 1.5, .7, S.sled.z + 2.2], t: [S.sled.x1, .8, S.sled.z], d: [1, 0, 0] });
    sh.push({ p: [hw * .7, H * .75, hd + 1], t: [-hw * .2, .5, -hd * .3], d: [-1, 0, 0] });
    return sh;
  }
  const _a = new V3(), _b = new V3();
  function update(dt, t, cam, view = {}) {
    if (!S) return;
    dt = Math.min(dt, .1); S.t += dt; t = S.t;
    for (const fn of S.anims) fn(t, dt);
    // bag pendulums
    for (const b of S.bags) { b.vx += (-b.ax * 9 - b.vx * 2.2) * dt; b.vz += (-b.az * 9 - b.vz * 2.2) * dt; b.ax += b.vx * dt * .25; b.az += b.vz * dt * .25; b.g.rotation.z = -b.ax * .5; b.g.rotation.x = b.az * .4; }
    if (S.speed) S.speed.rotation.x = t * 25;
    if (S.flick) { const on = (Math.sin(t * 31) + Math.sin(t * 7.3) > -1.3) || Math.random() < .3; S.flick.emissiveIntensity = on ? 2.2 : .25; if (S.flickL) S.flickL.intensity = on ? 3 : .6; }
    if (S.led) S.led.emissiveIntensity = 1.4 + Math.sin(t * 1.3) * .25;
    if (S.ledStrip) S.ledStrip.emissiveIntensity = 1.8 + Math.sin(t * 2) * .4;
    // dynamic blobs
    if (S.dyn) { const m4 = new T.Matrix4(), q = new T.Quaternion().setFromEuler(new T.Euler(-PI / 2, 0, 0)); S.actors.forEach((c, i) => { const p = c.root.position; const y = Math.max(.013, (c.by || 0) + .016); const s = p.y < -.1 ? .001 : .95; S.dyn.setMatrixAt(i, m4.compose(_v.set(p.x, p.y > .2 ? p.y + .01 : y, p.z), q, _s.set(s, s, 1))); }); S.dyn.instanceMatrix.needsUpdate = true; }
    // labels for roster fighters
    S.labels.length = 0;
    for (const c of S.actors) if (c.f) { const hp = new V3(); c.hd.getWorldPosition(hp); hp.y += .35; S.labels.push({ id: c.f.id, p: hp, f: c.f }); }
    if (!cam) return;
    // camera
    const v = view, key = [v.yaw, v.pitch, v.dist].join();
    if (S.last !== null && key !== S.last) S.userT = 7; S.last = key; S.userT -= dt;
    if (!S.cam) { S.cam = { p: new V3(), t: new V3() }; const s = S.shots[0]; S.cam.p.set(...s.p); S.cam.t.set(...s.t); }
    if (v.home) { const a = Math.sin(t * .05) * .35, d = S.R * 1.0; _a.set(Math.sin(a) * d * .8, S.H * .55 + d * .35, S.hd * .2 + Math.cos(a) * d * .8); _b.set(0, .8, -S.hd * .15); }
    else if (S.userT > 0) { const d = S.R * .95 * (v.dist || 19) / 19, yaw = v.yaw || 0, pit = v.pitch ?? .62; _b.copy(S.target); _a.set(_b.x + Math.sin(yaw) * Math.cos(pit) * d, _b.y + Math.sin(pit) * d, _b.z + Math.cos(yaw) * Math.cos(pit) * d); }
    else { S.shotT += dt; if (S.shotT > 7.5) { S.shotT = 0; S.shot = (S.shot + 1) % S.shots.length; } const s = S.shots[S.shot], u = S.shotT / 7.5 - .5; _a.set(s.p[0] + s.d[0] * u, s.p[1] + s.d[1] * u, s.p[2] + s.d[2] * u); _b.set(...s.t); }
    const k = 1 - Math.exp(-dt * (S.userT > 0 ? 6 : 1.1)); S.cam.p.lerp(_a, k); S.cam.t.lerp(_b, k);
    cam.position.copy(S.cam.p); cam.lookAt(S.cam.t);
  }
  function dispose() {
    if (!S) return; const { scene, root, ctx } = S;
    scene.remove(root);
    for (const c of S.actors) { try { if (window.HK && HK.dispose && c.hm) HK.dispose(c); } catch (e) { } }
    root.traverse(o => { if ((o.isMesh || o.isInstancedMesh || o.isPoints) && o.geometry && !o.geometry._shared) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); });
    (ctx.disposeObj || (() => { }))(root);
    S.mats.forEach(m => m.dispose()); S.own.forEach(g => g.dispose()); if (S.ntex) S.ntex.dispose();
    for (const b of S.beams) { b.material.dispose(); }
    root.traverse(o => { if (o.isLight && o.dispose) o.dispose(); });
    S.hidden.forEach(o => o.visible = true); scene.background = S.bg; scene.fog = S.fog; scene.environment = S.env;
    S = null;
  }
  return {
    ok: true, build, update, dispose,
    labels: () => S ? S.labels : [], roots: () => S ? S.actors.filter(c => c.f).map(c => c.root) : [],
    get built() { return !!S; }, _kit: { TX, tex, batcher, blobs, merge, poses, markDraw, nameTex, UB, UC, UC8, UP, US, UT },
  };
})();
