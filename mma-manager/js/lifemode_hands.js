// lifemode_hands.js: Legacy mode, fights you play with your own hands. Opponents give away habits you can punish, and the big moments
// (he is hurt, the choke is on, you are hurt) are short games of skill. Also pad work once a year, and what fighting does to your face.
window.LIFE_HANDS = X => {
  const { R, ri, pick, cl, esc, say, fx, sfx } = X, L_ = () => X.L, DP = () => X.DP, $ = s => document.querySelector(s);
  const on = () => { try { return localStorage.getItem('mmaLifeTap') !== '0'; } catch (e) { return true; } }, set = v => { try { localStorage.setItem('mmaLifeTap', v ? '1' : '0'); } catch (e) { } };
  const buzz = p => { try { if (localStorage.getItem('mmaVib') !== '0' && navigator.vibrate) navigator.vibrate(p); } catch (e) { } };

  // ---------- habits ---------- [what you see, the moves that punish it]
  const TL = {
    stand: [['He drops his right hand every time he jabs.', 'combo power upper head spin coun'], ['His elbows fly out when he punches. His ribs are open.', 'body bkick liver'], ['He is standing tall, with his feet close together.', 'shoot blast single snap'], ['All of his weight is on his front leg.', 'calf single'], ['He keeps loading up one enormous right hand.', 'circle coun clinch'], ['He backs up in a straight line.', 'combo fly blast'], ['He blinks at every jab.', 'jab combo'], ['He ducks to the same side after every punch.', 'upper fly'], ['His hands are down by his waist. He wants a breather.', 'power combo head fly'], ['He is rushing in with his head down.', 'clinch guil upper circle']],
    clinch: [['Both of his hands are behind your neck. His ribs are open.', 'cbody knee celb'], ['He is leaning all of his weight on you.', 'trip throw push'], ['His forehead is resting on your shoulder.', 'dirty celb dars'], ['His feet are side by side.', 'trip throw']],
    top: [['He turns his face away from every punch.', 'back'], ['He is pushing you off with straight arms.', 'sub armt kimu'], ['Both arms are wrapped round his head.', 'gbody cruc'], ['He is bucking like a horse.', 'hold'], ['He lies flat and waits for the bell.', 'gnp elb cruc']],
    bottom: [['He is sitting too high on your chest.', 'sweep'], ['He leaves one arm lying across you.', 'gsub tri armb'], ['He stands up to throw a big one.', 'standup upk'], ['He is winding up with both hands.', 'cover'], ['He plants one foot right beside your hip.', 'heel sweep']],
    back: [['He lifts his chin to look at the clock.', 'choke rnc'], ['Both of his hands are busy with your grip.', 'bpunch'], ['He is trying to turn round into you.', 'bhold bodyt']],
  };
  function tell(b) { // chosen before you act, and only if you own a move that punishes it
    b.tl = null; if (!b.live || b.done) return; const L = L_(), p = .3 + L.sma / 420 + X.add('tell') + (b.plan === 'study' ? .22 : 0); if (R() > p) return;
    const have = DP().options(b).map(a => a.id), l = TL[b.pos].filter(t => t[0] !== b.tlast && t[1].split(' ').some(m => have.includes(m))); if (!l.length) return; const t = pick(l); b.tl = t; b.tlast = t[0];
  }
  const read = (b, id) => { const y = b.live && b.tl && b.tl[1].split(' ').includes(id); if (y) b.rd = (b.rd || 0) + 1; return y ? 9 : 0; };

  // ---------- the big moments ---------- the engine asks for one; what your fingers do decides it. avg = what the computer does for you
  const K = {
    ko: { h: 'He is hurt!', t: 'Tap when the line is in the green. Three shots.', avg: .58 }, sub: { h: 'The choke is on!', t: 'Hold to squeeze, let go to rest. Stay in the green.', avg: .56 },
    blk: { h: 'You are hurt!', t: 'Tap the side the punch is coming from.', avg: .6 }, esc: { h: 'He has your neck!', t: 'Tap as fast as you can.', avg: .6 },
  };
  // null: use the normal odds. Otherwise: does the moment come? It comes more often than the finish would, because it can fail
  const want = (b, k, p) => !b.live || b.mn > 2 || b.lm === b.r + k || !on() ? null : R() < Math.min(.95, p * (k === 'ko' || k === 'sub' ? 1.72 : 1.6));
  const ask = (b, k, id, hard) => { b.mn = (b.mn || 0) + 1; b.lm = b.r + k; b.mom = { k, id, hard: hard ? 1 : 0 }; };
  function result(b, m, s) { // s: 0 to 1, how well you did. Returns true if the fight ends
    const L = L_(), at = m.k === 'ko' || m.k === 'sub', w = at ? s : 1 - s; b.mom = null; L.hnd = (L.hnd || 0) + (s > .8 ? 1 : 0);
    if (at) { const p = s >= .95 ? 1 : s >= .62 ? .62 : s >= .3 ? .16 : 0; if (R() < p) return true; b.H[1] = cl(b.H[1] - 6 - s * 14, 4); b.W[0] = cl(b.W[0] - 10 + s * 6); b.log.push([b.r, m.k === 'ko' ? pick(['He covers up, holds on, and the fog clears. So close.', 'He falls into your arms and will not let go. The moment is gone.']) : pick(['His head pops out. He is purple, but he is out.', 'He gets two fingers under your arm and breathes again.']), 0]); return false; }
    if (R() < (s >= .95 ? .05 : s >= .62 ? .16 : s >= .3 ? .58 : 1) + (m.hard ? .14 : 0)) return true; b.H[0] = cl(Math.max(b.H[0], 9) - (1 - s) * 8, 5); b.log.push([b.r, m.k === 'blk' ? pick(['Your legs come back. You bite down and look at him.', 'You block the last one with your forehead. It hurts him more.']) : pick(['You peel his hands off, one finger at a time. Air!', 'You turn into him and your head is free.']), 1]); return false;
  }

  let P = null; // the moment on the screen
  const stop = () => { if (!P) return; cancelAnimationFrame(P.raf); clearTimeout(P.to); const o = $('#lfhm'); if (o) o.remove(); P = null; };
  const good = (b, m) => { const a = L_().sk, o = b.o.sk, v = { ko: (a.pow + a.str - o.chin - o.car) / 2, sub: a.bjj - (o.bjj + o.wre) / 2, blk: (a.chin + a.car - o.pow - o.str) / 2, esc: (a.bjj + a.wre) / 2 - o.bjj }[m.k] - (m.hard ? 12 : 0); return 1 / (1 + Math.exp(-v / 14)); }; // 0 to 1: how much better you are than him at this
  function play(b, m, done) {
    stop(); const k = m.k, z = K[k], g = good(b, m) * (1 + X.add('zone')), o = document.createElement('div'); o.id = 'lfhm'; o.className = k; document.body.appendChild(o); let over = false;
    const end = s => { if (over) return; over = true; cancelAnimationFrame(P.raf); const win = s > .61; o.classList.add(win ? 'win' : 'lose'); const h = o.querySelector('h3'); if (h) h.textContent = k === 'ko' ? (win ? 'You pour it on!' : 'He holds on') : k === 'sub' ? (win ? 'It is tight!' : 'He slips out') : k === 'blk' ? (win ? 'You ride it out!' : 'One gets through') : win ? 'You are out!' : 'It is getting dark'; sfx(win ? 'slam' : 'hit', 1); buzz(win ? [30, 40, 60] : 90); P.to = setTimeout(() => { stop(); done(s); }, 620); };
    const auto = `<button class="au">Do it for me</button>`, wrap = h => `<div><small>${k === 'ko' || k === 'sub' ? 'Finish him' : 'Survive'}</small><h3>${z.h}</h3><p>${z.t}</p>${h}${auto}</div>`;
    const seen = L_().hs || (L_().hs = {}); P = { raf: 0, t0: 0 };
    const start = fn => { seen[k] = (seen[k] || 0) + 1; const go = () => { if (!P || over) return; o.classList.add('go'); P.t0 = performance.now(); let last = P.t0; const f = t => { if (!P || over) return; if (document.hidden) { last = t; P.t0 += 16; P.raf = requestAnimationFrame(f); return; } const dt = Math.min(.05, (t - last) / 1000); last = t; fn(dt, (t - P.t0) / 1000); if (P && !over) P.raf = requestAnimationFrame(f); }; P.raf = requestAnimationFrame(f); }; if (seen[k] < 3) { const s = document.createElement('button'); s.className = 'rd'; s.textContent = 'Ready'; o.firstChild.insertBefore(s, o.querySelector('.au')); s.onclick = e => { e.stopPropagation(); s.remove(); P.to = setTimeout(go, 260); }; } else P.to = setTimeout(go, 750); };
    const live = () => o.classList.contains('go') && !over, tap = (el, fn) => el.addEventListener('pointerdown', e => { if (e.target.closest('.au,.rd')) return; e.preventDefault(); e.stopPropagation(); if (live()) fn(e); });
    if (k === 'ko') {
      o.innerHTML = wrap(`<div class="tb"><s></s><u></u></div><div class="ds"><i></i><i></i><i></i></div>`); const zn = o.querySelector('.tb s'), mk = o.querySelector('.tb u'); let x = 0, v = .92, dir = 1, n = 0, hit = 0, w = .13 + g * .15, zx = .5 - w / 2;
      const place = () => { zx = .06 + R() * (.88 - w); zn.style.left = zx * 100 + '%'; zn.style.width = w * 100 + '%'; }; zx = .06 + R() * (.88 - w); place();
      tap(o, () => { const ok = x >= zx - .012 && x <= zx + w + .012, d = o.querySelectorAll('.ds i')[n++]; d.className = ok ? 'y' : 'n'; if (ok) { hit++; sfx('hit', 1); buzz(25); o.classList.remove('sh'); void o.offsetWidth; o.classList.add('sh'); } else sfx('hit', .3); if (n >= 3) return end(hit / 3); v *= 1.16; w *= .92; place(); });
      start((dt, t) => { x += dir * v * dt; if (x > 1) { x = 1; dir = -1; } if (x < 0) { x = 0; dir = 1; } mk.style.left = x * 100 + '%'; if (t > 8) end(hit / 3); });
    } else if (k === 'sub') {
      o.innerHTML = wrap(`<div class="tb hd"><s></s><u></u></div><div class="pg"><b></b></div>`); const zn = o.querySelector('.tb s'), mk = o.querySelector('.tb u'), pg = o.querySelector('.pg b'); let x = .12, vx = 0, dn = false, q = 0, w = .2 + g * .14, c = .5; const need = 2.1, up = () => { dn = false; };
      o.addEventListener('pointerdown', e => { if (e.target.closest('.au,.rd')) return; e.preventDefault(); e.stopPropagation(); if (live()) dn = true; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) o.addEventListener(n, up); const ph = R() * 6;
      start((dt, t) => { vx += (dn ? 2.5 : -2.2) * dt; vx *= 1 - 2.1 * dt; x += vx * dt; if (x < 0) { x = 0; vx = 0; } if (x > 1) { x = 1; vx = Math.min(0, vx); } c = .5 + Math.sin(t * 1.15 + ph) * .27; const inn = Math.abs(x - c) < w / 2; if (inn) q += dt; else q = Math.max(0, q - dt * .25); zn.style.left = (c - w / 2) * 100 + '%'; zn.style.width = w * 100 + '%'; zn.className = inn ? 'in' : ''; mk.style.left = x * 100 + '%'; pg.style.width = Math.min(100, q / need * 100) + '%'; if (q >= need) end(1); else if (t > 5.6) end(Math.min(.9, q / need)); });
    } else if (k === 'esc') {
      o.innerHTML = wrap(`<div class="pg big"><b></b></div>`); const pg = o.querySelector('.pg b'); let q = .18, top = .18; const per = .052 + g * .034; tap(o, () => { q = Math.min(1, q + per); top = Math.max(top, q); buzz(8); o.classList.remove('sh'); void o.offsetWidth; o.classList.add('sh'); if (q >= 1) end(1); });
      start((dt, t) => { q = Math.max(0, q - dt * (.13 + t * .035)); pg.style.width = q * 100 + '%'; if (t > 4.2) end(Math.min(.9, top * .95)); });
    } else {
      o.innerHTML = wrap(`<div class="bk"><button data-s="l">◀<small>Left</small></button><button data-s="d">▼<small>Body</small></button><button data-s="r">▶<small>Right</small></button></div><div class="ds"><i></i><i></i><i></i></div>`); const B = [...o.querySelectorAll('.bk button')]; let n = 0, ok = 0, cur = null, t1 = 0, nx = .4, T = 0; const win = .52 + g * .42;
      const mark = y => { o.querySelectorAll('.ds i')[n++].className = y ? 'y' : 'n'; if (y) { ok++; sfx('hit', .4); } else { sfx('slam', .8); buzz(60); o.classList.remove('sh'); void o.offsetWidth; o.classList.add('sh'); } B.forEach(z => z.className = ''); cur = null; nx = T + .3 + R() * .5; if (n >= 3) end(ok / 3); };
      B.forEach(z => z.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (live() && cur) mark(cur === z.dataset.s); }));
      start((dt, t) => { T = t; if (cur && t > t1 + win) mark(false); else if (!cur && n < 3 && t > nx) { cur = pick(['l', 'd', 'r']); t1 = t; B.find(z => z.dataset.s === cur).className = 'hot'; } });
    }
    o.addEventListener('click', e => e.stopPropagation()); o.querySelector('.au').onclick = e => { e.stopPropagation(); if (over) return; over = true; stop(); done(R() < z.avg ? .8 : .25); };
  }

  // ---------- pad work, once a year ----------
  function pads(coach, done) {
    stop(); const L = L_(), o = document.createElement('div'); o.id = 'lfhm'; o.className = 'pads'; document.body.appendChild(o); P = { raf: 0 }; const N = 16; let n = 0, sc = 0, cb = 0, best = 0, cur = null, t1 = 0, nx = .5, over = false;
    o.innerHTML = `<div><small>Pads with ${esc(coach)}</small><h3>Hit the pad that lights up</h3><div class="pdg">${['🧤', '🧤', '🧤', '🧤'].map((x, i) => `<button data-i="${i}">${x}</button>`).join('')}</div><p class="pc"><b>0</b> points <span></span></p><button class="rd">Ready</button></div>`;
    const B = [...o.querySelectorAll('.pdg button')], out = o.querySelector('.pc b'), sp = o.querySelector('.pc span'), win = () => .98 - n * .031;
    const next = (v, t) => { B.forEach(z => z.classList.remove('hot')); cur = null; n++; if (v > 0) { cb++; best = Math.max(best, cb); sc += v; sfx('hit', .7); buzz(12); } else { cb = 0; sfx('hit', .15); } out.textContent = Math.round(sc); sp.textContent = cb > 2 ? `${cb} in a row` : ''; nx = t + .16 + R() * .22; if (n >= N) { over = true; cancelAnimationFrame(P.raf); P.to = setTimeout(() => { stop(); done(Math.round(Math.min(100, sc)), best); }, 500); } };
    let T = 0; B.forEach((z, i) => z.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (!o.classList.contains('go') || over || cur == null) return; const y = i === cur; if (y) { z.classList.remove('ok'); void z.offsetWidth; z.classList.add('ok'); } next(y ? 100 / N * (.62 + .38 * cl(1 - (T - t1) / win(), 0, 1) + (cb >= 5 ? .06 : 0)) : 0, T); }));
    o.addEventListener('click', e => e.stopPropagation()); o.querySelector('.rd').onclick = e => { e.stopPropagation(); e.target.remove(); o.classList.add('go'); let last = performance.now(); const f = t => { if (!P || over) return; T += document.hidden ? 0 : Math.min(.05, (t - last) / 1000); last = t; if (cur == null && T > nx) { let c; do c = ri(0, 3); while (c === P.lc); P.lc = cur = c; t1 = T; B[c].classList.add('hot'); } else if (cur != null && T > t1 + win()) next(0, T); if (P && !over) P.raf = requestAnimationFrame(f); }; P.raf = requestAnimationFrame(f); };
  }
  const padRow = () => { const L = L_(); if (!L.gym || L.ret || L.age < 8 || !on()) return ''; const c = L.ppl.coach ? L.ppl.coach.n : 'your coach', p = L.pad || {}; return X.row('🧤', `Pads with ${esc(c)}`, `${p.b ? `Your best: ${p.b} points. ` : ''}The better you do, the more you learn`, L.done.pad ? `<small>${L.done.pad} points this year</small>` : X.btn('pads', 'Start', '', 'pri')); };
  function padDone(s, combo) { // reward by score, plus a personal best to chase
    const L = L_(), p = L.pad || (L.pad = { b: 0 }), nb = s > p.b && p.b > 0, first = !p.b; L.done.pad = s; const e = s >= 85 ? 'best+2 weak+2 dis+2' : s >= 70 ? 'best+1 weak+2 dis+1' : s >= 50 ? 'weak+2' : s >= 30 ? 'weak+1' : ''; if (s > p.b) { p.b = s; p.a = L.age; } const cg = X.padBest(s);
    const t = s >= 85 ? '{coach} looks at the pads, then at you. "Do that on Saturday."' : s >= 70 ? 'Every shot cracks. People at the front desk look up.' : s >= 50 ? 'Good, honest work. {coach} nods twice.' : s >= 30 ? '{coach} says "again" more often than you would like.' : 'You hit {coach} on the elbow. Twice.'; say(`Pads: ${s} points${nb ? ', your best ever' : ''}.`, nb ? 'good' : ''); const ch = fx(e + (nb ? ' hap+4' : '')); return { txt: X.fill(t) + (combo > 4 ? ` ${combo} in a row.` : ''), chips: ch, h: `${s} points${nb ? '. New best!' : cg ? '. Best of the whole family!' : first ? '' : `. Best: ${p.b}`}`, k: nb || cg ? 'gold' : '' };
  }

  // ---------- what fighting does to a face ----------
  function bruise(b) {
    const L = L_(), m = L.mk || (L.mk = { sc: [], ear: 0 }), h = b.H[0], ko = b.done.w === 1 && b.done.how !== 'Decision', q = b.jr ? .35 : 1, sd = () => R() < .5 ? -1 : 1; if (L.age < 16) return; const old = JSON.stringify([m.eye, m.cut, m.nose, m.lip]);
    if (h < 72 && R() < (78 - h) / 75 * q + (ko ? .3 : 0)) m.eye = m.eye || sd(); if (h < 60 && R() < (64 - h) / 110 * q || b.bk && R() < .4) m.cut = m.cut || sd(); if ((ko && /KO/.test(b.done.how) && R() < .3) || (h < 40 && R() < .16 * q)) m.nose = m.nose || sd(); if (h < 80 && R() < .24 * q) m.lip = m.lip || sd();
    const gr = Object.entries(b.used || {}).reduce((t, [k, v]) => t + (/shoot|clinch|trip|hold|back|sub|sweep|choke|blast|single|throw|rnc|armt|tri/.test(k) ? v : 0), 0); L.grp = (L.grp || 0) + gr + 1; if (m.ear < 1 && L.grp > 70 || m.ear === 1 && L.grp > 190) { m.ear++; say(m.ear === 1 ? 'Your left ear swells up after sparring and never goes back. Now you look like a fighter.' : 'Both of your ears are cauliflowers now. Headphones do not fit any more.', 'big'); }
    if (JSON.stringify([m.eye, m.cut, m.nose, m.lip]) !== old) b.mark = [m.eye && 'a black eye', m.cut && 'stitches', m.nose && 'a broken nose', m.lip && 'a split lip'].filter(Boolean);
  }
  function healFace() { const L = L_(), m = L.mk; if (!m) return; if (m.cut && R() < .5 && m.sc.length < 3) { const l = [m.cut < 0 ? 'bl' : 'br', m.cut < 0 ? 'cl' : 'cr', 'ch'].filter(k => !m.sc.includes(k)); if (l.length) { m.sc.push(pick(l)); say(pick(['The stitches come out. The scar stays.', 'The cut heals into a thin white line. Children ask about it.']), 'q'); } } if (m.nose && R() < .4 && !m.sc.includes('no') && m.sc.length < 3) m.sc.push('no'); m.eye = m.cut = m.nose = m.lip = 0; }
  const live = () => !!P;
  return { TL, K, on, set, tell, read, want, ask, result, play, stop, live, pads, padRow, padDone, bruise, healFace };
};
