// ===== Saga: the engagement layer =====
// 1) Scouting report + game-plan matchups: every opponent has a readable weakness / danger; a plan that targets the weakness gives a real
//    fight-night edge, a plan that walks into his strength costs you. Paying for camp scouting sharpens the report and the edge.
// (chapters + fight-week drama live further down)
const SG = {
  weak: {
    tdd: { n: 'Weak takedown defence', plan: 'wrestle', a: 'wre' }, grd: { n: 'Lost off his back', plan: 'grapple', a: 'grp' },
    def: { n: 'Leaky defence', plan: 'strike', a: 'def' }, chn: { n: 'Questionable chin', plan: 'pressure', a: 'chn' }, car: { n: 'Fades late', plan: 'pressure', a: 'car' }, none: { n: 'No clear weakness', plan: '', a: 'iq' },
  },
  str: { none: { n: 'No standout weapon', bad: [] }, strike: { n: 'Dangerous striker', bad: ['strike', 'pressure'] }, wre: { n: 'Strong wrestler', bad: ['wrestle'] }, grp: { n: 'Submission threat', bad: ['grapple'] }, car: { n: 'Endless gas tank', bad: [] }, chn: { n: 'Iron chin', bad: ['pressure'] } },
  edgeA: { wrestle: ['wre', 'car'], grapple: ['grp', 'wre'], strike: ['str', 'def'], pressure: ['str', 'pow', 'car'], counter: ['def', 'iq', 'str'], balanced: ['iq'] },
};
function sgProfile(o) {
  const a = o.a, m = (a.str + a.pow + a.wre + a.grp + a.def + a.chn + a.car + a.spd + a.iq) / 9;
  const W = { tdd: a.wre, grd: a.grp, def: a.def, chn: a.chn, car: a.car };
  let weak = Object.entries(W).sort((x, y) => x[1] - y[1])[0][0]; const gap = m - W[weak]; if (gap < 3) weak = 'none';
  const S = { strike: a.str * .6 + a.pow * .4, wre: a.wre, grp: a.grp, car: a.car, chn: a.chn };
  let strong = Object.entries(S).sort((x, y) => y[1] - x[1])[0][0]; const top = S[strong] - m; if (top < 3 || S[strong] < 40) strong = 'none';
  const aggressive = (typeof autoPlan === 'function' && autoPlan(o) === 'pressure') || (o.traits || []).includes('hothead');
  return { weak, strong, aggressive, gap, top };
}
// how well plan p fits against opponent o: >0 exploits, <0 plays into his hands
function sgFit(p, o) {
  const P = sgProfile(o); let s = 0;
  if (SG.weak[P.weak].plan === p) s += 1;
  if (P.aggressive && p === 'counter') s += 1;
  if (SG.str[P.strong].bad.includes(p) && P.top > 4) s -= 1;
  return Math.max(-1, Math.min(1, s));
}
// can MY fighter actually execute plan p against him? (attribute matchup in that phase of the fight)
function sgSkill(me, o, p) { const a = me.a, b = o.a, P = sgProfile(o);
  return { wrestle: a.wre - b.wre, grapple: (a.grp - b.grp) * .7 + (a.wre - b.wre) * .3, strike: (a.str + a.spd) / 2 - (b.def + b.str) / 2, pressure: (a.str + a.pow + a.car) / 3 - (b.chn + b.car + b.str) / 3,
    counter: (a.def + a.iq) / 2 - (b.str + b.spd) / 2 + (P.aggressive ? 4 : -2), balanced: 0 }[p] || 0; }
