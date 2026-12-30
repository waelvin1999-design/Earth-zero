// ===== Career depth: sponsors, fans, bonuses, camps, perks, goals, rivalries =====
const BRANDS = ['Ironclad Nutrition', 'Vortex Energy', 'Apex Apparel', 'Brawl Bros Gloves', 'Kinetic Watches', 'Redline Supplements', 'Northwind Fightwear', 'Titan Fuel', 'Grit Coffee Co.', 'Havoc Headphones', 'Summit Insurance', 'Bulldog Barbers', 'Stonewall Trucks', 'Lionheart Mouthguards', 'Pulse Hydration'];
const PERK_G = { s: 'Striking', w: 'Wrestling and ground', t: 'Toughness', c: 'Big nights and career' };
const PERKS = {
  heavyHands: { n: 'Heavy Hands', d: '+10 power on fight night', c: 8, g: 's' },
  ironLungs: { n: 'Iron Lungs', d: '+14 cardio on fight night', c: 8, g: 't' },
  granite: { n: 'Granite Chin', d: '+14 chin on fight night', c: 10, g: 't' },
  tdMachine: { n: 'Takedown Machine', d: '+5 wrestling on fight night', c: 6, g: 'w' },
  subHunter: { n: 'Submission Hunter', d: 'Submissions 80% more likely to finish', c: 8, g: 'w' },
  counter: { n: 'Counter Striker', d: 'Punishes misses far more often', c: 6, g: 's' },
  killer: { n: 'Killer Instinct', d: 'Much more likely to finish a hurt opponent', c: 8, g: 's' },
  scrambler: { n: 'Scrambler', d: 'Escapes from the bottom more easily', c: 6, g: 'w' },
  gnp: { n: 'Ground & Pound', d: 'Throws more and heavier shots from the top', c: 6, g: 'w' },
  fastStart: { n: 'Fast Starter', d: 'Explodes out of the gate in round 1', c: 4, g: 's' },
  champHeart: { n: 'Heart of a Champion', d: '+4 to everything in title fights', c: 10, g: 'c' },
  jab: { n: 'Long Jab', d: 'Jabs and straight punches land more often', c: 8, g: 's' },
  liver: { n: 'Liver Hunter', d: 'Digs to the body twice as often, hurts more and drains twice the gas', c: 6, g: 's' },
  legs: { n: 'Leg Kicker', d: 'Kicks the legs twice as often, hurts more and slows him down', c: 6, g: 's' },
  brawl: { n: 'Born Brawler', d: 'On the Pressure & brawl plan: hits 6% harder and hardly gets tired', c: 8, g: 's' },
  chain: { n: 'Chain Wrestler', d: 'More takedowns, and a stuffed one costs no extra gas', c: 8, g: 'w' },
  hips: { n: 'Heavy on Top', d: 'Opponents get up far less often', c: 8, g: 'w' },
  guard: { n: 'Dangerous Guard', d: 'Far more dangerous with submissions from his back', c: 6, g: 'w' },
  cage: { n: 'Cage Worker', d: 'Ties up more, wins the clinch more and hits 60% harder there', c: 6, g: 'w' },
  skin: { n: 'Thick Skin', d: 'Takes 8% less from strikes and cuts open half as often', c: 6, g: 't' },
  wind: { n: 'Second Wind', d: 'Gets more gas and health back between rounds', c: 8, g: 't' },
  fresh: { n: 'Fresh Legs', d: 'Training tires him less', c: 6, g: 't', own: 1 },
  late: { n: 'Strong Finisher', d: '+5 striking, power, wrestling and BJJ from round 3', c: 8, g: 'c' },
  crowd: { n: 'Crowd Favourite', d: 'Wins bring 50% more fans and extra hype', c: 6, g: 'c', own: 1 },
};
const CAMP = {
  int: { light: { n: 'Light camp', d: 'Fresher, fewer injuries, −1 all stats' }, normal: { n: 'Normal camp', d: 'Standard preparation' }, hard: { n: 'Hard camp', d: '+2 all stats, more fatigue & injuries' } },
  cut: { safe: { n: 'Safe cut', d: '+4 cardio, −1 power & wrestling' }, normal: { n: 'Normal cut', d: 'Standard weight cut' }, hard: { n: 'Hard cut', d: '+3 power +2 wrestling (size edge), −5 cardio, 12% risk of missing weight' } },
  media: { respectful: { n: 'Respectful', d: '+5 morale, +1 hype' }, confident: { n: 'Confident', d: '+3 hype' }, trash: { n: 'Trash talk', d: '+7 hype, bigger PPV & fans, +2 power −2 defense (emotional)' } },
};
const GOALS = [
  { id: 'amw', n: 'First amateur win', c: () => G.fighters.some(f => f.rec.am.w > 0), cash: 1000, rep: 1 },
  { id: 'r10', n: 'Gym reputation 10', c: () => G.rep >= 10, cash: 1500, rep: 0 },
  { id: 'm100', n: '100 gym members', c: () => G.members >= 100, cash: 2500, rep: 1 },
  { id: 'belt', n: 'Win any title', c: () => G.titles > 0, cash: 3000, rep: 2 },
  { id: 'pro', n: 'Turn a fighter pro', c: () => G.fighters.some(f => f.level === 'pro'), cash: 2000, rep: 1 },
  { id: 'prow', n: 'First professional win', c: () => G.fighters.some(f => f.rec.pro.w > 0), cash: 4000, rep: 2 },
  { id: 'r8', n: 'Roster of 8 fighters', c: () => G.fighters.length >= 8, cash: 3000, rep: 1 },
  { id: 'spons', n: 'Land a sponsorship deal', c: () => G.fighters.some(f => (f.spons || []).length), cash: 1500, rep: 1 },
  { id: 'fac5', n: 'Max out a facility', c: () => FACS.some(fc => facLvl(fc.id) >= (fc.max || 5)), cash: 5000, rep: 2 },
  { id: 'r25', n: 'Gym reputation 25', c: () => G.rep >= 25, cash: 6000, rep: 0 },
  { id: 'fans10', n: 'A fighter with 10K fans', c: () => G.fighters.some(f => (f.fans || 0) >= 10000), cash: 5000, rep: 2 },
  { id: 'ckr', get n() { return promoById('ckr').n + ' champion'; }, c: () => G.fighters.some(f => f.belts.some(b => b.startsWith(promoById('ckr').n))), cash: 10000, rep: 3 },
  { id: 'tfa', get n() { return 'Sign with the ' + promoById('tfa').n; }, c: () => G.fighters.some(f => f.promo && f.promo.id === 'tfa'), cash: 8000, rep: 3 },
  { id: 'bank', n: 'Bank £100,000', c: () => G.money >= 100000, cash: 0, rep: 4 },
  { id: 'r50', n: 'Gym reputation 50', c: () => G.rep >= 50, cash: 12000, rep: 0 },
  { id: 'afc', get n() { return 'Sign with the ' + promoById('afc').n; }, c: () => G.fighters.some(f => f.promo && f.promo.id === 'afc'), cash: 20000, rep: 5 },
  { id: 'def3', n: 'Defend a title 3 times', c: () => G.fighters.some(f => (f.defs || 0) >= 3), cash: 25000, rep: 5 },
  { id: 'fans100', n: 'A fighter with 100K fans', c: () => G.fighters.some(f => (f.fans || 0) >= 100000), cash: 25000, rep: 4 },
  { id: 'afcc', get n() { return promoById('afc').n.toUpperCase() + ' WORLD CHAMPION'; }, c: () => G.fighters.some(f => f.belts.some(b => b.startsWith(promoById('afc').n))), cash: 100000, rep: 10 },
  { id: 'r90', n: 'Legendary gym (rep 90)', c: () => G.rep >= 90, cash: 50000, rep: 0 },
];
// what followers are worth in money: above 2 million every new one buys less, so 50 million do not break the bank (or the game)
const fanV = n => n > 2e6 ? 2e6 * Math.pow(n / 2e6, .3) : n || 0;
// how big a name he is: wins, belts, defences and superfights. His account grows freely up to this size and slower and slower above it. A quiet account counts half
const fanReach = f => f.level === 'pro' ? (m => m > 2.5e7 ? Math.sqrt(m * 2.5e7) : m)(1e6 + ((f.rec.pro && f.rec.pro.w) || 0) * 2e5 + (f.belts || []).length * 3e6 + (f.defs || 0) * 1.2e6 + (f.sfw || 0) * 3e6) * (f.smT && G.t - f.smT <= 4 ? 1 : .5) : f.level === 'semipro' ? 4e5 : 1.5e5;
const fanK = f => { const m = fanReach(f), n = f.fans || 0; return n > m ? Math.pow(m / n, 1.15) : 1; }; // how much of a gain he keeps
// 101 million is the most anybody gets. After that the world moves on: he loses followers every week until he is under 90 million, then he can climb again
const FANMAX = 101e6;
function fanTop(f) { if (f.fw != null && f.fans > f.fw) f.fans = Math.round(f.fw + (f.fans - f.fw) * fanK(f)); f.fw = f.fans; if (!((f.fans || 0) >= FANMAX)) return; f.fw = f.fans = FANMAX; if (f.fpk) return; f.fpk = 1; log(`📱 ${fname(f)} has 101 million followers. Nobody has ever had more. From here he loses some every week.`, 'good'); if (window.HOOK) HOOK.banner('📱', `${f.last}: 101M followers`, 'The most anybody gets', 2); }
{ const _sv = save; save = function () { try { if (G && G.fighters) G.fighters.forEach(fanTop); } catch (e) { console.error(e); } return _sv.apply(this, arguments); }; }
const fansTxt = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1000 ? (n / 1000).toFixed(n >= 1e4 ? 0 : 1) + 'K' : String(Math.round(n || 0));
const champOf = f => f.promo && G.ranks[f.promo.id]?.[f.wc]?.[0] === f.id;

