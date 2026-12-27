// ===== Career systems: manual training, body types, coaches w/ stars, scouts, member call-ups, bare knuckle =====
const starsOf = q => q < 40 ? 1 : q < 55 ? 2 : q < 68 ? 3 : q < 80 ? 4 : 5;
const COACH_STYLES = {
  head: [['MMA Tactician', { iq: .2 }], ['Defensive Specialist', { def: .2 }], ['All-Rounder', { str: .07, grp: .07, wre: .07 }]],
  striking: [['Boxing', { str: .2, spd: .15 }], ['Muay Thai', { str: .1, pow: .2 }], ['Kickboxing', { str: .2, def: .1 }]],
  bjj: [['Gi Jiu-Jitsu', { grp: .2 }], ['No-Gi / Catch', { grp: .15, wre: .1 }], ['Judo', { wre: .15, grp: .1 }]],
  wrestling: [['Freestyle', { wre: .2 }], ['Greco-Roman', { wre: .15, pow: .1 }], ['Folkstyle', { wre: .15, car: .1 }]],
  sc: [['Powerlifting', { pow: .25 }], ['Endurance', { car: .25 }], ['Athletic Performance', { spd: .15, car: .1 }]],
};
const STAR_WAGE = [0, 120, 260, 480, 850, 1600];
genCoach = function (roleId) {
  const nm = genName();
  const q = clamp(Math.round(30 + G.rep * .4 + gauss() * 14 + R() * 10), 22, 97), st = starsOf(q);
  const [sty, aff] = pick(COACH_STYLES[roleId] || [['General', {}]]);
  const wage = Math.round(STAR_WAGE[st] * rf(.85, 1.2) / 10) * 10;
  return { id: 'c' + (G.nextId++), role: roleId, name: `${nm.first} ${nm.last}`, q, st, style: sty, sty: aff, wage, hire: Math.round(wage * rf(3, 6) / 50) * 50 };
};

