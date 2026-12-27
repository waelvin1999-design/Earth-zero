// variety.js: things you see often, said and done in more ways. Free days, press questions, the corner between rounds, key moments.
// G.agS: free-day options shown lately. G.pqs: press questions asked lately. f.fight.pq: the question for this fight.
window.VAR = (() => {
  const rp = a => a[Math.floor(Math.random() * a.length)], up5 = v => Math.max(50, Math.round(v / 50) * 50);

  // ---------- free days ----------
  const fit = () => G.fighters.filter(f => !f.inj), grown = () => fit().filter(f => f.level !== 'youth'), kids = () => fit().filter(f => f.level === 'youth'), pro = () => G.fighters.some(f => f.level === 'pro');
  const next = () => grown().filter(f => f.fight && f.fight.wk > G.t && f.fight.type !== 'tourney').sort((a, b) => a.fight.wk - b.fight.wk), crowd = () => G.fighters.reduce((s, f) => s + (f.fans || 0), 0);
  const learn = (f, k, n) => { f.a[k] = Math.max(f.a[k], Math.min((f.pot[k] || 99) + 3, f.a[k] + n)); }, mor = (f, n) => { f.morale = clamp(f.morale + n, 0, 100); }, tire = (f, n) => { f.fatigue = clamp(f.fatigue + n, 0, 100); }, bond = (f, n) => { f.bond = clamp((f.bond == null ? 50 : f.bond) + n, 0, 100); };
  const fee = k => up5(Math.max(pro() ? 500 : 150, crowd() * .012) * k), low = () => fit().slice().sort((a, b) => a.morale - b.morale)[0], star = () => fit().slice().sort((a, b) => (b.fans || 0) - (a.fans || 0))[0];
  const DAYS = [
    { k: 'legend', ic: '🥋', n: 'An old champion visits', when: () => grown().length && G.money > fee(1) * 8, d: () => `−${money(fee(1))} · everyone +1 fight IQ`, go() { G.money -= fee(1); for (const f of fit()) learn(f, 'iq', 1); return 'He talks for three hours. Nobody looks at a phone.'; } },
    { k: 'hill', ic: '🏃', n: 'Hill run at six', when: () => grown().length, d: () => 'Everyone +1 cardio · −3 morale, +6 fatigue', go() { for (const f of grown()) { learn(f, 'car', 1); mor(f, -3); tire(f, 6); } return 'Nobody says a word on the way up.'; } },
    { k: 'openmat', ic: '👥', n: 'Open mat with other gyms', when: () => grown().length > 1, d: () => 'Two fighters +2 to a skill · 15% somebody takes notes on you', go() { const L = grown().sort(() => Math.random() - .5).slice(0, 2); for (const f of L) learn(f, rp(['grp', 'wre', 'def']), 2); const b = next()[0]; if (b && R() < .15) { sgMod(b, 'def', -2); return `Good rounds, but a man with a notebook watched ${b.last} all day.`; } return `${L.map(f => f.last).join(' and ')} learn something from strangers.`; } },
    { k: 'talk', ic: '🫂', n: 'Sit down with one man', when: () => low() && low().morale < 65, d: () => `${low().last}: +18 morale, and he trusts you more`, go() { const f = low(); mor(f, 18); bond(f, 8); return `You and ${f.last} drink too much tea. It helps.`; } },
    { k: 'food', ic: '🔥', n: 'Cook for the week', when: () => next().length, d: () => `${next().slice(0, 3).map(f => f.last).join(', ')}: +2 cardio on the night`, go() { for (const f of next().slice(0, 3)) sgMod(f, 'car', 2); return 'Forty boxes of rice, each with a name on it.'; } },
    { k: 'doctor', ic: '🩺', n: 'Everybody to the doctor', when: () => G.money > fee(.6) * 8 && G.fighters.some(f => (f.wear || 0) > 15 || f.inj), d: () => `−${money(fee(.6))} · injuries 1 week shorter, old damage heals a little`, go() { G.money -= fee(.6); for (const f of G.fighters) { f.wear = Math.max(0, (f.wear || 0) - 4); if (f.inj && f.inj.wk > 1) f.inj.wk--; } return 'A quiet waiting room full of very large men.'; } },
    { k: 'juniors', ic: '🧒', n: 'Juniors train with the men', when: () => kids().length && grown().length, d: () => 'Juniors +1 to two skills, +6 morale', go() { for (const f of kids()) { for (const k of ['str', 'grp', 'wre', 'iq'].sort(() => Math.random() - .5).slice(0, 2)) learn(f, k, 1); mor(f, 6); } return 'They will talk about it all week at school.'; } },
    { k: 'crew', ic: '📺', n: 'A film crew for a day', when: () => pro() && crowd() > 4e4, d: () => 'Everyone +3% fans · 12% somebody says too much', go() { for (const f of grown()) f.fans = Math.round((f.fans || 0) * 1.03); if (R() < .12) { const f = rp(grown()); if (f && STORY.trouble) G.events.push({ type: 'story', key: 'trouble', fid: f.id }); return 'It went well until somebody left his microphone on.'; } return 'They filmed the bins for twenty minutes. The rest was good.'; } },
    { k: 'photos', ic: '📸', n: 'New photos', when: () => next().length, d: () => `Everyone with a fight: +3 hype`, go() { for (const f of next()) f.hype = (f.hype || 0) + 3; return 'Nobody blinks. One man does. They use that one.'; } },
    { k: 'walk', ic: '🎯', n: 'Walk through the plan', when: () => next().length, d: () => `${next()[0].last}: +2 defence and fight IQ on the night`, go() { const f = next()[0]; sgMod(f, 'def', 2); sgMod(f, 'iq', 2); return `${f.last} could do it with his eyes shut now.`; } },
    { k: 'swap', ic: '⚡', n: 'Swap day', when: () => grown().length, d: () => 'Strikers wrestle, wrestlers box: everyone +1 to his weakest skill', go() { for (const f of grown()) learn(f, ['str', 'grp', 'wre', 'def'].sort((a, b) => f.a[a] - f.a[b])[0], 1); return 'It looks terrible. It works.'; } },
    { k: 'family', ic: '👋', n: 'Families come in', when: () => fit().length > 1, d: () => `−${money(fee(.4))} · everyone +5 morale and more trust`, go() { G.money -= fee(.4); for (const f of G.fighters) { mor(f, 5); bond(f, 4); } return 'Somebody\'s grandmother holds the pads. She is good.'; } },
    { k: 'fans', ic: '🎟️', n: 'Meet the fans', when: () => star() && star().fans > 5000, d: () => `${star().last}: +5% fans, +5 fatigue · new members`, go() { const f = star(); f.fans = Math.round(f.fans * 1.05); tire(f, 5); const n = ri(4, 12) * (pro() ? 2 : 1); G.members += n; return `${f.last} signs everything, one plaster cast included. ${n} new members.`; } },
    { k: 'charity', ic: '🎗️', n: 'Charity night', when: () => G.money > 1.5e6, d: () => `−${money(up5(G.money * .008))} · everyone +4% fans, +4 morale`, go() { G.money -= up5(G.money * .008); for (const f of G.fighters) { f.fans = Math.round((f.fans || 0) * 1.04); mor(f, 4); } return 'The children\'s ward gets a new roof.'; } },
  ];
  LOOP.AG.push(...DAYS);
  const WHY = ['The coach has left the board empty. The day is yours.', 'The boiler is broken, so nobody was going to train properly anyway.', 'It is a bank holiday, and everybody has turned up all the same.', 'The mats are drying. What do you do with the day?', 'It rains all day. The whole team is in the kitchen, looking at you.', 'Somebody has moved your best session to tomorrow. Today is free.', 'Everybody worked hard this month. Pick one thing for today.', 'The phone is quiet for once. Use it.'];
  const why = () => WHY[(G.t * 7 + 3) % WHY.length];

  // ---------- press conferences: q the question, a the four ways to answer it (respect, confident, trash talk), best the one this room wants ----------
  const foe = f => f.fight && getF(f.fight.opp), won = f => (f.streak || 0) > 0, tot = f => { const r = allRec(f); return r.w; };
  const PQ = [
    { k: 'what', q: () => 'What happens on fight night?', a: ['"I do my best, and so does he"', '"I win"', '"He finds out who I am"'] },
    { k: 'lost', w: f => (f.streak || 0) < 0, b: 0, q: () => 'You lost last time. Why should anybody believe in you now?', a: ['"I lost to a better man that night"', '"Come and find out"', '"Ask him how he likes being next"'] },
    { k: 'run', w: f => f.streak >= 4, b: 1, q: f => `${f.streak} wins in a row. Does it get boring?`, a: ['"I was sick with nerves an hour ago"', (f) => `"Ask me again at ${f.streak + 1}"`, '"He is boring. Winning is not"'] },
    { k: 'chal', w: f => f.fight.title && !f.fight.defense, b: 1, q: () => 'He has the belt. What do you have?', a: ['"Respect for the man who holds it"', '"A nail in the wall where it goes"', '"The receipt. He only borrowed it"'] },
    { k: 'def', w: f => f.fight.defense, b: 0, q: () => 'Everybody wants your belt. Are you tired of it?', a: ['"It is an honour, every single time"', '"They can want it. Wanting is free"', '"Tired of easy ones like this, yes"'] },
    { k: 'riv', w: f => f.rival === f.fight.opp, b: 2, q: () => 'You two really do not like each other. What did he do?', a: ['"That stays between us"', '"He knows. He will know it better soon"', '"Bring him here and I will show you"'] },
    { k: 'unb', w: f => { const o = foe(f), r = o && allRec(o); return r && !r.l && r.w > 4; }, b: 1, q: () => 'Nobody has ever beaten him. How do you?', a: ['"With the best camp of my life"', '"Same as everybody else. One punch at a time"', '"Look at who he has fought"'] },
    { k: 'under', w: f => foe(f) && ovr(foe(f)) >= ovr(f) + 4, b: 1, q: () => 'Nobody in this room has picked you to win. Does that hurt?', a: ['"He has earned it. I have to earn mine"', '"Good. Write it down and keep it"', '"Half of this room could not pick a lock"'] },
    { k: 'fav', w: f => foe(f) && ovr(foe(f)) <= ovr(f) - 5, b: 0, q: () => 'On paper this is an easy one. Is it?', a: ['"Nothing in small gloves is easy"', '"It will look easy. That is the hard part"', '"Yes"'] },
    { k: 'old', w: f => age(f) >= 34, b: 1, q: f => `You are ${age(f)}. How much is left?`, a: ['"Enough to know when to stop"', '"Ask the young ones who spar with me"', '"More than he ever had"'] },
    { k: 'young', w: f => age(f) <= 20, b: 0, q: f => `You are ${age(f)}. Should you be here at all?`, a: ['"My mum asks the same thing"', '"I am old enough to win"', '"Check his age. He looks like he needs a nap"'] },
    { k: 'home', w: f => !!(f.home || f.jr || f.created), b: 0, q: f => `You have been at ${G.gymName} from the start. What does your coach say tonight?`, a: ['"Chin down. He has said it for years"', '"That I am ready. He never says that"', '"That we should book a table for nine"'] },
    { k: 'short', w: f => f.fight.short || f.fight.wk - (f.fight.bk || 0) <= 2, b: 1, q: () => 'You did not have long to get ready. Are you fit?', a: ['"Fit enough. Thank you for asking"', '"I am always fit. That is the job"', '"I could beat him straight from the sofa"'] },
    { k: 'fans', w: f => (f.fans || 0) > 5e4, b: 0, q: () => 'Most of the arena is here for you. Is that heavy?', a: ['"It carries me"', '"They came to see a win, so they will"', '"The rest came in by mistake"'] },
    { k: 'one', b: 2, q: () => 'One word for the man next to you?', a: ['"Dangerous"', '"Next"', '"Who?"'] },
    { k: 'eat', b: 2, q: () => 'What did you have for breakfast?', a: ['"Eggs. My dad made them"', '"Nothing. I am hungry, that is the point"', '"His highlight tape. It was a light breakfast"'] },
    { k: 'luck', w: won, b: 1, q: () => 'People say your last win was luck.', a: ['"I will take luck. I will take anything"', f => `"Then I was lucky ${tot(f)} times"`, '"Those people have never been punched"'] },
    { k: 'ppv', w: f => f.fight.ppv, b: 1, q: () => 'The promoter calls this the fight of the year. Is it?', a: ['"Then let us both make it true"', '"He is right, and I am the reason"', '"It will be the shortest one of the year"'] },
    { k: 'plan', b: 1, q: () => 'Can you tell us the plan?', a: ['"Respect him for five rounds, or less"', '"Hit him. Do not get hit"', '"The plan is that he has none"'] },
    { k: 'sleep', w: f => !f.fight.title, b: 0, q: () => 'Do you sleep the night before a fight?', a: ['"Not really. I read"', '"Like a baby"', '"Better than he will the night after"'] },
    { k: 'why', b: 0, q: () => 'Why do you do this for a living?', a: ['"Because somebody believed I could"', '"Because I am good at it"', '"Because of men like him"'] },
    { k: 'money', w: f => f.level === 'pro', b: 0, q: () => 'What do you do with the money if you win?', a: ['"My mum gets a new kitchen"', '"When I win. A dog, I think"', '"Send him flowers"'] },
  ];
  const HIT = ['The whole room laughs, and then it claps.', 'Every phone in the room goes up.', 'That is tomorrow\'s headline.', 'Even the other corner nods.', 'The clip is everywhere by dinner.'], MISS = ['They write it down and move on.', 'A few cameras click. Next question.', 'The room has heard that one before.', 'Somebody coughs.', 'Fine. Nobody will remember it.'];
  const quest = f => { const F = f.fight; if (!F) return null; let q = PQ.find(x => x.k === F.pq); if (!q) { const s = G.pqs = G.pqs || [], ok = PQ.filter(x => { try { return !s.includes(x.k) && (!x.w || x.w(f)); } catch (e) { return false; } }), own = ok.filter(x => x.w), all = PQ.filter(x => { try { return !x.w || x.w(f); } catch (e) { return false; } }).sort((a, b) => s.lastIndexOf(a.k) - s.lastIndexOf(b.k)); q = rp(own.length && Math.random() < .7 ? own : ok.length ? ok : all.slice(0, 3)); F.pq = q.k; s.push(q.k); if (s.length > 11) s.shift(); } return q; };
  {
    const S = STORY.press, _t = S.text, _c = S.choices, _p = S.pick;
    S.text = (f, e) => { const t = _t.call(S, f, e), q = quest(f); return q ? t.replace(/A reporter asks: ".*"$/, `${rp(['A reporter asks', 'The first question', 'A woman in the front row asks', 'A man at the back shouts'])}: "${q.q(f)}"`) : t; };
    S.choices = function (f) { const C = _c.call(S, f), q = quest(f); if (q) q.a.forEach((a, i) => { if (C[i]) C[i] = { ...C[i], t: typeof a === 'function' ? a(f) : a }; }); return C; };
    S.pick = function (f, i) {
      const q = quest(f), F = f.fight, h0 = f.hype || 0, out = _p.call(S, f, i); if (!q || !F || i > 2 || F.press == null) return out;
      const a = typeof q.a[i] === 'function' ? q.a[i](f) : q.a[i]; if (i === 2 && persOf(f) === 'volatile') return out;
      if (q.b === i) { f.hype = (f.hype || 0) + 3; mor(f, 3); return `${a}. ${rp(HIT)} +3 hype.`.replace('". ', '" '); }
      return `${a}. ${i === 2 ? rp(['His opponent does not laugh.', 'The other table stands up. It takes a minute to calm down.', 'His opponent will remember that.']) : rp(MISS)}`.replace('". ', '" ');
    };
  }

  // ---------- the corner between rounds: never the same sentence twice in one fight ----------
  const SAY = {
    td: ['He keeps taking you down. Sprawl and keep it standing.', 'Hips back when he drops his level. You see it coming, so punish it.', 'Stop backing up in a straight line. That is when he shoots.', 'Get your underhook first, then stand up. Do not wait down there.', 'You give him your legs for free. Make him pay with a knee.'],
    drag: ['He can\'t stop the takedown. Keep dragging him down.', 'He hates it down there. Take him back.', 'Look at his face. He does not want to stand up again.', 'Same shot, other side. He has not worked it out.'],
    out: ['You\'re getting outstruck. Close the distance or change levels.', 'You are boxing his fight. Make it ugly.', 'One step closer or one step back. Where you stand now, you get hit.', 'Stop admiring his jab and step inside it.', 'He sees every punch coming. Hide it behind a feint.'],
    hands: ['Your hands are the difference. Keep the jab in his face.', 'He has no answer for the left. Keep giving it to him.', 'Finish with a kick. He only watches your hands.', 'Good round. The same again, and more to the body.'],
    tired: ['He\'s tiring. Make him work.', 'Hear that breathing? Lean on him. Make him carry you.', 'His hands are down at his belly. Go high.', 'He has one good minute left. Do not let him have it.'],
    hurt: ['He\'s hurt! Go and get him.', 'His legs are gone. Pick your shot and finish it.', 'He is one clean punch from going home. Find it.', 'He has looked at his corner three times. He wants out.'],
    gas: ['Breathe. Through the nose. Slow it down for a minute.', 'Do not talk. Deep breaths. Just listen.', 'You breathe like a train. Hold him, rest, then go.', 'Walk him around for a minute. Get your legs back first.'],
    me: ['Look at me. You know where you are? Good. Hands high, and move.', 'Do not be a hero for two minutes. Hold on to him.', 'That eye is closing. Circle away from his right hand.', 'You took that well. You do not need to take another one.'],
    well: ['You are well ahead. Do nothing stupid.', 'You are miles in front. Hands up, and no presents.', 'He needs a knockout and he knows it. Do not stand still for him.', 'Boring is fine. Boring wins.'],
    ahead: ['You are ahead. Keep doing what you are doing.', 'You are winning this. Make him come to you.', 'One more like that one. Nothing fancy.', 'The judges like you tonight. Give them no reason to change.'],
    behind: ['You are behind. We need a big round.', 'I will not lie to you. We need this one.', 'He is taking this away from you. Go and take it back.', 'Whatever you are saving, use it now.'],
    even: ['Even so far. Small adjustments win rounds.', 'It is anybody\'s fight. Win the last thirty seconds, they remember those.', 'Nothing in it. Be first, every time.', 'You wait too long. Nobody gives points for waiting.'],
  };
  // keys: everything that is true right now, the most important first. Something new comes before something said already.
  function corner(m, keys) { const s = m._said = m._said || { k: [], l: {} }, k = keys.find(x => !s.k.includes(x)) || keys[s.k.length % keys.length], n = (s.l[k] = s.l[k] || SAY[k].slice().sort(() => Math.random() - .5)); s.k.push(k); return n.length > 1 ? n.shift() : n[0]; }

  // ---------- key moments: other words for the same trouble ----------
  const ALT = {
    hurtHim: x => ['He is holding on to the fence to stay up.', 'His eyes are somewhere else.', `${x.he} smiles. People only smile like that when it hurts.`], hurtMe: x => ['His legs are doing their own thing.', 'He looks at you, but he does not see you.', `He is on wobbly legs, and ${x.he} knows it.`],
    myBack: x => [`${x.he} can only wait and defend now.`, x.gp === 'mount' ? 'Knees high, both hands free. Nothing but time.' : 'Both hooks are in. Nothing but time.'], hisBack: x => ['This is the last place he wants to be.', 'Somebody in your corner has stopped breathing.'],
    late: x => [`${x.left} left, and it is this close.`, `You have ${x.left} to win it.`], ahead: x => [`He has it, if he does nothing silly for ${x.left}.`, `${x.left} between him and the win.`],
    cut: x => ['It runs into his eye every time he blinks.', 'The referee has looked twice. He will not look a third time.'], leg: x => ['He has stopped putting weight on it.', `Another one, same place. ${x.he} has done his homework.`],
    hisGas: x => ['He has put his hands on his knees for a second.', 'You can hear him breathing from here.', 'He has stopped moving his head.'], myGas: x => ['He is breathing through his mouth, and everybody can see it.', 'There is nothing left behind the punches.', 'He has spent it all, too early.'],
    down: x => [`${x.he} has all his weight on him.`, 'The clock runs for the man on top.', 'He looks up at the lights, and at you.'], top: x => [`${x.he} is looking for a way up.`, 'He has got him where he wants him.', 'Good position. Now do something with it.'],
    fence: x => ['A shoulder in his jaw, and no room to move.', 'The crowd starts to whistle, and the judges are watching.'], rush: x => [`${x.he} did not come here to feel him out.`, 'He is swinging like he has a train to catch.', 'No jab, no waiting, just hooks.'],
    crowd: x => ['They have paid for more than this.', 'Even the man selling drinks has turned away.'], hand: x => ['He shakes it when he thinks nobody is looking.', 'He keeps opening and closing that glove.'],
  };
  { const KM = KEEP.KM; for (const k in ALT) if (KM[k]) { const _k = KM[k]; KM[k] = x => { const D = _k(x); if (!(k === 'late' && x.need) && Math.random() < .72) D.s = rp(ALT[k](x)); return D; }; } }

  return { DAYS, why, PQ, quest, corner, SAY };
})();