// ---- Sponsorships ----
function sponsorWeek(F) {
  for (const f of G.fighters) {
    f.spons = (f.spons || []).filter(s => {
      s.wk--;
      if (s.wk <= 0) { log(`📄 ${fname(f)}'s ${s.b} deal has ended.`, 'info'); return false; }
      if (s.cl === 'active' && G.t - f.lastFight > 20 && f.lastFight > 0) { log(`💔 ${s.b} dropped ${fname(f)} for inactivity.`, 'bad'); return false; }
      return true;
    });
    for (const s of f.spons) F.sponsors += Math.round(s.pay * f.contract.cut / 100);
    // fans drift
    fanTop(f); f.fans = Math.max(0, Math.round((f.fans || 0) * (f.smT && G.t - f.smT <= 4 ? 1 : .996) + f.hype * (f.level === 'pro' ? 1.5 : .4))); // an account that is quiet for a month loses a few
    if (f.fpk) { f.fans = Math.round(f.fans * (1 - rf(.006, .02))); if (f.fans < 9e7) delete f.fpk; } f.fw = f.fans;
  }
  if (G.gymSp) {
    F.sponsors += G.gymSp.pay; G.gymSp.wk--;
    if (G.gymSp.wk <= 0 || G.rep < G.gymSp.min) { log(`📄 Gym sponsor ${G.gymSp.b} ${G.gymSp.wk <= 0 ? 'deal ended' : 'pulled out — rep too low'}.`, G.gymSp.wk <= 0 ? 'info' : 'bad'); G.gymSp = null; }
  }
}
// ----- Fame levels -----
const FAME = [['Unknown', '#777'], ['Local', '#9fb4c8'], ['Regional', '#4aa3ff'], ['National', '#3fae6b'], ['Star', '#e8c547'], ['Superstar', '#ff6a3c']];
const FAME_AT = [0, 10, 25, 45, 75, 115];
function fameScore(f) { const r = typeof allRec === 'function' ? allRec(f) : { w: 0 }; return (f.hype || 0) + Math.sqrt(f.fans || 0) / 3 + r.w * 1.5 + allBelts(f).length * 12; }
function fameLv(f) { const s = fameScore(f); let k = 0; FAME_AT.forEach((t, i) => { if (s >= t) k = i; });
  // fame is capped by career level: amateurs are at most Regional, semi-pros National; Superstar needs a pro belt or 10+ pro wins
  const pw = (f.rec && f.rec.pro ? f.rec.pro.w : 0), cap = f.level === 'pro' ? (proBelts(f).length || pw >= 10 ? 5 : 4) : f.level === 'semipro' ? 3 : 2;
  return Math.min(k, cap); }
