// ===== Stories: personalities, press conferences, weekly events with choices =====
const PERS = {
  loyal: { n: 'Loyal', d: 'Rarely leaves and turns down rival gyms', w: 3 },
  greedy: { n: 'Money-driven', d: 'Wants big paydays; rival gyms can tempt him', w: 2 },
  showman: { n: 'Showman', d: 'Loves the cameras: +40% hype from media', w: 2 },
  driven: { n: 'Driven', d: '+8% training gains, hates sitting idle', w: 2 },
  laidback: { n: 'Laid-back', d: '−6% training gains, morale stays steady', w: 2 },
  leader: { n: 'Leader', d: 'Lifts the morale of everyone in the gym', w: 1 },
  volatile: { n: 'Volatile', d: 'Emotional: fires up or falls apart', w: 2 },
};
function persOf(f) {
  if (!f.pers || !PERS[f.pers]) { const ks = Object.keys(PERS); let r = R() * ks.reduce((s, k) => s + PERS[k].w, 0); f.pers = ks.find(k => (r -= PERS[k].w) < 0) || 'loyal'; }
  return f.pers;
}
const persTrain = f => (({ driven: 1.08, laidback: .94 })[persOf(f)] || 1) * (window.JUN ? JUN.learn(f) : 1);
const hypeMul = f => persOf(f) === 'showman' ? 1.4 : 1;
const stipOf = f => (f.contract && f.contract.stip) || 50;

const evHas = fn => (G.events || []).some(fn) || (G.box || []).some(m => fn(m.e)); // about to open, or waiting in Decisions
function storyWeek() {
  G.events = G.events || [];
  for (const f of G.fighters) {
    const p = persOf(f), idle = G.t - f.lastFight;
    if (p === 'leader') for (const o of G.fighters) if (o !== f) o.morale = clamp(o.morale + .4, 0, 100);
    if (p === 'driven' && idle > 10 && f.level !== 'youth') f.morale -= .4;
    if (p === 'laidback') f.morale += (65 - f.morale) * .04;
    if (p === 'volatile') f.morale = clamp(f.morale + rf(-2, 2), 0, 100);
    // press conference the week before a fight
    if (f.fight && f.fight.type !== 'tourney' && !f.fight.press && (f.level !== 'amateur' || f.fight.title || f.rival === f.fight.opp) && f.fight.wk - G.t <= 1 && f.fight.wk > G.t && getF(f.fight.opp) && !evHas(e => e.key === 'press' && e.fid === f.id)) { const gap = G.t - (G.prT == null ? -99 : G.prT), main = f._pressLast == null || ((f.fight.title || f.fight.sf || f.rival === f.fight.opp || f.fight.callout) && gap >= 3) || (f.fight.ppv && gap >= 7); // the big ones: about one a month
      if (main) { G.prT = G.t; G.events.unshift({ type: 'story', key: 'press', fid: f.id }); } else { const msg = STORY.press.pick(f, f._pressLast); log(`🎤 ${fname(f)} at the press conference: ${msg}`, 'info'); } }
  }
  if (evHas(e => e.type === 'story' && e.key !== 'press') || !G.fighters.length || R() > .24) return;
  const pool = [];
  G.storyCD = G.storyCD || {};
  // each kind of event can only happen once a year, and every kind has the same chance (not one per fighter)
  for (const [k, S] of Object.entries(STORY)) if (k !== 'press' && !(G.storyCD[k] > G.t)) { const fs = (S.gym ? [G.fighters.find(f => f.level !== 'youth') || G.fighters[0]] : G.fighters.filter(f => (f.level === 'youth') === !!S.youth)).filter(f => S.when(f)); if (fs.length) pool.push([k, pick(fs)]); }
  if (!pool.length) return;
  const [key, f] = pick(pool); { const n = G.stN = G.stN || {}; n[key] = (n[key] || 0) + 1; G.storyCD[key] = G.t + 40 + Math.floor(R() * 30) + Math.min(10, n[key] - 1) * 26; } // what you have seen before takes longer to come back
  G.events.push({ type: 'story', key, fid: f.id, amt: STORY[key].amt ? STORY[key].amt(f) : 0 });
}

