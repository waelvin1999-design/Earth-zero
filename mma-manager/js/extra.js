// ---- Phase 4: camps abroad, difficulty, achievements, weekly challenges, fighter creator, music ----

const xe = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const xq = q => document.querySelector(q);

// ---------- Camps abroad ----------
const CAMP_LOC = {
  home: { n: 'Home gym', d: 'Train at your own gym', c: 0, b: {} },
  dag: { n: 'Mountain wrestling camp', d: '+5 wrestling, +3 cardio, harsh (−4 morale)', c: 900, b: { wre: 5, car: 3 }, m: -4 },
  tha: { n: 'Thailand Muay Thai camp', d: '+4 striking, +2 power, +2 chin', c: 800, b: { str: 4, pow: 2, chn: 2 } },
  bra: { n: 'Brazil jiu-jitsu camp', d: '+5 BJJ, +2 defence', c: 800, b: { grp: 5, def: 2 } },
  usa: { n: 'US elite performance camp', d: '+2 everything, +4 morale', c: 1800, b: { all: 2 }, m: 4 },
};
const locCost = (f, k) => Math.round(CAMP_LOC[k].c * (1 + (promoById(f.fight.pid).tier || 0) * .5) / 50) * 50;
const campLocStats = (s, c) => { const L = c && CAMP_LOC[c.loc]; if (!L) return; for (const [k, v] of Object.entries(L.b)) if (k === 'all') for (const [a] of ATTRS) s[a] += v; else s[k] += v; };
{
  const _set = setCamp;
  setCamp = function (f, k, v) {
    if (k !== 'loc') return _set(f, k, v);
    if (!f.fight) return; const c = f.fight.camp = f.fight.camp || { int: 'normal', media: '' };
    if ((c.loc || 'home') === v || !CAMP_LOC[v]) return;
    if (c.loc && c.loc !== 'home') return 'Already booked a camp';
    const cost = locCost(f, v); if (G.money < cost) { typeof toast === 'function' && toast('Not enough cash'); return; }
    G.money -= cost; c.loc = v; f.morale = clamp(f.morale + (CAMP_LOC[v].m || 0), 0, 100);
    if (v !== 'home') { log(`✈️ ${fname(f)} flies out to the ${CAMP_LOC[v].n} (${money(cost)}).`, 'info'); stat('abroad'); }
    save();
  };
}

// ---------- Difficulty ----------
const DIFF = { easy: { n: 'Easy', cash: 25000, opp: -3 }, normal: { n: 'Normal', cash: 15000, opp: 0 }, hard: { n: 'Hard', cash: 8000, opp: 3 } };
const diffOpp = () => (typeof G !== 'undefined' && G && DIFF[G.diff] ? DIFF[G.diff].opp : 0);