// public image: -100 (hated) .. +100 (loved)
const POP = [[-60, '😈', 'Hated', '#d2453a'], [-20, '👎', 'Disliked', '#e8a53a'], [20, '😐', 'Neutral', '#9a9aa5'], [60, '👍', 'Liked', '#7fd18b'], [101, '😇', 'Loved', '#3fae6b']];
function popOf(f) { const v = f.pop || 0; return POP.find(p => v < p[0]) || POP[4]; }
function popAdj(f, d) { if (f) f.pop = clamp((f.pop || 0) + d, -100, 100); }
function fameTag(f, short) { const k = fameLv(f), p = popOf(f); if (short) return `<span class="fame">${k > 3 ? '★' : '★'.repeat(k) || '·'} ${FAME[k][0]}</span>${/neutral/i.test(p[2]) ? '' : `<span class="fame">${p[1]} ${p[2]}</span>`}`; return `<span class="fame" style="color:${FAME[k][1]};border-color:${FAME[k][1]}55">${'★'.repeat(k) || '·'} ${FAME[k][0]}</span> <span class="fame" style="color:${p[3]};border-color:${p[3]}55" title="Public image">${p[1]} ${p[2]}</span>${G.founder === f.id ? ' <span class="fame" style="color:#e8c547;border-color:#e8c54755">🏛 Founder</span>' : ''}`; }
// sponsors only chase success: 3+ win streak with a real shot at semi-pro (or already semi/pro), or a proven name
function sponsorable(f) {
  if (!f || f.level === 'youth') return false;
  const fl = fameLv(f);
  if ((f.pop || 0) <= -60 && fl < 4) return false; // brands avoid hated fighters unless they're huge
  if (fl >= 3) return true;
  if (f.streak < 3 || fl < 1) return false;
  return f.level !== 'amateur' || amW(f) >= 2;
}
function fameWeek() {
  for (const f of G.fighters) { if (f.pop) f.pop *= .995; const k = fameLv(f); if (f.fameLv == null) { f.fameLv = k; continue; } if (k > f.fameLv) log(`⭐ ${fname(f)}'s fame rises: ${FAME[k][0]}!`, 'good'); f.fameLv = k; }
}
function sponsorOffers() {
  try { fameWeek(); } catch (e) { }
  for (const f of G.fighters) {
    if (!sponsorable(f) || (f.spons || []).length >= 3) continue;
    if (G.offers.some(o => o.type === 'spons' && o.fid === f.id)) continue;
    const pull = f.hype - (f.smh || 0) * .8 + Math.sqrt(fanV(f.fans) * (1 - .9 * (f.smr || 0))) / 8; // sponsors look past followers and hype that only came from posts
    const star = pull >= 40; if (G.t - (f._spT || -99) < (star ? 16 : 3)) continue; // famous men: fewer calls, longer and better deals
    if (pull < 6 || R() > .05 + pull / 500) continue; f._spT = G.t;
    const tierM = f.promo ? .6 + promoById(f.promo.id).tier * .2 : f.level === 'pro' ? .7 : .35;
    const pay = Math.round((15 + Math.pow(pull, 1.45) * 1.1) * tierM * (1 + fameLv(f) * .12) * (1 + Math.max(0, f.pop || 0) / 250) * (star ? 1.3 : 1) / 5) * 5;
    const used = (f.spons || []).map(s => s.b);
    const b = pick(BRANDS.filter(x => !used.includes(x)));
    const cl = pick(['loss', 'active', 'none']);
    G.offers.push({ id: 'o' + G.nextId++, type: 'spons', fid: f.id, b, pay, wins: Math.round(pay * 3 / 50) * 50, weeks: pick(star ? [52, 78, 104] : [26, 39, 52]), cl, exp: 3 });
    log(`🤝 ${b} wants to sponsor ${fname(f)} (${money(pay)}/wk).`, 'good');
  }
  if (!G.gymSp && G.rep >= 20 && !G.offers.some(o => o.type === 'gymsp') && R() < .06) {
    const pay = Math.round(Math.pow(G.rep, 1.7) * .5 / 10) * 10, min = Math.floor(G.rep * .8);
    G.offers.push({ id: 'o' + G.nextId++, type: 'gymsp', b: pick(BRANDS), pay, weeks: 52, min, exp: 4 });
    log(`🏢 A brand wants to sponsor the whole gym (${money(pay)}/wk).`, 'good');
  }
}
const CLAUSE = { loss: 'Void after 2 straight losses', active: 'Must fight every 20 weeks', none: 'No conditions' };