function sgScore(me, o, p) { return sgFit(p, o) * 5 + (me && me.a ? sgSkill(me, o, p) : 0) + (p === 'balanced' ? 1.5 : 0); }
function sgBest(o, me) { let best = 'balanced', bs = -1e9; for (const p of Object.keys(PLANS)) { const k = me ? sgSkill(me, o, p) : 0, ft = sgFit(p, o); if (p !== 'balanced' && !(ft > 0 && k >= -2 || ft === 0 && k >= 8 || ft < 0 && k >= 16)) continue; const s = me ? sgScore(me, o, p) : sgFit(p, o) * 5; if (s > bs) { bs = s; best = p; } } return best; }
// report HTML for the pre-fight screen / camp card (detail depends on whether the camp paid to scout him)
function sagaReport(f, o, compact) {
  if (!o || !o.a) return ''; const P = sgProfile(o), sc = !!(f.fight && f.fight.camp && f.fight.camp.scout) || (typeof facLvl === 'function' && facLvl('scout') >= 2);
  const best = sgBest(o, f), W = SG.weak[P.weak], St = SG.str[P.strong];
  const chips = [`<span class="chip b" title="His best weapon">⚠ ${St.n}</span>`, sc || P.gap > 6 ? `<span class="chip g" title="Where he can be beaten">🎯 ${W.n}</span>` : `<span class="chip y" title="Pay for camp scouting to find his weakness">🎯 Weakness unknown</span>`];
  if (P.aggressive) chips.push('<span class="chip y" title="Counter-strikers punish this">🔥 Comes forward recklessly</span>');
  const rec = sc || P.gap > 6 ? `Suggested plan: <b>${PLANS[best]}</b>` : 'Scout him to get a game plan';
  return `<div class="sgrep${compact ? ' c' : ''}"><div class="sgh">SCOUTING REPORT${sc ? ' · FULL' : ''}</div><div class="pf-chips">${chips.join('')}</div><div class="sgp">${rec}</div></div>`;
}
// fight-night edge: inject into makeFight (player corner only; scouting makes it bigger)
(() => {
  if (typeof makeFight !== 'function') return;
  const _mf = makeFight;
  makeFight = function (A, B, opt) {
    try {
      if (opt && opt.plans && !opt._sg) {
        const edge = [{ ...((opt.edge || [])[0] || {}) }, { ...((opt.edge || [])[1] || {}) }], notes = [];
        for (let i = 0; i < 2; i++) { if (!(opt.mine && opt.mine[i])) continue; const me = [A, B][i], o = [A, B][1 - i], p = opt.plans[i], fit = sgFit(p, o);
          if (!fit) continue; const sc = me.fight && me.fight.camp && me.fight.camp.scout, k = fit > 0 ? (10 + (sc ? 4 : 0)) : -5;
          for (const a of SG.edgeA[p] || []) edge[i][a] = (edge[i][a] || 0) + k; notes.push({ i, fit, p }); }
        opt = { ...opt, edge, _sg: 1 }; if (notes.length) { const n = notes[0], me = [A, B][n.i]; me._sgNote = n; }
      }
    } catch (e) { }
    return _mf.call(this, A, B, opt);
  };
})();
// tell the player whether the plan mattered
(() => { if (typeof applyResult !== 'function') return; const _ar = applyResult; applyResult = function (f, res) {
  const n = f && f._sgNote; const r = _ar.apply(this, arguments);
  try { if (n && res && res.winner != null) { delete f._sgNote; const win = res.winner === 0;
    if (n.fit > 0) log(win ? `🧠 The game plan worked — ${PLANS[n.p]} was exactly what ${f.last} needed.` : `🧠 Right plan (${PLANS[n.p]}), but it wasn't enough tonight.`, win ? 'good' : 'info');
    else log(win ? `😅 ${f.last} won despite a risky plan (${PLANS[n.p]}).` : `⚠️ ${PLANS[n.p]} played straight into his opponent's hands.`, win ? 'info' : 'bad'); } } catch (e) { }
  return r; }; })();

