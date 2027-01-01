// ===== Fight simulation =====
// Event log (m.ev / result.ev): one object per exchange. Common fields: k, r (round), tm ('m:ss' left), hp[2], st[2], pos ('stand'|'clinch'|'ground'),
// top (-1 | fighter index), gp (ground position of top fighter: guard|half|side|mount|back), mo (momentum, + = red corner), cuts[2], txt.
//   k: round | bell | end{winner} | move | clinch{a} (clinch entry / cage control) | strike{a,kind,land,dmg,crit,kd,cl (thrown in clinch)}
//      | td{a,ok,cl} | pounce{a} | gnp{a,land,dmg} | sub{a,ok,sub} | ctrl{a,gp} | up{a} | ko{a,kind}
// Result tot[i]: l/t (exchanges landed/thrown), ss/sa (significant strikes landed/attempted, incl. volume between featured exchanges),
//   td/tda (takedowns landed/attempted), sub (sub attempts), kd, ctl (control ticks ~10s each).
const sig = x => 1 / (1 + Math.exp(-x));

function cutInfo(f) {
  const lim = wcById(f.wc).lim;
  const over = (f.wt - lim) / lim * 100;
  const diet = DIETS.find(d => d.id === f.diet) || DIETS[0];
  const allow = 8 + diet.cut + facLvl('kitchen') * 2 + facLvl('sauna') * 2 + cv(f, 't_cutter') + (isMine(f.id) ? gc('g_cut') : 0);
  const pen = Math.max(0, over - allow) * 2.5 * (1 - cv(f, 't_smoothCut') / 100);
  return { over, allow, pen, miss: over > allow + 6 };
}

function autoPlan(f) {
  const a = f.a;
  const best = Math.max(a.str + a.pow * .5, a.wre * 1.4, a.grp * 1.4);
  if (best === a.wre * 1.4) return 'wrestle';
  if (best === a.grp * 1.4) return 'grapple';
  return a.iq > 60 && a.def > a.pow ? 'counter' : R() < .5 ? 'strike' : 'balanced';
}

function fightStats(f, mine, title) {
  const s = { ...f.a };
  const cut = mine ? cutInfo(f) : { pen: rf(0, 4) };
  s.car = Math.max(5, s.car - cut.pen - (mine ? f.fatigue * .2 : 0));
  s.chn = Math.max(5, s.chn - cut.pen * .6);
  if (!mine && !f.temp && !(f.cards && f.cards.length) && (!f.perks || ovr(f) > (f.co || 0) + 9)) PACKS.npc(f); // the better men of other gyms have cards too, and a man who left you keeps yours
  const pk = s.pk = {}; for (const k in CV) pk[k] = cv(f, k); // what each card is worth to him, 0 without it
  s.tt = {}; for (const x of f.tt || []) s.tt[x.id] = x.t;
  s.ck = mine && typeof coachPerks === 'function' ? coachPerks() : {};
  s.pow += pk.heavyHands; s.car += pk.ironLungs + pk.t_gasTank; s.chn += pk.granite + pk.t_ironChin; s.wre += pk.tdMachine + pk.t_wrestler; s.grp += pk.t_bjj; s.spd += pk.t_quick; s.iq += pk.t_cerebral;
  if (pk.champHeart && title) for (const [k] of ATTRS) s[k] += pk.champHeart;
  const c = mine && f.fight && f.fight.camp;
  if (c) {
    const b = { light: -1, normal: 0, hard: 2 }[c.int] || 0;
    for (const [k] of ATTRS) s[k] += b;
    if (c.spar) { s.str += 2; s.wre += 2; s.grp += 2; }
    if (c.scout) { s.iq += 3; s.def += 2; }
    if (c.media === 'trash') { s.pow += 2; s.def -= 2; }
    if (c.cut === 'hard') { s.pow += 3; s.wre += 2; s.car -= 5; s.chn -= 2; }
    if (c.cut === 'safe') { s.pow -= 1; s.wre -= 1; s.car += 4; }
    if (typeof campLocStats === 'function') campLocStats(s, c);
  }
  if (!mine && typeof diffOpp === 'function') { const d = diffOpp(); if (d) for (const [k] of ATTRS) s[k] += d; }
  if (f.lingering) s.spd -= 4;
  if (f.body) { s.pow += (f.body.mus - .45) * 12; s.car -= Math.max(0, f.body.fat - .25) * 20; s.spd -= Math.max(0, f.body.fat - .3) * 10; }
  s.mv = typeof moveStars === 'function' ? moveStars(f) : {};
  s.reach = f.reach; s.h = f.h;
  return s;
}

const SPINS = ['sbk', 'shk', 'sbf'];
const STRIKES = {
  jab: { w: 30, d: 3, acc: .12, txt: ['snaps a jab', 'pops the jab', 'lands a double jab'] },
  cross: { w: 22, d: 6, acc: 0, txt: ['lands a straight right', 'fires a cross down the middle', 'cracks him with the cross'] },
  hook: { w: 17, d: 8, acc: -.04, txt: ['lands a heavy left hook', 'cracks a hook on the chin', 'whips a hook around the guard'] },
  upper: { w: 7, d: 9, acc: -.06, txt: ['digs an uppercut', 'splits the guard with an uppercut'] },
  leg: { w: 12, d: 2.5, acc: .08, txt: ['chops the lead leg', 'thuds a calf kick'] },
  body: { w: 9, d: 4, acc: .02, txt: ['sinks a kick to the body', 'digs a body shot'] },
  head: { w: 4, d: 13, acc: -.18, txt: ['lands a HEAD KICK!', 'lands a high kick flush!'] },
  sbk: { w: 0, d: 13, acc: -.14, txt: ['lands a SPINNING BACK KICK to the body!', 'buries a spinning back kick in the gut!'] },
  shk: { w: 0, d: 15, acc: -.2, txt: ['connects with a SPINNING HEEL KICK!', 'wheels round with a spinning heel kick!'] },
  sbf: { w: 0, d: 10, acc: -.12, txt: ['cracks him with a spinning back fist!', 'lands a SPINNING BACK FIST!'] },
  knee: { w: 4, d: 10, acc: -.08, txt: ['drives a knee up the middle', 'lands a flying knee!'] },
};
const MISS = ['swings and misses', 'is just short', 'has it blocked', 'misses wild', 'throws and hits air'];