// ---- Champion defenses ----
function defenseOffers() {
  for (const f of G.fighters) {
    if (!champOf(f) || !available(f) || G.offers.some(o => o.fid === f.id && o.type === 'fight')) continue;
    if (G.t - f.lastFight < 8 || R() > .35) continue;
    fightOffer(f, promoById(f.promo.id), true);
    const o = G.offers[G.offers.length - 1]; if (o && o.fid === f.id) { o.exp = 4; o.defense = true; log(`🏆 ${promoById(f.promo.id).n} orders ${fname(f)} to defend his belt.`, 'good'); }
  }
}

// ---- Fight-camp costs ----
const campCost = (f, k) => { const t = promoById(f.fight.pid).tier + 1; return k === 'spar' ? 120 * t : 90 * t; };
function setCamp(f, k, v) {
  if (!f.fight) return;
  const c = f.fight.camp = f.fight.camp || { int: 'normal', media: '' };
  if (k === 'spar' || k === 'scout') {
    if (c[k]) return;
    const cost = campCost(f, k); if (G.money < cost) return 'Not enough cash';
    G.money -= cost; c[k] = 1;
    log(k === 'spar' ? `🥊 Brought in sparring partners for ${fname(f)} (${money(cost)}).` : `🎥 Scouted ${fname(getF(f.fight.opp))}'s tape (${money(cost)}).`, 'info');
  } else c[k] = v;
  save();
}

