// ===== Rendering: figures, gym, fight =====
const POSES = {
  guard:  { lean: 8, la1: 35, la2: 160, ra1: 20, ra2: 165, ll1: 22, ll2: 8, rl1: -20, rl2: -14 },
  jab:    { lean: 14, la1: 92, la2: 90, ra1: 25, ra2: 165, ll1: 28, ll2: 10, rl1: -22, rl2: -16 },
  cross:  { lean: 24, la1: 40, la2: 150, ra1: 92, ra2: 88, ll1: 26, ll2: 8, rl1: -32, rl2: -22 },
  hook:   { lean: 16, la1: 82, la2: 140, ra1: 22, ra2: 165, ll1: 24, ll2: 8, rl1: -22, rl2: -16 },
  upper:  { lean: 10, la1: 30, la2: 160, ra1: 70, ra2: 168, ll1: 24, ll2: 8, rl1: -22, rl2: -16 },
  head:   { lean: -28, la1: 40, la2: 165, ra1: -30, ra2: 30, ll1: -6, ll2: -6, rl1: 128, rl2: 118 },
  leg:    { lean: -10, la1: 40, la2: 160, ra1: -20, ra2: 40, ll1: -4, ll2: -4, rl1: 62, rl2: 30 },
  body:   { lean: -18, la1: 40, la2: 165, ra1: -25, ra2: 30, ll1: -5, ll2: -5, rl1: 95, rl2: 88 },
  knee:   { lean: 8, la1: 100, la2: 100, ra1: 95, ra2: 110, ll1: -5, ll2: -5, rl1: 100, rl2: -10 },
  sbk:    { lean: 40, la1: 60, la2: 150, ra1: 40, ra2: 150, ll1: -8, ll2: -8, rl1: -95, rl2: -88 },
  shk:    { lean: -30, la1: 50, la2: 160, ra1: -20, ra2: 40, ll1: -6, ll2: -6, rl1: 140, rl2: 132 },
  sbf:    { lean: 6, la1: 40, la2: 160, ra1: 92, ra2: 90, ll1: 20, ll2: 8, rl1: -30, rl2: -20 },
  hit:    { lean: -20, la1: 25, la2: 150, ra1: 15, ra2: 150, ll1: 18, ll2: 5, rl1: -26, rl2: -20 },
  slip:   { lean: -6, la1: 40, la2: 165, ra1: 20, ra2: 170, ll1: 15, ll2: 5, rl1: -26, rl2: -18 },
  shoot:  { lean: 72, la1: 100, la2: 92, ra1: 100, ra2: 88, ll1: 78, ll2: -8, rl1: -40, rl2: -62 },
  sprawl: { lean: 62, la1: 110, la2: 80, ra1: 100, ra2: 80, ll1: -55, ll2: -75, rl1: -65, rl2: -85 },
  top:    { lean: 18, la1: 70, la2: 60, ra1: 70, ra2: 60, ll1: 86, ll2: -4, rl1: 2, rl2: -88 },
  gnpUp:  { lean: 8, la1: 70, la2: 60, ra1: 150, ra2: 168, ll1: 86, ll2: -4, rl1: 2, rl2: -88 },
  gnpDn:  { lean: 30, la1: 70, la2: 60, ra1: 70, ra2: 25, ll1: 86, ll2: -4, rl1: 2, rl2: -88 },
  subTop: { lean: 50, la1: 110, la2: 60, ra1: 110, ra2: 60, ll1: 80, ll2: -6, rl1: 10, rl2: -80 },
  bottom: { lean: -88, la1: 140, la2: 150, ra1: 120, ra2: 140, ll1: 118, ll2: 60, rl1: 138, rl2: 82 },
  ko:     { lean: -93, la1: -110, la2: -120, ra1: -95, ra2: -100, ll1: 86, ll2: 90, rl1: 78, rl2: 88 },
  win:    { lean: 0, la1: 170, la2: 176, ra1: 168, ra2: 178, ll1: 12, ll2: 4, rl1: -12, rl2: -6 },
  sad:    { lean: 20, la1: 10, la2: 5, ra1: 5, ra2: 0, ll1: 6, ll2: 2, rl1: -6, rl2: -2 },
  run1:   { lean: 14, la1: -35, la2: 60, ra1: 45, ra2: 120, ll1: 40, ll2: -15, rl1: -35, rl2: -70 },
  run2:   { lean: 14, la1: 45, la2: 120, ra1: -35, ra2: 60, ll1: -35, ll2: -70, rl1: 40, rl2: -15 },
  squatU: { lean: 6, la1: 150, la2: 40, ra1: 150, ra2: 40, ll1: 10, ll2: 0, rl1: -8, rl2: -4 },
  squatD: { lean: 32, la1: 150, la2: 40, ra1: 150, ra2: 40, ll1: 88, ll2: -8, rl1: 82, rl2: -14 },
  stand:  { lean: 2, la1: 8, la2: 4, ra1: -6, ra2: -2, ll1: 6, ll2: 2, rl1: -6, rl2: -2 },
  crutch: { lean: 6, la1: 30, la2: 10, ra1: -10, ra2: -5, ll1: 6, ll2: 2, rl1: -20, rl2: -60 },
};
const PK = Object.keys(POSES.guard);
const lerpPose = (a, b, t) => { const o = {}; for (const k of PK) o[k] = a[k] + (b[k] - a[k]) * t; return o; };
const rad = d => d * Math.PI / 180;

