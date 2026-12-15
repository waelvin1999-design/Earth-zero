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

function fightStats(f, mine) {
  const s = { ...f.a };
  const cut = mine ? cutInfo(f) : { pen: rf(0, 4) };
  s.car = Math.max(5, s.car - cut.pen - (mine ? f.fatigue * .2 : 0));
  s.chn = Math.max(5, s.chn - cut.pen * .6);
  if (has(f, 'ironChin')) s.chn += 6;
  s.reach = f.reach; s.h = f.h;
  return s;
}

const STRIKES = {
  jab: { w: 30, d: 3, acc: .12, txt: ['snaps a jab', 'pops the jab', 'double jab lands'] },
  cross: { w: 22, d: 6, acc: 0, txt: ['lands a straight right', 'fires a cross down the middle', 'cracks him with the cross'] },
  hook: { w: 17, d: 8, acc: -.04, txt: ['lands a heavy left hook', 'cracks a hook on the chin', 'whips a hook around the guard'] },
  upper: { w: 7, d: 9, acc: -.06, txt: ['digs an uppercut', 'uppercut splits the guard'] },
  leg: { w: 12, d: 2.5, acc: .08, txt: ['chops the lead leg', 'thuds a calf kick'] },
  body: { w: 9, d: 4, acc: .02, txt: ['sinks a kick to the body', 'digs a body shot'] },
  head: { w: 4, d: 13, acc: -.18, txt: ['HEAD KICK lands!', 'lands a high kick flush!'] },
  knee: { w: 4, d: 10, acc: -.08, txt: ['drives a knee up the middle', 'flying knee connects!'] },
};
const MISS = ['swings and misses', 'is just short', 'gets blocked', 'misses wild', 'is slipped'];