// ---- Evolution ----
function buyPerk(f, k) {
  const p = PERKS[k]; f.perks = f.perks || [];
  if (f.perks.includes(k) || (f.ep || 0) < p.c) return 'Not enough evolution points';
  f.ep -= p.c; f.perks.push(k); log(`⭐ ${fname(f)} unlocked ${p.n}.`, 'good'); save();
}
function raiseCap(f, k) {
  if ((f.ep || 0) < 3) return 'Need 3 points';
  if (f.pot[k] >= 99) return 'Already maxed';
  f.ep -= 3; f.pot[k] = Math.min(99, f.pot[k] + 3); save();
}

// ---- Negotiation ----
function negotiate(oid) {
  const o = G.offers.find(x => x.id === oid); if (!o || o.neg) return;
  const f = G.fighters.find(x => x.id === o.fid); o.neg = 1;
  if (o.type === 'renew') {
    if (R() < .35 + f.morale / 200) { o.stip = Math.round(o.stip * .85 / 5) * 5; o.cut = Math.min(30, o.cut + 3); return `${f.last} accepts slightly worse terms.`; }
    if (R() < .3) { f.morale -= 8; return `${f.last} is insulted — his terms stand.`; }
    return `${f.last} won't budge.`;
  }
  if (o.type === 'spons' || o.type === 'gymsp') {
    if (R() < .5) { o.pay = Math.round(o.pay * 1.2 / 5) * 5; return 'They raised the offer 20%!'; }
    if (R() < .35) { G.offers = G.offers.filter(x => x !== o); return 'They walked away from the table.'; }
    return 'Final offer — take it or leave it.';
  }
  const ch = .4 + ((f && f.hype) || 0) / 200 + G.rep / 300;
  if (R() < ch) { o.show = Math.round(o.show * 1.18 / 50) * 50; o.win = Math.round(o.win * 1.18 / 50) * 50; return 'Promoter agreed to +18% purse!'; }
  if (R() < .35) { G.offers = G.offers.filter(x => x !== o); return 'Promoter pulled the offer!'; }
  return 'Promoter holds firm.';
}

// ---- Injury surgery ----
function surgeryOffer(f, wk) {
  if (wk < 6 || !G.fighters.includes(f)) return;
  const cost = Math.round(wk * (f.level === 'pro' ? 450 : 220) / 50) * 50;
  G.offers = G.offers.filter(o => !(o.type === 'surgery' && o.fid === f.id));
  G.offers.push({ id: 'o' + G.nextId++, type: 'surgery', fid: f.id, cost, save: Math.round(wk * .4), exp: 2 });
}

