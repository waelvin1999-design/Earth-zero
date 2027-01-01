// twobelt.js: one man, two belts. A champion who has defended his belt twice can go for the belt one class up or down in the same league, and keeps his own while he tries.
// He fights in one class at a time: f.wc is always the class of his next fight, the other belt waits in f.tb = { p: league, w: the other class, t: 1 while it is only a try, d: { class: week of the last title fight }, wn: { class: warned } }.
// Both belts have to be defended within WAIT weeks, or the league takes one back. o.up / f.fight.up = the class an offer or a booked fight is in when it is not the usual one.
window.TWO = (() => {
  const E = s => UIH.esc(String(s)), WAIT = 60, WARN = 42, NEED = 2, at = id => WCS.findIndex(w => w.id === id), wn = id => wcById(id).name, lg = f => f.promo && promoById(f.promo.id), $q = s => document.querySelector(s);
  const has = (f, w) => { const p = lg(f); return !!p && p.roster && BELT.champ(p, w) === f; }, real = f => !!(f && f.tb && !f.tb.t), sw = f => { const w = f.wc; f.wc = f.tb.w; f.tb.w = w; };
  const off = (f, p, w) => { const R0 = G.ranks[p.id]; if (R0 && R0[w]) R0[w] = R0[w].filter(x => x !== f.id); };
  const clear = f => { G.offers = G.offers.filter(o => !(o.fid === f.id && o.type === 'fight' && !o.sf)); }; // offers from the other class
  // look at something as if he were fighting in class w
  function as(f, w, fn) { const tb = f.tb, wc = f.wc, tw = tb && tb.w; if (wc === w) return fn(); if (tb && tw === w) sw(f); else { f.tb = { p: f.promo && f.promo.id, w: wc, t: 1 }; f.wc = w; } try { return fn(); } finally { if (tb) { tb.w = tw; f.tb = tb; } else delete f.tb; f.wc = wc; } }
  function home(f) { const tb = f.tb; if (!tb || !tb.t) return; const p = promoById(tb.p); if (p) off(f, p, f.wc); f.wc = tb.w; delete f.tb; } // the try is over, back to his own belt
  function drop(f, w, why) { // he keeps the other one
    if (!real(f)) return; const p = lg(f); if (!p) { delete f.tb; return; } if (w === f.wc) sw(f); const x = f.tb.w; off(f, p, x); delete f.tb; const n = BELT.heir(p, x); BELT.sync(f); clear(f);
    log(`🏆 ${fname(f)} ${why} the ${p.n} ${wn(x)} belt.${n ? ` ${fname(n)} is the new champion.` : ''} He still holds the ${wn(f.wc)} one.`, 'bad');
  }

  // ---------- who can try, and against whom ----------
  function goals(f) { const p = lg(f); if (!p || f.tb || !has(f, f.wc) || (f.defs || 0) < NEED) return []; return DEALS.can(f).filter(w => Math.abs(at(w.id) - at(f.wc)) === 1 && !cutInfo({ ...f, wc: w.id }).miss).map(w => ({ w: w.id, p, c: BELT.champ(p, w.id) })).filter(x => x.c && !isMine(x.c.id)); }
  const asked = f => Math.max(0, 13 - (G.t - (f.tbA == null ? -99 : f.tbA))), waiting = f => G.offers.find(o => o.fid === f.id && o.up && !o.defense), odds = (f, x) => clamp(Math.round(30 + (f.defs || 0) * 6 + (f.hype || 0) / 5 - Math.max(0, ovr(x.c) - ovr(f)) * 2), 20, 90);
  function make(f, x) {
    const P = f.promo, v = k => Math.round((P[k] || 0) * 2 * rf(1.5, 2) / 25) * 25, o = { id: 'o' + G.nextId++, type: 'fight', fid: f.id, pid: x.p.id, opp: x.c.id, wkIn: ri(6, 10), show: v('show'), win: v('win'), title: true, defense: false, rounds: 5, exp: 5, ppv: 1, up: x.w, _pc: 1, _sd: 1 };
    G.offers.push(o); return o;
  }
  function ask(f, w) {
    const x = goals(f).find(z => z.w === w); if (!x || asked(f) || waiting(f) || !available(f)) return; f.tbA = G.t;
    if (R() * 100 < odds(f, x)) { make(f, x); log(`🏆 ${x.p.n} says yes: ${fname(f)} can fight ${fname(x.c)} for the ${wn(w)} belt. It is in Offers.`, 'good'); save(); closeM(); UIH.go('offers'); UIH.toast(`${x.c.last} says yes. It is in Offers`); }
    else { log(`${x.p.n} does not want ${fname(f)} at ${wn(w)} yet.`, 'info'); save(); closeM(); UIH.render(); UIH.toast(`${x.p.n} says not yet. Ask again in 13 weeks`); }
  }

  // ---------- booking and the night itself ----------
  { const _ao = acceptOffer; acceptOffer = function (id) {
    const o = G.offers.find(x => x.id === id), f = o && o.up && G.fighters.find(x => x.id === o.fid); if (!f || !available(f)) return _ao.apply(this, arguments);
    const wc = f.wc, heavy = at(o.up) > at(wc) && !real(f); if (o.up !== wc) { if (f.tb && f.tb.w === o.up) sw(f); else if (!f.tb && has(f, wc)) { f.tb = { p: f.promo.id, w: wc, t: 1 }; f.wc = o.up; } else { G.offers = G.offers.filter(x => x !== o); return; } }
    const out = _ao.apply(this, arguments);
    if (f.fight) { f.fight.up = o.up; f.fight.ppv = 1; if (heavy) { sgMod(f, 'pow', -2); sgMod(f, 'wre', -2); } } else if (f.tb && f.tb.t) home(f); else if (f.tb && f.wc !== wc) sw(f); return out; }; }
  { const _ar = applyResult; applyResult = function (f, res) {
    const fi = f && f.fight, tb = f && f.tb, p = f && lg(f), w = f && f.wc; if (tb && f.promo) f.promo.fightsLeft = Math.max(2, f.promo.fightsLeft || 0); // his deal does not end while another belt is at stake
    const out = _ar.apply(this, arguments);
    try { if (!tb || !fi || f.tb !== tb) return out; if (!p || !f.promo || !G.fighters.includes(f)) { delete f.tb; return out; }
      const k = wn(w), h = wn(tb.w);
      if (tb.t) { if (has(f, w)) { const d = G.t; f.tb = { p: p.id, w: tb.w, d: { [w]: d, [tb.w]: d }, wn: {} }; f.dbl = (f.dbl || 0) + 1; f.fans = Math.round((f.fans || 0) * 1.15 + 5000); f.fw = f.fans; if (typeof fanTop === 'function') fanTop(f); f.hype = clamp((f.hype || 0) + 10, 0, 100); f.morale = clamp(f.morale + 10, 0, 100); G.rep = clamp(G.rep + 1.5, 0, 100);
          log(`🏆🏆 TWO-DIVISION CHAMPION! ${fname(f)} holds the ${p.n} ${h} and ${k} belts at the same time. Both must be defended within ${WAIT} weeks.`, 'good'); if (window.HOOK) HOOK.banner('🏆', 'Two-division champion', `${f.last} holds the ${h} and ${k} belts`, 1); }
        else { home(f); log(`⚖️ ${fname(f)} goes back to ${h}. He is still champion there.`, 'info'); } }
      else if (has(f, w)) { if (fi.title) { tb.d[w] = G.t; delete tb.wn[w]; } }
      else { off(f, p, w); f.wc = tb.w; delete f.tb; BELT.sync(f); log(`🏆 ${fname(f)} loses the ${k} belt, but he is still the ${h} champion.`, 'info'); }
      f.titleShot = null; save(); } catch (e) { console.error('two belts', e); } return out; }; }

  // ---------- every week ----------
  function week() {
    for (const o of [...G.offers]) if (o.up && !o.title) G.offers = G.offers.filter(x => x !== o); // the belt went to a team-mate
    for (const f of [...G.fighters]) {
      const p = lg(f), fi = f.fight;
      if (fi && fi.up && fi.up !== f.wc) { if (f.tb && f.tb.w === fi.up) sw(f); else if (!f.tb && has(f, f.wc)) { f.tb = { p: p.id, w: f.wc, t: 1 }; f.wc = fi.up; } else f.fight = null; } // a called-off fight got a new date
      if (!f.tb) { if (p && !fi && available(f) && !waiting(f) && G.t - (f.tbA == null ? -99 : f.tbA) >= 26 && R() < .04) { const L = goals(f); if (L.length) { const x = pick(L); f.tbA = G.t; make(f, x); log(`🏆 ${p.n} wants ${fname(f)} to go for a second belt: ${fname(x.c)}, the ${wn(x.w)} champion. It is in Offers.`, 'good'); if (window.HOOK) HOOK.banner('🏆', 'A shot at a second belt', `${f.last} v ${x.c.last}, in Offers`); } } continue; }
      if (!p || p.id !== f.tb.p) { delete f.tb; continue; }
      if (f.tb.t) { if (!fi) { home(f); clear(f); log(`⚖️ The fight is off, so ${fname(f)} goes back to ${wn(f.wc)}.`, 'info'); } continue; }
      if (!has(f, f.tb.w)) { delete f.tb; continue; } if (!has(f, f.wc)) { sw(f); delete f.tb; continue; }
      const big = [f.wc, f.tb.w].find(w => Math.abs(at(w) - at(wcForWeight(f.wt))) > 1); if (big && !fi) { drop(f, big, 'cannot make that weight any more and gives back'); continue; }
      const d = f.tb.d = f.tb.d || {}, W = f.tb.wn = f.tb.wn || {};
      for (const w of [f.wc, f.tb.w]) { if (d[w] == null) d[w] = G.t; if (f.inj || f.susp > 0) d[w]++; const n = G.t - d[w]; if (fi && fi.title && f.wc === w) continue;
        if (n >= WAIT) { drop(f, w, 'has not defended it in time and loses'); if (window.HOOK) HOOK.banner('🏆', `${f.last} loses a belt`, `The ${wn(w)} belt was not defended in time`, 2); break; }
        if (n >= WARN && !W[w]) { W[w] = 1; log(`⏳ ${fname(f)} has ${WAIT - n} weeks left to defend his ${wn(w)} belt, or ${p.n} takes it back.`, 'bad'); } }
      if (!f.tb || fi || !available(f) || G.t - (f.lastFight || 0) < 6 || G.offers.some(o => o.fid === f.id && o.up)) continue;
      const w = f.tb.w, late = G.t - d[w]; if (late < 8 || late < 20 && R() > .4) continue; // so there is always a choice between the two belts
      const n0 = new Set(G.offers); as(f, w, () => fightOffer(f, p, true)); const o = G.offers.find(x => !n0.has(x) && x.fid === f.id && x.type === 'fight'); if (o) { Object.assign(o, { up: w, exp: 4, title: true, defense: true, ppv: 1 }); log(`🏆 ${p.n} orders ${fname(f)} to defend his ${wn(w)} belt.`, 'good'); }
    }
  }
  { const _aw = advanceWeek; advanceWeek = function () { const t = G.t, out = _aw.apply(this, arguments); try { if (G.t !== t) week(); } catch (e) { console.error('two belts', e); } return out; }; }

  // ---------- what the player sees ----------
  const left = (f, w) => Math.max(0, WAIT - (G.t - ((f.tb.d || {})[w] == null ? G.t : f.tb.d[w])));
  const btn = f => !f || f.level !== 'pro' || !f.promo ? '' : real(f) || has(f, f.wc) ? `<button class="sm wcb two" data-two="${f.id}">${real(f) ? 'His two belts' : 'Go for a second belt'}</button>` : '';
  const closeM = () => { const m = $q('#modal'); if (m) { m.classList.remove('on'); m.innerHTML = ''; } };
  function open(f) {
    if (!f) return; const p = lg(f); if (!p) return; let h;
    if (real(f)) h = `<h2>Two-division champion</h2><p>${E(f.last)} holds both belts of ${E(p.n)}. Each one has to be defended in time, or the league takes it back. Defences for both arrive in Offers.</p><div class="wcm">${[f.wc, f.tb.w].map(w => { const n = left(f, w); return `<button disabled style="opacity:1;filter:none"><b>${E(wn(w))}</b><small>${f.fight && f.wc === w ? 'Fight booked' : `${n} week${n === 1 ? '' : 's'} left to defend it`}</small><small class="${n < WAIT - WARN ? 'r' : 'g'}">${n < WAIT - WARN ? 'Hurry' : 'Safe for now'}</small><em>Champion</em></button>`; }).join('')}</div>`;
    else { const L = goals(f), n = asked(f), d = NEED - (f.defs || 0), o = waiting(f);
      const no = f.tb ? 'The fight for the second belt is booked.' : o ? 'The offer is waiting in Offers.' : d > 0 ? `First he has to defend his ${wn(f.wc)} belt ${d === 1 ? 'once more' : `${d} more times`}.` : f.fight ? 'He has a fight booked. Ask after it.' : !available(f) ? 'He has to recover first. Ask again when he can fight.' : !L.length ? 'There is no class next to his that he can make, or a team-mate holds that belt.' : n ? `${p.n} said no. Ask again in ${n} week${n === 1 ? '' : 's'}.` : '';
      h = `<h2>A second belt</h2><p>${E(f.last)} keeps his ${E(wn(f.wc))} belt and fights the champion next door. If he loses, he goes back to his own class. ${no ? `<b>${E(no)}</b>` : ''}</p>${no ? '' : `<div class="wcm">${L.map(x => { const c = cutInfo({ ...f, wc: x.w }), up = at(x.w) > at(f.wc); return `<button data-twogo="${x.w}" data-twof="${f.id}"><b>${E(wn(x.w))}</b><small>${E(fname(x.c))}, rated ${ovr(x.c)}</small><small class="${c.pen > 0 ? 'y' : up ? 'y' : 'g'}">${up ? 'A bigger man: −2 power, −2 wrestling' : c.pen > 0 ? 'Hard cut, tired on the night' : 'He can make the weight'}</small><em>Ask, ${odds(f, x)}% say yes</em></button>`; }).join('')}</div>`}`; }
    modal(h); const m = $q('#modal .dlg'); if (!m) return; m.querySelectorAll('.mx,.mfew').forEach(x => x.remove()); m.insertAdjacentHTML('beforeend', '<button class="mx" data-twox aria-label="Close">✕</button>');
  }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-two],[data-twogo],[data-twox]'); if (!b || b.disabled) return; e.stopPropagation(); e.preventDefault(); const d = b.dataset, f = id => G.fighters.find(x => String(x.id) === String(id)); if (d.two) return open(f(d.two)); if (d.twogo) return ask(f(d.twof), d.twogo); closeM(); }, true);
  return { as, home, drop, goals, make, ask, open, btn, has, real, week, odds, left };
})();
