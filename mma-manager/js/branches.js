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
        if (inc || cost) { const net = inc - cost; G.money += net; F.gyms = (F.gyms || 0) + net; if (net > 0) { const tx = Math.round(net * .25); G.money -= tx; F.tax = (F.tax || 0) - tx; } } } catch (e) { console.error('branches', e); }
      return out;
    };
    advanceWeek._br = 1;
  }
  window.branchCard = () => { const L = list(), nx = BR[L.length];
    const rows = L.map(b => { const B = BR[b.i], net = b.m * fee(b) - run(b); return `<tr><td><b>${G.gymName ? UIH.esc(G.gymName) + ' ' : ''}${B.loc}</b><br><small class="mut">${b.m}/${B.cap} members · ${money(fee(b))}/wk each</small></td><td style="text-align:right" class="${net < 0 ? 'neg' : 'pos'}">${money(net)}/wk</td></tr>`; }).join('');
    return `<div class="card"><h3>🏢 Expand franchise — purchase more gyms</h3><table><tr><td><b>Main gym</b><br><small class="mut">${G.members} members</small></td><td></td></tr>${rows}</table>
      ${nx ? `<p class="mut" style="margin:8px 0 4px">Next: <b>${nx.loc}</b> — up to ${nx.cap} members at ${money(Math.round(G.fee * nx.fm))}/wk each. Running costs ${money(Math.round(nx.cap * nx.fm * 3.5))}/wk. Fills up faster with a strong reputation.</p>${G.money < nx.cost ? `<button class="sm" data-branch="1" style="background:linear-gradient(135deg,#ff6a1a,#ff2845)!important;color:#fff!important;border:0;opacity:1!important;filter:none!important;font-weight:800">🔒 Buy gym · ${money(nx.cost)} — need ${money(nx.cost - G.money)} more</button>` : `<button class="sm" data-branch="1" style="background:linear-gradient(135deg,#f5c04a,#e5b219)!important;color:#0a122c!important;border:0;opacity:1!important;font-weight:800">🏢 Buy gym · ${money(nx.cost)}</button>`}` : '<p class="mut">All 6 gyms open — a true empire.</p>'}</div>`; };
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-branch]'); if (!b) return; e.stopPropagation(); e.preventDefault();
    const L = list(), nx = BR[L.length]; if (!nx) return; if (G.money < nx.cost) { toast(`You need ${money(nx.cost)} to buy ${nx.loc} — ${money(nx.cost - G.money)} more.`); return; }
    confirmBox(`Open ${nx.loc} for ${money(nx.cost)}? Running costs ${money(Math.round(nx.cap * nx.fm * 3.5))}/wk start straight away; members build up over the next few months.`, () => {
      if (G.money < nx.cost) return; G.money -= nx.cost; if (G.weekFin) G.weekFin.invest = (G.weekFin.invest || 0) - nx.cost; L.push({ i: L.length, m: 0, t: G.t });
      log(`🏢 ${G.gymName || 'The gym'} ${nx.loc} opens its doors!`, 'good'); toast(`🏢 ${nx.loc} is open!`); save(); UIH.render(); }); }, true);
  window.BRANCHES = BR;
})();
// gym prestige: at £100M (then twice as much every time) you give up the whole gym and start again from nothing. What stays for good:
// 25% faster training, limits 5 points higher and one permanent bonus each time. G.pgo = how many were bought before v5.14, when nothing was lost: 5% and 2 points each.
const PRESTIGE_COST = () => 1e8 * Math.pow(2, G.pg || 0) * (G.bk && G.bk.cheap ? .5 : 1);
const pgOld = () => G.pgo == null ? G.pg || 0 : G.pgo, prestPct = (n = 0) => typeof G !== 'undefined' && G && (G.pg || n) ? 5 * pgOld() + 25 * ((G.pg || 0) + n - pgOld()) : 0;
const prestMul = () => 1 + prestPct() / 100, prestLift = (n = 0) => typeof G !== 'undefined' && G && (G.pg || n) ? 2 * pgOld() + 5 * ((G.pg || 0) + n - pgOld()) : 0; // without the higher limits faster training is lost on anyone near his limit
window.PREST = (() => {
  const M = n => n >= 1e9 ? `${cur()}${+(n / 1e9).toFixed(2)}bn` : n >= 1e6 ? `${cur()}${+(n / 1e6).toFixed(1)}M` : money(n), E = s => UIH.esc(String(s)), years = () => Math.floor((G.t - 1) / 52) + 1;
  window.prestCard = () => { const c = PRESTIGE_COST(), n = G.pg || 0, ok = G.money >= c, pc = clamp(G.money / c * 100, 0, 100);
    return `<div class="card pgc"><h3>⭐ Prestige your gym</h3><p>${n ? `<b>Prestige ${n}</b>: all training is ${prestPct()}% faster, and fighters can grow ${prestLift()} points past their limit. ` : ''}Give up <b>everything</b> and start again from nothing: no money, no fighters, no buildings. In return <b>all training is 25% faster for good</b>, every fighter can grow <b>5 points past his limit</b>, and you pick a permanent bonus. The price doubles every time.</p>
      <div class="pgb"><i style="width:${pc}%"></i><span>${M(Math.max(0, G.money))} of ${M(c)}</span></div><button class="${ok ? 'gold' : ''} sm" data-prest="1">${ok ? `Prestige ${n + 1} · ${M(c)}` : `🔒 Prestige ${n + 1} · ${M(c)}`}</button></div>`; };
  // the gyms you gave up, on the Legacy screen
  const past = () => (G.past || []).length ? `<div class="card"><h3>Gyms you gave up</h3>${G.past.map(x => `<div class="pgp"><b>${E(x.n)}</b> <span class="mut">${x.y} years, ${x.w}-${x.l}, ${x.ti} title${x.ti === 1 ? '' : 's'}, ${M(x.m)}</span>${x.f.length ? `<small class="mut">${x.f.map(f => `${E(f[0])} ${f[1]}`).join(' · ')}</small>` : ''}</div>`).join('')}</div>` : '';
  const bare = s => document.querySelectorAll(`#modal ${s}`).forEach(x => x.remove()); // he opened these himself, and the bonus has to be picked
  function ask() {
    const c = PRESTIGE_COST(), n = (G.pg || 0) + 1; if (G.money < c) { toast(`You need ${M(c - G.money)} more`); return; }
    const row = (t, L) => `<div class="pgx-c ${t}"><b>${t === 'lose' ? 'You lose' : 'You keep for good'}</b><ul>${L.map(x => `<li>${x}</li>`).join('')}</ul></div>`, g = (G.branches || []).length, lg = G.lg;
    modal(`<h2>Prestige ${n}</h2><p>${E(G.gymName)} starts again from week 1. This cannot be undone.</p><div class="pgx">${row('lose', [`All your money (${M(G.money)})`, G.fighters.length === 1 ? 'Your fighter. He may fight against you' : `All ${G.fighters.length} fighters. The best ones will fight against you`, `Every room and coach${g ? `, and your ${g} other gym${g === 1 ? '' : 's'}` : ''}`, 'Every card and pack', `The belt wall, ${lg ? 'your fight league, ' : ''}reputation, story and goals`])}${row('keep', [`Training ${prestPct(1)}% faster`, `Limits ${prestLift(1)} points higher`, `A new permanent bonus${G.pg ? ', plus the ones from before' : ''}`, 'Two level 3 packs to start with', `Your record (${atRec().w}-${atRec().l}), achievements, record book and Hall of Fame`, 'Your card album'])}</div>
      <div class="row"><button id="pgno" class="sp">Keep my gym</button><button id="pgyes" class="red sp">Give it all up</button></div>`);
    bare('.mfew'); const q = s => document.querySelector(s);
    q('#pgno').onclick = closeModal; q('#pgyes').onclick = () => { confirmBox(`Really give up ${G.fighters.length} fighter${G.fighters.length === 1 ? '' : 's'}, ${M(G.money)} and ${years()} year${years() === 1 ? '' : 's'} of work?`, () => { if (G.money < c || PRESTIGE_COST() !== c) return; go(); }); bare('.mfew'); };
  }
  // his next life: he fights for somebody else in the new world, the good ones in the biggest league that suits them
  function moveOn(f, dt) {
    const x = { ...f, id: 'f' + G.nextId++, born: f.born - dt, contract: null, promo: null, fight: null, inj: null, susp: 0, spons: [], hist: [], rival: null, belts: [], oldB: [], temp: false, trained: null, lastFight: -99, fatigue: 0 };
    for (const k of ['drk', 'drkL', '_dwc', 'pool', 'champP', 'jr', 'smT', 'viT', 'gb', 'gbT', 'joined', 'titleShot', 'lastDepth', 'fpk', 'fw', 'cam', 'tb', 'tbA']) delete x[k];
    const gi = G.gyms && G.gyms.length ? Math.floor(Math.random() * G.gyms.length) : null; x.gymI = gi; x.ex = { wk: G.t, gym: gi != null ? G.gyms[gi].n : 'a rival gym', pg: 1 }; G.npc[x.id] = x; (G.exes = G.exes || []).push(x.id);
    const p = x.level === 'pro' && PROMOS.filter(p => p.roster && ovr(x) >= p.opp[0]).sort((a, b) => b.opp[1] - a.opp[1])[0], L = p && G.ranks[p.id][x.wc];
    if (L) { let at = L.findIndex(id => ovr(getF(id)) < ovr(x)); if (at < 0) at = L.length; L.splice(at, 0, x.id); const o = L.pop(); if (o !== x.id) delete G.npc[o]; return at === 0 ? `${fname(x)} is ${p.n} champion now` : ''; }
    const d = DIV[x.level], c = d && RCURVE[x.level]; if (d) placeAt(x, Math.max(2, Math.exp((c[0] - ovr(x)) / (c[0] - c[1]) * Math.log(d.S)))); return '';
  }
  function reset() {
    const o = G, hold = NOSAVE, n = (o.pg || 0) + 1, R3 = [...o.fighters].filter(f => f.level !== 'youth').sort((a, b) => ovr(b) - ovr(a)), rec = f => { const r = allRec(f); return `${r.w}-${r.l}`; };
    const old = { pg: n - 1, n: o.gymName, y: years(), w: (o.clubRec || {}).w || 0, l: (o.clubRec || {}).l || 0, d: (o.clubRec || {}).d || 0, ti: o.titles || 0, m: Math.round(o.money), f: [...(o.hof || []).map(h => [h.n, h.rec.replace(/-0$/, ''), +h.rec.split('-')[0] - +h.rec.split('-')[1]]), ...R3.map(f => [fname(f), rec(f), allRec(f).w - allRec(f).l])].sort((a, b) => b[2] - a[2]).slice(0, 3).map(x => [x[0], x[1]]) };
    const pp = Math.round(ATG.pts() - 250 * (o.pg || 0)), kid = ATG.key(), kept = o.pgk || [];
    try {
      NOSAVE = true; G = { nextId: 1, t: 1, fac: {}, coaches: {} }; newGame(o.gymName, o.country); Object.assign(G, { slot: o.slot, diff: o.diff, iron: o.iron, pnames: o.pnames, htp: 1, tut: 99, ach: o.ach || {}, hka: o.hka, pg: n, pgo: o.pgo == null ? o.pg || 0 : o.pgo, pgk: kept.slice(), past: [old, ...(o.past || [])].slice(0, 60), recs: o.recs || {}, hof0: [...(o.hof || []), ...(o.hof0 || [])].slice(0, 60), pp, kid });
      if (window.orgNamesApply) orgNamesApply(); G.money = (DIFF[G.diff] || DIFF.normal).cash; careerFix(); PACKS.again(o.cd && o.cd.s); genPicks(); refreshRecruits(); HOOK.born(''); KEEP.init(); for (const k of kept) { G.bk[k] = 1; KEEP.start(k); } for (let i = kept.length; i < n; i++) G.bq.push('pg');
      G.log = []; log(`⭐ Prestige ${n}. ${G.gymName} starts again from nothing. Training is ${prestPct()}% faster and fighters can grow ${prestLift()} points past their limit.`, 'good');
      const now = R3.filter(f => age0(f, o.t) < 36 && (f.wear || 0) < 90).map(f => moveOn(f, o.t - 1)).filter(Boolean).slice(0, 2); if (now.length) log(`📰 Your old fighters have moved on. ${now.join(', and ')}.`, 'info');
      G.goals = GOALS.filter(g => { try { return g.c(); } catch (e) { return false; } }).map(g => g.id); // goals he has met already pay nothing the second time
    } catch (e) { G = o; if (window.orgNamesApply) orgNamesApply(); NOSAVE = hold; throw e; }
    NOSAVE = hold; save(); return n;
  }
  const age0 = (f, t) => Math.floor((t - f.born) / 52);
  function go() {
    let n; try { n = reset(); } catch (e) { console.error('prestige', e); toast('That did not work. Your gym is unchanged'); return; }
    closeModal(); closeSheet(); UIH.render(); const next = () => { if (G.bq[0] === 'pg' && KEEP.deal().length) { KEEP.show(next); bare('.mfew'); bare('.mx'); } else { if (G.bq[0] === 'pg') G.bq = G.bq.filter(x => x !== 'pg'); showPicker(); HOOK.banner('⭐', `Prestige ${n}`, `Training ${prestPct()}% faster, limits +${prestLift()}`, 1); } }; next();
  }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-prest]'); if (!b) return; e.stopPropagation(); e.preventDefault(); ask(); }, true);
  return { ask, reset, past };
})();