function figPts(p, f, s) {
  const T = 30 * s, UA = 16 * s, FA = 15 * s, TH = 21 * s, SH = 21 * s;
  const P = (o, L, a) => ({ x: o.x + Math.sin(rad(a)) * L * f, y: o.y + Math.cos(rad(a)) * L });
  const hip = { x: 0, y: 0 };
  const neck = { x: Math.sin(rad(p.lean)) * T * f, y: -Math.cos(rad(p.lean)) * T };
  const head = { x: neck.x + Math.sin(rad(p.lean)) * 10 * s * f, y: neck.y - Math.cos(rad(p.lean)) * 10 * s };
  const sh = { x: neck.x * .92, y: neck.y * .92 };
  const le = P(sh, UA, p.la1), lh = P(le, FA, p.la2);
  const re = P(sh, UA, p.ra1), rh = P(re, FA, p.ra2);
  const lk = P(hip, TH, p.ll1), lf = P(lk, SH, p.ll2);
  const rk = P(hip, TH, p.rl1), rf2 = P(rk, SH, p.rl2);
  const all = [hip, neck, head, le, lh, re, rh, lk, lf, rk, rf2];
  const maxY = Math.max(...all.map(q => q.y + (q === head ? 9 * s : 0)));
  return { hip, neck, head, sh, le, lh, re, rh, lk, lf, rk, rf: rf2, maxY };
}