function pressFine(f) { const F = f.fight || {}; return Math.max(f.level === 'pro' ? 1000 : f.level === 'semipro' ? 300 : 100, Math.round((F.show || 0) * .15 / 50) * 50, Math.round(Math.min(25e4, Math.max(0, G.money) * 8e-4) / 50) * 50); } // a rich gym gets a bigger fine
const STORY = {
  press: {
    icon: '🎤', title: e => 'Press conference',
    text: (f, e) => { if (!f.fight) return 'Fight week.'; const o = getF(f.fight.opp); return `Fight week. The cameras are on ${f.last} and ${o ? o.last : 'his opponent'}${f.rival === f.fight.opp ? '. This time it is personal, and the whole room is buzzing.' : '.'} A reporter asks: "What happens on fight night?"`; },
    when: () => false,
    choices: f => [
      { t: 'Show respect', d: '+5 morale, +1 hype' },
      { t: 'Back yourself', d: '+3 hype' },
      { t: 'Trash talk', d: '+6 hype, +10% purse, but it fires him up' },
      ...(f.a.iq >= 60 || persOf(f) === 'showman' ? [{ t: 'Mind games', d: 'Get in his head. He fights rattled' }] : []),
      { t: 'Skip it', d: `Fine ${money(pressFine(f))}, −3 hype, −1 rep`, skip: 1 },
    ],
    pick(f, i) {
      const F = f.fight; if (!F) return 'The fight already happened.'; F.press = i + 1; if (!this.choices(f)[i]?.skip) f._pressLast = Math.min(i, 2); const hm = hypeMul(f), grudge = f.rival === F.opp ? 1.5 : 1;
      if (this.choices(f)[i].skip) { const fn = pressFine(f); G.money -= fn; f.hype = Math.max(0, (f.hype || 0) - 3); G.rep = Math.max(0, G.rep - 1); log(`💸 ${fname(f)} skipped the press conference: ${money(fn)} fine.`, 'bad'); return `No-show. The promotion fines the gym ${money(fn)} and the fans aren't impressed.`; }
      if (i === 0) { f.morale = clamp(f.morale + 5, 0, 100); f.hype += 1 * hm; return `${f.last} keeps it classy. The fans respect it.`; }
      if (i === 1) { f.hype += 3 * hm; return `"I'm levels above him." Confident words from ${f.last}.`; }
      if (i === 2) {
        f.hype += 6 * hm * grudge; F.show = Math.round(F.show * 1.1); F.fire = (F.fire || 0) + 2;
        if (persOf(f) === 'volatile') { if (R() < .5) { f.morale = clamp(f.morale + 8, 0, 100); return `${f.last} goes OFF on the mic — he's fired up!`; } f.morale -= 6; return `${f.last} loses his cool and has to be held back. He looks rattled.`; }
        return `${f.last} goes nuclear on the mic. The clip is everywhere — and his opponent is furious.`;
      }
      F.fire = (F.fire || 0) - 2; f.hype += 2 * hm; return `${f.last} gets under his opponent's skin. He looks rattled at the weigh-ins.`;
    },
  },
  viral: {
    icon: '📱', title: () => 'Highlight goes viral',
    when: f => f.lastFight >= G.t - 3 && f.streak > 0,
    amt: f => Math.round((300 + f.hype * 40 + fanV(f.fans) * .05) / 50) * 50,
    text: (f, e) => `A clip of ${f.last}'s last win has millions of views. A sportswear brand wants a photo shoot this week for ${money(e.amt)}.`,
    choices: (f, e) => [{ t: `Do the shoot (+${money(e.amt)})`, d: '+12 fatigue' }, { t: 'Push it everywhere', d: '+4 hype, +15% fans' }, { t: 'Keep him focused', d: '+6 morale' }],
    pick(f, i, e) {
      if (i === 0) { G.money += e.amt; f.fatigue = clamp(f.fatigue + 12, 0, 100); return `Easy money: ${money(e.amt)} in the bank.`; }
      if (i === 1) { f.hype += 4 * hypeMul(f); f.fans = Math.round((f.fans || 0) * 1.15 + 50); if (persOf(f) === 'laidback') f.morale -= 4; return `${f.last} is the talk of the town.`; }
      f.morale = clamp(f.morale + 6, 0, 100); return `${f.last} stays in the gym. Head down, work hard.`;
    },
  },
  trouble: {
    icon: '🚨', title: () => 'Trouble on a night out',
    when: f => f.level !== 'youth' && (persOf(f) === 'volatile' ? R() < .8 : R() < .25),
    text: f => `${f.first} ${f.last} got into a scuffle outside a bar. It's on social media and the local paper is calling.`,
    choices: f => [{ t: `Fine him ${money(stipOf(f) * 2)}`, d: '−10 morale, keeps the gym\'s name clean' }, { t: 'Cover for him', d: '+4 morale, −0.3 gym rep' }, { t: 'Suspend him 3 weeks', d: '+0.2 rep, −6 morale, no fights for 3 weeks' }],
    pick(f, i) {
      if (i === 0) { G.money += stipOf(f) * 2; f.morale -= 10; return `${f.last} pays up. He isn't happy about it.`; }
      if (i === 1) { f.morale = clamp(f.morale + 4, 0, 100); G.rep = Math.max(0, G.rep - .3); return `You protect your fighter. Some sponsors raise an eyebrow.`; }
      f.susp = Math.max(f.susp || 0, 3); f.morale -= 6; G.rep += .2; return `A firm message: nobody is bigger than the gym.`;
    },
  },
  spar: {
    icon: '🥊', title: () => 'A visiting pro wants hard rounds',
    when: f => !f.inj && f.level !== 'youth' && f.fatigue < 60,
    text: f => `A ranked pro is passing through and wants hard sparring with ${f.last}. It's a great chance to learn, but sparring injuries happen.`,
    choices: () => [{ t: 'Let them spar', d: '+2 to two skills, 20% chance of a minor injury' }, { t: 'Too risky', d: 'Nothing happens' }],
    pick(f, i) {
      if (i) return 'Maybe next time.';
      const ks = ['str', 'wre', 'grp', 'def', 'iq', 'pow']; const a = pick(ks), b = pick(ks.filter(k => k !== a));
      for (const k of [a, b]) f.a[k] = Math.min(f.pot[k] + 3, f.a[k] + 2);
      if (R() < .2) { f.inj = { n: 'Sparring knock', wk: 2 }; return `Great rounds — but ${f.last} took a knock and needs 2 weeks.`; }
      return `${f.last} held his own and learned a lot (+2 ${ATTRS.find(x => x[0] === a)[1].split(' ')[0]}, +2 ${ATTRS.find(x => x[0] === b)[1].split(' ')[0]}).`;
    },
  },
  poach: {
    icon: '🕵️', title: () => 'A rival gym comes calling',
    when: f => f.level !== 'youth' && ovr(f) >= 48 && f.contract && G.fighters.length > 1 && (persOf(f) === 'greedy' ? R() < .7 : R() < .2),
    text: f => `A bigger gym has offered ${f.last} a better deal. He tells you he's tempted. ${persOf(f) === 'loyal' ? 'He says this place feels like home, though.' : persOf(f) === 'greedy' ? 'He keeps mentioning the money.' : ''}`,
    choices: f => [{ t: `Match it (+30% pay: ${money(Math.round(stipOf(f) * 1.3))}/wk)`, d: 'He stays, +8 morale' }, { t: 'Appeal to his loyalty', d: 'Free, but he might walk' }, { t: `Let him go (fee ${money(stipOf(f) * 20)})`, d: 'You receive a transfer fee' }],
    pick(f, i) {
      if (i === 0) { f.contract.stip = Math.round(stipOf(f) * 1.3); f.morale = clamp(f.morale + 8, 0, 100); return `${f.last} signs the improved deal and stays.`; }
      if (i === 1) {
        const ch = { loyal: .92, greedy: .25 }[persOf(f)] ?? (f.morale > 70 ? .65 : .45);
        if (R() < ch) { f.morale = clamp(f.morale + 5, 0, 100); return `${f.last}: "This gym made me. I'm staying."`; }
        log(`💔 ${fname(f)} left for a rival gym.`, 'bad'); f._bye = 'poach'; releaseFighter(f, true); return `${f.last} chose the money and left.`;
      }
      G.money += stipOf(f) * 20; log(`🤝 ${fname(f)} transferred to a rival gym for ${money(stipOf(f) * 20)}.`, 'info'); f._bye = 'sold'; releaseFighter(f, true); return `Deal done. ${money(stipOf(f) * 20)} received.`;
    },
  },
  rest: {
    icon: '😮‍💨', title: () => 'He asks for a week off',
    when: f => f.fatigue > 55 && !f.inj,
    text: f => `${f.last} is drained and asks for a week away from the gym to recharge.`,
    choices: () => [{ t: 'Give him the week off', d: '−30 fatigue, +6 morale, no training this week' }, { t: 'Tell him to push through', d: '−8 morale' }],
    pick(f, i) {
      if (!i) { f.fatigue = Math.max(0, f.fatigue - 30); f.morale = clamp(f.morale + 6, 0, 100); f.trained = G.t; return `${f.last} comes back refreshed.`; }
      f.morale -= persOf(f) === 'driven' ? 2 : 8; return persOf(f) === 'driven' ? `${f.last} nods and gets back to work.` : `${f.last} grumbles but keeps training.`;
    },
  },
  doc: {
    icon: '🎬', title: () => 'Documentary crew wants access',
    when: f => f.hype > 8,
    text: f => `A streaming documentary wants to follow ${f.last} for a month.`,
    choices: () => [{ t: 'Give them access', d: '+25% fans, +3 hype, +10 fatigue' }, { t: 'Decline', d: 'Nothing happens' }],
    pick(f, i) { if (i) return 'Not this time.'; f.fans = Math.round((f.fans || 0) * 1.25 + 80); f.hype += 3 * hypeMul(f); f.fatigue = clamp(f.fatigue + 10, 0, 100); return `The cameras love ${f.last}.`; },
  },
  charity: {
    icon: '❤️', title: () => 'Local charity event', gym: 1,
    when: () => G.money > 1500,
    text: () => `A local youth charity asks if your gym will host a fundraiser open day.`,
    choices: () => [{ t: 'Host it (−£500)', d: '+0.3 rep, +6 members' }, { t: 'Not this time', d: 'Nothing happens' }],
    pick(f, i) { if (i) return 'Maybe next year.'; G.money -= 500; G.rep += .3; G.members += 6; return 'Great turnout. The community loves your gym.'; },
  },
  mentor: {
    icon: '🧑‍🏫', title: () => 'Mentor a young fighter',
    when: f => persOf(f) === 'leader' && G.fighters.some(o => o !== f && (o.level === 'youth' || age(o) < 21)),
    text: f => `${f.last} offers to take one of your youngsters under his wing.`,
    choices: () => [{ t: 'Pair them up', d: 'The youngster gains IQ and defence, +4 leader morale' }, { t: 'Keep them separate', d: 'Nothing happens' }],
    pick(f, i) { if (i) return 'Fair enough.'; const y = G.fighters.find(o => o !== f && (o.level === 'youth' || age(o) < 21)); if (!y) return ''; y.a.iq = Math.min(y.pot.iq + 2, y.a.iq + 2); y.a.def = Math.min(y.pot.def + 2, y.a.def + 1.5); f.morale = clamp(f.morale + 4, 0, 100); return `${y.last} is learning fast from ${f.last}.`; },
  },
  callout: {
    icon: '🔥', title: () => 'Called out!',
    when: f => f.rival && getF(f.rival) && !f.fight && !f.callout,
    text: f => { const o = getF(f.rival), h = (f.hist || []).find(x => x.opp === fname(o)), m = !h ? 'He says he will fight anybody. So let him prove it.' : h.res === 'W' ? 'He got lucky. I want him again.' : h.res === 'L' ? 'I beat him once. It would be a pleasure to do it again.' : 'We never settled it. I want to finish it.'; return `${fname(o)} called out ${f.last} in a post-fight interview: "${m}"`; },
    choices: () => [{ t: 'Accept the callout', d: '+3 hype; promoters will push for the rematch' }, { t: 'Ignore him', d: '−1 hype' }],
    pick(f, i) { if (i) { f.hype = Math.max(0, f.hype - 1); return `${f.last} doesn't take the bait.`; } f.callout = 1; f.hype += 3 * hypeMul(f); return `"Any time, any place." The rematch is on the radar.`; },
  },
};

function storyModalData(e) {
  const S = STORY[e.key], f = getF(e.fid) || G.fighters[0]; if (!S || !f) return null;
  return { S, f, title: S.title(f, e), text: S.text(f, e), choices: S.choices(f, e) };
}
function storyAnswer(i) {
  const e = G.events.shift(); if (!e) return '';
  const S = STORY[e.key], f = getF(e.fid) || G.fighters[0];
  const msg = S && f ? S.pick(f, i, e) : ''; save(); return msg;
}
