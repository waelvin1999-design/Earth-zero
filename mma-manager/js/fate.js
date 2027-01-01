// fate.js: no two careers are the same. Every new gym gets its own beginning, rivals, chapters, events, times and long stories, put together
// from the parts in fate_data.js. A gym from before this keeps its rivals and chapters, and gets the times and the stories.
// G.fate = { or: beginning, ch: chapters, late: order of the later ones, ev/ls: first week for an event or story line, er/e/en: times, pl/p/pn: long stories, bk: what happened }
window.FATE = (() => {
  const D = window.FATED, rnd = n => Math.floor(R() * n), one = a => a[rnd(a.length)], cl = clamp, mix = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const man = () => { const n = genName(); return `${n.first} ${n.last}`; }, yr = t => Math.floor((t - 1) / 52) + 1, adult = () => G.fighters.filter(f => f.level !== 'youth'), wName = w => ((WCS.find(x => x.id === w) || {}).name || w).toLowerCase();

  // ---------- rival gyms ----------
  const GN = [['Black Lion', 'Northside', 'Apex', 'Steel City', 'Red Door', 'Old Harbour', 'Iron Bridge', 'Southpaw', 'Hillside', 'Union Street', 'Grey Wolf', 'Lighthouse', 'Tin Roof', 'Kingsway', 'Broken Clock', 'Station Road', 'Stonegate', 'Five Rounds', 'White Horse', 'Dockyard', 'Eastgate', 'High Ground', 'Copper Lane', 'Riverside', 'Long Shadow', 'Night Shift', 'Bell Tower', 'Cold Water', 'Orchard', 'Three Corners'], ['Academy', 'Combat', 'Fight Lab', 'MMA', 'Fight Club', 'Martial Arts', 'Fight Team', 'Gym', 'Fight House', 'Combat Club', 'Brothers', 'Fight Works']], GC = ['#e8c547', '#4a8dff', '#22c3a6', '#b49cff', '#ff7a2f', '#ff5f8a', '#7fd14a', '#5fd0ff', '#d9a066', '#f0f0f0'];
  function rivals() { const a = mix(GN[0]).filter(n => !String(G.gymName).includes(n)), b = mix(GN[1]), c = mix(GC); G.gyms = [0, 1, 2, 3].map(i => ({ n: `${a[i]} ${b[i]}`, c: c[i], o: man(), rep: 6 + i * 4 + rnd(9), w: 0, l: 0, yw: 0 })); }
  const boss = i => { const g = G.gyms[i]; return g ? g.o || (g.o = man()) : 'their coach'; };

  // ---------- chapters ----------
  const wins = () => sgW(), pro = () => G.fighters.filter(f => f.level === 'pro'), fin = () => ((G.yr && G.yr.fights) || []).filter(x => x.win && x.m !== 'Decision').length, pw = () => G.fighters.reduce((s, f) => s + ((f.rec && f.rec.pro && f.rec.pro.w) || 0), 0), top = k => Math.max(0, ...G.fighters.map(f => +f[k] || 0)), best = () => Math.max(0, ...adult().map(ovr)), rooms = n => FACS.filter(x => facLvl(x.id) >= n).length, co = () => Object.keys(G.coaches || {}).length;
  const GO = [
    { t3: ['Build a team of 3 fighters', () => G.fighters.length >= 3], w3: ['Win 3 fights as a gym', () => wins() >= 3], m60: ['Reach 60 members', () => G.members >= 60], s3: ['Get a fighter to 3 wins in a row', () => top('streak') >= 3], f2: ['Win 2 fights without the judges', () => fin() >= 2], c1: ['Hire a coach', () => co() >= 1], u1: ['Improve any room to level 2', () => rooms(2) >= 1], b48: ['Train a fighter to 48 overall', () => best() >= 48] },
    { w10: ['Win 10 fights as a gym', () => wins() >= 10], u2: ['Improve 2 rooms to level 2', () => rooms(2) >= 2], c2: ['Hire 2 coaches', () => co() >= 2], s5: ['Get a fighter to 5 wins in a row', () => top('streak') >= 5], m100: ['Reach 100 members', () => G.members >= 100], t4: ['Build a team of 4 fighters', () => G.fighters.length >= 4], b55: ['Train a fighter to 55 overall', () => best() >= 55], k20: ['Have £20,000 in the bank', () => G.money >= 20000], fan: ['A fighter with 500 fans', () => top('fans') >= 500] },
    { sp: ['Turn a fighter semi-pro or pro', () => sgAny(f => f.level === 'semipro' || f.level === 'pro')], belt: ['Win a belt', () => sgAny(f => allBelts(f).length)], m150: ['Reach 150 members', () => G.members >= 150], w25: ['Win 25 fights as a gym', () => wins() >= 25], b62: ['Train a fighter to 62 overall', () => best() >= 62], c3: ['Hire 3 coaches', () => co() >= 3], r15: ['Reach 25 reputation', () => G.rep >= 25], f8: ['Win 8 fights in a year without the judges', () => fin() >= 8] },
    { con: ['Sign a contract with a league', () => sgAny(f => !!f.promo)], p5: ['Win 5 pro fights', () => pw() >= 5], k50: ['Have £50,000 in the bank', () => G.money >= 50000], two: ['Have 2 professionals', () => pro().length >= 2], f10: ['A fighter with 10,000 fans', () => top('fans') >= 10000], b70: ['Train a fighter to 70 overall', () => best() >= 70], u3: ['Improve 3 rooms to level 3', () => rooms(3) >= 3], w45: ['Win 45 fights as a gym', () => wins() >= 45] },
    { r5: ['Get a fighter into the top 5 of a league', () => sgAny(f => sgRank(f) <= 5)], pt: ['Win a pro title', () => sgAny(f => proBelts(f).length)], m300: ['Reach 300 members', () => G.members >= 300], b80: ['Train a fighter to 80 overall', () => best() >= 80], k200: ['Have £200,000 in the bank', () => G.money >= 2e5], p20: ['Win 20 pro fights with the men you have', () => pw() >= 20], f50: ['A fighter with 50,000 fans', () => top('fans') >= 50000], w80: ['Win 80 fights as a gym', () => wins() >= 80] },
    { b3: ['Hold 3 belts across the gym', () => G.fighters.reduce((s, f) => s + ((f.belts || []).length), 0) >= 3], d3: ['3 title defences by one fighter', () => top('defs') >= 3], hof: ['Put a fighter in the Hall of Fame', () => (G.hof || []).length >= 1], ti: ['Win 8 titles as a gym', () => (G.titles || 0) >= 8], b88: ['Train a fighter to 88 overall', () => best() >= 88], m1: ['Have £1 million in the bank', () => G.money >= 1e6], s10: ['Get a fighter to 10 wins in a row', () => top('streak') >= 10], w150: ['Win 150 fights as a gym', () => wins() >= 150] },
  ];
  const BASE = CHAPTERS.slice(), MAIN = [['w3', 'w10', 'belt', 'con', 'pt', 'b3'], ['t3', 'c2', 'sp', 'p5', 'r5', 'hof']];
  function rollCh() { // the first six: one goal that carries the chapter, and two others. The later ones come in another order, but never much too early
    G.fate.ch = GO.map((p, i) => { const a = MAIN[rnd(2)][i], b = mix(Object.keys(p).filter(k => k !== a)).slice(0, 2); return [rnd(D.CH[i].length + (i ? 1 : 0)), mix([a, ...b])]; });
    G.fate.late = []; for (let i = 6; i < BASE.length; i += 3) G.fate.late.push(...mix(BASE.slice(i, i + 3).map((c, j) => i + j)));
  }
  let shown = null;
  function sync() { // the chapters of the gym that is open now
    const F = G && G.fate, key = F && F.ch ? F.ch : BASE; if (shown === key) return; shown = key; let L = BASE;
    if (F && F.ch) { const o = D.OR[F.or] || D.OR.garage; L = F.ch.map(([n, g], i) => { const v = D.CH[i][n], b = BASE[i]; return { ...b, n: v ? v[0] : b.n, s: i ? (v ? v[1] : b.s) : o.s, o: g.map(k => GO[i][k]).filter(Boolean) }; });
      F.late.forEach((k, j) => { const b = BASE[k], at = BASE[6 + j]; if (b) L.push({ ...b, s: b.n === 'Nobody Left' ? o.m : b.s, cash: at.cash, rep: at.rep }); }); for (let k = 6 + F.late.length; k < BASE.length; k++) L.push(BASE[k]); }
    CHAPTERS.splice(0, CHAPTERS.length, ...L);
  }
  { const _s = sagaState; sagaState = function () { sync(); return _s.apply(this, arguments); }; }

  // ---------- a new gym ----------
  const FIX = /^(line|fate|press)$/;
  function roll(old) {
    const F = G.fate = { er: [], pl: [], bk: [], us: {}, en: G.t + 60 + rnd(170), pn: G.t + (old ? 6 : 14) + rnd(22) }; if (old) return F;
    let L = []; try { L = JSON.parse(localStorage.getItem('mmaOrgn') || '[]'); } catch (e) { } const all = Object.keys(D.OR); F.or = one(all.filter(k => !L.includes(k))) || one(all); try { localStorage.setItem('mmaOrgn', JSON.stringify([F.or, ...L].slice(0, 7))); } catch (e) { } // not one that you have just had
    rivals(); rollCh(); F.ev = {}; F.ls = {};
    const when = () => { const x = R(); return x < .42 ? 0 : x < .78 ? 40 + rnd(500) : 99999; }; // some things come later in this career, and some never do
    for (const k in STORY) if (!FIX.test(k) && !/=>false$/.test(String(STORY[k].when0 || STORY[k].when).replace(/\s/g, ''))) { const w = when(); if (w) F.ev[k] = STORY[k].youth && w > 9999 ? 200 : w; }
    if (window.LINE) for (const k in LINE.SL) { const w = when(); if (w) F.ls[k] = w; }
    note('🔑', D.OR[F.or].s); return F;
  }
  const note = (i, t) => { const F = G.fate; if (!F) return; F.bk.push([G.t, i, t]); if (F.bk.length > 90) F.bk.splice(1, F.bk.length - 90); };
  const open = (m, k) => !(G.fate && G.fate[m] && G.fate[m][k] > G.t);
  for (const k in STORY) { const S = STORY[k], w = S.when; if (FIX.test(k) || /=>false$/.test(String(w).replace(/\s/g, ''))) continue; S.when0 = w; S.when = function (f) { return open('ev', k) && w.call(S, f); }; }
  if (window.LINE) for (const k in LINE.SL) { const S = LINE.SL[k], w = S.w; S.w = f => open('ls', k) && w(f); }
  { const _n = newGame; newGame = function () { const r = _n.apply(this, arguments); try { roll(); } catch (e) { console.error('fate', e); } return r; }; }
  if (window.HOOK) { const _b = HOOK.born; HOOK.born = function () { const r = _b.apply(this, arguments); try { const F = G.fate, o = F && D.OR[F.or]; if (o && o.go && !G.pg && !F.go) { F.go = 1; o.go(G); G.members = Math.max(5, G.members); G.rep = Math.max(1, G.rep); } } catch (e) { console.error('fate', e); } return r; }; }
  const intro = () => G.fate && D.OR[G.fate.or] ? D.OR[G.fate.or].s : '';

  // ---------- the times ----------
  const now = () => { const e = G.fate && G.fate.e; return e ? { ...D.ER[e.id], ...e } : null; };
  const say = (t, e) => { const p = e.p && promoById(e.p), m = e.m && getF(e.m); const s = String(t).split('{w}').join(e.w ? wName(e.w) : '').split('{p}').join(p ? p.n : 'the league').split('{m}').join(m ? fname(m) : e.mn || 'the champion').split('{g}').join(G.gyms[e.g] ? G.gyms[e.g].n : 'a rival gym'); return s[0].toUpperCase() + s.slice(1); };
  const lift = (f, n, max) => { for (const [k] of ATTRS) { f.a[k] = Math.max(f.a[k], Math.min(max, f.a[k] + n)); if (f.pot) f.pot[k] = Math.max(f.pot[k] || 0, f.a[k]); } };
  const pros = () => PROMOS.filter(p => p.roster && G.ranks[p.id]);
  function era() {
    const F = G.fate, S = F.e;
    if (S) { if (G.t < S.x) return; const D1 = D.ER[S.id], t = say(D1.z, S); F.e = null; F.en = G.t + 40 + rnd(150); if (!S.off) { log(`${D1.i} ${t}.`, 'info'); note(D1.i, t + '.'); } return; }
    if (G.t < F.en) return; const has = pro().length, all = Object.keys(D.ER).filter(k => !(k === 'beast' && !has)), L = all.filter(k => !F.er.includes(k)); if (!L.length) F.er = F.er.slice(-4);
    const id = one(L.length ? L : all.filter(k => !F.er.includes(k))), e = { id, t: G.t, x: G.t + 130 + rnd(180) }, P = pros(), mine = P.filter(p => G.fighters.some(f => f.promo && f.promo.id === p.id));
    if (id === 'hot') e.w = R() < .5 && adult().length ? one(adult()).wc : one(WCS).id; if (id === 'rich' || id === 'broke') e.p = (R() < .6 && mine.length ? one(mine) : one(P)).id; if (id === 'camp') e.g = rnd(G.gyms.length);
    if (id === 'beast') { const p = R() < .7 && mine.length ? one(mine) : one(P), W = mix(Object.keys(G.ranks[p.id])).sort((a, b) => (G.fighters.some(f => f.promo && f.promo.id === p.id && f.wc === b) ? 1 : 0) - (G.fighters.some(f => f.promo && f.promo.id === p.id && f.wc === a) ? 1 : 0)), w = W.find(w => { const c = getF(G.ranks[p.id][w][0]); return c && !isMine(c.id) && !(c.ex); }); if (!w) { F.en = G.t + 8; return; }
      const m = getF(G.ranks[p.id][w][0]), goal = Math.min(98, p.opp[1] + 7); for (let i = 0; i < 40 && ovr(m) < goal; i++) lift(m, 1, 99); if (age(m) > 27) m.born = G.t - 52 * (24 + rnd(4)); const r = m.rec && m.rec.pro; if (r) { r.w = Math.max(r.w, 16 + rnd(9)); r.l = 0; } m.streak = Math.max(m.streak || 0, 12); Object.assign(e, { p: p.id, w, m: m.id, mn: fname(m) }); e.x = G.t + 200 + rnd(150); }
    if (id === 'camp' || id === 'young') for (const p of P) for (const w in G.ranks[p.id]) G.ranks[p.id][w].forEach((q, i) => { const f = getF(q); if (!f || isMine(q)) return; if (id === 'camp' ? gymOf(f) === G.gyms[e.g] : i < 4) lift(f, id === 'camp' ? 4 : 3, 97); });
    F.er.push(id); F.e = e; const D1 = D.ER[id], t = say(D1.s, e); log(`${D1.i} ${say(D1.n, e)}. ${t}.`, 'info'); note(D1.i, t + '.'); if (window.HOOK) HOOK.banner(D1.i, say(D1.n, e), t, 1);
  }
  const payOf = (f, pid) => { const e = now(); if (!e) return 1; return (e.pay || 1) * (e.hot && f.wc === e.w ? e.hot : 1) * (e.lg && e.p === pid ? e.lg : 1); };
  const times = (o, k) => { if (k === 1) return; for (const z of ['show', 'win']) if (o[z] > 0) o[z] = Math.max(50, Math.round(o[z] * k / 50) * 50); };
  { const _f = fightOffer; fightOffer = function (f, p) { const seen = new Set(G.offers), r = _f.apply(this, arguments); try { for (const o of G.offers) if (!seen.has(o) && o.type === 'fight' && !o.sf && o.fid === f.id) times(o, f.promo ? Math.max(1, payOf(f, o.pid)) : payOf(f, o.pid)); } catch (e) { console.error('fate', e); } return r; }; } // a contract still counts in bad times
  function deals() { for (const o of G.offers) if (o.type === 'contract' && !o.fe) { o.fe = 1; const f = G.fighters.find(z => z.id === o.fid); if (f) times(o, f.promo ? Math.max(1, payOf(f, o.pid)) : payOf(f, o.pid)); } }
  { const _m = memberTarget; memberTarget = function () { const t = _m.apply(this, arguments), e = now(); return e && e.mem ? Math.round(t * e.mem) : t; }; }
  { const _r = refreshRecruits; refreshRecruits = function () { const wait = (G.recruits || []).filter(f => f.stay > G.t), r = _r.apply(this, arguments), e = now(); try { if (e && e.rec && G.recruits.length) { const n = G.recruits.length; if (e.rec < 1) G.recruits.splice(Math.max(2, Math.round(n * e.rec))); else { const a = G.recruits; _r.apply(this, arguments); G.recruits = [...a, ...G.recruits].sort((x, y) => potOvr(y) - potOvr(x)).slice(0, n).sort(() => R() - .5); } } } catch (x) { console.error('fate', x); } G.recruits.unshift(...wait); return r; }; } // the boy from a long story gives you time to think

  // ---------- the long stories ----------
  const PL = D.PL, lead = () => { const L = adult().slice().sort((a, b) => ovr(b) - ovr(a)); return L[Math.min(L.length - 1, rnd(3))] || null; }; // grown men only
  const steps = (P, p) => [P.o[p.o], ...p.m.map(i => P.m[i]), P.t[p.tw], ...(p.end ? [(p.end === 'g' ? P.g : P.b)[p.e]] : [])];
  const fresh = (F, id, k, n) => { const u = F.us[id] = F.us[id] || {}, s = u[k] = u[k] || []; let L = [...Array(n).keys()].filter(i => !s.includes(i)); if (!L.length) { s.length = 0; L = [...Array(n).keys()]; } const i = one(L); s.push(i); return i; };
  function begin() {
    const F = G.fate; let L = Object.keys(PL).filter(k => !F.pl.includes(k)); if (!L.length) { F.pl = F.pl.slice(-4); L = Object.keys(PL).filter(k => !F.pl.includes(k)); }
    const id = one(L), P = PL[id], f = lead(); if (!f) return; F.pl.push(id); const a = genName(), b = man();
    F.p = { id, a: `${a.first} ${a.last}`, b, g: rnd(G.gyms.length), fid: f.id, o: fresh(F, id, 'o', P.o.length), m: mix([...P.m.keys()]).slice(0, 2 + rnd(2)), tw: fresh(F, id, 't', P.t.length), k: 0, h: 0, at: G.t, t0: G.t };
  }
  const fig0 = p => { let f = getF(p.fid); if (!f || !isMine(f.id)) { f = lead(); if (f) p.fid = f.id; } return f; };
  const fill = (t, p) => { const f = fig0(p), i = p.o; return String(t).replace(/<<(.*?)\|\|(.*?)>>/g, (m, a, b) => i ? b : a).split('{al}').join(p.a.split(' ').slice(-1)[0]).split('{a}').join(p.a).split('{b}').join(p.b).split('{f}').join(f ? f.last : 'your man').split('{go}').join(boss(p.g)).split('{g}').join((G.gyms[p.g] || {}).n || 'the other gym').split('{y}').join(G.gymName).replace(/(^|[.!?] )([a-z])/, (m, a, b) => a + b.toUpperCase()); };
  const own = s => String(s || '').split(' ').filter(z => !/^(h|pct|star|go)[+-]/.test(z)).join(' '), val = (s, k) => { const m = String(s || '').match(new RegExp(`(?:^| )${k}([+-][\\d.]+)`)); return m ? +m[1] : 0; };
  const slice = n => { const v = Math.max(LINE.scale(60) * Math.abs(n), Math.max(0, G.money) * Math.abs(n) / 100), c = Math.min(n < 0 ? 4e6 : 2e6, v), u = c > 1e5 ? 1000 : 50; return Math.round(c / u) * u * Math.sign(n); };
  const tell = s => { const a = [], c = val(s, 'pct'); if (c) { const v = slice(c); a.push(`${v < 0 ? '−' : '+'}${money(Math.abs(v))}`); } const h = LINE.hint(own(s)); if (h) a.push(h); if (val(s, 'star')) a.push('a big talent'); const t = a.join(', '); return t ? t[0].toUpperCase() + t.slice(1) : val(s, 'h') ? 'Changes how it goes on' : 'Costs nothing'; };
  const step = p => p && PL[p.id] && steps(PL[p.id], p)[p.k], cur = () => G.fate && step(G.fate.p) ? G.fate.p : null;
  function act(s, p) { const f = fig0(p); p.h += val(s, 'h'); const c = val(s, 'pct'); if (c) { const v = slice(c); G.money += v; const W = G.lastWeek || G.weekFin; if (W) W.other = (W.other || 0) + v; } LINE.run(own(s), { fid: f && f.id });
    if (val(s, 'go') && G.gyms[p.g]) G.gyms[p.g].o = man();
    if (val(s, 'star')) { const n = genFighter({ age: 18 + rnd(3), quality: .95, local: true }); if (p.id === 'kid') { [n.first, n.last] = [p.a.split(' ')[0], p.a.split(' ').slice(1).join(' ')]; } n.scoutPot = potOvr(n); n.scoutErr = 3; n.stay = G.t + 8; G.recruits.unshift(n); log(`👀 ${fname(n)} is waiting in Scouting. He wants to fight for you.`, 'good'); } }
  STORY.fate = { icon: '📖', gym: 1, def: 1, pic: () => { const p = cur(); if (!p) return ''; const f = fig0(p); return f && /\{f\}/.test(step(p)[0]) ? UIH.fig(f, 90) : `<div class="fpic">${PL[p.id].i}</div>`; }, when: () => false, title: () => cur() ? PL[cur().id].n : 'An old story', text: () => { const p = cur(); return !p ? 'This one has settled itself.' : fill(step(p)[0], p); },
    choices: () => { const p = cur(); return !p ? [{ t: 'Fine', d: 'Costs nothing' }] : step(p).slice(1).map(c => ({ t: fill(c[0], p), d: typeof c[1] === 'number' ? `${c[1]}%: ${tell(c[3])}. Otherwise: ${tell(c[5])}` : tell(c[2]) })); },
    pick(f, i) { const p = cur(); if (!p) return 'Nothing more to do.'; const P = PL[p.id], s = step(p), c = s[i + 1] || s[1]; let t, fx; if (typeof c[1] === 'number') { const w = R() * 100 < c[1]; t = c[w ? 2 : 4]; fx = c[w ? 3 : 5]; } else [, t, fx] = c;
      const q = fill(s[0], p); t = fill(t, p); act(fx, p); log(`${P.i} ${t}`, 'info'); if (!p.k) note(P.i, q); p.k++; p.ask = 0;
      if (p.end) { note(P.i, q + ' ' + t); G.fate.p = null; G.fate.pn = G.t + 12 + rnd(40); return t; }
      if (p.k === p.m.length + 2) { const mx = steps(P, p).reduce((n, z) => n + Math.max(...z.slice(1).flatMap(c => typeof c[1] === 'number' ? [val(c[3], 'h'), val(c[5], 'h')] : [val(c[2], 'h')])), 0), g = p.h / Math.max(1, mx) + (R() - R()) * .35 >= .72, /* how well it was handled, and some luck */ L = [...(g ? P.g : P.b).keys()], ok = (g ? P.gt : P.bt) || [], K = L.filter(z => !ok[z] || ok[z].includes(p.tw)), sn = (G.fate.us[p.id][g ? 'g' : 'b'] = G.fate.us[p.id][g ? 'g' : 'b'] || []), N = K.filter(z => !sn.includes(z)); p.end = g ? 'g' : 'b'; p.e = one(N.length ? N : K); sn.push(p.e); }
      p.at = G.t + 7 + rnd(13); return t; } };
  if (STORY.fate) for (const k in PL) if (!PL[k].t.length) console.warn('fate', k);
  function plot() {
    const F = G.fate, p = F.p; if (!adult().length || !window.LINE) return;
    if (!p) { if (G.t >= F.pn && !evHas(e => e.type === 'story')) { begin(); } return; }
    if (!PL[p.id] || !step(p)) { F.p = null; F.pn = G.t + 20; return; }
    if (G.t < p.at || evHas(e => e.key === 'fate') || (p.ask && G.t - p.ask < 2)) return; if (evHas(e => e.type === 'story') && G.t - p.at < 6) return;
    p.ask = G.t; const f = fig0(p); G.events.push({ type: 'story', key: 'fate', fid: f ? f.id : null });
  }

  // ---------- wiring ----------
  { const _a = applyResult; applyResult = function (f, res) {
    const fi = f && f.fight ? { ...f.fight } : null, o = fi && getF(fi.opp), S = G.fate && G.fate.e, beast = S && S.m && o && o.id === S.m, n0 = (G.titles || 0), r = _a.apply(this, arguments);
    try { const F = G.fate; if (F && fi && fi.type !== 'tourney' && res.winner === 0) { const p = promoById(fi.pid);
      if (beast) { S.off = 1; S.x = G.t; const t = `${fname(f)} has ended the reign of ${fname(o)}.`; log(`🦍 ${t}`, 'good'); note('🦍', t); }
      if (fi.title && !fi.defense && (G.titles || 0) > n0 && p) { F.tw = F.tw || {}; if (!F.tw[p.id]) { F.tw[p.id] = 1; note('🏆', `${fname(f)} wins the first ${p.n} title for ${G.gymName}.`); } } } } catch (e) { console.error('fate', e); }
    return r; }; }
  { const _w = advanceWeek; advanceWeek = function () { const t = G.t, r = _w.apply(this, arguments); try { if (G.t !== t && !G.over) { if (!G.fate) roll(1); G.events = G.events || []; const h = (G.hof || []).length; if (G.fate.hf != null && h > G.fate.hf && G.fate.hf < 3) { const x = G.hof.find(z => !(G.fate.hn || []).includes(z.n)); if (x) { (G.fate.hn = G.fate.hn || []).push(x.n); note('🏛️', `${x.n} goes into the Hall of Fame.`); } } G.fate.hf = h; era(); deals(); plot(); } } catch (e) { console.error('fate', e); } return r; }; }

  // ---------- your story so far ----------
  function book() {
    const F = G.fate, e = F && F.e, L = F ? F.bk.slice().reverse() : [], d = document.createElement('div'); d.className = 'sg-card on stbk';
    d.innerHTML = `<div class="sg-in"><div class="sg-k">YOUR STORY SO FAR</div><h1>${UIH.esc(G.gymName)}</h1>${e ? `<p class="stn"><b>Now:</b> ${UIH.esc(say(D.ER[e.id].n, e))}. ${UIH.esc(say(D.ER[e.id].s, e))}.</p>` : ''}<div class="stl">${L.map(x => `<div><i>${x[1]}</i><b>Year ${yr(x[0])}</b><span>${UIH.esc(x[2])}</span></div>`).join('') || '<div><i>📖</i><b>Year ' + yr(G.t) + '</b><span>It is just beginning.</span></div>'}</div><button class="pri">CLOSE</button></div>`;
    document.body.appendChild(d); d.querySelector('button').onclick = () => d.remove();
  }
  { const _c = sagaCard; sagaCard = function (k) { sync(); const r = _c.apply(this, arguments); try { if (k === 'view' && G.fate) { const L = document.querySelectorAll('.sg-card.view'), c = L[L.length - 1], b = c && c.querySelector('button.pri'); if (b) { const w = document.createElement('div'); w.className = 'sgb'; const s = document.createElement('button'); s.textContent = 'YOUR STORY SO FAR'; s.onclick = () => { c.remove(); book(); }; b.replaceWith(w); w.append(s, b); } } } catch (e) { console.error('fate', e); } return r; }; }
  if (window.SAGA) SAGA.sagaCard = sagaCard;
  sync();
  return { roll, sync, now, book, intro, PL, GO, note, step, fill, steps };
})();