// ---- Scouts ----
const SCOUT_TYPES = {
  gyms: { n: 'Local gyms', d: 'Visits boxing, wrestling & BJJ clubs' },
  shows: { n: 'Amateur shows', d: 'Works the smoker & amateur circuit' },
  youth: { n: 'Youth clubs', d: 'Finds kids 12-17 (needs Youth Academy)' },
  abroad: { n: 'Overseas', d: 'Finds better, pricier talent abroad (needs Scouting Office L2)' },
};
const SCOUT_WAGE = [0, 90, 180, 320, 520, 850];
const worldScout = () => facLvl('scout') >= 2; // new gyms recruit locally; an upgraded scouting office opens the world
const WHERE = {
  gyms: ['at a boxing club in the city', 'rolling at a local BJJ academy', 'at a college wrestling room', 'sparring at a kickboxing gym', 'hitting pads at a leisure centre'],
  shows: ['after a big win at a smoker show', 'on an amateur card last weekend', 'losing a close one on an amateur show — but impressive', 'at an interclub event'],
  youth: ['at a youth wrestling tournament', 'at a schools boxing night', 'at a kids BJJ open'],
  abroad: ['at a camp in Thailand', 'at a wrestling club in Dagestan', 'at a BJJ academy in Rio', 'on a regional card in Poland', 'at a gym in Dublin'],
};
function genScout() {
  const nm = genName(), st = clamp(Math.round(1 + R() * 2 + G.rep / 35 + gauss() * .6), 1, 5);
  const type = pick(Object.keys(SCOUT_TYPES).filter(k => k !== 'abroad' || worldScout())), wage = Math.round(SCOUT_WAGE[st] * rf(.85, 1.2) / 10) * 10;
  return { id: 's' + (G.nextId++), name: `${nm.first} ${nm.last}`, st, type, wage, hire: Math.round(wage * rf(2, 4) / 50) * 50 };
}
const maxScouts = () => 1 + facLvl('scout');
function hireScout(id) {
  const s = G.scoutPool.find(x => x.id === id); if (!s) return 'Gone';
  if (G.scouts.length >= maxScouts()) return 'No room — upgrade the Scouting Office';
  if (G.money < s.hire) return 'Not enough money';
  G.money -= s.hire; G.scouts.push(s); G.scoutPool = G.scoutPool.filter(x => x !== s);
  log(`🔎 Hired scout ${s.name} (${s.st}★, ${SCOUT_TYPES[s.type].n}).`, 'good'); save();
}
function fireScout(id) { const s = G.scouts.find(x => x.id === id); if (!s) return; G.scouts = G.scouts.filter(x => x !== s); G.money -= s.wage * 2; log(`${s.name} was let go.`, 'info'); save(); }
function capOvr(f, mx) { const o = ovr(f); if (o > mx) { const k = mx / o; for (const [a] of ATTRS) f.a[a] = Math.round(f.a[a] * k); } return f; }
function scoutWeek() {
  for (const s of G.scouts) {
    if (R() > .14 + s.st * .06) continue;
    const yth = s.type === 'youth' && facLvl('youth') > 0, abr = s.type === 'abroad' && worldScout();
    const f = capOvr(genFighter({ age: yth ? ri(12, 17) : s.type === 'shows' ? ri(17, 26) : ri(17, 30), quality: clamp(.08 + s.st * .09 + gauss() * .13 + (abr ? .08 : 0), 0, 1), local: !abr }), 58);
    const noise = [16, 12, 8, 5, 2][s.st - 1];
    f.scoutPot = clamp(Math.round(potOvr(f) + gauss() * noise), Math.min(98, ovr(f) + 1), 99); f.scoutErr = noise;
    const ask = Math.round(signCost(f).fee * rf(.8, 1.3) * (abr ? 1.4 : 1) / 50) * 50;
    G.leads.push({ id: 'l' + G.nextId++, f, ask, where: pick(WHERE[yth ? 'youth' : s.type === 'youth' || (s.type === 'abroad' && !abr) ? 'gyms' : s.type]), by: s.name, exp: 5 });
    log(`🔎 ${s.name} spotted ${fname(f)} ${G.leads[G.leads.length - 1].where}.`, 'good');
  }
  G.leads = G.leads.filter(l => --l.exp > 0);
}
function approachLead(id, mult) {
  const l = G.leads.find(x => x.id === id); if (!l) return 'Gone';
  if (G.fighters.length >= rosterCap()) return 'Roster full — upgrade Gym Size';
  const cost = Math.round(l.ask * mult / 50) * 50; if (G.money < cost) return 'Not enough money';
  const ch = clamp(.22 + G.rep / 110 + (mult - 1) * .9 + (age(l.f) < 18 ? .1 : 0) - Math.max(0, ovr(l.f) - 45) / 60, .05, .93);
  G.leads = G.leads.filter(x => x !== l);
  if (R() > ch) { log(`🙅 ${fname(l.f)} turned down your offer.`, 'bad'); save(); return `${l.f.last} said no thanks.`; }
  G.money -= cost; addFighter(l.f, signCost(l.f).stip);
  log(`🤝 ${fname(l.f)} joined the gym (${money(cost)} signing).`, 'good'); save(); return `${l.f.last} is in!`;
}
function addFighter(f, stip) { delete f.scoutPot; delete f.scoutErr; f.contract = { weeks: 104, cut: 20, stip }; f.joined = G.t; G.fighters.push(f); }

// ---- Member call-ups ----
function memberWeek() {
  if (G.fighters.length >= rosterCap() || evHas(e => e.type === 'member')) return;
  if (G.t < 40 || G.t % 40 !== 0 || R() > .5) return;
  const gem = R() < .08;
  const f = capOvr(genFighter({ age: ri(16, 31), quality: gem ? rf(.55, .85) : rf(0, .45), local: true }), 44);
  f.diet = 'basic';
  G.events.push({ type: 'member', f, line: pick(['has been smashing the heavy bag every night', 'tapped two of your amateurs in open mat', 'never misses a class and is getting sharp', 'sparred one of your fighters and held his own', 'is built like a tank and hits hard']) });
}
function memberAnswer(yes) {
  const e = G.events.shift(); if (!e || !yes) { save(); return null; }
  if (G.fighters.length >= rosterCap()) return 'Roster full';
  if (R() < .68) { addFighter(e.f, Math.round(signCost(e.f).stip * .5 / 5) * 5); log(`🥋 Gym member ${fname(e.f)} agreed to start fighting!`, 'good'); save(); return `${e.f.last} is up for it!`; }
  log(`${fname(e.f)} only trains for fitness — not interested in fighting.`, 'info'); save(); return `${e.f.last} isn't interested.`;
}

// ---- Bare knuckle ----
function seekBareKnuckle(f) {
  const p = promoById('bkb');
  if (!eligibleLevel(f, p)) return 'Only 18+ amateurs & semi-pros';
  if (!available(f)) return 'Not available (injured, booked or just fought)';
  if (G.offers.some(o => o.fid === f.id && o.pid === 'bkb')) return 'Already have an offer — check Fight Offers';
  if ((f.bkTry || 0) >= G.t) return 'Already asked around this week';
  f.bkTry = G.t;
  if (R() < .3) return 'Nobody needs an opponent this week';
  fightOffer(f, p); const o = G.offers[G.offers.length - 1]; o.exp = 2; save();
  return 'Found a bare-knuckle fight — check Fight Offers';
}