function taper(c, a, b, w1, w2, col) {
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  c.fillStyle = col; c.beginPath();
  c.moveTo(a.x + nx * w1 / 2, a.y + ny * w1 / 2); c.lineTo(b.x + nx * w2 / 2, b.y + ny * w2 / 2);
  c.lineTo(b.x - nx * w2 / 2, b.y - ny * w2 / 2); c.lineTo(a.x - nx * w1 / 2, a.y - ny * w1 / 2); c.fill();
  c.beginPath(); c.arc(a.x, a.y, w1 / 2, 0, 7); c.arc(b.x, b.y, w2 / 2, 0, 7); c.fill();
}
function drawFig(c, x, gy, f, pose, look, s = 1, o = {}) {
  const P = figPts(pose, f, s);
  const oy = gy - P.maxY + (o.dy || 0);
  const T = q => ({ x: x + q.x, y: oy + q.y });
  const hip = T(P.hip), neck = T(P.neck), head = T(P.head), sh = T(P.sh);
  const le = T(P.le), lh = T(P.lh), re = T(P.re), rh = T(P.rh), lk = T(P.lk), lf = T(P.lf), rk = T(P.rk), rf = T(P.rf);
  const skin = look.skin, dark = shade(skin, -32), gl = o.gloves || '#b3261e', sc = look.shorts;
  const mid = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  // shadow
  c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(x, gy + 2, 24 * s, 5 * s, 0, 0, 7); c.fill();
  // rear leg + rear arm
  taper(c, hip, rk, 11 * s, 7.5 * s, dark); taper(c, rk, rf, 7 * s, 4.5 * s, dark);
  c.fillStyle = shade(dark, -15); c.beginPath(); c.ellipse(rf.x + 3 * s * f, rf.y, 5 * s, 2.4 * s, 0, 0, 7); c.fill();
  taper(c, hip, mid(hip, rk, .55), 13 * s, 11 * s, shade(sc, -30));
  taper(c, sh, re, 8.5 * s, 6.5 * s, dark); taper(c, re, rh, 6.5 * s, 5 * s, dark);
  if (!o.noGloves) { c.fillStyle = shade(gl, -30); c.beginPath(); c.arc(rh.x, rh.y, 5.6 * s, 0, 7); c.fill(); }
  // torso: tapered waist to broad chest
  const shirt = o.shirt;
  taper(c, hip, neck, 15 * s, 21 * s, shirt || skin);
  if (!shirt) {
    const ch = mid(hip, neck, .72); c.fillStyle = shade(skin, 10); c.beginPath(); c.ellipse(ch.x + 3.5 * s * f, ch.y, 7 * s, 5 * s, 0, 0, 7); c.fill();
    c.strokeStyle = shade(skin, -22); c.lineWidth = .9 * s;
    for (const t of [.3, .45, .58]) { const q = mid(hip, neck, t); c.beginPath(); c.moveTo(q.x + 2 * s * f, q.y); c.lineTo(q.x + 6 * s * f, q.y); c.stroke(); }
  }
  taper(c, neck, mid(neck, head, .5), 8 * s, 7 * s, skin);
  // shorts on waist + lead leg
  taper(c, mid(hip, neck, .14), hip, 15.5 * s, 14 * s, sc);
  c.fillStyle = shade(sc, 35); const wb = mid(hip, neck, .15); c.beginPath(); c.ellipse(wb.x, wb.y, 7.6 * s, 2 * s, Math.atan2(neck.y - hip.y, neck.x - hip.x) + Math.PI / 2, 0, 7); c.fill();
  taper(c, hip, lk, 12 * s, 8 * s, skin); taper(c, lk, lf, 7.5 * s, 4.8 * s, skin);
  c.fillStyle = shade(skin, -10); c.beginPath(); c.ellipse(lf.x + 3 * s * f, lf.y, 5 * s, 2.4 * s, 0, 0, 7); c.fill();
  taper(c, hip, mid(hip, lk, .55), 14 * s, 12 * s, sc);
  // head
  const ang = Math.atan2(head.y - neck.y, head.x - neck.x) + Math.PI / 2;
  c.save(); c.translate(head.x, head.y); c.rotate(ang);
  c.fillStyle = skin; c.beginPath(); c.ellipse(0, 0, 8 * s, 9.5 * s, 0, 0, 7); c.fill();
  c.beginPath(); c.ellipse(3 * s * f, 4 * s, 6 * s, 5 * s, 0, 0, 7); c.fill(); // jaw
  if (!look.bald) { c.fillStyle = look.hair; c.beginPath(); c.ellipse(-1 * s * f, -3.5 * s, 8.6 * s, 6.5 * s, 0, Math.PI, Math.PI * 2); c.fill(); }
  if (look.beard) { c.fillStyle = look.hair; c.beginPath(); c.ellipse(3 * s * f, 6.5 * s, 5.5 * s, 3.6 * s, 0, 0, Math.PI); c.fill(); }
  c.fillStyle = shade(skin, -25); c.beginPath(); c.arc(-1.5 * s * f, 0, 2 * s, 0, 7); c.fill(); // ear
  c.fillStyle = '#111'; c.beginPath(); c.ellipse(4.6 * s * f, -1.2 * s, 1.3 * s, 1 * s, 0, 0, 7); c.fill();
  c.strokeStyle = shade(look.hair || '#222', 0); c.lineWidth = 1.2 * s; c.beginPath(); c.moveTo(3 * s * f, -3.4 * s); c.lineTo(6.5 * s * f, -3 * s); c.stroke();
  c.restore();
  // lead arm
  taper(c, sh, le, 9 * s, 7 * s, skin); taper(c, le, lh, 7 * s, 5.2 * s, skin);
  if (!o.noGloves) { c.fillStyle = gl; c.beginPath(); c.arc(lh.x, lh.y, 6 * s, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.arc(lh.x - 1.5 * s, lh.y - 1.5 * s, 2.2 * s, 0, 7); c.fill(); taper(c, mid(le, lh, .62), mid(le, lh, .8), 6.4 * s, 6.4 * s, '#eee'); }
  return { head, hip, top: head.y - 12 * s };
}

// front-facing character (hero display + portraits)
function drawFront(c, cx, gy, s, look, t = 0, o = {}) {
  const P = (x, y) => [cx + x * s, gy + y * s];
  const skin = look.skin, dk = shade(skin, -30), lt = shade(skin, 14), sc = look.shorts, gl = o.gloves || '#b3261e';
  const br = Math.sin(t * 1.8) * .8, sw = Math.sin(t * 1.1) * 1.2;
  const poly = (pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach(([x, y], i) => { const [a, b] = P(x, y); i ? c.lineTo(a, b) : c.moveTo(a, b); }); c.closePath(); c.fill(); };
  const lim = (a, b, w1, w2, col) => { const [x1, y1] = P(...a), [x2, y2] = P(...b); taper(c, { x: x1, y: y1 }, { x: x2, y: y2 }, w1 * s, w2 * s, col); };
  const ell = (x, y, rx, ry, col, r = 0) => { const [a, b] = P(x, y); c.fillStyle = col; c.beginPath(); c.ellipse(a, b, rx * s, ry * s, r, 0, 7); c.fill(); };
  if (!o.noShadow) ell(0, 1, 26, 4, 'rgba(0,0,0,.35)');
  // legs
  lim([-8, -46], [-11, -23], 13, 9, dk); lim([-11, -23], [-12, -2], 9, 6, dk);
  lim([8, -46], [11, -23], 13, 9, skin); lim([11, -23], [12, -2], 9, 6, skin);
  ell(-13, -1, 6, 2.6, shade(dk, -15)); ell(13, -1, 6, 2.6, dk);
  // shorts
  poly([[-17, -60], [17, -60], [19, -37], [3, -35], [0, -42], [-3, -35], [-19, -37]], sc);
  poly([[-17, -61], [17, -61], [17, -57], [-17, -57]], shade(sc, 40));
  poly([[0, -57], [3, -57], [2, -42], [0, -42]], shade(sc, -25));
  // torso (V-taper)
  const tY = -88 + sw * .2;
  poly([[-13, -58], [13, -58], [16, -70], [23, tY], [-23, tY], [-16, -70]], skin);
  poly([[-13, -58], [-16, -70], [-23, tY], [-19, tY], [-11, -66], [-9, -58]], dk);
  ell(-7, -79 + br * .3, 8.5, 5.5, lt); ell(7, -79 + br * .3, 8.5, 5.5, lt);
  c.strokeStyle = shade(skin, -22); c.lineWidth = .9 * s;
  for (const y of [-72, -67, -62]) { const [a, b] = P(-5, y), [d, e] = P(5, y); c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); }
  { const [a, b] = P(0, -74), [d, e] = P(0, -59); c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); }
  // traps + neck
  poly([[-21, tY], [-6, -95], [6, -95], [21, tY]], skin);
  lim([0, -88], [0, -98], 10, 9, dk);
  // head
  const hy = -106 + sw * .15;
  ell(0, hy, 8.5, 10.5, skin); ell(0, hy + 5, 7, 6, skin);
  ell(-8.5, hy + 1, 2, 3, dk); ell(8.5, hy + 1, 2, 3, dk);
  if (!look.bald) { c.fillStyle = look.hair; const [a, b] = P(0, hy - 2); c.beginPath(); c.ellipse(a, b, 9 * s, 9.5 * s, 0, Math.PI * 1.02, Math.PI * 1.98); c.fill(); }
  if (look.beard) { c.fillStyle = look.hair; const [a, b] = P(0, hy + 6); c.beginPath(); c.ellipse(a, b, 7 * s, 5.2 * s, 0, 0, Math.PI); c.fill(); }
  ell(-3.4, hy, 1.3, 1, '#111'); ell(3.4, hy, 1.3, 1, '#111');
  c.strokeStyle = look.hair || '#222'; c.lineWidth = 1.1 * s;
  for (const k of [-1, 1]) { const [a, b] = P(k * 1.5, hy - 2.6), [d, e] = P(k * 5.5, hy - 3); c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); }
  ell(0, hy + 6.5, 2.4, .7, shade(skin, -40));
  // arms in guard
  const gY = -89 + br;
  for (const k of [-1, 1]) {
    const col = k < 0 ? dk : skin;
    ell(k * 21, tY + 2, 6.5, 6, col);
    lim([k * 22, tY + 2], [k * 24, -66], 10, 8, col);
    lim([k * 24, -66], [k * 10, gY + 4], 8, 6.5, col);
    ell(k * 9, gY, 7, 8.2, k < 0 ? shade(gl, -20) : gl);
    poly([[k * 4, gY + 6], [k * 14, gY + 6], [k * 14, gY + 9.5], [k * 4, gY + 9.5]], '#eee');
    ell(k * 7, gY - 3, 2.2, 2.8, 'rgba(255,255,255,.28)');
  }
}
function drawHero(cv, f) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = cv.clientWidth, H = cv.clientHeight; if (!W) return;
  if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  if (!f) return;
  const g = c.createRadialGradient(W * .5, H * .92, 10, W * .5, H * .92, W * .55); g.addColorStop(0, 'rgba(255,230,170,.35)'); g.addColorStop(1, 'rgba(255,230,170,0)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const t = performance.now() / 1000, s = Math.min(H * .8 / 118, W / 62);
  drawFront(c, W * .45, H * .96, s, f.look, t);
}
function drawArt(cv, f) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = cv.clientWidth, H = cv.clientHeight; if (!W) return;
  if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#2b0f3a'); g.addColorStop(.6, '#6b1630'); g.addColorStop(1, '#d2453a');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const t = performance.now() / 1000;
  c.strokeStyle = 'rgba(255,180,120,.25)'; c.lineWidth = 2;
  for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(W * .8, H * .3, 30 + i * 22 + (t * 30) % 22, 0, 7); c.stroke(); }
  c.fillStyle = 'linear-gradient(transparent, #000)';
  if (!f) return;
  const s = H * .55 / 98;
  const ph = Math.floor(t * 2.4) % 4;
  const pose = [POSES.guard, POSES.jab, POSES.guard, POSES.cross][ph];
  // heavy bag
  const bx = W * .62 + (ph % 2 ? 3 : 0);
  c.fillStyle = '#5a1410'; roundRect(c, bx, H * .1, 24 * s, 58 * s, 9 * s); c.fill();
  c.strokeStyle = '#999'; c.lineWidth = 2; c.beginPath(); c.moveTo(bx + 12 * s, 0); c.lineTo(bx + 12 * s, H * .1); c.stroke();
  drawFig(c, bx - 34 * s, H * .72, 1, pose, f.look, s);
  const sh = c.createLinearGradient(0, H * .45, 0, H); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.85)'); c.fillStyle = sh; c.fillRect(0, 0, W, H);
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255), g = clamp(((n >> 8) & 255) + amt, 0, 255), b = clamp((n & 255) + amt, 0, 255);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