// ---------- Stats & achievements ----------
function stat(k, n = 1) { G.st = G.st || {}; G.st[k] = (G.st[k] || 0) + n; }
const S = k => (G.st && G.st[k]) || 0;
const champs = () => G.fighters.filter(f => typeof champOf === 'function' && champOf(f)).length;
const best = fn => G.fighters.reduce((m, f) => Math.max(m, fn(f) || 0), 0);
const yrs = () => Math.floor((G.t - 1) / 52);
const facSum = () => Object.values(G.fac || {}).reduce((a, b) => a + (+b || 0), 0);
const ACH = [
  ['w1', '🥊', 'First Blood', 'Win your first fight', () => S('w') >= 1],
  ['w5', '🥊', 'On the Board', 'Win 5 fights as a gym', () => S('w') >= 5],
  ['w25', '🥊', 'Fight Factory', 'Win 25 fights as a gym', () => S('w') >= 25],
  ['w50', '🥊', 'Winning Machine', 'Win 50 fights as a gym', () => S('w') >= 50],
  ['w100', '🏟️', 'Century', 'Win 100 fights as a gym', () => S('w') >= 100],
  ['ko1', '💥', 'Lights Out', 'Win by KO/TKO', () => S('ko') >= 1],
  ['ko10', '💥', 'Heavy Hands', '10 KO/TKO wins', () => S('ko') >= 10],
  ['ko25', '💥', 'Knockout Artists', '25 KO/TKO wins', () => S('ko') >= 25],
  ['sub1', '🐍', 'Tap Tap', 'Win by submission', () => S('sub') >= 1],
  ['sub10', '🐍', 'Submission Specialists', '10 submission wins', () => S('sub') >= 10],
  ['dec10', '📋', 'Go the Distance', '10 decision wins', () => S('dec') >= 10],
  ['r1', '⚡', 'Early Night', 'Finish someone in round 1', () => S('r1') >= 1],
  ['r1x10', '⚡', 'First-Round Specialists', '10 first-round finishes', () => S('r1') >= 10],
  ['fast', '⏱️', 'Blink and Miss It', 'Finish a fight inside 30 seconds', () => S('fast') >= 1],
  ['upset', '😮', 'Upset Special', 'Beat an opponent rated 6+ higher', () => S('upset') >= 1],
  ['upset5', '😮', 'Giant Killers', '5 upset wins', () => S('upset') >= 5],
  ['title', '🏆', 'Gold!', 'Win a title fight', () => S('tw') >= 1],
  ['title5', '🏆', 'Belt Collectors', 'Win 5 title fights', () => S('tw') >= 5],
  ['title15', '👑', 'Dynasty', 'Win 15 title fights', () => S('tw') >= 15],
  ['champs2', '👑', 'Two Kings', 'Hold 2 promotion titles at once', () => champs() >= 2],
  ['champs3', '👑', 'Champions Factory', 'Hold 3 promotion titles at once', () => champs() >= 3],
  ['double', '🥇', 'Double Champ', 'One fighter owns 2+ belts', () => best(f => (f.belts || []).length) >= 2],
  ['str5', '🔥', 'Heating Up', 'A fighter on a 5-fight win streak', () => S('streak') >= 5],
  ['str10', '🔥', 'Unstoppable', 'A fighter on a 10-fight win streak', () => S('streak') >= 10],
  ['unb', '💎', 'Perfect Record', 'A fighter 10-0 or better', () => G.fighters.some(f => { const r = allRec(f); return r.w >= 10 && !r.l; })],
  ['pro', '📈', 'Going Pro', 'Have a fighter turn pro', () => G.fighters.some(f => f.level === 'pro')],
  ['top', '🌍', 'The Big Show', 'Fight in a top-tier promotion', () => S('top') >= 1],
  ['ovr70', '⭐', 'Contender', 'Develop a 70 OVR fighter', () => best(ovr) >= 70],
  ['ovr80', '⭐', 'Elite', 'Develop an 80 OVR fighter', () => best(ovr) >= 80],
  ['ovr90', '🌟', 'Generational', 'Develop a 90 OVR fighter', () => best(ovr) >= 90],
  ['fans100k', '📣', 'Fan Favourite', 'A fighter with 100K fans', () => best(f => f.fans) >= 1e5],
  ['fans1m', '📣', 'Superstar', 'A fighter with 1M fans', () => best(f => f.fans) >= 1e6],
  ['roster5', '👥', 'Stable', '5 fighters on the roster', () => G.fighters.length >= 5],
  ['roster10', '👥', 'Fight Team', '10 fighters on the roster', () => G.fighters.length >= 10],
  ['roster25', '👥', 'Army', '25 fighters on the roster', () => G.fighters.length >= 25],
  ['roster50', '👥', 'Fight Empire', '50 fighters on the roster', () => G.fighters.length >= 50],
  ['coach3', '🧢', 'Coaching Staff', 'Employ 3 coaches', () => Object.keys(G.coaches || {}).length >= 3],
  ['fac10', '🏗️', 'Renovations', 'Total facility level 10+', () => facSum() >= 10],
  ['fac20', '🏗️', 'State of the Art', 'Total facility level 20+', () => facSum() >= 20],
  ['m100', '🧍', 'Busy Floor', '100 members', () => G.members >= 100],
  ['m300', '🧍', 'Packed House', '300 members', () => G.members >= 300],
  ['c100', '💷', 'Six Figures', 'Bank 100,000', () => G.money >= 1e5],
  ['c1m', '💰', 'Millionaire', 'Bank 1,000,000', () => G.money >= 1e6],
  ['rep25', '★', 'Respected', 'Reach 25 reputation', () => G.rep >= 25],
  ['rep60', '★', 'Feared', 'Reach 60 reputation', () => G.rep >= 60],
  ['tier2', '🏛️', 'Moving Up', 'Become a Regional Camp', () => (G.tier || 0) >= 2],
  ['tier4', '🏛️', 'Elite Academy', 'Become an Elite Academy', () => (G.tier || 0) >= 4],
  ['tier5', '🏛️', 'Legendary', 'Become a Legendary Gym', () => (G.tier || 0) >= 5],
  ['y1', '📅', 'Survived Year One', 'Keep the doors open for a year', () => yrs() >= 1],
  ['y5', '📅', 'Five-Year Plan', 'Run the gym for 5 years', () => yrs() >= 5],
  ['y10', '📅', 'Decade of Violence', 'Run the gym for 10 years', () => yrs() >= 10],
  ['hof', '🏛️', 'Immortal', 'Induct a fighter into the Hall of Fame', () => (G.hof || []).length >= 1],
  ['award', '🎖️', 'Award Season', 'Win a year-end award', () => S('award') >= 1],
  ['rivals', '⚔️', 'Gym Wars', 'Beat a fighter from every rival gym', () => (G.gyms || []).length && G.gyms.every(g => g.l > 0)],
  ['abroad', '✈️', 'Passport Stamps', 'Send a fighter to a camp abroad', () => S('abroad') >= 1],
  ['hardcut', '⚖️', 'Drained but Dangerous', 'Win after a hard weight cut', () => S('hcw') >= 1],
  ['trash', '🎤', 'Back It Up', 'Win after trash-talking', () => S('trw') >= 1],
  ['ch1', '✅', 'Task Master', 'Complete a weekly challenge', () => S('ch') >= 1],
  ['ch10', '✅', 'Dedicated', 'Complete 10 weekly challenges', () => S('ch') >= 10],
  ['ch50', '✅', 'Obsessed', 'Complete 50 weekly challenges', () => S('ch') >= 50],
  ['made', '🧬', 'Create-a-Champ', 'Your created fighter wins a title', () => S('madeT') >= 1],
  ['hard1', '🩸', 'Hard Mode', 'Survive a year on Hard', () => G.diff === 'hard' && yrs() >= 1],
  ['iron3', '🛡️', 'Ironman', 'Survive 3 years in Ironman mode', () => G.iron && yrs() >= 3],
];
function achCheck() {
  if (!G || !G.fighters) return; G.ach = G.ach || {};
  for (const [id, ic, n] of ACH) if (!G.ach[id]) { let ok = false; try { ok = ACH.find(a => a[0] === id)[4](); } catch (e) { } if (ok) { G.ach[id] = G.t; log(`${ic} ACHIEVEMENT: ${n}`, 'good'); typeof toast === 'function' && toast(`${ic} Achievement — ${n}`); } }
}
{
  const _ar = applyResult;
  applyResult = function (f, res) {
    const fi = f.fight || {}, opp = getF(fi.opp), c = fi.camp || {}, p = promoById(fi.pid);
    const pre = opp ? ovr(opp) - ovr(f) : 0, out = _ar.apply(this, arguments);
    try {
      if (res.winner === 0) {
        stat('w'); const m = res.method || '', sc = typeof secs === 'function' ? secs(res) : 999;
        if (/KO/.test(m)) stat('ko'); else if (/Sub/.test(m)) stat('sub'); else stat('dec');
        if (!/Dec/.test(m) && (res.round || 1) === 1) stat('r1');
        if (!/Dec/.test(m) && sc <= 30) stat('fast');
        if (pre >= 6) stat('upset');
        if (fi.title) { stat('tw'); if (f.created) stat('madeT'); }
        if (c.cut === 'hard') stat('hcw'); if (c.media === 'trash') stat('trw');
        G.st.streak = Math.max(S('streak'), f.streak || 0);
      }
      if (p && p.tier >= 5) stat('top');
      achCheck();
    } catch (e) { }
    return out;
  };
}

