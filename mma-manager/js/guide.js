// ===== First-career guide: small step-by-step coach tips until the player knows the loop =====
const TUT = [
  { t: '🎯 Choose his training in <b>FOCUS</b>', done: () => G.fighters.some(f => f.focus && f.focus !== 'balanced') || G.t > 1 },
  { t: '▶ Tap <b>ADVANCE WEEK</b>. He trains by himself', done: () => G.t >= 2 },
  { t: '✉️ Open <b>OFFERS</b> and accept a fight', done: () => G.fighters.some(f => f.fight) || G.fighters.some(f => (f.hist || []).length) },
  { t: '⚡ Advance to fight night, then pick <b>KEY MOMENTS</b>', done: () => G.fighters.some(f => (f.hist || []).some(h => /^[WLD]$/.test(h.res))) },
  { t: '📈 Wins move you up. See <b>MORE</b>, then <b>Rankings</b>', done: () => G.t >= 14 || G.fighters.some(f => (f.rec.am.w + f.rec.semi.w) >= 2) },
  { t: '⬆ 6 amateur wins at 18+ unlock <b>Semi-Pro</b> and paid fights', done: () => G.fighters.some(f => f.level !== 'amateur' && f.level !== 'youth') || G.t >= 30 },
  { t: '🏗️ Upgrade in <b>GYM</b> and hire a coach in <b>STAFF</b>', done: () => Object.keys(G.coaches || {}).length > 0 || G.t >= 40 },
];
function tutTick() {
  if (typeof G === 'undefined' || !G || !G.fighters || !G.fighters.length) return tutShow(null);
  if (G.tut == null) G.tut = G.t > 4 ? 99 : 0;
  while (G.tut < TUT.length && TUT[G.tut].done()) G.tut++;
  const busy = !document.body.classList.contains('home') || document.body.classList.contains('sheet') || document.querySelector('#hqwk.on') || document.querySelector('#fs') || document.querySelector('#modal.on') || document.querySelector('#negm.on') || document.querySelector('#htp.on') || document.querySelector('.sg-card') || (document.querySelector('#tpanel') && document.querySelector('#tpanel').offsetParent);
  tutShow(G.tut < TUT.length && !busy ? G.tut : null);
}
function tutShow(i) {
  let el = document.getElementById('tutc');
  document.body.classList.toggle('tipon', i != null);
  if (i == null) { if (el) el.style.display = 'none'; return; }
  if (!el) { el = document.createElement('div'); el.id = 'tutc'; document.body.appendChild(el); el.addEventListener('click', e => { if (e.target.dataset.tx) { G.tut = 99; tutShow(null); try { save(); } catch (er) { } } }); }
  if (el._i !== i) { el._i = i; el.innerHTML = `<span class="tn">TIP ${i + 1}/${TUT.length}</span><p>${TUT[i].t}</p><button data-tx="1" title="Hide tips">✕</button>`; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); }
  el.style.display = '';
  const c = document.body.classList.contains('home') && document.querySelector('#hq .hq-cal'), r = c && c.getBoundingClientRect(), k = r && r.width > 150 ? [r.left, r.top, r.width, r.height].map(Math.round) : null; el.classList.toggle('tipc', !!k); if (k) { el.style.left = k[0] + 'px'; el.style.top = k[1] + 'px'; el.style.width = k[2] + 'px'; el.style.height = k[3] + 'px'; } else el.style.left = el.style.top = el.style.width = el.style.height = '';
}
setInterval(() => { try { tutTick(); } catch (e) { } }, 700);
// ---- How to play walkthrough ----
const HTP = [
  ['🥊', 'Welcome, coach', 'You run a fight gym. Choose what each fighter works on, then tap <b>ADVANCE WEEK</b>. They train by themselves. Most stories and picks wait in <b>DECISIONS</b>.'],
  ['⚡', 'Fight night', 'Accept a fight in <b>OFFERS</b>. On the night, pick <b>KEY MOMENTS</b>: the fight stops at the big decisions, and you make the call. The odds you see are real.'],
  ['🏆', 'Nine belts', 'Keep winning in a league and he fights for its belt. There are nine to win, from the regional amateurs to the world title. Every new one makes the gym better for good.'],
  ['🎪', 'Think big', 'Win enough and you can buy more gyms, build bigger rooms and start <b>your own fight league</b>: your shows, your champions, your posters.'],
  ['💷', 'Stay open', 'Members pay the bills. Upgrade in <b>GYM</b>, hire coaches in <b>STAFF</b>, and watch the bank: too long in debt and it closes the doors.'],
];
function htpOpen(i = 0) {
  let m = document.getElementById('htp');
  if (!m) { m = document.createElement('div'); m.id = 'htp'; document.body.appendChild(m);
    m.addEventListener('click', e => { const b = e.target.closest('[data-hp]'); if (!b && e.target !== m) return; const v = b ? b.dataset.hp : 'x';
      if (v === 'x') { m.classList.remove('on'); if (typeof G !== 'undefined' && G) { G.htp = 1; try { localStorage.setItem('mmaHtp', '1'); save(); } catch (er) { } } } else htpOpen(+v); }); }
  const [ic, t, x] = HTP[i], last = i === HTP.length - 1;
  m.innerHTML = `<div class="hpb"><div class="hpi">${ic}</div><h3>${t}</h3><p>${x}</p><div class="hpd">${HTP.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
    <div class="hpr"><button class="sm" data-hp="x">${last ? 'Close' : 'Skip'}</button>${i ? `<button class="sm" data-hp="${i - 1}">‹ Back</button>` : ''}<button class="sm pri" data-hp="${last ? 'x' : i + 1}">${last ? "Let's go!" : 'Next ›'}</button></div></div>`;
  m.classList.add('on');
}
document.addEventListener('click', e => { if (e.target.closest('[data-htp]')) { e.stopPropagation(); htpOpen(0); } }, true);
let _hpOk = 0;
setInterval(() => { try {
  const m = document.getElementById('htp'); if (document.querySelector('.sg-card') && m && m.classList.contains('on') && !(G && G.htp)) { m.classList.remove('on'); _hpOk = 0; return; }
  let seen = 0; try { seen = localStorage.getItem('mmaHtp'); } catch (e) { }
  const ok = !seen && typeof G !== 'undefined' && G && G.fighters && G.fighters.length && !G.htp && G.t <= 1 && (typeof sagaState !== 'function' || sagaState().seen >= sagaState().ch) && !document.querySelector('#htp.on') && !document.querySelector('.sg-card') && !document.querySelector('#fs') && !document.querySelector('#modal.on') && !document.body.classList.contains('sheet') && document.body.classList.contains('home') && !(document.querySelector('#tpanel') && document.querySelector('#tpanel').offsetParent);
  _hpOk = ok ? _hpOk + 1 : 0; if (_hpOk >= 2) { _hpOk = 0; htpOpen(0); } } catch (e) { } }, 1000);