// ---------- GYM SCENE ----------
const GW = 900, GH = 560;
const gym = { hits: [], members: [], t: 0 };
function gymStations() {
  const L = facLvl;
  return {
    mats: [[90, 470], [170, 500], [250, 470], [130, 420], [220, 420]],
    bags: [...Array(Math.max(1, L('bags') + 1)).keys()].map(i => [630 + i * 50, 300]),
    cage: [[410, 370], [490, 370]],
    weights: [[640, 500], [700, 500], [760, 500]],
    cardio: [[815, 470], [860, 500], [815, 530]],
    rest: [[380, 525], [440, 525], [500, 525]],
    film: [[300, 250], [330, 255]],
    youth: [[60, 260], [110, 270], [160, 260]],
  };
}

function drawGym(cv) {
  const c = cv.getContext('2d');
  const dpr = cv.width / cv.clientWidth, W = cv.clientWidth, H = cv.clientHeight;
  const insL = 0, insR = 0, insT = 74;
  const s = Math.min((H - insT) / GH, (W - insL - insR) / GW), ox = insL + ((W - insL - insR) - GW * s) / 2, oy = insT + ((H - insT) - GH * s) / 2;
  gym.view = { s, ox, oy };
  c.setTransform(dpr * s, 0, 0, dpr * s, dpr * ox, dpr * oy);
  gym.t += 1 / 60; const t = gym.t;
  const L = facLvl;
  // wall (extends past the scene to fill the screen)
  c.fillStyle = '#2a1f1d'; c.fillRect(-1500, -400, GW + 3000, 600);
  c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1;
  for (let y = -112; y < 200; y += 16) { c.beginPath(); c.moveTo(-1500, y); c.lineTo(GW + 1500, y); c.stroke(); for (let x = -1500 + (((y / 16) % 2 + 2) % 2) * 20; x < GW + 1500; x += 40) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 16); c.stroke(); } }
  c.fillStyle = '#1a1210'; c.fillRect(-1500, 192, GW + 3000, 10);
  // banner
  c.fillStyle = '#b3261e'; c.fillRect(300, 18, 300, 46);
  c.fillStyle = '#fff'; c.font = 'bold 24px sans-serif-condensed, Arial Narrow, sans-serif'; c.textAlign = 'center'; c.fillText(G.gymName.toUpperCase(), 450, 50);
  // windows
  for (const wx of [40, 760]) { c.fillStyle = '#5b7c99'; c.fillRect(wx, 30, 100, 70); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(wx + 6, 36, 40, 58); c.strokeStyle = '#1a1210'; c.lineWidth = 4; c.strokeRect(wx, 30, 100, 70); }
  // trophy shelf
  c.fillStyle = '#5a3d2b'; c.fillRect(170, 110, 120, 8);
  const belts = G.fighters.reduce((s, f) => s + f.belts.length, 0) + (G.titles || 0) * 0;
  for (let i = 0; i < Math.min(belts, 6); i++) { c.fillStyle = '#e8c547'; c.fillRect(176 + i * 19, 94, 14, 16); c.fillStyle = '#222'; c.fillRect(176 + i * 19, 99, 14, 5); }
  c.fillStyle = 'rgba(255,255,255,.5)'; c.font = '11px Roboto, sans-serif'; c.fillText(belts ? 'Title belts' : 'Trophy shelf', 230, 132);
  // TV for film study
  c.fillStyle = '#111'; c.fillRect(620, 90, 90, 56); c.fillStyle = `hsl(${(t * 40) % 360},40%,35%)`; c.fillRect(625, 95, 80, 46);
  // floor
  c.fillStyle = '#6b5641'; c.fillRect(-1500, 202, GW + 3000, GH + 400);
  c.strokeStyle = 'rgba(0,0,0,.15)'; for (let x = -1500; x < GW + 1500; x += 45) { c.beginPath(); c.moveTo(x, 202); c.lineTo(x, GH + 400); c.stroke(); }
  // mats
  const mw = 140 + L('mats') * 30;
  c.fillStyle = '#2c4f8a'; c.fillRect(20, 380, mw, 165);
  c.strokeStyle = '#1d3763'; c.lineWidth = 2; for (let x = 20; x < 20 + mw; x += 50) c.strokeRect(x, 380, 50, 165);
  c.fillStyle = 'rgba(255,255,255,.6)'; c.font = '12px Roboto, sans-serif'; c.textAlign = 'left'; c.fillText(`MAT ROOM · L${L('mats')}`, 26, 375);
  // youth area
  if (L('youth')) { c.fillStyle = '#d96b2b'; c.fillRect(20, 215, 190, 80); c.fillStyle = 'rgba(255,255,255,.7)'; c.fillText(`YOUTH ACADEMY · L${L('youth')}`, 26, 210); }
  // cage / ring
  const cl = L('cage');
  if (cl >= 3) { // octagon
    c.fillStyle = '#d9d3c4'; octo(c, 450, 330, 130, 75); c.fill();
    c.fillStyle = 'rgba(179,38,30,.6)'; c.beginPath(); c.ellipse(450, 330, 40, 20, 0, 0, 7); c.fill();
    c.strokeStyle = '#222'; c.lineWidth = 4; octo(c, 450, 330, 130, 75); c.stroke();
  } else if (cl >= 1) { // ring
    c.fillStyle = '#c9c1ae'; c.fillRect(340, 270, 220, 120);
    c.strokeStyle = '#b3261e'; c.lineWidth = 3; for (let i = 0; i < 3; i++) c.strokeRect(336 - i * 3, 262 - i * 10, 228 + i * 6, 128 + i * 6);
  } else { c.fillStyle = '#3d3a36'; c.fillRect(360, 290, 180, 90); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillText('Open floor (buy a ring)', 370, 340); }
  // bags
  for (const [bx, by] of gymStations().bags) {
    c.strokeStyle = '#999'; c.lineWidth = 2; c.beginPath(); c.moveTo(bx + 22, 200); c.lineTo(bx + 22, 240); c.stroke();
    const sw = Math.sin(t * 3 + bx) * 2;
    c.fillStyle = '#7a1b16'; roundRect(c, bx + 12 + sw, 240, 22, 60, 8); c.fill();
  }
  c.fillStyle = 'rgba(255,255,255,.6)'; c.fillText(`STRIKING · L${L('bags')}`, 610, 215);
  // weights
  if (L('weights')) {
    for (let i = 0; i < Math.min(3, L('weights')); i++) { c.fillStyle = '#333'; c.fillRect(615 + i * 60, 455, 46, 8); c.fillRect(612 + i * 60, 440, 6, 25); c.fillRect(656 + i * 60, 440, 6, 25); }
    c.fillStyle = 'rgba(255,255,255,.6)'; c.fillText(`STRENGTH · L${L('weights')}`, 612, 430);
  }
  if (L('cardio')) {
    for (let i = 0; i < Math.min(3, L('cardio')); i++) { c.fillStyle = '#222'; c.fillRect(790 + (i % 2) * 45, 480 + i * 22, 50, 10); }
    c.fillStyle = 'rgba(255,255,255,.6)'; c.fillText(`CARDIO · L${L('cardio')}`, 790, 455);
  }
  // recovery
  if (L('ice')) for (let i = 0; i < L('ice'); i++) { c.fillStyle = '#9fd3e6'; roundRect(c, 350 + i * 60, 505, 50, 30, 6); c.fill(); c.strokeStyle = '#ddd'; c.lineWidth = 3; c.stroke(); }
  if (L('sauna')) { c.fillStyle = '#a8743f'; c.fillRect(240, 470, 70, 75); c.fillStyle = '#ffcf7a'; c.fillRect(255, 485, 18, 20); c.fillStyle = 'rgba(255,255,255,.6)'; c.fillText('SAUNA', 250, 540); }
  if (L('medical')) { c.fillStyle = '#eee'; c.fillRect(540, 495, 60, 14); c.fillStyle = '#c33'; c.fillRect(565, 478, 10, 10); c.fillRect(562, 481, 16, 4); }
  // members
  const nm = Math.min(16, Math.floor(G.members / 7));
  while (gym.members.length < nm) gym.members.push({ x: rf(40, 860), y: rf(230, 540), tx: rf(40, 860), ty: rf(230, 540), sk: pick(SKIN), sh: pick(['#555', '#3a5f8f', '#666', '#4a4a6a']) });
  gym.members.length = nm;
  const draw = [];
  for (const m of gym.members) {
    const dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy);
    if (d < 3) { if (R() < .01) { m.tx = rf(40, 860); m.ty = rf(230, 540); } }
    else { m.x += dx / d * .5; m.y += dy / d * .5; }
    draw.push({ y: m.y, fn: () => drawFig(c, m.x, m.y, dx > 0 ? 1 : -1, d < 3 ? POSES.stand : (Math.floor(t * 4) % 2 ? POSES.run1 : POSES.run2), { skin: m.sk, hair: '#222', shorts: '#333', bald: false }, .7, { noGloves: true, shirt: m.sh }) });
  }
  // fighters
  gym.hits = [];
  const st = gymStations(); const used = {};
  const take = k => { used[k] = (used[k] || 0); const arr = st[k]; const p = arr[used[k] % arr.length]; used[k]++; return p; };
  G.fighters.forEach((f, i) => {
    let k = f.inj ? 'rest' : FOCUS[f.focus].st;
    if (age(f) < 16 && L('youth') && !f.inj && k !== 'rest') k = 'youth';
    if (k === 'mix') k = ['bags', 'mats', 'cardio', 'cage'][(Math.floor(t / 6) + i) % 4];
    if (k === 'cage' && !L('cage')) k = 'bags';
    if ((k === 'weights' && !L('weights')) || (k === 'cardio' && !L('cardio'))) k = 'bags';
    if (k === 'film') k = 'film';
    const [x, y] = take(k);
    const ph = Math.floor((t + i * .37) * 2.2) % 2;
    let pose = POSES.guard, fc = 1, s = .95, dy = 0;
    if (k === 'bags') pose = ph ? POSES.jab : (i % 2 ? POSES.cross : POSES.guard);
    if (k === 'cage') { fc = used.cage % 2 ? 1 : -1; pose = [POSES.guard, POSES.jab, POSES.hook, POSES.slip][(Math.floor(t * 1.6) + i) % 4]; }
    if (k === 'mats') pose = f.focus === 'wrestling' ? (ph ? POSES.shoot : POSES.sprawl) : (ph ? POSES.bottom : POSES.top);
    if (k === 'cardio') pose = ph ? POSES.run1 : POSES.run2;
    if (k === 'weights') pose = ph ? POSES.squatU : POSES.squatD;
    if (k === 'film') pose = POSES.stand;
    if (k === 'youth') { s = .75; pose = ph ? POSES.shoot : POSES.guard; }
    if (k === 'rest') pose = f.inj ? POSES.ko : POSES.stand;
    draw.push({
      y, fn: () => {
        const r = drawFig(c, x, y, fc, pose, f.look, s, { dy });
        if (k === 'weights') { c.fillStyle = '#444'; c.fillRect(r.head.x - 20, r.head.y + 4, 40, 4); c.fillRect(r.head.x - 22, r.head.y - 2, 5, 16); c.fillRect(r.head.x + 17, r.head.y - 2, 5, 16); }
        if (k === 'rest' && !f.inj && L('ice')) { c.fillStyle = 'rgba(159,211,230,.85)'; c.fillRect(x - 22, y - 26, 44, 26); }
        c.font = 'bold 12px Roboto, sans-serif'; c.textAlign = 'center';
        const lbl = f.last + (f.inj ? ' 🩹' : f.fight ? ' 🥊' : '');
        const w = c.measureText(lbl).width + 10;
        c.fillStyle = 'rgba(0,0,0,.7)'; roundRect(c, x - w / 2, r.top - 20, w, 16, 5); c.fill();
        c.fillStyle = f.inj ? '#ff8a80' : '#fff'; c.fillText(lbl, x, r.top - 8);
        gym.hits.push({ x: x - 25, y: r.top - 22, w: 50, h: y - r.top + 24, id: f.id });
      }
    });
  });
  draw.sort((a, b) => a.y - b.y).forEach(d => d.fn());
  if (!G.fighters.length) { c.fillStyle = '#fff'; c.font = '20px Roboto, sans-serif'; c.textAlign = 'center'; c.fillText('No fighters — sign recruits!', 450, 300); }
}
function octo(c, x, y, rx, ry) { c.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; c.lineTo(x + Math.cos(a) * rx, y + Math.sin(a) * ry); } c.closePath(); }
function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