// one-off opponents from offers nobody took were never cleaned up: drop any not referenced any more
function npcGC() {
  const keep = new Set();
  for (const o of G.offers || []) keep.add(o.opp);
  for (const f of G.fighters) { if (f.fight) keep.add(f.fight.opp); if (f.rival) keep.add(f.rival); }
  for (const id in G.npc) if (G.npc[id].temp && !keep.has(+id) && !keep.has(id)) delete G.npc[id];
}

// ---------- Weekly challenges ----------
const CHAL = {
  cash: { d: v => `Grow your bank balance by ${money(v)}`, v: () => Math.max(1500, Math.round((G.money > 0 ? G.money * .08 : 1500) / 100) * 100), get: () => G.money },
  mem: { d: v => `Gain ${v} new members`, v: () => ri(2, 4), get: () => G.members },
  rep: { d: () => 'Raise reputation by 0.3', v: () => .3, get: () => G.rep },
  win: { d: () => 'Win a fight', v: () => 1, get: () => S('w'), ok: () => G.fighters.some(f => f.fight && f.fight.wk <= G.t + 1) },
  fin: { d: () => 'Win a fight by finish', v: () => 1, get: () => S('ko') + S('sub'), ok: () => G.fighters.some(f => f.fight && f.fight.wk <= G.t + 1) },
  book: { d: () => 'Book a new fight', v: () => 1, get: () => S('book'), ok: () => G.offers.length > 0 },
  sign: { d: () => 'Sign a new fighter', v: () => 1, get: () => S('sign'), ok: () => true },
  fac: { d: () => 'Upgrade a facility', v: () => 1, get: facSum, ok: () => G.money > 3000 },
};
function chalNew() {
  const keys = Object.keys(CHAL).filter(k => !CHAL[k].ok || CHAL[k].ok()), list = [];
  while (list.length < 3 && keys.length) { const k = keys.splice(Math.floor(R() * keys.length), 1)[0], c = CHAL[k], v = c.v(); list.push({ k, v, b: c.get(), txt: c.d(v) }); }
  const pay = Math.round((200 + (G.tier || 0) * 200) / 50) * 50;
  G.ch = { wk: G.t, list, pay };
}
const chalProg = x => clamp((CHAL[x.k].get() - x.b) / x.v, 0, 1);
function chalEval() {
  if (!G.ch) return;
  for (const x of G.ch.list) if (!x.done && chalProg(x) >= 1) {
    x.done = 1; stat('ch'); G.money += G.ch.pay; G.rep += .1;
    log(`✅ Weekly challenge complete: ${x.txt} (+${money(G.ch.pay)}, +0.1 rep)`, 'good');
  }
}
{
  const _aw = advanceWeek;
  advanceWeek = function () {
    if (!untrained().length && G.fighters.length) stat('trainAll');
    chalEval();
    const out = _aw.apply(this, arguments);
    chalNew(); achCheck();
    npcGC();
    return out;
  };
}
{
  const _ac = acceptOffer; acceptOffer = function () { const n = G.fighters.filter(f => f.fight).length, r = _ac.apply(this, arguments); if (G.fighters.filter(f => f.fight).length > n) stat('book'); return r; };
  const _af = addFighter; addFighter = function () { const r = _af.apply(this, arguments); if (G && G.fighters && !G.picks) stat('sign'); return r; };
}
function vTrophies() {
  if (!G.ch) chalNew();
  achCheck();
  const got = Object.keys(G.ach || {}).length;
  return `<div class="grid" style="grid-template-columns:1fr 1.4fr">
  <div class="card"><h3>Weekly challenges</h3><p class="mut" style="font-size:11px;margin:0 0 6px">New set every week · ${money(G.ch.pay)} + 0.1 rep each</p>
  ${G.ch.list.map(x => { const p = x.done ? 1 : chalProg(x); return `<div class="chal ${x.done ? 'ok' : ''}"><b>${x.done ? '✓ ' : ''}${xe(x.txt)}</b><div class="bar"><i style="width:${p * 100}%"></i></div></div>`; }).join('')}
  <p class="mut" style="font-size:11px">${S('ch')} completed all-time · Difficulty: <b>${(DIFF[G.diff] || DIFF.normal).n}</b>${G.iron ? ' · <b style="color:#ff6a3c">IRONMAN</b>' : ''}</p></div>
  <div class="card"><h3>Achievements · ${got}/${ACH.length}</h3><div class="bar" style="margin:4px 0 8px"><i style="width:${got / ACH.length * 100}%"></i></div>
  <div class="achg">${ACH.map(([id, ic, n, d]) => `<div class="ach ${G.ach && G.ach[id] ? 'on' : ''}"><span>${ic}</span><b>${xe(n)}</b><small>${xe(d)}</small></div>`).join('')}</div></div></div>`;
}