// ---- Retired legends become coaches ----
function retireToCoach(f) {
  const o = Math.round((ovr(f) + Math.max(ovr(f), ...(f.ah || []).map(r => r[1] || 0))) / 2); if (o < 60 || !G.coachPool) return; // half what he is now, half his best years
  const a = f.a, best = [['striking', a.str + a.pow * .5], ['bjj', a.grp * 1.3], ['wrestling', a.wre * 1.3], ['sc', a.car + a.pow * .3], ['head', a.iq * 1.3]].sort((x, y) => y[1] - x[1])[0][0];
  const role = COACH_ROLES.some(r => r.id === best) ? best : COACH_ROLES[0].id;
  const q = clamp(Math.round(o + 5 + f.belts.length * 3), 40, 97);
  G.coachPool.unshift({ id: 'c' + (G.nextId++), role, name: fname(f) + ' (ex-fighter)', q, wage: Math.round((60 + Math.pow(q - 20, 1.75) * .8) / 10) * 10, hire: Math.round(q * q * .25 / 50) * 50 });
  log(`🎓 ${fname(f)} would love to coach at the gym — check Staff.`, 'good');
}

// ---- Goals ----
function checkGoals() {
  G.goals = G.goals || [];
  for (const g of GOALS) if (!G.goals.includes(g.id) && g.c()) {
    G.goals.push(g.id); G.money += g.cash; G.rep = clamp(G.rep + g.rep, 0, 100);
    if (G.weekFin) G.weekFin.other = (G.weekFin.other || 0) + g.cash;
    log(`🎯 Milestone: ${g.n}! ${g.cash ? '+' + money(g.cash) : ''}${g.rep ? ' +' + g.rep + ' rep' : ''}`, 'good');
  }
}

function depthWeek(F) {
  sponsorOffers(); defenseOffers(); checkGoals();
  for (const f of G.fighters) if (f.lingering) { f.lingering--; if (!f.lingering) log(`✅ ${fname(f)}'s old injury no longer bothers him.`, 'good'); }
}

// ---- Accept/decline for new offer types (returns true if handled) ----
function depthAccept(o, f) {
  if (o.type === 'spons') {
    f.spons = f.spons || []; f.spons.push({ b: o.b, pay: o.pay, wins: o.wins, wk: o.weeks, cl: o.cl });
    log(`✍️ ${fname(f)} signed with ${o.b}: ${money(o.pay)}/wk for ${o.weeks} weeks.`, 'good');
  } else if (o.type === 'gymsp') {
    G.gymSp = { b: o.b, pay: o.pay, wk: o.weeks, min: o.min };
    log(`✍️ ${o.b} is now the official gym sponsor (${money(o.pay)}/wk).`, 'good');
  } else if (o.type === 'surgery') {
    if (!f.inj) return true;
    if (G.money < o.cost) { typeof toast === 'function' && toast('Not enough cash'); return 'keep'; }
    G.money -= o.cost; if (G.weekFin) G.weekFin.medical -= o.cost;
    f.inj.wk = Math.max(1, f.inj.wk - o.save);
    log(`🏥 ${fname(f)} had surgery (${money(o.cost)}) — back ${o.save} weeks sooner, no lingering damage.`, 'good');
  } else return false;
  return true;
}
function depthDecline(o, f) {
  if (o.type === 'surgery' && f && R() < .3) { f.lingering = 26; log(`🩹 ${fname(f)} rehabbed naturally, but the injury lingers (−speed for 6 months).`, 'bad'); }
}