// ---- Body types ----
function genBody(f) {
  const heavy = ['LHW', 'HW'].includes(f.wc) ? .12 : 0;
  f.body = { mus: clamp(rf(.15, .75) + heavy * .5, .1, .9), fat: clamp(Math.pow(R(), 1.6) * .55 + .04 + heavy, .03, .7) };
}
const bodyW = f => f.body ? 1 + (f.body.mus - .45) * .12 + (f.body.fat - .25) * .22 : 1;
function bodyType(f) {
  const b = f.body; if (!b) return 'Average';
  if (b.fat > .45) return b.mus > .55 ? 'Powerhouse' : 'Heavyset';
  if (b.fat > .32) return b.mus > .55 ? 'Stocky' : 'Soft';
  if (b.mus > .7) return b.fat < .15 ? 'Shredded' : 'Muscular';
  if (f.ape >= 3 && b.mus < .5) return 'Lanky';
  if (b.mus < .28) return 'Skinny';
  return b.mus > .5 ? 'Athletic' : 'Lean';
}
function bodyWeek(f, trained) {
  if (!f.body) genBody(f);
  const b = f.body, ag = age(f);
  const fd = { strength: [.012, -.003], cardio: [.001, -.015], rest: [-.002, .004], film: [-.002, .003] }[trained ? f.focus : 'rest'] || [.004, -.006];
  const dd = { basic: [0, .003], plan: [.001, -.002], nutri: [.002, -.004], elite: [.003, -.006] }[f.diet] || [0, 0];
  b.mus = clamp(b.mus + fd[0] + dd[0] + (ag < 20 ? .003 : 0) - (ag > 32 ? .002 : 0) + gauss() * .002, .1, .95);
  b.fat = clamp(b.fat + fd[1] + dd[1] + (has(f, 'lazy') ? .002 : 0) + gauss() * .002, .03, .7);
  growUpdate(f);
}

// ---- Manual training ----
function trainNow(f) {
  if (f.trained === G.t) return f.restWk === G.t ? 'Resting this week' : 'Already trained this week';
  if (f.inj) return 'Injured — rehab only';
  const before = { ...f.a };
  trainWeek(f); bodyWeek(f, true); f.trained = G.t;
  const gains = ATTRS.map(([k, n]) => [n, f.a[k] - before[k]]).filter(x => x[1] >= .05).sort((a, b) => b[1] - a[1]).slice(0, 3);
  f.lastGain = gains.length ? gains.map(([n, g]) => `+${g.toFixed(1)} ${n}`).join(' · ') : 'No real gains (fatigue, age or at ceiling)';
  save(); return null;
}
function restWeek(f) {
  bodyWeek(f, false);
  f.fatigue = Math.max(0, f.fatigue - 15 - facLvl('ice') * 2);
  if (!f.inj && f.level !== 'youth') f.morale = clamp(f.morale - .5, 0, 100);
}
function restNow(f) { restWeek(f); f.fatigue = Math.max(0, f.fatigue - 8); f.morale = clamp(f.morale + 2, 0, 100); f.trained = G.t; f.restWk = G.t; }
// whoever the player did not train by hand trains on his own focus; the tired ones, and tired men in fight week, rest
function autoTrain() { oneSave(() => { for (const f of untrained()) f.fatigue >= 70 || f.fight && f.fight.wk - G.t <= 1 && f.fatigue > 40 ? restNow(f) : trainNow(f); }); }
const untrained = () => G.fighters.filter(f => !f.inj && f.trained !== G.t);

// ---- Starting picks ----
function genPicks() {
  G.picks = [];
  for (let i = 0; i < 6; i++) G.picks.push(capOvr(genFighter({ age: ri(16, 27), quality: rf(0, .7), local: true }), ri(28, 44)));
}
function choosePick(id) {
  const f = (G.picks || []).find(x => x.id === id); if (!f) return;
  addFighter(f, signCost(f).stip); G.picks = null;
  log(`🥊 ${fname(f)} is the first fighter of ${G.gymName}.`, 'good'); save();
}

