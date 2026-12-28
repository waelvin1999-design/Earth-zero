// Illustrated head-and-shoulders fighter portraits (2D canvas). Deterministic per fighter id; uses f.look
// (skin, hair, eye, hs 0-11 hairstyle, bs 0-5 beard, tat). drawBust(ctx, w, h, f, o) — o.flip mirrors, o.bg=false skips backdrop.
const drawBust = (() => {
  const hsh = s => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
  const rng = seed => () => (seed = Math.imul(seed ^ seed >>> 15, 2246822507) + 0x9e3779b9 >>> 0, (seed >>> 8) / 16777216);
  const rgb = h => { h = (h || '#c98f62').replace('#', ''); if (h.length === 3) h = h.replace(/./g, c => c + c); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const css = (c, a = 1) => `rgba(${c.map(v => Math.max(0, Math.min(255, Math.round(v)))).join(',')},${a})`;
  const mul = (c, k) => c.map(v => v * k), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const lum = c => (c[0] * .3 + c[1] * .59 + c[2] * .11) / 255;

  // ---- photo portraits (img/faces.jpg atlas + js/faces_meta.js); fall back to the drawn bust until loaded ----
  const FM = window.FACES_META, FILES = FM ? (FM.files || [['img/faces.jpg', FM.n]]) : [];
  const FIMGS = FILES.map(([src]) => { const im = new Image(); im.onload = () => { im.ok = true; try { typeof drawPortraits === 'function' && drawPortraits(document); } catch (e) { } }; im.src = src; return im; });
  // fighter ethnicity from nationality (+ skin tone for mixed countries); faces carry W/B/A/X tags in FACES_META.eth
  function ethOf(f, tone) {
    const c = f.c || '', q = (hsh((f.id || f.last || 'x') + 'eth') % 100) / 100;
    if (/^(JPN|KOR|CHN)$/.test(c)) return 'A';
    if (c === 'NGA') return 'B';
    if (/^(IRL|POL|SWE|RUS)$/.test(c)) return 'W';
    if (/^(MEX|BRA)$/.test(c)) return tone === 'D' ? (q < .6 ? 'B' : 'X') : tone === 'L' ? (q < .35 ? 'W' : 'X') : 'X';
    return tone === 'L' ? 'W' : tone === 'D' ? 'B' : c === 'NZL' ? 'X' : q < .55 ? 'X' : 'B';
  }
  // young, clean-shaven faces: a fighter first seen as an adult before 21 gets one of these
  const YOUNG = new Set('0 8 63 80 100 110 154 167 172 212 219 222 225 259 299 364 376 382 398 404 434 457 477 503 546 566 590 597 601 607 629 641 654 661 689 696 701 733 750 21 230 260 390 520 581 657 673 680 684 700 704 715 719 720 763 53 59 98 142 159 177 203 249 266 399 511 736 743 746 761 765 778 88 127 183 304 351 361 393 411 417 443 475 481 500 515 527 545 561 724 755 206 300 350 381 401 469 487 598 14 27 39 54 66 76 119 753 774 779'.split(' ').map(Number)), isYoung = f => { try { return f.born != null && typeof G !== 'undefined' && G && age(f) < 21; } catch (e) { return false; } };
  window.FACE_YOUNG = YOUNG;
  // the same young faces, painted older (img/faces_old.jpg): one row set at about 50, one at about 75. Only Legacy mode asks for them (f.yrs)
  const OLDN = new Map([...YOUNG].map((v, i) => [v, i])); let OLDI = null;
  const oldImg = () => { if (!OLDI) { OLDI = new Image(); OLDI.onload = () => { OLDI.ok = true; try { window.LEGACY_MODE && LEGACY_MODE.faces(); } catch (e) { } }; OLDI.src = 'img/faces_old.jpg'; } return OLDI.ok ? OLDI : null; };
  const ramp = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  // what fighting leaves behind. Every portrait is lined up the same way, so one drawing fits all faces. m: { eye, cut, nose, lip: side -1/1 or 0, sc: [scars], ear: 0-2 }
  function marks(c, m) {
    const G2 = (x, y, rx, ry, col, a) => { c.save(); c.translate(x, y); c.scale(rx, ry); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(.55, `rgba(${col},${a * .72})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); };
    const line = (p, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
    c.lineCap = 'round';
    for (let s = -1; m.ear && s < 2; s += 2) { const x = 56 + s * 26.6; c.globalCompositeOperation = 'multiply'; G2(x, 47, 3.4, 5.6, '176,96,84', .5 + m.ear * .14); c.globalCompositeOperation = 'source-over'; for (const [dx, dy, r] of [[0, -3.2, 1.7], [s * .7, .4, 1.9], [0, 3.6, 1.5]].slice(0, 1 + m.ear)) { G2(x + dx, 47 + dy, r * 1.25, r * 1.15, '120,58,48', .3); G2(x + dx - .4, 46.5 + dy, r * .75, r * .7, '236,186,166', .26); } }
    for (const k of m.sc || []) { const l = { bl: [[41.4, 35.6], [43, 39.2], [43.6, 42.6]], br: [[69.8, 35.8], [68.6, 39], [68.8, 42.8]], cl: [[37.6, 57], [39.8, 59.2], [41.6, 62]], cr: [[74.4, 57], [72.6, 59.4], [70.6, 61.6]], ch: [[52.6, 75.2], [55.6, 76.4], [58.8, 75.8]], no: [[53.2, 52], [57.4, 53.4], [59.4, 53.2]] }[k]; if (!l) continue; c.globalCompositeOperation = 'source-over'; c.globalCompositeOperation = 'multiply'; line(l.map(([x, y]) => [x + .4, y + .4]), 1.3, 'rgba(120,60,54,.4)'); c.globalCompositeOperation = 'screen'; line(l, .8, 'rgba(190,140,124,.5)'); c.globalCompositeOperation = 'source-over'; }
    if (m.eye) { const x = 56 + m.eye * 11; c.globalCompositeOperation = 'multiply'; G2(x, 47.4, 9.6, 6.6, '150,84,120', .62); G2(x + m.eye * .8, 51, 7.6, 3, '120,50,84', .62); G2(x + m.eye * 4, 44, 5.4, 4.4, '170,96,110', .45); c.globalCompositeOperation = 'source-over'; G2(x + m.eye * 1.5, 53, 5.4, 1.7, '255,220,205', .2); }
    if (m.lip) { c.globalCompositeOperation = 'multiply'; G2(56 + m.lip * 4.6, 68.6, 4.4, 2.6, '176,60,64', .6); c.globalCompositeOperation = 'source-over'; line([[56 + m.lip * 4.4, 67.4], [56 + m.lip * 4.8, 69.4]], .8, 'rgba(96,8,14,.85)'); }
    if (m.cut) { const x = 56 + m.cut * 12.4, d = m.cut; c.globalCompositeOperation = 'multiply'; G2(x, 38, 6.4, 3.4, '190,70,66', .55); c.globalCompositeOperation = 'source-over'; line([[x - d * 3.2, 37.4], [x, 38.2], [x + d * 3.4, 40]], .9, 'rgba(120,18,20,.85)'); for (let i = -1; i < 2; i++) line([[x + d * i * 2.2 + d * .3, 36.7 + (i + 1) * .8], [x + d * i * 2.2 - d * .3, 39.2 + (i + 1) * .8]], .4, 'rgba(30,20,24,.75)'); }
    if (m.nose) { c.globalCompositeOperation = 'multiply'; G2(56, 56, 7.4, 6, '176,84,84', .42); c.globalCompositeOperation = 'source-over'; c.save(); c.translate(56, 53.4); c.rotate(m.nose * .07); c.fillStyle = 'rgba(60,30,24,.35)'; c.beginPath(); c.roundRect ? c.roundRect(-8.2, -1.6, 16.6, 4.7, 1.6) : c.rect(-8.2, -1.6, 16.6, 4.7); c.fill(); const g = c.createLinearGradient(-8, 0, 8, 0); g.addColorStop(0, '#d9c7ab'); g.addColorStop(.5, '#f6ead6'); g.addColorStop(1, '#d2bfa2'); c.fillStyle = g; c.beginPath(); c.roundRect ? c.roundRect(-8, -2.2, 16, 4.4, 1.5) : c.rect(-8, -2.2, 16, 4.4); c.fill(); line([[-2.6, -1.8], [-2.8, 1.8]], .35, 'rgba(120,96,70,.35)'); line([[2.8, -1.8], [2.6, 1.8]], .35, 'rgba(120,96,70,.35)'); c.restore(); }
  }
  function faceOf(f) {
    const L = f.look || (f.look = {});
    if (L.face != null && L.face < FM.n && (L.fv === 2 || !FM.eth)) return L.face;
    const sl = lum(rgb(L.skin)), tone = sl > .66 ? 'L' : sl > .42 ? 'M' : 'D', eth = FM.eth ? ethOf(f, tone) : null;
    const hc = rgb(L.hair || '#222'), hcls = L.bald ? '.' : hc[0] > 180 && hc[1] > 150 ? 'b' : hc[0] > 120 && hc[0] > hc[1] * 1.6 ? 'r' : '.';
    const pass = [i => FM.eth[i] === eth && FM.hair[i] === hcls, i => FM.eth[i] === eth, i => FM.tone[i] === tone && FM.hair[i] === hcls, i => FM.tone[i] === tone];
    let cand = []; for (const ok of eth ? pass : pass.slice(2)) { for (let i = 0; i < FM.n; i++) if (ok(i)) cand.push(i); if (cand.length) break; }
    const used = new Set(((typeof G !== 'undefined' && G && G.fighters) || []).filter(x => x !== f && x.look).map(x => x.look.face));
    if (L.yf || isYoung(f)) { const y = cand.filter(i => YOUNG.has(i)); if (y.length) cand = y; }
    const h = hsh(f.id || f.last || 'x'), ord = cand.map(i => [hsh(h + ':' + i), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    L.fv = 2; return L.face = ord.find(i => !used.has(i)) ?? ord[0];
  }
  // cut-out portraits: img/f/<n>.webp, framed exactly like the sheet above but large and without a background. The last hundred stay in memory
  const CUT = new Map();
  function cutOf(i, again) {
    let im = CUT.get(i); if (im) { CUT.delete(i); CUT.set(i, im); } else {
      im = new Image(); im.w = []; CUT.set(i, im); if (CUT.size > 100) CUT.delete(CUT.keys().next().value);
      const end = ok => () => { im.st = ok; const w = im.w; im.w = []; w.forEach(g => { try { g(); } catch (e) { } }); }; im.onload = end(1); im.onerror = end(-1); im.src = `img/f/${i}.webp`;
    }
    if (!im.st && again) im.w.push(again); return im;
  }
  // a man in front of a colour of the page (o.cut), or with the red and blue light of the arena around him (o.rim)
  function drawCut(c, W, H, f, o) {
    const i0 = faceOf(f), im = cutOf(i0, o.again); if (im.st === -1) return false;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); if (im.st !== 1) { c.restore(); return true; }
    if (o.flip) { c.translate(W, 0); c.scale(-1, 1); } c.imageSmoothingQuality = 'high'; const src = f.mk || f.yrs > 31 && OLDN.has(i0) ? lived(f, i0, im, W) : im; stand(c, W, H, o, (x, y) => c.drawImage(src, x, y, W, H)); c.restore(); return true;
  }
  // the same man later in life or after a hard night, painted onto the cut-out so that nothing spills over the edge
  const OFF = document.createElement('canvas');
  function lived(f, i0, im, W) {
    OFF.width = OFF.height = W; const c = OFF.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(im, 0, 0, W, W);
    if (f.yrs > 31 && OLDN.has(i0) && oldImg()) { c.globalCompositeOperation = 'source-atop'; for (const [st, a] of [[0, ramp(f.yrs, 31, 54)], [1, ramp(f.yrs, 52, 78)]]) if (a > 0) { const n = OLDN.get(i0) + st * OLDN.size, px = FM.px; c.globalAlpha = a; c.drawImage(OLDI, (n % 20) * px, Math.floor(n / 20) * px, px, px, 0, 0, W, W); } }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; if (f.mk) { c.save(); c.scale(W / 112, W / 112); try { marks(c, f.mk); } catch (e) { } c.restore(); }
    c.globalCompositeOperation = 'destination-in'; c.drawImage(im, 0, 0, W, W); return OFF;
  }
  function stand(c, W, H, o, put) {
    if (!o.rim) return put(0, 0); const k = W / 270, D = W * 3; // only the shadow lands on the canvas
    for (const [col, dx, b] of [['rgba(255,40,70,.85)', -3, 7], ['rgba(40,120,255,.95)', 4, 9]]) { c.shadowColor = col; c.shadowBlur = b * k; c.shadowOffsetX = dx * k + D; put(-D, 0); }
    c.shadowColor = 'transparent'; c.shadowOffsetX = c.shadowBlur = 0; put(0, 0);
    c.globalCompositeOperation = 'destination-in'; const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(.74, '#000'); g.addColorStop(.9, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'transparent'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  }
  function drawFace(c, W, H, f, o) {
    if (!FM) return false; if (o.cut && drawCut(c, W, H, f, o)) return true;
    const i0 = faceOf(f); let i = i0, k = 0; while (k < FILES.length - 1 && i >= FILES[k][1]) i -= FILES[k++][1];
    const FIMG = FIMGS[k]; if (!FIMG || !FIMG.ok) return false;
    const px = FM.px, sx = (i % FM.cols) * px, sy = Math.floor(i / FM.cols) * px;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H);
    if (o.flip) { c.translate(W, 0); c.scale(-1, 1); }
    const sz = Math.max(W, H), put = (im, x, y) => c.drawImage(im, x, y, px, px, (W - sz) / 2, (H - sz) / 2, sz, sz); c.imageSmoothingQuality = 'high'; put(FIMG, sx, sy);
    if (f.yrs > 31 && OLDN.has(i0) && oldImg()) for (const [st, a] of [[0, ramp(f.yrs, 31, 54)], [1, ramp(f.yrs, 52, 78)]]) if (a > 0) { const n = OLDN.get(i0) + st * OLDN.size; c.globalAlpha = a; put(OLDI, (n % 20) * px, Math.floor(n / 20) * px); }
    if (f.mk) { c.globalAlpha = 1; c.translate((W - sz) / 2, (H - sz) / 2); c.scale(sz / 112, sz / 112); try { marks(c, f.mk); } catch (e) { } }
    c.restore(); return true;
  }

  function traits(f) {
    const L = f.look || {}, q = rng(hsh(f.id || f.last || 'x')), dk = 1 - lum(rgb(L.skin));
    const hs = L.hs != null ? L.hs : L.bald ? 0 : Math.floor(q() * 12), bs = L.bs != null ? L.bs : L.beard ? 1 + Math.floor(q() * 5) : q() < .3 ? 1 : 0;
    const grap = f.a ? (f.a.wre || 0) + (f.a.bjj || 0) > (f.a.str || 0) * 1.6 : false, fights = f.rec ? ((f.rec.pro || {}).w || 0) + ((f.rec.pro || {}).l || 0) + ((f.rec.am || {}).w || 0) + ((f.rec.am || {}).l || 0) : 0;
    return {
      skin: rgb(L.skin), hair: rgb(L.hair || '#1b1410'), eye: rgb(L.eye || (dk > .4 ? '#2a1d14' : '#4a3222')), hs, bs, tat: L.tat || 0,
      fw: 15.5 + q() * 3.5, jw: .72 + q() * .24, chin: 3 + q() * 3, ch: 24 + q() * 3, nw: .8 + q() * .5, nb: q() < .25 + fights * .02, brow: (q() - .5) * .35,
      lip: .8 + q() * .5, ey: q() * 1.5, es: .9 + q() * .25, neck: .95 + q() * .3, cauli: grap && q() < .6, scar: q() < .12 + fights * .015, sx: q(), sy: q(),
      age: f.age || 24, q,
    };
  }

  return function drawBust(c, W, H, f, o = {}) {
    if (window.KID && KID.is(f)) { if (f.look && f.born != null) f.look.face = null; if (!o.rim) return KID.draw(c, W, H, f, o);
      const k = document.createElement('canvas'); k.width = W; k.height = H; KID.draw(k.getContext('2d'), W, H, f, { cut: 1 }); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); stand(c, W, H, o, (x, y) => c.drawImage(k, x, y, W, H)); c.restore(); return; } // under 16: a cartoon, and a fresh adult photo at 16
    if (drawFace(c, W, H, f, o)) return;
    const t = traits(f), s = Math.min(W, H) / 100;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H);
    if (o.flip) { c.translate(W, 0); c.scale(-1, 1); }
    c.translate((W - 100 * s) / 2, (H - 100 * s) / 2); c.scale(s, s); c.translate(50, 50); c.scale(1.5, 1.5); c.translate(-50, -47);
    const S = t.skin, dark = lum(S) < .35;
    // backdrop
    if (o.bg !== false) {
      const sh = rgb((f.look || {}).shorts || '#b3261e'), g = c.createRadialGradient(38, 30, 4, 50, 50, 75);
      g.addColorStop(0, css(mix([60, 64, 76], sh, .35))); g.addColorStop(1, css([10, 11, 15])); c.fillStyle = g; c.fillRect(-40, -40, 180, 180);
    }
    const lit = (x0, y0, x1, y1, base, hi = 1.18, lo = .62) => { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, css(mul(base, hi))); g.addColorStop(.55, css(base)); g.addColorStop(1, css(mul(base, lo))); return g; };
    const cx = 50, hy = 40, fw = t.fw, top = hy - t.ch * .62, jawY = hy + t.ch * .5, chinY = jawY + t.chin;
    // ---- shoulders / traps / chest ----
    c.beginPath(); c.moveTo(-2, 101); c.lineTo(-2, 86); c.bezierCurveTo(6, 76, 24, 74, 36, 70); c.bezierCurveTo(42, 68, 44, 62, 44, 58);
    c.lineTo(56, 58); c.bezierCurveTo(56, 62, 58, 68, 64, 70); c.bezierCurveTo(76, 74, 94, 76, 102, 86); c.lineTo(102, 101); c.closePath();
    c.fillStyle = lit(10, 60, 90, 100, S, 1.1, .55); c.fill();
    c.strokeStyle = css(mul(S, .55), .55); c.lineWidth = .8; // collarbones + pec line
    c.beginPath(); c.moveTo(30, 80); c.quadraticCurveTo(40, 77, 47, 80); c.moveTo(70, 80); c.quadraticCurveTo(60, 77, 53, 80); c.stroke();
    c.globalAlpha = .45; c.beginPath(); c.moveTo(24, 96); c.quadraticCurveTo(36, 90, 49, 94); c.moveTo(76, 96); c.quadraticCurveTo(64, 90, 51, 94); c.stroke(); c.globalAlpha = 1;
    if (t.tat) { // tribal sleeve on the left shoulder
      c.strokeStyle = 'rgba(15,18,26,.75)'; c.lineWidth = 1.4; const r = rng(hsh(f.id) ^ 77);
      for (let k = 0; k < 4 + t.tat; k++) { const y = 80 + r() * 16, x = 2 + r() * 16; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 5, y - 6 + r() * 4, x + 10 + r() * 6, y - 2); c.stroke(); }
    }
    // ---- neck ----
    const nw = 9.5 * t.neck;
    c.beginPath(); c.moveTo(cx - nw, jawY - 4); c.lineTo(cx - nw - 1.5, 66); c.quadraticCurveTo(cx, 72, cx + nw + 1.5, 66); c.lineTo(cx + nw, jawY - 4); c.closePath();
    c.fillStyle = lit(cx - nw, 0, cx + nw, 0, mul(S, .9)); c.fill();
    const ns = c.createLinearGradient(0, jawY - 2, 0, jawY + 8); ns.addColorStop(0, css(mul(S, .35), .7)); ns.addColorStop(1, css(mul(S, .35), 0)); c.fillStyle = ns; c.fillRect(cx - nw - 2, jawY - 2, nw * 2 + 4, 10);
    // ---- ears ----
    for (const side of [-1, 1]) {
      const ex = cx + side * (fw - .6), ey = hy + 1;
      c.beginPath(); c.ellipse(ex + side * 1.8, ey, t.cauli && side < 0 ? 3.6 : 2.8, 5.2, side * .15, 0, Math.PI * 2); c.fillStyle = css(mul(S, .88)); c.fill();
      c.beginPath(); c.ellipse(ex + side * 1.9, ey, 1.4, 3.2, side * .15, 0, Math.PI * 2); c.fillStyle = css(mul(S, .62)); c.fill();
      if (t.cauli && side < 0) { c.fillStyle = css(mul(S, .75)); for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(ex - 2 + k * .3, ey - 2.5 + k * 2.4, 1.2, 0, 7); c.fill(); } }
    }
    // ---- head shape ----
    const head = () => {
      c.beginPath(); c.moveTo(cx - fw, hy + 2);
      c.bezierCurveTo(cx - fw - .6, top + 4, cx - fw * .55, top, cx, top);
      c.bezierCurveTo(cx + fw * .55, top, cx + fw + .6, top + 4, cx + fw, hy + 2);
      c.bezierCurveTo(cx + fw, jawY - 3, cx + fw * t.jw, jawY, cx + 4.5, chinY - .5);
      c.quadraticCurveTo(cx, chinY + 1, cx - 4.5, chinY - .5);
      c.bezierCurveTo(cx - fw * t.jw, jawY, cx - fw, jawY - 3, cx - fw, hy + 2); c.closePath();
    };
    head(); const hg = c.createRadialGradient(cx - 5, hy - 6, 2, cx, hy + 2, fw * 1.55);
    hg.addColorStop(0, css(mul(S, 1.2))); hg.addColorStop(.6, css(S)); hg.addColorStop(1, css(mul(S, .66))); c.fillStyle = hg; c.fill();
    c.save(); head(); c.clip();
    // cheekbone / jaw shading, eye sockets
    const sd = (x, y, rx, ry, a) => { const g = c.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry)); g.addColorStop(0, css(mul(S, .55), a)); g.addColorStop(1, css(mul(S, .55), 0)); c.fillStyle = g; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };
    const eY = hy + t.ey;
    sd(cx - 6.5 * t.es, eY, 6, 3.6, .45); sd(cx + 6.5 * t.es, eY, 6, 3.6, .45);
    sd(cx - fw + 1, hy + 9, 4, 9, .4); sd(cx + fw - 1, hy + 9, 4, 9, .55); sd(cx, chinY + 1, 7, 2.5, .35);
    // stubble/beard base (drawn inside the head clip)
    const beardCol = mix(t.hair, S, .15);
    if (t.bs >= 1) {
      c.fillStyle = css(beardCol, t.bs === 1 ? .28 : .9);
      c.beginPath();
      if (t.bs === 4) { c.ellipse(cx, chinY - 2.5, 5, 4.5, 0, 0, 7); }
      else { c.moveTo(cx - fw, hy + 4); c.bezierCurveTo(cx - fw + .5, jawY + 2, cx - 6, chinY + 3, cx, chinY + 3); c.bezierCurveTo(cx + 6, chinY + 3, cx + fw - .5, jawY + 2, cx + fw, hy + 4);
        c.lineTo(cx + fw - 3, hy + 6); c.quadraticCurveTo(cx + 5, hy + 9, cx + 4, hy + 13.5); c.lineTo(cx - 4, hy + 13.5); c.quadraticCurveTo(cx - 5, hy + 9, cx - fw + 3, hy + 6); c.closePath(); }
      c.fill();
      if (t.bs >= 2) { const r = rng(hsh(f.id) ^ 5); c.strokeStyle = css(mul(beardCol, .6), .5); c.lineWidth = .35; for (let k = 0; k < 90; k++) { const x = cx - fw + r() * fw * 2, y = hy + 6 + r() * (chinY - hy - 3); c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - .5), y + 1.2); c.stroke(); } }
    }
    if (t.bs >= 2 && t.bs !== 4 || t.bs === 5) { c.fillStyle = css(beardCol, .92); c.beginPath(); c.ellipse(cx, hy + 13, 5.2, 1.6, 0, 0, 7); c.fill(); } // moustache
    c.restore();
    // ---- eyes ----
    for (const side of [-1, 1]) {
      const ex = cx + side * 6.3 * t.es, ey = eY + 1;
      c.beginPath(); c.moveTo(ex - 3.3, ey); c.quadraticCurveTo(ex, ey - 2.3, ex + 3.3, ey); c.quadraticCurveTo(ex, ey + 1.7, ex - 3.3, ey); c.closePath();
      c.fillStyle = css(dark ? [215, 205, 195] : [235, 228, 220]); c.fill();
      c.save(); c.clip(); c.beginPath(); c.arc(ex + side * -.2, ey - .1, 1.55, 0, 7); c.fillStyle = css(t.eye); c.fill();
      c.beginPath(); c.arc(ex + side * -.2, ey - .1, .7, 0, 7); c.fillStyle = '#0a0806'; c.fill();
      c.fillStyle = css(mul(S, .4), .5); c.fillRect(ex - 4, ey - 3, 8, 1.6); c.restore();
      c.beginPath(); c.arc(ex + side * -.2 + .5, ey - .6, .35, 0, 7); c.fillStyle = 'rgba(255,255,255,.85)'; c.fill();
      c.strokeStyle = css(mul(S, .28)); c.lineWidth = .7; c.beginPath(); c.moveTo(ex - 3.4, ey + .1); c.quadraticCurveTo(ex, ey - 2.5, ex + 3.4, ey - .1); c.stroke();
      c.strokeStyle = css(mul(S, .6), .6); c.lineWidth = .4; c.beginPath(); c.moveTo(ex - 2.6, ey - 2.4); c.quadraticCurveTo(ex, ey - 3.6, ex + 2.8, ey - 2.2); c.stroke(); // lid crease
      // brow
      const by = ey - 4.6, bc = mix(t.hair, [20, 16, 14], .25);
      c.fillStyle = css(bc, .95); c.beginPath();
      c.moveTo(ex - side * 3.9, by + 1.1 + side * t.brow); c.quadraticCurveTo(ex, by - 1.4, ex + side * 4.2, by + .4 - side * t.brow * 2);
      c.quadraticCurveTo(ex, by + .1, ex - side * 3.9, by + 2.3 + side * t.brow); c.closePath(); c.fill();
    }
    // ---- nose ----
    const ny = hy + 9, nwid = 3 * t.nw;
    c.strokeStyle = css(mul(S, .5), .7); c.lineWidth = .8;
    c.beginPath(); c.moveTo(cx - 1.6, eY + 2); c.quadraticCurveTo(cx - 1.3 + (t.nb ? 1.2 : 0), ny - 3, cx - nwid * .4, ny); c.stroke();
    c.fillStyle = css(mul(S, .6), .6); c.beginPath(); c.ellipse(cx, ny + .3, nwid, 1.7, 0, 0, Math.PI); c.fill();
    c.fillStyle = css(mul(S, .25), .85); for (const sd2 of [-1, 1]) { c.beginPath(); c.ellipse(cx + sd2 * nwid * .45, ny + .4, .9, .5, 0, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.ellipse(cx + .6, ny - 3, .7, 2.5, 0, 0, 7); c.fill();
    // ---- mouth ----
    const my = hy + 14.5, mw = 4.6 * t.lip;
    if (!(t.bs >= 3 && t.bs !== 4)) { c.fillStyle = css(mix(S, [150, 70, 70], .25)); c.beginPath(); c.moveTo(cx - mw, my); c.quadraticCurveTo(cx, my + 2.4 * t.lip, cx + mw, my); c.closePath(); c.fill(); }
    c.strokeStyle = css(mul(S, .3)); c.lineWidth = .8; c.beginPath(); c.moveTo(cx - mw, my); c.quadraticCurveTo(cx, my + .5, cx + mw, my); c.stroke();
    if (t.scar) { c.strokeStyle = css(mix(S, [235, 200, 190], .4), .8); c.lineWidth = .6; const x = cx + (t.sx < .5 ? -7 : 6), y = eY - 4.5; c.beginPath(); c.moveTo(x - 1, y - 1.5); c.lineTo(x + 1.5, y + 2); c.stroke(); }
    // ---- hair ----
    drawHair(c, t, cx, hy, top, fw, f);
    // ---- photographic finish: specular sheen, rim light, grain, soft focus, vignette ----
    const spec = (x, y, rx, ry, a) => { const g = c.createRadialGradient(x, y, 0, x, y, rx); g.addColorStop(0, `rgba(255,248,240,${a})`); g.addColorStop(1, 'rgba(255,248,240,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };
    c.globalCompositeOperation = 'soft-light'; spec(cx - 4, top + 6, 7, 4, .5); spec(cx + .5, hy + 6, 1.6, 4, .55); spec(cx - 8, hy + 5, 4, 3, .35); spec(cx + 8, hy + 5, 3, 2.5, .2); spec(30, 80, 14, 7, .35);
    c.globalCompositeOperation = 'source-over';
    c.restore();
    post(c, W, H, hsh(f.id || 'x'), o.bg !== false);
  };
  function post(c, W, H, seed, vig) {
    try {
      const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H; const x = tmp.getContext('2d');
      x.filter = `blur(${Math.max(.4, W / 320)}px)`; x.drawImage(c.canvas, 0, 0); x.filter = 'none';
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = .55; c.drawImage(tmp, 0, 0); c.globalAlpha = 1;
      const id = c.getImageData(0, 0, W, H), d = id.data, r = rng(seed);
      for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const n = (r() - .5) * 14; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
      c.putImageData(id, 0, 0);
      if (vig) { const g = c.createRadialGradient(W * .5, H * .45, W * .25, W * .5, H * .5, W * .75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.55)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
      c.restore();
    } catch (e) { }
  }

  function drawHair(c, t, cx, hy, top, fw, f) {
    const H = t.hair, hs = t.hs, r = rng(hsh(f.id) ^ 99);
    if (hs === 0) { c.fillStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.ellipse(cx - 4, top + 4, 6, 2.5, -.3, 0, 7); c.fill(); return; }
    const fill = (a = 1) => { c.fillStyle = css(H, a); c.fill(); };
    const capShape = (hl, puff = 0, sideDrop = 0) => { // hairline height hl (y), extra volume puff
      c.beginPath(); c.moveTo(cx - fw - .4 - puff * .5, hy + sideDrop);
      c.bezierCurveTo(cx - fw - 1 - puff, top - puff * .6, cx - fw * .6, top - 1.2 - puff, cx, top - 1.2 - puff);
      c.bezierCurveTo(cx + fw * .6, top - 1.2 - puff, cx + fw + 1 + puff, top - puff * .6, cx + fw + .4 + puff * .5, hy + sideDrop);
      c.lineTo(cx + fw - 1.5, hy - 2); c.quadraticCurveTo(cx + fw - 3, hl, cx + 6, hl - .6); c.quadraticCurveTo(cx, hl + .8, cx - 6, hl - .6);
      c.quadraticCurveTo(cx - fw + 3, hl, cx - fw + 1.5, hy - 2); c.closePath();
    };
    const strands = (n, a, len) => { c.strokeStyle = css(mul(H, 1.6), a); c.lineWidth = .35; for (let k = 0; k < n; k++) { const x = cx - fw + r() * fw * 2, y = top + r() * 8; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - .5) * 2, y + len * (.5 + r())); c.stroke(); } };
    const hl = top + 7.5;
    switch (hs) {
      case 1: capShape(hl + 1); fill(.5); strands(60, .12, 1); break; // buzz
      case 2: case 3: capShape(hl, hs === 3 ? 1.6 : .8); fill(); strands(70, .18, 3); break; // short / textured crop
      case 4: capShape(hl, 0); fill(.45); c.beginPath(); c.moveTo(cx - fw * .85, top + 2); c.quadraticCurveTo(cx, top - 6.5, cx + fw * .85, top + 2); c.lineTo(cx + fw * .7, hl); c.lineTo(cx - fw * .7, hl); c.closePath(); fill(); break; // high fade / flat top
      case 5: capShape(hl, 1); fill(); c.beginPath(); c.ellipse(cx + 2, top - 3.5, 4.2, 3.4, 0, 0, 7); fill(); break; // top knot
      case 6: capShape(hl + 1); fill(.35); c.beginPath(); c.moveTo(cx - 3, hl); c.quadraticCurveTo(cx - 4, top - 7, cx, top - 7.5); c.quadraticCurveTo(cx + 4, top - 7, cx + 3, hl); c.closePath(); fill(); break; // mohawk
      case 7: case 10: capShape(hl, .6); fill(); c.strokeStyle = css(mul(H, 1.9), .5); c.lineWidth = .6; for (let k = -3; k <= 3; k++) { c.beginPath(); c.moveTo(cx + k * 3.4, hl); c.quadraticCurveTo(cx + k * 3.8, top + 1, cx + k * 2.6, top - .6); c.stroke(); }
        if (hs === 10) for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) { c.beginPath(); c.ellipse(cx + sd * (fw + 1), hy + 2 + k * 3.2, 1.3, 2, 0, 0, 7); fill(); } break; // cornrows / twists
      case 8: capShape(hl - .5, 1.2); fill(); c.strokeStyle = css(mul(H, 1.8), .35); c.lineWidth = .5; for (let k = -4; k <= 4; k++) { c.beginPath(); c.moveTo(cx + k * 2.6, hl); c.quadraticCurveTo(cx + k * 2.4, top + 2, cx + k * 1.4 + 2, top - 1.5); c.stroke(); } break; // slicked back
      case 9: capShape(hl, 3.4, 1); fill(); for (let k = 0; k < 40; k++) { const a = Math.PI * (1 + r()), rr = fw + 2 + r() * 1.8; c.beginPath(); c.arc(cx + Math.cos(a) * rr, hy - 3 + Math.sin(a) * (rr + 3), 1.4, 0, 7); fill(); } break; // curly
      default: capShape(hl - .5, 1.4, 3); fill(); strands(80, .2, 4); // longer side-parted
        c.beginPath(); c.moveTo(cx - 3, hl); c.quadraticCurveTo(cx - fw * .4, hl + 3, cx - fw + 1, hl + 4); c.lineTo(cx - fw, hl); c.closePath(); fill();
    }
  }
})();