// ---- After a fight ----
function depthResult(f, res, fi, p, opp, win, draw, finish) {
  const out = { bonus: [], ppv: 0, ep: 0 };
  const camp = fi.camp || {};
  const tierM = [.2, .4, .7, 1, 2, 4][p.tier] || 1;
  // fans
  let fg = (win ? 300 : 60) * tierM * (finish && win ? 1.8 : 1) * (fi.title ? 2.5 : 1) * (camp.media === 'trash' ? 1.4 : 1) * (has(f, 'showman') ? 1.4 : 1), cf = win && (f.perks || []).includes('crowd');
  if (cf) { fg *= 1.5; f.hype = (f.hype || 0) + 2; }
  if (!win && !draw) fg = -((f.fans || 0) * .04);
  if (win) { fg = (fg + (f.fans || 0) * (cf ? .045 : .03)) * fanK(f); } f.fw = f.fans = Math.max(0, Math.round((f.fans || 0) + fg));
  // media
  if (camp.media === 'respectful') { f.morale = clamp(f.morale + 5, 0, 100); f.hype += 1; }
  if (camp.media === 'confident') f.hype += 3;
  if (camp.media === 'trash') f.hype += win ? 7 : 2;
  // bonuses
  if (p.tier >= 3) {
    const base = [0, 0, 0, 1500, 6000, 40000][p.tier];
    const close = res.method === 'Decision' && (res.dec !== 'Unanimous' || Math.min(...res.hp) < 45) || (finish && res.round >= 3);
    if (close && R() < .45) out.bonus.push(['Fight of the Night', base]);
    if (win && finish && R() < .5) out.bonus.push(['Performance of the Night', base]);
    for (const [, b] of out.bonus) { const c = Math.round(b * f.contract.cut / 100); G.money += c; if (G.weekFin) G.weekFin.purses += c; }
    if (out.bonus.length) log(`💰 ${fname(f)} earned ${out.bonus.map(b => b[0]).join(' + ')} (${money(out.bonus.reduce((s, b) => s + b[1], 0))})!`, 'good');
  }
  // sponsor win bonuses & clauses
  for (const s of f.spons || []) if (win) { const c = Math.round(s.wins * f.contract.cut / 100); G.money += c; if (G.weekFin) G.weekFin.sponsors += c; }
  if (f.streak <= -2) f.spons = (f.spons || []).filter(s => { if (s.cl === 'loss') { log(`💔 ${s.b} dropped ${fname(f)} after two straight losses.`, 'bad'); return false; } return true; });
  // title defense
  if (fi.defense && win) { f.defs = (f.defs || 0) + 1; log(`🏆 ${fname(f)} defends his belt (${f.defs} defence${f.defs > 1 ? 's' : ''}).`, 'good'); }
  // rivalry
  if (opp && !opp.temp) {
    if (!win && !draw) { if (f.rival !== opp.id) log(`🔥 A rivalry is born: ${fname(f)} wants ${fname(opp)} back.`, 'info'); f.rival = opp.id; }
    else if (win && f.rival === opp.id) { f.hype += 6; f.morale = clamp(f.morale + 10, 0, 100); f.fans = Math.round(f.fans * 1.15); f.rival = null; log(`🔥 REVENGE! ${fname(f)} settles the score with ${fname(opp)}.`, 'good'); }
  }
  // evolution points
  out.ep = win ? 2 + (finish ? 1 : 0) + (fi.title ? 2 : 0) : 1;
  f.ep = (f.ep || 0) + out.ep;
  f.hype = clamp(f.hype, 0, 100);
  return out;
}

// ---- purse % negotiation: leverage from fame + hype ----
function negLev(f) { return f ? Math.min(60, 6 + (f.hype || 0) * .45 + Math.sqrt(f.fans || 0) / 12 + G.rep * 1.5 + (champOf && champOf(f) ? 8 : 0)) : 6; }
function negChance(o, f, pct) { const m = negLev(f); return Math.max(.03, Math.min(.95, 1 - (pct - m * .5) / (m * 1.1))); }
function negotiatePct(oid, pct) {
  const o = G.offers.find(x => x.id === oid); if (!o || o.neg) return '';
  const f = G.fighters.find(x => x.id === o.fid); o.neg = 1;
  const up = k => { o.show = Math.round(o.show * k / 50) * 50; o.win = Math.round(o.win * k / 50) * 50; };
  const ch = negChance(o, f, pct), r = R();
  if (r < ch) { up(1 + pct / 100); if (f) f.morale = Math.min(100, f.morale + 3); return `Promoter agreed: +${pct}% purse!`; }
  if (r < ch + (1 - ch) * .5) { const c = Math.max(3, Math.round(pct * (.3 + R() * .3))); up(1 + c / 100); return `Promoter countered at +${c}%. Accept or decline below.`; }
  if (pct > negLev(f) && R() < .5) { G.offers = G.offers.filter(x => x !== o); return 'Promoter laughed and pulled the offer!'; }
  return 'Promoter refused — original offer stands.';
}
