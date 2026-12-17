// ===== First-career guide: small step-by-step coach tips until the player knows the loop =====
const TUT = [
  { t: '🏋️ Tap <b>TRAIN</b> to train your fighter this week', done: () => G.fighters.some(f => f.trained === G.t) || G.t > 3 },
  { t: '▶ Now hit <b>ADVANCE WEEK</b> — training pays off week by week', done: () => G.t >= 2 },
  { t: '✉️ Open <b>OFFERS</b> and accept a fight', done: () => G.fighters.some(f => f.fight) || G.fighters.some(f => (f.hist || []).length) },
  { t: '🥊 Keep advancing to fight night. In the fight, pick a game plan between rounds', done: () => G.fighters.some(f => (f.hist || []).some(h => /^[WLD]$/.test(h.res))) },
  { t: '📈 Wins move you up the rankings. Check <b>MORE → Rankings</b> to see your spot', done: () => G.t >= 14 || G.fighters.some(f => (f.rec.am.w + f.rec.semi.w) >= 2) },
  { t: '⬆ 2 amateur wins (age 18+) unlock <b>Semi-Pro</b> — paid fights. Watch for the glowing button', done: () => G.fighters.some(f => f.level !== 'amateur' && f.level !== 'youth') || G.t >= 30 },
  { t: '🏗️ Grow the gym: upgrade in <b>GYM</b>, hire a coach in <b>STAFF</b> — better gym, faster gains', done: () => Object.keys(G.coaches || {}).length > 0 || G.t >= 40 },
];
function tutTick() {
  if (typeof G === 'undefined' || !G || !G.fighters || !G.fighters.length) return tutShow(null);
  if (G.tut == null) G.tut = G.t > 4 ? 99 : 0;
  while (G.tut < TUT.length && TUT[G.tut].done()) G.tut++;
  const busy = document.querySelector('#fs') || document.querySelector('#modal.on') || document.querySelector('#negm.on') || (document.querySelector('#tpanel') && document.querySelector('#tpanel').offsetParent);
  tutShow(G.tut < TUT.length && !busy ? G.tut : null);
}
function tutShow(i) {
  let el = document.getElementById('tutc');
  if (i == null) { if (el) el.style.display = 'none'; return; }
  if (!el) { el = document.createElement('div'); el.id = 'tutc'; document.body.appendChild(el); el.addEventListener('click', e => { if (e.target.dataset.tx) { G.tut = 99; tutShow(null); try { save(); } catch (er) { } } }); }
  if (el._i !== i) { el._i = i; el.innerHTML = `<span class="tn">TIP ${i + 1}/${TUT.length}</span>${TUT[i].t}<button data-tx="1" title="Hide tips">✕</button>`; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); }
  el.style.display = '';
}
setInterval(() => { try { tutTick(); } catch (e) { } }, 700);