// ---------- Fighter creator ----------
const STYLES = { striker: ['Striker', { str: 9, spd: 4, pow: 3 }], wrestler: ['Wrestler', { wre: 10, car: 4, grp: 2 }], grappler: ['Jiu-jitsu ace', { grp: 10, wre: 3, iq: 3 }], brawler: ['Brawler', { pow: 9, chn: 6 }], allround: ['All-rounder', { str: 3, wre: 3, grp: 3, car: 3, iq: 2 }] };
function createFighter(o) {
  const f = genFighter({ age: clamp(+o.age || 19, 16, 30), quality: .5, wc: o.wc });
  f.first = o.first || f.first; f.last = o.last || f.last; f.c = o.c || f.c; if (typeof skinFor === 'function') f.skin = skinFor(f.c);
  if (o.nick) f.nick = o.nick;
  const st = STYLES[o.style] || STYLES.allround;
  for (const [k, v] of Object.entries(st[1])) { f.pot[k] = Math.min(99, f.pot[k] + v); f.a[k] = Math.min(99, f.a[k] + v * .6); }
  capOvr(f, 44);
  // created fighters: every stat's potential randomised 70-95 (style adds a little), never below current
  for (const [k] of ATTRS) f.pot[k] = clamp(Math.round(70 + Math.random() * 25 + (st[1][k] || 0) * .5), Math.max(70, Math.ceil(f.a[k])), 99);
  f.created = 1; f.wc = o.wc || f.wc; f.wcLocked = true;
  return f;
}
function showCreator() {
  const o = Object.entries(COUNTRY_N).map(([k, n]) => `<option value="${k}" ${k === (G.country || 'ENG') ? 'selected' : ''}>${n}</option>`).join('');
  modal(`<h2>Create your fighter</h2><p class="mut" style="margin:0 0 4px">Build your own prospect from scratch. Raw, but the ceiling is real.</p>
  <div class="grid" style="grid-template-columns:1fr 1fr 1fr;gap:6px 8px"><div><label>First name</label><input id="cf1" maxlength="14" placeholder="First"></div><div><label>Last name</label><input id="cf2" maxlength="16" placeholder="Last"></div>
  <div><label>Nickname</label><input id="cf3" maxlength="18" placeholder="Optional"></div><div><label>Country</label><select id="cfc">${o}</select></div>
  <div><label>Weight class</label><select id="cfw">${WCS.map(w => `<option value="${w.id}" ${w.id === 'LW' ? 'selected' : ''}>${w.name}</option>`).join('')}</select></div>
  <div><label>Style</label><select id="cfs">${Object.entries(STYLES).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select></div>
  <div><label>Age</label><select id="cfa">${[16, 17, 18, 19, 20, 21, 22, 24, 26].map(a => `<option ${a === 18 ? 'selected' : ''}>${a}</option>`).join('')}</select></div></div>
  <div class="row" style="margin-top:8px"><button id="cfb">Back</button><button class="pri" id="cfo">Sign this fighter</button></div>`);
  xq('#cfb').onclick = () => { closeModal(); showPicker(); };
  xq('#cfo').onclick = () => {
    const v = id => (xq(id).value || '').trim().replace(/[<>]/g, '');
    const f = createFighter({ first: v('#cf1'), last: v('#cf2'), nick: v('#cf3'), c: xq('#cfc').value, wc: xq('#cfw').value, style: xq('#cfs').value, age: xq('#cfa').value });
    addFighter(f, signCost(f).stip); G.picks = null; log(`🧬 ${fname(f)} is the first fighter of ${G.gymName}.`, 'good'); save();
    closeModal(); typeof render === 'function' && render(); toast('Now hit Training, then advance the week');
  };
}