// how fights end: d damage, c clean knockouts, s submissions, h how badly hurt before the referee steps in. Set so that about 4 in 10 pro fights reach the judges
const FTS = { 5: { d: .61, c: 1, s: .54, h: .9 }, 3: { d: .95, c: 1, s: .75, h: 1 } };
function makeFight(A, B, opt) {
  const FT = { ...FTS[opt.rounds > 3 ? 5 : 3] }, F = [A, B], S = [fightStats(A, opt.mine[0], opt.title), fightStats(B, opt.mine[1], opt.title)], X = cardFx(F, S, opt), bh = [0, 0]; // X: what the newer cards do (cards.js), bh: behind on the scorecards
  const HEADS = { jab: 1, cross: 1, hook: 1, upper: 1, head: 1, shk: 1, sbf: 1 }, BODYS = { body: 1, sbk: 1, knee: 1 };
  const xa = (a, d, k) => (X[a]['a_' + k] + (r === 1 ? X[a].r1a : 0) + (st[d] < 55 ? X[a].tiA : 0) + (bh[a] ? X[a].bhA : 0) - (HEADS[k] ? X[d].dh : 0)) / 100;
  const xd = (a, d, k) => (1 + (X[a]['d_' + k] + (r === 1 ? X[a].r1p : 0) + (r >= 3 ? X[a].r3p : 0) + (hp[a] < 40 ? X[a].lowP : 0)) / 100) * (1 - ((BODYS[k] ? X[d].rb : 0) + (k === 'leg' ? X[d].rl : 0) + (r >= 3 ? X[d].r3r : 0)) / 100);
  if (opt.fire) for (const k of ['str', 'pow', 'wre', 'grp']) S[1][k] += opt.fire * 1.5;
  if (opt.edge) for (let i = 0; i < 2; i++) for (const k in opt.edge[i] || {}) if (k in S[i]) S[i][k] += opt.edge[i][k]; // game-plan matchup (saga.js) // opponent fired up (+) or rattled (−) by the press conference
  for (let i = 0; i < 2; i++) { // form on the night, experience, size
    const f0 = gauss() * 4, fm = f0 < 0 ? f0 * (1 - X[i].steady / 100) : f0, rc = F[i].rec ? allRec(F[i]) : { w: 0, l: 0 }, ex = Math.min(1, (rc.w + rc.l) / 22);
    for (const [k] of ATTRS) S[i][k] += fm + gauss() * 1.4;
    S[i].iq += ex * 4 - 2; S[i].ex = ex;
  }
  for (const [k] of ATTRS) { const m = (S[0][k] + S[1][k]) / 2; S[0][k] = m + (S[0][k] - m) * .8; S[1][k] = m + (S[1][k] - m) * .8; } // no fight is decided on paper
  if (A.wc && B.wc && A.wc !== B.wc) { const la = wcById(A.wc).lim, lb = wcById(B.wc).lim, wd = (la - lb) / ((la + lb) / 2) * 100;
    S[0].pow += wd * .4; S[0].wre += wd * .5; S[0].spd -= wd * .3; S[1].pow -= wd * .4; S[1].wre -= wd * .5; S[1].spd += wd * .3; }
  const refK = gauss() * .05; // referees differ: some stop fights early, some late
  const jw = [0, 1, 2].map(() => ({ s: 1 + gauss() * .18, g: 1 + gauss() * .22, b: gauss() * 1.8 })); // judges: striking vs grappling bias
  const plans = [opt.plans[0], opt.plans[1]];
  const push0 = [0, 0]; // per-round pace boost
  const tgt = ['', ''], tdd = [0, 0]; // corner: strike target focus, takedown-defence stance
  const ln = [A.last, B.last];
  const hp = [100, 100], st = [100, 100], sc = [0, 0], cuts = [0, 0];
  let mo = 0; const ord = [null, null], ordT = [0, 0], obey = [0, 0]; let gen = null; // momentum (+ = red corner), live corner calls
  const ev = []; const cards = [[0, 0], [0, 0], [0, 0]];
  let pos = 'stand', top = -1, gp = 'guard', winner = null, method = '', fr = 0, ftm = '';
  const scG = [0, 0], rtd = [0, 0]; // grappling share of the round score, takedowns landed this round
  const push = (o, r, tick) => { const sg = o.a === 0 ? 1 : -1;
    if (o.k === 'strike' && o.land) mo += sg * ((o.dmg || 0) * 1.6 + (o.crit ? 12 : 0) + (o.kd ? 22 : 0)); else if (o.k === 'td' && o.ok) mo += sg * 9; else if (o.k === 'gnp' && o.land) mo += sg * (o.dmg || 0) * 1.2; else if (o.k === 'sub') mo += sg * 3;
    mo = clamp(mo, -100, 100);
    ev.push({ ...o, kind: o.kind, r, tm: fmtT(300 - tick * 10), hp: [...hp], st: [...st], pos, top, gp, mo, cuts: [...cuts], mt: method || undefined, tt: opt.snap ? tot.map(x => ({ ...x })) : undefined }); };
  const fmtT = s => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;
  const reachD = (S[0].reach - S[1].reach);
  const roundStats = [];

  const tot = [{ l: 0, t: 0, td: 0, tda: 0, sub: 0, ss: 0, sa: 0, kd: 0, ctl: 0 }, { l: 0, t: 0, td: 0, tda: 0, sub: 0, ss: 0, sa: 0, kd: 0, ctl: 0 }];
  const binom = (n, p) => { let k = 0; for (let j = 0; j < n; j++) if (R() < p) k++; return k; };
  const GPM = { guard: { g: .75, s: .7, e: 1.15 }, half: { g: .9, s: .85, e: 1 }, side: { g: 1.05, s: 1, e: .85 }, mount: { g: 1.3, s: 1.2, e: .7 }, back: { g: 1.1, s: 1.6, e: .6 } };
  const ADV = { guard: ['half', 'passes into half guard'], half: ['side', 'passes to side control'], side: [null, ''], mount: ['back', 'takes the back as he turns!'], back: [null, ''] };
  // background volume: jabs, feints, low kicks and combinations between the featured exchanges (stats + judging + slow accumulation)
  function volume(tick) {
    for (let i = 0; i < 2; i++) { const sa = S[i], sd = S[1 - i]; const n = binom(3, clamp((.25 + sa.spd / 260 + sa.str / 400) * (.6 + st[i] / 250) * (plans[i] === 'pressure' ? 1.2 : plans[i] === 'counter' ? .85 : 1) * (1 + X[i].vol / 100), .1, .92));
      if (!n) continue; const lp = clamp(.36 + (sa.str - sd.def) / 190 + (i === 0 ? reachD : -reachD) * .004, .15, .7), k = binom(n, lp);
      tot[i].sa += n; tot[i].ss += k; if (k) { const dm = k * .22 * (.45 + sa.pow / 95) * (1.4 - sd.chn / 100 * .75); hp[1 - i] -= dm * FT.d; sc[i] += k * .55; } }
  }
  let r = 0, tk = 0; const h0 = [100, 100], took = [0, 0]; // damage adds up: half of it is still there after the break
  function runRound() { const g = roundG(); while (!g.next().done); }
  const on = (i, k) => ord[i] === k && obey[i];
  function* roundG() {
    r++; if (r === 3) for (const s of S) if (s.pk.late) for (const k of ['str', 'pow', 'wre', 'grp']) s[k] += s.pk.late;
    sc[0] = sc[1] = 0; scG[0] = scG[1] = 0; rtd[0] = rtd[1] = 0; pos = 'stand'; top = -1;
    for (let i = 0; i < 2; i++) if (cuts[i] >= 3 && R() < .3) { winner = 1 - i; method = 'TKO'; fr = r; ftm = '0:00'; push({ k: 'ko', a: 1 - i, kind: 'cut', txt: `The doctor won't let ${ln[i]} continue — that cut is too deep. TKO (doctor stoppage)!` }, r, 0); return; }
    push({ k: 'round', txt: `Round ${r}` }, r, 0);
    for (let tick = 1; tick <= 30 && winner === null; tick++) {
      if (tick > 1) yield tick;
      tk = tick;
      mo *= .95;
      for (let i = 0; i < 2; i++) { if (ordT[i] > 0) { ordT[i]--; obey[i] = R() < .5 + S[i].iq / 200; if (!ordT[i]) ord[i] = null; } else obey[i] = 0; }
      if (opt.ai1 !== false && !ord[1] && R() < .035) aiCall(1);
      if (on(0, 'survive') || on(1, 'survive')) for (let i = 0; i < 2; i++) if (on(i, 'survive')) { st[i] = clamp(st[i] + .8, 0, 100); hp[i] = clamp(hp[i] + .25, 0, 100); }
      // stamina drain
      for (let i = 0; i < 2; i++) st[i] = clamp(st[i] - (0.9 + push0[i] * .6 + (plans[i] === 'pressure' ? (.4 - S[i].pk.brawl * .04) : 0) + (pos === 'ground' ? .4 : 0) + (on(i, 'pressure') ? .6 : 0) + (on(i, 'finish') ? 1.1 : 0) + (on(i, 'ko') ? 1.15 : 0)) * (1.6 - S[i].car / 100) * (1 - .04 * (S[i].tt.marathon || 0)) * (1 - (pos === 'ground' ? X[i].tireG : X[i].tireS) / 100), 3, 100);
      // quiet moment?
      if (pos === 'stand') volume(tick);
      if (pos === 'ground') tot[top].ctl++;
      if (pos === 'stand' && R() < .3) { if (R() < .25) push({ k: 'move', txt: pick([`${ln[0]} and ${ln[1]} circle, feeling each other out.`, `${ln[R() < .5 ? 0 : 1]} feints and resets.`, 'Big crowd noise as they trade looks.']) }, r, tick); continue; }
      // who acts
      const aggr0 = i => S[i].spd * .45 + S[i].iq * .25 + st[i] * .25 + ({ pressure: 25, counter: -12, strike: 6, wrestle: 8, grapple: 4 }[plans[i]] || 0) + push0[i] * 18 + (r === 1 ? S[i].pk.fastStart : 0) + (r === 1 ? 3 * (S[i].tt.blitz || 0) : 0);
      const aggr = i => Math.max(3, aggr0(i) + (i === 0 ? mo : -mo) * .12 + (on(i, 'pressure') ? 25 : 0) + (on(i, 'finish') ? 38 : 0) + (on(i, 'ko') ? 30 : 0) + (on(i, 'counter') ? -15 : 0) + (on(i, 'survive') ? -30 : 0));
      let a;
      if (pos === 'ground') a = R() < clamp(.62 + (S[top].wre + S[top].grp - S[1 - top].wre - S[1 - top].grp) / 400, .3, .88) ? top : 1 - top;
      else a = R() < aggr(0) / (aggr(0) + aggr(1)) ? 0 : 1;
      const d = 1 - a, sa = S[a], sd = S[d];
      const pl = plans[a];
      const stf = i => .55 + st[i] / 220;

      if (pos === 'stand') {
        const wStrike = sa.str + sa.pow * .3 + ({ strike: 45, pressure: 35, counter: 20, wrestle: -20, grapple: -10 }[pl] || 0);
        const wTD = opt.bk ? 0 : sa.wre * .38 + ({ wrestle: 70, grapple: 45, strike: -30, counter: -25 }[pl] || 0) + (hp[a] < 40 ? 20 : 0) + (on(a, 'takedown') ? 110 : 0) - tdd[a] * 45 - (on(a, 'finish') || on(a, 'body') ? 40 : 0);
        const wCl = opt.bk ? 0 : 8 + sa.pk.cage * .4 + sa.wre * .22 + sa.str * .06 + ({ pressure: 22, wrestle: 18, grapple: 10, counter: -8 }[pl] || 0) + (on(a, 'takedown') ? 20 : 0);
        if (!opt.bk && R() < wCl / (wCl + wStrike + Math.max(5, wTD))) { // tie up
          if (R() < clamp(.45 + sa.pk.cage * .003 + (sa.wre + sa.str * .3 - sd.wre - sd.def * .3) / 200 - X[d].clOut / 100, .2, .85)) { pos = 'clinch'; top = -1; sc[a] += .6; scG[a] += .6; push({ k: 'clinch', a, txt: `${ln[a]} ${pick(['ties up and pushes him to the fence', 'clinches and pins him against the cage', 'grabs a collar tie in close', 'locks up an over-under clinch'])}.` }, r, tick); }
          else push({ k: 'move', a: d, txt: `${ln[d]} ${pick(['frames off and circles out', 'pummels free and resets', 'shoves him off and resets in the centre'])}.` }, r, tick);
        } else if (opt.bk || R() < wStrike / (wStrike + Math.max(5, wTD))) {
          // striking exchange
          const ac = sa.tt.acrobat || 0, isK = k => ['leg', 'body', 'head', 'sbk', 'shk'].includes(k);
          const kind = wpick(Object.keys(STRIKES), k => (SPINS.includes(k) ? (.45 + ac * 1.5) * (1 + (sa.mv[k] || 0) * .25) : STRIKES[k].w * (1 + (sa.mv[k] || 0) * .04)) * (1 + X[a]['w_' + k] / 100) * (k === 'body' && on(a, 'body') ? 5 : 1) * (1 + (k === 'body' ? sa.pk.liver / 50 : k === 'leg' ? sa.pk.legs / 60 : 0)) * (tgt[a] === 'head' && ['cross', 'hook', 'upper', 'head'].includes(k) ? 2.2 : tgt[a] === 'body' && (k === 'body' || k === 'sbk') ? 4 : tgt[a] === 'legs' && k === 'leg' ? 4 : 1) * (on(a, 'finish') && ['hook', 'cross', 'upper', 'knee'].includes(k) ? 1.8 : 1) * (on(a, 'ko') && ['hook', 'cross', 'upper', 'head', 'knee'].includes(k) ? 2.2 : 1) * (k === 'head' && sa.spd + sa.str < 120 ? .3 : 1) * (isK(k) ? 1 + ac * .15 : 1));
          const K = STRIKES[kind];
          const acc = clamp(.36 + K.acc + (kind === 'jab' || kind === 'cross' ? sa.pk.jab / 100 : 0) + (a === 0 ? mo : -mo) / 1100 - (on(d, 'survive') ? .08 : 0) - (on(a, 'finish') ? .04 : 0) - (on(a, 'ko') ? .02 : 0) + (on(d, 'ko') ? .06 : 0) + (sa.str - sd.def) / 200 + (sa.iq - sd.iq) / 500 + (a === 0 ? reachD : -reachD) * .006 + (st[a] - st[d]) / 400 + (100 - hp[d]) / 600 + [0, .02, .04, .06][sa.tt.sniper || 0] + (isK(kind) ? [0, .02, .04, .06][ac] : 0) - [0, .02, .03, .05][sd.tt.slick || 0] + xa(a, d, kind), .08, .88);
          tot[a].t++; { const n = 1 + binom(2, .3 + sa.spd / 250); tot[a].sa += n; tot[a].ss += binom(n - 1, acc * .8); }
          if (R() < Math.min(.92, acc * (1 + mvB(sa, kind)))) {
            tot[a].l++; tot[a].ss++;
            let dmg = (opt.bk ? 1.6 : 1.3) * K.d * (.45 + sa.pow / 95) * rf(.7, 1.3) * (1.4 - sd.chn / 100 * .75) * stf(a) * (1 + mvB(sa, kind) + (sa.ck.dmg || 0)) * (pl === 'pressure' ? 1 + sa.pk.brawl / 100 : 1) * (1 + (kind === 'leg' ? sa.pk.legs : kind === 'body' ? sa.pk.liver : 0) / 100) * (1 - sd.pk.skin / 100) * (hp[d] < 45 ? 1 + sa.pk.killer / 100 : 1) * xd(a, d, kind);
            let crit = false;
            if (['cross', 'hook', 'upper', 'head', 'knee', 'shk', 'sbf'].includes(kind) && R() < (.065 + sa.pow / 1000 + sa.pk.t_koPower / 100) * (1 + .06 * (sa.tt.headhunter || 0)) * (.75 + st[a] / 250) * (r === 1 ? 2.3 : r === 2 ? 1.3 : 1) * (on(a, 'ko') ? 3.2 : 1) * (on(d, 'ko') ? 1.7 : 1) * (1 - X[d].cr / 100)) { dmg *= 2.4; crit = true; }
            if (kind === 'body' || kind === 'sbk') st[d] -= dmg * 1.2 * (1 + sa.pk.liver / 125) * (1 + [0, .1, .17, .25][sa.tt.bodysnatcher || 0]);
            if (kind === 'leg') { const lk = (1 + sa.pk.legs / 40) * (1 - X[d].rl / 100); sd.spd = Math.max(10, sd.spd - .6 * lk); st[d] -= lk; }
            hp[d] -= dmg * FT.d; sc[a] += dmg + (crit ? 6 : 0);
            if (dmg > 7 && ['cross', 'hook', 'upper', 'knee', 'head', 'shk', 'sbf'].includes(kind) && R() < (opt.bk ? .18 : crit ? .12 : .045) * (1 - sd.pk.skin * .04) * (1 + X[a].cut / 100)) { cuts[d]++; push({ k: 'strike', a, kind, land: true, dmg: 0, txt: `${ln[d]} is CUT${cuts[d] > 1 ? ' again' : ''} — blood everywhere!` }, r, tick);
              if (cuts[d] >= 3 && R() < .45) { winner = a; method = 'TKO'; fr = r; ftm = fmtT(tick * 10); push({ k: 'ko', a, kind, txt: `The doctor stops it — ${ln[d]} can't see out of that cut!` }, r, tick); break; } }
            let kd = false;
            if (crit || hp[d] < 30) {
              const koP = clamp((crit ? .38 : .05) + refK + (40 - hp[d]) / 85 + sa.pk.killer * .01 - (sd.chn - 50) / 220 - sd.pk.t_ironChin * .02 - X[d].koR / 100 + (on(a, 'ko') ? .16 : 0) + (on(d, 'ko') ? .17 : 0), 0, .95) * FT.c;
              if (hp[d] <= 0 || R() < koP) { winner = a; tot[a].kd++; method = crit && R() < .6 ? 'KO' : 'TKO'; fr = r; ftm = fmtT(tick * 10); push({ k: 'ko', a, kind, txt: `${ln[a]} ${pick(K.txt)} — ${ln[d]} IS DOWN! The referee waves it off!`, dmg }, r, tick); break; }
              if (crit) { kd = true; sc[a] += 10; tot[a].kd++; }
            }
            push({ k: 'strike', a, kind, land: true, crit, kd, dmg, txt: kd ? `${ln[a]} ${pick(K.txt)} — ${ln[d]} drops! He's hurt!` : `${ln[a]} ${pick(K.txt)}`.replace(/([^.!?])$/, '$1.') }, r, tick);
            if (kd) { pos = 'ground'; top = a; push({ k: 'pounce', a, txt: `${ln[a]} jumps on top looking to finish!` }, r, tick); }
          } else {
            push({ k: 'strike', a, kind, land: false, txt: `${ln[a]} ${pick(MISS)}.` }, r, tick);
            // counter
            if (R() < .12 + (plans[d] === 'counter' ? .2 : 0) + (on(d, 'counter') ? .18 : 0) + sd.pk.counter / 100 + (sd.iq - sa.iq) / 300 - X[a].noC / 100) {
              const dmg = 5 * (.45 + sd.pow / 95) * rf(.7, 1.3) * (1.4 - sa.chn / 100 * .75) * (1 + X[d].ctrD / 100);
              hp[a] -= dmg * FT.d; sc[d] += dmg + 1; tot[d].ss++; tot[d].sa++;
              push({ k: 'strike', a: d, kind: 'cross', land: true, dmg, txt: `${ln[d]} makes him pay with a counter!` }, r, tick);
              if (hp[a] <= 0) { winner = d; tot[d].kd++; method = 'KO'; fr = r; ftm = fmtT(tick * 10); push({ k: 'ko', a: d, kind: 'hook', txt: `Counter-shot lands flush — ${ln[a]} is OUT!` }, r, tick); break; }
            }
          }
        } else {
          const hd = (a === 0 ? 1 : -1) * (S[0].h - S[1].h);
          const p = clamp(.32 + (sa.wre - sd.wre) / 150 - (sd.def - 50) / 900 + (st[a] - st[d]) / 300 - hd * .006 + (100 - hp[d]) / 400 + sa.pk.chain / 100 + [0, .02, .04, .06][sa.tt.bulldozer || 0] - [0, .02, .04, .06][sd.tt.sprawl || 0] + ((r === 1 ? X[a].td1 : 0) + (st[d] < 55 ? X[a].tdT : 0)) / 100, .05, .85) * (1 + mvB(sa, 'td') + (sa.ck.td || 0)) * (1 - tdd[d] * .35);
          st[a] -= 2 - sa.pk.chain * .1;
          tot[a].tda++;
          if (R() < p) { tot[a].td++; rtd[a]++; pos = 'ground'; top = a; gp = R() < .45 ? 'half' : 'guard'; sc[a] += 5; if (X[a].slam) hp[d] = Math.max(1, hp[d] - X[a].slam); scG[a] += 5; push({ k: 'td', a, ok: true, txt: `${ln[a]} ${pick(['shoots a double-leg and gets it!', 'chains to a single and finishes', 'hits a beautiful trip takedown', 'scoops him up and slams him!'])}` }, r, tick); }
          else { sc[d] += 1.5; st[a] -= Math.max(0, 1 - sa.pk.chain * .2); push({ k: 'td', a, ok: false, txt: `${ln[a]} shoots, but ${ln[d]} ${pick(['sprawls hard', 'stuffs it', 'defends against the fence'])}.` }, r, tick); }
        }
      } else if (pos === 'clinch') {
        const c = wpick(['k', 'd', 't', 'c', 'b'], x => Math.max(3, { k: 22 + sa.str * .25 + (sa.mv.knee || 0) * 4, d: 16 + sa.str * .2, t: sa.wre * .33 + ({ wrestle: 24, grapple: 16 }[pl] || 0) + (on(a, 'takedown') ? 60 : 0), c: 18 + sa.wre * .25, b: 14 + ({ strike: 25, counter: 25 }[pl] || 0) + (on(a, 'survive') ? 30 : 0) }[x]));
        if (c === 'k' || c === 'd') {
          const kind = c === 'k' ? 'knee' : pick(['upper', 'hook']), K = STRIKES[kind]; tot[a].t++; tot[a].sa += 2;
          if (R() < clamp(.48 + (sa.str - sd.def) / 170 + (st[a] - st[d]) / 400 + X[a].clA / 100, .2, .88)) {
            const dmg = (1 + sa.pk.cage / 100) * (c === 'k' ? (1 + X[a].clK / 100) * (1 - X[d].rb / 100) : 1) * (c === 'k' ? .75 : .55) * K.d * (.45 + sa.pow / 95) * rf(.7, 1.3) * (1.4 - sd.chn / 100 * .75) * stf(a) * (1 + mvB(sa, kind) + (sa.ck.dmg || 0));
            tot[a].l++; tot[a].ss += 1 + binom(1, .5); hp[d] -= dmg * FT.d; sc[a] += dmg + .5; if (c === 'k' && R() < .4) st[d] -= dmg * .8;
            if (hp[d] <= 0 || hp[d] < 18 * FT.h && R() < .25 + refK) { winner = a; method = 'TKO'; fr = r; ftm = fmtT(tick * 10); push({ k: 'ko', a, kind, txt: `${ln[a]} ${c === 'k' ? 'drives knee after knee' : 'unloads in close'} — ${ln[d]} folds against the fence! TKO!`, dmg }, r, tick); break; }
            push({ k: 'strike', a, kind, land: true, dmg, cl: true, txt: `${ln[a]} ${c === 'k' ? pick(['drives a knee to the body from the clinch', 'lands a knee up the middle', 'digs knees into the thigh']) : pick(['lands short dirty boxing on the break', 'cracks an uppercut inside the clinch', 'hammers short hooks in close'])}.` }, r, tick);
          } else push({ k: 'strike', a, kind, land: false, cl: true, txt: `${ln[d]} ${pick(['controls the wrists and smothers it', 'blocks the knee with his thigh', 'ducks his head and ties up'])}.` }, r, tick);
        } else if (c === 't') {
          tot[a].tda++; st[a] -= 2;
          const p = clamp(.33 + sa.pk.chain / 100 + (sa.wre - sd.wre) / 140 + (st[a] - st[d]) / 300 + [0, .02, .04, .06][sa.tt.bulldozer || 0] - [0, .02, .04, .06][sd.tt.sprawl || 0] + (X[a].tdc - X[d].tddc + (st[d] < 55 ? X[a].tdT : 0)) / 100, .06, .8) * (1 + mvB(sa, 'td') + (sa.ck.td || 0));
          if (R() < p) { tot[a].td++; rtd[a]++; pos = 'ground'; top = a; gp = R() < .5 ? 'half' : 'guard'; sc[a] += 5; if (X[a].slam) hp[d] = Math.max(1, hp[d] - X[a].slam); scG[a] += 5; push({ k: 'td', a, ok: true, cl: true, txt: `${ln[a]} ${pick(['hits a trip from the clinch!', 'drags him down off the fence', 'locks his hands and takes him down!', 'gets the outside trip and lands on top'])}` }, r, tick); }
          else { sc[d] += 1; push({ k: 'td', a, ok: false, cl: true, txt: `${ln[a]} looks for the trip but ${ln[d]} ${pick(['balances on the fence', 'whizzers out of it', 'stays upright'])}.` }, r, tick); }
        } else if (c === 'c') { sc[a] += 1; scG[a] += 1; tot[a].ctl++; st[d] = Math.max(3, st[d] - 1.2 - X[a].clDr); push({ k: 'clinch', a, txt: `${ln[a]} ${pick(['grinds him against the cage', 'leans his weight on him at the fence', 'controls the wrists against the cage'])}.` }, r, tick); }
        else { pos = 'stand'; top = -1; push({ k: 'move', a, txt: `${ln[a]} ${pick(['breaks off the clinch', 'spins off the fence', 'separates with an elbow on the break'])}.` }, r, tick); }
        if (pos === 'clinch' && R() < .06) { pos = 'stand'; push({ k: 'move', a: 0, txt: 'The referee separates them.' }, r, tick); }
      } else { // ground
        const isTop = a === top, gm = GPM[gp] || GPM.guard;
        if (isTop) {
          const wG = sa.pow + sa.pk.gnp * .6 + ({ pressure: 40, wrestle: 25 }[pl] || 0) + (hp[d] < 40 ? 40 : 0) + (on(a, 'finish') ? 60 : 0);
          const wS = sa.grp * .45 + ({ grapple: 45 }[pl] || 0) - 8;
          const wC = (ADV[gp] && ADV[gp][0] || gp === 'side' ? 40 : 12) + sa.wre * .4;
          const c = wpick(['g', 's', 'c'], x => Math.max(5, { g: wG, s: wS, c: wC }[x]));
          if (c === 'g') {
            if (R() < clamp((.52 + (sa.grp + sa.wre - sd.grp - sd.wre) / 400) * (.75 + gm.g * .25), .2, .88)) {
              tot[a].ss += 1 + binom(2, .45); tot[a].sa += 3;
              const dmg = gm.g * 5.4 * (1 + (sa.pk.gnp + (gp === 'mount' || gp === 'back' ? X[a].gM : 0)) / 100) * (1 - X[d].rg / 100) * (.45 + sa.pow / 95) * rf(.6, 1.3) * (1.35 - sd.chn / 100 * .6) * stf(a) * (1 + mvB(sa, 'gnp') + (sa.ck.dmg || 0));
              hp[d] -= dmg * FT.d; sc[a] += dmg + .5;
              if (hp[d] < 22 * FT.h && R() < .4 + refK + (gp === 'mount' ? .15 : 0) || hp[d] <= 0) { winner = a; method = 'TKO'; fr = r; ftm = fmtT(tick * 10); push({ k: 'ko', a, kind: 'gnp', txt: `${ln[a]} rains down punches — ${ln[d]} can't defend himself. TKO!` }, r, tick); break; }
              push({ k: 'gnp', a, land: true, dmg, txt: `${ln[a]} ${pick(['lands heavy ground and pound', 'drops elbows from the top', 'postures up and lands a big shot', 'traps a wrist and punches through', 'lands short shots along the fence', 'slips a hand free and lands twice', 'leans on him and lands a hammerfist'])}.` }, r, tick);
            } else push({ k: 'gnp', a, land: false, txt: `${ln[d]} ${pick(['ties up the arms from the bottom', 'holds on tight and waits for the referee', 'gets a knee in the way', 'covers up well', 'moves his head and it hits the mat'])}.` }, r, tick);
          } else if (c === 's') {
            const sub = gp === 'back' ? (R() < .75 ? 'Rear-Naked Choke' : 'Body Triangle Choke') : gp === 'guard' ? pick(['Guillotine Choke', "D'Arce Choke", 'Kimura']) : pick(SUBS.filter(x => x !== 'Rear-Naked Choke'));
            tot[a].sub++;
            const p = gm.s * .8 * (1 + (sa.pk.subHunter + (gp === 'back' ? X[a].subB : 0) + (st[d] < 55 ? X[a].subT : 0)) / 100) * (1 - X[d].subR / 100) * (1 + .06 * (sa.tt.choke || 0)) * clamp(.022 + (sa.grp - sd.grp) / 300 + (100 - st[d]) / 1100 + (100 - hp[d]) / 1100, .006, .28) * (1 + mvB(sa, 'sub') + (sa.ck.sub || 0));
            sc[a] += 2; st[a] -= 2;
            if (R() < p * FT.s) { winner = a; method = 'Submission'; fr = r; ftm = fmtT(tick * 10); push({ k: 'sub', a, ok: true, sub, txt: `${ln[a]} locks in ${aN(sub)}... ${ln[d]} TAPS!` }, r, tick); break; }
            push({ k: 'sub', a, ok: false, sub, txt: `${ln[a]} hunts ${aN(sub)} but ${ln[d]} escapes.` }, r, tick);
            if (R() < .25) { pos = 'stand'; top = -1; push({ k: 'up', a: d, txt: `They scramble back to the feet.` }, r, tick); }
          } else {
            sc[a] += 1.8; scG[a] += 1.8; if (X[a].ctlS) st[d] = Math.max(3, st[d] - X[a].ctlS);
            let nx = ADV[gp] && ADV[gp][0], tx = ADV[gp] && ADV[gp][1];
            if (gp === 'side') { nx = R() < .6 ? 'mount' : 'back'; tx = nx === 'mount' ? 'moves to full mount!' : 'takes the back!'; }
            if (nx && R() < clamp(.32 + (sa.grp - sd.grp) / 160 + (sa.wre - sd.wre) / 300 + X[a].pass / 100, .08, .75)) { gp = nx; sc[a] += 2; scG[a] += 2; push({ k: 'ctrl', a, gp, txt: `${ln[a]} ${tx}` }, r, tick); }
            else push({ k: 'ctrl', a, gp, txt: `${ln[a]} ${pick({ guard: ['works from inside the guard', 'postures up in the guard'], half: ['grinds from half guard', 'flattens him out in half guard'], side: ['pins him in side control', 'drives a shoulder into the jaw from side control'], mount: ['sits heavy in full mount', 'controls from mount'], back: ['hunts the neck from the back', 'keeps the hooks in from the back'] }[gp] || ['keeps top control'])}.` }, r, tick);
          }
        } else {
          // bottom fighter acts
          if ((gp === 'guard' || gp === 'half' && R() < .3) && R() < .18 + sa.pk.guard / 600 + (sa.grp > sd.grp ? .12 : 0) && pl !== 'strike') {
            const sub = pick(['Triangle Choke', 'Armbar', 'Guillotine Choke', 'Kimura', 'Heel Hook']);
            const p = clamp(.012 + (sa.grp - sd.grp) / 320, .004, .18) * (1 + (sa.pk.guard + (st[d] < 55 ? X[a].subT : 0)) / 100) * (1 - X[d].subR / 100) * (1 + mvB(sa, 'sub') + (sa.ck.sub || 0));
            sc[a] += 1.5;
            if (R() < p * FT.s) { winner = a; method = 'Submission'; fr = r; ftm = fmtT(tick * 10); push({ k: 'sub', a, ok: true, sub, txt: `From his back, ${ln[a]} snatches ${aN(sub)}! TAP! What a reversal!` }, r, tick); break; }
            push({ k: 'sub', a, ok: false, sub, txt: `${ln[a]} throws up ${aN(sub)} off his back — no dice.` }, r, tick);
          } else {
            const p = (1 - sd.pk.hips / 100) * gm.e * clamp(.22 + (on(a, 'survive') ? .15 : 0) + sa.pk.scrambler / 100 + (sa.wre + sa.spd - sd.wre - sd.grp) / 260 + (st[a] - st[d]) / 300, .05, .7);
            if ((gp === 'guard' || gp === 'half') && R() < p * .3 * (.6 + sa.grp / 120) * (1 + X[a].swp / 100)) { top = a; gp = 'guard'; sc[a] += 3; scG[a] += 3; push({ k: 'ctrl', a, gp, sweep: true, txt: `${ln[a]} ${pick(['hits a beautiful sweep and comes up on top!', 'reverses the position — now HE is on top!', 'hits a scissor sweep. The tables have turned.'])}` }, r, tick); }
            else if (R() < p) { pos = 'stand'; top = -1; sc[a] += 1; push({ k: 'up', a, txt: `${ln[a]} ${pick(['wall-walks back to his feet', 'hits a sweep and stands', 'explodes back up'])}.` }, r, tick); }
            else { sc[d] += 1.3; scG[d] += 1.3; push({ k: 'ctrl', a: d, gp, txt: `${ln[d]} ${pick(['keeps him pinned down', 'rides out the escape and stays on top', 'puts his weight back where it hurts', 'will not let him up', 'follows every turn'])}.` }, r, tick); }
          }
        }
        if (pos === 'ground' && R() < .05) { pos = 'stand'; top = -1; push({ k: 'up', a: 0, txt: 'The referee stands them up for inactivity.' }, r, tick); }
      }
      hp[0] = Math.max(hp[0], 0); hp[1] = Math.max(hp[1], 0);
    }
    if (winner !== null) return;
    // score round
    const rs = [];
    for (let j = 0; j < 3; j++) {
      const J = jw[j], st0 = sc[0] - scG[0], st1 = sc[1] - scG[1];
      const df = (st0 - st1) * J.s + (scG[0] - scG[1]) * J.g + J.b + X[0].jdg - X[1].jdg + gauss() * 4.6;
      let s0 = 10, s1 = 10;
      const dom = Math.abs(df) > 46 && (Math.abs(sc[0] - sc[1]) > 40);
      if (df > 0) s1 = dom ? 8 : 9; else s0 = dom ? 8 : 9;
      cards[j][0] += s0; cards[j][1] += s1; rs.push([s0, s1]);
    }
    roundStats.push(rs); { const q = cards.reduce((s, c) => s + Math.sign(c[0] - c[1]), 0); bh[0] = q < 0; bh[1] = q > 0; }
    // between rounds recovery
    for (let i = 0; i < 2; i++) { st[i] = clamp(st[i] + 18 + S[i].car / 6 + (S[i].ck.rec || 0) + S[i].pk.wind + (X[i].recL && rs.filter(x => x[i] < x[1 - i]).length >= 2 ? X[i].recL : 0), 0, 100); if (cuts[i] && R() < X[i].cuth / 100) cuts[i]--; took[i] += Math.max(0, h0[i] - hp[i]); hp[i] = clamp(Math.min(hp[i] + 9 + S[i].pk.wind * .4 + S[i].chn / 20 + 2 * (S[i].tt.ironwill || 0), Math.max(hp[i], 100 - took[i] * .5)), 0, 100); h0[i] = hp[i]; }
    push({ k: 'bell', txt: `End of round ${r}. Judges: ${rs.map(x => x.join('-')).join(', ')}` }, r, 30);
  }
  function corner(i, c) { // c: {plan, pace:'push'|'calm'|'' }
    push0[i] = 0;
    if (c.plan) plans[i] = c.plan;
    if (c.pace === 'push') push0[i] = 1;
    if (c.pace === 'calm') { const q = c.cq || 0; st[i] = clamp(st[i] + 12 + q * 6, 0, 100); hp[i] = clamp(hp[i] + 3 + q * 3, 0, 100); push0[i] = -.6; }
    if (c.pace === 'broke') { push0[i] = 1.7; S[i].pow += 4; S[i].def -= 5; st[i] = clamp(st[i] - 6, 0, 100); }
    if (c.pace === 'cut' && cuts[i] > 0) { if (R() < .6 + (c.cutman || 0) * .12) cuts[i]--; if (cuts[i] > 0 && R() < .5) cuts[i]--; }
    if (c.cutw && cuts[i] > 0) { if (c.cutw === 'full') { cuts[i] = Math.max(0, cuts[i] - (R() < .8 + (c.cutman || 0) * .1 ? 2 : 1)); st[i] = clamp(st[i] - 8, 0, 100); } else if (R() < .45 + (c.cutman || 0) * .15) cuts[i]--; }
    tgt[i] = c.tgt || ''; tdd[i] = c.tdd ? 1 : 0;
  }
  function towel(i) { if (winner !== null) return; winner = 1 - i; method = 'TKO'; fr = r; ftm = '5:00'; gen = null; push({ k: 'ko', a: 1 - i, kind: 'towel', txt: `${ln[i]}'s corner throws in the towel! The fight is over.` }, r, 30); }
  function aiCorner(i) {
    const lead = roundStats.reduce((t, rs) => t + rs.filter(x => x[i] > x[1 - i]).length - rs.filter(x => x[i] < x[1 - i]).length, 0);
    let plan = '';
    if (R() < .4 + S[i].iq / 250) { // read the fight and adjust
      if (rtd[1 - i] >= 2 && S[i].wre < S[1 - i].wre) plan = S[i].str >= S[i].grp ? 'counter' : 'grapple'; // keep it standing / work off the back
      else if (lead < 0 && S[i].wre > S[1 - i].wre + 6 && plans[i] !== 'wrestle') plan = 'wrestle';
      else if (lead < 0 && S[i].str + S[i].pow * .5 > S[1 - i].str + S[1 - i].pow * .5 + 6 && plans[i] !== 'strike') plan = 'strike';
    }
    corner(i, { plan, pace: cuts[i] >= 2 ? 'cut' : lead < 0 && r >= opt.rounds - 1 ? 'push' : hp[i] < 45 ? 'calm' : '' });
  }
  function km(o) { // one big moment, answered by the corner (keep.js)
    if (winner !== null) return; for (const k of ['d', 'c', 's']) FT[k] *= .94; // a big moment can end it by itself, so the rest of the fight is a little less wild
    for (let i = 0; i < 2; i++) { if (o.hp) hp[i] = clamp(hp[i] + (o.hp[i] || 0), 4, 100); if (o.st) st[i] = clamp(st[i] + (o.st[i] || 0), 3, 100); if (o.sc) sc[i] += o.sc[i] || 0; if (o.cut) cuts[i] = clamp(cuts[i] + (o.cut[i] || 0), 0, 4); }
    if (o.at) { pos = o.at; top = o.top == null ? -1 : o.top; gp = o.gp || 'guard'; }
    if (o.pt) for (const c of cards) { c[0] += o.pt[0]; c[1] += o.pt[1]; }
    if (o.buf) for (const k in o.buf) S[0][k] += o.buf[k];
    if (o.kd) { tot[o.a].kd++; tot[o.a].ss++; tot[o.a].sa++; } if (o.k === 'td' && o.ok) { tot[o.a].td++; tot[o.a].tda++; }
    if (o.how) { winner = o.a; method = o.how; fr = r; ftm = fmtT(tk * 10); gen = null; if (o.how !== 'Submission') hp[1 - o.a] = 0; else tot[o.a].sub++; }
    if (o.mo) mo = clamp(mo + o.mo, -100, 100);
    push({ k: o.k || 'move', a: o.a || 0, kind: o.kind, sub: o.sub, ok: o.ok, land: o.land, kd: o.kd, gp: o.gp, txt: o.txt, km: 1 }, r, tk);
  }
  function call(i, k) { ord[i] = k; ordT[i] = 7; obey[i] = 0; }
  function aiCall(i) { const me = i === 0 ? 1 : -1; call(i, hp[1 - i] < 38 ? 'finish' : hp[i] < 35 ? 'survive' : mo * me < -30 ? 'counter' : S[i].wre > S[i].str + 8 ? 'takedown' : S[i].pow > 68 && R() < .3 ? 'ko' : R() < .5 ? 'pressure' : 'body'); }
  function tick() { if (winner !== null) return true; if (!gen) gen = roundG(); const n = ev.length; let d = false; while (!d && ev.length === n) d = gen.next().done; if (d) gen = null; return d; }
  function finish() {
  let dec = '';
  if (winner === null) {
    const votes = cards.map(c => c[0] > c[1] ? 0 : c[1] > c[0] ? 1 : -1);
    const v0 = votes.filter(v => v === 0).length, v1 = votes.filter(v => v === 1).length;
    winner = v0 >= 2 ? 0 : v1 >= 2 ? 1 : -1;
    method = 'Decision';
    dec = winner === -1 ? 'Draw' : (v0 === 3 || v1 === 3) ? 'Unanimous' : (Math.min(v0, v1) === 1) ? 'Split' : 'Majority';
    fr = opt.rounds; ftm = '5:00';
    push({ k: 'end', txt: winner === -1 ? `It's a DRAW! (${cards.map(c => c.join('-')).join(', ')})` : `${ln[winner]} wins by ${dec} Decision (${cards.map(c => c[winner] + '-' + c[1 - winner]).join(', ')})`, winner }, fr, 30);
  } else { const [a, b] = ftm.split(':'); push({ k: 'end', txt: `${ln[winner]} wins by ${method}, Round ${fr} (${ftm})`, winner }, fr, (a * 60 + +b) / 10); }
  return { ev, winner, method, round: fr, time: ftm, dec, cards, hp: [...hp], tot, rs: roundStats };
  }
  return {
    ev, hp, st, plans, cards, roundStats, tot,
    get r() { return r; }, get tk() { return tk; }, get pos() { return pos; }, get top() { return top; }, get gp() { return gp; }, get mo() { return mo; }, get cuts() { return cuts; }, get ord() { return ord[0]; }, get live() { return !!gen; }, get done() { return winner !== null || (r >= opt.rounds && !gen); },
    step() { const n = ev.length; runRound(); return ev.slice(n); },
    corner, aiCorner, finish, call, tick, towel, km, get S() { return S; }
  };
}

function simFight(A, B, opt) {
  const m = makeFight(A, B, opt);
  while (!m.done) { m.step(); if (!m.done) { m.aiCorner(0); m.aiCorner(1); } }
  return m.finish();
}


function simTourney(f) {
  const score = f.a.grp * .5 + f.a.wre * .4 + f.a.iq * .2 + f.a.car * .2;
  const base = 16 + (age(f) - 12) * 3.5;
  for (let m = 0; m < 3; m++) {
    const opp = (base + m * 3 + gauss() * 6) * 1.3;
    if (R() > sig((score - opp) / 5)) return { place: [4, 3, 2][m] };
  }
  return { place: 1 };
}
