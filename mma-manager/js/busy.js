// busy.js: amateurs and semi-pros can fight every week. Fights teach fight IQ. Fame, rank, growth and points count per week of waiting, so ten easy
// fights are not worth ten big ones.
window.BUSY = (() => {
  const adult = f => circuit(f) && age(f) >= 16, near = f => PROMOS.filter(p => p.lvl === f.level && eligibleLevel(f, p) && (!p.req || p.req(f)));
  const part = f => clamp((G.t - (f.lastFight == null ? -99 : f.lastFight)) / 8, .15, 1); // share of the usual reward
  const _ar = applyResult; applyResult = function (f, res) {
    const fi = f && f.fight, T = !fi || fi.type === 'tourney', c = !T && circuit(f), k = c ? part(f) : 1, S = G.sea, iq0 = f.a.iq, a = c && { rep: G.rep, hype: f.hype, fans: f.fans || 0, xp: f.xp2 || 0, ep: f.ep || 0, wear: f.wear, def: f.a.def, pot: { ...f.pot }, drk: f.drk, sp: S && S.p, wt: (G.winsT || []).length };
    if (c && fi.title) f.tfT = G.t; const out = _ar.apply(this, arguments); if (T) return out;
    try {
      if (c && k < 1) { const cut = (n, o) => n > o ? o + (n - o) * k : n, luck = R() < k;
        G.rep = cut(G.rep, a.rep); f.hype = cut(f.hype, a.hype); f.fans = Math.round(cut(f.fans || 0, a.fans)); f.wear = cut(f.wear, a.wear); f.a.def = cut(f.a.def, a.def);
        for (const z in a.pot) f.pot[z] = cut(f.pot[z], a.pot[z]);
        if ((f.xp2 || 0) > a.xp) { f.xp2 = a.xp + Math.round((f.xp2 - a.xp) * Math.max(.3, k) * 10) / 10; if (f.gxl) f.gxl.n = Math.round((f.xp2 - a.xp) * 10) / 10; }
        if ((f.ep || 0) > a.ep && !luck) { const d = f.ep - a.ep; f.ep = a.ep; if (f.lastDepth && f.lastDepth.ep) f.lastDepth.ep = Math.max(0, f.lastDepth.ep - d); }
        if (S && G.sea === S && S.p > a.sp) S.p = a.sp + Math.max(1, Math.round((S.p - a.sp) * k));
        if ((G.winsT || []).length > a.wt && R() > k * .8) G.winsT.pop();
        if (a.drk > 0 && f.drk > 0 && f.drk < a.drk && circuit(f)) { const to = Math.round(a.drk - (a.drk - f.drk) * Math.max(.4, k)); if (to > f.drk) moveTo(f, to); }
      }
      // every fight is a lesson, a lost one a little more. The cleverer he is, the less is new
      const lost = res.winner === 1, top = f.pot.iq + .2, g = Math.max(.12, (lost ? 1.15 : .85) * (1.1 - f.a.iq / 100) * (c ? Math.max(.6, k) : 1.3)); f.pot.iq = Math.min(99, top); if (c) f.a.iq = iq0; f.a.iq = Math.min(99, f.a.iq < f.pot.iq + 1.5 ? f.a.iq + g : f.a.iq + .05);
      f.iqg = { t: G.t, n: Math.round((f.a.iq - iq0) * 10) / 10 }; save();
    } catch (e) { console.error('busy', e); }
    return out; };
  if (window.HOOK) { const _a = HOOK.after; HOOK.after = f => (f.iqg && f.iqg.t === G.t && f.iqg.n > 0 ? `<div class="hk-a"><div class="g"><i>🧠</i><span>Fight IQ +${f.iqg.n} (now ${Math.round(f.a.iq)})</span></div></div>` : '') + _a(f); }
  // a belt is on the line at most once in ten weeks on the circuit. In between, a champion takes ordinary fights elsewhere
  const TW = 10, rested = f => G.t - (f.tfT == null ? -99 : f.tfT) >= TW;
  { const _fo = fightOffer; fightOffer = function (f, p, title) {
    if (f && p && circuit(f) && p.belt && !rested(f)) { if (title) { f.titleShot = p.id; return; } if (beltOf(f, p)) { const q = pick(near(f).filter(z => !beltOf(f, z))); if (!q) return; p = q; } }
    return _fo.call(this, f, p, title); }; }
  // there is always a small show somewhere
  { const _go = genOffers; genOffers = function () { const out = _go.apply(this, arguments); try { for (const f of G.fighters) { if (f.w3 == null) f.w3 = 0; if (!adult(f) || !available(f) || G.offers.some(o => o.fid === f.id && o.type === 'fight')) continue; const p = pick(near(f).filter(z => rested(f) || !beltOf(f, z))); if (p) fightOffer(f, p); } } catch (e) { console.error('busy', e); } return out; }; }
  // from the result screen straight into next week's fight
  const can = f => G.fighters.includes(f) && adult(f) && !f.inj && !f.fight && !(f.susp > 0) && near(f).length;
  const btn = f => can(f) ? `<button class="agn" data-again="${f.id}" ${f.fatigue > 85 ? 'disabled' : ''}>${f.fatigue > 85 ? 'Too tired to fight next week' : `Fight again next week${f.fatigue > 60 ? ' (tired)' : ''}`}</button>` : '';
  function again(id) {
    const f = G.fighters.find(x => String(x.id) === String(id)); if (!f || !can(f)) return;
    const t = f.lastFight; f.lastFight = -99; let o = G.offers.find(z => z.fid === f.id && z.type === 'fight' && !z.sf && z.wkIn <= 2);
    if (!o) { const n = G.offers.length; fightOffer(f, pick(near(f))); o = G.offers[n]; } if (o) { o.wkIn = 1; acceptOffer(o.id); } f.lastFight = t;
    if (f.fight) { const q = getF(f.fight.opp); toast(`🥊 ${f.last} v ${q ? q.last : '?'} next week`); } save();
  }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-again]'); if (!b || b.disabled) return; e.stopPropagation(); again(b.dataset.again); const c = document.querySelector('#cont'); if (c) c.click(); }, true);
  // careers from before this change keep the old number of wins for promotion
  { const _aw = advanceWeek; advanceWeek = function () { if (G && !G.bsy) { G.bsy = 1; for (const f of G.fighters) if (circuit(f) && G.t > 2 && f.rec[f.level === 'amateur' ? 'am' : 'semi'].w >= 1) f.w3 = 1; } return _aw.apply(this, arguments); }; }
  return { btn, again, part, can };
})();