// ---------- FIGHT SCENE ----------
const FW = 900, FH = 480, FGY = 380;
const crowd = [...Array(220)].map(() => ({ x: -700 + R() * (FW + 1400), y: 50 + R() * 130, s: rf(.6, 1.1), c: pick(['#1b1b22', '#25232c', '#2e2a33']) }));
function makeFightView(A, B, colors) {
  return {
    F: [A, B], fc: [1, -1], col: colors,
    x: [FW / 2 - 70, FW / 2 + 70], tx: [FW / 2 - 70, FW / 2 + 70],
    pose: [{ ...POSES.guard }, { ...POSES.guard }], tp: [POSES.guard, POSES.guard],
    sparks: [], banner: null, shake: 0, sub: null, bob: 0,
  };
}
function setPose(v, i, name, x) { v.tp[i] = POSES[name]; if (x !== undefined) v.tx[i] = x; }
function animEvent(v, e) {
  const C = FW / 2;
  const a = e.a ?? 0, d = 1 - a;
  const base = () => { if (e.pos === 'ground') groundPos(v, e.top); else { setPose(v, 0, 'guard', C - 70); setPose(v, 1, 'guard', C + 70); } };
  v.banner = null; v.sub = null;
  switch (e.k) {
    case 'round': v.banner = { t: e.txt, life: 1.4 }; setPose(v, 0, 'guard', C - 110); setPose(v, 1, 'guard', C + 110); return [];
    case 'bell': v.banner = { t: 'BELL', life: 1 }; setPose(v, 0, 'stand', C - 200); setPose(v, 1, 'stand', C + 200); return [];
    case 'move': setPose(v, 0, 'guard', C - 70 + rf(-20, 20)); setPose(v, 1, 'guard', C + 70 + rf(-20, 20)); return [];
    case 'clinch': { const cx = C + (a === 0 ? 40 : -40); setPose(v, a, 'knee', cx - 22 * (a === 0 ? 1 : -1)); setPose(v, d, 'hit', cx + 22 * (a === 0 ? 1 : -1)); return [[380, () => { setPose(v, a, 'guard'); setPose(v, d, 'guard'); }]]; }
    case 'strike': {
      if (v.tp[a] === POSES.bottom || v.tp[a] === POSES.top) groundPos(v, -1);
      v.sk3 = { a, kind: e.kind, land: !!e.land, crit: !!e.crit, kd: !!e.kd, blk: !e.land && /block|smother|thigh|tie/i.test(e.txt || '') }; // 3D strike choreography (r3d)
      { const RNG = { jab: 50, cross: 48, hook: 40, upper: 34, head: 60, leg: 56, body: 58, knee: 30, sbk: 62, shk: 60, sbf: 44 }[e.kind] || 46; setPose(v, a, e.kind, v.x[d] - v.fc[a] * (e.land ? RNG : RNG + 14)); }
      if (e.land) {
        const zone = ['leg'].includes(e.kind) ? 'leg' : (e.kind === 'body' || e.kind === 'sbk') ? 'body' : 'head';
        return [[130, () => { setPose(v, d, e.kd ? 'ko' : 'hit', v.x[d] + v.fc[a] * (e.crit ? 30 : 12)); spark(v, d, zone, e.crit, a, e.kind); if (e.crit) v.shake = 12; }], [460, () => { if (!e.kd) base(); }]];
      }
      return [[120, () => setPose(v, d, 'slip')], [380, base]];
    }
    case 'pounce': return [[50, () => groundPos(v, a)]];
    case 'td':
      setPose(v, a, 'shoot', v.x[d] - v.fc[a] * 25);
      if (e.ok) return [[350, () => groundPos(v, a)]];
      return [[220, () => setPose(v, d, 'sprawl')], [520, base]];
    case 'gnp': groundPos(v, a); setPose(v, a, 'gnpUp'); return [[200, () => { setPose(v, a, 'gnpDn'); if (e.land) spark(v, d, 'ground', false, a, 'gnp'); }], [450, () => setPose(v, a, 'top')]];
    case 'sub': v.sub = { t: e.sub, a, ok: e.ok }; if (e.pos === 'ground' || e.ok) { groundPos(v, e.top >= 0 ? e.top : a); if (e.top === a) setPose(v, a, 'subTop'); } return [];
    case 'ctrl': groundPos(v, e.top); return [];
    case 'up': return [[50, base]];
    case 'ko':
      setPose(v, a, e.kind === 'gnp' ? 'gnpDn' : (POSES[e.kind] ? e.kind : 'hook'), v.x[a] + v.fc[a] * 22);
      if (e.kind !== 'gnp') v.sk3 = { a, kind: POSES[e.kind] ? e.kind : 'hook', land: true, crit: true, ko: true };
      if (e.kind !== 'gnp') v.tx[a] = v.x[d] - v.fc[a] * 44;
      return [[150, () => { setPose(v, d, 'ko', v.x[d] + v.fc[a] * 30); spark(v, d, 'head', true, a, e.kind, true); v.shake = 18; }], [900, () => setPose(v, a, 'win')]];
    case 'end': if (e.winner >= 0) { setPose(v, e.winner, 'win'); if (v.tp[1 - e.winner] !== POSES.ko) setPose(v, 1 - e.winner, 'sad'); } v.banner = { t: e.winner >= 0 ? v.F[e.winner].last.toUpperCase() + ' WINS' : 'DRAW', life: 99 }; return [];
  }
  return [];
}
function groundPos(v, top) {
  const C = FW / 2;
  if (top < 0) { setPose(v, 0, 'guard', C - 70); setPose(v, 1, 'guard', C + 70); return; }
  const b = 1 - top;
  setPose(v, b, 'bottom', C); setPose(v, top, 'top', C + v.fc[b] * 34);
}
function spark(v, i, zone, big, a, kind, ko) {
  v.hit3 = { d: i, a: a ?? 1 - i, zone, big: !!big, kind, ko: !!ko };
  const yOff = { head: -100, body: -60, leg: -25, ground: -20 }[zone];
  for (let k = 0; k < (big ? 18 : 8); k++) v.sparks.push({ x: v.x[i], y: FGY + yOff * 1.5, vx: rf(-4, 4), vy: rf(-5, 2), life: rf(.3, .7), c: big ? '#ffd36e' : '#fff' });
  if (big) v.sparks.push({ x: v.x[i], y: FGY + yOff * 1.5, ring: 1, life: .5 });
}
function drawFight(cv, v, dt) {
  const c = cv.getContext('2d'); const dpr = cv.width / cv.clientWidth, W = cv.clientWidth, H = cv.clientHeight;
  const s = Math.min(H / FH, W / 640), ox = (W - FW * s) / 2, oy = (H - FH * s) / 2;
  c.setTransform(dpr * s, 0, 0, dpr * s, dpr * ox, dpr * oy);
  const sx = v.shake ? rf(-v.shake, v.shake) : 0; v.shake = Math.max(0, v.shake - dt * 60);
  c.translate(sx, sx * .5);
  // arena
  const g = c.createLinearGradient(0, 0, 0, FH); g.addColorStop(0, '#08070a'); g.addColorStop(1, '#1d1a20');
  c.fillStyle = g; c.fillRect(-1500, -600, FW + 3000, FH + 1200);
  for (const p of crowd) { c.fillStyle = p.c; c.beginPath(); c.arc(p.x, p.y, 9 * p.s, 0, 7); c.fill(); c.fillRect(p.x - 10 * p.s, p.y + 6 * p.s, 20 * p.s, 30 * p.s); if (R() < .004) { c.fillStyle = '#fff'; c.fillRect(p.x, p.y, 3, 3); } }
  // lights
  c.fillStyle = 'rgba(255,240,200,.06)'; c.beginPath(); c.moveTo(300, 0); c.lineTo(600, 0); c.lineTo(820, FGY); c.lineTo(80, FGY); c.fill();
  // canvas floor
  c.fillStyle = '#e6e1d6'; c.beginPath(); c.moveTo(-60, FGY - 40); c.lineTo(960, FGY - 40); c.lineTo(1100, FH + 300); c.lineTo(-200, FH + 300); c.fill();
  c.fillStyle = '#111'; c.fillRect(-1500, FGY - 44, 1440, 8); c.fillRect(960, FGY - 44, 1500, 8);
  c.fillStyle = 'rgba(179,38,30,.45)'; c.beginPath(); c.ellipse(450, FGY + 20, 120, 22, 0, 0, 7); c.fill();
  c.fillStyle = 'rgba(0,0,0,.25)'; c.font = 'bold 30px sans-serif-condensed, Arial Narrow, sans-serif'; c.textAlign = 'center'; c.fillText(v.promo || '', 450, FGY + 30);
  // back fence
  c.strokeStyle = 'rgba(160,160,170,.35)'; c.lineWidth = 1;
  for (let x = -60; x < 960; x += 14) { c.beginPath(); c.moveTo(x, 150); c.lineTo(x + 40, FGY - 40); c.stroke(); c.beginPath(); c.moveTo(x + 40, 150); c.lineTo(x, FGY - 40); c.stroke(); }
  c.fillStyle = '#111'; c.fillRect(-64, 140, 1028, 10);
  for (const px of [-60, 300, 600, 960]) { c.fillStyle = '#222'; c.fillRect(px - 5, 140, 10, FGY - 180); }
  // camera zoom (bigger fighters on narrow screens)
  const z = 1.3, cx = (v.x[0] + v.x[1]) / 2;
  c.save(); c.translate(450, FGY - 40); c.scale(z, z); c.translate(-clamp(cx, 300, 600), -(FGY - 40));
  // fighters (interp)
  const k = Math.min(1, dt * 13);
  for (let i = 0; i < 2; i++) { v.pose[i] = lerpPose(v.pose[i], v.tp[i], k); v.x[i] += (v.tx[i] - v.x[i]) * Math.min(1, dt * 9); }
  v.bob += dt * 6;
  const order = v.tp[0] === POSES.bottom || v.tp[0] === POSES.ko ? [0, 1] : [1, 0];
  for (const i of order) {
    const standing = v.tp[i] === POSES.guard;
    drawFig(c, v.x[i], FGY + 8, v.fc[i], v.pose[i], v.F[i].look, 1.75, { dy: standing ? Math.sin(v.bob + i * 2) * 2 : 0, gloves: v.col[i] });
  }
  // front fence posts
  c.fillStyle = 'rgba(20,20,24,.9)'; c.fillRect(-1500, FGY + 60, FW + 3000, 6);
  // sparks
  v.sparks = v.sparks.filter(p => (p.life -= dt) > 0);
  for (const p of v.sparks) {
    if (p.ring) { c.strokeStyle = `rgba(255,220,120,${p.life * 2})`; c.lineWidth = 4; c.beginPath(); c.arc(p.x, p.y, (0.5 - p.life) * 160, 0, 7); c.stroke(); continue; }
    p.x += p.vx; p.y += p.vy; p.vy += .3; c.fillStyle = p.c; c.globalAlpha = Math.min(1, p.life * 3); c.fillRect(p.x, p.y, 4, 4); c.globalAlpha = 1;
  }
  c.restore();
  // banners
  if (v.sub) { c.fillStyle = v.sub.ok ? '#b3261e' : 'rgba(0,0,0,.65)'; roundRect(c, 300, 120, 300, 40, 8); c.fill(); c.fillStyle = '#fff'; c.font = 'bold 20px sans-serif-condensed, Arial Narrow, sans-serif'; c.fillText((v.sub.ok ? 'TAP! ' : '') + v.sub.t.toUpperCase(), 450, 148); }
  if (v.banner) {
    v.banner.life -= dt;
    if (v.banner.life > 0) { c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(-1500, 172, FW + 3000, 64); c.fillStyle = '#e8c547'; c.font = 'bold 44px sans-serif-condensed, Arial Narrow, sans-serif'; c.fillText(v.banner.t.toUpperCase(), 450, 220); }
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
}

// Home-screen backdrop: dark arena atmosphere (spotlights, cage mesh, corner haze, gym-name watermark). Redrawn only on resize/name change.
function drawBackdrop(cv) {
  const W = cv.width, H = cv.height, key = W + 'x' + H + (typeof G !== 'undefined' && G ? G.gymName : '');
  if (cv._bk === key) return; cv._bk = key;
  const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0);
  let g = c.createRadialGradient(W * .5, H * .35, 0, W * .5, H * .5, Math.max(W, H) * .8); g.addColorStop(0, '#1a1d26'); g.addColorStop(1, '#050608'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const haze = (x, y, r, col) => { const h = c.createRadialGradient(x, y, 0, x, y, r); h.addColorStop(0, col); h.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = h; c.fillRect(0, 0, W, H); };
  haze(W * .08, H * .95, W * .45, 'rgba(210,50,40,.22)'); haze(W * .95, H * .9, W * .4, 'rgba(40,90,220,.16)');
  c.globalCompositeOperation = 'screen'; // spotlight cones
  for (const [x, a] of [[.28, .1], [.62, .07], [.86, .05]]) { const cx = W * x, gg = c.createLinearGradient(0, 0, 0, H); gg.addColorStop(0, `rgba(255,240,220,${a * 1.6})`); gg.addColorStop(1, 'rgba(255,240,220,0)'); c.fillStyle = gg; c.beginPath(); c.moveTo(cx - W * .015, 0); c.lineTo(cx + W * .015, 0); c.lineTo(cx + W * .16, H); c.lineTo(cx - W * .16, H); c.closePath(); c.fill(); }
  c.globalCompositeOperation = 'source-over';
  // octagon floor outline
  c.strokeStyle = 'rgba(255,255,255,.06)'; c.lineWidth = Math.max(1, W / 600); c.beginPath();
  for (let k = 0; k <= 8; k++) { const t = (k + .5) / 8 * Math.PI * 2, x = W * .55 + Math.cos(t) * W * .42, y = H * 1.02 + Math.sin(t) * H * .2; k ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
  // chain-link mesh, fading downwards
  const s = Math.max(14, W / 70); c.lineWidth = 1; const mg = c.createLinearGradient(0, 0, 0, H); mg.addColorStop(0, 'rgba(255,255,255,.035)'); mg.addColorStop(.7, 'rgba(255,255,255,.012)'); mg.addColorStop(1, 'rgba(255,255,255,0)'); c.strokeStyle = mg;
  c.beginPath(); for (let x = -H; x < W + H; x += s) { c.moveTo(x, 0); c.lineTo(x + H, H); c.moveTo(x + H, 0); c.lineTo(x, H); } c.stroke();
  // gym name watermark
  const nm = (typeof G !== 'undefined' && G && G.gymName || '').toUpperCase(); if (nm) { c.save(); c.font = `900 italic ${Math.round(H * .2)}px Barlow Condensed, Arial Narrow, sans-serif`; c.fillStyle = 'rgba(255,255,255,.028)'; c.textAlign = 'right'; c.fillText(nm, W * .98, H * .96); c.restore(); }
  // grain + vignette
  try { const id = c.getImageData(0, 0, W, H), d = id.data; for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * 9; d[i] += n; d[i + 1] += n; d[i + 2] += n; } c.putImageData(id, 0, 0); } catch (e) { }
  g = c.createRadialGradient(W * .5, H * .5, Math.min(W, H) * .3, W * .5, H * .5, Math.max(W, H) * .75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.6)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
}