function simFight(A, B, opt) {
  const F = [A, B], S = [fightStats(A, opt.mine[0]), fightStats(B, opt.mine[1])];
  const plans = [opt.plans[0], opt.plans[1]];
  const ln = [A.last, B.last];
  const hp = [100, 100], st = [100, 100], sc = [0, 0];
  const ev = []; const cards = [[0, 0], [0, 0], [0, 0]];
  let pos = 'stand', top = -1, winner = null, method = '', fr = 0, ftm = '';
  const push = (o, r, tick) => ev.push({ ...o, r, tm: fmtT(300 - tick * 10), hp: [...hp], st: [...st], pos, top });
  const fmtT = s => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;
  const reachD = (S[0].reach - S[1].reach);
  const roundStats = [];

  for (let r = 1; r <= opt.rounds && winner === null; r++) {
    sc[0] = sc[1] = 0; pos = 'stand'; top = -1;
    push({ k: 'round', txt: `Round ${r}` }, r, 0);
    for (let tick = 1; tick <= 30 && winner === null; tick++) {
      // stamina drain
      for (let i = 0; i < 2; i++) st[i] = clamp(st[i] - (0.9 + (plans[i] === 'pressure' ? .7 : 0) + (pos === 'ground' ? .4 : 0)) * (1.6 - S[i].car / 100), 3, 100);
      // quiet moment?
      if (pos === 'stand' && R() < .3) { if (R() < .25) push({ k: 'move', txt: pick([`${ln[0]} and ${ln[1]} circle, feeling each other out.`, `${ln[R() < .5 ? 0 : 1]} feints and resets.`, 'Big crowd noise as they trade looks.']) }, r, tick); continue; }
      // who acts
      const aggr = i => S[i].spd * .45 + S[i].iq * .25 + st[i] * .25 + ({ pressure: 25, counter: -12, strike: 6, wrestle: 8, grapple: 4 }[plans[i]] || 0) + (has(F[i], 'hothead') ? 10 : 0);
      let a;
      if (pos === 'ground') a = R() < clamp(.62 + (S[top].wre + S[top].grp - S[1 - top].wre - S[1 - top].grp) / 400, .3, .88) ? top : 1 - top;
      else a = R() < aggr(0) / (aggr(0) + aggr(1)) ? 0 : 1;
      const d = 1 - a, sa = S[a], sd = S[d];
      const pl = has(F[a], 'hothead') && R() < .4 ? 'pressure' : plans[a];
      const stf = i => .55 + st[i] / 220;

      if (pos === 'stand') {
        const wStrike = sa.str + sa.pow * .3 + ({ strike: 45, pressure: 35, counter: 20, wrestle: -20, grapple: -10 }[pl] || 0);
        const wTD = sa.wre * .7 + ({ wrestle: 70, grapple: 45, strike: -30, counter: -25 }[pl] || 0) + (hp[a] < 40 ? 20 : 0);
        if (R() < wStrike / (wStrike + Math.max(5, wTD))) {
          // striking exchange
          const kind = wpick(Object.keys(STRIKES), k => STRIKES[k].w * (k === 'head' && sa.spd + sa.str < 120 ? .3 : 1));
          const K = STRIKES[kind];
          const acc = clamp(.36 + K.acc + (sa.str - sd.def) / 170 + (sa.iq - sd.iq) / 500 + (a === 0 ? reachD : -reachD) * .006 + (st[a] - st[d]) / 400 + (100 - hp[d]) / 600, .08, .85);
          if (R() < acc) {
            let dmg = 1.3 * K.d * (.45 + sa.pow / 95) * rf(.7, 1.3) * (1.4 - sd.chn / 100 * .75) * stf(a);
            let crit = false;
            if (['cross', 'hook', 'upper', 'head', 'knee'].includes(kind) && R() < .05 + sa.pow / 900 + (has(F[a], 'koPower') ? .05 : 0)) { dmg *= 2.6; crit = true; }
            if (has(F[d], 'glassJaw')) dmg *= 1.15;
            if (kind === 'body') st[d] -= dmg * 1.2;
            if (kind === 'leg') { sd.spd = Math.max(10, sd.spd - .6); st[d] -= 1; }
            hp[d] -= dmg; sc[a] += dmg + (crit ? 6 : 0);
            let kd = false;
            if (crit || hp[d] < 30) {
              const koP = clamp((crit ? .42 : .06) + (40 - hp[d]) / 70 - (sd.chn - 50) / 220 - (has(F[d], 'ironChin') ? .15 : 0), 0, .95);
              if (hp[d] <= 0 || R() < koP) { winner = a; method = crit && R() < .6 ? 'KO' : 'TKO'; fr = r; ftm = fmtT(300 - tick * 10); push({ k: 'ko', a, kind, txt: `${ln[a]} ${pick(K.txt)} — ${ln[d]} IS DOWN! The referee waves it off!`, dmg }, r, tick); break; }
              if (crit) { kd = true; sc[a] += 10; }
            }
            push({ k: 'strike', a, kind, land: true, crit, kd, dmg, txt: kd ? `${ln[a]} ${pick(K.txt)} — ${ln[d]} drops! He's hurt!` : `${ln[a]} ${pick(K.txt)}.` }, r, tick);
            if (kd) { pos = 'ground'; top = a; push({ k: 'pounce', a, txt: `${ln[a]} jumps on top looking to finish!` }, r, tick); }
          } else {
            push({ k: 'strike', a, kind, land: false, txt: `${ln[a]} ${pick(MISS)}.` }, r, tick);
            // counter
            if (R() < .12 + (plans[d] === 'counter' ? .2 : 0) + (sd.iq - sa.iq) / 300) {
              const dmg = 5 * (.45 + sd.pow / 95) * rf(.7, 1.3) * (1.4 - sa.chn / 100 * .75);
              hp[a] -= dmg; sc[d] += dmg + 1;
              push({ k: 'strike', a: d, kind: 'cross', land: true, dmg, txt: `${ln[d]} makes him pay with a counter!` }, r, tick);
              if (hp[a] <= 0) { winner = d; method = 'KO'; fr = r; ftm = fmtT(300 - tick * 10); push({ k: 'ko', a: d, kind: 'hook', txt: `Counter-shot lands flush — ${ln[a]} is OUT!` }, r, tick); break; }
            }
          }
        } else {
          const hd = (a === 0 ? 1 : -1) * (S[0].h - S[1].h);
          const p = clamp(.3 + (sa.wre - sd.wre) / 105 + (st[a] - st[d]) / 300 - hd * .006 + (100 - hp[d]) / 400, .05, .85);
          st[a] -= 3;
          if (R() < p) { pos = 'ground'; top = a; sc[a] += 5; push({ k: 'td', a, ok: true, txt: `${ln[a]} ${pick(['shoots a double-leg and gets it!', 'chains to a single and finishes', 'hits a beautiful trip takedown', 'scoops him up and slams him!'])}` }, r, tick); }
          else { sc[d] += 1.5; st[a] -= 2; push({ k: 'td', a, ok: false, txt: `${ln[a]} shoots, but ${ln[d]} ${pick(['sprawls hard', 'stuffs it', 'defends against the fence'])}.` }, r, tick); }
        }
      } else { // ground
        const isTop = a === top;
        if (isTop) {
          const wG = sa.pow + ({ pressure: 40, wrestle: 25 }[pl] || 0) + (hp[d] < 40 ? 40 : 0);
          const wS = sa.grp * .45 + ({ grapple: 45 }[pl] || 0) - 8;
          const wC = 40 + sa.wre * .4;
          const c = wpick(['g', 's', 'c'], x => Math.max(5, { g: wG, s: wS, c: wC }[x]));
          if (c === 'g') {
            if (R() < clamp(.52 + (sa.grp + sa.wre - sd.grp - sd.wre) / 400, .2, .85)) {
              const dmg = 5 * (.45 + sa.pow / 95) * rf(.6, 1.3) * (1.35 - sd.chn / 100 * .6) * stf(a);
              hp[d] -= dmg; sc[a] += dmg + .5;
              if (hp[d] < 22 && R() < .4 || hp[d] <= 0) { winner = a; method = 'TKO'; fr = r; ftm = fmtT(300 - tick * 10); push({ k: 'ko', a, kind: 'gnp', txt: `${ln[a]} rains down punches — ${ln[d]} can't defend himself. TKO!` }, r, tick); break; }
              push({ k: 'gnp', a, land: true, dmg, txt: `${ln[a]} ${pick(['lands heavy ground and pound', 'drops elbows from the top', 'postures up and lands a big shot'])}.` }, r, tick);
            } else push({ k: 'gnp', a, land: false, txt: `${ln[d]} ties up the arms from the bottom.` }, r, tick);
          } else if (c === 's') {
            const sub = pick(SUBS);
            const p = clamp(.014 + (sa.grp - sd.grp) / 300 + (100 - st[d]) / 1100 + (100 - hp[d]) / 1100, .006, .28);
            sc[a] += 2; st[a] -= 2;
            if (R() < p) { winner = a; method = 'Submission'; fr = r; ftm = fmtT(300 - tick * 10); push({ k: 'sub', a, ok: true, sub, txt: `${ln[a]} locks in a ${sub}... ${ln[d]} TAPS!` }, r, tick); break; }
            push({ k: 'sub', a, ok: false, sub, txt: `${ln[a]} hunts a ${sub} but ${ln[d]} escapes.` }, r, tick);
            if (R() < .25) { pos = 'stand'; top = -1; push({ k: 'up', a: d, txt: `They scramble back to the feet.` }, r, tick); }
          } else { sc[a] += 1; push({ k: 'ctrl', a, txt: `${ln[a]} ${pick(['passes to side control', 'takes the back!', 'grinds from half guard', 'moves to full mount!'])}` }, r, tick); }
        } else {
          // bottom fighter acts
          if (R() < .18 + (sa.grp > sd.grp ? .12 : 0) && pl !== 'strike') {
            const sub = pick(['Triangle Choke', 'Armbar', 'Guillotine Choke', 'Kimura', 'Heel Hook']);
            const p = clamp(.012 + (sa.grp - sd.grp) / 320, .004, .18);
            sc[a] += 1.5;
            if (R() < p) { winner = a; method = 'Submission'; fr = r; ftm = fmtT(300 - tick * 10); push({ k: 'sub', a, ok: true, sub, txt: `From his back, ${ln[a]} snatches a ${sub}! TAP! What a reversal!` }, r, tick); break; }
            push({ k: 'sub', a, ok: false, sub, txt: `${ln[a]} throws up a ${sub} off his back — no dice.` }, r, tick);
          } else {
            const p = clamp(.22 + (sa.wre + sa.spd - sd.wre - sd.grp) / 260 + (st[a] - st[d]) / 300, .05, .7);
            if (R() < p) { pos = 'stand'; top = -1; sc[a] += 1; push({ k: 'up', a, txt: `${ln[a]} ${pick(['wall-walks back to his feet', 'hits a sweep and stands', 'explodes back up'])}.` }, r, tick); }
            else push({ k: 'ctrl', a: d, txt: `${ln[d]} keeps him pinned down.` }, r, tick);
          }
        }
        if (pos === 'ground' && R() < .05) { pos = 'stand'; top = -1; push({ k: 'up', a: 0, txt: 'The referee stands them up for inactivity.' }, r, tick); }
      }
      hp[0] = Math.max(hp[0], 0); hp[1] = Math.max(hp[1], 0);
    }
    if (winner !== null) break;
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
    for (let i = 0; i < 2; i++) { st[i] = clamp(st[i] + 18 + S[i].car / 6, 0, 100); hp[i] = clamp(hp[i] + 4 + S[i].chn / 30, 0, 100); }
    push({ k: 'bell', txt: `End of round ${r}. Judges: ${rs.map(x => x.join('-')).join(', ')}` }, r, 30);
  }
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
  return { ev, winner, method, round: fr, time: ftm, dec, cards, hp: [...hp] };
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
