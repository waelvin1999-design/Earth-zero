// pools.js — each level/weight class has a steady pool of opponents. Offers reuse those fighters,
// so you meet the same names again; a few retire or move up each year and new faces replace them.
(function () {
  const MAX = 24;
  const key = (lv, wc) => lv + '|' + wc;
  function poolOf(k) { G.pools = G.pools || {}; const P = G.pools[k] = (G.pools[k] || []).filter(id => G.npc[id] && G.npc[id].wc === k.split('|')[1] && !G.fighters.some(f => f.id === id)); return P; }
  function booked(id) { return G.fighters.some(f => f.fight && f.fight.opp === id) || G.offers.some(o => o.opp === id); }
  if (typeof fightOffer === 'function' && !fightOffer._pool) {
    const _fo = fightOffer;
    fightOffer = function (f, p, title) {
      const n0 = G.offers.length, out = _fo.apply(this, arguments), o = G.offers[n0];
      try {
        const t = o && G.npc[o.opp];
        if (o && t && t.temp && p && !p.roster && p.lvl !== 'youth' && p.lvl !== 'bk' && o.type === 'fight') {
          const P = poolOf(key(t.level, f.wc)), want = ovr(t), ch = !!BELT.held(f, p); // a champion only meets the top 10, a new man gets such a place in ranks.js seedOpp
          const c = P.map(id => G.npc[id]).filter(x => x && !booked(x.id) && x.id !== f.rival && (ch ? x.drkL === f.level && x.drk <= 10 : Math.abs(ovr(x) - want) <= 7)).sort((a, b) => Math.abs(ovr(a) - want) - Math.abs(ovr(b) - want));
          if (c.length && (P.length >= MAX || Math.random() < P.length / MAX)) { // reuse a familiar face
            const x = c[Math.floor(Math.random() * Math.min(3, c.length))]; dropTemp(o.opp, o); o.opp = x.id;
          } else { t.temp = false; t.pool = 1; P.push(t.id); } // a new name joins the circuit
        }
      } catch (e) { console.error(e); }
      return out;
    };
    fightOffer._pool = 1;
  }
  // yearly turnover: ~1 in 8 leave the circuit; everyone else ages and develops a little
  if (typeof advanceWeek === 'function' && !advanceWeek._pool) {
    const _aw = advanceWeek;
    advanceWeek = function () {
      const out = _aw.apply(this, arguments);
      try { for (const k in (G.pools || {})) { const P = poolOf(k);
          for (const id of P.slice()) { const x = G.npc[id]; if (age(x) < 29) for (const [a] of ATTRS) if (x.a[a] < (x.pot[a] || 60)) x.a[a] = Math.min(x.pot[a] || 60, x.a[a] + .02);
            if ((G.t % 52 === 0 && Math.random() < .12 || age(x) >= MAXAGE) && !booked(id)) { P.splice(P.indexOf(id), 1); if (!(G.exes || []).includes(id)) x.temp = true; } } } } catch (e) { console.error(e); }
      return out;
    };
    advanceWeek._pool = 1;
  }
})();
