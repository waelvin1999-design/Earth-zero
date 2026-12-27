// youth.js: juniors, 12 to 15. Make one at the start or once a year from Scouting, coach him through junior events,
// and on his 16th birthday the cartoon becomes the adult portrait and he joins the amateurs.
window.YOUTH = (() => {
  const E = s => UIH.esc(String(s)), pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, $q = s => document.querySelector(s), ft = h => `${Math.floor(h / 12)}'${Math.floor(h % 12)}"`;
  const kid = f => !!f && f.level === 'youth', J = f => f.jr || (f.jr = { g: 0, s: 0, b: 0, w: 0, l: 0 });
  const cls = f => kid(f) ? `Junior, ${f.wt} lb` : wcById(f.wc).name;
  const med = f => { const j = f.jr; return j ? [['🥇', j.g], ['🥈', j.s], ['🥉', j.b]].filter(x => x[1]).map(x => x[0] + x[1]).join(' ') : ''; };

  // ---------- junior events: three bouts each. Every rival has one thing you can see, and one plan suits it ----------
  const EV = {
    jr: { ic: '🤼', t: 'Grappling', w: { grp: .4, wre: .4, iq: .2 }, gain: ['grp', 'wre', 'iq'], m: [
      ['Shoot for his legs', 'Get under him early', 'tall', 'strong', '{n} ducks under and takes both legs.', '{o} drops his hips and the shot goes nowhere.'],
      ['Pull him into your guard', 'Use his weight against him', 'strong', 'clever', '{n} lets him push, sits down and sweeps him over.', '{o} knows the trick and passes to the side.'],
      ['Tie him up', 'Slow the bout down', 'quick', 'tall', '{n} gets a grip on both wrists. No more running.', 'Those long arms come free every time.']] },
    jk: { ic: '🥋', t: 'Kickboxing', w: { str: .45, spd: .3, def: .25 }, gain: ['str', 'spd', 'def'], m: [
      ['Get close', 'Inside his reach', 'tall', 'strong', '{n} steps inside and scores with both hands.', '{o} just walks him back to the ropes.'],
      ['Stay at long range', 'Kick and move away', 'strong', 'tall', '{n} kicks, moves and is never there.', '{o} has the longer legs and wins that game.'],
      ['Wait and counter', 'Let him miss first', 'quick', 'clever', '{o} rushes in and runs onto the left hand.', '{o} waits as well. The judges like him more.']] },
    jm: { ic: '🏅', t: 'Junior MMA', w: { str: .25, wre: .25, grp: .2, spd: .15, iq: .15 }, gain: ['str', 'wre', 'iq'], m: [
      ['Take him down', 'Make it a wrestling match', 'tall', 'strong', '{n} gets the takedown and stays on top.', '{o} is too heavy to move.'],
      ['Keep it standing', 'Move, score, move', 'strong', 'quick', '{n} circles all bout and {o} never catches him.', '{o} is faster on his feet.'],
      ['Mix it up', 'Punch, then shoot', 'clever', 'tall', '{o} is still guessing when the bell goes.', 'The shots come from too far away.']] },
  };
  const TR = { tall: ['Tall', 'He is a head taller, with long arms.', 'His sleeves end at his elbows.', 'He looks down at the referee.', 'All arms and legs, and he uses both.'], strong: ['Strong', 'He is built like a small wardrobe.', 'He carried both bags in, his and his dad\'s.', 'His handshake hurts.', 'He already has a neck.'], quick: ['Quick', 'He never stands still and he starts fast.', 'He won his last bout before you found a seat.', 'He bounces on his toes and looks bored.', 'His coach keeps telling him to slow down.'], clever: ['Clever', 'He watches and waits for a mistake.', 'He has watched every bout today, with a pen.', 'He looks at your hands, then at your boy\'s feet.', 'He lets the others tire themselves out.'] };
  // between two bouts something can happen. v: what it does to the next one, or a pair: how it goes well or badly
  const INC = [
    ['A nosebleed', '{n} has gone white. It is only a little blood, but it is his.', ['Cold water and a joke', .5, 'He laughs. The colour comes back.'], ['Straight back out', [.9, -.9], 'He forgets about it in ten seconds.', 'He keeps touching his nose.']],
    ['The other boy is crying', '{n} has just beaten him, and does not know where to look.', ['Send him over', .2, 'They shake hands. {n} walks back a bit taller.', 4], ['Keep him warm', .5, 'He skips in the corner until his name is called.']],
    ['A voice from the third row', 'It is his mum. She is louder than you.', ['Let her shout', [.9, -.7], 'He grins. She is right about the left hand, too.', 'He looks at the seats more than at the mat.'], ['Ask her to sit down', .3, 'She sits down. She is not happy about it.']],
    ['He wants to go home', '"My stomach hurts," says {n}. It is not his stomach.', ['Tell him he can', [1, -.5], '"No," he says. "One more." And he means it.', 'He stays, but he is halfway home already.'], ['Tell him about your first bout', .5, 'You were sick in a bucket. He likes that story.']],
    ['No mouthguard', 'It was in his bag. Now it is not in his bag.', ['Buy a new one', .2, 'It tastes of plastic. It works.'], ['Everybody looks for it', [.8, -.6], 'It was in his shoe. Everybody claps.', 'It takes twenty minutes. He is cold now.']],
    ['A man with a notebook', 'He writes something down every time {n} moves.', ['Tell {n}', [1, -.8], 'He wants to give him something to write about.', 'Now he moves like a boy who is being watched.'], ['Say nothing', .2, '{n} has not even seen him.']],
    ['He tells everybody he will win', 'Loudly. The next boy is standing right there.', ['Let him', [.9, -.9], 'Then he has to do it, he says. Fair.', 'The other boy has gone very quiet. Not in a good way.'], ['A quiet word', .4, 'He goes red, and then he goes to warm up.']],
    ['A whole bag of sweets', '{n} ate them between the bouts. All of them.', ['Make him run', .3, 'Three times round the hall. Better.'], ['Hope for the best', [1.1, -.9], 'He is unstoppable for about four minutes. It is enough.', 'He comes down in the middle of the bout.']],
    ['His rival is watching', 'A boy he lost to once has come to sit in the front.', ['"Show him"', [.8, -.6], '{n} does not take his eyes off the mat again.', 'He looks over. Twice.'], ['Turn him round', .4, 'You talk about lunch. It works.']],
  ];
  const GOOD = ['{n} does exactly what you said, and it works.', 'You could not have drawn it better on the board.', '{o} has no idea what to do about it.', '{n} looks over at you once, to check that you saw it.'], BADL = ['{o} seems to have been waiting for just that.', 'It is the wrong plan for this boy.', '{n} tries it three times. Three times it goes wrong.', '{o} smiles when he sees it coming.'], WINL = ['{n} does as he is told and it is enough.', 'It is close, and {n} wants it more.', '{n} finds something in the last ten seconds.', 'Not pretty, but it counts.'], LOSL = ['It is close, but the other boy does a bit more.', '{n} starts well and runs out of ideas.', 'One mistake, and {o} was waiting for it.', 'He did a lot right today. Not enough of it.'];
  const DONE = [[], ['Best of the day. He sleeps with it round his neck.', 'He is still wearing it at the petrol station.', 'He wants to know when the next one is.', 'His photo goes up in the gym by Monday.'], ['One bout from gold. He wants to go again next month.', 'He holds it like it is heavy. Next time, he says.', 'So close. He does not say much in the car.', 'Second of a whole hall full. He will see it tomorrow.'], ['A medal to take to school on Monday.', 'Third. He asks if bronze is a real metal.', 'It hangs on his door by the evening.', 'He lost one, and he can tell you exactly why.'], ['Out in the first bout. He asks what he should work on.', 'A long drive for four minutes. He wants to come again.', 'He cries a little, and then he eats two burgers.', 'You both know what to train next week.']], rp = a => a[Math.floor(Math.random() * a.length)];
  const BO = ['First bout', 'Semi-final', 'Final'], ME = ['', 'Gold', 'Silver', 'Bronze', 'No medal'], MI = ['', '🥇', '🥈', '🥉', '🎽'];
  const evOf = f => EV[f.fight && f.fight.pid] || EV.jr, yrs = f => (G.t - f.born) / 52;
  const rate = (f, v) => Object.entries(v.w).reduce((s, [k, w]) => s + f.a[k] * w, 0) + (f.morale - 65) * .04 - f.fatigue * .05;
  const chance = (f, v, m, plan) => 1 / (1 + Math.exp(-(rate(f, v) + plan * 4.5 - (16 + (Math.min(16, yrs(f)) - 12) * 7 + [-5, -1, 3][m] + gauss() * 3.5)) / 5.5));
  function place(f) { const v = evOf(f); for (let m = 0; m < 3; m++) if (R() > chance(f, v, m, 0)) return 4 - m; return 1; }
  simTourney = f => ({ place: place(f) });
  function finish(f, p) { const j = J(f), n = promoById(f.fight.pid).n; JUN.met(f, getF(f.fight.opp), p); j.w += 4 - p; if (p > 1) j.l++; if (p < 4) j['gsb'[p - 1]]++; applyResult(f, { place: p }); return n; }
  function auto(f) { const p = place(f), n = finish(f, p); if (p < 4) HOOK.banner(MI[p], `${f.last}: ${ME[p].toLowerCase()}`, n, p === 1); }
  function day(f, then) { if (INBOX.now()) return open(f, then); if (!(G.box || []).some(m => m.e.type === 'junior' && m.e.fid === f.id)) INBOX.put({ type: 'junior', fid: f.id }); then(); }

  const cv = (k, s) => `<canvas data-yk="${k}" width="${s * 2}" height="${s * 2}" style="width:${s}px;height:${s}px"></canvas>`;
  const paint = m => document.querySelectorAll('#modal canvas[data-yk]').forEach(c => { const f = m[c.dataset.yk]; if (f) drawBust(c.getContext('2d'), c.width, c.height, f, c.dataset.yk === 'op' ? { flip: true } : {}); });
  function foes(f) {
    const fav = getF(f.fight.opp), tr = ['tall', 'strong', 'quick', 'clever'].sort(() => R() - .5);
    return [0, 1, 2].map(i => { if (i === 2 && fav) return { ...fav, look: { ...fav.look }, kid: Math.min(15, age(fav)), tr: tr[i] }; const n = genName(true); return { id: 'k' + ri(1, 1e9), last: n.last, c: n.c, kid: clamp(age(f) + ri(-1, 1), 12, 15), look: { skin: skinFor(n.c), hair: pick(HAIR), shorts: pick(SHORTS) }, tr: tr[i] }; });
  }
  function open(f, done) {
    const fi = f.fight, p = promoById(fi.pid), v = evOf(f), F = foes(f), say = (t, o) => E(t.replace(/\{n\}/g, f.last).replace(/\{o\}/g, o.last));
    const dots = (b, end) => `<span class="yb">${BO.map((n, i) => `<i class="${i < b ? 'w' : i === b ? (end ? 'l' : 'on') : ''}">${n}</i>`).join('')}</span>`;
    const head = (b, end) => `<div class="yh"><b>${v.ic} ${E(p.n)}</b>${dots(b, end)}</div>`;
    const inc = (b, said) => {
      const I = rp(INC.filter(x => x[0] !== G.jrI)); G.jrI = I[0]; INBOX.lock();
      modal(`<div class="yw">${head(b)}<p class="yl">${said}</p><div class="yv one"><div>${cv('me', 84)}<b>${E(f.last)}</b><small>${age(f)}, ${f.wt} lb</small></div><p><b>${I[0]}</b>${say(I[1], F[b])}</p></div><div class="yp">${[I[2], I[3]].map((c, i) => `<button data-yi="${i}"><b>${say(c[0], F[b])}</b><small>${Array.isArray(c[1]) ? 'Could go either way' : c[3] > 0 ? 'Good for his morale' : c[1] < .3 ? 'Nothing lost' : 'Helps a little'}</small></button>`).join('')}</div></div>`); paint({ me: f });
      document.querySelectorAll('[data-yi]').forEach(x => x.onclick = ev => { ev.stopPropagation(); const c = I[2 + +x.dataset.yi], two = Array.isArray(c[1]), ok = !two || R() < .55; pl2 = two ? c[1][ok ? 0 : 1] : c[1]; if (c[3] > 0) f.morale = clamp(f.morale + c[3], 0, 100); step(b, say(two && !ok ? c[3] : c[2], F[b]), 1); });
    }; let pl2 = 0;
    const step = (b, said, seen) => {
      if (b && !seen && R() < .4) return inc(b, said); const o = F[b], hint = TR[o.tr][1 + (o.hi == null ? (o.hi = Math.floor(R() * (TR[o.tr].length - 1))) : o.hi)];
      modal(`<div class="yw">${head(b)}${said ? `<p class="yl">${said}</p>` : ''}<div class="yv"><div>${cv('me', 84)}<b>${E(f.last)}</b><small>${age(f)}, ${f.wt} lb</small></div><p><b>${TR[o.tr][0]}</b>${hint}<br>What do you tell ${E(f.last)}?</p><div>${cv('op', 84)}<b>${E(o.last)}</b><small>${o.kid}${f.jr && f.jr.rv && f.jr.rv.id === o.id && JUN.vs(f) ? `<br>${JUN.vs(f)}` : ''}</small></div></div>
      <div class="yp">${v.m.map((m, i) => `<button data-yp="${i}"><b>${m[0]}</b><small>${m[1]}</small></button>`).join('')}</div></div>`);
      paint({ me: f, op: o });
      document.querySelectorAll('[data-yp]').forEach(x => x.onclick = ev => {
        ev.stopPropagation(); INBOX.lock(); const m = v.m[+x.dataset.yp], g = m[2] === o.tr ? 1 : m[3] === o.tr ? -1 : 0, w = R() < chance(f, v, b, g + pl2); pl2 = 0;
        const t = `${g > 0 ? say(R() < .5 ? m[4] : rp(GOOD), o) : g < 0 ? say(R() < .5 ? m[5] : rp(BADL), o) : say(rp(w ? WINL : LOSL), o)} <b class="${w ? 'g' : 'r'}">${w ? `${E(f.last)} wins${g < 0 ? ' anyway' : ''}, ${ri(3, 7)}-${ri(0, 2)}` : `${E(o.last)} wins, ${ri(3, 6)}-${ri(0, 2)}`}.</b>`;
        if (w && b < 2) return step(b + 1, t); over(w ? 1 : 4 - b, b, t);
      });
    };
    const over = (pl_, b, t) => {
      const a0 = { ...f.a }; finish(f, pl_); const up = v.gain.filter(k => f.a[k] - a0[k] > .1).map(k => (ATTRS.find(a => a[0] === k) || [k, k])[1]), j = J(f);
      modal(`<div class="yw">${head(pl_ === 1 ? 3 : b, pl_ > 1)}<p class="yl">${t}</p><div class="ye"><div class="yc1 ${pl_ < 4 ? 'm' + pl_ : ''}">${cv('me', 116)}</div><div><h2>${MI[pl_]} ${ME[pl_]}</h2><p>${rp(DONE[pl_])}</p><small>${up.length ? `Better at: ${up.join(', ')}. ` : ''}Junior record ${j.w}-${j.l}${med(f) ? `, ${med(f)}` : ''}</small></div></div><div class="row"><span class="sp"></span><button class="pri" id="ydone">Done</button></div></div>`);
      paint({ me: f }); $q('#ydone').onclick = ev => { ev.stopPropagation(); closeModal(); done(); };
    };
    step(0);
  }

  // ---------- birthdays ----------
  { const _ob = onBirthday; onBirthday = function (f) {
    const k = kid(f), out = _ob.apply(this, arguments); try {
      if (k && isMine(f.id) && G.fighters.includes(f)) { const a = age(f);
        if (kid(f)) { log(`🎂 ${fname(f)} is ${a}. ${ft(f.h)} and ${f.wt} lb now.`, 'info'); HOOK.banner('🎂', `${f.last} is ${a}`, `${ft(f.h)}, ${f.wt} lb`); }
        else { const j = J(f); f.hype = (f.hype || 0) + Math.min(10, j.g * 2 + j.s); f.jrd = 1; HOOK.banner('🎂', `${f.last} is 16`, 'He can fight as an amateur now', 1); if (window.INBOX) INBOX.put({ type: 'sixteen', fid: f.id }); } }
    } catch (e) { console.error('youth', e); } return out; }; }
  function sixteen(f, done) { // the cartoon turns over and the adult portrait is on the other side
    if (!f) return done(); const j = JUN.J(f), gs = j.gift ? [] : JUN.gifts(f);
    modal(`<div class="yw y16"><div class="yflip"><div>${cv('kid', 132)}</div><div>${cv('man', 132)}</div></div><div><h2>${E(f.first)} is 16 ${UIH.potS(UIH.potStars(potOvr(f)))}</h2><p>${ft(f.h)}, ${f.wt} lb, and an adult from today. ${JUN.verdict(f)}</p><p class="mut">${j.a0 && j.a0 < 16 ? `Here since he was ${j.a0}. ` : ''}Junior record ${j.w}-${j.l}${med(f) ? `, ${med(f)}` : ''}. School ${Math.round(j.sch)}.</p></div></div>${gs.length ? `<p class="jq">What does he take with him?</p><div class="yp">${gs.map(k => `<button data-jg="${k}"><b>${JUN.GI[k][0]} ${E(JUN.GI[k][1](f))}</b><small>${E(JUN.GI[k][2](f))}</small></button>`).join('')}</div>` : '<div class="row"><span class="sp"></span><button class="pri" id="ydone">Welcome to the team</button></div>'}`);
    const k = $q('#modal canvas[data-yk="kid"]'); if (window.KID) KID.draw(k.getContext('2d'), k.width, k.height, f, { age: 15 }); paint({ man: f });
    document.querySelectorAll('#modal [data-jg]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const n = JUN.gift(f, b.dataset.jg); closeModal(); UIH.toast(`${f.last}: ${n.toLowerCase()}`); done(); });
    if ($q('#ydone')) $q('#ydone').onclick = ev => { ev.stopPropagation(); closeModal(); done(); };
  }

  // ---------- the creator ----------
  const wait = () => Math.max(0, (G.jrT == null ? -99 : G.jrT) + 52 - G.t), cost = () => Math.min(5000, 1000 + 500 * (G.jrN || 0));
  const card = () => { const w = wait(); return `<div class="card yc"><canvas data-ydemo width="112" height="112"></canvas><div class="sp"><h3>Create a junior</h3><p class="mut">Your own fighter, aged 12 to 15. The younger he starts, the better his odds of real talent. He joins the adults at 16. One a year.</p></div><button class="pri sm" data-mkjr ${w ? 'disabled' : ''}>${w ? `In ${pl(w, 'week')}` : money(cost())}</button></div>`; };
  const demo = () => { JUN.paint(); document.querySelectorAll('canvas[data-ydemo]:not([data-ok])').forEach(c => { c.dataset.ok = 1; KID.draw(c.getContext('2d'), 112, 112, { id: 'demo' + (G.jrN || 0), kid: 13, look: { skin: SKIN[(G.jrN || 0) % 5], hair: HAIR[(1 + (G.jrN || 0)) % 7], shorts: '#ff7a1a' } }); }); };
  showCreator = function (mid) {
    mid = mid === true; const had = G.fighters.some(kid), AG = mid ? [12, 13, 14, 15] : [...(had ? [] : [12, 13, 14, 15]), 16, 17, 18, 19, 20, 21, 22, 24, 26], c0 = G.country || 'ENG', fee = cost();
    const opt = Object.entries(COUNTRY_N).map(([k, n]) => `<option value="${k}" ${k === c0 ? 'selected' : ''}>${n}</option>`).join('');
    let d = null; const V = id => ($q(id).value || '').trim().replace(/[<>]/g, ''), A = () => parseInt($q('#cfa').value, 10);
    const roll = () => { if (!$q('#cfc')) return; d = genFighter({ age: 18, quality: .5 }); d.c = V('#cfc'); d.look.skin = skinFor(d.c); show(); };
    const show = () => { if (!$q('#cfa')) return; const a = A(), y = a < 16; d.born = G.t - a * 52 - 20; d.look.face = null; paint({ me: d }); $q('#cfn').textContent = JUN.early(a); $q('#cfod').innerHTML = JUN.odds(a); $q('#cfwl').textContent = y ? 'Grows into' : 'Weight class'; $q('#cfo').textContent = mid ? `Sign him, ${money(fee)}` : 'Sign this fighter'; };
    modal(`<div class="ycr"><div class="ycl">${cv('me', 128)}<button class="sm" id="cfr">🎲 New look</button></div><div><h2>${mid ? 'Create a junior' : 'Create your fighter'}</h2><p class="mut" id="cfn"></p><div class="jod" id="cfod"></div>
    <div class="ycg"><div><label>First name</label><input id="cf1" maxlength="14" placeholder="First"></div><div><label>Last name</label><input id="cf2" maxlength="16" placeholder="Last"></div><div><label>Nickname</label><input id="cf3" maxlength="18" placeholder="Optional"></div>
    <div><label>Age</label><select id="cfa">${AG.map(a => `<option value="${a}" ${a === (mid ? 12 : 18) ? 'selected' : ''}>${a}${a < 16 ? ' (junior)' : ''}</option>`).join('')}</select></div><div><label>Country</label><select id="cfc">${opt}</select></div><div><label>Style</label><select id="cfs">${Object.entries(STYLES).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select></div>
    <div><label id="cfwl">Weight class</label><select id="cfw">${WCS.map(w => `<option value="${w.id}" ${w.id === 'LW' ? 'selected' : ''}>${w.name}</option>`).join('')}</select></div></div></div></div>
    <div class="row"><button id="cfb">Back</button><span class="sp"></span><button class="pri" id="cfo">Sign</button></div>`);
    roll(); $q('#cfr').onclick = ev => { ev.stopPropagation(); roll(); }; $q('#cfa').addEventListener('change', show); $q('#cfc').addEventListener('change', roll);
    $q('#cfb').onclick = ev => { ev.stopPropagation(); closeModal(); if (!mid) UIH.picker(); };
    $q('#cfo').onclick = ev => {
      ev.stopPropagation(); if (mid && (wait() || G.money < fee)) return UIH.toast(wait() ? 'One a year' : `You need ${money(fee)}`);
      const a = A(), f = createFighter({ first: V('#cf1'), last: V('#cf2'), nick: V('#cf3'), c: V('#cfc'), wc: V('#cfw'), style: V('#cfs'), age: a, id: d.id, look: d.look, late: mid });
      if (mid) { G.money -= fee; if (G.weekFin) G.weekFin.other = (G.weekFin.other || 0) - fee; G.jrN = (G.jrN || 0) + 1; }
      addFighter(f, signCost(f).stip); if (a < 16) { G.jrT = G.t; JUN.start(f, a, mid); }
      log(a < 16 ? `🧒 ${fname(f)}, ${a}, joins the juniors at ${G.gymName}.` : `🧬 ${fname(f)} is the first fighter of ${G.gymName}.`, 'good'); closeModal();
      if (!mid && a < 16) { save(); UIH.render(); return UIH.picker(); } // now an adult who can fight while he grows up
      G.picks = null; adultFirst(f); save(); UIH.render(); let s = mid; try { s = s || localStorage.getItem('mmaHtp'); } catch (e) { } if (s) UIH.toast(mid ? `${f.last} has joined the juniors` : 'Choose his training, then advance the week');
    };
  };
  function adultFirst(f) { if (kid(f) || !kid(G.fighters[0])) return; G.fighters = [f, ...G.fighters.filter(x => x !== f)]; }
  { const _cp = choosePick; choosePick = function (id) { const out = _cp.apply(this, arguments), f = G.fighters.find(x => x.id === id); if (f) { adultFirst(f); save(); } return out; }; }
  document.addEventListener('click', e => { const x = e.target.closest && e.target.closest('[data-mkjr],[data-jonly]'); if (!x || x.disabled) return; e.stopPropagation(); if ('mkjr' in x.dataset) return showCreator(true); G.picks = null; save(); closeModal(); UIH.render(); UIH.toast('Adults can join any time, from Scouting'); }, true);

  // ---------- a few stories of their own ----------
  const mor = (f, n) => f.morale = clamp(f.morale + n, 0, 100), fat = (f, n) => f.fatigue = clamp(f.fatigue + n, 0, 100), up = (f, k, n) => f.a[k] = Math.min(f.pot[k], f.a[k] + n), bond = (f, n) => f.bond = clamp((f.bond == null ? 50 : f.bond) + n, 0, 100), pay = n => { G.money -= n; if (G.weekFin) G.weekFin.other = (G.weekFin.other || 0) - n; };
  Object.assign(STORY, {
    y_school: { youth: 1, icon: '📚', title: () => 'A call from school', when: () => R() < .5, text: f => `${f.first}'s maths teacher rings. He has fallen asleep at his desk twice this week.`,
      choices: () => [{ t: 'Homework at the gym first', d: '−£150 for a tutor, +1 fight IQ, +3 morale' }, { t: 'Two weeks off', d: '−25 fatigue, −4 morale' }, { t: 'Have a word with him', d: '50%: +4 morale. Otherwise −5' }],
      pick(f, i) { if (!i) { pay(150); up(f, 'iq', 1); mor(f, 3); return `The other kids start bringing their books too.`; } if (i === 1) { fat(f, -25); mor(f, -4); return `${f.last} sleeps for most of it.`; } if (R() < .5) { mor(f, 4); return `He promises. He means it.`; } mor(f, -5); return `He nods at the floor and says nothing.`; } },
    y_lift: { youth: 1, icon: '🚗', title: () => 'Nobody can drive him', when: () => R() < .5, text: f => `${f.first}'s mum has a new shift. Nobody can bring him on Tuesdays and Thursdays.`,
      choices: () => [{ t: 'Pick him up yourself', d: '+10 bond, +5 morale, −£80 petrol' }, { t: 'Pay for taxis', d: '−£400, +2 morale' }, { t: 'He can train at home', d: '−5 morale, −10 fatigue' }],
      pick(f, i) { if (!i) { pay(80); bond(f, 10); mor(f, 5); return `Twenty minutes each way. He never stops talking.`; } if (i === 1) { pay(400); mor(f, 2); return `The driver has started coming in to watch.`; } mor(f, -5); fat(f, -10); return `Press-ups in the hall. It is not the same.`; } },
    y_grow: { youth: 1, icon: '📏', title: () => 'Two inches since summer', when: f => !f.inj && age(f) >= 13 && R() < .5, text: f => `${f.first} has shot up. He keeps tripping over his own feet, and his knees ache.`,
      choices: () => [{ t: 'Skipping and balance for a month', d: '+1 speed, −10 fatigue' }, { t: 'Carry on as normal', d: '65%: +1.5 strikes. Otherwise a sore knee, 3 weeks' }],
      pick(f, i) { if (!i) { up(f, 'spd', 1); fat(f, -10); return `By the end of the month his feet do as they are told.`; } if (R() < .65) { up(f, 'str', 1.5); return `New reach, same boy. The jab lands from further away.`; } f.inj = { n: 'Sore knee', wk: 3 }; return `The knee swells up. Three weeks of sitting on the bench.`; } },
    y_fight: { youth: 1, icon: '🏫', title: () => 'Trouble at lunch', when: () => R() < .4, text: f => `A boy took ${f.first}'s lunch. ${f.first} put him on the floor and sat on him until a teacher came. The head wants to see somebody.`,
      choices: () => [{ t: 'Go to the meeting with him', d: '+8 bond, +0.3 rep' }, { t: 'No sparring for two weeks', d: '+1 fight IQ, −6 morale' }, { t: 'That is for his parents', d: '−4 bond' }],
      pick(f, i) { if (!i) { bond(f, 8); G.rep = Math.min(100, G.rep + .3); return `No punches, you point out. The head tries not to smile.`; } if (i === 1) { up(f, 'iq', 1); mor(f, -6); return `He watches from the side and learns more than he admits.`; } bond(f, -4); return `They deal with it. He does not mention it again.`; } },
    y_ball: { youth: 1, icon: '⚽', title: () => 'Football trials', when: () => R() < .4, text: f => `The local football team want ${f.first} on Saturdays. He looks at you, then at the floor.`,
      choices: () => [{ t: 'Do both', d: '+1 cardio, +6 morale, +15 fatigue' }, { t: 'It is up to him', d: '60%: he stays, +6 morale. Otherwise −6 morale' }, { t: 'You are a fighter', d: '−8 morale, +1 wrestling' }],
      pick(f, i) { if (!i) { up(f, 'car', 1); mor(f, 6); fat(f, 15); return `He scores on Saturday and wins on Sunday. He is asleep by six.`; } if (i === 1) { if (R() < .6) { mor(f, 6); return `"I would rather be here," he says.`; } mor(f, -6); return `He goes for half a season, then comes back and says sorry.`; } mor(f, -8); up(f, 'wre', 1); return `He trains hard, and in silence.`; } },
    y_dad: { youth: 1, icon: '📣', title: () => 'Shouting from the side', when: f => !!f.jr && f.jr.w + f.jr.l > 0 && R() < .5, text: f => `${f.first}'s dad shouted all through his last bout. ${f.first} cried in the car.`,
      choices: () => [{ t: 'A quiet word with his dad', d: '70%: +8 morale. Otherwise −4 bond' }, { t: 'All parents watch from upstairs', d: '−3 members, +6 morale for every junior' }, { t: 'Leave it', d: '−5 morale' }],
      pick(f, i) { if (!i) { if (R() < .7) { mor(f, 8); return `He had no idea. Next time he claps for both boys.`; } bond(f, -4); return `"He is my son," he says, and that is the end of it.`; } if (i === 1) { G.members = Math.max(0, G.members - 3); for (const k of G.fighters.filter(kid)) mor(k, 6); return `It is much quieter. The kids start talking to each other.`; } mor(f, -5); return `He asks if his dad has to come next time.`; } },
  });
  return { EV, kid, cls, med, J, day, auto, open, sixteen, card, demo, wait, cost, place, chance };
})();
