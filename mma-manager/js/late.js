// late.js: what is left to do once the belts are won. Story chapters 7 to 12, goals for years 8 to 25, levels 6 to 8 for the training rooms,
// a permanent perk with every prestige, and the card on the Gym screen that leads to your own league.
(function () {
  const W = () => (G.clubRec && G.clubRec.w) || 0, hof = () => (G.hof || []).length, gyms = () => 1 + (G.branches || []).length, wall = () => { KEEP.init(); return KEEP.cnt(); }, top = k => G.fighters.reduce((m, f) => Math.max(m, f[k] || 0), 0);
  const L = () => G.lg || {}, shows = () => (L().no || 0) - (L().sh ? 1 : 0), fol = () => L().f || 0, place = () => G.lg ? LEAGUE.rank() : 10, room = () => Math.max(0, ...FACS.map(x => facLvl(x.id))), sold = v => (L().sob || 0) >= v;
  const own = f => !!(f.home || (f.jr && f.jr.sch != null)), cups = () => (G.wc && G.wc.w) || 0, afc = () => G.fighters.some(f => (f.belts || []).some(b => b.startsWith(promoById('afc').n)));

  // ---------- chapters ----------
  CHAPTERS.push(
    { n: 'Your Own Poster', s: 'For years you have filled other people\'s arenas. The next poster needs a new name at the top. Yours.', cash: 1e5, rep: 5,
      o: [['Open your own fight league', () => !!G.lg], ['Put on 3 shows', () => shows() >= 3], ['Win 400 fights as a gym', () => W() >= 400]] },
    { n: 'Home Grown', s: 'Anybody with money can sign a star. Raising one from the kids\' class takes ten years and a lot of lifts home.', cash: 2e5, rep: 5,
      o: [['Turn one of your own juniors pro', () => G.fighters.some(f => own(f) && f.level === 'pro')], ['Build a training room to level 6', () => room() >= 6], ['5 fighters in the Hall of Fame', () => hof() >= 5]] },
    { n: 'A Second Address', s: 'One building cannot hold it any more. The bank manager used to make you wait. Now the bank manager brings biscuits.', cash: 4e5, rep: 5,
      o: [['Buy a second gym', () => gyms() >= 2], ['1 million league followers', () => fol() >= 1e6], ['A fighter with 1 million fans', () => top('fans') >= 1e6]] },
    { n: 'Prime Time', s: 'Living rooms, bars, whole streets. On Saturday night they are all watching the same thing, and it belongs to you.', cash: 75e4, rep: 5,
      o: [['Sell out a big arena', () => sold(3)], ['Run one of the 5 biggest leagues', () => place() <= 5], ['Train a world champion', afc]] },
    { n: 'The Empty Hook', s: 'Eight belts behind glass, and one empty hook. Visitors always ask about the hook.', cash: 2e6, rep: 5,
      o: [['8 different belts on the wall', () => wall() >= 8], ['Own all six gyms', () => gyms() >= 6], ['Run one of the 3 biggest leagues', () => place() <= 3]] },
    { n: 'Nobody Left', s: 'There was a leaking roof once, and one kid who kept turning up. You still have the bucket.', cash: 5e6, rep: 5,
      o: [['Run the biggest league in the world', () => place() === 1], ['£100 million in the bank', () => G.money >= 1e8], ['Win 1,300 fights as a gym', () => W() >= 1300]] },
    { n: 'Everybody Trains For You', s: 'In seven countries there is a photo of your gym on the wall. Under it, somebody has written a date.', cash: 6e6, rep: 5,
      o: [['Win the World Gym Cup', () => cups() >= 1], ['26 weeks as the biggest league in the world', () => (L().one || 0) >= 26], ['25 fighters in the Hall of Fame', () => hof() >= 25]] },
    { n: 'Your Own Kid, Their Belt', s: 'He could not reach the bag at twelve. Tonight four men carry his belt for him, because it is heavy.', cash: 8e6, rep: 5,
      o: [['Raise a junior to the biggest title there is', () => G.fighters.some(f => own(f) && allBelts(f).some(b => b.startsWith(promoById('afc').n)))], ['Win the World Gym Cup 3 times', () => cups() >= 3], ['Win 1,600 fights as a gym', () => W() >= 1600]] },
    { n: 'The Offer', s: 'A man in a very good suit wants to buy all of it. He writes a number on a napkin. You use the napkin.', cash: 12e6, rep: 5,
      o: [['Be number one again after losing it', () => (L().cr || 0) >= 2], ['Sell out two stadium nights', () => sold(6)], ['£250 million in the bank', () => G.money >= 2.5e8]] },
    { n: 'Who Locks Up', s: 'You still do it yourself, every night. Lights, water, windows, door. One day it will be somebody else.', cash: 2e7, rep: 5,
      o: [['40 fighters in the Hall of Fame', () => hof() >= 40], ['104 weeks as the biggest league in the world', () => (L().one || 0) >= 104], ['One of the 3 greatest gyms of all time', () => ATG.place() <= 3]] },
  );
  // a career that had finished the old story gets told that it goes on
  { const _aw = advanceWeek; advanceWeek = function () { const r = _aw.apply(this, arguments); try { const S = G.saga; if (S && S.ch >= 6 && !S.l7) { S.l7 = 1; if (CHAPTERS[S.ch]) S.nw = 1; } } catch (e) { console.error('late', e); } return r; }; }

  // ---------- goals ----------
  const N = (id, n, p, z, cash, rep = 0) => ({ id, n, p: () => [p(), z], c: () => p() >= z, cash, rep });
  GOALS.push(
    N('w300', '300 club wins', W, 300, 25000, 2), N('m1', 'Bank £1 million', () => G.money, 1e6, 25000, 2), N('hof5', '5 fighters in the Hall of Fame', hof, 5, 40000, 2), N('wall5', '5 different belts on the wall', wall, 5, 40000, 2),
    N('gym2', 'Own a second gym', gyms, 2, 50000), { id: 'lgo', n: 'Open your own fight league', c: () => !!G.lg, cash: 50000, rep: 0 }, N('f500', 'A fighter with 500,000 fans', () => top('fans'), 5e5, 50000),
    { id: 'homep', n: 'Raise a junior to a pro title', c: () => G.fighters.some(f => own(f) && proBelts(f).length), cash: 60000, rep: 3 }, N('lgs10', 'Put on 10 shows of your own', shows, 10, 75000), N('rm6', 'A training room at level 6', room, 6, 75000),
    N('w750', '750 club wins', W, 750, 75000), N('def5', 'Defend one title 5 times', () => top('defs'), 5, 1e5, 3), N('lg1m', '1 million league followers', fol, 1e6, 15e4), N('hof15', '15 fighters in the Hall of Fame', hof, 15, 15e4),
    N('f2m', 'A fighter with 2 million fans', () => top('fans'), 2e6, 15e4), { id: 'so3', n: 'Sell out a big arena', c: () => sold(3), cash: 25e4, rep: 0 }, N('w1500', '1,200 club wins', W, 1200, 25e4), N('gym6', 'Own all six gyms', gyms, 6, 3e5), N('lg5m', '5 million league followers', fol, 5e6, 4e5),
    N('wall9', 'All nine belts on the wall', wall, 9, 5e5), N('rm8', 'A training room at level 8', room, 8, 5e5), N('hof30', '30 fighters in the Hall of Fame', hof, 30, 5e5), { id: 'lgt3', n: 'One of the 3 biggest leagues in the world', c: () => place() <= 3, cash: 75e4, rep: 0 },
    { id: 'so4', n: 'Sell out a stadium', c: () => sold(4), cash: 1e6, rep: 0 }, N('w2500', '1,800 club wins', W, 1800, 1e6), { id: 'lgt1', n: 'The biggest league in the world', c: () => place() === 1, cash: 2e6, rep: 0 }, N('pg1', 'Prestige your gym', () => G.pg || 0, 1, 0),
    { id: 'so6', n: 'Sell out two stadium nights', c: () => sold(6), cash: 3e6, rep: 0 }, { id: 'cr2', n: 'Take number one back after losing it', c: () => (L().cr || 0) >= 2, cash: 3e6, rep: 0 }, N('one52', '52 weeks as the biggest league in the world', () => L().one || 0, 52, 4e6), N('hof50', '50 fighters in the Hall of Fame', hof, 50, 4e6), N('pg3', 'Prestige your gym 3 times', () => G.pg || 0, 3, 0), { id: 'atg6', n: 'One of the 6 greatest gyms of all time', c: () => ATG.place() <= 6, cash: 2e6, rep: 0 }, { id: 'atg1', n: 'The greatest gym of all time', c: () => ATG.place() === 1, cash: 5e7, rep: 0 },
  );

  // ---------- three more levels for the rooms that make fighters ----------
  for (const id of ['mats', 'bags', 'cage', 'weights', 'cardio', 'medical']) { const fc = FACS.find(x => x.id === id); fc.top = 8; fc.cost = [...fc.cost.slice(0, 6), 1e6, 5e6, 2e7]; }
  const what = fc => { const a = fc.aff ? Object.keys(fc.aff) : []; if (!a.length) return 'Fewer injuries, and they heal faster'; const k = a[0], m = facMul(k), l = facLvl(fc.id); G.fac[fc.id] = l + 1; const g = facMul(k) / m - 1; G.fac[fc.id] = l; return `${a.filter(x => fc.aff[x] >= .5).map(x => (ATTRS.find(z => z[0] === x) || [x, x])[1]).join(' and ')} training ${Math.max(1, Math.round(g * 100))}% faster`; };
  window.LATE = { what: fc => `<b class="lt-l">Level ${facLvl(fc.id) + 1}</b> ${what(fc)}.`, first: () => facTopH() };
  const facTopH = () => { const c = window.LEAGUE ? LEAGUE.card() : ''; return c ? `<div style="margin-top:12px">${c}</div>` : ''; };
})();
