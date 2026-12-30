// exfighters.js — fighters who leave your gym stay in the world, join a rival gym, and come back as grudge matches.
(function () {
  if (typeof releaseFighter !== 'function' || releaseFighter._ex) return;
  if (typeof retireToCoach === 'function' && !retireToCoach._ex) { const _rc = retireToCoach; retireToCoach = function (f) { if (f) f._ret = 1; return _rc.apply(this, arguments); }; retireToCoach._ex = 1; }
  const _rel = releaseFighter;
  releaseFighter = function (f, quiet) {
    const out = _rel.apply(this, arguments);
    try {
      if (f && !f._ret && f.level !== 'youth' && age(f) < 36 && (f.wear || 0) < 90) {
        if (typeof legacyInit === 'function') legacyInit();
        const gi = G.gyms && G.gyms.length ? Math.floor(Math.random() * G.gyms.length) : null;
        f.gymI = gi; f.ex = { wk: G.t, gym: gi != null ? G.gyms[gi].n : 'a rival gym' };
        f.contract = null; f.promo = null; f.fight = null; f.spons = []; f.temp = false; f.trained = null;
        G.npc[f.id] = f; G.exes = G.exes || []; if (!G.exes.includes(f.id)) G.exes.push(f.id);
        // keep a spot on the ladder that matches his skill
        if (typeof placeAt === 'function' && typeof DIV === 'object' && DIV[f.level]) { if (typeof unplace === 'function') unplace(f); const d = DIV[f.level], c = (typeof RCURVE === 'object' && RCURVE[f.level]) || [66, 34];
          const r = Math.exp((c[0] - ovr(f)) / (c[0] - c[1]) * Math.log(d.S)); placeAt(f, Math.max(2, r)); }
        log(`🔁 ${fname(f)} joins ${f.ex.gym}. Don't be surprised if you see him across the cage one day.`, 'info');
      }
    } catch (e) { console.error(e); }
    return out;
  };
  releaseFighter._ex = 1;

  // weekly: ex-fighters keep developing a little, and sometimes call out your fighters
  if (typeof advanceWeek === 'function' && !advanceWeek._ex) {
    const _aw = advanceWeek;
    advanceWeek = function () {
      const out = _aw.apply(this, arguments);
      try { exWeek(); } catch (e) { console.error(e); }
      return out;
    };
    advanceWeek._ex = 1;
  }
  function exWeek() {
    G.exes = (G.exes || []).filter(id => { const x = G.npc[id]; return x && !G.fighters.includes(x) && age(x) < MAXAGE; });
    for (const id of G.exes) {
      const x = G.npc[id];
      if (age(x) < 30) for (const [k] of ATTRS) if (x.a[k] < (x.pot[k] || 60)) x.a[k] = Math.min(x.pot[k], x.a[k] + .04);
      if (G.t - x.ex.wk < 10 || Math.random() > .06) continue; // cool-off, then occasional callouts
      const mine = G.fighters.filter(f => f.level === x.level && f.wc === x.wc && typeof available === 'function' && available(f) && !(x.ex.pg && ovr(x) > ovr(f) + 10) && !G.offers.some(o => o.fid === f.id && o.ex)); // your old stars from before a prestige wait until you have somebody near their level
      if (!mine.length) continue;
      const f = mine[Math.floor(Math.random() * mine.length)];
      const p = PROMOS.find(q => eligibleLevel(f, q) && !q.roster && q.lvl !== 'bk' && q.lvl !== 'youth' && (!f.promo || f.promo.id === q.id)) || (f.promo && promoById(f.promo.id));
      if (!p) continue;
      const n0 = G.offers.length; fightOffer(f, p); const o = G.offers[n0]; if (!o) continue;
      const tmp = G.npc[o.opp]; if (tmp && tmp.temp && tmp !== x) delete G.npc[o.opp];
      o.opp = x.id; o.ex = 1; o.grudge = 1; o._sd = 1; o.exp = 4; o.ppv = o.ppv || (Math.random() < .35 ? 1 : 0);
      f.rival = x.id; x.rival = f.id;
      log(`⚔️ GRUDGE MATCH: ${fname(x)} (now at ${x.ex.gym}) wants ${fname(f)}. Old teammates, bad blood. Check Offers.`, 'bad');
      if (typeof toast === 'function') toast(`⚔️ ${x.last} calls out ${f.last}! Grudge match offer`);
    }
  }
  // win streaks earn better purses (and higher-ranked opponents, see ranks.js seedOpp)
  if (typeof fightOffer === 'function' && !fightOffer._hot) {
    const _fo = fightOffer;
    fightOffer = function (f, p) {
      const n0 = G.offers.length, out = _fo.apply(this, arguments), o = G.offers[n0];
      if (o && f && (f.streak || 0) >= 2) { const m = 1 + Math.min(.5, .1 * f.streak); o.show = Math.round(o.show * m / 50) * 50; o.win = Math.round(o.win * m / 50) * 50; o.hot = f.streak; }
      return out;
    };
    fightOffer._hot = 1;
  }
  window.exWeek = exWeek;
})();
