// tales.js — extra weekly story events, incl. multi-week arcs that pay off later
(() => {
  const adult = f => f.level !== 'youth';
  const attrN = k => (ATTRS.find(x => x[0] === k) || [k, k])[1].split(' ')[0];
  const bump = (f, k, n) => { f.a[k] = Math.min((f.pot[k] || 99) + 3, f.a[k] + n); };
  const mor = (f, n) => f.morale = clamp(f.morale + n, 0, 100);
  const arc = (key, fid, wk, data) => (G.arcs = G.arcs || []).push({ key, fid, at: G.t + wk, data });
  const other = f => G.fighters.filter(o => o !== f && adult(o));

  Object.assign(STORY, {
    flare: {
      icon: '🩹', title: () => 'Old injury flares up',
      when: f => adult(f) && !f.inj && f.age > 27 && R() < .3,
      text: f => `${f.last}'s old shoulder is barking again. He wants to train through it.`,
      choices: f => [{ t: 'Rest 2 weeks', d: 'Safe. −4 morale' }, { t: `Physio (${money(400)})`, d: 'Back to normal' }, { t: 'Train through it', d: '60%: fine · 40%: out 5 weeks' }],
      pick(f, i) {
        if (i === 0) { f.inj = { n: 'Shoulder (rest)', wk: 2 }; mor(f, -4); return `${f.last} sulks on the bike for a fortnight.`; }
        if (i === 1) { G.money -= 400; return 'The physio works magic. Crisis averted.'; }
        if (R() < .6) { mor(f, 3); return `${f.last} grits through it. Tough as nails.`; }
        f.inj = { n: 'Torn shoulder', wk: 5 }; return `It goes pop. ${f.last} is out 5 weeks.`;
      },
    },
    energy: {
      icon: '🥤', title: () => 'Energy-drink sponsorship',
      when: f => adult(f) && (f.fans || 0) > 300 && (typeof sponsorable !== 'function' || sponsorable(f)) && !(G.arcs || []).some(a => a.key === 'energyEnd'),
      amt: f => Math.round((120 + (f.fans || 0) * .04) / 10) * 10,
      text: (f, e) => `A neon energy-drink brand wants ${f.last} as their face: ${money(e.amt)}/week for 8 weeks — plus appearances.`,
      choices: (f, e) => [{ t: 'Sign it', d: `+${money(e.amt)}/wk for 8 wks, +6 fatigue/wk` }, { t: 'Negotiate fewer appearances', d: '50%: same money, no fatigue · 50%: they walk' }, { t: 'Decline', d: '+3 morale (he hates the taste)' }],
      pick(f, i, e) {
        if (i === 2) { mor(f, 3); return 'Not for us.'; }
        if (i === 1 && R() < .5) return 'They walk away. Brands are fickle.';
        f.deal = { amt: e.amt, fat: i === 0 ? 6 : 0, wk: 8 }; arc('energyEnd', f.id, 8); return `Deal signed. ${f.last} has a can in every photo now.`;
      },
    },
    family: {
      icon: '🏠', title: () => 'Family emergency',
      when: f => adult(f) && R() < .1,
      text: f => `${f.first} ${f.last}'s mum is in hospital back home. He asks for time off${f.fight ? ' — right in the middle of camp' : ''}.`,
      choices: f => [{ t: 'Go. Take 2 weeks', d: `+15 bond, +8 morale, misses training${f.fight && f.fight.type !== 'tourney' && f.fight.wk - G.t < 3 ? '. The fight moves back' : ''}` }, { t: `Fly the family here (${money(1200)})`, d: '+10 bond, keeps training' }, { t: 'Ask him to stay', d: '−15 morale, −10 bond' }],
      pick(f, i) {
        if (i === 0) { f.bond = clamp((f.bond || 50) + 15, 0, 100); mor(f, 8); f.inj = { n: 'Family leave', wk: 2 }; return `${f.last} won't forget this.`; }
        if (i === 1) { G.money -= 1200; f.bond = clamp((f.bond || 50) + 10, 0, 100); mor(f, 5); return 'The whole family sits in on Saturday sparring.'; }
        mor(f, -15); f.bond = clamp((f.bond || 50) - 10, 0, 100); return `${f.last} stays. Something has changed between you.`;
      },
    },
    brawl: {
      icon: '💢', title: () => 'Bust-up in the gym',
      when: f => adult(f) && other(f).length && (persOf(f) === 'volatile' ? R() < .6 : R() < .15),
      text: (f, e) => { const o = getF(e.o ??= pick(other(f)).id); return `${f.last} and ${o.last} went at it for real during drilling. Blood on the mats, the members are whispering.`; },
      choices: () => [{ t: 'Settle it: 3 hard rounds', d: 'Both +2 skill, 30% injury' }, { t: 'Fine both', d: '−8 morale each, +0.2 rep' }, { t: 'Separate their schedules', d: '−5 morale each, quiet gym' }],
      pick(f, i, e) {
        const o = getF(e.o) || f; const both = o === f ? [f] : [f, o];
        if (i === 0) { for (const x of both) { const k = pick(['str', 'grp', 'wre', 'def']); bump(x, k, 2); } const hurt = R() < .3 ? pick(both) : null; if (hurt) hurt.inj = { n: 'Gym war', wk: 3 }; return `They beat each other senseless, then hug it out.${hurt ? ` ${hurt.last} is out 3 weeks.` : ''}`; }
        for (const x of both) mor(x, i === 1 ? -8 : -5); if (i === 1) G.rep += .2; return i === 1 ? 'Order restored. Nobody is smiling.' : 'Peace, of a sort.';
      },
    },
    legend: {
      icon: '🎖️', title: () => 'A retired champion visits',
      when: f => adult(f) && ovr(f) >= 42 && (f.hist || []).some(h => G.t - h.t < 26) && !(G.arcs || []).some(a => a.key === 'legendEnd'),
      text: f => `A former world champion, now retired, saw ${f.last} fight and offers a private 4-week camp. "He has something. I can unlock it."`,
      choices: f => [{ t: `Hire him (${money(starC(600, f))}/wk × 4)`, d: 'Big skill boost at the end' }, { t: 'One session only', d: `${money(starC(250, f))}, +1 IQ` }, { t: 'No thanks', d: '' }],
      pick(f, i) {
        if (i === 2) return 'He shrugs and leaves his number.';
        if (i === 1) { G.money -= starC(250, f); bump(f, 'iq', 1); return 'One session. A few gems.'; }
        f.legC = starC(600, f); f.legend = 4; arc('legendEnd', f.id, 4); return 'The legend moves into the spare room. Training gets serious.';
      },
    },
    investor: {
      icon: '💼', title: () => 'An investor wants in',
      gym: 1, when: () => G.t >= 40 && G.rep >= 10 && G.money < 30000 && !(G.arcs || []).some(a => a.key === 'investorEnd'),
      amt: () => Math.max(1000, Math.round(((G.lastWeek && G.lastWeek.merch) || 0) * .4 * 52 * .8 / 500) * 500), // a bit less than what he takes back
      text: (f, e) => `A local businessman offers ${money(e.amt)} cash now, for 40% of your merch income for a year.`,
      choices: (f, e) => [{ t: `Take ${money(e.amt)}`, d: '40% of merch goes to him for 52 wks' }, { t: 'Counter at 25%', d: '50%: deal at 70% of cash · 50%: he walks' }, { t: 'Decline', d: '' }],
      pick(f, i, e) {
        if (i === 2) return 'You keep the gym yours.';
        if (i === 1 && R() < .5) return 'He laughs and leaves.';
        const cash = i === 0 ? e.amt : Math.round(e.amt * .7), cut = i === 0 ? .4 : .25;
        G.money += cash; G.investor = { cut, wk: 52 }; arc('investorEnd', 0, 52); return `${money(cash)} in the bank. He takes ${cut * 100}% of merch for a year.`;
      },
    },
    school: {
      icon: '🏫', title: () => 'Local school wants a kids class',
      gym: 1, when: () => R() < .4,
      text: () => `A primary school asks if you'll run a weekly kids' class. Good for the community, chaos for the coaches.`,
      choices: () => [{ t: 'Do it, free', d: '+0.3 rep, +8 members' }, { t: 'Charge a fee', d: '+4 members, +£600' }, { t: 'No room', d: '' }],
      pick(f, i) {
        if (i === 0) { G.rep += .3; G.members += 8; return 'Thirty kids in tiny gloves. Absolute carnage. Brilliant.'; }
        if (i === 1) { G.members += 4; G.money += 600; return 'Parents pay up front.'; }
        return 'Maybe next term.';
      },
    },
    tape: {
      icon: '📼', title: () => 'Breakthrough in the film room',
      when: f => adult(f) && f.rec && (allRec(f).w + allRec(f).l) >= 3,
      text: f => `Rewatching old fights, your coach spots that ${f.last} drops his hand every time he throws the jab.`,
      choices: () => [{ t: 'Drill the fix all week', d: '+3 Defence, +10 fatigue' }, { t: 'Fix it gradually', d: '+1 Defence' }],
      pick(f, i) { if (!i) { bump(f, 'def', 3); f.fatigue = clamp(f.fatigue + 10, 0, 100); } else bump(f, 'def', 1); return `${f.last}'s hand stays home now.`; },
    },
    burnout: {
      icon: '🔥', title: () => 'Burnout warning',
      when: f => adult(f) && f.fatigue > 55 && !f.fight,
      text: f => `${f.last} looks grey. He's snapping at people and sleeping badly.`,
      choices: () => [{ t: 'Send him on holiday', d: 'Fatigue 0, +12 morale, ' + money(500) }, { t: 'Light week', d: '−20 fatigue' }, { t: 'He\'s fine', d: '30%: he breaks (−20 morale)' }],
      pick(f, i) {
        if (i === 0) { G.money -= 500; f.fatigue = 0; mor(f, 12); return `${f.last} comes back tanned and hungry.`; }
        if (i === 1) { f.fatigue = clamp(f.fatigue - 20, 0, 100); return 'A week of stretching and film.'; }
        if (R() < .3) { mor(f, -20); return `${f.last} walks out mid-session. That was a mistake.`; } return 'He pushes on.';
      },
    },
    video: {
      icon: '🎤', title: () => 'Music video cameo',
      when: f => adult(f) && (f.hype || 0) > 15,
      amt: f => Math.round((250 + (f.hype || 0) * 30) / 50) * 50,
      text: (f, e) => `A rising rapper wants ${f.last} to stare menacingly in a music video. ${money(e.amt)} and a lot of exposure.`,
      choices: (f, e) => [{ t: `Do it (+${money(e.amt)})`, d: '+20% fans' }, { t: 'Decline', d: '+2 morale (he is a serious athlete)' }],
      pick(f, i, e) { if (i) { mor(f, 2); return 'Focus over fame.'; } G.money += e.amt; f.fans = Math.round((f.fans || 0) * 1.2 + 80); return 'The video drops. The comments are all about the fighter.'; },
    },
    leak: {
      icon: '🌧️', title: () => 'The roof is leaking',
      gym: 1, when: () => (G.t || 0) > 4 && R() < .12,
      text: () => `Heavy rain and a bucket under the cage. Members are complaining.`,
      choices: () => [{ t: `Proper repair (${money(bigC(1500))})`, d: 'Done for good' }, { t: `Patch it (${money(bigC(300))})`, d: '50%: it comes back' }, { t: 'Ignore it', d: '−6 members, −0.2 rep' }],
      pick(f, i) {
        if (i === 0) { G.money -= bigC(1500); return 'New roof. Dry mats.'; }
        if (i === 1) { G.money -= bigC(300); if (R() < .5) arc('leakBack', 0, 6); return 'Tape and hope.'; }
        G.members = Math.max(0, G.members - 6); G.rep = Math.max(0, G.rep - .2); return 'A few members cancel.';
      },
    },
    // arc payoffs (never rolled randomly)
    energyEnd: { icon: '🥤', title: () => 'Sponsorship over', when: () => false, text: f => `The energy-drink deal with ${f.last} has run its course.`, choices: () => [{ t: 'Good riddance', d: '' }], pick(f) { delete f.deal; return 'No more neon cans.'; } },
    legendEnd: {
      icon: '🎖️', title: () => 'The legend\'s camp ends', when: () => false,
      text: f => `Four weeks of old-school torture. The champion packs his bag and nods at ${f.last}: "Now you're dangerous."`,
      choices: () => [{ t: 'See the results', d: '' }],
      pick(f) { delete f.legend; const ks = ['str', 'grp', 'wre', 'def', 'iq', 'pow', 'car']; const got = []; for (let n = 0; n < 3; n++) { const k = pick(ks.filter(x => !got.includes(x))); got.push(k); bump(f, k, 3); } mor(f, 8); return `+3 ${got.map(attrN).join(', +3 ')}.`; },
    },
    investorEnd: { icon: '💼', title: () => 'Investor deal ends', gym: 1, when: () => false, text: () => 'A year is up. The investor takes his last cut and shakes your hand.', choices: () => [{ t: 'Merch is ours again', d: '' }], pick() { delete G.investor; return 'Full merch income restored.'; } },
    leakBack: { icon: '🌧️', title: () => 'The patch failed', gym: 1, when: () => false, text: () => 'The roof is leaking again. Worse this time.', choices: () => [{ t: `Proper repair (${money(bigC(1800))})`, d: '' }], pick() { G.money -= bigC(1800); return 'Lesson learned.'; } },
  });

  const _aw = advanceWeek;
  advanceWeek = function () {
    const r = _aw.apply(this, arguments);
    try {
      for (const f of G.fighters) {
        if (f.deal) { G.money += f.deal.amt; if (G.weekFin) G.weekFin.sponsors = (G.weekFin.sponsors || 0) + f.deal.amt; f.fatigue = clamp(f.fatigue + f.deal.fat, 0, 100); }
        if (f.legend) { G.money -= f.legC || 600; f.fatigue = clamp(f.fatigue + 4, 0, 100); }
      }
      if (G.investor && G.lastWeek && G.lastWeek.merch) { const c = Math.round(G.lastWeek.merch * G.investor.cut); G.money -= c; }
      const due = (G.arcs || []).filter(a => a.at <= G.t);
      if (due.length) { G.arcs = G.arcs.filter(a => a.at > G.t); G.events = G.events || []; for (const a of due) if (a.fid === 0 ? G.fighters[0] : getF(a.fid)) G.events.push({ type: 'story', key: a.key, fid: a.fid || G.fighters[0].id }); }
    } catch (e) { console.warn('tales', e); }
    return r;
  };
})();