// ===== 2) Fight-week drama: choices with consequences, at most one per booked fight =====
// f.fight.mod: attribute deltas applied on fight night (merged into the makeFight edge).
const sgPick = a => a[Math.floor(Math.random() * a.length)];
function sgMod(f, k, v) { f.fight.mod = f.fight.mod || {}; f.fight.mod[k] = (f.fight.mod[k] || 0) + v; }
const SG_DRAMA = {
  pullout: {
    when: (f, wl) => wl >= 1 && wl <= 3 && f.fight.type === 'fight' && G.clubRec && G.clubRec.w + G.clubRec.l > 0 && Math.random() < .015, // never the gym's first fight
    title: () => 'Opponent pulls out',
    text: (f) => `${sgPick(['Bad news from the promoter', 'The phone rings at 11pm', 'Fight week chaos'])}: ${getF(f.fight.opp)?.last || 'his opponent'} is out — ${sgPick(['a torn hamstring in sparring', 'a failed medical', 'visa problems', 'a staph infection', 'he simply walked away'])}. They have a short-notice replacement ready, ${sgPick(['a heavy-handed late sub', 'an unknown with a crazy record', 'a tough journeyman'])}, and will pay extra.`,
    choices: (f) => [{ t: 'Take the replacement', d: `+30% purse; your scouting is wasted, the new guy is a mystery` }, { t: 'Pull out and rebook', d: 'Fight cancelled, −6 morale; camp costs lost' }],
    pick(f, i) {
      if (i === 1) { f.fight = null; f.morale = Math.max(0, f.morale - 6); return `${f.last} is gutted. Back to the drawing board.`; }
      const o0 = getF(f.fight.opp), n = genFighter({ age: (o0 ? age(o0) : 25) + ri(-3, 4), target: Math.round((o0 ? ovr(o0) : ovr(f)) + gauss() * 6), wc: f.wc });
      n.level = o0 ? o0.level : f.level; n.rec = o0 ? JSON.parse(JSON.stringify(o0.rec)) : n.rec; n.temp = true; G.npc[n.id] = n;
      f.fight.opp = n.id; f.fight.show = Math.round((f.fight.show || 0) * 1.3); f.fight.win = Math.round((f.fight.win || 0) * 1.3); if (f.fight.camp) f.fight.camp.scout = false; f.fight.short = 1;
      return `New opponent: ${fname(n)}. Nobody knows much about him. That cuts both ways.`;
    },
  },
  weighin: {
    when: (f, wl) => wl === 0 && typeof cutInfo === 'function' && cutInfo(f).over > cutInfo(f).allow - 3 && Math.random() < .1,
    title: () => 'Weigh-in trouble',
    text: (f) => { const c = cutInfo(f); return `Day before the fight. ${f.last} is ${Math.max(.4, (c.over - c.allow + 3) * .9).toFixed(1)} lb heavy at the hotel scales, ${sgPick(['pale and snapping at everyone', 'wrapped in plastic in the sauna', 'barely able to talk'])}. What's the call?`; },
    choices: () => [{ t: 'Push the cut', d: 'Make weight (usually) but drained: −cardio, −chin on the night' }, { t: 'Take the fine', d: '−20% purse to the opponent, but he fights strong (+power)' }, { t: 'Hot bath + sweat suit, carefully', d: 'Coach-dependent: may lose it cleanly' }],
    pick(f, i) {
      if (i === 0) { if (Math.random() < .15) { f.fight.show = Math.round((f.fight.show || 0) * .8); sgMod(f, 'car', -6); return `He couldn't get the last pound off. Missed weight anyway — and he's drained.`; } sgMod(f, 'car', -5); sgMod(f, 'chn', -3); return `On the scales: made it, just. He looks like a ghost.`; }
      if (i === 1) { f.fight.show = Math.round((f.fight.show || 0) * .8); sgMod(f, 'pow', 3); f.morale = Math.max(0, f.morale - 4); return `The fine is paid. He'll walk in the heavier man.`; }
      const k = (G.coaches && G.coaches.sc ? G.coaches.sc.q : 30) / 100; if (Math.random() < .35 + k * .5) return `Textbook. Weight made, rehydrated, looking fresh.`; sgMod(f, 'car', -3); return `Weight made, but it took more out of him than planned.`;
    },
  },
  scare: {
    when: (f, wl) => wl >= 1 && wl <= 2 && Math.random() < .025,
    title: () => 'Injury scare in camp',
    text: (f) => `${f.last} ${sgPick(['rolled an ankle on the last day of hard sparring', 'tweaked his back deadlifting', 'took a knee to the ribs in sparring', 'hurt his hand on the heavy bag'])}. The physio thinks he can go, but he won't be 100%.`,
    choices: () => [{ t: 'Fight through it', d: 'He fights, slightly compromised (−speed / −defence)' }, { t: 'Pull him out', d: 'Fight cancelled; −4 morale, he heals properly' }],
    pick(f, i) { if (i) { f.fight = null; f.morale = Math.max(0, f.morale - 4); return 'Safety first. He\'s furious, but it was the right call.'; } sgMod(f, 'spd', -4); sgMod(f, 'def', -3); return 'Taped up and keeping it quiet. Nobody outside the gym knows.'; },
  },
  trash: {
    when: (f, wl) => wl >= 1 && wl <= 3 && Math.random() < .03,
    title: () => 'Trash talk',
    text: (f) => { const o = getF(f.fight.opp); return `${o ? fname(o) : 'His opponent'} on a podcast: "${sgPick([`${f.first}? I've sparred harder people at my cousin's gym.`, `He's a protected prospect. I'm going to expose him.`, `Tell ${f.last} to bring his own stretcher.`, `Nobody's scared of that gym.`])}"`; },
    choices: () => [{ t: 'Fire back on social media', d: '+hype; your fighter gets fired up (+power, −defence)' }, { t: 'Stay calm, stay focused', d: '+fight IQ on the night' }, { t: 'Show the clip in the gym', d: '+morale; the whole team rallies' }],
    pick(f, i) { if (i === 0) { f.hype += 2 * (typeof hypeMul === 'function' ? hypeMul(f) : 1); sgMod(f, 'pow', 3); sgMod(f, 'def', -2); return 'The clip goes viral. This one is personal now.'; }
      if (i === 1) { sgMod(f, 'iq', 4); return 'No response. All business.'; } for (const o of G.fighters) o.morale = Math.min(100, o.morale + 2); f.morale = Math.min(100, f.morale + 4); return 'The gym is buzzing. Everyone wants to be in his corner.'; },
  },
};
for (const [k, D] of Object.entries(SG_DRAMA)) if (typeof STORY !== 'undefined') STORY['sg_' + k] = { icon: '🔥', title: D.title, when: () => false, text: D.text, choices: D.choices, pick: (f, i) => (f.fight ? D.pick(f, i) : 'It no longer matters.') };
function sgDramaWeek() {
  if (!G.events || evHas(e => e.key && e.key.startsWith('sg_'))) return;
  for (const f of G.fighters) { if (!f.fight || f.fight.type === 'tourney' || f.fight.drama) continue; const wl = f.fight.wk - G.t - 1;
    for (const [k, D] of Object.entries(SG_DRAMA)) if (D.when(f, wl)) { f.fight.drama = k; G.events.push({ type: 'story', key: 'sg_' + k, fid: f.id }); return; } }
}
// fight-night mods ride on the matchup edge
(() => { const _mf = makeFight; makeFight = function (A, B, opt) {
  try { if (opt && !opt.edge) { /* saga edge wrapper runs after this one */ } const mods = [A, B].map(x => x && x.fight && x.fight.mod);
    if (mods[0] || mods[1]) { const e = opt.edge || [{}, {}]; opt = { ...opt, edge: e.map((o, i) => { const m = { ...o }; for (const k in mods[i] || {}) m[k] = (m[k] || 0) + mods[i][k]; return m; }) }; } } catch (e) { }
  return _mf.call(this, A, B, opt); }; })();

// ===== 3) Career chapters: a campaign with objectives, rewards and a chapter card between acts =====
const sgW = () => (G.clubRec && G.clubRec.w) || 0, sgAny = fn => G.fighters.some(fn);
const sgRank = f => { if (!f.promo || !G.ranks || !G.ranks[f.promo.id]) return 99; const L = G.ranks[f.promo.id][f.wc] || []; const i = L.indexOf(f.id); return i < 0 ? 99 : i; };
const CHAPTERS = [
  { n: 'Garage Gym', s: 'Every dynasty starts in a room nobody wants. Rubber mats, a leaking roof, and one kid who keeps turning up.', cash: 2500, rep: 2,
    o: [['Build a team of 3 fighters', () => G.fighters.length >= 3], ['Win 3 fights as a gym', () => sgW() >= 3], ['Reach 60 members', () => G.members >= 60]] },
  { n: 'Making Noise', s: 'People are starting to talk. The local circuit knows your colours now — and so do the gyms you are beating.', cash: 5000, rep: 3,
    o: [['Win 10 fights as a gym', () => sgW() >= 10], ['Upgrade any facility to level 2', () => FACS.some(x => facLvl(x.id) >= 2)], ['Hire 2 coaches', () => Object.keys(G.coaches || {}).length >= 2]] },
  { n: 'Regional Contender', s: 'The amateur days are behind you. Now the purses are real, and so are the punches.', cash: 8000, rep: 5,
    o: [['Turn a fighter semi-pro or pro', () => sgAny(f => f.level === 'semipro' || f.level === 'pro')], ['Win a belt', () => sgAny(f => f.belts && f.belts.length)], ['Reach 150 members', () => G.members >= 150]] },
  { n: 'Going Pro', s: 'Contracts, managers, medicals, cameras. Welcome to the business of fighting.', cash: 14000, rep: 6,
    o: [['Sign a promotional contract', () => sgAny(f => !!f.promo)], ['Win 5 pro fights (gym total)', () => G.fighters.reduce((s, f) => s + ((f.rec && f.rec.pro && f.rec.pro.w) || 0), 0) >= 5], ['Have £50k in the bank', () => G.money >= 50000]] },
  { n: 'The Big Show', s: 'Bright lights. Global broadcast. One night can change a life — or end a career.', cash: 30000, rep: 8,
    o: [['Get a fighter ranked top 5', () => sgAny(f => sgRank(f) <= 5)], ['Win a pro title', () => sgAny(f => f.level === 'pro' && f.belts && f.belts.length)], ['Reach 300 members', () => G.members >= 300]] },
  { n: 'Dynasty', s: 'They used to ask where your gym was. Now they ask how to get in.', cash: 80000, rep: 10,
    o: [['Hold 3 belts across the gym', () => G.fighters.reduce((s, f) => s + ((f.belts || []).length), 0) >= 3], ['3 successful title defences by one fighter', () => sgAny(f => (f.defs || 0) >= 3)], ['Put a fighter in the Hall of Fame', () => (G.hof || []).length >= 1]] },
];
function sagaState() { G.saga = G.saga || { ch: 0, done: [], seen: -1 }; return G.saga; }
function sagaChip() { const S = sagaState(), C = CHAPTERS[S.ch]; if (!C) return `<span class="sg-chip done" data-saga>👑 Dynasty complete</span>`;
  const n = C.o.filter((o, i) => S.done.includes(S.ch + ':' + i) || o[1]()).length; return `<span class="sg-chip" data-saga>CH ${S.ch + 1} · ${C.n.toUpperCase()} <b>${n}/${C.o.length}</b></span>`; }
function sagaCard(kind) { // kind: 'intro' | 'done' | 'view'
  const S = sagaState(), all = kind === 'view' && !CHAPTERS[S.ch], C = all ? { n: 'Dynasty complete', s: `Every chapter is behind you.${window.KEEP ? ` ${KEEP.cnt()} of 9 belts are on the wall.` : ''}`, o: CHAPTERS.map(c => [c.n]) } : CHAPTERS[kind === 'done' ? S.ch - 1 : S.ch]; if (!C) return;
  const ci = kind === 'done' ? S.ch - 1 : S.ch;
  const rows = C.o.map((o, i) => { const ok = all || S.done.includes(ci + ':' + i) || kind === 'done'; return `<li class="${ok ? 'ok' : ''}"><i>${ok ? '✓' : ''}</i>${o[0]}</li>`; }).join('');
  const d = document.createElement('div'); d.className = 'sg-card ' + kind;
  d.innerHTML = `<div class="sg-in"><div class="sg-k">${all ? 'THE WHOLE STORY' : kind === 'done' ? 'CHAPTER COMPLETE' : 'CHAPTER ' + (ci + 1)}</div><h1>${C.n}</h1><p>${kind === 'done' ? `Reward: <b>${money(C.cash)}</b> · <b>+${C.rep} rep</b>` : C.s}</p><ul>${rows}</ul><button class="pri">${kind === 'done' ? (CHAPTERS[S.ch] ? 'NEXT CHAPTER ›' : 'CONTINUE') : all ? 'CONTINUE' : 'LET\'S GO ›'}</button></div>`;
  document.body.appendChild(d); requestAnimationFrame(() => d.classList.add('on'));
  d.querySelector('button').onclick = () => { d.remove(); if (kind === 'done' && CHAPTERS[S.ch]) { S.seen = S.ch; setTimeout(() => sagaCard('intro'), 250); } };
}
function sagaWeek() {
  const S = sagaState(), C = CHAPTERS[S.ch]; if (!C) return;
  C.o.forEach((o, i) => { const k = S.ch + ':' + i; if (!S.done.includes(k) && o[1]()) { S.done.push(k); log(`📖 Chapter goal: ${o[0]} ✓`, 'good'); } });
  if (C.o.every((o, i) => S.done.includes(S.ch + ':' + i))) { G.money += C.cash; G.rep = Math.min(100, G.rep + C.rep); log(`📖 CHAPTER COMPLETE — ${C.n}! +${money(C.cash)}, +${C.rep} rep`, 'good'); S.ch++; S.seen = S.ch; S.nw = 1; if (window.HOOK) HOOK.banner('📖', `Chapter complete: ${C.n}`, `+${money(C.cash)}, +${C.rep} rep`, 1); }
}
// chapter cards never open by themselves: a new chapter is a row in Decisions, and the chip on the home screen shows it too
if (typeof document !== 'undefined') setInterval(() => { try { if (typeof G === 'undefined' || !G || !G.fighters || !G.fighters.length) return; const S = sagaState(); S.pend = null; if (S.seen < S.ch && CHAPTERS[S.ch]) { S.seen = S.ch; S.nw = 1; if (window.UIH) UIH.render(); } } catch (e) { } }, 1200);
if (typeof document !== 'undefined') document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-saga]')) { sagaState().nw = 0; sagaCard('view'); } });
(() => { const _aw = advanceWeek; advanceWeek = function () { const r = _aw.apply(this, arguments); try { sagaWeek(); sgDramaWeek(); } catch (e) { console.warn('saga', e); } return r; }; })();
(typeof window !== 'undefined' ? window : globalThis).SAGA = { CHAPTERS, sagaWeek, sgBest, sgFit, sagaCard };
