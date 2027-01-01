// ===== Legacy: rival gyms, records book, Hall of Fame, year-end awards, gym prestige =====
const RIVAL_GYMS = [
  { n: 'Black Lion Academy', c: '#e8c547' }, { n: 'Northside Combat', c: '#4a8dff' },
  { n: 'Apex Fight Lab', c: '#22c3a6' }, { n: 'Steel City MMA', c: '#b49cff' },
];
const GYM_TIERS = [
  { n: 'Garage Gym', rep: 0, t: 0 }, { n: 'Local Club', rep: 10, t: 0 }, { n: 'Regional Camp', rep: 22, t: 0 },
  { n: 'National Team', rep: 38, t: 1 }, { n: 'Elite Academy', rep: 58, t: 2 }, { n: 'Legendary Gym', rep: 80, t: 4 },
];
function legacyInit() {
  if (!G.gyms) G.gyms = RIVAL_GYMS.map((g, i) => ({ ...g, rep: 8 + i * 4 + Math.round(R() * 6), w: 0, l: 0, yw: 0 }));
  G.recs = G.recs || {}; G.hof = G.hof || []; G.awards = G.awards || []; G.yr = G.yr || { fights: [] };
  if (G.tier == null) G.tier = tierIdx();
}
function tierIdx() { let k = 0; GYM_TIERS.forEach((t, i) => { if (G.rep >= t.rep && (G.titles || 0) >= t.t) k = i; }); return k; }
// every NPC belongs to a rival gym (stable by id)
function gymOf(f) { if (!f || G.fighters.includes(f)) return null; legacyInit(); if (f.gymI != null && G.gyms[f.gymI]) return G.gyms[f.gymI]; let h = 0; for (const ch of String(f.id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return G.gyms[h % G.gyms.length]; }
const secs = res => { const [m, s] = String(res.time || '5:00').split(':').map(Number); return (res.round - 1) * 300 + (m * 60 + s); };
const rec1 = (k, val, name, txt, better) => { const r = G.recs[k]; if (!r || better(val, r.v)) { G.recs[k] = { v: val, name, txt, t: G.t }; return true; } return false; };

// wrap fight results to feed the records book, year stats and rival gyms
if (typeof applyResult === 'function' && !applyResult._lg) {
  const _ar = applyResult;
  applyResult = function (f, res) {
    const fi = f.fight ? { ...f.fight } : null, opp = fi && getF(fi.opp);
    const out = _ar.apply(this, arguments);
    try { if (fi && fi.type !== 'tourney') legacyResult(f, res, fi, opp); } catch (e) { console.error(e); }
    return out;
  };
  applyResult._lg = 1;
}
function legacyResult(f, res, fi, opp) {
  legacyInit();
  const win = res.winner === 0, nm = fname(f), p = promoById(fi.pid), g = gymOf(opp);
  if (g) { if (win) { g.l++; g.rep = Math.max(0, g.rep - .4); } else if (res.winner === 1) { g.w++; g.yw++; g.rep += .5; } }
  G.yr.fights.push({ fid: f.id, n: nm, win, draw: res.winner === -1, m: res.method, s: secs(res), opp: opp ? fname(opp) : '?', title: !!fi.title, p: p ? p.n : '' });
  if (!win) return;
  const tw = allRec(f).w;
  if (/KO/.test(res.method) && rec1('fastKO', secs(res), nm, `${Math.floor(secs(res) / 60)}:${String(secs(res) % 60).padStart(2, '0')} into the fight vs ${opp ? opp.last : '?'} (${p ? p.n : ''})`, (a, b) => a < b)) log(`📕 NEW GYM RECORD: fastest finish — ${nm} in ${secs(res)} seconds!`, 'good');
  if (/Sub/.test(res.method)) rec1('fastSub', secs(res), nm, `${Math.floor(secs(res) / 60)}:${String(secs(res) % 60).padStart(2, '0')} into the fight vs ${opp ? opp.last : '?'}`, (a, b) => a < b);
  if (rec1('streak', f.streak, nm, `${f.streak} wins in a row`, (a, b) => a > b) && f.streak >= 3) log(`📕 GYM RECORD: ${nm} is on a ${f.streak}-fight win streak!`, 'good');
  rec1('wins', tw, nm, `${tw} career wins`, (a, b) => a > b);
  rec1('purse', fi.show + fi.win, nm, money(fi.show + fi.win) + ' purse', (a, b) => a > b);
  { const nb = allBelts(f).length; if (nb) rec1('belts', nb, nm, `${nb} belt${nb > 1 ? 's' : ''}`, (a, b) => a > b); }
  rec1('fans', f.fans || 0, nm, `${Math.round(f.fans || 0).toLocaleString()} fans`, (a, b) => a > b);
}

function legacyWeek() {
  legacyInit();
  // rival gyms drift and win fights of their own
  const busyN = Math.min(6, G.fighters.filter(circuit).length); // rival gyms are just as busy as you on the amateur circuit
  for (const g of G.gyms) { const yw = R() < .25 + busyN * .07 ? 1 : 0; g.yw += yw; g.w += yw; if (R() < .12) g.l++; g.rep = clamp(g.rep + rf(-.15, .25), 0, 100); }
  // prestige
  const ti = tierIdx();
  if (ti > G.tier) { G.tier = ti; const cash = 2000 * ti; G.money += cash; G.events.push({ type: 'legacy', kind: 'tier', tier: ti, cash }); log(`🏛️ Your gym is now ${/^[AEIOU]/.test(GYM_TIERS[ti].n) ? 'an' : 'a'} ${GYM_TIERS[ti].n}! (+${money(cash)})`, 'good'); }
  // bidding war over a top prospect
  const top = (G.recruits || []).filter(r => (r.scoutPot || 0) >= 72 && !r.bid)[0];
  if (top && R() < .12) { top.bid = 1; G.events.push({ type: 'story', key: 'bid', fid: top.id, gym: pick(G.gyms).n }); }
  // year end awards
  if (!window.YEAR && G.t % 52 === 0 && G.yr.fights.length) yearAwards(); // yearbook.js gives them out when the year is really over
}
function yearAwards() {
  const Y = G.yr, year = Math.floor((G.t - 1) / 52) + 1, by = {};
  for (const x of Y.fights) { const b = by[x.fid] = by[x.fid] || { n: x.n, fid: x.fid, w: 0, fin: 0, t: 0 }; if (x.win) { b.w++; if (/KO|Sub/.test(x.m)) b.fin++; if (x.title) b.t++; } }
  const list = Object.values(by).sort((a, b) => (b.w * 3 + b.fin * 2 + b.t * 4) - (a.w * 3 + a.fin * 2 + a.t * 4));
  const aw = [];
  const foty = list[0]; if (foty && foty.w >= 2) { aw.push({ k: 'Fighter of the Year', n: foty.n, d: `${foty.w} wins, ${foty.fin} finishes` }); const f = getF(foty.fid); if (f) { f.hype += 8; f.morale = clamp(f.morale + 15, 0, 100); (f.awards = f.awards || []).push(`Fighter of the Year ${year}`); } }
  const ko = Y.fights.filter(x => x.win && /KO/.test(x.m)).sort((a, b) => a.s - b.s)[0];
  if (ko) { aw.push({ k: 'Knockout of the Year', n: ko.n, d: `${Math.floor(ko.s / 60)}:${String(ko.s % 60).padStart(2, '0')} into the fight vs ${ko.opp}` }); const f = getF(ko.fid); if (f) { f.hype += 4; (f.awards = f.awards || []).push(`Knockout of the Year ${year}`); } }
  const sub = Y.fights.filter(x => x.win && /Sub/.test(x.m)).sort((a, b) => a.s - b.s)[0];
  if (sub) aw.push({ k: 'Submission of the Year', n: sub.n, d: `${Math.floor(sub.s / 60)}:${String(sub.s % 60).padStart(2, '0')} into the fight vs ${sub.opp}` });
  const myW = Y.fights.filter(x => x.win).length, best = [...G.gyms].sort((a, b) => b.yw - a.yw)[0];
  const gymYear = myW >= Math.max(3, best.yw);
  if (gymYear) { aw.push({ k: 'Gym of the Year', n: G.gymName, d: `${myW} wins this year` }); G.rep += 2; G.gymYears = (G.gymYears || 0) + 1; }
  else aw.push({ k: 'Gym of the Year', n: best.n, d: `${best.yw} wins (you had ${myW})`, rival: 1 });
  G.awards.unshift({ year, aw });
  if (aw.length) G.events.push({ type: 'legacy', kind: 'awards', year, aw });
  for (const g of G.gyms) g.yw = 0;
  G.yr = { fights: [] };
}
function enshrine(f) {
  legacyInit();
  const r = allRec(f), pw = f.rec.pro.w;
  if (!(allBelts(f).length || pw >= 8 || r.w >= 15)) return;
  if (G.hof.some(h => h.id === f.id)) return;
  G.hof.unshift({ id: f.id, n: fname(f), nick: f.nick, rec: `${r.w}-${r.l}-${r.d}`, belts: allBelts(f), awards: (f.awards || []).slice(), yr: Math.floor((G.t - 1) / 52) + 1, wc: wcById(f.wc).name });
  log(`🏛️ ${fname(f)} has been inducted into the gym Hall of Fame!`, 'good');
}
if (typeof retireToCoach === 'function' && !retireToCoach._lg) { const _rc = retireToCoach; retireToCoach = function (f) { try { enshrine(f); } catch (e) { console.error(e); } return _rc.apply(this, arguments); }; retireToCoach._lg = 1; }

// bidding war event (uses the story event screen)
if (typeof STORY === 'object') STORY.bid = {
  icon: '💰', title: () => 'Bidding war!', when: () => false,
  text: (f, e) => `${e.gym} is about to sign ${fname(f)}, a prospect your scouts rate very highly. Beat their offer or lose him.`,
  choices: f => [{ t: `Sign him now (+40%: ${money(Math.round(signCost(f).fee * 1.4))})`, d: 'Beat the rival offer' }, { t: 'Walk away', d: 'He signs with the rival gym' }],
  pick(f, i, e) {
    if (i === 0) { const c = signCost(f), fee = Math.round(c.fee * 1.4); if (G.money < fee) { G.recruits = G.recruits.filter(r => r !== f); return `Not enough cash — ${f.last} joins ${e.gym}.`; } if (G.fighters.length >= rosterCap()) return 'Roster full — make room first.'; G.money -= fee - c.fee; const err = signRecruit(f.id); return err || `${f.last} picks your gym over ${e.gym}!`; }
    G.recruits = G.recruits.filter(r => r !== f); return `${f.last} signs with ${e.gym}.`;
  },
};
// story events look up recruits too
if (typeof storyModalData === 'function') {
  const _gf = id => getF(id) || (G.recruits || []).find(r => r.id === id);
  storyModalData = function (e) { const S = STORY[e.key], f = _gf(e.fid) || G.fighters[0]; if (!S || !f) return null; return { S, f, title: S.title(f, e), text: S.text(f, e), choices: S.choices(f, e) }; };
  storyAnswer = function (i) { const e = G.events.shift(); if (!e) return ''; const S = STORY[e.key], f = _gf(e.fid) || G.fighters[0]; const msg = S && f ? S.pick(f, i, e) : ''; save(); return msg; };
}

if (typeof GOALS === 'object') GOALS.push(
  { id: 'hof', n: 'Induct a Hall of Famer', c: () => (G.hof || []).length > 0, cash: 15000, rep: 4 },
  { id: 'goty', n: 'Win Gym of the Year', c: () => (G.gymYears || 0) > 0, cash: 12000, rep: 3 },
  { id: 'cw50', n: '150 club wins', c: () => (G.clubRec || {}).w >= 150, cash: 15000, rep: 3 },
  { id: 'b3', n: 'Hold 3 belts at once', c: () => G.fighters.reduce((s, f) => s + f.belts.length, 0) >= 3, cash: 25000, rep: 5 },
  { id: 'elite', n: 'Become an Elite Academy', c: () => (G.tier || 0) >= 4, cash: 30000, rep: 0 },
  { id: 'legend', n: 'Become a Legendary Gym', c: () => (G.tier || 0) >= 5, cash: 75000, rep: 0 },
);
