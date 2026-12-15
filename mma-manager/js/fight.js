// ===== Fight simulation =====
const sig = x => 1 / (1 + Math.exp(-x));

function cutInfo(f) {
  const lim = wcById(f.wc).lim;
  const over = (f.wt - lim) / lim * 100;
  const diet = DIETS.find(d => d.id === f.diet) || DIETS[0];
  const allow = 8 + diet.cut + facLvl('kitchen') * 2 + facLvl('sauna') * 2 + (has(f, 'cutter') ? 6 : 0);
  const pen = Math.max(0, over - allow) * 2.5;
  return { over, allow, pen, miss: over > allow + 6 };
}

function autoPlan(f) {
  const a = f.a;
  const best = Math.max(a.str + a.pow * .5, a.wre * 1.4, a.grp * 1.4);
  if (has(f, 'hothead')) return 'pressure';
  if (best === a.wre * 1.4) return 'wrestle';
  if (best === a.grp * 1.4) return 'grapple';
  return a.iq > 60 && a.def > a.pow ? 'counter' : R() < .5 ? 'strike' : 'balanced';
}

function fightStats(f, mine, title) {
  const s = { ...f.a };
  const cut = mine ? cutInfo(f) : { pen: rf(0, 4) };
  s.car = Math.max(5, s.car - cut.pen - (mine ? f.fatigue * .2 : 0));
  s.chn = Math.max(5, s.chn - cut.pen * .6);
  if (has(f, 'ironChin')) s.chn += 6;
  if (!mine && !f.perks && !f.temp) { const ks = Object.keys(PERKS); f.perks = []; for (let n = clamp(Math.floor((ovr(f) - 48) / 7), 0, 5); n > 0; n--) { const k = pick(ks); if (!f.perks.includes(k)) f.perks.push(k); } }
  const pk = {}; (f.perks || []).forEach(p => pk[p] = 1); s.pk = pk;
  s.tt = {}; for (const x of f.tt || []) s.tt[x.id] = x.t;
  if (pk.heavyHands) s.pow += 6;
  if (pk.ironLungs) s.car += 8;
  if (pk.granite) s.chn += 8;
  if (pk.tdMachine) s.wre += 5;
  if (pk.champHeart && title) for (const [k] of ATTRS) s[k] += 4;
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
  jab: { w: 30, d: 3, acc: .12, txt: ['snaps a jab', 'pops the jab', 'double jab lands'] },
  cross: { w: 22, d: 6, acc: 0, txt: ['lands a straight right', 'fires a cross down the middle', 'cracks him with the cross'] },
  hook: { w: 17, d: 8, acc: -.04, txt: ['lands a heavy left hook', 'cracks a hook on the chin', 'whips a hook around the guard'] },
  upper: { w: 7, d: 9, acc: -.06, txt: ['digs an uppercut', 'uppercut splits the guard'] },
  leg: { w: 12, d: 2.5, acc: .08, txt: ['chops the lead leg', 'thuds a calf kick'] },
  body: { w: 9, d: 4, acc: .02, txt: ['sinks a kick to the body', 'digs a body shot'] },
  head: { w: 4, d: 13, acc: -.18, txt: ['HEAD KICK lands!', 'lands a high kick flush!'] },
  sbk: { w: 0, d: 13, acc: -.14, txt: ['SPINNING BACK KICK lands to the body!', 'buries a spinning back kick in the gut!'] },
  shk: { w: 0, d: 15, acc: -.2, txt: ['SPINNING HEEL KICK CONNECTS!', 'wheels round with a spinning heel kick!'] },
  sbf: { w: 0, d: 10, acc: -.12, txt: ['spinning back fist cracks him!', 'lands a SPINNING BACK FIST!'] },
  knee: { w: 4, d: 10, acc: -.08, txt: ['drives a knee up the middle', 'flying knee connects!'] },
};
const MISS = ['swings and misses', 'is just short', 'gets blocked', 'misses wild', 'is slipped'];