function careerWeek() { scoutWeek(); memberWeek(); if (typeof storyWeek === 'function') storyWeek(); if (typeof legacyWeek === 'function') legacyWeek(); if (G.t % 8 === 0) G.scoutPool = [genScout(), genScout(), genScout()]; }
function careerFix() {
  for (const f of [...(G.fighters || []), ...Object.values(G.npc || {})]) if (typeof REAL !== 'undefined' && REAL.has((f.first + ' ' + f.last).toLowerCase())) { const n = genName(); f.first = n.first; f.last = n.last; }
  if (!G.clubRec) { G.clubRec = { w: 0, l: 0, d: 0 }; for (const f of G.fighters || []) for (const b of ['am', 'semi', 'pro', 'bk']) if (f.rec && f.rec[b]) for (const k of ['w', 'l', 'd']) G.clubRec[k] += f.rec[b][k] || 0; }
  if (!G.fac.size) G.fac.size = 3;
  G.scouts = G.scouts || []; G.leads = G.leads || []; G.events = G.events || [];
  if (!G.scoutPool) G.scoutPool = [genScout(), genScout(), genScout()];
  for (const c of [...Object.values(G.coaches), ...G.coachPool]) if (!c.st) c.st = starsOf(c.q);
  for (const f of G.fighters) { if (!f.body) genBody(f); if (!f.tt) f.tt = genTT(f.talent); }
}

// ---- Tiered signature traits (Bronze / Silver / Gold) ----
const TIERS = ['', 'Bronze', 'Silver', 'Gold'];
const TT = {
  workhorse: { n: 'Workhorse', d: t => `Cardio training ${15 * t}% more effective` },
  sniper: { n: 'Sniper', d: t => `Punches & kicks ${[0, 3, 5, 8][t]}% more likely to land` },
  acrobat: { n: 'Acrobat', d: t => `Kicks ${[0, 3, 5, 8][t]}% faster, unlocks spinning attacks` },
  powerhouse: { n: 'Powerhouse', d: t => `Power & strength training ${15 * t}% more effective` },
  student: { n: 'Student of the Game', d: t => `Fight IQ & defense training ${15 * t}% more effective` },
  prodigy: { n: 'Grappling Prodigy', d: t => `BJJ & wrestling training ${15 * t}% more effective` },
  headhunter: { n: 'Headhunter', d: t => `${[0, 10, 20, 30][t]}% more likely to land a knockdown shot` },
  bulldozer: { n: 'Bulldozer', d: t => `Takedowns ${[0, 3, 5, 8][t]}% more likely to succeed` },
  sprawl: { n: 'Sprawl King', d: t => `Opponent takedowns ${[0, 3, 5, 8][t]}% less likely` },
  slick: { n: 'Slick', d: t => `Opponent strikes ${[0, 2, 4, 6][t]}% less likely to land` },
  marathon: { n: 'Marathoner', d: t => `Burns ${[0, 6, 12, 18][t]}% less stamina in fights` },
  bodysnatcher: { n: 'Body Snatcher', d: t => `Body shots drain ${[0, 20, 35, 50][t]}% more stamina` },
  choke: { n: 'Choke Artist', d: t => `Submissions ${[0, 10, 20, 30][t]}% more likely to finish` },
  ironwill: { n: 'Iron Will', d: t => `Recovers ${2 * t} extra health between rounds` },
  blitz: { n: 'Blitz', d: t => `+${3 * t} speed & aggression in round 1` },
  recovery: { n: 'Quick Recovery', d: t => `${10 * t}% less fatigue from training` },
};
function genTT(q = .3) {
  const out = [], n = R() < .3 ? 0 : R() < .65 ? 1 : R() < .9 ? 2 : 3, ks = Object.keys(TT);
  while (out.length < n) { const id = pick(ks); if (out.some(x => x.id === id)) continue; const r = R() + q * .35; out.push({ id, t: r > .95 ? 3 : r > .7 ? 2 : 1 }); }
  return out;
}
const ttT = (f, id) => { const x = (f.tt || []).find(y => y.id === id); return x ? x.t : 0; };
const ttChip = x => `<span class="chip tt t${x.t}" title="${TT[x.id].d(x.t)}">${['', '🥉', '🥈', '🥇'][x.t]} ${TT[x.id].n}</span>`;
const ttList = f => (f.tt || []).map(x => `<div class="ttrow">${ttChip(x)}<span>${TT[x.id].d(x.t)}</span></div>`).join('');
function ttTrainMul(f, k) {
  let m = 1;
  if (k === 'car') m += .15 * ttT(f, 'workhorse');
  if (k === 'pow' || k === 'str') m += .15 * ttT(f, 'powerhouse');
  if (k === 'iq' || k === 'def') m += .15 * ttT(f, 'student');
  if (k === 'grp' || k === 'wre') m += .15 * ttT(f, 'prodigy');
  return m;
}
