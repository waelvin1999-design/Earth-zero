// balance.js — reputation must be earned, pros can step back down, pro rankings stay sensible, bailouts instead of instant game over
(function () {
  // reputation ceiling grows with real achievements (titles, ranked pros, wins), so it can't max out on activity alone
  window.repCap = () => { const pw = G.fighters.reduce((s, f) => s + ((f.rec && f.rec.pro && f.rec.pro.w) || 0), 0), top = G.fighters.filter(f => { const x = typeof divRank === 'function' && divRank(f); return x && f.level !== 'amateur' && x.r <= 10; }).length;
    return Math.min(100, 45 + (G.titles || 0) * 7 + Math.min(18, pw * .6) + top * 4 + (G.gymYears || 0) * 2 + (G.prest || 0) * 3); };
  // pros who leave an organisation keep a sensible ladder spot (by skill) instead of falling to #500
  function proSpot(f) { if (typeof placeAt !== 'function' || !RCURVE.pro) return; const c = RCURVE.pro, r = Math.exp((c[0] - ovr(f)) / (c[0] - c[1]) * Math.log(DIV.pro.S)); unplace(f); placeAt(f, clamp(Math.round(r * (0.8 + Math.random() * .4)), 2, DIV.pro.S - 1)); }
  window.dropDown = f => { if (!f || f.level !== 'pro' || f.promo) return; f.level = 'semipro'; unplace(f); const c = RCURVE.semipro, r = Math.exp((c[0] - ovr(f)) / (c[0] - c[1]) * Math.log(DIV.semipro.S)); placeAt(f, clamp(Math.round(r), 5, DIV.semipro.S - 1)); f.morale = clamp(f.morale - 6, 0, 100); f.hype = Math.max(0, f.hype - 5); G.offers = G.offers.filter(o => o.fid !== f.id || o.type !== 'fight'); log(`↩️ ${fname(f)} steps back down to the semi-pro circuit to rebuild.`, 'info'); };
  window.dropBtn = f => f && f.level === 'pro' && !f.promo && f.rec && f.rec.pro && f.rec.pro.l >= 3 && f.rec.pro.l > f.rec.pro.w ? `<button class="sm" data-dropdn="${f.id}">↩️ Back to semi-pro</button>` : '';
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-dropdn]'); if (!b) return; e.stopPropagation(); const f = G.fighters.find(x => String(x.id) === b.dataset.dropdn);
    UIH && confirmBox(`Send ${f.last} back to the semi-pro circuit? Easier opponents, smaller purses, and he can turn pro again after one more semi-pro win.`, () => { dropDown(f); f.rec.semi.w = Math.min(f.rec.semi.w, 2); save(); UIH.render(); }); }, true);
  // softer failure: the bank forces a sale before closing the gym
  window.bailout = () => {
    const fs = FACS.filter(fc => fc.id !== 'size' && facLvl(fc.id) > 0).sort((a, b) => fc2(b) - fc2(a)); function fc2(fc) { return fc.cost[facLvl(fc.id)] || 0; }
    if (fs.length) { const fc = fs[0], l = facLvl(fc.id), cash = Math.round((fc.cost[l] || 0) * .6); G.fac[fc.id] = l - 1; G.money += cash + 2000; G.rep = Math.max(0, G.rep - 6);
      log(`🏦 The bank forced a sale: ${fc.n} downgraded to level ${l - 1} (+${money(cash + 2000)}). Rep −6. Get the books in order.`, 'bad'); if (typeof toast === 'function') toast('🏦 Forced sale to cover your debts'); return true; }
    const rich = [...G.fighters].filter(f => f.contract && f.contract.stip).sort((a, b) => b.contract.stip - a.contract.stip)[0];
    if (rich) { releaseFighter(rich, true); G.money += 3000; G.rep = Math.max(0, G.rep - 8); log(`🏦 To cover the debt, ${fname(rich)}'s contract was sold. Rep −8.`, 'bad'); return true; }
    return false; };
  if (typeof advanceWeek === 'function' && !advanceWeek._bal) {
    const _aw = advanceWeek;
    advanceWeek = function () {
      const out = _aw.apply(this, arguments);
      try {
        const cap = repCap(); if (G.rep > cap) G.rep = Math.max(cap, G.rep - Math.max(.15, (G.rep - cap) * .08));
        for (const f of G.fighters) { if (f.level === 'pro' && f._pp && !f.promo) proSpot(f); f._pp = f.promo ? f.promo.id : null; }
      } catch (e) { console.error(e); }
      return out;
    };
    advanceWeek._bal = 1;
  }
})();