// ---------- Music (synthesised, original loops) ----------
const Music = (() => {
  let ac = null, out = null, bus = null, timer = null, mode = null, step = 0, nextT = 0, dist = null, nb = null;
  const on = () => localStorage.getItem('mmaMusic') !== '0';
  // E minor fight groove. bass riff: 16 steps per bar, 1 = hit
  const SONGS = {
    menu: { bpm: 94, vol: .16, roots: [40, 40, 36, 38], riff: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0], kick: [0, 7, 10], snare: [4, 12], stab: [0, 6], lead: 1 },
    walk: { bpm: 104, vol: .2, roots: [40, 40, 43, 38], riff: [1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 0, 1, 0], kick: [0, 3, 7, 10, 11], snare: [4, 12], stab: [0, 3, 6, 10], lead: 2 },
  };
  const LEAD = [[64, 0], [67, 3], [69, 6], [67, 8], [64, 10], [62, 12], [64, 14]];
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  function curve(k) { const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; c[i] = (1 + k) * x / (1 + k * Math.abs(x)); } return c; }
  function init() {
    if (ac) return ac;
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .2;
      out = ac.createGain(); out.gain.value = 0; out.connect(comp).connect(ac.destination);
      bus = ac.createGain(); bus.connect(out);
      dist = ac.createWaveShaper(); dist.curve = curve(28); dist.oversample = '2x';
      const dl = ac.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 2600; const dg = ac.createGain(); dg.gain.value = .5; dist.connect(dl).connect(dg).connect(bus);
    } catch (e) { ac = null; }
    return ac;
  }
  function noiseBuf() { if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const x = nb.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; } return nb; }
  function env(t, g, a, d) { const e = ac.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(.0001, t + a + d); return e; }
  function osc(t, f, type, d, dest, g, a = .005, det = 0) { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; const e = env(t, g, a, d); o.connect(e).connect(dest); o.start(t); o.stop(t + a + d + .05); }
  function kick(t, g) {
    const o = ac.createOscillator(), e = env(t, g, .002, .38); o.frequency.setValueAtTime(165, t); o.frequency.exponentialRampToValueAtTime(44, t + .11); o.connect(e).connect(bus); o.start(t); o.stop(t + .45);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), c = env(t, g * .35, .001, .02); s.buffer = noiseBuf(); f.type = 'highpass'; f.frequency.value = 2500; s.connect(f).connect(c).connect(bus); s.start(t); s.stop(t + .05);
  }
  function snare(t, g) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), e = env(t, g, .001, .24); s.buffer = noiseBuf(); f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = .7; s.connect(f).connect(e).connect(bus); s.start(t, Math.random() * .5); s.stop(t + .3);
    osc(t, 185, 'triangle', .12, bus, g * .55, .001);
    const s2 = ac.createBufferSource(), f2 = ac.createBiquadFilter(), e2 = env(t + .01, g * .12, .02, .6); s2.buffer = noiseBuf(); f2.type = 'highpass'; f2.frequency.value = 3000; s2.connect(f2).connect(e2).connect(bus); s2.start(t, Math.random() * .3); s2.stop(t + .7); // room tail
  }
  function hat(t, g, open) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), e = env(t, g, .001, open ? .22 : .035); s.buffer = noiseBuf(); f.type = 'highpass'; f.frequency.value = 8000; s.connect(f).connect(e).connect(bus); s.start(t, Math.random() * .5); s.stop(t + .3); }
  function bass(t, n, d) { // gritty sub + distorted mid layer
    osc(t, hz(n), 'sine', d, bus, .5, .004);
    const o = ac.createOscillator(), f = ac.createBiquadFilter(), e = env(t, .22, .004, d); o.type = 'sawtooth'; o.frequency.value = hz(n); f.type = 'lowpass'; f.frequency.setValueAtTime(1400, t); f.frequency.exponentialRampToValueAtTime(320, t + d); o.connect(f).connect(e).connect(dist); o.start(t); o.stop(t + d + .05);
  }
  function stab(t, n, d) { for (const [iv, dt] of [[0, -6], [7, 5], [12, -3]]) osc(t, hz(n + iv), 'sawtooth', d, dist, .1, .006, dt); }
  function sched() {
    const S = SONGS[mode]; if (!S) return; const sp = 60 / S.bpm / 4;
    while (nextT < ac.currentTime + .3) {
      const t = nextT, s16 = step % 16, bar = Math.floor(step / 16), root = S.roots[bar % 4], fill = bar % 8 === 7;
      if (S.kick.includes(s16) || (fill && s16 >= 12 && s16 % 2 === 0)) kick(t, .95);
      if (S.snare.includes(s16) || (fill && s16 >= 13)) snare(t, fill && s16 > 12 ? .45 : .7);
      if (s16 % 2 === 0) hat(t, s16 % 4 === 2 ? .09 : .06, s16 === 14 && bar % 2 === 1); else if (mode === 'walk') hat(t, .035);
      if (S.riff[s16]) bass(t, root, sp * (S.riff[(s16 + 1) % 16] ? 1 : 1.8));
      if (S.stab.includes(s16) && bar % 4 !== 3) stab(t, root + 12, sp * (s16 === 0 ? 3.2 : 1.6));
      if (bar % 4 === 2 || (S.lead > 1 && bar % 2 === 1)) for (const [n, st] of LEAD) if (st === s16) { osc(t, hz(n), 'square', sp * 1.8, bus, .028, .01); osc(t, hz(n + 12), 'triangle', sp * 1.8, bus, .02, .01, 4); }
      if (bar % 16 === 15 && s16 === 0) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), e = env(t, .0, .01, .01); s.buffer = noiseBuf(); f.type = 'bandpass'; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(6000, t + sp * 16); const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12, t + sp * 16); s.loop = true; s.connect(f).connect(g).connect(bus); s.start(t); s.stop(t + sp * 16); } // riser into the next section
      nextT += sp; step++;
    }
  }
  function play(m) {
    if (!on() || !init()) return; if (ac.state === 'suspended') try { const r = ac.resume(); r && r.catch && r.catch(() => { }); } catch (e) { }
    if (mode === m && timer) return;
    mode = m; step = 0; nextT = ac.currentTime + .08;
    const g = out.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(SONGS[m].vol, t + 1);
    clearInterval(timer); timer = setInterval(sched, 60); sched();
  }
  function fade(sec = 1.5) { if (!ac || !timer) return; const g = out.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + sec); const tm = timer; setTimeout(() => { if (timer === tm) { clearInterval(timer); timer = null; mode = null; } }, sec * 1000 + 50); }
  return { menu: () => play('menu'), walk: () => play('walk'), fade, stop: () => fade(.3), on };
})();
// browsers only allow audio after a tap
if (typeof addEventListener === 'function') addEventListener('pointerdown', () => { if (typeof fightOn !== 'undefined' && fightOn) return; Music.menu(); }, { once: true });
