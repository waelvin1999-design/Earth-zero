// superfight.js: rare, big pay-per-view fights. A champion puts his belt on the line here too (belts.js). Rivals first, then champions of other leagues and divisions.
window.SF = (() => {
  const GAP = 22, gap = () => G.bk && G.bk.sf ? GAP / 2 : GAP, PPV = 1.75, /* a bigger part of the pay-per-view than in a normal fight */ alive = o => o && !(o.retired) && age(o) < MAXAGE, mine = o => G.fighters.some(x => x.id === o.id), wi = w => WCS.findIndex(x => x.id === w), near = (a, b) => Math.abs(wi(a.wc) - wi(b.wc)) <= 1;
  const free = f => f.level === 'pro' && !f.fight && !f.inj && !(f.susp > 0) && !G.offers.some(o => o.fid === f.id && o.sf);
  const forBelt = (f, o) => { const L = f.promo && ((G.ranks || {})[f.promo.id] || {})[f.wc]; return !!L && L.includes(o.id) && (L[0] === o.id || L[0] === f.id); }; // same league, one of them champion: that is a title fight
  const rival = f => { const o = f.rival != null && getF(f.rival); return alive(o) && !mine(o) && !o.temp && o.level === 'pro' && near(f, o) && !forBelt(f, o) ? o : null; };
  const wins = f => (f.rec.pro && f.rec.pro.w) || 0;
  function star(f) { const r = divRank(f); return isChamp(f) || (r && r.r > 0 && r.r <= 10 && wins(f) >= 5) || (f.hype || 0) >= 45 && wins(f) >= 6; }
  const FANS = 1e6, known = f => (f.fans || 0) >= FANS, fit = f => free(f) && (star(f) || rival(f) && wins(f) >= 5), ready = f => known(f) && fit(f); // nobody pays millions for a man the world does not know
  function foes(f) { // champions a fan would like to see him fight
    const out = [], me = ovr(f), my = f.promo && f.promo.id;
    for (const p of PROMOS) { if (!p.roster) continue; for (const w of WCS) { if (Math.abs(wi(w.id) - wi(f.wc)) > 1 || my === p.id && w.id === f.wc) continue;
      const o = getF((((G.ranks || {})[p.id] || {})[w.id] || [])[0]); if (alive(o) && !mine(o) && o.id !== f.id && Math.abs(ovr(o) - me) <= 11) out.push([o, p, w.id === f.wc ? `The ${p.n} champion wants him.` : `The ${p.n} ${w.name} champion ${wi(w.id) < wi(f.wc) ? 'moves up' : 'comes down'} for this one.`]); } }
    return out;
  }
  const venue = f => { const p = f.promo && promoById(f.promo.id); return p || [...PROMOS].filter(q => q.roster && (!q.req || q.req(f))).sort((a, b) => b.tier - a.tier)[0] || PROMOS.find(q => q.roster); };
  function make(f, o, why, riv) {
    const p = venue(f); if (!p) return null; const m = 1e6 * Math.pow(Math.max(1, (f.fans || 0) / 1e6), .45) * (riv ? 1.25 : 1) * (1 + (f.hype || 0) / 300) * (1 + (o.hype || 0) / 400), r5 = v => clamp(Math.round(v / 1e5) * 1e5, 1e6, 15e6); // always millions, and more with every follower
    const of = { id: 'o' + G.nextId++, type: 'fight', fid: f.id, pid: p.id, opp: o.id, wkIn: ri(6, 10), show: r5(m * rf(.9, 1.5)), win: r5(m * rf(.7, 1.8)), title: false, defense: false, rounds: 5, exp: 4, sf: 1, sfw: why, ppv: 1, rematch: metN(f, o) > 0, _pc: 1, _sd: 1, grudge: riv ? 1 : 0 };
    G.offers.push(of); G.sfT = G.t; BELT.fix(of);
    log(`⭐ SUPERFIGHT: ${fname(f)} vs ${fname(o)}. ${why} ${money(of.show)} to show, ${money(of.win)} to win, plus pay-per-view. Check Offers.`, 'good');
    return of;
  }
  const whyR = (f, o) => { const l = (f.hist || []).find(h => h.opp === fname(o)); return l ? (l.res === 'L' ? `${o.last} beat him last time, and has never stopped talking about it.` : `They have fought before. The fans want it again.`) : `Bad blood. The fans have asked for this for months.`; };
  function week() {
    if (!G || G.over) return; G.offers = G.offers.filter(o => !o.sf || getF(o.opp)); // the other man may have retired
    if (G.t < 40 || G.t - (G.sfT == null ? -99 : G.sfT) < gap()) return;
    const L = G.fighters.filter(ready).sort(() => R() - .5).sort((a, b) => !!rival(b) - !!rival(a));
    for (const f of L) { const r = rival(f); if (R() > (r ? .14 : .05)) continue; const x = r ? [r, null, whyR(f, r)] : pick(foes(f)); if (!x) continue;
      if (make(f, x[0], x[2], r) && window.HOOK) HOOK.banner('⭐', 'Superfight offer', `${f.last} v ${x[0].last}`, 1); return; }
  }
  // what the gym may expect if he wins on an average night: its cut of the purse and of the pay-per-view
  const gym = (o, f) => { const p = promoById(o.pid), q = getF(o.opp); return Math.round((o.show + o.win + ppvEst(f, o) * 1.7 * (1 + Math.min(80, (q && q.hype) || 0) / 160) * (o.grudge ? 1.5 : 1) * metMul(metN(f, q)) * PPV_PRICE(p) * PPV_SHARE.pro * PPV * (G.bk && G.bk.ppv ? 1.2 : 1)) * f.contract.cut / 100); };
  // the button in Offers: ask for one against a rival
  const cand = () => G.fighters.filter(f => ready(f) && rival(f)).sort((a, b) => (b.hype || 0) - (a.hype || 0))[0];
  function btn() { const f = cand(); if (!f) return G.fighters.some(x => !known(x) && fit(x) && rival(x)) ? '<button class="sfb" disabled>⭐ At 1M fans</button>' : ''; const o = rival(f), w = Math.max((G.sfAsk == null ? -99 : G.sfAsk) + (gap() < GAP ? 4 : 8) - G.t, (G.sfT == null ? -99 : G.sfT) + gap() - G.t); return `<button class="sfb" data-sfask="${f.id}" ${w > 0 ? 'disabled' : ''}>⭐ ${w > 0 ? `Superfight ${w}w` : "Superfight"}</button>`; }
  function ask(id) {
    const f = G.fighters.find(x => String(x.id) === String(id)), o = f && ready(f) && rival(f); if (!o) return; G.sfAsk = G.t;
    if (R() < Math.min(.85, .35 + (f.hype || 0) / 150 + (f.fans || 0) / 200000)) { make(f, o, whyR(f, o), o); toast(`⭐ ${o.last} said yes. It is in Offers`); }
    else { log(`🙅 No superfight yet: nobody will pay for ${f.last} v ${o.last}. More hype and more fans will help.`, 'info'); toast(`Not enough interest yet. More hype helps`); }
    save(); if (typeof render === 'function') render();
  }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-sfask]'); if (!b || b.disabled) return; e.stopPropagation(); ask(b.dataset.sfask); }, true);
  { const _ac = acceptOffer; acceptOffer = function (oid) { const o = G.offers.find(x => x.id === oid), f = o && G.fighters.find(x => x.id === o.fid), out = _ac.apply(this, arguments); if (o && o.sf && f && f.fight && f.fight.opp === o.opp) { f.fight.sf = 1; f.fight.ppv = 1; f.fight.rounds = 5; } return out; }; }
  { const _ar = applyResult; applyResult = function (f, res) {
    const fi = f && f.fight ? { ...f.fight } : null, o = fi && fi.sf && getF(fi.opp), out = _ar.apply(this, arguments);
    if (o) try { const w = res.winner === 0; if (w) { f.hype = clamp((f.hype || 0) + 10, 0, 100); f.fans = Math.round((f.fans || 0) * 1.12 + 1000); G.rep = clamp(G.rep + 1, 0, 100); f.sfw = (f.sfw || 0) + 1; }
      else if (res.winner === 1) { f.hype = clamp((f.hype || 0) - 5, 0, 100); f.morale = clamp(f.morale - 6, 0, 100); }
      if (!fi.mega) log(w ? `⭐ ${fname(f)} wins the superfight. New fans everywhere.` : res.winner === 1 ? `⭐ ${fname(o)} wins the superfight. That one will hurt for a while.` : `⭐ The superfight ends in a draw. Everybody wants to see it again.`, w ? 'good' : 'bad'); save(); } catch (e) { console.error(e); }
    return out; }; }
  { const _aw = advanceWeek; advanceWeek = function () { const t = G.t, out = _aw.apply(this, arguments); try { if (G.t !== t) week(); } catch (e) { console.error(e); } return out; }; }
  return { PPV, gym, week, make, rival, foes, ready, btn, ask, whyR, tags: h => h ? `<div class="otags">${h}</div>` : '' };
})();
