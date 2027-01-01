// ===== Core engine =====
const R = Math.random;
const ri = (a, b) => Math.floor(a + R() * (b - a + 1));
const rf = (a, b) => a + R() * (b - a);
const pick = a => a[Math.floor(R() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const gauss = () => { let u = 0, v = 0; while (!u) u = R(); while (!v) v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const wpick = (items, wf) => { const t = items.reduce((s, i) => s + wf(i), 0); let r = R() * t; for (const i of items) { r -= wf(i); if (r <= 0) return i; } return items[items.length - 1]; };
const cur = () => (typeof G !== 'undefined' && G && CUR[G.country]) || (typeof G !== 'undefined' && G && G.country ? '$' : '£');
const money = n => (n < 0 ? '-' : '') + cur() + Math.abs(Math.round(n)).toLocaleString();
const ft = inch => { const r = Math.round(inch); return `${Math.floor(r / 12)}'${r % 12}"`; };

let G = null; // game state
const now = () => G.t; // absolute week counter
const wcById = id => WCS.find(w => w.id === id);
const promoById = id => id === 'own' && window.LEAGUE ? LEAGUE.promo() : PROMOS.find(p => p.id === id); // 'own': the player's own league, league.js
const facLvl = id => G.fac[id] || 0;
const age = f => Math.floor((G.t - f.born) / 52);
const ovr = f => Math.round(ATTRS.reduce((s, [k]) => s + f.a[k] * OVR_W[k], 0));
const potOvr = f => Math.round(ATTRS.reduce((s, [k]) => s + f.pot[k] * OVR_W[k], 0));
const fname = f => `${f.first} ${f.last}`;
const has = (f, t) => f.traits.includes(t);
const getF = id => G.fighters.find(f => f.id === id) || G.npc[id];
const isMine = id => G.fighters.some(f => f.id === id);
const rec = r => `${r.w}-${r.l}${r.d ? '-' + r.d : ''}`;
const allRec = f => ({ w: f.rec.am.w + f.rec.semi.w + f.rec.pro.w, l: f.rec.am.l + f.rec.semi.l + f.rec.pro.l, d: f.rec.am.d + f.rec.semi.d + f.rec.pro.d });

const wks = n => `${n} week${n === 1 ? '' : 's'}`;
function log(text, type = 'info') { G.log.unshift({ t: G.t, text, type }); if (G.log.length > 120) G.log.length = 120; }

// ---------- Generation ----------
// real, well-known fighters: never generate these exact names
const REAL = new Set(['leon edwards', 'tom aspinall', 'paddy pimblett', 'michael bisping', 'darren till', 'conor mcgregor', 'jon jones', 'daniel cormier', 'israel adesanya', 'alex pereira', 'jose aldo', 'charles oliveira', 'max holloway', 'dustin poirier', 'justin gaethje', 'khabib nurmagomedov', 'islam makhachev', 'kamaru usman', 'colby covington', 'jorge masvidal', 'nate diaz', 'nick diaz', 'stipe miocic', 'francis ngannou', 'ciryl gane', 'tony ferguson', 'georges st-pierre', 'anderson silva', 'chuck liddell', 'randy couture', 'brock lesnar', 'cain velasquez', 'junior dos santos', 'fabricio werdum', 'robert whittaker', 'sean strickland', 'dricus du plessis', 'ilia topuria', 'alexander volkanovski', 'sean omalley', "sean o'malley", 'merab dvalishvili', 'aljamain sterling', 'henry cejudo', 'demetrious johnson', 'tj dillashaw', 'cody garbrandt', 'dominick cruz', 'belal muhammad', 'jack della maddalena', 'gilbert burns', 'leon edwards', 'jan blachowicz', 'jiri prochazka', 'glover teixeira', 'jamahal hill', 'magomed ankalaev', 'khamzat chimaev', 'arman tsarukyan', 'beneil dariush', 'michael chandler', 'eddie alvarez', 'frankie edgar', 'bj penn', 'matt hughes', 'rich franklin', 'forrest griffin', 'dan henderson', 'vitor belfort', 'lyoto machida', 'mauricio rua', 'rashad evans', 'quinton jackson', 'tito ortiz', 'ken shamrock', 'royce gracie', 'mark hunt', 'derrick lewis', 'curtis blaydes', 'tom duquesnoy', 'molly mccann', 'arnold allen', 'muhammad mokaev', 'lerone murphy', 'joe pyfer', 'chris weidman', 'luke rockhold', 'yoel romero', 'paulo costa', 'marvin vettori', 'jared cannonier', 'brandon moreno', 'deiveson figueiredo', 'alexandre pantoja', 'kai kara-france', 'petr yan', 'cory sandhagen', 'umar nurmagomedov', 'movsar evloev', 'yair rodriguez', 'brian ortega', 'calvin kattar', 'josh emmett', 'bryce mitchell', 'diego lopes', 'dan hooker', 'mateusz gamrot', 'renato moicano', 'shavkat rakhmonov', 'ian garry', 'stephen thompson', 'vicente luque', 'neil magny', 'kevin holland', 'sergei pavlovich', 'jailton almeida', 'alexander volkov', 'tai tuivasa']);
function genName(local) {
  for (let k = 0; k < 20; k++) {
    const c = G && G.country && NAMES[G.country] && (local || R() < .5) ? G.country : wpick(Object.keys(COUNTRY_W), k => COUNTRY_W[k]);
    const n = { c, first: pick(NAMES[c].f), last: pick(NAMES[c].l) };
    if (n.first !== n.last && !REAL.has((n.first + ' ' + n.last).toLowerCase()) && (k > 12 || !(G && G.fighters && G.fighters.some(f => f.last === n.last)))) return n; // no two gym-mates share a surname if avoidable
  }
  return { c: 'USA', first: 'Sam', last: 'Doyle' };
}

function wcForWeight(w) { // walking weight -> class he'd cut to (≈8-12% cut)
  const target = w * 0.9;
  for (const c of WCS) if (target <= c.lim) return c.id;
  return 'HW';
}

// opts: {age, quality(0..1), target(ovr for npc), wc}
function genFighter(opts = {}) {
  const nm = genName(opts.local);
  const ag = Math.min(opts.age ?? ri(18, 30), MAXAGE - 1);
  const q = opts.quality ?? 0.4;
  // talent: hidden natural ability, skewed low; quality shifts it
  const talent = clamp(0.12 + q * 0.5 + Math.abs(gauss()) * 0.26 * (R() < .5 ? 1 : -.5) + (R() < .06 ? .25 : 0), 0.03, 1);
  const wc = opts.wc || pick(WCS.slice(0, 7).concat(WCS)).id;
  const W = wcById(wc);
  const adultH = Math.round((W.h + gauss() * 2.2) * 2) / 2;
  const ape = gauss() * 2.2 + 1.5;
  const adultW = Math.round(W.lim * rf(1.06, 1.16) * (wc === 'HW' ? rf(.86, .97) : 1));
  const traits = [];
  const pot = {}, a = {};
  for (const [k] of ATTRS) {
    let cap = 36 + talent * 56 + gauss() * 12;
    pot[k] = cap;
  }
  // body-type influence: long reach -> striking, short & stocky -> wrestling
  pot.str += ape * 0.8; pot.wre -= ape * 0.4;
  for (const [k] of ATTRS) pot[k] = Math.round(clamp(pot[k], 25, 99));
  // current development based on age
  const dev = ag <= 12 ? .28 : ag < 18 ? .28 + (ag - 12) * .045 : ag < 26 ? .55 + (ag - 18) * .04 : .82;
  for (const [k] of ATTRS) a[k] = clamp(Math.round(pot[k] * clamp(dev + gauss() * .13, .18, .98)), 8, pot[k]);
  if (opts.target) { // npc: scale to target ovr
    const cur = ovr({ a });
    const fct = opts.target / Math.max(cur, 1);
    for (const [k] of ATTRS) { a[k] = Math.round(clamp(a[k] * fct + gauss() * 7, 10, 99)); pot[k] = Math.max(pot[k], a[k]); }
  }
  const id = 'f' + (G.nextId++);
  const f = {
    id, first: nm.first, last: nm.last, c: nm.c, nick: R() < .3 ? pick(NICKS) : '',
    born: G.t - ag * 52 - ri(0, 51), adultH, ape: Math.round(ape * 2) / 2, adultW,
    wc, stance: R() < .2 ? 'Southpaw' : 'Orthodox', talent, pot, a, traits,
    level: ag < 16 ? 'youth' : 'amateur',
    rec: { am: { w: 0, l: 0, d: 0 }, semi: { w: 0, l: 0, d: 0 }, pro: { w: 0, l: 0, d: 0 } },
    hist: [], fatigue: 0, morale: 70, inj: null, wear: 0, hype: 0, streak: 0,
    focus: 'balanced', diet: 'basic', plan: 'balanced',
    contract: null, promo: null, fight: null, lastFight: -99, susp: 0, belts: [], promoWins: {},
    look: { skin: skinFor(nm.c), hair: pick(HAIR), shorts: pick(SHORTS), bald: R() < .25, beard: R() < .35 },
  };
  if (opts.target) { // npc fighters have records
    const fights = ri(2, 6) + Math.round((opts.target - 40) / 4);
    const w = Math.round(fights * clamp(.45 + (opts.target - 50) / 80 + gauss() * .1, .3, .95));
    f.level = 'pro'; f.rec.pro = { w: Math.max(w, 1), l: Math.max(fights - w, 0), d: R() < .1 ? 1 : 0 };
    f.hype = clamp(Math.round((opts.target - 45) * 1.4 + gauss() * 8), 0, 100);
  }
  if (opts.target) f.wcLocked = true;
  f.tt = [];
  genBody(f);
  growUpdate(f); if (opts.target) fitClass(f);
  return f;
}

// height & weight follow age for youth
function fitClass(f) { // a stranger who fights in a class can also make its weight
  const lim = wcById(f.wc).lim; if (f.wc !== 'HW' && f.wt > lim * 1.16) { f.adultW = Math.round(f.adultW * lim * 1.13 / f.wt); growUpdate(f); }
}
function growUpdate(f) {
  const ag = age(f);
  const hg = ag >= 18 ? 1 : clamp(.82 + (ag - 12) * .03, .8, 1);
  const wg = ag >= 21 ? 1 : clamp(.58 + (ag - 12) * .047, .55, 1);
  f.h = Math.round(f.adultH * hg * 2) / 2;
  f.reach = Math.round((f.h + f.ape) * 2) / 2;
  f.wt = Math.min(Math.round(wcById('HW').lim * 1.11), Math.round(f.adultW * wg * bodyW(f))); // nothing above heavyweight, so nobody grows too big for it
  const w0 = wcForWeight(f.wt), keep = f.wcLocked || f.promo || (f.belts || []).length, two = !f.tb && WCS.findIndex(w => w.id === f.wc) < WCS.findIndex(w => w.id === w0) - 1; // a man with a belt or a contract stays in his class, unless he is two classes too heavy
  if (keep && !two && !f.wcLocked && w0 !== f.wc && f.wcT !== w0 && G && G.fighters && G.fighters.includes(f)) { f.wcT = w0; log(`⚖️ ${fname(f)} weighs ${f.wt} lb now, enough for ${wcById(w0).name}. He stays at ${wcById(f.wc).name}, unless you change his weight class.`, 'info'); }
  if (!keep || (two && (!f.wcLocked || (G && G.fighters && G.fighters.includes(f))))) { const w = w0; if (w !== f.wc && f.fight && f.fight.type !== 'tourney') f.wcL = 1; else { if (w !== f.wc && G && G.fighters && G.fighters.includes(f) && G.offers) G.offers = G.offers.filter(o => !(o.fid === f.id && o.type === 'fight')); f.wc = w; delete f.wcL; } } // not between signing for a fight and the fight. Offers from his old class go
}

function signCost(f) {
  const o = ovr(f), p = f.talent;
  const ag = age(f);
  const youthDisc = ag < 18 ? .6 : 1;
  const sp = f.scoutPot || 0, fee = Math.round((200 + Math.pow(Math.max(o - 25, 0), 1.9) * 2.2 + p * 700 + Math.pow(Math.max(sp - 55, 0), 1.6) * 5.5) * youthDisc / 50) * 50; // everybody can see that a boy like that is worth more
  const stip = Math.round((ag < 18 ? 25 : 40 + Math.max(o - 35, 0) * 4.5) / 5) * 5;
  return { fee, stip };
}

// ---------- New game ----------
function newGame(gymName, country) {
  G = {
    v: 2, t: 52 * 0 + 1, money: 15000, rep: 5, members: 30, fee: 12, gymName: gymName || 'Iron Will MMA',
    fac: { size: 1, mats: 1, bags: 1 }, coaches: {}, coachPool: [], fighters: [], recruits: [], npc: {}, ranks: {}, belts: {},
    country: country || 'ENG', offers: [], log: [], fin: [], debtWeeks: 0, loan: null, nextId: 1, over: false, lastWeek: null, titles: 0,
  };
  G.t = 52 * 0 + 1; // absolute week; year = floor((t-1)/52)+1
  careerFix(); genPicks();
  // promotions rosters
  for (const p of PROMOS.filter(p => p.roster)) {
    G.ranks[p.id] = {};
    for (const w of WCS) {
      const list = [];
      for (let i = 0; i < 14; i++) {
        const tgt = Math.round(p.opp[1] + (i ? 0 : 3) - (p.opp[1] - p.opp[0]) * (i / 13) + gauss() * (i ? 2 : 1));
        const n = genFighter({ age: ri(22, 35), target: tgt, wc: w.id });
        G.npc[n.id] = n; list.push(n.id);
      }
      G.ranks[p.id][w.id] = list; // index 0 = champion
    }
  }
  refreshRecruits(); refreshCoaches();
  log(`Welcome to ${G.gymName}. Rent is due every week — build the gym, build the fighters.`, 'good');
  save();
}

function refreshRecruits() {
  const sc = facLvl('scout'), yl = facLvl('youth');
  const n = 4 + sc * 2;
  G.recruits = [];
  for (let i = 0; i < n; i++) {
    const youth = yl > 0 && R() < .25 + yl * .12;
    const q = clamp(.15 + G.rep / 160 + sc * .06 + gauss() * .12, 0, 1);
    let f, tries = 0; const cap = 52 + G.rep * .33 + sc * 2; // a small, unknown gym can't attract ready-made stars
    do f = genFighter({ age: youth ? ri(12, 17) : ri(18, 31), quality: q, local: !(typeof worldScout === 'function' && worldScout()) }); while (ovr(f) > cap && ++tries < 8);
    // scouting estimate of potential (noisy)
    const noise = [18, 12, 8, 5, 3][sc];
    f.scoutPot = clamp(Math.round(potOvr(f) + gauss() * noise), Math.min(98, ovr(f) + 1), 99); // nobody reports less than what everybody can see today
    f.scoutErr = noise;
    G.recruits.push(f);
  }
}

function genCoach(roleId) {
  const nm = genName();
  const q = clamp(Math.round(35 + G.rep * .35 + gauss() * 14 + R() * 10), 25, 95);
  return { id: 'c' + (G.nextId++), role: roleId, name: `${nm.first} ${nm.last}`, q, wage: Math.round((60 + Math.pow(q - 20, 1.75) * 1.1) / 10) * 10, hire: Math.round(q * q * .6 / 50) * 50 };
}
// a man who fought for you never leaves: no rival gym gets him, and he waits in the staff room until there is a job (the best three for each job)
const isExF = c => !!c && / \(ex-fighter\)$/.test(c.name || '');
function refreshCoaches() { const old = (G.coachPool || []).filter(isExF); G.coachPool = COACH_ROLES.flatMap(r => [...old.filter(c => c.role === r.id).sort((a, b) => b.q - a.q).slice(0, 3), genCoach(r.id), genCoach(r.id)]); }

// ---------- Training ----------
// ---------- Equipment upgrades (15 per facility, +1% each) & coach perks ----------
const EQ_FACS = ['mats', 'bags', 'cage', 'weights', 'cardio', 'ice', 'sauna', 'medical', 'kitchen'];
const eqLvl = id => (G.eq && G.eq[id]) || 0;
const eqCap = id => { const fc = FACS.find(x => x.id === id); return Math.min(15, Math.ceil(15 * facLvl(id) / (fc.max || 5))); };
const facTop = fc => facLvl(fc.id) >= (fc.max || 5) && fc.top || fc.max || 5; // levels 6 to 8 show up once a room is at 5
const facEf = id => { const l = facLvl(id); return l > 5 ? 5 + (l - 5) * .65 : l; }; // and they give a little less each
const eqCost = id => { const fc = FACS.find(x => x.id === id); return Math.round(Math.max(800, fc.cost[1]) * .4 * Math.pow(1.22, eqLvl(id)) / 100) * 100; };
function upgradeEq(id) {
  if (!EQ_FACS.includes(id)) return 'No equipment for this';
  const n = eqLvl(id); if (n >= 15) return 'Fully equipped';
  if (n >= eqCap(id)) return 'Upgrade the facility first to fit more equipment';
  const c = eqCost(id); if (G.money < c) return 'Not enough money';
  G.money -= c; G.eq = G.eq || {}; G.eq[id] = n + 1;
  log(`🛠️ New equipment for ${FACS.find(x => x.id === id).n} (${n + 1}/15) — ${money(c)}.`, 'good'); save(); return null;
}
const coachSt = id => { const c = G.coaches && G.coaches[id]; return c ? (c.st || starsOf(c.q)) : 0; };
// fight-day perks from coaches (1 star = 1 step)
function coachPerks() { return { dmg: coachSt('striking') * .01, td: coachSt('wrestling') * .02, sub: coachSt('bjj') * .03, rec: coachSt('sc') * 1.5 }; }
function facMul(k) {
  let m = 1 + coachSt('head') * .01;
  for (const fc of FACS) if (fc.aff && fc.aff[k]) m += facEf(fc.id) * 0.09 * fc.aff[k] + eqLvl(fc.id) * .01 * fc.aff[k];
  for (const r of COACH_ROLES) { const c = G.coaches[r.id]; if (c && r.aff[k]) m += (c.q / 100) * 0.45 * r.aff[k]; if (c && c.sty && c.sty[k]) m += (c.q / 100) * .45 * c.sty[k]; }
  return m;
}
function ageMul(f) {
  const ag = age(f);
  let m = ag < 14 ? 1.3 : ag < 18 ? 1.25 : ag < 22 ? 1.12 : ag < 27 ? 1 : ag < 30 ? .7 : ag < 33 ? .4 : .15;
  if (ag >= 27 && ag < 34) m += cv(f, 't_late') * .0075;
  return m;
}
// a body that is still growing holds him back: at 12 he can use less than half of what he may become, at 24 all of it
const GROWN = [.44, .49, .54, .59, .65, .71, .77, .82, .87, .91, .95, .98, 1];
const grownTo = f => { const x = clamp((G.t - f.born) / 52 - 12, 0, 12), i = Math.floor(x); return i >= 12 ? 1 : GROWN[i] + (GROWN[i + 1] - GROWN[i]) * (x - i); };
const canReach = (f, k) => Math.max(f.pot[k] * grownTo(f), Math.min(99, f.pot[k] * grownTo(f) + prestLift()));
const harder = p => clamp((100 - p) / 32, .1, 1); // a high ceiling is hard to push up any further
function trainWeek(f) {
  const ag = age(f);
  if (f.inj) { f.fatigue = Math.max(0, f.fatigue - 20); return; }
  const fo = FOCUS[f.focus] || FOCUS.balanced;
  const diet = DIETS.find(d => d.id === f.diet);
  const cp = f.fight && f.fight.camp ? f.fight.camp.int : 'normal';
  let mul = (cp === 'hard' ? 1.1 : 1) * (typeof persTrain === 'function' ? persTrain(f) : 1) * (typeof prestMul === 'function' ? prestMul() : 1) * ageMul(f) * diet.gain * (1 + facLvl('kitchen') * .02 + eqLvl('kitchen') * .01) * (1 - f.fatigue / 140) * (.75 + f.morale / 280) * (.7 + f.talent * .6);
  mul *= (1 + cv(f, 't_hardWorker') / 100) * cardTrain(f, ag);
  if (f.level !== 'youth') mul *= 1 + clamp((58 - ovr(f)) / 22, 0, .7); // a beginner learns something every week
  for (const [k] of ATTRS) {
    const w = fo.w[k] || 0; if (!w) continue;
    let g = 0.44 * w * mul * facMul(k) * ttTrainMul(f, k);
    g *= 1 + (k === 'wre' ? cv(f, 't_wrestler') : k === 'grp' ? cv(f, 't_bjj') : 0) * .05;
    const room = canReach(f, k) - f.a[k];
    g *= room > 0 ? clamp(room / 11, .12, 1) : .15 / (1 - room * .12); // past potential: tiny gains, never zero
    if (ag < 16 && (k === 'pow' || k === 'chn')) g *= .4; // kids don't build power fast
    f.a[k] = Math.min(99, f.a[k] + g * rf(.6, 1.4));
  }
  // fatigue
  // training builds fatigue; ice baths / sauna / S&C coach / recovery trait cut how much each session adds, plus a small weekly bounce-back
  const cut = Math.min(.6, cv(f, 'fresh') / 100 + facLvl('ice') * .10 + facLvl('sauna') * .05 + (eqLvl('ice') + eqLvl('sauna')) * .01 + coachSt('sc') * .03 + .06 * ttT(f, 'recovery'));
  const recov = 5 + facLvl('ice') + facLvl('sauna') * .5 + diet.rec * .3;
  f.fatigue = clamp(f.fatigue + fo.fat * (1 - cut) - recov + ({ hard: 7 - cv(f, 't_campAnimal'), light: -5 }[cp] || 0) + (f.fight && f.fight.wk - G.t <= 1 ? -8 : 0), 0, 100);
  // injury roll
  let ir = 0.012 * fo.inj * (1 + f.fatigue / 45) * (1 + f.wear / 120);
  ir *= (1 - cv(f, 't_durable') / 100) * (1 - gc('g_safe') / 100);
  ir *= (1 - facEf('medical') * .1) * (1 - eqLvl('medical') * .01);
  if (ag < 16) ir *= .5;
  ir *= { hard: 1.4, light: .6 }[cp] || 1;
  if (R() < ir) injure(f, fo.inj > 1.5 ? 1.3 : 1);
}

function injure(f, sev = 1, forced) {
  const ij = forced || wpick(INJURIES, i => i.p);
  let wk = ri(ij.w[0], ij.w[1]) * sev;
  wk *= (1 - cv(f, 't_fastHealer') / 100) * (1 - gc('g_heal') / 100);
  wk *= 1 - facEf('medical') * .07;
  wk = Math.max(1, Math.round(wk));
  if (f.inj && f.inj.wk >= wk) return;
  f.inj = { n: ij.n, wk };
  f.morale = clamp(f.morale - 8, 0, 100);
  const bill = Math.round(wk * (60 + 40 * (f.level === 'pro' ? 2 : 1)) * (1 - facEf('medical') * .1) * (1 - gc('g_medic') / 100));
  G.money -= bill; if (G.weekFin) G.weekFin.medical = (G.weekFin.medical || 0) - bill;
  log(`🚑 ${fname(f)} suffered ${/(ribs|cuts)$/i.test(ij.n) ? '' : /^[aeiou]/i.test(ij.n) ? 'an ' : 'a '}${ij.n.replace(/^[A-Z](?![A-Z])/, c => c.toLowerCase())}, out ${wk} week${wk === 1 ? '' : 's'} (medical ${money(bill)}).`, 'bad');
  surgeryOffer(f, wk);
  if (f.fight) { log(`${fname(f)} withdraws from his bout vs ${fname(getF(f.fight.opp) || { first: "his", last: "opponent" })}.`, 'bad'); f.fight = null; f.hype = Math.max(0, f.hype - 2); }
}

// a fighter is at his best until 35, then his stats go down a little faster every year. At 45 he has to stop
const PRIME = 35, MAXAGE = 45, toStop = f => Math.max(0, f.born + MAXAGE * 52 - G.t); // weeks until then
function ageing(f, npc) {
  const ag = age(f);
  const pr = PRIME + (!npc && G.bk && G.bk.young ? 4 : 0);
  if (ag > pr) {
    const d = (ag - pr) * 0.018 * (1 - cv(f, 't_late') / 100) * (npc ? 1 : 1 - gc('g_old') / 100) * (f.a.pow - f.a.def > 10 ? 1.3 : f.a.iq > 70 && f.a.def >= f.a.pow ? .8 : 1); // brawlers age faster than technicians
    for (const k of ['spd', 'car', 'chn', 'pow']) f.a[k] = Math.max(10, f.a[k] - d * rf(.5, 1.5) * (k === 'chn' ? 1 + f.wear / 60 : 1));
    for (const k of ['spd', 'car', 'chn']) f.pot[k] = Math.max(f.a[k], f.pot[k] - d * .6);
    for (const k of ['str', 'grp', 'wre', 'def']) f.a[k] = Math.max(10, f.a[k] - d * .35 * rf(.5, 1.5)); // skill goes more slowly than the body, and fight IQ stays
  }
}

// ---------- Weekly economy ----------
function weeklyUpkeep() { return Math.round(FACS.reduce((s, fc) => s + facLvl(fc.id) * fc.up, 0) * (1 - gc('g_upkeep') / 100)); }
const SIZE = [null, { n: 'Lock-up unit', spots: 6, roster: 3, rent: 250 }, { n: 'Small unit', spots: 12, roster: 5, rent: 420 }, { n: 'Warehouse', spots: 20, roster: 8, rent: 700 }, { n: 'Training centre', spots: 32, roster: 12, rent: 1100 }, { n: 'Performance institute', spots: 50, roster: 16, rent: 1800 }];
const gymSize = () => SIZE[facLvl('size') || 1];
const bigC = n => Math.round(n * (1 + Math.max(0, facLvl('size') - 2) * .9) * (1 + ((G.branches || []).length || 0) * .7) / 50) * 50; // a roof, a machine or a coach costs a big gym more
const starC = (n, f) => Math.round(n * (1 + Math.max(0, ovr(f) - 58) / 11) / 50) * 50; // and a star does not learn from just anybody
function memberCap() { return Math.round(gymSize().spots * 8 * (1 + facLvl('amen') * .12 + facLvl('cardio') * .04 + facLvl('bags') * .04) * (1 + (G.rep || 0) / 160) * (1 + gc('g_space') / 100)); } // a famous gym packs more people in (classes, waiting lists)
function memberTarget() {
  const facQ = FACS.reduce((s, fc) => s + facLvl(fc.id), 0);
  const priceMul = Math.pow(12 / G.fee, 1.1);
  return Math.min(memberCap(), Math.round((18 + G.rep * 2.5 + facQ * 4.5 + facLvl('amen') * 10) * 1.6 * priceMul * (1 + gc('g_buzz') / 100)));
}
const rent = () => Math.round(gymSize().rent * (1 - gc('g_rent') / 100));
const facLvlSum = () => Object.keys(G.fac || {}).filter(k => k !== 'size').reduce((s, k) => s + (G.fac[k] || 0), 0);

function advanceWeek() {
  if (G.over) return [];
  // repair any non-numeric values (old saves hit a youth-tournament bug that produced NaN morale)
  const fix = (o, k, d) => { if (typeof o[k] !== 'number' || !isFinite(o[k])) o[k] = d; };
  fix(G, 'money', 0); fix(G, 'rep', 5); fix(G, 'members', 30);
  for (const f of G.fighters) { fix(f, 'morale', 60); fix(f, 'fatigue', 20); fix(f, 'hype', 0); fix(f, 'wear', 0); for (const [k] of ATTRS) { fix(f.pot, k, 50); fix(f.a, k, Math.min(40, f.pot[k])); } }
  G.t++;
  G.weekFin = { members: 0, purses: 0, sponsors: 0, rent: 0, upkeep: 0, staff: 0, stipends: 0, diets: 0, medical: 0, fights: 0, loan: 0, signing: 0, other: 0 };
  const F = G.weekFin;
  // members
  const tgt = memberTarget();
  G.members = Math.max(0, Math.round(G.members + (tgt - G.members) * .07 + gauss() * 1.2));
  F.members = Math.round(G.members * G.fee * (1 + gc('g_fees') / 100));
  F.rent = -rent(); F.upkeep = -weeklyUpkeep();
  F.staff = -Math.round(Object.values(G.coaches).reduce((s, c) => s + c.wage, 0) * (1 - gc('g_wage') / 100));
  for (const f of G.fighters) { F.stipends -= f.contract.stip; F.diets -= DIETS.find(d => d.id === f.diet).cost; }
  // sponsorships for pros
  sponsorWeek(F);
  if (G.loan) { F.loan = -G.loan.pay; G.loan.left--; if (G.loan.left <= 0) { log('Bank loan fully repaid.', 'good'); G.loan = null; } }
  G.money += F.members + F.rent + F.upkeep + F.staff + F.stipends + F.diets + F.sponsors + F.loan;
  { const net = F.members + F.rent + F.upkeep + F.staff + F.stipends + F.diets + F.sponsors + F.loan;
    if (net < 0 && G.money < -net * 12 && G.t - (G._warnCash || -99) >= 8) { G._warnCash = G.t; log(`⚠️ Cash warning: you're losing ${money(-net)}/wk in running costs and have about ${wks(Math.max(0, Math.floor(G.money / -net)))} left. Raise fees, cut staff or get fighters booked.`, 'bad'); }
    if (G.members >= memberCap() * .95 && memberTarget() > memberCap() && G.t - (G._warnCap || -99) >= 26) { G._warnCap = G.t; log(`🏗️ The gym is full (${G.members}/${memberCap()} members) and people are being turned away. A bigger space would bring in more money.`, 'info'); } }

  // fighters
  for (const f of [...G.fighters]) {
    const before = age(f);
    if (f.trained !== G.t - 1) restWeek(f);
    if (f.inj) { f.inj.wk -= 1 + (facLvl('medical') >= 3 && R() < .3 ? 1 : 0); if (f.inj.wk <= 0) { log(`✅ ${fname(f)} is cleared to train fully.`, 'good'); f.inj = null; } }
    if (f.susp > 0) f.susp--;
    ageing(f);
    if (f._ag == null) f._ag = before;
    if (age(f) !== f._ag) { f._ag = age(f); growUpdate(f); onBirthday(f); }
    else if (f.level === 'youth' && age(f) >= 16) onBirthday(f);
    // morale drift
    const idle = G.t - f.lastFight;
    if (idle > 14 && f.level !== 'youth') f.morale -= .6;
    f.morale += (65 + cv(f, 't_sunny') + gc('g_mood') - f.morale) * .03;
    f.morale = clamp(f.morale, 0, 100);
    f.hype = Math.max(0, f.hype - (idle > 20 ? .25 : .05) * (1 - cv(f, 't_loud') / 100));
    // contract
    f.contract.weeks--;
    if (f.contract.weeks === 4) renewalOffer(f);
    if (f.contract.weeks <= 0) { const o = G.offers.find(o => o.type === 'renew' && o.fid === f.id); if (o) { log(`${fname(f)} let his contract expire and left the gym.`, 'bad'); f._bye = 'expire'; releaseFighter(f, true); continue; } else f.contract.weeks = 52; }
    if (f.morale < (f.pers === 'loyal' ? 5 : 12) && R() < .08) { log(`😠 ${fname(f)} is miserable and walked out of the gym.`, 'bad'); f._bye = 'walk'; releaseFighter(f, true); continue; }
    if (f.lastOne ? !f.fight : age(f) >= MAXAGE || f.wear > 95) { // with a fight booked he has that one first
      if (f.fight) { f.lastOne = 1; log(`👋 ${fname(f)} says his next fight is his last.`, 'info'); if (window.HOOK) HOOK.banner('👋', `${f.last}: one last fight`, 'He retires afterwards', 2); }
      else { retireToCoach(f); log(`👋 ${fname(f)} announced his retirement (${rec(allRec(f))}).`, 'info'); f._bye = 'retire'; releaseFighter(f, true); }
    }
  }
  // npc ageing occasionally + promotion churn
  if (G.t % 4 === 0) for (const id in G.npc) ageing(G.npc[id], true);
  churnRankings();
  // rep decay
  if (G.rep > 10) G.rep -= .03;
  // offers
  G.offers = G.offers.filter(o => { o.exp--; return o.exp > 0; });
  titleShots(); genOffers(); depthWeek(F); careerWeek();
  if (G.t % 4 === 0) refreshRecruits();
  if (G.t % 8 === 0) refreshCoaches();
  F.staff -= Math.round(G.scouts.reduce((s, x) => s + x.wage, 0) * (1 - gc('g_wage') / 100));
  G.money -= Math.round(G.scouts.reduce((s, x) => s + x.wage, 0) * (1 - gc('g_wage') / 100));
  // bankruptcy
  if (G.money < 0) { G.debtWeeks++; if (G.debtWeeks === 1) log(`⚠️ You are in the red. ${8 + (G.grace || 0)} weeks in debt and the bank closes the gym.`, 'bad'); if (G.debtWeeks >= 8 + (G.grace || 0)) { G.over = true; log('💀 The bank has foreclosed on the gym. Game over.', 'bad'); } }
  else G.debtWeeks = 0;
  // collect fights due
  for (const f of G.fighters) if (f.inj && f.fight && f.fight.wk <= G.t) { // nobody fights hurt, or while he is at home with his family
    if (f.fight.type === 'tourney') { log(`${fname(f)} has to sit out the ${promoById(f.fight.pid).n}.`, 'bad'); f.fight = null; }
    else { f.fight.wk = G.t + f.inj.wk + 1; const q = getF(f.fight.opp); log(`📅 ${fname(f)} is not ready (${f.inj.n.toLowerCase()}), so the fight with ${q ? q.last : 'his opponent'} moves back ${f.inj.wk + 1} weeks.`, 'info'); } }
  for (const f of G.fighters) if (f.fight && f.fight.type !== 'tourney' && f.fight.opp != null && (!getF(f.fight.opp) || isMine(f.fight.opp))) { const q = getF(f.fight.opp); f.fight = null; log(q ? `📅 ${fname(f)} will not fight his own team-mate ${fname(q)}. That fight is off.` : `📅 ${fname(f)}'s opponent has left the sport. That fight is off.`, 'info'); }
  const due = G.fighters.filter(f => f.fight && f.fight.wk <= G.t);
  // running bills scale with members/facilities; profit is taxed (keeps cash meaningful)
  F.bills = -Math.round(G.members * 2.7 + facLvlSum() * 23); G.money += F.bills;
  { const L = G.lastWeek || {}, pre = Object.values(F).reduce((s, v) => s + (v || 0), 0) + Math.max(0, (L.purses || 0) + (L.ppv || 0) - 2000); if (pre < 0) /* last fight night's money counts too, above a small allowance */ { G.lossC = (G.lossC || 0) - pre; F.tax = 0; } else { const off = Math.min(pre, G.lossC || 0); G.lossC = (G.lossC || 0) - off; const tx = pre - off; F.tax = tx > 150 ? -Math.round((tx - 150) * .25) : 0; } G.money += F.tax; } // 25% tax on profit; losing weeks carry forward and offset later profits
  const net = Object.values(F).reduce((s, v) => s + v, 0);
  G.fin.push({ t: G.t, net, money: G.money }); if (G.fin.length > 104) G.fin.shift();
  G.lastWeek = F;
  save();
  return due;
}

function onBirthday(f) {
  const ag = age(f);
  if (ag > 16 && f.level === 'youth') { f.level = 'amateur'; log(`${fname(f)} is old enough to compete as an amateur.`, 'good'); }
  if (ag === 16 && f.level === 'youth') { f.level = 'amateur'; log(`🎂 ${fname(f)} turned 16 and can now compete as an amateur.`, 'good'); }
  else if (ag === 18) log(`🎂 ${fname(f)} turned 18 — eligible for semi-pro and pro bouts.`, 'good');
}

function renewalOffer(f) {
  const o = ovr(f), h = f.hype;
  const stip = Math.round((40 + Math.max(o - 35, 0) * 6 + h * 8) / 5) * 5;
  const cut = clamp(Math.round(22 - h / 8 - (o - 50) / 8), 8, 25);
  G.offers.push({ id: 'o' + G.nextId++, type: 'renew', fid: f.id, stip, cut, weeks: 104, exp: 4 });
  log(`📝 ${fname(f)}'s contract is expiring. He wants ${money(stip)}/wk and a ${cut}% gym cut.`, 'info');
}

function releaseFighter(f, quiet) {
  G.fighters = G.fighters.filter(x => x !== f);
  G.offers = G.offers.filter(o => o.fid !== f.id);
  if (f.promo) removeFromRanks(f.id);
  if (!quiet) log(`${fname(f)} was released from the gym.`, 'info');
}
function seedIn(f, L) { // a new man on a league's list: placed by skill instead of at the bottom, but never straight into the top three
  const me = ovr(f), floor = (f.rec.pro ? f.rec.pro.w : 0) >= 8 ? 5 : Math.floor(L.length * .55); let at = L.findIndex((id, k) => k >= floor && ovr(getF(id) || { a: {} }) < me); if (at < 0) at = L.length; L.splice(at, 0, f.id);
}
function removeFromRanks(id) { for (const p in G.ranks) for (const w in G.ranks[p]) G.ranks[p][w] = G.ranks[p][w].filter(x => x !== id); }

// ---------- Promotions & rankings ----------
function rankOf(id, pid, wc) { const l = G.ranks[pid]?.[wc]; return l ? l.indexOf(id) : -1; }

function churnRankings() {
  const booked = worldRefs(); // a champion who is about to meet one of yours does not lose his belt before that
  for (const pid in G.ranks) for (const wc in G.ranks[pid]) {
    const L = G.ranks[pid][wc];
    if (R() < .35) { // an npc bout
      const i = ri(1, L.length - 2), j = i + 1;
      const a = getF(L[i]), b = getF(L[j]);
      if (!a || !b || isMine(a.id) || isMine(b.id)) continue;
      const pa = 1 / (1 + Math.exp(-(ovr(a) - ovr(b)) / 6));
      const [win, los] = R() < pa ? [a, b] : [b, a];
      win.rec.pro.w++; los.rec.pro.l++;
      if (win === b) { L[i] = b.id; L[j] = a.id; }
    }
    if (R() < .035) { // title defense
      const c = getF(L[0]), ch = getF(L[1]);
      if (c && ch && !isMine(c.id) && !isMine(ch.id) && !booked.has(String(c.id)) && !booked.has(String(ch.id))) {
        const pa = 1 / (1 + Math.exp(-(ovr(c) - ovr(ch)) / 6));
        if (R() > pa) { L[0] = ch.id; L[1] = c.id; ch.rec.pro.w++; c.rec.pro.l++; log(`📰 ${PROMOS.find(p => p.id === pid).n}: ${fname(ch)} won the ${wcById(wc).name} title!`, 'info'); }
        else { c.rec.pro.w++; ch.rec.pro.l++; }
      }
    }
    if (R() < .015) { // retirement + new blood
      const k = ri(3, L.length - 1); const old = L[k];
      if (!isMine(old)) {
        const p = promoById(pid);
        const n = genFighter({ age: ri(22, 29), target: ri(p.opp[0], p.opp[0] + 8), wc });
        G.npc[n.id] = n; L.splice(k, 1); L.push(n.id); if (typeof worldDrop === 'function') { worldDrop(old, worldRefs()); G.worldN = (G.worldN || 0) + 1; } else delete G.npc[old];
      }
    }
  }
}

function eligibleLevel(f, p) {
  const ag = age(f);
  if (p.lvl === 'youth') return f.level === 'youth' && ag >= 12;
  if (p.lvl === 'amateur') return ag >= 16 && f.level === 'amateur';
  if (p.lvl === 'semipro') return ag >= 18 && f.level === 'semipro';
  if (p.lvl === 'pro') return ag >= 18 && f.level === 'pro';
  if (p.lvl === 'bk') return ag >= 18 && (f.level === 'amateur' || f.level === 'semipro');
  return false;
}
const circuit = f => f.level === 'amateur' || f.level === 'semipro'; // here a man can fight week after week
const restWk = f => circuit(f) ? 1 : 3;
function available(f) { return !f.lastOne && !f.inj && !f.fight && f.susp <= 0 && G.t - f.lastFight >= restWk(f); }

function genOffers() {
  for (const f of G.fighters) {
    if (!available(f)) continue;
    if (G.offers.some(o => o.fid === f.id && o.type === 'fight')) continue;
    for (const p of f.level === 'youth' ? [...PROMOS].sort(() => R() - .5) : PROMOS) {
      if (!eligibleLevel(f, p)) continue;
      if (p.lvl === 'youth' && G.offers.some(o => o.fid === f.id && o.type === 'tourney')) continue; // one junior event at a time
      if (f.promo && (f.promo.id !== p.id || f.promo.fightsLeft <= 0)) continue; // exclusive contract, and no fights on one that is up
      if (p.req && !p.req(f) && !(f.promo && f.promo.id === p.id)) {
        continue;
      }
      if (p.roster && !f.promo) { // contract offers instead
        if (ovr(f) > p.opp[1] + 1 && PROMOS.some(q => q.roster && q.opp[1] > p.opp[1] && (!q.req || q.req(f)))) continue; // too good for this league: the bigger ones are calling
        if (R() < .12 + f.hype / 300 && !G.offers.some(o => o.type === 'contract' && o.fid === f.id && o.pid === p.id)) contractOffer(f, p);
        if (p.tier === 3 && R() < .2) fightOffer(f, p); // one-off regional bouts allowed
        continue;
      }
      const chance = p.lvl === 'youth' ? .12 * (window.JUN ? JUN.events(f) : 1) : p.lvl === 'bk' ? .05 : (p.lvl === 'amateur' || p.lvl === 'semipro' ? .42 : .3) + G.rep / 400 + f.hype / 300 + (p.belt ? Math.min(.3, (f.promoWins[p.id] || 0) * .15) : 0); // promoters ask back men who win for them
      if (R() < chance) fightOffer(f, p);
    }
  }
}

function contractOffer(f, p) {
  const hm = 1 + f.hype / 60 + Math.max(0, ovr(f) - p.opp[0]) / 40;
  const show = Math.round(p.show * hm / 100) * 100, win = Math.round(p.win * hm / 100) * 100;
  G.offers.push({ id: 'o' + G.nextId++, type: 'contract', fid: f.id, pid: p.id, fights: ri(3, 5), show, win, exp: 3 });
  log(`📄 ${p.n} offered ${fname(f)} a contract.`, 'good');
}

function fightOffer(f, p, title) {
  let opp;
  if (p.roster && f.promo && f.promo.id === p.id) {
    const L = G.ranks[p.id][f.wc]; const my = L.indexOf(f.id);
    const met = new Set((f.hist || []).slice(0, 6).map(h => h.opp)), fresh = a => { const b = a.filter(id => !met.has(fname(getF(id) || {}))); return b.length ? b : a; }; // somebody he has not just fought, if there is one
    if (title) opp = getF(L[0] === f.id ? pick(fresh(L.slice(1, 11).filter(id => !isMine(id)))) || L[1] : L[0]);
    else {
      const lo = Math.max(1, my - 4), hi = Math.min(L.length - 1, my === 0 ? 10 : my + 3);
      const cands = fresh(L.slice(lo, hi + 1).filter(id => id !== f.id && !isMine(id)));
      if (f.rival && L.includes(f.rival) && (L.indexOf(f.rival) > 0 || (my <= 10 && f.streak >= 1 + BELT.back(f, f.rival))) && Math.abs(L.indexOf(f.rival) - my) <= (f.callout ? 12 : 6) && R() < (f.callout ? .9 : .4)) cands.splice(0, cands.length, f.rival);
      if (!cands.length) return;
      opp = getF(pick(cands));
    }
    if (!opp || isMine(opp.id)) return; // team-mates do not fight each other, not even an old rival who has joined the gym
  } else {
    // semi-pro is a lottery: anyone from a raw debutant to a seasoned veteran can turn up
    let sk = p.lvl === 'semipro' && R() < .8 ? rf(p.opp[0], p.opp[1] + 1) : ovr(f) + gauss() * 6;
    if (p.lvl === 'amateur' || p.lvl === 'semipro') { let st = 0; for (const h of f.hist || []) { if (h.res === 'W') st++; else if (h.res === 'L' || h.res === 'D') break; } sk += Math.min(9, st * 2); } // matchmakers test unbeaten fighters
    // fighters who outgrow a circuit still meet a spread of opponents (not everyone pinned to the cap)
    if (sk > p.opp[1]) sk = p.opp[1] + 3 - Math.abs(gauss()) * 8; if (sk < p.opp[0]) sk = p.opp[0] + Math.abs(gauss()) * 4; sk = clamp(sk, p.opp[0] - 2, p.opp[1] + 4);
    const oa = p.lvl === 'youth' ? clamp(age(f) + ri(-1, 1), 12, 15) : ri(Math.max(age(f) - 3, p.lvl === 'amateur' ? 16 : 18), age(f) + 6);
    opp = genFighter({ age: oa, target: Math.round(sk), wc: f.wc }); if (opp.wc !== f.wc) { opp.wc = f.wc; opp.wcLocked = true; fitClass(opp); } // a big-boned man can come out one class too heavy
    opp.level = p.lvl === 'bk' ? 'amateur' : p.lvl; const n = ri(0, 4) + p.tier * 2; const w = ri(Math.floor(n * .3), n);
    opp.rec = { am: { w: 0, l: 0, d: 0 }, semi: { w: 0, l: 0, d: 0 }, pro: { w: 0, l: 0, d: 0 } };
    opp.rec[p.lvl === 'pro' ? 'pro' : p.lvl === 'semipro' ? 'semi' : 'am'] = { w, l: n - w, d: 0 };
    opp.hype = p.lvl === 'pro' ? ri(0, 15) : 0;
    G.npc[opp.id] = opp; opp.temp = true;
  }
  const hm = 1 + f.hype / 60;
  const show = f.promo ? f.promo.show : Math.round((p.show || 0) * hm / 50) * 50;
  const win = f.promo ? f.promo.win : Math.round((p.win || 0) * hm / 50) * 50;
  const mult = title ? 2 : 1;
  const rounds = title || p.lvl === 'pro' ? 5 : 3;
  G.offers.push({ id: 'o' + G.nextId++, type: p.lvl === 'youth' ? 'tourney' : 'fight', fid: f.id, pid: p.id, opp: opp.id, wkIn: circuit(f) && p.lvl !== 'youth' ? ri(1, 3) : ri(3, 7), show: show * mult, win: win * mult, title: !!title, defense: !!title && champOf(f), rematch: f.rival === opp.id, rounds, exp: 2 });
  { const o = G.offers[G.offers.length - 1]; if (o && f.rival && o.opp === f.rival) { o.show = Math.round(o.show * 1.25); o.grudge = 1; } }
}

function acceptOffer(oid) {
  const o = G.offers.find(x => x.id === oid); if (!o) return;
  const f = G.fighters.find(x => x.id === o.fid); if (!f && o.type !== 'gymsp') return;
  const p = promoById(o.pid);
  const dh = depthAccept(o, f); if (dh === 'keep') return; if (dh) { G.offers = G.offers.filter(x => x.id !== oid); save(); return; }
  if (o.type === 'renew') {
    f.contract = { weeks: o.weeks, cut: o.cut, stip: o.stip }; f.morale = clamp(f.morale + 10, 0, 100);
    log(`✍️ ${fname(f)} re-signed for 2 years.`, 'good');
  } else if (o.type === 'contract') {
    f.promo = { id: p.id, fightsLeft: o.fights, show: o.show, win: o.win };
    removeFromRanks(f.id);
    seedIn(f, G.ranks[p.id][f.wc]);
    G.offers = G.offers.filter(x => !(x.fid === f.id && (x.type === 'contract' || x.type === 'fight')));
    log(`✍️ ${fname(f)} signed a ${o.fights}-fight deal with ${p.n} (${money(o.show)} + ${money(o.win)}).`, 'good');
    f.hype += 3;
  } else {
    if (!available(f)) return;
    f.fight = { opp: o.opp, pid: o.pid, bk: G.t, wk: G.t + o.wkIn, show: o.show, win: o.win, title: o.title, defense: o.defense, rounds: p && p.lvl === 'pro' ? 5 : o.rounds, type: o.type, camp: { int: 'normal', media: '' } };
    G.money -= p.fee; G.weekFin && (G.weekFin.fights = (G.weekFin.fights || 0) - p.fee);
    log(o.type === 'tourney' ? `🏅 ${fname(f)} is entered in the ${p.n}, in ${wks(o.wkIn)}. (Entry ${money(p.fee)})` : `🥊 ${fname(f)} vs ${fname(getF(o.opp))} booked — ${p.n}, in ${wks(o.wkIn)}. (Camp/medicals ${money(p.fee)})`, 'good');
    G.offers = G.offers.filter(x => !(x.fid === f.id && (x.type === 'fight' || x.type === 'tourney')));
  }
  G.offers = G.offers.filter(x => x.id !== oid);
  save();
}
function declineOffer(oid) {
  const o = G.offers.find(x => x.id === oid);
  if (o) depthDecline(o, G.fighters.find(x => x.id === o.fid));
  if (o && o.type === 'renew') { const f = G.fighters.find(x => x.id === o.fid); if (f) { log(`${fname(f)} leaves after you refused his terms.`, 'bad'); f._bye = 'refused'; releaseFighter(f, true); } }
  G.offers = G.offers.filter(x => x.id !== oid);
  save();
}

// level progression
const allBelts = f => [...new Set([...(f.oldB || []), ...(f.belts || [])])], proBelts = f => allBelts(f).filter(b => PROMOS.some(p => p.lvl === 'pro' && b.startsWith(p.n))); // held now or given back
const needW = f => f.w3 ? 3 : 6; // w3: he was already close before fights came every week
function canPromote(f) {
  const ag = age(f);
  if (f.level === 'amateur') return ag >= 18 && f.rec.am.w >= needW(f) ? { to: 'semipro' } : { no: ag < 18 ? 'Must be 18' : `Need ${needW(f)} amateur wins` };
  if (f.level === 'semipro') return ag >= 19 && f.rec.semi.w >= needW(f) ? { to: 'pro' } : { no: ag < 19 ? 'Must be 19' : `Need ${needW(f)} semi-pro wins` };
  return { no: f.level === 'youth' ? 'Youth (under 16)' : 'Already pro' };
}
function promote(f) {
  const c = canPromote(f); if (!c.to) return;
  f.level = c.to; f.hype += c.to === 'pro' ? 4 : 2;
  G.offers = G.offers.filter(o => !(o.fid === f.id && o.type === 'fight'));
  log(`⬆️ ${fname(f)} turned ${c.to === 'pro' ? 'PROFESSIONAL' : 'semi-pro'}!`, 'good');
  save();
}

// ---------- Fight results ----------
function applyResult(f, res) {
  setDef(f); const fi = f.fight; const p = promoById(fi.pid); const opp = getF(fi.opp);
  const win = res.winner === 0, draw = res.winner === -1;
  const bucket = p.lvl === 'bk' ? 'bk' : p.lvl === 'pro' ? 'pro' : p.lvl === 'semipro' ? 'semi' : 'am';
  let summary = '';
  if (fi.type === 'tourney') {
    // youth tournament: multiple matches, res.place
    const place = [1, 2, 3, 4].includes(res.place) ? res.place : res.winner === 0 ? 1 : 4; // guard: a bad place made morale NaN, which spread to stats and cash
    G.rep += [0, .8, .4, .2, 0][place] || 0;
    f.morale = clamp(f.morale + [0, 15, 8, 2, -5][place], 0, 100);
    f.hype += place === 1 ? 2 : 0;
    for (const k of (window.YOUTH && YOUTH.EV[p.id] || { gain: ['grp', 'wre', 'iq'] }).gain) f.a[k] = Math.min(99, f.a[k] + (f.a[k] < canReach(f, k) ? .5 : .02));
    f.hist.unshift({ t: G.t, res: ['', 'GOLD', 'SILVER', 'BRONZE', 'OUT'][place], opp: 'Tournament', how: p.n, pro: false });
    log(`🏅 ${fname(f)} took ${['', 'GOLD 🥇', 'SILVER 🥈', 'BRONZE 🥉', 'an early exit'][place]} at the ${p.n}.`, place <= 2 ? 'good' : 'info');
    f.fight = null; f.lastFight = G.t; return;
  }
  f.rec.bk = f.rec.bk || { w: 0, l: 0, d: 0 }; if (opp) opp.rec.bk = opp.rec.bk || { w: 0, l: 0, d: 0 };
  f.rec[bucket][win ? 'w' : draw ? 'd' : 'l']++;
  if (opp) opp.rec[bucket][win ? 'l' : draw ? 'd' : 'w']++;
  G.clubRec = G.clubRec || { w: 0, l: 0, d: 0 }; G.clubRec[win ? 'w' : draw ? 'd' : 'l']++;
  const finish = /KO|Sub/.test(res.method);
  // money
  const purse = Math.round((fi.show + (win ? fi.win : 0)) * (1 + (cv(f, 't_bargain') + gc('g_purse')) / 100));
  const bonus = win && finish && p.tier >= 3 && !fi.mega ? Math.round(fi.show * .5) : 0;
  const gymCut = Math.round((purse + bonus) * f.contract.cut / 100);
  G.money += gymCut; if (G.weekFin) G.weekFin.purses += gymCut;
  // rep, hype, morale
  if (win) {
    G.rep += p.rep * (finish ? 1.3 : 1) * (fi.title ? 3 : 1) * (1 + gc('g_rep') / 100);
    { const v = Math.round(gc('g_shirt') * G.rep), m = gc('g_dinner'); if (v) { G.money += v; if (G.weekFin) G.weekFin.merch = (G.weekFin.merch || 0) + v; } if (m) for (const x of G.fighters) x.morale = clamp(x.morale + m, 0, 100); }
    f.hype += (2 + p.tier * 1.5 + (finish ? 3 : 0)) * (1 + cv(f, 't_showman') / 100) * (fi.title ? 2 : 1);
    f.morale = clamp(f.morale + 15, 0, 100); f.streak = Math.max(1, f.streak + 1); if (cv(f, 't_local')) G.members = Math.min(Math.max(G.members, memberCap()), G.members + cv(f, 't_local'));
    f.promoWins[p.id] = (f.promoWins[p.id] || 0) + 1;
  } else if (!draw) {
    G.rep = Math.max(0, G.rep - p.rep * .3);
    f.hype = Math.max(0, f.hype - 4 - p.tier); f.morale = clamp(f.morale - 14 * (1 - cv(f, 't_memory') / 100), 0, 100); f.streak = Math.min(-1, f.streak - 1);
  }
  f.hype = clamp(f.hype, 0, 100); G.rep = clamp(G.rep, 0, 100);
  // ranking movement
  if (p.roster && f.promo && f.promo.id === p.id) {
    const L = G.ranks[p.id][f.wc];
    const mi = L.indexOf(f.id), oi = L.indexOf(opp.id);
    const top = fi.title ? 0 : 1; // the first spot is the champion's, and only a title fight moves it
    if (win && oi >= 0 && oi < mi) { L.splice(mi, 1); L.splice(Math.max(top, oi), 0, f.id); }
    else if (!win && !draw && mi >= top) { const dr = 2 + Math.min(6, 2 * Math.max(0, -(f.streak || 0) - 1)) + (res.method !== 'Decision' ? 1 : 0); L.splice(mi, 1); L.splice(Math.min(L.length, mi === 0 && fi.defense ? res.method !== 'Decision' ? 3 : 2 : Math.max(mi, oi) + dr), 0, f.id); } // a beaten champion stays near the top; losing streaks and stoppage losses fall further
    else if (win && mi > 0) { L.splice(mi, 1); L.splice(Math.max(1, mi - Math.max(2 + Math.min(3, f.streak || 0) + (res.method !== 'Decision' ? 1 : 0), Math.round(mi * .08))), 0, f.id); } // streaks and finishes climb faster
    if (fi.title && !win && !draw && fi.defense) { const oi2 = L.indexOf(opp.id); if (oi2 > 0) { L.splice(oi2, 1); L.unshift(opp.id); } }
    if (fi.title && win && fi.defense) { if (L[0] !== f.id) { const ci = L.indexOf(f.id); if (ci > 0) L.splice(ci, 1); if (L[0] !== f.id) L.unshift(f.id); } summary = ' 🏆 AND STILL CHAMPION!'; }
    else if (fi.title && win) { const ci = L.indexOf(f.id); if (ci >= 0) L.splice(ci, 1); L.unshift(f.id); f.belts.push(`${p.n} ${wcById(f.wc).name} Champion`); G.titles++; summary = ' 🏆 AND NEW CHAMPION!'; }
    f.promo.fightsLeft--;
    if (f.streak <= (p.tier >= 4 ? -3 : -4)) { log(`✂️ ${p.n} cut ${fname(f)} after three straight losses.`, 'bad'); removeFromRanks(f.id); f.promo = null; }
    else if (f.promo.fightsLeft <= 0 && L[0] === f.id) BELT.clause(f, p, fi.title && !fi.defense);
    else if (f.promo.fightsLeft <= 0) { log(`📄 ${fname(f)}'s ${p.n} contract is complete — he is a free agent.`, 'info'); removeFromRanks(f.id); f.promo = null; }
  } else if ((p.belt || fi.db) && win) {
    if (fi.title && fi.defense) summary = ' 🏆 AND STILL CHAMPION!';
    if (fi.title && !fi.defense && !f.belts.some(b => b.startsWith(p.n))) { f.belts.push(`${p.n} ${wcById(f.wc).name} Champion`); G.titles++; summary = ' 🏆 Title won!'; }
  }
  // damage / injuries / suspensions
  const dmg = 100 - res.hp[0];
  f.wear += (dmg / 25 + (res.method.includes('KO') && !win ? 6 : 0)) * (1 - cv(f, 't_mileage') / 100) * (1 - gc('g_wear') / 100) * (G.bk && G.bk.wear ? .67 : 1);
  if (res.method.includes('KO') && !win) { f.pot.chn = Math.max(10, f.pot.chn - 2); f.a.chn = Math.min(f.a.chn, f.pot.chn); }
  f.susp = res.method.includes('KO') && !win ? (circuit(f) ? 4 : 8) : circuit(f) ? (dmg > 65 ? 1 : 0) : dmg > 55 ? 5 : 2;
  f.fatigue = clamp(f.fatigue + (circuit(f) ? 16 : 30), 0, 100);
  const rub = 1 - cv(f, 't_rubber') / 100;
  if (p.lvl === 'bk' && R() < .35 * rub) injure(f, 1, { n: pick(['Deep cut over the eye', 'Broken hand', 'Fractured orbital', 'Split lip & cuts']), w: [2, 6] });
  else if (R() < (circuit(f) ? dmg / 420 + .02 : dmg / 220 + .05) * rub) injure(f, 1);
  // experience bonus
  for (const k of ['iq', 'def']) f.a[k] = Math.min(99, f.a[k] + (f.a[k] < Math.min(f.pot[k], canReach(f, k) + 6) ? .6 + (win ? .2 : .4) : .03) * (1 + gc('g_lessons') / 100));
  if (win && age(f) < 32) { // breakthrough: wins raise the ceiling (more for finishes)
    const ks = ATTRS.map(x => x[0]).sort(() => R() - .5).slice(0, res.method === 'Decision' ? 2 : 3);
    for (const k of ks) f.pot[k] = Math.min(99, f.pot[k] + (1 + (res.method !== 'Decision' && R() < .5 ? 1 : 0)) * harder(f.pot[k]));
    if (res.method !== 'Decision') log(`📈 ${fname(f)}'s finish has the coaches excited — his ceiling just went up.`, 'good');
  }
  f.hist.unshift({ t: G.t, res: win ? 'W' : draw ? 'D' : 'L', opp: fname(opp), how: `${res.method}${res.method === 'Decision' ? ` (${res.dec})` : ` R${res.round} ${res.time}`}`, promo: p.n, pro: bucket === 'pro' });
  log(`${win ? '✅' : draw ? '➖' : '❌'} ${fname(f)} ${win ? 'def.' : draw ? 'drew with' : 'lost to'} ${fname(opp)} by ${res.method}${res.method === 'Decision' ? ' (' + res.dec + ')' : ' R' + res.round}. Gym earns ${money(gymCut)}.${summary}`, win ? 'good' : 'bad');
  // title shot offers for non-roster belt promos
  if (p.belt && !p.roster && win && (f.promoWins[p.id] || 0) >= (circuit(f) ? Math.max(7, (f.tlp || {})[p.id] || 0) : 3) && !f.belts.some(b => b.startsWith(p.n))) {
    setTimeout(() => {}, 0); f.titleShot = p.id;
  }
  f.lastDepth = depthResult(f, res, fi, p, opp, win, draw, finish);
  if (opp) dropTemp(opp.id, null, f); // somebody else of yours may still have to fight him
  f.fight = null; f.lastFight = G.t;
  // title offers for roster promos
  if (f.promo) {
    const L = G.ranks[f.promo.id][f.wc];
    const r = L.indexOf(f.id), x = BELT.back(f, L[0]); // he has to earn another go at a champion who has beaten him
    if ((r === 1 && f.streak >= 2 + x) || (r === 2 && f.streak >= 3 + x) || (r >= 3 && r <= 4 && f.streak >= 5 + x)) f.titleShot = f.promo.id;
  }
  save();
}

// offers for title shots get priority each week
function titleShots() {
  for (const f of G.fighters) if (f.titleShot && available(f) && !G.offers.some(o => o.fid === f.id && o.title && !o.defense)) {
    const p = promoById(f.titleShot), tm = p && p.roster && f.promo && f.promo.id === p.id && G.ranks[p.id][f.wc] && G.fighters.find(x => x !== f && x.id === G.ranks[p.id][f.wc][0]);
    if (tm) { if (f._tmw !== tm.id) { f._tmw = tm.id; log(`🤝 ${fname(f)} has earned a title shot, but his team-mate ${fname(tm)} holds the belt. He gets it when the belt changes hands.`, 'info'); } continue; } // team-mates do not fight each other
    f.titleShot = null;
    if (!p) continue;
    if (p.roster && (!f.promo || f.promo.id !== p.id)) continue;
    if (p.roster && G.ranks[p.id][f.wc][0] === f.id) continue;
    if (!p.roster && G.fighters.some(x => x !== f && x.wc === f.wc && x.level === p.lvl && x.belts.some(b => b.startsWith(p.n)))) continue; // a team-mate already holds it
    const n0 = G.offers.length; fightOffer(f, p, true); if (G.offers.length === n0) continue;
    const o = G.offers[G.offers.length - 1]; if (o) { o.exp = 4; o.title = true; }
    log(`🏆 ${p.n} offers ${fname(f)} a TITLE SHOT!`, 'good');
  }
}

// ---------- Gym actions ----------
function upgradeFac(id) {
  const fc = FACS.find(x => x.id === id); const l = facLvl(id); const max = facTop(fc);
  if (l >= max) return 'Maxed';
  const c = fc.cost[l + 1];
  if (G.money < c) return 'Not enough money';
  G.money -= c; G.fac[id] = l + 1; if (l >= 5 && G.weekFin) G.weekFin.invest = (G.weekFin.invest || 0) - c;
  log(id === 'size' ? `🏗️ Moved into a bigger space: ${SIZE[l + 1].n} (${money(c)}). Rent is now ${money(SIZE[l + 1].rent)}/wk.` : `🔧 Upgraded ${fc.n} to level ${l + 1} (${money(c)}).`, 'good');
  if (id === 'scout' || id === 'youth') refreshRecruits();
  save(); return null;
}
function rosterCap() { return Infinity; } // no roster limit: sign as many fighters as you can afford
function signRecruit(id) {
  const f = G.recruits.find(r => r.id === id); if (!f) return 'Gone';
  if (G.fighters.length >= rosterCap()) return 'Roster full — upgrade Gym Size';
  const c = signCost(f);
  if (G.money < c.fee) return 'Not enough money';
  G.money -= c.fee;
  f.contract = { weeks: 104, cut: 20, stip: c.stip }; f.joined = G.t;
  delete f.scoutPot; delete f.scoutErr;
  G.fighters.push(f); G.recruits = G.recruits.filter(r => r !== f);
  log(`🤝 Signed ${fname(f)} (age ${age(f)}) for ${money(c.fee)}.`, 'good');
  save(); return null;
}
function hireCoach(id) {
  const c = G.coachPool.find(x => x.id === id); if (!c) return 'Gone';
  if (G.money < c.hire) return 'Not enough money';
  const was = G.coaches[c.role]; G.money -= c.hire; G.coaches[c.role] = c; G.coachPool = G.coachPool.filter(x => x !== c); if (isExF(was)) G.coachPool.unshift(was);
  log(`👔 Hired ${c.name} as ${COACH_ROLES.find(r => r.id === c.role).n}.`, 'good'); save(); return null;
}
function fireCoach(role) { const c = G.coaches[role]; if (!c) return; delete G.coaches[role]; if (isExF(c)) { G.coachPool.unshift(c); log(`${c.name} steps back. He is still around if you need him.`, 'info'); save(); return; } G.money -= c.wage * 4; log(`${c.name} was let go (4 weeks severance).`, 'info'); save(); }
function takeLoan() {
  if (G.loan) return 'You already have a loan';
  const amt = 10000 + Math.round(G.rep) * 300;
  G.loan = { amt, pay: Math.round(amt * 1.18 / 52), left: 52 }; G.money += amt;
  log(`🏦 Took a ${money(amt)} bank loan. ${money(G.loan.pay)}/week for 52 weeks.`, 'info'); save(); return null;
}

// ---------- Save / load ----------
const SAVE_KEY = 'mmaManagerSave_v1';
const slotKey = n => n > 1 ? 'mmaManagerSave_s' + n : SAVE_KEY;
let NOSAVE = false, saveHold = 0; // while held, any number of saves become one at the end
function oneSave(fn) { if (saveHold) return fn(); saveHold = 1; try { return fn(); } finally { const need = saveHold > 1; saveHold = 0; if (need) save(); } }
let saveBad = 0; // how many saves in a row found no room
function save() { if (!G || NOSAVE) return true; if (saveHold) { saveHold = 2; return true; } const ok = put(slotKey(G.slot || 1), packG(G)) && put('mmaLastSlot', G.slot || 1); if (ok) saveBad = 0; else { saveBad++; if (typeof saveWarn === 'function') saveWarn(); } return ok; }
function load(n) { n = n || +(localStorage.getItem('mmaLastSlot') || 1); try { const s = localStorage.getItem(slotKey(n)); if (s) { G = unpackG(s); G.slot = n; return true; } } catch (e) { } return false; }
function slotInfo(n) { try { const s = localStorage.getItem(slotKey(n)); if (!s) return null; const g = JSON.parse(s); const best = (g.fighters || []).slice().sort((a, b) => ovr(b) - ovr(a))[0]; return { gym: g.gymName, t: g.t, money: g.money, cty: g.country, n: (g.fighters || []).length, best: best ? best.first + ' ' + best.last : '', rec: atRec(g) }; } catch (e) { return null; } }
function deleteSlot(n) { localStorage.removeItem(slotKey(n)); for (const i of [1, 2]) localStorage.removeItem(`iwBak_${n}_${i}`); }
function exportSave() { return btoa(unescape(encodeURIComponent(JSON.stringify(G)))); }
function importSave(str) { const g = JSON.parse(decodeURIComponent(escape(atob(str.trim())))); if (!g.fighters) throw 0; const sl = G.slot || 1; G = g; G.slot = sl; save(); }
const dateStr = t => `Year ${Math.floor((t - 1) / 52) + 1}, Week ${((t - 1) % 52) + 1}`;