function makeFight(A, B, opt) {
  const F = [A, B], S = [fightStats(A, opt.mine[0], opt.title), fightStats(B, opt.mine[1], opt.title)];
  if (opt.fire) for (const k of ['str', 'pow', 'wre', 'grp']) S[1][k] += opt.fire * 1.5; // opponent fired up (+) or rattled (−) by the press conference
  const plans = [opt.plans[0], opt.plans[1]];
  const push0 = [0, 0]; // per-round pace boost
  const ln = [A.last, B.last];
  const hp = [100, 100], st = [100, 100], sc = [0, 0], cuts = [0, 0];
  let mo = 0; const ord = [null, null], ordT = [0, 0], obey = [0, 0]; let gen = null; // momentum (+ = red corner), live corner calls
  const ev = []; const cards = [[0, 0], [0, 0], [0, 0]];
  let pos = 'stand', top = -1, winner = null, method = '', fr = 0, ftm = '';
  const push = (o, r, tick) => { const sg = o.a === 0 ? 1 : -1;
    if (o.k === 'strike' && o.land) mo += sg * ((o.dmg || 0) * 1.6 + (o.crit ? 12 : 0) + (o.kd ? 22 : 0)); else if (o.k === 'td' && o.ok) mo += sg * 9; else if (o.k === 'gnp' && o.land) mo += sg * (o.dmg || 0) * 1.2; else if (o.k === 'sub') mo += sg * 3;
    mo = clamp(mo, -100, 100);
    ev.push({ ...o, kind: o.kind, r, tm: fmtT(300 - tick * 10), hp: [...hp], st: [...st], pos, top, mo, cuts: [...cuts] }); };
  const fmtT = s => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;
  const reachD = (S[0].reach - S[1].reach);
  const roundStats = [];

  const tot = [{ l: 0, t: 0, td: 0, sub: 0 }, { l: 0, t: 0, td: 0, sub: 0 }];
  let r = 0;
  function runRound() { const g = roundG(); while (!g.next().done); }
  const on = (i, k) => ord[i] === k && obey[i];
  function* roundG() {
    r++;
    sc[0] = sc[1] = 0; pos = 'stand'; top = -1;
    for (let i = 0; i < 2; i++) if (cuts[i] >= 3 && R() < .3) { winner = 1 - i; method = 'TKO'; fr = r; ftm = '0:00'; push({ k: 'ko', a: 1 - i, kind: 'cut', txt: `The doctor won't let ${ln[i]} continue — that cut is too deep. TKO (doctor stoppage)!` }, r, 0); return; }
    push({ k: 'round', txt: `Round ${r}` }, r, 0);
    for (let tick = 1; tick <= 30 && winner === null; tick++) {
      if (tick > 1) yield tick;
      mo *= .95;
      for (let i = 0; i < 2; i++) { if (ordT[i] > 0) { ordT[i]--; obey[i] = R() < .5 + S[i].iq / 200; if (!ordT[i]) ord[i] = null; } else obey[i] = 0; }
      if (opt.ai1 !== false && !ord[1] && R() < .035) aiCall(1);
      if (on(0, 'survive') || on(1, 'survive')) for (let i = 0; i < 2; i++) if (on(i, 'survive')) { st[i] = clamp(st[i] + .8, 0, 100); hp[i] = clamp(hp[i] + .25, 0, 100); }
      // stamina drain
      for (let i = 0; i < 2; i++) st[i] = clamp(st[i] - (0.9 + push0[i] * .6 + (plans[i] === 'pressure' ? .7 : 0) + (pos === 'ground' ? .4 : 0) + (on(i, 'pressure') ? .6 : 0) + (on(i, 'finish') ? 1.1 : 0)) * (1.6 - S[i].car / 100) * (1 - .06 * (S[i].tt.marathon || 0)), 3, 100);
      // quiet moment?
      if (pos === 'stand' && R() < .3) { if (R() < .25) push({ k: 'move', txt: pick([`${ln[0]} and ${ln[1]} circle, feeling each other out.`, `${ln[R() < .5 ? 0 : 1]} feints and resets.`, 'Big crowd noise as they trade looks.']) }, r, tick); continue; }
      // who acts
      const aggr0 = i => S[i].spd * .45 + S[i].iq * .25 + st[i] * .25 + ({ pressure: 25, counter: -12, strike: 6, wrestle: 8, grapple: 4 }[plans[i]] || 0) + (has(F[i], 'hothead') ? 10 : 0) + push0[i] * 18 + (r === 1 && S[i].pk.fastStart ? 15 : 0) + (r === 1 ? 3 * (S[i].tt.blitz || 0) : 0);
      const aggr = i => Math.max(3, aggr0(i) + (i === 0 ? mo : -mo) * .12 + (on(i, 'pressure') ? 25 : 0) + (on(i, 'finish') ? 38 : 0) + (on(i, 'counter') ? -15 : 0) + (on(i, 'survive') ? -30 : 0));
      let a;
      if (pos === 'ground') a = R() < clamp(.62 + (S[top].wre + S[top].grp - S[1 - top].wre - S[1 - top].grp) / 400, .3, .88) ? top : 1 - top;
      else a = R() < aggr(0) / (aggr(0) + aggr(1)) ? 0 : 1;
      const d = 1 - a, sa = S[a], sd = S[d];
      const pl = has(F[a], 'hothead') && R() < .4 ? 'pressure' : plans[a];
      const stf = i => .55 + st[i] / 220;

      if (pos === 'stand') {
        const wStrike = sa.str + sa.pow * .3 + ({ strike: 45, pressure: 35, counter: 20, wrestle: -20, grapple: -10 }[pl] || 0);
        const wTD = opt.bk ? 0 : sa.wre * .7 + ({ wrestle: 70, grapple: 45, strike: -30, counter: -25 }[pl] || 0) + (hp[a] < 40 ? 20 : 0) + (on(a, 'takedown') ? 110 : 0) - (on(a, 'finish') || on(a, 'body') ? 40 : 0);
        if (opt.bk || R() < wStrike / (wStrike + Math.max(5, wTD))) {
          // striking exchange
          const ac = sa.tt.acrobat || 0, isK = k => ['leg', 'body', 'head', 'sbk', 'shk'].includes(k);
          const kind = wpick(Object.keys(STRIKES), k => (SPINS.includes(k) ? (.45 + ac * 1.5) * (1 + (sa.mv[k] || 0) * .25) : STRIKES[k].w * (1 + (sa.mv[k] || 0) * .04)) * (k === 'body' && on(a, 'body') ? 5 : 1) * (on(a, 'finish') && ['hook', 'cross', 'upper', 'knee'].includes(k) ? 1.8 : 1) * (k === 'head' && sa.spd + sa.str < 120 ? .3 : 1) * (isK(k) ? 1 + ac * .15 : 1));
          const K = STRIKES[kind];
          const acc = clamp(.36 + K.acc + (a === 0 ? mo : -mo) / 1100 - (on(d, 'survive') ? .08 : 0) - (on(a, 'finish') ? .04 : 0) + (sa.str - sd.def) / 170 + (sa.iq - sd.iq) / 500 + (a === 0 ? reachD : -reachD) * .006 + (st[a] - st[d]) / 400 + (100 - hp[d]) / 600 + [0, .03, .05, .08][sa.tt.sniper || 0] + (isK(kind) ? [0, .03, .05, .08][ac] : 0) - [0, .02, .04, .06][sd.tt.slick || 0], .08, .88);
          tot[a].t++;
          if (R() < Math.min(.92, acc * (1 + mvB(sa, kind)))) {
            tot[a].l++;
            let dmg = (opt.bk ? 1.6 : 1.3) * K.d * (.45 + sa.pow / 95) * rf(.7, 1.3) * (1.4 - sd.chn / 100 * .75) * stf(a) * (1 + mvB(sa, kind));
            let crit = false;
            if (['cross', 'hook', 'upper', 'head', 'knee', 'shk', 'sbf'].includes(kind) && R() < (.05 + sa.pow / 900 + (has(F[a], 'koPower') ? .05 : 0)) * (1 + .1 * (sa.tt.headhunter || 0))) { dmg *= 2.6; crit = true; }
            if (has(F[d], 'glassJaw')) dmg *= 1.15;
            if (kind === 'body' || kind === 'sbk') st[d] -= dmg * 1.2 * (1 + [0, .2, .35, .5][sa.tt.bodysnatcher || 0]);
            if (kind === 'leg') { sd.spd = Math.max(10, sd.spd - .6); st[d] -= 1; }
            hp[d] -= dmg; sc[a] += dmg + (crit ? 6 : 0);
            if (dmg > 7 && ['cross', 'hook', 'upper', 'knee', 'head', 'shk', 'sbf'].includes(kind) && R() < (opt.bk ? .18 : crit ? .12 : .045)) { cuts[d]++; push({ k: 'strike', a, kind, land: true, dmg: 0, txt: `${ln[d]} is CUT${cuts[d] > 1 ? ' again' : ''} — blood everywhere!` }, r, tick);
              if (cuts[d] >= 3 && R() < .45) { winner = a; method = 'TKO'; fr = r; ftm = fmtT(300 - tick * 10); push({ k: 'ko', a, kind, txt: `The doctor stops it — ${ln[d]} can't see out of that cut!` }, r, tick); break; } }
            let kd = false;
            if (crit || hp[d] < 30) {
              const koP = clamp((crit ? .42 : .06) + (40 - hp[d]) / 70 + (sa.pk.killer ? .08 : 0) - (sd.chn - 50) / 220 - (has(F[d], 'ironChin') ? .15 : 0), 0, .95);
              if (hp[d] <= 0 || R() < koP) { winner = a; method = crit && R() < .6 ? 'KO' : 'TKO'; fr = r; ftm = fmtT(300 - tick * 10); push({ k: 'ko', a, kind, txt: `${ln[a]} ${pick(K.txt)} — ${ln[d]} IS DOWN! The referee waves it off!`, dmg }, r, tick); break; }
              if (crit) { kd = true; sc[a] += 10; }
            }
            push({ k: 'strike', a, kind, land: true, crit, kd, dmg, txt: kd ? `${ln[a]} ${pick(K.txt)} — ${ln[d]} drops! He's hurt!` : `${ln[a]} ${pick(K.txt)}.` }, r, tick);
            if (kd) { pos = 'ground'; top = a; push({ k: 'pounce', a, txt: `${ln[a]} jumps on top looking to finish!` }, r, tick); }
          } else {
            push({ k: 'strike', a, kind, land: false, txt: `${ln[a]} ${pick(MISS)}.` }, r, tick);
            // counter
            if (R() < .12 + (plans[d] === 'counter' ? .2 : 0) + (on(d, 'counter') ? .18 : 0) + (sd.pk.counter ? .12 : 0) + (sd.iq - sa.iq) / 300) {
              const dmg = 5 * (.45 + sd.pow / 95) * rf(.7, 1.3) * (1.4 - sa.chn / 100 * .75);
              hp[a] -= dmg; sc[d] += dmg + 1;
              push({ k: 'strike', a: d, kind: 'cross', land: true, dmg, txt: `${ln[d]} makes him pay with a counter!` }, r, tick);
              if (hp[a] <= 0) { winner = d; method = 'KO'; fr = r; ftm = fmtT(300 - tick * 10); push({ k: 'ko', a: d, kind: 'hook', txt: `Counter-shot lands flush — ${ln[a]} is OUT!` }, r, tick); break; }
            }
          }
        } else {
          const hd = (a === 0 ? 1 : -1) * (S[0].h - S[1].h);
          const p = clamp(.3 + (sa.wre - sd.wre) / 105 + (st[a] - st[d]) / 300 - hd * .006 + (100 - hp[d]) / 400 + [0, .03, .05, .08][sa.tt.bulldozer || 0] - [0, .03, .05, .08][sd.tt.sprawl || 0], .05, .85) * (1 + mvB(sa, 'td'));
          st[a] -= 3;
          if (R() < p) { tot[a].td++; pos = 'ground'; top = a; sc[a] += 5; push({ k: 'td', a, ok: true, txt: `${ln[a]} ${pick(['shoots a double-leg and gets it!', 'chains to a single and finishes', 'hits a beautiful trip takedown', 'scoops him up and slams him!'])}` }, r, tick); }
          else { sc[d] += 1.5; st[a] -= 2; push({ k: 'td', a, ok: false, txt: `${ln[a]} shoots, but ${ln[d]} ${pick(['sprawls hard', 'stuffs it', 'defends against the fence'])}.` }, r, tick); }
        }
      } else { // ground
        const isTop = a === top;
        if (isTop) {
          const wG = sa.pow + ({ pressure: 40, wrestle: 25 }[pl] || 0) + (hp[d] < 40 ? 40 : 0) + (on(a, 'finish') ? 60 : 0);
          const wS = sa.grp * .45 + ({ grapple: 45 }[pl] || 0) - 8;
          const wC = 40 + sa.wre * .4;
          const c = wpick(['g', 's', 'c'], x => Math.max(5, { g: wG, s: wS, c: wC }[x]));
          if (c === 'g') {
            if (R() < clamp(.52 + (sa.grp + sa.wre - sd.grp - sd.wre) / 400, .2, .85)) {
              const dmg = (sa.pk.gnp ? 6.2 : 5) * (.45 + sa.pow / 95) * rf(.6, 1.3) * (1.35 - sd.chn / 100 * .6) * stf(a) * (1 + mvB(sa, 'gnp'));
              hp[d] -= dmg; sc[a] += dmg + .5;
              if (hp[d] < 22 && R() < .4 || hp[d] <= 0) { winner = a; method = 'TKO'; fr = r; ftm = fmtT(300 - tick * 10); push({ k: 'ko', a, kind: 'gnp', txt: `${ln[a]} rains down punches — ${ln[d]} can't defend himself. TKO!` }, r, tick); break; }
              push({ k: 'gnp', a, land: true, dmg, txt: `${ln[a]} ${pick(['lands heavy ground and pound', 'drops elbows from the top', 'postures up and lands a big shot'])}.` }, r, tick);
            } else push({ k: 'gnp', a, land: false, txt: `${ln[d]} ties up the arms from the bottom.` }, r, tick);
          } else if (c === 's') {
            const sub = pick(SUBS);
            tot[a].sub++;
            const p = (sa.pk.subHunter ? 1.35 : 1) * (1 + .1 * (sa.tt.choke || 0)) * clamp(.014 + (sa.grp - sd.grp) / 300 + (100 - st[d]) / 1100 + (100 - hp[d]) / 1100, .006, .28) * (1 + mvB(sa, 'sub'));
            sc[a] += 2; st[a] -= 2;
            if (R() < p) { winner = a; method = 'Submission'; fr = r; ftm = fmtT(300 - tick * 10); push({ k: 'sub', a, ok: true, sub, txt: `${ln[a]} locks in a ${sub}... ${ln[d]} TAPS!` }, r, tick); break; }
            push({ k: 'sub', a, ok: false, sub, txt: `${ln[a]} hunts a ${sub} but ${ln[d]} escapes.` }, r, tick);
            if (R() < .25) { pos = 'stand'; top = -1; push({ k: 'up', a: d, txt: `They scramble back to the feet.` }, r, tick); }
          } else { sc[a] += 1; push({ k: 'ctrl', a, txt: `${ln[a]} ${pick(['passes to side control', 'takes the back!', 'grinds from half guard', 'moves to full mount!'])}` }, r, tick); }
        } else {
          // bottom fighter acts
          if (R() < .18 + (sa.grp > sd.grp ? .12 : 0) && pl !== 'strike') {
            const sub = pick(['Triangle Choke', 'Armbar', 'Guillotine Choke', 'Kimura', 'Heel Hook']);
            const p = clamp(.012 + (sa.grp - sd.grp) / 320, .004, .18) * (1 + mvB(sa, 'sub'));
            sc[a] += 1.5;
            if (R() < p) { winner = a; method = 'Submission'; fr = r; ftm = fmtT(300 - tick * 10); push({ k: 'sub', a, ok: true, sub, txt: `From his back, ${ln[a]} snatches a ${sub}! TAP! What a reversal!` }, r, tick); break; }
            push({ k: 'sub', a, ok: false, sub, txt: `${ln[a]} throws up a ${sub} off his back — no dice.` }, r, tick);
          } else {
            const p = clamp(.22 + (on(a, 'survive') ? .15 : 0) + (sa.pk.scrambler ? .1 : 0) + (sa.wre + sa.spd - sd.wre - sd.grp) / 260 + (st[a] - st[d]) / 300, .05, .7);
            if (R() < p) { pos = 'stand'; top = -1; sc[a] += 1; push({ k: 'up', a, txt: `${ln[a]} ${pick(['wall-walks back to his feet', 'hits a sweep and stands', 'explodes back up'])}.` }, r, tick); }
            else push({ k: 'ctrl', a: d, txt: `${ln[d]} keeps him pinned down.` }, r, tick);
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
      const df = sc[0] - sc[1] + gauss() * 4;
      let s0 = 10, s1 = 10;
      if (Math.abs(df) > 1) { if (df > 0) s1 = Math.abs(df) > 28 ? 8 : 9; else s0 = Math.abs(df) > 28 ? 8 : 9; }
      cards[j][0] += s0; cards[j][1] += s1; rs.push([s0, s1]);
    }
    roundStats.push(rs);
    // between rounds recovery
    for (let i = 0; i < 2; i++) { st[i] = clamp(st[i] + 18 + S[i].car / 6, 0, 100); hp[i] = clamp(hp[i] + 4 + S[i].chn / 30 + 2 * (S[i].tt.ironwill || 0), 0, 100); }
    push({ k: 'bell', txt: `End of round ${r}. Judges: ${rs.map(x => x.join('-')).join(', ')}` }, r, 30);
  }
  function corner(i, c) { // c: {plan, pace:'push'|'calm'|'' }
    push0[i] = 0;
    if (c.plan) plans[i] = c.plan;
    if (c.pace === 'push') push0[i] = 1;
    if (c.pace === 'calm') { st[i] = clamp(st[i] + 12, 0, 100); hp[i] = clamp(hp[i] + 3, 0, 100); push0[i] = -.6; }
    if (c.pace === 'cut' && cuts[i] > 0) { if (R() < .6 + (c.cutman || 0) * .12) cuts[i]--; if (cuts[i] > 0 && R() < .5) cuts[i]--; }
  }
  function aiCorner(i) {
    const lead = roundStats.reduce((t, rs) => t + rs.filter(x => x[i] > x[1 - i]).length - rs.filter(x => x[i] < x[1 - i]).length, 0);
    corner(i, { pace: cuts[i] >= 2 ? 'cut' : lead < 0 && r >= opt.rounds - 1 ? 'push' : hp[i] < 45 ? 'calm' : '' });
  }
  function call(i, k) { ord[i] = k; ordT[i] = 7; obey[i] = 0; }
  function aiCall(i) { const me = i === 0 ? 1 : -1; call(i, hp[1 - i] < 38 ? 'finish' : hp[i] < 35 ? 'survive' : mo * me < -30 ? 'counter' : S[i].wre > S[i].str + 8 ? 'takedown' : R() < .5 ? 'pressure' : 'body'); }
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
  } else push({ k: 'end', txt: `${ln[winner]} wins by ${method}, Round ${fr} (${ftm})`, winner }, fr, 30);
  return { ev, winner, method, round: fr, time: ftm, dec, cards, hp: [...hp], tot, rs: roundStats };
  }
  return {
    ev, hp, st, plans, cards, roundStats, tot,
    get r() { return r; }, get mo() { return mo; }, get cuts() { return cuts; }, get ord() { return ord[0]; }, get live() { return !!gen; }, get done() { return winner !== null || (r >= opt.rounds && !gen); },
    step() { const n = ev.length; runRound(); return ev.slice(n); },
    corner, aiCorner, finish, call, tick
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
