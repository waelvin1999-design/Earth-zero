// farewell.js: nobody leaves the gym without a word. Everyone who goes gets a pop-up (one a week, several men share it),
// a line under "Left the gym" on the Fighters screen, and a warning in Decisions before he goes. A man with a fight booked
// has that fight first and retires afterwards (f.lastOne, set in engine.js).
// f._bye, set just before releaseFighter: retire, walk, expire, refused, poach, sold. Not set: you released him.
// G.bye = [{ n, a: age, t: week, w: reason, r: record, d: new gym }], newest first
window.BYE = (() => {
  const E = s => UIH.esc(String(s)), KEEP_N = 24, yr = t => Math.floor((t - 1) / 52) + 1, tmp = new Set(); let adv = 0;
  const POP = { retire: 1, walk: 1, expire: 1, refused: 1, poach: 1 };
  const HEAD = { retire: 'retires', walk: 'walks out', expire: 'leaves the gym', refused: 'leaves the gym', poach: 'changes gyms' };
  const LINE = {
    age: ['He hangs his gloves on the nail by the door and shakes every hand in the room.', 'He says his knees decided before he did.', 'He sweeps the mats one last time. Nobody asked him to.', 'He wants to have breakfast without weighing it first.'],
    worn: ['The doctor has seen enough. His body cannot take another training camp.', 'Too many hard nights. The doctor will not sign the form again, and he does not argue.'],
    won: ['He wanted to go out with a win. He did.', 'One last fight, one last win. He leaves his gloves in the middle of the cage.'],
    lost: ['He wanted to go out with a win. It was not to be, but the whole hall stood up for him.', 'He lost the last one. He says he would do it all again.'],
    walk: ['His morale was at rock bottom. His locker was empty before anyone arrived.', 'He was unhappy for a long time. This morning he did not come in, and he will not be back.'],
    expire: ['His contract ran out and nobody signed a new one.'], refused: ['You said no to his new terms, so he packed his bag.'],
    poach: ['Another gym offered him more, and he said yes.', 'They called, they paid, and he went.'],
  };
  const WORD = { retire: 'retired', walk: 'walked out, unhappy', expire: 'contract ran out', refused: 'you refused his terms', poach: 'left for a better offer', sold: 'you let him go for a fee', out: 'you released him' };
  const kos = f => (f.hist || []).filter(h => h.res === 'W' && !/Decision/.test(h.how || '')).length;

  const _rl = releaseFighter; releaseFighter = function (f) {
    const w = f && f._bye || 'out', was = f && G.fighters.includes(f); let e = null;
    if (was) { delete f._bye; try {
      const last = (f.hist || [])[0], how = w !== 'retire' ? w : f.lastOne && last ? (last.res === 'W' ? 'won' : 'lost') : f.wear > 95 ? 'worn' : 'age';
      e = { w, x: pick(LINE[how] || LINE.walk), n: f.last, a: age(f), r: rec(allRec(f)), k: Math.min(kos(f), allRec(f).w), b: allBelts(f).length, y: Math.max(0, Math.floor((G.t - (f.joined || G.t)) / 52)), h: (G.hof || []).some(h => h.id === f.id) ? 1 : 0, c: w === 'retire' && (G.coachPool || []).some(c => c.name === fname(f) + ' (ex-fighter)') ? 1 : 0 };
    } catch (x) { console.error('farewell', x); } }
    const out = _rl.apply(this, arguments);
    if (e) { delete f.lastOne; if (w !== 'retire' && f.ex) e.d = f.ex.gym;
      (G.bye = G.bye || []).unshift({ n: fname(f), a: e.a, t: G.t, w, r: e.r, ...(e.d ? { d: e.d } : {}) }); G.bye.length = Math.min(KEEP_N, G.bye.length);
      if (POP[w]) { const { hist, ah, ...slim } = f; e.f = JSON.parse(JSON.stringify(slim)); G.events = G.events || []; let q = G.events.find(z => z.type === 'bye'); if (!q) G.events.push(q = { type: 'bye', L: [] }); q.L.push(e); if (!adv) setTimeout(flush, 400); } }
    return out;
  }; releaseFighter._ex = 1;
  const _aw = advanceWeek; advanceWeek = function () { sweep(); adv = 1; try { return _aw.apply(this, arguments); } finally { adv = 0; } };

  // he left after something you just tapped: show it now, unless something else is open. Then it waits for the next week
  function flush() { const i = (G && G.events || []).findIndex(z => z.type === 'bye'); if (i < 0 || UIH.busy() || document.querySelector('#modal.on')) return; const [e] = G.events.splice(i, 1); G.events.unshift(e); event(e, () => UIH.render()); }
  function sweep() { for (const id of tmp) delete G.npc[id]; tmp.clear(); }
  const st = (v, l) => `<div><b>${v}</b><small>${l}</small></div>`;
  function event(e, then) {
    for (const x of e.L) if (!getF(x.f.id)) { G.npc[x.f.id] = x.f; tmp.add(x.f.id); } // his picture is drawn from his record
    const one = e.L.length === 1, x = e.L[0], coach = e.L.some(z => z.c);
    const chips = x => `${x.h ? '<span class="chip y">In your Hall of Fame</span>' : ''}${x.c ? '<span class="chip g">Wants to coach for you</span>' : ''}${x.d ? `<span class="chip">Now at ${E(x.d)}</span>` : ''}`;
    modal(`<h2>${one ? `${E(x.n)} ${HEAD[x.w]}` : `${e.L.length} fighters leave the gym`}</h2>${one ? `<div class="bye1">${UIH.fig(x.f, 118)}<div><p>${E(x.x)}</p><div class="byes">${st(x.r, 'record')}${st(x.k, 'finishes')}${st(x.b, x.b === 1 ? 'title' : 'titles')}${st(x.y || '<1', x.y > 1 ? 'years here' : 'year here')}</div><div class="byec"><span class="chip">Aged ${x.a}</span>${chips(x)}</div></div></div>`
      : `<div class="byel">${e.L.map(x => `<div>${UIH.fig(x.f, 54)}<span><b>${E(x.n)} ${HEAD[x.w]}</b><small>${E(x.x)}</small><i>${x.r}, aged ${x.a}${x.b ? `, ${x.b} title${x.b > 1 ? 's' : ''}` : ''}</i></span></div>`).join('')}</div>`}
      <div class="byeb">${coach ? '<button id="byest">See coaching staff</button>' : ''}<button class="pri" id="byeok">Continue</button></div>`);
    const end = go => { const i = G.events.indexOf(e); if (i >= 0) G.events.splice(i, 1); sweep(); closeModal(); save(); UIH.render(); then(); if (go && !document.querySelector('#modal.on') && !UIH.busy()) openSheet('staff'); };
    document.querySelector('#byeok').onclick = v => { v.stopPropagation(); end(); }; const s = document.querySelector('#byest'); if (s) s.onclick = v => { v.stopPropagation(); end(1); };
  }
  // before he goes: rows for Decisions
  function rows() {
    const L = []; for (const f of G.fighters) { const o = f.fight && getF(f.fight.opp);
      if (f.lastOne) L.push({ pri: 64, sev: 'warn', ic: 'glove', head: `${f.last}: last fight`, txt: f.fight ? `He retires after ${o ? 'fighting ' + E(o.last) : 'this one'}` : 'He retires this week', act: `data-open="${f.id}"`, lab: 'View' });
      else if (age(f) >= MAXAGE - 1 || f.wear > 88) L.push({ pri: 46, sev: 'warn', ic: 'doc', head: `${f.last} ${f.wear > 88 ? 'may retire' : 'retires at ' + MAXAGE}`, txt: f.wear > 88 ? `His body is at ${Math.max(0, Math.round(100 - f.wear))}%. At 5% he stops` : `He is ${age(f)}, with ${toStop(f)} week${toStop(f) === 1 ? '' : 's'} left`, act: `data-open="${f.id}"`, lab: 'View' }); }
    return L;
  }
  const card = () => (G.bye || []).length ? `<div class="card byeh"><h3>Left the gym</h3>${G.bye.slice(0, 8).map(x => `<div><b>${E(x.n)}</b><span>${WORD[x.w] || 'left'}${x.d ? `, now at ${E(x.d)}` : ''}</span><i>${x.r} · aged ${x.a} · year ${yr(x.t)}</i></div>`).join('')}</div>` : '';
  return { event, rows, card, flush, short: e => e.L.map(x => `${x.n} ${HEAD[x.w]}`).join(', ') };
})();
