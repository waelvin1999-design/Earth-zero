// inbox.js: fights open by themselves. A press day or a random story does too, but only once in GAP weeks, and never next to a fight.
// Setting mmaPop: '' as above, '1' everything straight away, '2' only fights.
// Other stories, picks, results and news wait in Decisions on the home screen,
// each with a last week to answer. Nobody answers: offers lapse, problems get the plain answer.
// G.box = [{ id, e: the event, t: week it came, x: last week it can be answered }]
(() => {
  const E = s => UIH.esc(String(s)), $q = s => document.querySelector(s), pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const lvl = () => { try { const v = localStorage.getItem('mmaPop'); return v === '1' || v === '2' ? v : ''; } catch (e) { return ''; } }, now = () => lvl() === '1', GAP = 5;
  try { if (localStorage.getItem('mmaPopV') !== '2') { localStorage.setItem('mmaPopV', '2'); localStorage.removeItem('mmaPop'); localStorage.setItem('mmaHQwk', '0'); } } catch (e) { } // once: back to the calm setting
  const B = () => (G.box = G.box || []), who = e => (e.fid != null && getF(e.fid)) || null, left = m => m.x - G.t;
  // the answer used when the player gives none. Not listed: nothing happens
  const DEF = { trouble: 0, poach: 1, rest: 1, bid: 1, coachRaise: 1, flare: 0, family: 0, brawl: 2, burnout: 2, leak: 2, treadmill: 1, power: 1, junk: 1, tape: 1, sg_pullout: 0, sg_weighin: 1, sg_scare: 0, y_school: 2, y_lift: 2, y_idol: 1, y_exam: 1, y_shoes: 2, y_quit: 0, y_back: 1 };
  // the fighter it was about has left, or the prospect has signed elsewhere
  const ALLG = ['coachRaise', 'nemesis'], camp = e => e.type === 'story' && (e.key === 'press' || /^sg_/.test(e.key)); // about a booked fight
  const gone = e => e.lg ? !(window.LEAGUE && LEAGUE.live(e)) : camp(e) ? !(who(e) && who(e).fight && (e.fo == null || e.fo === who(e).fight.opp)) : e.type === 'story' && e.fid != null && (e.key === 'bid' ? !(G.recruits || []).some(r => r.id === e.fid) : !(STORY[e.key] || {}).gym && !ALLG.includes(e.key) && !isMine(e.fid));
  const defOf = (e, f, n) => e.key === 'press' ? Math.min(2, f._pressLast || 0) : e.key === 'line' || e.key === 'fightOff' ? n - 1 : (STORY[e.key] || {}).def != null ? STORY[e.key].def : DEF[e.key];

  function till(e) {
    const f = who(e), F = f && f.fight; if (e.x != null) return e.x;
    if (e.type === 'junior' || e.type === 'cup') return G.t;
    if (e.type === 'jplan' || e.type === 'sixteen') return G.t + 7;
    if (e.type === 'grow') return e.kind === 'night' ? G.t : G.sea ? G.sea.t0 + 25 : G.t + 20;
    if (camp(e) && F && F.type !== 'tourney') return Math.max(G.t, F.wk - 1);
    if (e.key === 'bid') return G.t + 3 - G.t % 4; // new prospects every 4 weeks
    return G.t + 3;
  }
  function auto(e, i) { G.events.unshift(e); try { return storyAnswer(i) || ''; } catch (x) { console.error('inbox', x); if (G.events[0] === e) G.events.shift(); return ''; } }
  function put(e) { if (camp(e) && who(e) && who(e).fight) e.fo = who(e).fight.opp; B().push({ id: 'm' + G.nextId++, e, t: G.t, x: till(e) }); }
  function take() { // after a week: what can wait goes into the list, what cannot (the last stand) stays and opens
    G.events = G.events || []; if (now()) return; const stay = [], st = [];
    for (const e of G.events.splice(0)) {
      if (e.type === 'cup' && lvl() !== '2') { G.popT = G.t; e.pop = 1; } // once a year, and nothing else opens that week
      if (e.type === 'bye' && lvl() === '2') { HOOK.banner('👋', e.L.length > 1 ? 'Fighters leave the gym' : 'A fighter leaves', BYE.short(e), 2); continue; }
      if (e.type === 'keep' || e.type === 'bye' || e.pop) { stay.push(e); continue; } // pop: the app was closed while it was open
      if (e.type === 'story') {
        if (e.key === 'promoReady') continue; // "ready to turn pro" already has its own row
        const d = storyModalData(e); if (!d) continue;
        if (d.choices.length < 2) { const m = auto(e, 0); log(`📨 ${d.title}. ${m}`, 'info'); continue; } // nothing to decide
      }
      if (e.type === 'legacy') { const T = GYM_TIERS[e.tier];
        if (e.kind === 'tier') { HOOK.banner('🏛️', T.n, `Gym promoted, +${money(e.cash)}`, 1); continue; }
        if (e.kind === 'season') HOOK.banner(e.p < 4 ? ['', '🏆', '🥈', '🥉'][e.p] : '🏁', `Season ${e.n} is over`, `You finished ${ord(e.p)}${e.cash ? `, +${money(e.cash)}` : ''}`, e.p === 1); }
      if (e.type === 'story' && !gone(e)) { st.push(e); continue; }
      put(e);
    }
    const fights = G.fighters.some(f => f.fight && f.fight.type !== 'tourney' && f.fight.wk <= G.t);
    const press = e => e.key === 'press', bigP = e => press(e) && (e => e.title || e.ppv)(who(e).fight), free = G.t - (G.popT == null ? -1 : G.popT) >= GAP;
    const top = !stay.length && lvl() !== '2' && G.popT !== G.t && (st.find(bigP) || (free && (st.find(press) || (!fights && st[0]))));
    for (const e of st) if (e === top) { if (camp(e)) e.fo = who(e).fight.opp; e.pop = 1; G.popT = G.t; stay.push(e); }
      else if (press(e) && !bigP(e) && who(e).rival !== who(e).fight.opp && !who(e).fight.callout) { const d = storyModalData(e); if (d) log(`🎤 ${d.f.last} meets the press. ${auto(e, defOf(e, d.f, d.choices.length))}`, 'info'); } // an ordinary press day looks after itself
      else put(e);
    G.events.push(...stay);
  }
  const ord = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
  function lapse(m) { // the last week went by without an answer
    const e = m.e;
    if (e.type === 'junior') { const f = who(e); if (f && f.fight && window.YOUTH) YOUTH.auto(f); return; }
    if (e.type === 'cup') { const r = WCUP.auto(); HOOK.banner('🏆', r.p === 3 ? 'You won the World Gym Cup' : 'World Gym Cup is over', r.p === 3 ? `+${money(r.cash)}` : `Your assistant took the team. Out against ${r.by}`, r.p === 3); return; }
    if (e.type === 'sixteen') return JUN.lapse(who(e));
    if (e.type === 'grow') { if (e.kind === 'night') { const r = GROW.nightAuto(); HOOK.banner(r.w ? '🛡️' : '😤', r.w ? 'Gym night won' : 'Gym night lost', r.w ? `+${5 * r.x} season points, +${money(r.cash)}` : 'Your assistant picked the team'); } return; }
    if (e.type !== 'story' || gone(e)) return; const d = storyModalData(e); if (!d) return;
    const i = defOf(e, d.f, d.choices.length); if (i == null || !d.choices[i]) return;
    const t = d.choices[i].t, r = auto(e, i); log(`📨 ${d.title}: no answer, so "${t}". ${r}`, 'info');
  }

  // ---------- opening one ----------
  let cur = null;
  const done = () => { cur = null; save(); UIH.render(); };
  function later() { const c = cur; cur = null; if (c && c.m && G.events[0] === c.m.e) { G.events.shift(); delete c.m.e.pop; B().unshift(c.m); } closeModal(); save(); UIH.render(); if (c && c.then) c.then(); }
  function auto1(then) { // a story that opens by itself: it can still be put off with the cross
    const e = G.events[0]; if (!e || !e.pop) return UIH.event(then);
    const go = () => { cur = null; then(); }; cur = { m: { id: 'm' + G.nextId++, e, t: G.t, x: till(e) }, then }; UIH.event(go);
  }
  function deco() { // whatever the player opened himself can be closed again
    if (!cur || cur.lock) return; const d = $q('#modal .dlg'); if (d && !d.querySelector('[data-mlater]')) { d.insertAdjacentHTML('beforeend', '<button class="mx" data-mlater aria-label="Later">✕</button>'); if (cur.then && !d.querySelector('[data-mfew]')) d.insertAdjacentHTML('beforeend', '<button class="mfew" data-mfew>Stop these opening by themselves</button>'); }
  }
  function open(id) {
    if (cur || UIH.busy() || $q('#modal.on')) return;
    if (id === 'week') { cur = {}; return LOOP.agendaModal(done); }
    if (id === 'chap') { G.saga.nw = 0; SAGA.sagaCard('view'); return done(); }
    if (/^bt/.test(id)) { const f = G.fighters.find(z => 'bt' + z.id === id); if (!f || !GROW.due(f)) return; cur = {}; return GROW.pick(f, done); }
    const m = B().find(z => z.id === id); if (!m) return;
    if (m.e.type === 'junior') { const f = who(m.e); if (!f || !f.fight) { B().splice(B().indexOf(m), 1); return done(); } cur = {}; return YOUTH.open(f, () => { const i = B().indexOf(m); if (i >= 0) B().splice(i, 1); done(); }); }
    if (m.e.type === 'sixteen' || m.e.type === 'jplan') { const f = who(m.e), end = () => { const i = B().indexOf(m); if (i >= 0) B().splice(i, 1); done(); }; cur = {}; return !f || (m.e.type === 'jplan' && !JUN.kid(f)) ? end() : m.e.type === 'jplan' ? JUN.open(f, end) : YOUTH.sixteen(f, end); }
    B().splice(B().indexOf(m), 1); if (gone(m.e)) return done(); G.events.unshift(m.e); cur = { m }; UIH.event(done);
  }
  const fewer = () => { try { localStorage.setItem('mmaPop', '2'); } catch (e) { } later(); UIH.toast('Only fights open by themselves now. Change it in Settings'); };
  document.addEventListener('click', e => { const x = e.target.closest && e.target.closest('[data-msg],[data-mlater],[data-mfew]'); if (!x) return; e.stopPropagation(); 'mfew' in x.dataset ? fewer() : 'mlater' in x.dataset ? later() : open(x.dataset.msg); }, true);

  // ---------- rows for Decisions ----------
  const wk = m => { const n = left(m); return n <= 0 ? 'Last week to answer' : `${pl(n + 1, 'week')} to answer`; };
  const rowOf = m => { try { return row(m); } catch (x) { console.error('inbox row', x); return null; } };
  function row(m) {
    const e = m.e, f = who(e), act = `data-msg="${m.id}"`, last = left(m) <= 0, R = (pri, em, head, txt, lab, sev) => ({ pri, sev: sev || 'info', em, head, txt: E(txt), act, lab });
    if (e.type === 'story') { const d = !gone(e) && storyModalData(e); if (!d) return null; const pr = e.key === 'press'; return R(last ? 84 : 64, d.S.icon, pr ? `Press day: ${d.f.last}` : d.title, pr ? 'Before the fight' : `${d.S.gym || ALLG.includes(e.key) ? '' : d.f.last + '. '}${wk(m)}`, 'Answer', last ? 'warn' : ''); }
    if (e.type === 'member') return R(last ? 83 : 62, '👀', 'A promising member', `${fname(e.f)}, ${age(e.f)}`, 'Meet');
    if (e.type === 'grow') return e.kind === 'night' ? R(86, '🛡️', 'Gym night', 'This week. Your three against theirs', 'Play', 'warn') : R(63, '📋', `Plan for season ${G.sea ? G.sea.n : ''}`, 'Pick one. It lasts all season', 'Pick');
    if (e.type === 'cup') return R(90, '🏆', 'World Gym Cup', 'Tonight. Eight gyms, three rounds', 'Play', 'warn');
    if (e.type === 'junior') { const p = f && f.fight && promoById(f.fight.pid); return p ? R(85, '🏅', `${f.last} competes`, `${p.n}, today`, 'Coach', 'warn') : null; }
    if (e.type === 'jplan') return f && JUN.kid(f) ? R(70, '🧒', `${f.last}, ${age(f)}`, 'Plan his year', 'Pick') : null;
    if (e.type === 'sixteen') return f ? R(74, '🎂', `${f.last} is 16`, 'An adult from today', 'See') : null;
    if (e.type === 'legacy') return e.kind === 'season' ? R(44, '🏁', `Season ${e.n}: ${ord(e.p)}`, 'How it ended', 'See') : R(43, '🏆', `Year ${e.year} awards`, 'Who won what', 'See');
    return null;
  }
  const weekGap = () => G.fighters.some(f => f.level === 'pro') ? 6 : G.fighters.some(f => f.level === 'semipro') ? 9 : 12;
  const weekReady = () => window.LOOP && G.t > 1 && G.fighters.some(f => !f.inj) && G.t - (G._agL || -9) >= weekGap();
  function rows() {
    if (!G || G.picks || G.over) return []; const L = B().map(rowOf).filter(Boolean);
    if (window.GROW) for (const f of G.fighters) if (GROW.due(f)) L.push({ pri: 76, sev: 'gold', em: '⬆️', head: `${f.last}: new skill`, txt: 'He has learned something', act: `data-msg="bt${f.id}"`, lab: 'Pick' });
    if (weekReady()) L.push({ pri: 47, sev: 'info', em: '📅', head: 'A free day', txt: 'Pick one thing for the gym to do', act: 'data-msg="week"', lab: 'Pick' });
    const S = G.saga, C = S && S.nw && window.SAGA && SAGA.CHAPTERS[S.ch]; if (C) L.push({ pri: 46, sev: 'info', em: '📖', head: `Chapter ${S.ch + 1}: ${C.n}`, txt: `${pl(C.o.length, 'goal')}, +${money(C.cash)}`, act: 'data-msg="chap"', lab: 'See' });
    return L;
  }
  const n = () => { try { return rows().length; } catch (e) { return 0; } };
  // skip-ahead stops here so that nothing is lost by skipping
  const soon = () => B().some(m => left(m) <= 0 && !['legacy', 'junior', 'sixteen', 'jplan'].includes(m.e.type) && m.e.kind !== 'plan');

  const _aw = advanceWeek; advanceWeek = function () { try { cur = null; if (G && !G.over) for (const m of [...B()]) if (gone(m.e) || left(m) <= 0) { B().splice(B().indexOf(m), 1); if (!gone(m.e)) try { lapse(m); } catch (e) { console.error('inbox lapse', e); } } } catch (e) { console.error('inbox', e); } return _aw.apply(this, arguments); };
  // answered on the Decisions page, without a window
  function answer(id, i) { const m = B().find(z => z.id === id); if (!m || cur || UIH.busy()) return ''; B().splice(B().indexOf(m), 1); const r = gone(m.e) ? '' : auto(m.e, i); save(); return r; }
  window.INBOX = { answer, left, get: id => B().find(z => z.id === id), take, put, auto: auto1, open, later, deco, rows, n, soon, now, lvl, lock: () => { if (cur) cur.lock = 1; const x = $q('[data-mlater]'); if (x) x.remove(); }, clear: () => { cur = null; }, weekDone: () => { G._agL = G.t; }, get cur() { return cur; } };
})();
