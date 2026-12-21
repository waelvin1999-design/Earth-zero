// branches.js — buy extra gyms (£1m, £3m, £6m, £10m, £15m). Each has its own members, a bigger space and
// pricier location; members fill up with your reputation; weekly running costs (rent + staff).
(function () {
  const BR = [
    { cost: 1e6, loc: 'Northside', cap: 600, fm: 1 },
    { cost: 3e6, loc: 'City Centre', cap: 1200, fm: 1.5 },
    { cost: 6e6, loc: 'Riverside', cap: 2000, fm: 2 },
    { cost: 10e6, loc: 'Downtown', cap: 3000, fm: 2.5 },
    { cost: 15e6, loc: 'Flagship Arena', cap: 4000, fm: 3 },
  ];
  const list = () => (G.branches = G.branches || []);
  const fee = b => Math.round(G.fee * BR[b.i].fm);
  const run = b => Math.round(BR[b.i].cap * BR[b.i].fm * 3.5);
  const target = b => Math.round(BR[b.i].cap * clamp(.22 + (G.rep || 0) / 115, .22, 1) * clamp(Math.pow(12 / G.fee, .5), .5, 1.25));
  window.branchMembers = () => list().reduce((s, b) => s + b.m, 0);
  if (typeof advanceWeek === 'function' && !advanceWeek._br) {
    const _aw = advanceWeek;
    advanceWeek = function () {
      const out = _aw.apply(this, arguments);
      try { const F = G.weekFin || {}; let inc = 0, cost = 0;
        for (const b of list()) { const t = target(b); b.m = Math.round(b.m + (t - b.m) * .08 + (t > b.m ? 2 : 0)); b.m = clamp(b.m, 0, BR[b.i].cap); inc += b.m * fee(b); cost += run(b); }
        if (inc || cost) { G.money += inc - cost; F.members = (F.members || 0) + inc; F.rent = (F.rent || 0) - cost; } } catch (e) { console.error('branches', e); }
      return out;
    };
    advanceWeek._br = 1;
  }
  window.branchCard = () => { const L = list(), nx = BR[L.length];
    const rows = L.map(b => { const B = BR[b.i], net = b.m * fee(b) - run(b); return `<tr><td><b>${G.gymName ? UIH.esc(G.gymName) + ' ' : ''}${B.loc}</b><br><small class="mut">${b.m}/${B.cap} members · ${money(fee(b))}/wk each</small></td><td style="text-align:right" class="${net < 0 ? 'neg' : 'pos'}">${money(net)}/wk</td></tr>`; }).join('');
    return `<div class="card"><h3>🏢 Expand franchise — purchase more gyms</h3><table><tr><td><b>Main gym</b><br><small class="mut">${G.members} members</small></td><td></td></tr>${rows}</table>
      ${nx ? `<p class="mut" style="margin:8px 0 4px">Next: <b>${nx.loc}</b> — up to ${nx.cap} members at ${money(Math.round(G.fee * nx.fm))}/wk each. Running costs ${money(Math.round(nx.cap * nx.fm * 3.5))}/wk. Fills up faster with a strong reputation.</p>${G.money < nx.cost ? `<button class="sm" data-branch="1" style="background:linear-gradient(135deg,#ff6a1a,#ff3d2e)!important;color:#fff!important;border:0;opacity:1!important;filter:none!important;font-weight:800">🔒 Buy gym · ${money(nx.cost)} — need ${money(nx.cost - G.money)} more</button>` : `<button class="sm" data-branch="1" style="background:linear-gradient(135deg,#f5c04a,#e08a1e)!important;color:#111!important;border:0;opacity:1!important;font-weight:800">🏢 Buy gym · ${money(nx.cost)}</button>`}` : '<p class="mut">All 6 gyms open — a true empire.</p>'}</div>`; };
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-branch]'); if (!b) return; e.stopPropagation(); e.preventDefault();
    const L = list(), nx = BR[L.length]; if (!nx) return; if (G.money < nx.cost) { toast(`You need ${money(nx.cost)} to buy ${nx.loc} — ${money(nx.cost - G.money)} more.`); return; }
    confirmBox(`Open ${nx.loc} for ${money(nx.cost)}? Running costs ${money(Math.round(nx.cap * nx.fm * 3.5))}/wk start straight away; members build up over the next few months.`, () => {
      if (G.money < nx.cost) return; G.money -= nx.cost; if (G.weekFin) G.weekFin.other = (G.weekFin.other || 0) - nx.cost; L.push({ i: L.length, m: 0, t: G.t });
      log(`🏢 ${G.gymName || 'The gym'} ${nx.loc} opens its doors!`, 'good'); toast(`🏢 ${nx.loc} is open!`); save(); UIH.render(); }); }, true);
  window.BRANCHES = BR;
})();
