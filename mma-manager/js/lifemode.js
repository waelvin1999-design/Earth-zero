// lifemode.js — Legacy mode: live one fighter's whole life a year at a time, then hand the name to the next generation.
// Self-contained: own save (mmaLife / mmaLives), never touches the gym career in G. Story events: js/lifemode_events.js.
(function () {
  const EV = window.LIFE_EVENTS || [], R = Math.random, ri = (a, b) => a + Math.floor(R() * (b - a + 1)), pick = a => a[Math.floor(R() * a.length)], cl = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
  const gs = () => { let s = 0; for (let i = 0; i < 6; i++) s += R(); return (s - 3) * 1.41; };
  const cash = n => (n < 0 ? '-' : '') + '£' + (Math.abs(n) >= 1e6 ? (Math.abs(n) / 1e6).toFixed(2) + 'M' : Math.abs(Math.round(n)).toLocaleString());
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SK = ['str', 'wre', 'bjj', 'car', 'pow', 'chin'], SKN = { str: 'Striking', wre: 'Wrestling', bjj: 'Submissions', car: 'Cardio', pow: 'Power', chin: 'Chin' }, SKW = { str: .22, wre: .2, bjj: .17, car: .16, pow: .13, chin: .12 };
  const KN = { cred: 'Credit score', perf: 'Standing at work', loo: 'Looks', drink: 'Drinking', hap: 'Happiness', hea: 'Health', sma: 'Smarts', fam: 'Fame', dis: 'Discipline', kar: 'Karma', mon: '', dmg: 'Head damage', ...SKN };
  const F1 = ['Maria', 'Sarah', 'Grace', 'Nina', 'Ella', 'Rosa', 'Kate', 'Amara', 'Lena', 'Zoe', 'Hana', 'Ruth', 'Clara', 'Ivy', 'Tess', 'Noor'];
  const CITY = { ENG: ['Leeds', 'Hull', 'Bristol', 'Stoke'], IRL: ['Cork', 'Dublin', 'Galway'], USA: ['Detroit', 'Tulsa', 'Fresno', 'Newark'], BRA: ['Manaus', 'Curitiba', 'Salvador'], RUS: ['Omsk', 'Kazan'], MEX: ['Tijuana', 'Puebla'], JPN: ['Osaka', 'Nagoya'], NGA: ['Lagos', 'Benin City'], AUS: ['Perth', 'Newcastle'], POL: ['Gdansk', 'Lodz'], KOR: ['Busan', 'Daegu'], NZL: ['Dunedin', 'Hamilton'], SWE: ['Malmo', 'Uppsala'], CHN: ['Harbin', 'Chengdu'] };
  const ASSETS = [['bike', '🏍️', 'Motorbike', 4000, .85, 3], ['car', '🚗', 'Sensible car', 9000, .85, 3], ['flat', '🏢', 'City flat', 95000, 1.03, 6], ['sport', '🏎️', 'Sports car', 120000, .88, 8], ['house', '🏡', 'Family house', 260000, 1.035, 10], ['gymb', '🥊', 'Your own gym', 180000, 1.03, 8], ['villa', '🏝️', 'Beach villa', 1400000, 1.04, 14], ['tv', '📺', 'Enormous television', 1800, .7, 3], ['watch', '⌚', 'Gold watch', 9000, 1.02, 4], ['van', '🚐', 'Camper van', 32000, .9, 6], ['jet', '🛥️', 'Speedboat', 65000, .9, 8], ['art', '🖼️', 'Famous painting', 220000, 1.05, 5], ['plane', '🛩️', 'Private plane', 900000, .93, 12], ['yacht', '🛳️', 'Superyacht', 4500000, .92, 18], ['castle', '🏰', 'Castle', 6500000, 1.03, 22]], NEED = { bike: 'bike', car: 'drive', sport: 'drive', van: 'drive', jet: 'boat', yacht: 'boat', plane: 'pilot' }, NN = { bike: 'a motorbike', drive: 'a driving', boat: 'a boat', pilot: 'a pilot' };
  const RIB = { goat: ['🐐', 'Greatest of All Time', 'Hold a world title and defend it 6 times'], double: ['👑', 'Two-Weight King', 'Win world titles in two weight classes'], champ: ['🏆', 'World Champion', 'Win a world title'], cont: ['🥈', 'Nearly the Best', 'Reach the top 5 without a title'], undef: ['💎', 'Untouchable', 'Retire unbeaten with 10+ pro fights'], jour: ['🧳', 'Journeyman', 'Have 25 or more pro fights'], dyn: ['🧬', 'Dynasty', 'Be the third generation or later'], rich: ['💰', 'Made It', 'Die with £2 million or more'], fam: ['👨‍👩‍👧', 'Full House', 'Raise three or more children'], saint: ['😇', 'Good Soul', 'Finish life with very high karma'], cheat: ['💊', 'Asterisk', 'Fail a drug test or fix a fight'], jail: ['🚔', 'Inside Man', 'Spend time in prison'], young: ['🕯️', 'Gone Too Soon', 'Die before 40'], old: ['🐢', 'Went the Distance', 'Live to 95'], civ: ['🧑‍💼', 'Never Threw a Punch', 'Live a whole life without one fight'], ama: ['🥋', 'Local Hero', 'Fight as an amateur but never turn pro'], land: ['🏘️', 'Landlord', 'Rent out 5 homes'], gave: ['🎁', 'Gave It Away', 'Leave £100,000 to charity in your will'], open: ['🫶', 'Open Door', 'Adopt 2 children'], bkc: ['👊', 'Bare-Knuckle King', 'Win the bare-knuckle world title'], boss: ['🕶️', 'Kingpin', 'Reach the top of the underworld'], esc: ['🕳️', 'Houdini', 'Escape from prison'], wing: ['⛓️', 'Ran the Wing', 'Beat everyone in the prison yard'], sig: ['🌟', 'Signature', 'Finish 8 fights with your star move'], king: ['🎓', 'Kingmaker', 'Train a world champion in your own gym'], trip: ['🔱', 'Three-Weight Legend', 'Win world titles in three weight classes'], fin: ['💥', 'Finisher', 'Stop 15 opponents'], union: ['✊', 'Stood Up', 'Win the fight for fighters\' rights'], hero: ['🦸', 'People\'s Champion', 'Become loved by the crowd'], vill: ['😈', 'Super Villain', 'Become hated by the crowd'], book: ['📖', 'Full Toolbox', 'Learn 18 special moves'], goals: ['🎯', 'Dream Chaser', 'Complete 3 life goals'], grad: ['🧑‍🎓', 'Graduate', 'Get a degree'], ceo: ['👔', 'Top of the Ladder', 'Reach the top of a career'], wed: ['💞', 'Forever', 'Stay married for 30 years'], neme: ['🔥', 'Nemesis', 'Beat your rival three times'], heart: ['❤️‍🔥', 'Never Say Die', 'Win a fight you were losing badly'], pro: ['🥊', 'Pro Fighter', 'Turn professional'] };
  let DP = null; // DP: the deeper systems from lifemode_deep.js
  let L = null, tab = null, sub = null, scP = '', scY = 0, Q = [], card = null, B = null;

  // ---------- life model ----------
  const nm = c => (typeof NAMES !== 'undefined' && (NAMES[c] || NAMES.ENG)) || { f: ['Tom'], l: ['Hughes'] };
  const person = (n, age, rel) => ({ n, age, rel, alive: true });
  const adult = () => L.age >= 18, ovr = f => Math.round(SK.reduce((s, k) => s + f.sk[k] * SKW[k], 0));
  const rankOvr = r => 86 - 6.2 * Math.log(1 + r / 2);
  function create(o) {
    const c = o.c || 'ENG', N = nm(c), last = o.last || pick(N.l), first = o.first || pick(N.f), P = o.parent;
    const tal = cl(60 + gs() * 9 + (P ? (P.peak - 58) * .3 : 0), 44, 96);
    L = { v: 1, id: 'lf' + Date.now().toString(36) + ri(100, 999), first, last, c, city: pick(CITY[c] || CITY.ENG), age: 0, yr: o.yr || 2000, hap: ri(65, 90), hea: ri(75, 98), sma: ri(25, 85), fam: 0, dis: ri(30, 65), kar: 50, dmg: 0, money: 0, tal,
      cap: {}, sk: {}, look: o.look || { skin: typeof skinFor === 'function' ? skinFor(c) : '#c68e65', hair: pick(['#1b1410', '#3b2516', '#6b4423']) }, wc: o.wc != null ? o.wc : ri(1, 6), ppl: {}, kids: [], rec: { am: { w: 0, l: 0 }, pro: { w: 0, l: 0 } }, ko: 0, lvl: null, rank: 0, champ: false, belts: [], defs: 0, bestRank: 999, peak: 20, streak: 0,
      gym: false, focus: 'all', inten: 1, ctier: 0, job: null, assets: [], flags: {}, seen: {}, done: {}, fights: 0, inj: false, jail: 0, ban: 0, jailed: 0, ret: false, log: [], big: [], gen: o.gen || 1, line: o.line || [], trust: o.trust || 0, score: 0 };
    for (const k of SK) { L.cap[k] = cl(tal + gs() * 8, 38, 98); L.sk[k] = ri(4, 10); }
    L.ppl.mum = o.mum || person(pick(F1), ri(20, 38), ri(65, 95)); L.ppl.dad = o.dad || person(pick(N.f), ri(21, 42), ri(55, 90));
    L.log.push({ a: 0, l: [] }); DP.patch(L, o.parent);
    say(`You are born in ${L.city}, ${(typeof COUNTRY_N !== 'undefined' && COUNTRY_N[c]) || c}. Your parents are ${L.ppl.mum.n} and ${L.ppl.dad.n}. They name you ${first}.`, 'big');
    if (L.gen > 1) say(`You are generation ${L.gen} of the ${last} family. People already know the name.`, 'gold');
    return L;
  }
  const say = (t, k) => { const y = L.log[L.log.length - 1]; y.l.push([fill(t), k || '']); if (k === 'gold' || k === 'big') { L.big.push([L.age, fill(t)]); if (L.big.length > 60) L.big.splice(1, 1); } };
  function rival() { const N = nm(pick(Object.keys(typeof NAMES !== 'undefined' ? NAMES : { ENG: 1 }))); return L.ppl.rival || (L.ppl.rival = { ...person(pick(N.f) + ' ' + pick(N.l), L.age, 20), edge: ri(-3, 5) }); }
  const friend = () => L.ppl.friend || (L.ppl.friend = person(pick(nm(L.c).f), L.age, 65));
  let curKid = null, curSib = null; const sib = () => curSib && curSib.alive ? curSib : L.sibs.find(x => x.alive);
  function fill(t) {
    const p = L.ppl, nmof = { mum: () => p.mum && L.age < 18 ? 'Mum' : 'Mum', dad: () => 'Dad', coach: () => p.coach ? p.coach.n : 'your coach', partner: () => p.partner ? p.partner.n : 'your partner', friend: () => friend().n, rival: () => rival().n, kid: () => (curKid || L.kids[0] || { n: 'your kid' }).n, cell: () => L.celln || 'your cellmate', kid0: () => (L.kids[0] || { n: 'a child in the family' }).n, sib: () => (sib() || { n: 'your cousin' }).n, city: () => L.city, kin: () => p.mum && p.mum.alive ? 'mum' : p.dad && p.dad.alive ? 'dad' : 'friend' };
    t = t.replace(/\{(\w+)\}/g, (m, k) => nmof[k] ? nmof[k]() : m); return t.charAt(0).toUpperCase() + t.slice(1);
  }
  const lab = k => k in KN ? KN[k] : k === 'kid' ? (curKid || {}).n : fill('{' + k + '}');
  // apply an effects string; returns chips describing what changed
  function fx(s) {
    const out = []; if (!s) return out;
    for (const tk of s.split(' ')) {
      if (tk === '#drv') { if (!L.lics.includes('drive')) L.lics.push('drive'); out.push(['Driving licence: yes', 1]); continue; }
      if (tk[0] === '#') { L.flags[tk.slice(1)] = 1; if (tk === '#married') { L.married = true; say('You marry {partner}.', 'gold'); } if (tk === '#engaged') out.push(['Engaged: yes', 1]); if (tk === '#doper') out.push(['Failed drug test', -1]); if (tk === '#scammed') out.push(['Savings hit', -1]); continue; }
      if (tk[0] === '>') { const [id, y] = tk.slice(1).split(':'); L.sched.push({ id, a: L.age + +y, k: curKid ? L.kids.indexOf(curKid) : -1 }); continue; }
      if (tk[0] === '&') { if (DP.addTrait(tk.slice(1))) out.push(['New trait: ' + DP.D.TRAITS[tk.slice(1)][1], 1]); continue; }
      if (tk[0] === '@') { const k = tk.slice(1); if (++L[k] === 5) DP.addTrait(k === 'heel' ? 'villain' : 'hero'); continue; }
      if (tk === 'newsib') { const q = DP.newSib(0); out.push([`${q.g ? 'Sister' : 'Brother'} ${q.n} is born`, 1]); continue; }
      if (tk === 'newpartner') { L.ppl.partner = DP.withNat(person(pick(F1), Math.max(18, L.age + ri(-4, 4)), 75)); out.push([`Together with ${L.ppl.partner.n}: yes`, 1]); continue; }
      if (tk[0] === '^') { delete L.flags[tk.slice(1)]; continue; }
      if (tk[0] === '~') { const k = tk.slice(1), p = L.ppl[k]; if (!p) continue; out.push([(p.n) + ' leaves your life', -1]); delete L.ppl[k]; if (k === 'partner') { if (L.married) { const half = Math.round(Math.max(0, worth()) * (L.flags.prenup ? .08 : .35)); DP.RL.split(half); if (L.kids.some(z => z.age < 18)) L.sup = 1; delete L.flags.prenup; if (half) out.push([`Divorce ${cash(-half)}`, -1]); } L.married = false; } if (k === 'coach') { newCoach(Math.max(L.ctier, 1)); out.push(['New coach: ' + L.ppl.coach.n, 1]); } continue; }
      if (tk === 'inj') { out.push([`Injured: ${DP.injure().toLowerCase()}`, -1]); continue; }
      if (tk === 'baby') { const boy = R() < .5, used = [...L.kids, ...L.sibs].map(q => q.n), k = { n: pick((boy ? nm(L.c).f : F1).filter(n => !used.includes(n))), age: 0, rel: 80, t: 0, alive: true, g: boy ? 0 : 1 }; DP.withNat(k); L.kids.push(k); curKid = k; L.nameq = L.kids.length - 1; out.push(['Baby ' + k.n + ' is born', 1]); say(`Your child ${k.n} is born.`, 'gold'); continue; }
      let m = tk.match(/^(ban|jail)(\d+)$/); if (m) { L[m[1]] += +m[2]; if (m[1] === 'jail') L.jailed += +m[2]; out.push([m[1] === 'ban' ? `Banned for ${m[2]} year${m[2] > 1 ? 's' : ''}` : `${m[2]} year${m[2] > 1 ? 's' : ''} in prison`, -1]); continue; }
      m = tk.match(/^([a-z]+)([+-]\d+)$/); if (!m) continue; let k = m[1], v = +m[2];
      if (k === 'mon') { L.money += v; out.push([(v > 0 ? '+' : '') + cash(v), v]); continue; }
      if (k === 'sav') { L.sav += v; continue; }
      if (k === 'monp') { const d = Math.round(Math.max(0, L.money) * v / 100); L.money += d; out.push([cash(d), d]); continue; }
      if (k === 'kidt') { const q = curKid || L.kids[0]; if (q) q.t += v; continue; }
      if (k === 'kid') { const q = curKid || L.kids[0]; if (q) { q.rel = cl(q.rel + v); out.push([q.n, v]); } continue; }
      if (k === 'sib') { const q = sib(); if (q) { q.rel = cl(q.rel + v); out.push([q.n, v]); } continue; }
      if (k === 'fam' && v > 0) v = Math.round(v * DP.mul('fame')) || 1;
      if (k === 'weak' || k === 'best') { const o = [...SK].sort((a, b) => L.sk[a] - L.sk[b]); k = k === 'weak' ? o[0] : o[5]; }
      if (SK.includes(k)) { L.sk[k] = cl(L.sk[k] + v, 1, 99); if (v > 0) L.cap[k] = Math.max(L.cap[k], L.sk[k]); out.push([KN[k], v]); continue; }
      if (k in L.ppl) { const p = L.ppl[k]; if (p && p.alive) { p.rel = cl(p.rel + v); out.push([lab(k), v]); } continue; }
      if (k === 'rival' || k === 'friend') { (k === 'rival' ? rival() : friend()).rel = cl(L.ppl[k].rel + v); continue; }
      if (typeof L[k] === 'number') { L[k] = cl(L[k] + v); if (k !== 'kar') out.push([{ heat: 'Police attention', crep: 'Street name', resp: 'Respect', cellr: 'Cellmate', jail: `Sentence ${v > 0 ? 'longer' : 'shorter'}` }[k] || KN[k] || k, ['dmg', 'heat', 'jail'].includes(k) ? -v : v, v]); }
    }
    return out;
  }
  function newCoach(t) { L.ctier = t; L.ppl.coach = DP.withNat(person(pick(nm(pick(Object.keys(NAMES))).f), ri(38, 60), 50)); }
  const canFight = () => L.gym && L.age >= 16 && !L.ret && (!L.inj || L.hurtok) && !DP.needSign() && !L.jail && !L.ban && L.fights < (L.lvl === 'pro' ? 3 : 4);
  const whyNo = () => !L.gym ? 'Join a gym first.' : L.age < 16 ? 'You can fight as an amateur from 16. Keep training.' : L.ret ? 'You have retired from fighting.' : L.jail ? 'You are in prison.' : L.ban ? `You are banned for ${L.ban} more year${L.ban > 1 ? 's' : ''}.` : DP.needSign() ? '' : L.inj ? 'You are injured. Get it treated, or wait for it to heal.' : L.done.med ? 'You are medically suspended after the knockout. Age up to fight again.' : 'You have fought enough this year. Age up to fight again.';

  function opponent(o, rk, title, riv) {
    const cs = Object.keys(typeof NAMES !== 'undefined' ? NAMES : { ENG: 1 }), c = pick(cs), N = nm(c), sty = pick(['striker', 'wrestler', 'grappler', 'brawler', 'all-rounder']);
    const B0 = { striker: { str: 9, car: 2, wre: -8, bjj: -5 }, wrestler: { wre: 10, car: 4, str: -7, bjj: -3 }, grappler: { bjj: 11, wre: 3, str: -7, pow: -4 }, brawler: { pow: 10, chin: 6, car: -9, bjj: -5 }, 'all-rounder': {} }[sty], sk = {};
    for (const k of SK) sk[k] = cl(o + (B0[k] || 0) + gs() * 2.5, 5, 99);
    const w = L.lvl === 'pro' ? Math.max(1, Math.round(22 - Math.log(rk + 1) * 3.4 + gs() * 2)) : ri(0, 6);
    const f = { first: pick(N.f), last: pick(N.l), c, sty, sk, rank: rk, title: !!title, rec: `${w}-${L.lvl === 'pro' ? ri(0, Math.max(1, Math.round(w * .35))) : ri(0, 4)}`, look: { skin: typeof skinFor === 'function' ? skinFor(c) : '#c68e65', hair: '#1b1410' }, id: 'lo' + ri(1, 1e9) };
    if (riv) { const [a, ...b] = rival().n.split(' '); f.first = a; f.last = b.join(' ') || a; f.rival = 1; f.id = 'riv' + L.id; }
    return f;
  }
  const wo = (r, title) => { const f = DP.byRank(r); return f ? { ...DP.present(f), title: !!title } : { ...opponent(rankOvr(r), r), title: !!title }; };
  function offers() {
    if (L.off && L.off.y === L.age && L.off.n === L.fights) return L.off.l;
    let l = [];
    if (L.lvl !== 'pro') { const b = Math.min(60, 27 + L.rec.am.w * 2.2 + Math.max(0, L.age - 16)); l = [-6, 0, 7].map(d => opponent(b + d, 0)); }
    else if (L.champ) l = [1, 2, 4].map(r => wo(r, true));
    else { const r = L.rank; l = [Math.round(r * 1.35 + 3), Math.max(1, Math.round(r * .88)), Math.max(1, Math.round(r * .58))].map(x => Math.min(450, x)).map(x => wo(x)); if (r <= 4 && L.org && L.org.t === 4) l[2] = wo(0, true); const seen = new Set(); l = l.map((o, i) => { let q = o, x = o.rank; while (seen.has(q.id) && x < 58) q = wo(++x); seen.add(q.id); return q; }); }
    if (L.ppl.rival && L.ppl.rival.alive && L.ppl.rival.rel < 45 && L.rec.am.w + L.rec.pro.w > 1 && (L.flags.callout || R() < .22) && !l[1].title) { const o = l[1]; l[1] = opponent(cl(ovr(L) + rival().edge, 20, 92), o.rank, false, true); delete L.flags.callout; }
    L.off = { y: L.age, n: L.fights, l }; return l;
  }
  const purse = o => L.lvl !== 'pro' ? 0 : Math.round((1500 + 95000 / (Math.min(L.rank || 1, o.rank || 1) / 3 + 1)) * (o.title ? 3 : 1) * DP.mul('purse') * (1 + L.fam / 80) * (o.pm || 1) * (L.org ? DP.PM[L.org.t] * L.org.m : 1) / 100) * 100;

  // ---------- fights ----------
  function settle(b) { // apply the result of a finished bout
    const o = b.o, win = b.done.w === 0, A = L.rec[L.lvl], oname = `${o.first} ${o.last}`, out = []; A[win ? 'w' : 'l']++; L.fights++; if (win && b.done.how !== 'Decision') L.ko++;
    L.streak = win ? Math.max(1, L.streak + 1) : Math.min(-1, L.streak - 1);
    const pay = b.pr * (win ? 2 : 1), net = Math.round(pay * .75); L.money += net; L.fy += net; if (net) out.push([`${cash(pay)} purse: ${cash(net)} after team, travel and tax`, 1]);
    const hurt = (100 - b.H[0]) / 100; out.push(...fx(`hap${win ? '+8' : '-9'} hea-${Math.round(hurt * 5 + (b.camp === 'hard' ? 2 : 0))}`)); L.dmg = cl(L.dmg + DP.mul('hurt') * (hurt * 1.5 + (b.done.how === 'KO' && !win ? 3 : 0)));
    const inj = R() < (.04 + hurt * .13 + (b.camp === 'hard' ? .05 : 0) + (L.inj ? .25 : 0)) * DP.mul('inj'); if (inj) out.push([`Injured: ${DP.injure().toLowerCase()}`, -1]); DP.afterBout(b); if (L.lvl === 'pro' && L.org) L.org.left--; DP.RL.after(b, win, out);
    for (const k of SK) if (R() < .4) L.sk[k] = cl(L.sk[k] + (win ? .8 : .5), 1, Math.max(L.cap[k], L.sk[k]));
    if (L.ppl.coach) L.ppl.coach.rel = cl(L.ppl.coach.rel + (win ? 3 : 0));
    let head = `${win ? 'You beat' : 'You lose to'} ${oname} by ${b.done.how === 'Decision' ? 'decision' : `${b.done.how === 'Doctor stoppage' ? 'doctor stoppage' : b.done.how} in round ${b.done.r}`}.`, kind = win ? 'good' : 'bad';
    if (L.lvl === 'pro') {
      L.fam = cl(L.fam + (win ? DP.mul('fame') * (1 + 24 / (Math.min(o.rank || 1, 60) + 8) * (b.done.how === 'Decision' ? .7 : 1.2) + (o.title ? 7 : 0)) : o.title ? 1 : -1)); const r0 = L.rank, wn = WCS[L.wc].name;
      if (o.title && !L.champ) { if (win) { DP.titleChange(true, o); L.champ = true; L.rank = 0; L.defs = 0; L.belts.push(wn); head = `YOU ARE THE ${wn.toUpperCase()} CHAMPION OF THE WORLD! ${oname} is beaten by ${b.done.how === 'Decision' ? 'decision' : b.done.how}.`; kind = 'gold'; out.push(...fx('hap+20')); } else L.rank = Math.min(9, L.rank + 3); }
      else if (L.champ) { if (win) { L.defs++; L.tdefs = (L.tdefs || 0) + 1; head = `You keep the ${wn} title. ${oname} joins the list. Defence number ${L.defs}.`; kind = 'gold'; } else { DP.titleChange(false, o); L.champ = false; L.rank = 2; L.defs = 0; head = `You lose the ${wn} title to ${oname}.`; } }
      else if (win) L.rank = Math.max(1, Math.min(Math.round(L.rank * .93) - (L.rank < 12 ? 1 : 0) || 1, o.rank || 1)); else L.rank = Math.min(400, Math.round(Math.max(L.rank, Math.min(o.rank, L.rank * 1.4)) * 1.18 + 2));
      if (L.streak <= -4 && L.org && L.org.left > 0) { L.org.left = 0; head += ` ${DP.oname(L.org.t)} releases you.`; }
      L.bestRank = Math.min(L.bestRank, L.champ ? 0 : L.rank); if (L.rank !== r0 && !L.champ) out.push([`Rank #${r0} → #${L.rank}`, r0 - L.rank]);
    } else { L.fam = cl(L.fam + (win ? .6 : 0)); }
    if (o.rival) { rival().rel = cl(rival().rel + (win ? 5 : -5)); head += win ? ' That one felt personal.' : ' Of all the people to lose to.'; out.push(...fx(win ? 'hap+8' : 'hap-8')); }
    say(head, kind); L.off = null; store(); return { win, head, out, kind, pay };
  }

  // ---------- a year passes ----------
  const AMB = { tot: ['You sleep, eat and shout. In that order.', 'You discover the cat has a tail.', 'You refuse all vegetables.'], kid: ['You learn to ride a bike.', 'You lose a tooth and find a coin.', 'You are a tree in the school play.', 'You wear a cape for a month.', 'You learn to whistle. Everyone regrets it.'], teen: ['Your voice breaks during a class talk.', 'You buy your first proper trainers.', 'You start going to bed at 1am.', 'You discover protein shakes.'], ad: ['A quiet year. Those are rarer than you think.', 'You finally fix the kitchen tap.', 'You lose your keys eleven times.', 'You start enjoying olives.', 'You watch the sunrise after a long run.'], old: ['You make a noise when you sit down now.', 'You feed the same three pigeons every morning.', 'You tell a story you have told before.', 'You beat the doctor\'s estimate again.'] };
  function train() {
    if (L.jail) { L.sk.pow = cl(L.sk.pow + 1); return; }
    const a = L.age, act = L.gym && !L.ret, q = act ? [.62, 1, 1.32][L.inten] * (1 + L.ctier * .17) * (.72 + L.dis / 180) * (L.job && L.age > 18 ? (L.hrs === 0 ? .93 : .8) : 1) * [.94, 1, 1.05][L.hab.eat] * [.96, 1, 1.03][L.hab.slp] * [1.02, 1, .9][L.hab.drk] * (L.inj ? .5 : 1) * (L.ppl.coach ? .9 + L.ppl.coach.rel / 500 : 1) * DP.mul('gain') * (L.study ? .85 : 1) * (L.deg.includes('sport') ? 1.08 : 1) : 0, ag = a - DP.add('age');
    const v0 = ovr(L);
    for (const k of SK) {
      const f = L.focus === 'all' ? 1 : L.focus === k ? 2.1 : .72, nat = a < 18 ? (24 - L.sk[k]) * .09 : 0, cap = L.cap[k] * (a < 14 ? .5 : a < 16 ? .62 : a < 18 ? .78 : 1);
      L.sk[k] = cl(L.sk[k] + Math.max(0, nat) + Math.max(0, cap - L.sk[k]) * .145 * q * f * (.8 + R() * .4), 1, 99);
      const dec = { car: 1.3, pow: .9, chin: 1.1, str: .7, wre: .6, bjj: .25 }[k]; if (ag > 31) L.sk[k] = cl(L.sk[k] - dec * (ag - 31) * .22 * (act ? 1 : 1.3) - (k === 'chin' ? L.dmg * .02 : 0), 5);
      else if (!act && a > 20) L.sk[k] = cl(L.sk[k] - .8, 5);
    }
    if (act && L.inten === 2) { L.hea = cl(L.hea - 2); L.hap = cl(L.hap - 2); L.dis = cl(L.dis + 1); if (R() < .08 * DP.mul('inj') && !L.inj) { say(`You push too hard in training: ${DP.injure().toLowerCase()}.`, 'bad'); } }
    const v = ovr(L); L.peak = Math.max(L.peak, v); if (act && a >= 10 && v !== v0) say(`Training: overall ${v0} → ${v}.`, v > v0 ? 'good' : 'bad');
  }
  function books() {
    if (L.age < 19) return; const j = jobOf(), inc = j && !L.jail ? j[2] : 0;
    let a = 0; for (const x of L.assets) { const d = ASSETS.find(y => y[0] === x.id); x.val = Math.round(x.val * (d[4] + gs() * .02)); if (x.id === 'gymb') a += (L.biz && L.biz.inc) || 4000; }
    a += DP.HM.letYear() + DP.ST.year(); if (L.age > 66) a += 11000; const spons = L.lvl === 'pro' && !L.ret ? Math.round(L.fam * L.fam * 9) : L.fam > 30 ? Math.round(L.fam * 90) : 0;
    const li = DP.RL.bill(inc, a, spons), ben = DP.RL.benefit(inc), cost = li.reduce((t, x) => t + x[1], 0), net = Math.round(inc + a + spons + ben - cost); L.money += net; L.fin = { inc, a, spons, ben, cost, net, li };
    if (L.money < 0 && L.sav + L.shr > 0) { L.money += L.sav + L.shr; L.sav = L.shr = 0; say('You empty your savings to pay the bills.', 'bad'); }
    if (L.money < 0) { L.hap = cl(L.hap - 5); if (L.money < -12000) { if (DP.HM.letForce()) { } else if (L.assets.length) { const x = L.assets.sort((p, q) => q.val - p.val).shift(); L.money += Math.round(x.val * .85) - DP.RL.freed(x.id); say(`You are forced to sell your ${ASSETS.find(y => y[0] === x.id)[2].toLowerCase()} to pay what you owe.`, 'bad'); } else { L.money = 0; DP.RL.broke(); L.hap = cl(L.hap - 15); L.fam = cl(L.fam - 3); L.broke = (L.broke || 0) + 1; say('You go bankrupt. You start again from zero.', 'bad'); } } }
  }
  const jobOf = () => DP.lvJob();
  const kidRange = { r_kidill: [0, 11], kidschool: [6, 14], kidgym: [7, 16], willrow: [18, 99], kidmoney: [19, 60], grandkid: [23, 99], kidhero: [5, 11], kidteen: [14, 17], kidsick: [0, 9], kf1: [15, 20] };
  function setKid(id) { const r = kidRange[id], l = L.kids.filter(k => (!r || (k.age >= r[0] && k.age <= r[1])) && (id !== 'kf1' || k.t > 5)); curKid = l.length ? pick(l) : L.kids[0] || null; }
  const need = t => (t.match(/\{(mum|dad|partner|sib|kid|kid0)\}/g) || []).every(x => { const k = x.slice(1, -1); if (k === 'sib') return !!sib(); if (k[0] === 'k') return L.kids.length > 0; const p = L.ppl[k]; return p && p.alive; });
  const GYMY = ['partytime', 'grades', 'dadgym', 'lastdance', 'schoolbout', 'nerves', 'firsthb'], AGAIN = ['neighbour', 'therapy', 'lottery', 'kidschool', 'split', 'cook', 'interviewcry', 'kidteen', 'forgot', 'snowed', 'burg'];
  const mk = (e, kid) => { L.seen[e[0]] = L.age; if (kid >= 0) curKid = L.kids[kid]; else setKid(e[0]); return { t: 'ev', id: e[0], text: fill(e[4]), kid: curKid ? L.kids.indexOf(curKid) : -1, ch: e[5].filter(c => need(c[0] + (c.length === 3 ? c[1] : c[2] + c[4]))) }; };
  function drawEvent() {
    const q = L.sched.findIndex(x => x.a <= L.age); if (q >= 0) { const x = L.sched.splice(q, 1)[0], e = EV.find(z => z[0] === x.id); if (e && need(e[4]) && (!e[6] || e[6](L))) return mk(e, x.k); }
    const ok = EV.filter(e => e[3] !== 'S' && L.age >= e[1] && L.age <= e[2] && (L.seen[e[0]] == null || (L.age - L.seen[e[0]] > 14 && AGAIN.includes(e[0]))) && (!GYMY.includes(e[0]) || L.gym) && need(e[4]) && (!e[3] || (() => { try { return e[3](L); } catch (x) { return false; } })()));
    if (!ok.length) return null; const e = pick(ok.flatMap(x => ['baby', 'propose', 'split'].includes(x[0]) ? [x, x, x, x] : /1$/.test(x[0]) ? [x, x] : [x])); return mk(e, -1);
  }
  function choose(e, i) { const c = e.ch[i]; curKid = e.kid >= 0 ? L.kids[e.kid] : null; let txt, f; if (c.length === 3) [, txt, f] = c; else { const luck = R() < c[1] + DP.add('luck'); txt = luck ? c[2] : c[4]; f = luck ? c[3] : c[5]; } txt = fill(txt); const lb = fill(c[0]); say(e.text, 'q'); say(`${lb}${/[.!?"]$/.test(lb) ? '' : '.'} ${txt}`); const chips = fx(f); store(); return { txt, chips }; }
  function people() {
    for (const k of ['mum', 'dad', 'coach', 'partner', 'friend', 'rival']) { const p = L.ppl[k]; if (!p || !p.alive) continue; p.age++; if (k !== 'rival') p.rel = cl(p.rel - (k === 'partner' ? ri(1, 5) : L.age > 17 ? ri(0, 4) : 0)); if (p.age > 55 && R() < Math.pow((p.age - 52) / 46, 3) * .9) { p.alive = false; const w = { mum: 'Your mum', dad: 'Your dad', coach: `Your coach ${p.n}`, partner: p.n, friend: `Your friend ${p.n}`, rival: `Your old rival ${p.n}` }[k]; say(`${w} dies aged ${p.age}.`, 'bad'); L.hap = cl(L.hap - ({ rival: 4, coach: 12, friend: 12 }[k] || 20)); if (k === 'mum' || k === 'dad') { const g = ri(0, 14) * 1000; if (g && adult()) { L.money += g; say(`${w} leaves you ${cash(g)}.`); } } if (k === 'partner' || k === 'coach') { delete L.ppl[k]; if (k === 'partner') L.married = false; if (k === 'coach' && L.gym && !L.ret) newCoach(L.ctier); } } }
    for (const k of L.kids) { k.age++; if (k.age === 18) say(`${k.n} turns 18 and moves out.`); }
  }
  function ageUp() {
    if (!L || L.dead) return []; L.age++; L.yr++; L.log.push({ a: L.age, l: [] }); if (L.log.length > 110) L.log.shift(); L.done = {}; L.fights = 0; L.off = null; if (L.jail) { L.jail--; if (!L.jail) say('You walk out of the prison gate with a plastic bag and a plan.', 'big'); } if (L.ban) { L.ban--; if (!L.ban) say('Your ban is over. You can fight again.', 'good'); }
    L.off = null; train(); DP.healYear(); DP.RL.year(); DP.lifeYear(); books(); people();
    L.hap = cl(L.hap + (58 - L.hap) * .12 + gs() * 3); L.hea = cl(L.hea + (L.age < 30 ? (88 - L.hea) * .22 : L.age < 45 ? (78 - L.hea) * .13 : -.35 - (L.age - 45) * .028) - L.dmg * .015 + gs()); if (L.lvl !== 'pro' || L.ret) L.fam = cl(L.fam - L.fam * .05);
    if (L.age === 5) say('You start school.'); if (L.age === 16) { say('You turn 16. You can fight as an amateur now.', 'big'); if (L.gen > 1) L.fam = cl(L.fam + 6); if (L.gym) say(L.tal > 78 ? '{coach} tells your parents he has never seen anyone like you.' : L.tal > 66 ? '{coach} says you have something special, if you work for it.' : L.tal > 55 ? '{coach} says you could make a living at this.' : '{coach} says you will have to outwork everyone.', 'big'); }
    if (L.age === 18) { say('You turn 18.' + (L.gym ? ' You can turn professional.' : ''), 'big'); L.money += 1500 + L.trust; if (L.trust) say(`Your family trust pays out ${cash(L.trust)}.`, 'gold'); if (!L.ppl.friend) friend(); }
    if (L.lvl && !L.ret && (L.age >= 45 || (L.hea < 18 && L.age > 25))) { retire(L.age >= 45 ? 'The commission will not renew your licence at 45.' : 'The doctors will not clear you to fight again.'); }
    L.score = score(); const died = deathCheck(); if (died) { die(died); return []; }
    const q = [], gc = DP.goalCard(); if (gc && !L.jail) q.push(gc); if (L.jail) { const pe = DP.ST.prisonEvent(); if (pe) q.push(pe); else say(pick(['You read every book in the prison library.', 'You do press-ups until the lights go out.', 'You learn to play chess. Badly.'])); store(); return q; } const rd = DP.ST.raid(); if (rd) q.push(rd);
    q.push(...DP.RL.yearCards()); const e = drawEvent(); if (e) q.push(e); if (R() < .5) { const e2 = drawEvent(); if (e2) q.push(e2); } if (!q.length || R() < .25) say(pick(AMB[L.age < 5 ? 'tot' : L.age < 12 ? 'kid' : L.age < 18 ? 'teen' : L.age < 60 ? 'ad' : 'old'])); store(); return q;
  }
  function deathCheck() { if (L.hea <= 0) return L.age > 60 ? 'after a long illness' : 'far too young, after years of damage'; if (L.age > 54 && R() < Math.pow((L.age - 50) / 48, 3.4) * (1.5 - L.hea / 100)) return pick(['peacefully, in your sleep', 'surrounded by family and friends'.replace('family and ', L.kids.length ? 'family and ' : ''), 'in your favourite chair, with a fight on the TV']); if (R() < .0008) return 'in a road accident'; if (L.age >= 108) return 'of very old age'; return null; }
  function score() { const p = L.rec.pro; return Math.round(p.w * 6 + L.ko * 2 + L.belts.length * 130 + (L.bk ? L.bk.belts * 60 + L.bk.w * 3 : 0) + (L.tdefs || 0) * 45 + (L.bestRank < 200 ? Math.max(0, 60 - L.bestRank) : 0) + L.fam * .8 + L.rec.am.w * 1.5 + Math.max(0, L.kar - 50) + L.kids.length * 10 + L.gdone.length * 50 + L.made * 80 + Math.min(100, Math.max(0, worth()) / 30000)); }
  const worth = () => L.money + L.sav + L.shr + DP.HM.letWorth() + L.assets.reduce((s, a) => s + a.val, 0) - DP.RL.debt();
  function retire(why) { L.ret = true; L.retAge = L.age; if (L.champ) L.champ = false; const p = L.rec.pro, r = L.lvl === 'pro' ? p : L.rec.am; say(`${why ? why + ' ' : ''}You retire from fighting at ${L.age} with a ${L.lvl === 'pro' ? 'professional' : 'amateur'} record of ${r.w}-${r.l}.`, 'gold'); L.hap = cl(L.hap - 6); }
  function ribbons() { const p = L.rec.pro, n = p.w + p.l, a = L.rec.am.w + L.rec.am.l, r = []; if (L.belts.length && L.tdefs >= 6) r.push('goat'); if (new Set(L.belts).size > 2) r.push('trip'); if (new Set(L.belts).size > 1) r.push('double'); if (L.belts.length) r.push('champ'); if (p.l === 0 && n >= 10) r.push('undef'); if (!L.belts.length && L.bestRank <= 5) r.push('cont'); if (L.bk.belts) r.push('bkc'); if (L.crepMax >= 82) r.push('boss'); if (L.flags.esc) r.push('esc'); if (L.flags.wing) r.push('wing'); if (L.starW >= 8) r.push('sig'); if (L.made) r.push('king'); if (L.gen >= 3) r.push('dyn'); if (L.ko >= 15) r.push('fin'); if (L.flags.union && L.tr.includes('hero')) r.push('union'); if (L.tr.includes('hero')) r.push('hero'); if (L.tr.includes('villain')) r.push('vill'); if (L.rivw >= 3) r.push('neme'); if (L.gdone.length >= 3) r.push('goals'); if (L.let.length >= 5) r.push('land'); if (L.est && L.est.char > 100000) r.push('gave'); if (L.kids.filter(k => k.ad).length >= 2) r.push('open'); if (worth() >= 2e6) r.push('rich'); if (L.flags.doper || L.flags.fixer) r.push('cheat'); if (n >= 25) r.push('jour'); if (L.jailed) r.push('jail'); if (L.age < 40) r.push('young'); if (L.age >= 95) r.push('old'); if (L.kids.length >= 3) r.push('fam'); if (L.myrs >= 30) r.push('wed'); if (L.topjob) r.push('ceo'); if (Object.keys(L.mv).length >= 18) r.push('book'); if (L.tr.includes('heart')) r.push('heart'); if (L.deg.length) r.push('grad'); if (L.kar >= 88 && !r.includes('cheat')) r.push('saint'); if (n) r.push('pro'); else if (a) r.push('ama'); else r.push('civ'); return r; }
  function die(how) {
    L.dead = how; const E = DP.HM.settleEstate(worth()); L.score = score(); L.rib = ribbons(); say(`You die ${how}, aged ${L.age}.`, 'big'); const h = lives(); h.unshift({ n: `${L.first} ${L.last}`, age: L.age, rec: L.rec, b: L.belts.length, s: L.score, rib: L.rib, gen: L.gen, y: L.yr }); try { localStorage.setItem('mmaLives', JSON.stringify(h.slice(0, 40))); const rb = JSON.parse(localStorage.getItem('mmaLifeRib') || '{}'); L.rib.forEach(x => rb[x] = (rb[x] || 0) + 1); if (!NOS) localStorage.setItem('mmaLifeRib', JSON.stringify(rb)); } catch (e) { } store();
  }
  const playsAs = k => k.age <= 17 && !k.g; // portraits are all men for now, so a daughter's line continues through her child
  function kinLook(P) { // same family look: a different face from the same group
    const look = { skin: P.look.skin, hair: P.look.hair }, M = window.FACES_META; try { const f = { id: P.id, last: P.last, c: P.c, look: { ...P.look } }; drawBust(document.createElement('canvas').getContext('2d'), 8, 8, f); const o = f.look.face; if (o != null && M.eth) { const c = []; for (let j = 0; j < M.n; j++) if (j !== o && M.eth[j] === M.eth[o] && M.tone[j] === M.tone[o]) c.push(j); if (c.length) { look.face = pick(c); look.fv = 2; } } } catch (e) { } return look;
  }
  function heir(i) {
    const P = L, k = P.kids[i], money = Math.max(0, worth()), line = [...P.line, { n: `${P.first} ${P.last}`, rib: P.rib[0], b: P.belts.length }].slice(-8), [share, homes] = P.est ? DP.HM.inherit(P, i) : [Math.round(Math.min(2e6, money * .6) / P.kids.length), []], ps = { peak: P.peak + (k.t || 0), tr: P.tr };
    const base = { c: P.c, last: P.last, yr: P.yr, look: kinLook(P), gen: P.gen + 1, line, parent: ps, trust: share };
    if (playsAs(k)) { create({ ...base, first: k.n, yr: P.yr - k.age }); const dad = person(P.first, P.age, 90); dad.alive = false; L.ppl.dad = dad; L.log[0].l = []; L.big = []; say(`You are ${k.n}, child of ${P.first} ${P.last}.`, 'gold'); L.age = k.age; L.yr = P.yr; L.gym = k.t > 0; if (L.gym) newCoach(1); for (const s of SK) L.sk[s] = 6 + k.age * 1.1 + (k.t || 0) * .5; L.log[0].a = k.age; if (k.age >= 16) L.fam = 6; }
    else { create({ ...base, wc: undefined }); const pr = L.ppl[k.g ? 'mum' : 'dad']; pr.n = k.n; pr.age = Math.max(20, Math.min(45, k.age)); L.log[0].l = []; L.big = []; say(`You are born in ${L.city}, grandchild of the late ${P.first} ${P.last}. The family gym bag is waiting for you.`, 'gold'); }
    DP.HM.heirStart(P, i, homes); store(); return L;
  }

  // ---------- saves ----------
  let NOS = false; const lives = () => { try { return JSON.parse(localStorage.getItem('mmaLives') || '[]'); } catch (e) { return []; } };
  function store() { if (NOS || !L) return; try { localStorage.setItem('mmaLife', JSON.stringify(L)); } catch (e) { } }
  function restore() { try { const x = JSON.parse(localStorage.getItem('mmaLife')); if (x && x.v === 1 && x.sk && x.log) { L = x; DP.patch(x); return x; } } catch (e) { } return null; }

  // ---------- actions (once a year each) ----------
  const ACTS = [
    ['walk', '🌳', 'Long walk', 'Free. Clears the head', 5, 0, 'hap+4 hea+2', ['You walk until your phone dies. Bliss.', 'You find a path you have never seen before.']],
    ['book', '📚', 'Library', 'Gets you better jobs', 6, 0, 'sma+4', ['You read about ancient wrestlers. They were odd men.', 'You finish a very thick book and tell everybody.']],
    ['extra', '🏋️', 'Extra sessions', 'Work on your weakest skill', 10, 0, 'weak+3 dis+2 hap-2', ['You stay an hour late every night.', 'You drill one move four thousand times.'], () => L.gym && !L.ret],
    ['yoga', '🧘', 'Meditate', 'Discipline and calm', 12, 0, 'dis+3 hap+3', ['You sit still for ten minutes. It is harder than sparring.', 'You stop shouting at traffic.']],
    ['doc', '🩺', 'See a doctor', '£600', 18, 600, 'hea+8', ['A full check-up. They find two things and fix both.', 'Clean bill of health, more or less.']],
    ['hol', '🏖️', 'Holiday', '£2,500', 18, 2500, 'hap+12 hea+3 partner+8', ['Two weeks of doing nothing, brilliantly.', 'You get sunburnt in the shape of your vest.']],
    ['party', '🎉', 'Big night out', '£200', 18, 200, 'hap+8 hea-3 dis-3 friend+6', ['You dance on a table. The table does not make it.', 'You wake up with a traffic cone and no memory of it.']],
    ['char', '🤝', 'Volunteer', 'Good for the soul', 14, 0, 'kar+7 hap+3', ['You serve soup and hear forty life stories.', 'You coach kids for free on Sundays.']],
    ['post', '📱', 'Post online', 'Fame, maybe', 14, 0, 'POST', []],
  ];
  function act(id) { const a = ACTS.find(x => x[0] === id); if (L.done[id] || L.money < a[5]) return null; L.done[id] = 1; L.money -= a[5]; let t, f = a[6]; if (f === 'POST') { const r = R(); [t, f] = r < .25 ? ['It blows up. Your phone melts.', 'fam+5 hap+5'] : r < .8 ? ['Forty likes. One is from your mum.', 'fam+1'] : ['It does not go down well. You turn comments off.', 'fam+2 hap-6 kar-2']; } else t = pick(a[7]); const ch = fx(f); if (a[5]) ch.unshift([cash(-a[5]), -1]); say(t); store(); return { txt: t, chips: ch }; }

  // ---------- UI ----------
  const $ = s => document.querySelector(s);
  const chips = l => l && l.length ? `<div class="lf-chips">${l.map(([t, v, r]) => `<i class="${v > 0 ? 'u' : 'd'}">${esc(t)}${typeof v === 'number' && !/[£#]|:|leaves|born|njured|anned|prison|Failed|hit/.test(t) ? ' ' + ((r != null ? r : v) > 0 ? '+' : '') + (r != null ? r : v) : ''}</i>`).join('')}</div>` : '';
  const face = f => `<canvas class="lf-cv" width="224" height="224" data-lff='${esc(JSON.stringify({ id: f.id, last: f.last, c: f.c, look: f.look }))}'></canvas>`;
  function faces() { document.querySelectorAll('#lfm canvas[data-lff]').forEach(c => { try { drawBust(c.getContext('2d'), 224, 224, JSON.parse(c.dataset.lff)); } catch (e) { } }); }
  const kidFace = a => `<div class="lf-kid">${a < 3 ? '👶' : a < 10 ? '🧒' : '👦'}</div>`;
  const stage = () => L.dead ? 'Rest in peace' : L.jail ? 'In prison' : L.ret ? (jobOf() ? jobOf()[1] : 'Retired fighter') : L.champ ? `${WCS[L.wc].name} champion` : L.lvl === 'pro' ? `Pro ${WCS[L.wc].name}, #${L.rank}` : L.lvl === 'am' ? 'Amateur fighter' : L.gym ? 'Training' : L.age < 5 ? 'Baby' : L.age < 18 ? 'School kid' : jobOf() ? jobOf()[1] : 'Unemployed';
  const bar = (n, v, c) => `<div class="lf-b"><span>${n}</span><b>${Math.round(v)}</b><i><u style="width:${cl(v)}%;background:${c}"></u></i></div>`;
  const hue = v => v >= 65 ? '#3ddc84' : v >= 35 ? '#f5c04a' : '#ff4d3d';
  function root() { let o = $('#lfm'); if (!o) { o = document.createElement('div'); o.id = 'lfm'; document.body.appendChild(o); o.addEventListener('click', click); } return o; }
  const offTab = k => (k === 'work' && L.age < 5) || (k === 'own' && L.age < 18) || (k === 'fight' && L.age < 6) || (L.jail && !['life', 'story', 'world'].includes(k));
  function draw() {
    if (L) DP.RL.sync();
    const o = root(), sb0 = o.querySelector('.lf-sb'); if (sb0) { scP = sb0.dataset.p; scY = sb0.scrollTop; } if (!tab) sub = null; o.className = 'on'; if (!L) return menu(); if (L.dead && !card) return grave();
    const rc = L.lvl === 'pro' ? L.rec.pro : L.rec.am, age = L.age, st = age >= 42 ? `style="filter:grayscale(${cl((age - 42) / 45, 0, .85)}) brightness(${1 + cl((age - 42) / 300, 0, .15)})"` : '';
    o.innerHTML = `<aside class="lf-l"><div class="lf-pic" ${st}>${age < 16 ? kidFace(age) : face(L)}<em>${age}</em>${L.champ ? '<s>🏆</s>' : ''}</div><h2>${esc(L.first)} ${esc(L.last)}</h2><p>${esc(stage())}</p>
      ${bar('Happiness', L.hap, hue(L.hap))}${bar('Health', L.hea, hue(L.hea))}${bar('Smarts', L.sma, '#4f8dff')}${bar('Looks', L.loo, '#e58bff')}${L.fam >= 1 ? bar('Fame', L.fam, '#f5c04a') : ''}${L.gym ? bar('Fighter rating', ovr(L), '#ff7a2f') : ''}</aside>
      <main class="lf-m"><header><button data-lf="exit" aria-label="Main menu">‹</button><b${L.money < 0 ? ' class="r"' : ''}>${cash(L.money)}</b>${L.lvl ? `<span>${L.lvl === 'pro' ? 'Pro' : 'Amateur'} ${rc.w}-${rc.l}</span>` : ''}${L.belts.length ? `<span class="g">🏆 ${L.belts.length}</span>` : ''}${L.gen > 1 ? `<span>Generation ${L.gen}</span>` : ''}${L.inj ? `<span class="r">${L.injT ? L.injT.n : 'Injured'}</span>` : ''}${L.ban ? '<span class="r">Banned</span>' : ''}</header><div class="lf-log">${L.log.slice(-40).map(y => `<h4>Age ${y.a}</h4>${y.l.map(([t, k]) => `<p class="${k}">${esc(t)}</p>`).join('') || '<p class="mut">Nothing yet this year.</p>'}`).join('')}</div>
      <nav class="lf-nv">${[['fight', '🥊', L.gym ? 'Fight' : 'Gym'], ['work', age < 18 && !L.job ? '🏫' : '💼', age < 18 && !L.job ? 'School' : 'Career'], ['own', '💷', 'Money'], 0, ['ppl', '❤️', 'People'], ['life', '🌍', L.jail ? 'Prison' : 'Activities'], ['story', '📜', 'Me']].map(z => z ? `<button data-lf="tab" data-k="${z[0]}"${offTab(z[0]) ? ' class="off"' : ''}><i>${z[1]}</i>${z[2]}${z[0] === 'fight' && canFight() ? '<u></u>' : z[0] === 'life' && L.ill.length ? '<u></u>' : ''}</button>` : `<button data-lf="age" class="lf-age"><b>Age</b><span>+1</span></button>`).join('')}</nav></main>
      ${tab ? `<section class="lf-s"><div><header>${sub ? '<button data-lf="back" aria-label="Back">‹</button>' : ''}<h3>${sub ? DP.MN.SUBN(sub) : { fight: 'Fight', train: 'Training', ppl: 'People', life: L.jail ? 'Prison' : 'Activities', work: L.age < 18 && !L.job ? 'School' : 'Career', own: 'Money', world: 'Rankings', story: 'My story' }[tab]}</h3>${!sub && ['fight', 'train', 'world'].includes(tab) && L.gym ? `<div class="lf-hs">${[['fight', 'Fights'], ['train', 'Training'], ['world', 'Rankings']].map(([k, n]) => `<button data-lf="tab" data-k="${k}" class="${tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>` : ''}<b class="${L.money < 0 ? 'r' : ''}">${cash(L.money)}</b><button data-lf="close" aria-label="Close">✕</button></header><div class="lf-sb" data-p="${tab + (sub || '')}">${sub ? DP.MN.page(sub) : TAB[tab]()}</div></div></section>` : ''}${card ? cardH() : ''}`;
    const sb = o.querySelector('.lf-sb'); if (sb && sb.dataset.p === scP) sb.scrollTop = scY; else if (!sb) scP = '';
    const lg = o.querySelector('.lf-log'); lg.scrollTop = lg.scrollHeight; faces();
  }
  const row = (i, t, s, b) => `<div class="lf-row"><i>${i}</i><div><b>${t}</b><span>${s}</span></div>${b || ''}</div>`;
  const btn = (k, t, d = '', c = '') => `<button data-lf="${k}" ${d} class="${c}">${t}</button>`;
  const TAB = {
    fight() {
      if (!L.gym) return `${row('🥋', L.age < 6 ? 'Too young' : 'Join the local gym', L.age > 34 ? 'You are too old to start fighting now. You can still get fit.' : L.age < 6 ? 'You can join from age 6.' : L.age < 16 ? 'Mum and Dad will pay. The earlier you start, the better you get.' : 'Learn to fight. Amateur bouts from 16, professional from 18.', L.age < 6 || L.age > 34 ? '' : btn('join', 'Join', '', 'pri'))}`;
      let h = ''; const am = L.rec.am;
      if (L.lvl !== 'pro' && !L.ret && L.age >= 18) h += row('📈', 'Turn professional', am.w >= 3 ? `Your amateur record is ${am.w}-${am.l}. Real money, real rankings.` : `Win ${3 - am.w} more amateur fight${3 - am.w > 1 ? 's' : ''} first.`, am.w >= 3 ? btn('pro', 'Turn pro', '', 'pri') : '');
      h += DP.injRow(); if (L.inj && !L.hurtok && !L.injT.op && !L.ret) h += row('😬', 'Fight anyway', 'You can compete hurt. You will be slower, and it can get worse.', btn('hurt', 'Risk it')); if (DP.needSign()) h += DP.orgCards(); else if (L.org && L.lvl === 'pro' && !L.ret) h += `<p class="lf-n">Contract: ${esc(DP.oname(L.org.t))}, ${L.org.left} fight${L.org.left > 1 ? 's' : ''} left.${L.rank <= 15 && L.org.t < 4 ? ` The world title is only in ${esc(DP.oname(4))}. See out this contract to move.` : ''}</p>`;
      if (canFight()) h += `<p class="lf-t">${L.champ ? 'Pick a challenger. Your title is on the line.' : L.lvl === 'pro' ? `You are ranked #${L.rank}.${L.rank <= 4 && L.org.t === 4 ? ' You have a title shot.' : ''}` : 'Pick an amateur opponent.'} You can fight ${(L.lvl === 'pro' ? 3 : 4) - L.fights} more time${(L.lvl === 'pro' ? 3 : 4) - L.fights > 1 ? 's' : ''} this year.</p><div class="lf-ops">${offers().map((o, i) => { const d = SK.reduce((s, k) => s + o.sk[k] * SKW[k], 0) - ovr(L); return `<button data-lf="opp" data-i="${i}" class="${o.title ? 'ti' : ''}">${face(o)}<b>${esc(o.first)} ${esc(o.last)}</b><span>${o.title ? (L.champ ? `#${o.rank} · title defence` : 'CHAMPION · title fight') : L.lvl === 'pro' ? '#' + o.rank : 'Amateur'} · ${o.rec}</span><span>${o.rival ? '🔥 Your rival' : DP.h2h(o.id) ? DP.h2h(o.id) : (o.sty[0] === 'a' ? 'An ' : 'A ') + o.sty}</span><em class="${d < -4 ? 'e' : d > 4 ? 'h' : ''}">${d < -4 ? 'You should win' : d > 9 ? 'Very dangerous' : d > 4 ? 'He is favourite' : 'Even fight'}</em>${L.lvl === 'pro' ? `<strong>${cash(purse(o))} + ${cash(purse(o))} to win</strong>` : ''}</button>`; }).join('')}</div>`;
      else if (whyNo()) h += `<p class="lf-t">${whyNo()}</p>`;
      h += DP.ST.bkTab(); if (L.champ && L.defs >= 3 && L.wc < 7 && !L.ret) h += row('⬆️', `Move up to ${WCS[L.wc + 1].name}`, 'Give up this title and chase a second one. Bigger men, bigger legacy.', btn('up', 'Move up'));
      if (L.lvl && !L.ret && L.age >= 21) h += row('🚪', 'Retire from fighting', L.dmg > 25 ? 'Your doctor thinks this is a very good idea.' : 'You cannot undo this. Your life carries on.', btn('retire', 'Retire')); return h;
    },
    train() { const c = L.ppl.coach; return `<p class="lf-t">What you work on</p><div class="lf-seg">${[['all', 'Everything'], ...SK.map(k => [k, SKN[k]])].map(([k, n]) => btn('focus', n, `data-k="${k}"`, L.focus === k ? 'on' : '')).join('')}</div><p class="lf-t">How hard</p><div class="lf-seg">${['Easy', 'Normal', 'Brutal'].map((n, i) => btn('inten', n, `data-k="${i}"`, L.inten === i ? 'on' : '')).join('')}</div><p class="lf-n">${['Slow progress, kind to your body.', 'Steady progress.', 'Fast progress. Costs health and happiness, and can injure you.'][L.inten]}</p><div class="lf-sk">${SK.map(k => bar(SKN[k], L.sk[k], '#ff7a2f')).join('')}</div>${L.age >= 12 && !L.ret ? DP.moveList() : ''}${L.age >= 18 && !L.ret ? ['Good local coach', 'Top national coach', 'World-class camp'].map((n, i) => row(['🥉', '🥈', '🥇'][i], n, L.ctier === i + 1 ? `Your coach is ${esc(c ? c.n : '')}` : `${cash([1800, 9000, 24000][i])} a year. Faster progress.`, L.ctier === i + 1 ? '' : btn('coach', 'Hire', `data-k="${i + 1}"`))).join('') : ''}`; },
    ppl: () => DP.pplTab(),
    world: () => DP.worldTab(),
    story: () => DP.storyTab(),
    life: () => L.jail ? DP.jailTab() : DP.MN.actTab() || ACTS.filter(a => L.age >= a[4] && (!a[8] || a[8]())).map(a => row(a[1], a[2], a[3], L.done[a[0]] ? '<small>Done this year</small>' : btn('act', 'Do it', `data-k="${a[0]}" ${L.money < a[5] ? 'disabled' : ''}`))).join(''),
    work: () => DP.MN.workHub(),
    own: () => DP.MN.moneyHub(),
    fin() { const y = L.fin; return `${y ? `<p class="lf-t">Last year: ${cash(y.inc + y.a + y.spons)} in${y.spons ? ` (${cash(y.spons)} from sponsors)` : ''}, ${cash(y.cost)} out. Fight pay is extra.</p>` : ''}`; },
    shop() { return `${L.assets.length ? '<p class="lf-t">Things you own</p>' : ''}${L.assets.map((a, i) => { const d = ASSETS.find(x => x[0] === a.id); return row(d[1], d[2], `Worth ${cash(a.val)}`, btn('sell', 'Sell', `data-k="${i}"`)); }).join('')}<p class="lf-t">For sale</p>${ASSETS.filter(d => !L.assets.some(a => a.id === d[0])).map(d => row(d[1], d[2], `${cash(d[3])}${d[0] === 'gymb' ? '. Run it, sign fighters, build champions' : ['flat', 'house', 'villa'].includes(d[0]) ? '. No more rent' : ''}`, btn('buy', NEED[d[0]] && !L.lics.includes(NEED[d[0]]) ? `Needs ${NN[NEED[d[0]]]} licence` : 'Buy', `data-k="${d[0]}" ${L.money < d[3] || (NEED[d[0]] && !L.lics.includes(NEED[d[0]])) ? 'disabled' : ''}`))).join('')}`; },
  };
  function cardH() {
    const c = card, wrap = (h, cls = '') => `<section class="lf-c ${cls}"><div>${h}</div></section>`;
    if (c.t === 'ev') return wrap(`<small>Age ${L.age}</small><p>${esc(c.text)}</p>${c.ch.map((x, i) => btn('pick', esc(fill(x[0])), `data-i="${i}"`)).join('')}`);
    if (c.t === 'res') return wrap(`${c.h ? `<h3>${esc(c.h)}</h3>` : ''}<p>${esc(c.txt)}</p>${chips(c.chips)}${btn('ok', 'Continue', '', 'pri')}`, c.k || '');
    if (c.t === 'sure') return wrap(`<h3>${esc(c.h)}</h3><p>${esc(c.txt)}</p>${btn('yes', esc(c.y), '', 'pri')}${btn('ok', 'Not now')}`);
    const hm = DP.RL.cards(c) || DP.MN.cards(c) || DP.HM.cards(c) || DP.ST.cards(c); if (hm) return wrap(...hm);
    if (c.t === 'per') return wrap(DP.pcard(c.k), 'wide');
    if (c.t === 'goal') return wrap(`<small>Age ${L.age}</small><h3>What do you want from life?</h3>${c.c.map(g => btn('goal', `${DP.D.GOALS[g][0]} ${DP.D.GOALS[g][1]}`, `data-k="${g}"`)).join('')}${btn('ok', 'I will see what happens')}`);
    if (c.t === 'camp') { const o = c.o, top = [...SK].sort((a, b) => o.sk[b] - o.sk[a]); return wrap(`<div class="lf-vs">${face(L)}<b>v</b>${face(o)}</div><h3>${esc(L.last)} v ${esc(o.last)}</h3><p>${o.title ? 'World title fight, 5 rounds. ' : '3 rounds. '}He is strong at ${SKN[top[0]].toLowerCase()} and weak at ${SKN[top[5]].toLowerCase()}.</p><div class="lf-seg c">${[['easy', 'Easy camp'], ['normal', 'Normal camp'], ['hard', 'Brutal camp']].map(([k, n]) => btn('inten2', n, `data-k="${k}"`, (c.k || 'normal') === k ? 'on' : '')).join('')}</div><div class="lf-seg c">${[['', 'No plan'], ['str', 'Box'], ['wre', 'Wrestle'], ['bjj', 'Submit'], ['body', 'Body work'], ['study', 'Study him']].map(([k, n]) => btn('plan', n, `data-k="${k}"`, (c.pl || '') === k ? 'on' : '')).join('')}</div>${DP.RL.campX(c)}<div class="lf-two lf-stk">${btn('ok', 'Back')}${DP.RL.askB(c)}${btn('camp', L.lvl === 'pro' ? 'Weigh in' : 'Fight', '', 'pri')}</div>`, 'wide camp'); }
    if (c.t === 'bout') { const o = B.o, hp = (i, n) => `<div class="lf-hp ${i ? 'b' : ''}"><span>${esc(n)}</span><i><u style="width:${B.H[i]}%"></u></i><i class="w"><u style="width:${B.W[i]}%"></u></i></div>`, tell = B.r > 1 || B.plan === 'study';
      return wrap(`<div class="lf-bt"><div>${face(L)}${hp(0, L.last)}</div><div class="lf-bm"><small>${B.bk ? (B.bk === 'yard' ? 'Behind the laundry' : o.title ? 'Bare-knuckle title' : 'Bare knuckle') : o.title ? 'World title' : L.lvl === 'pro' ? esc(DP.oname(L.org.t)) : 'Amateur bout'}${B.done ? '' : ` · Round ${B.r} of ${B.n}`}</small><h3>${B.done ? 'It is over' : DP.POS[B.pos]}</h3>${B.log.slice(-3).map(([r, t, k, cn]) => `<p class="${cn ? 'cn' : k > 0 ? 'good' : k < 0 ? 'bad' : ''}">${cn ? '' : `<b>R${r}</b> `}${esc(t)}</p>`).join('') || `<p>${B.bk === 'yard' ? 'The others form a circle.' : B.bk ? 'You both touch bare fists.' : 'The cage door shuts.'} What do you do?</p>`}</div><div>${face(o)}${hp(1, o.last)}</div></div>${B.done ? btn('endbout', 'See the result', '', 'pri') : `<div class="lf-tc" style="grid-template-columns:repeat(${(n => n < 7 ? n : Math.ceil(n / 2))(DP.options(B).length)},1fr)">${DP.options(B).map(a => { const v = DP.est(B, a); return btn('tac', `<i>${L.star === a.id && !B.su ? '🌟' : a.ic}</i>${L.star === a.id && !B.su ? esc(L.starN) : a.n}${tell ? `<em class="${v > 5 ? 'e' : v < -5 ? 'h' : ''}">${v > 5 ? 'Good' : v < -5 ? 'Risky' : 'Even'}</em>` : ''}`, `data-k="${a.id}"`, L.star === a.id && !B.su ? 'sp star' : a.req ? 'sp' : ''); }).join('')}</div>${btn('skip', 'Let it play out')}`}`, 'full'); }
    return '';
  }
  function menu() {
    const s = restore(), h = lives(), rb = (() => { try { return JSON.parse(localStorage.getItem('mmaLifeRib') || '{}'); } catch (e) { return {}; } })(), cs = Object.entries(typeof COUNTRY_N !== 'undefined' ? COUNTRY_N : { ENG: 'United Kingdom' });
    root().innerHTML = `<div class="lf-menu"><header><button data-lf="quitall" aria-label="Main menu">‹</button><h1>Legacy</h1><p>One life. Every choice counts.</p></header><div class="lf-g"><section>${s && !s.dead ? `<button class="lf-cont" data-lf="cont"><b>Continue ${esc(s.first)} ${esc(s.last)}</b><span>Age ${s.age}${s.lvl ? ` · ${s.rec[s.lvl].w}-${s.rec[s.lvl].l}` : ''}${s.gen > 1 ? ` · generation ${s.gen}` : ''}</span></button>` : s && s.dead ? `<button class="lf-cont" data-lf="cont"><b>${esc(s.first)} ${esc(s.last)}</b><span>See the end of this life</span></button>` : ''}
      <h3>New life</h3><div class="lf-f"><input id="lfn1" placeholder="First name" maxlength="14" aria-label="First name"><input id="lfn2" placeholder="Last name" maxlength="16" aria-label="Last name"></div><select id="lfc" aria-label="Country">${cs.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select><button class="pri" data-lf="new">Be born</button><p class="mut">Leave the names empty for a random one.</p></section>
      <section><h3>Life ribbons ${Object.keys(rb).length}/${Object.keys(RIB).length}</h3><div class="lf-rb">${Object.entries(RIB).map(([k, [i, n, d]]) => `<button data-lf="rib" data-k="${k}" class="${rb[k] ? '' : 'no'}" aria-label="${n}">${i}</button>`).join('')}</div><p id="lfrd" class="mut">Tap a ribbon to see how to earn it.</p>${h.length ? `<h3>Past lives</h3>${h.slice(0, 8).map(x => `<div class="lf-pl"><i>${(RIB[x.rib[0]] || ['🥊'])[0]}</i><b>${esc(x.n)}</b><span>${x.age} years · ${x.rec.pro.w}-${x.rec.pro.l}${x.b ? ` · ${x.b} title${x.b > 1 ? 's' : ''}` : ''}</span><em>${x.s}</em></div>`).join('')}` : ''}</section></div></div>`;
  }
  function grave() {
    const p = L.rec.pro, slot = freeSlot(), kids = L.kids.map((k, i) => [k, i]);
    root().innerHTML = `<div class="lf-end"><aside><div class="lf-pic" style="filter:grayscale(1)">${L.age < 16 ? kidFace(L.age) : face(L)}</div><h2>${esc(L.first)} ${esc(L.last)}</h2><p>${L.yr - L.age} to ${L.yr}</p><strong>${L.score}</strong><span>legacy score</span></aside><main><small>You died ${esc(L.dead)}, aged ${L.age}</small><h1>${RIB[L.rib[0]][0]} ${RIB[L.rib[0]][1]}</h1><div class="lf-rl">${L.rib.slice(1).map(r => `<span>${RIB[r][0]} ${RIB[r][1]}</span>`).join('')}</div><div class="lf-st">${[['Pro record', `${p.w}-${p.l}`], ['Finishes', L.ko], ['World titles', L.belts.length], ['Defences', L.tdefs || 0], ['Best rank', L.bestRank === 0 ? 'Champion' : L.bestRank < 900 ? '#' + L.bestRank : 'None'], ['Worth', cash(worth())]].map(([a, b]) => `<div><b>${b}</b><span>${a}</span></div>`).join('')}</div><div class="lf-tl">${L.big.slice(-14).map(([a, t]) => `<p><b>${a}</b>${esc(t)}</p>`).join('')}</div>${DP.HM.estH()}${L.line.length ? `<p class="mut">Family line: ${L.line.map(x => esc(x.n) + (x.b ? ' 🏆' : '')).join(', ')}</p>` : ''}</main><nav>${kids.length ? `<h3>Carry on the name</h3>${kids.map(([k, i]) => btn('heir', `${playsAs(k) ? `Play as ${esc(k.n)}<small>Your child, ${k.age}</small>` : `Play as ${esc(k.n)}'s child<small>Your grandchild, from birth</small>`}`, `data-k="${i}"`, 'pri')).join('')}` : '<p class="mut">You had no children, so the family line ends here.</p>'}${slot && L.rec.pro.w >= 5 ? btn('gym', `Open a gym in ${kids.length ? 'the family' : 'your'} name<small>New gym career, extra cash and reputation</small>`) : ''}${btn('again', 'Start a new life')}${btn('quitall', 'Main menu')}</nav></div>`; faces();
  }
  const freeSlot = () => { try { return [1, 2, 3].find(n => !slotInfo(n)) || 0; } catch (e) { return 0; } };
  function openGym() { // hand over to the main game in an empty slot
    const s = freeSlot(), P = L; if (!s) return; close(); titlePanel('new'); $('#tgn').value = `${P.last} MMA`.slice(0, 28); if ($('#tgc')) $('#tgc').value = P.c; startCareer(s); G.money += Math.round(Math.min(35000, Math.max(0, P.money) * .03 + P.belts.length * 6000) / 100) * 100; G.rep = Math.min(20, G.rep + Math.min(12, P.fam / 8)); log(`🧬 ${P.last} MMA opens in memory of ${P.first} ${P.last} (${P.rec.pro.w}-${P.rec.pro.l}).`, 'good'); save(); if (UIH && UIH.render) UIH.render();
  }
  function next() { if (L && L.nameq != null && !L.dead) { const i = L.nameq; L.nameq = null; if (L.kids[i]) { card = DP.HM.nameCard(i); draw(); return; } } card = Q.shift() || null; draw(); }
  const show = (r, h, k) => { card = { t: 'res', txt: r.txt, chips: r.chips, h, k }; draw(); };
  const sfx = (n, ...a) => { try { SFX.on() && SFX[n](...a); } catch (e) { } };
  let lock = 0;
  function click(e) {
    e.stopPropagation(); const b = e.target.closest('[data-lf]'); if (!b) { if (e.target.classList.contains('lf-s')) { tab = null; draw(); } return; } if (b.disabled) return; if (Date.now() < lock) return; lock = Date.now() + 160;
    const k = b.dataset.k, D = {
      quitall: close, exit() { store(); L = null; tab = null; card = null; Q = []; B = null; draw(); }, cont() { L = restore(); tab = null; card = null; Q = []; draw(); },
      new() { const go = () => { create({ first: nn1, last: nn2, c: cc }); store(); draw(); }; const nn1 = $('#lfn1').value.trim(), nn2 = $('#lfn2').value.trim(), cc = $('#lfc').value, s = restore(); if (s && !s.dead && s.age > 5 && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = `Replace ${s.first}? Tap again`; return; } go(); },
      rib() { $('#lfrd').innerHTML = `<b>${RIB[k][1]}</b>. ${RIB[k][2]}.`; }, tab() { if (b.classList.contains('off')) return; tab = k; sub = null; draw(); }, close() { tab = null; draw(); }, back() { sub = null; draw(); },
      age() { if (card) return; tab = null; Q = ageUp(); next(); }, pick() { const c = card, r = choose(c, +b.dataset.i); show(r); }, ok() { next(); }, yes() { const f = card.f; card = null; f(); },
      join() { L.gym = true; newCoach(0); say('You join the local gym. {coach} hands you a skipping rope and says "ten minutes".', 'big'); if (L.flags.spark) fx('dis+4'); store(); tab = null; show({ txt: fill('{coach} hands you a skipping rope and says "ten minutes". You last three. You come back tomorrow.'), chips: [['Gym and training: unlocked', 1]] }); },
      pro() { L.lvl = 'pro'; L.rank = 150; L.off = null; DP.genWorld(); L.org = { t: 0, left: 3, m: 1 }; say('You turn professional. You are ranked #150 in the world.', 'gold'); store(); show({ txt: 'You sign on the dotted line. You are a professional fighter, ranked #150 in the world. 149 to go.', chips: [] }, 'You turn pro', 'gold'); },
      opp() { if (!canFight()) return; card = { t: 'camp', o: offers()[+b.dataset.i] }; draw(); }, camp() { if (!L.lvl) L.lvl = 'am'; if (L.lvl === 'pro') { card = DP.RL.weigh(card); tab = null; return draw(); } B = DP.startBout(card.o, card.k || 'normal', card.pl, purse(card.o)); card = { t: 'bout' }; tab = null; sfx('bell'); draw(); },
      skip() { while (!B.done) DP.beat(B, DP.auto(B)); sfx('bell'); draw(); },
      tac() { if (!B || B.done) return; DP.beat(B, k); sfx(B.done && B.done.how !== 'Decision' ? 'slam' : 'hit', .8); draw(); }, endbout() { const r = B.bk ? DP.ST.settle(B) : settle(B), iv = B.bk ? null : DP.interview(B); store(); if (iv) Q.unshift(iv); B = null; sfx('react', r.win ? 'cheer' : 'boo'); show({ txt: r.head, chips: r.out }, r.win ? (r.kind === 'gold' ? 'Champion!' : 'You win') : 'You lose', r.kind); },
      retire() { card = { t: 'sure', h: 'Retire?', txt: 'You will never fight again. Your life goes on: work, family, and whatever comes next.', y: 'Hang up the gloves', f() { retire(); store(); tab = null; show({ txt: 'You leave your gloves in the middle of the mat. The gym claps you all the way to the door.', chips: [] }, 'Thank you for the fights', 'gold'); } }; draw(); },
      up() { L.wc++; DP.genWorld(); L.champ = false; L.rank = 5; L.defs = 0; L.off = null; say(`You give up your title and move up to ${WCS[L.wc].name}.`, 'gold'); store(); draw(); },
      focus() { L.focus = k; store(); draw(); }, inten() { L.inten = +k; store(); draw(); }, coach() { const o = L.ppl.coach; newCoach(+k); say(`You hire a new coach, ${L.ppl.coach.n}.${o ? ` ${o.n} wishes you luck.` : ''}`); store(); draw(); },
      date() { L.done.date = 1; if (R() < .55 + L.fam / 300) { L.ppl.partner = DP.withNat(person(pick(F1), Math.max(18, L.age + ri(-4, 4)), ri(55, 85))); say(`You meet ${L.ppl.partner.n}. You stay until they put the chairs on the tables.`, 'big'); store(); show({ txt: `You meet ${L.ppl.partner.n}. You talk until they put the chairs on the tables. You are together now.`, chips: fx('hap+10') }); } else { const t = pick(['Three dates. One of them brought their mum.', 'You talk about weight cutting for forty minutes. There is no second date.', 'Nice people. No spark.']); say(t); store(); show({ txt: t, chips: fx('hap-2') }); } },
      baby() { L.done.baby = 1; if (P0().rel < 45) return show({ txt: fill('{partner} says things need to be better between you first.'), chips: [] }); if (R() < (L.age < 38 ? .55 : L.age < 46 ? .35 : .15)) show({ txt: 'Tiny hands, enormous lungs. Everything changes.', chips: fx('baby hap+12 partner+6') }); else show({ txt: 'Not this year. You will try again.', chips: [] }); store(); },
      act() { const r = act(k); if (r) show(r); }, job() { L.done.job = 1; const j = [k, DP.D.JOBS[k][6][0][0]]; if (R() < .82) { L.job = k; L.jl = 0; L.perf = 50; say(`You start work: ${j[1].toLowerCase()}.`); store(); show({ txt: `You got the job. You start on Monday as a ${j[1].toLowerCase()}.`.replace('a off', 'an off'), chips: [] }, 'Hired'); } else { say('You do not get the job.'); store(); show({ txt: 'They "went with someone else". Try again next year.', chips: fx('hap-2') }); } },
      quit() { say(`You quit your job.`); L.job = null; store(); draw(); }, buy() { const d = ASSETS.find(x => x[0] === k); if (L.money < d[3]) return; L.money -= d[3]; L.assets.push({ id: k, val: d[3] }); sfx('cash'); say(`You buy a ${d[2].toLowerCase()}.`.replace('a your', 'your'), 'good'); store(); show({ txt: { gymb: 'You own a gym. The smell is included.', villa: 'You can hear the sea from every room.' }[k] || `${d[1]} It is all yours.`, chips: fx('hap+' + d[5]) }); },
      sell() { const a = L.assets.splice(+k, 1)[0]; if (!a) return; L.money += a.val - DP.RL.freed(a.id); say(`You sell your ${ASSETS.find(x => x[0] === a.id)[2].toLowerCase()} for ${cash(a.val)}.`.replace('your your', 'your')); store(); draw(); },
      heir() { heir(+k); tab = null; card = null; Q = []; draw(); }, gym: openGym, again() { L = null; draw(); },
    };
    const UI = { sub(s) { if (!tab) tab = 'life'; sub = s; draw(); }, card(c) { card = c; draw(); }, show, draw() { store(); draw(); }, clear() { Q = []; tab = null; }, home() { tab = null; }, bout(x) { B = x; card = { t: 'bout' }; tab = null; sfx('bell'); store(); draw(); }, next() { store(); next(); }, cur: () => card, set back(c) { if (c) Q.unshift(c); } }; Object.assign(D, DP.H(b, k, UI), DP.HM.H(b, k, UI), DP.ST.H(b, k, UI), DP.MN.H(b, k, UI), DP.RL.H(b, k, UI));
    if (D[b.dataset.lf]) D[b.dataset.lf]();
  }
  const P0 = () => L.ppl.partner || { rel: 0 };
  function open() { window.LIFE_ON = true; L = null; tab = null; card = null; Q = []; draw(); }
  function close() { if (L) store(); L = null; card = null; tab = null; Q = []; B = null; window.LIFE_ON = false; const o = $('#lfm'); if (o) { o.className = ''; o.innerHTML = ''; } }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-tm="life"]'); if (b) { e.stopPropagation(); e.preventDefault(); open(); } }, true);
  const ab = window.androidBack; window.androidBack = () => { if (!window.LIFE_ON) return ab ? ab() : false; if (!card && L && tab && sub) { sub = null; draw(); return true; } if (card && (card.t === 'camp' || card.t === 'sure' || card.t === 'per' || card.t === 'let' || card.t === 'date' || card.t === 'move' || card.t === 'pet' || card.t === 'crime' || card.t === 'bk' || card.t === 'star' || card.t === 'will' || card.t === 'name' || card.t === 'goal' || card.t === 'res')) next(); else if (card) return true; else if (tab) { tab = null; draw(); } else if (L) { store(); L = null; draw(); } else close(); return true; };
  let tries = 0; const iv = setInterval(() => { if (window.LIFE_ON) faces(); if (++tries > 12) clearInterval(iv); }, 900);

  DP = window.LIFE_DEEP({ get L() { return L; }, R, ri, pick, cl, gs, cash, esc, say, fx, person, nm, ovr, SK, SKN, SKW, F1, row, btn, bar, hue, rankOvr, face, fill, CITY, worth, purse: o => purse(o), other: o => o.title ? wo(ri(2, 6)) : wo((o.rank || 20) + 1), newCoach: () => newCoach(L.ctier), shop: () => TAB.shop(), finLine: () => TAB.fin() });

  // headless access for balance checks
  window.LEGACY_MODE = { open, close, DP, sim(policy) { NOS = true; const keep = L, sv = localStorage.getItem('mmaLives'); create({ c: pick(Object.keys(COUNTRY_N)) }); while (!L.dead) { policy(L, { canFight, offers, ovr, purse, settle, newCoach, act, retire, person, DP, startPro() { L.lvl = 'pro'; L.rank = 150; L.off = null; DP.genWorld(); L.org = { t: 0, left: 3, m: 1 }; } }); if (L.dead) break; for (const e of ageUp()) e.t === 'goal' ? (L.goal = e.c[0]) : e.t === 'exam' ? 0 : e.t === 'court' ? DP.ST.sentence(Math.ceil(e.y / 2)) : choose(e, Math.floor(R() * e.ch.length)); } const r = L; L = keep; NOS = false; if (sv == null) localStorage.removeItem('mmaLives'); else localStorage.setItem('mmaLives', sv); return r; } };
})();
