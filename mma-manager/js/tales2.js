// tales2.js — more variety for weekly events
(() => {
  const adult = f => f.level !== 'youth';
  const mor = (f, n) => f.morale = clamp(f.morale + n, 0, 100);
  const up = (f, k, n) => { f.a[k] = Math.min((f.pot[k] || 99) + 2, f.a[k] + n); };
  Object.assign(STORY, {
    charity: { icon: '🎗️', title: () => 'Charity fight night', when: f => adult(f) && (f.fans || 0) > 80,
      text: f => `A local children's charity asks ${f.last} to host their fundraiser.`,
      choices: () => [{ t: 'Host it', d: '+fans, +1 rep, +8 fatigue' }, { t: `Donate instead (${money(bigC(500))})`, d: '+1 rep' }, { t: 'Decline', d: 'Nothing happens' }],
      pick(f, i) { if (i === 0) { f.fans = Math.round((f.fans || 0) * 1.1 + 40); G.rep = Math.min(100, G.rep + 1); f.fatigue = clamp(f.fatigue + 8, 0, 100); return `${f.last} raises a fortune. The town loves him.`; }
        if (i === 1) { G.money -= bigC(500); G.rep = Math.min(100, G.rep + 1); return 'A big cheque and a nice photo.'; } return 'Maybe next year.'; } },
    docu: { icon: '🎬', title: () => 'Documentary crew', when: f => adult(f) && (f.hype || 0) > 10,
      amt: f => Math.round((400 + (f.hype || 0) * 30) / 50) * 50,
      text: (f, e) => `A streaming channel wants to film ${f.last}'s next camp. They'll pay ${money(e.amt)}.`,
      choices: (f, e) => [{ t: `Let them film (+${money(e.amt)})`, d: '+5 hype, −5 morale (cameras everywhere)' }, { t: 'Closed doors', d: '+4 morale' }],
      pick(f, i, e) { if (i === 0) { G.money += e.amt; f.hype += 5; mor(f, -5); return 'The trailer drops and it looks great.'; } mor(f, 4); return 'Nobody films our camp.'; } },
    treadmill: { icon: '🔧', title: () => 'Equipment breaks', gym: 1, when: () => G.t > 6,
      text: () => 'The main treadmill and two heavy bags gave out on the same day.',
      choices: () => [{ t: `Replace now (${money(bigC(900))})`, d: 'Back to normal' }, { t: 'Make do', d: '−4 morale for everyone' }],
      pick(f, i) { if (i === 0) { G.money -= bigC(900); return 'New kit arrives on Monday.'; } for (const x of G.fighters) mor(x, -4); return 'Skipping ropes it is.'; } },
    visitor: { icon: '🥊', title: () => 'Visiting pro wants rounds', when: f => adult(f) && !f.inj && !f.fight,
      text: f => `A ranked pro passing through town asks to spar ${f.last} for a week.`,
      choices: () => [{ t: 'Hard sparring', d: '+2 striking, +1 IQ · 20%: minor injury' }, { t: 'Technical rounds only', d: '+1 IQ' }, { t: 'No thanks', d: '' }],
      pick(f, i) { if (i === 0) { up(f, 'str', 2); up(f, 'iq', 1); if (R() < .2) { f.inj = { n: 'Bruised ribs', wk: 2 }; return `Great work — but ${f.last} takes a rib shot. 2 weeks out.`; } return `${f.last} holds his own. Big confidence boost.`; }
        if (i === 1) { up(f, 'iq', 1); return 'Lots learned, nobody hurt.'; } return 'Maybe another time.'; } },
    junk: { icon: '🍔', title: () => 'Caught at the takeaway', when: f => adult(f) && (f.diet === 'basic' || R() < .3),
      text: f => { const w = f.fight ? Math.max(1, f.fight.wk - G.t) : 0; return `A member spotted ${f.last} in a burger queue at midnight${w ? `, ${w === 1 ? 'one week' : `${w} weeks`} before he has to make weight` : ', one hour after telling everybody about his new diet'}.`; },
      choices: () => [{ t: 'Extra cardio as punishment', d: '+10 fatigue, +1 cardio' }, { t: 'Let it slide', d: '+3 morale' }, { t: 'Team meeting about discipline', d: '+2 morale for everyone else, −4 for him' }],
      pick(f, i) { if (i === 0) { f.fatigue = clamp(f.fatigue + 10, 0, 100); up(f, 'car', 1); return `${f.last} runs it off. Every last calorie.`; } if (i === 1) { mor(f, 3); return 'Everyone needs a cheat meal.'; }
        for (const x of G.fighters) mor(x, x === f ? -4 : 2); return 'The message lands. Clean eating all round.'; } },
    fan: { icon: '💌', title: () => 'Letter from a young fan', when: f => adult(f) && (f.fans || 0) > 40,
      text: f => `A young fan in hospital wrote to ${f.last} saying he watches every fight.`,
      choices: () => [{ t: 'Visit him', d: '+8 morale, +fans' }, { t: `Send signed gloves (${money(80)})`, d: '+fans' }],
      pick(f, i) { f.fans = Math.round((f.fans || 0) + 30 + (f.fans || 0) * .04); if (i === 0) { mor(f, 8); return `${f.last} spends the afternoon there. Nobody in the gym stops talking about it.`; } G.money -= 80; return 'The gloves arrive with a long note.'; } },
    podcast: { icon: '🎙️', title: () => 'Podcast invite', when: f => adult(f) && (f.hype || 0) > 5,
      text: f => `A big combat-sports podcast wants ${f.last} on for two hours.`,
      choices: () => [{ t: 'Go on', d: '+4 hype · 25%: says something he regrets' }, { t: 'Decline', d: '' }],
      pick(f, i) { if (i === 1) return 'Training comes first.'; f.hype += 4; if (R() < .25) { G.rep = Math.max(0, G.rep - 1); mor(f, -3); return `${f.last} goes off-script. The clip spreads for the wrong reasons.`; } return 'Great episode. New fans everywhere.'; } },
    power: { icon: '⚡', title: () => 'Power cut', gym: 1, when: () => R() < .5,
      text: () => 'A storm has knocked the power out across the block.',
      choices: () => [{ t: `Hire a generator (${money(bigC(350))})`, d: 'Training as normal' }, { t: 'Train outdoors', d: '+1 cardio for everyone, +5 fatigue' }],
      pick(f, i) { if (i === 0) { G.money -= bigC(350); return 'The lights flicker back on.'; } for (const x of G.fighters) { up(x, 'car', 1); x.fatigue = clamp(x.fatigue + 5, 0, 100); } return 'Hill sprints in the rain. Old school.'; } },
    seminar: { icon: '🥋', title: () => 'Grappling seminar', when: f => adult(f),
      text: f => `A famous grappling coach is running a weekend seminar nearby. ${f.last} wants to go.`,
      choices: f => [{ t: `Send him (${money(starC(600, f))})`, d: '+2 grappling, +1 wrestling' }, { t: 'Not this time', d: '−2 morale' }],
      pick(f, i) { if (i === 0) { G.money -= starC(600, f); up(f, 'grp', 2); up(f, 'wre', 1); return `${f.last} comes back with a new choke.`; } mor(f, -2); return 'Next time.'; } },
    wedding: { icon: '💍', title: () => 'Team wedding', when: f => adult(f) && age(f) > 23 && G.fighters.length > 1,
      text: f => `${f.last} is getting married and the whole gym is invited.`,
      choices: () => [{ t: 'Close the gym for the day', d: '+6 morale for everyone, −10 fatigue' }, { t: 'Send a gift', d: `+4 morale for him (${money(150)})` }],
      pick(f, i) { if (i === 0) { for (const x of G.fighters) { mor(x, 6); x.fatigue = clamp(x.fatigue - 10, 0, 100); } return 'Best day of the year.'; } G.money -= 150; mor(f, 4); return 'A lovely gift. He appreciates it.'; } },
  });
})();
