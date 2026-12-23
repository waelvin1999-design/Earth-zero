// loop.js — fixes the "advance, advance, advance" loop:
// 1) weekly agenda: 2 slots, pick from 4 rotating options with real trade-offs (asked every 3rd advanced week; media day only for semi-pro/pro)
// 2) "Skip to next event": fast-forwards quiet weeks (auto-training) and stops when something needs you
(() => {
  const fit = () => G.fighters.filter(f => !f.inj), adult = () => fit().filter(f => f.level !== 'youth'), proF = () => fit().filter(f => f.level === 'pro' || f.level === 'semipro');
  const booked = () => G.fighters.filter(f => f.fight && f.fight.wk > G.t);
  const LV = () => { const L = G.fighters.map(f => f.level); return L.includes('pro') ? 1.5 : L.includes('semipro') ? 1 : .6; };
  const sponV = () => (400 + G.rep * 20) * LV(); // a local deal, not a year's rent
  const pickF = (arr, k) => arr.slice().sort((a, b) => (b[k] || 0) - (a[k] || 0))[0];
  const AG = [
    { k: 'media', ic: '🎙️', n: 'Media day', when: () => proF().length, d: () => `${proF().sort((a, b) => ovr(b) - ovr(a))[0]?.last || 'Your best'}: +${Math.round(5 * LV())} hype, +fans · +8 fatigue`,
      go() { const f = proF().sort((a, b) => ovr(b) - ovr(a))[0]; f.hype = (f.hype || 0) + Math.round(5 * LV()) * (typeof hypeMul === 'function' ? hypeMul(f) : 1); f.fans = Math.round((f.fans || 0) * (1 + .05 * LV()) + 30 * LV()); f.fatigue = clamp(f.fatigue + 8, 0, 100); if (typeof popAdj === 'function') popAdj(f, 4); return `${f.last} charms the cameras.`; } },
    { k: 'spar', ic: '🥊', n: 'Hard sparring vs rival gym', when: () => adult().length, d: () => LV() < 1 ? 'Half the squad +1 to a skill · 15% someone gets hurt' : LV() > 1 ? 'Everyone +1 to a skill (pros +2) · 20% someone gets hurt' : 'Everyone +1 to a skill · 15% someone gets hurt',
      go() { const ks = ['str', 'grp', 'wre', 'def', 'iq', 'pow']; for (const f of adult()) { if (LV() < 1 && R() < .5) continue; const k = pick(ks); f.a[k] = Math.min((f.pot[k] || 99) + 3, f.a[k] + (f.level === 'pro' ? 2 : 1)); f.fatigue = clamp(f.fatigue + 6, 0, 100); }
        if (R() < (LV() > 1 ? .2 : .15)) { const f = pick(adult()); f.inj = { n: 'Sparring knock', wk: 2 }; return `War in the gym. ${f.last} is out 2 weeks.`; } return 'Hard rounds, everyone sharper.'; } },
    { k: 'spons', ic: '🤝', n: 'Sponsor meeting', when: () => fit().some(f => typeof sponsorable === 'function' && sponsorable(f)), d: () => `${money(Math.round(sponV() / 10) * 10)} likely · 20% chance of a big deal`,
      go() { const base = Math.round(sponV() * rf(.6, 1.3) / 10) * 10; if (R() < .2) { G.money += base * 3; return `Big deal signed: ${money(base * 3)}!`; } if (R() < .25) return 'They pass. Not this time.'; G.money += base; return `Local sponsor signs on: ${money(base)}.`; } },
    { k: 'rest', ic: '🛌', n: 'Recovery day', when: () => G.fighters.some(f => f.fatigue > 20), d: () => 'All fighters −15 fatigue, +3 morale',
      go() { for (const f of G.fighters) { f.fatigue = clamp(f.fatigue - 15, 0, 100); f.morale = clamp(f.morale + 3, 0, 100); } return 'Ice baths and stretching.'; } },
    { k: 'film', ic: '📼', n: 'Film study', when: () => booked().some(f => !(f.fight.camp && f.fight.camp.scout)), d: () => `Scout ${booked().find(f => !(f.fight.camp && f.fight.camp.scout))?.last || 'next'}'s opponent (unlocks the game-plan edge)`,
      go() { const f = booked().find(x => !(x.fight.camp && x.fight.camp.scout)); if (!f) return 'Nothing to study.'; f.fight.camp = f.fight.camp || {}; f.fight.camp.scout = true; return `${f.last} now knows his opponent inside out.`; } },
    { k: 'tryout', ic: '📣', n: 'Open tryouts', when: () => true, d: () => `+${Math.round(5 * LV())}–${Math.round(12 * LV())} members · small chance of a real prospect`,
      go() { const n = Math.round((5 + Math.floor(R() * 8)) * LV()); G.members += n; if (R() < .12 && typeof genFighter === 'function' && G.leads) { return `${n} new members — and one kid can really scrap. Check Scouting.`; } return `${n} new members sign up.`; } },
    { k: 'commun', ic: '🏘️', n: 'Community event', when: () => G.money > 400, d: () => `−${money(300)} · +0.2 rep, +6 members`, go() { G.money -= 300; G.rep += .2; G.members += 6; return 'The neighbourhood loves you.'; } },
    { k: 'clinic', ic: '🧠', n: 'Coaches\' clinic', when: () => Object.keys(G.coaches || {}).length, d: () => 'Coaches gain experience · −1 morale for fighters (boring day)',
      go() { for (const c of Object.values(G.coaches)) c.xp = (c.xp || 0) + 6; for (const f of G.fighters) f.morale = clamp(f.morale - 1, 0, 100); return 'Your staff learn new drills.'; } },
    { k: 'party', ic: '🎉', n: 'Team night out', when: () => fit().length > 1, d: () => '+8 morale, +bond · 10% someone ends up in the news',
      go() { for (const f of fit()) { f.morale = clamp(f.morale + 8, 0, 100); f.bond = clamp((f.bond || 50) + 3, 0, 100); } if (R() < .1) { const f = pick(adult()); if (f && STORY.trouble) G.events.push({ type: 'story', key: 'trouble', fid: f.id }); return 'Great night… mostly.'; } return 'Great night. The team is tight.'; } },
  ];

  function weekOpts() { // stable per week
    const s = (G.t + 1) * 7919, ok = AG.filter(a => { try { return a.when(); } catch (e) { return false; } });
    return ok.map((a, i) => [a, ((s * (i + 3)) % 101) / 101]).sort((x, y) => x[1] - y[1]).slice(0, LV() > 1 ? 4 : LV() === 1 ? 3 : 2).map(x => x[0]);
  }
  function agendaModal(go) {
    const opts = weekOpts(), sel = new Set();
    modal(`<h2 style="margin:0">Plan the week</h2><p class="mut" style="margin:2px 0 10px">Pick <b>1</b> thing to focus on this week.</p>
      <div class="ag-g">${opts.map(a => `<button class="ag" data-ag="${a.k}"><span class="ag-i">${a.ic}</span><b>${a.n}</b><small>${UIH.esc(a.d())}</small></button>`).join('')}</div>
      <div class="row" style="margin-top:10px"><button id="agskip">Nothing special</button><span class="sp"></span><button class="pri" id="aggo">Advance week ›</button></div>`);
    document.querySelectorAll('[data-ag]').forEach(b => b.onclick = () => { const k = b.dataset.ag; if (sel.has(k)) sel.delete(k); else { sel.clear(); sel.add(k); } document.querySelectorAll('[data-ag]').forEach(x => x.classList.toggle('on', sel.has(x.dataset.ag))); });
    const run = () => { const msgs = []; for (const k of sel) { const a = AG.find(x => x.k === k); try { msgs.push(a.ic + ' ' + a.go()); } catch (e) { console.warn('agenda', e); } } closeModal(); if (msgs.length && typeof toast === 'function') toast(msgs.join(' · ')); else if (msgs.length) log(msgs.join(' '), 'good'); go(); };
    document.querySelector('#aggo').onclick = run; document.querySelector('#agskip').onclick = () => { sel.clear(); run(); };
  }

  // skip to next event
  function skipAhead() {
    if (UIH.busy() || G.over || G.picks) return;
    G._skipping = 1; let n = 0, due = [];
    try {
      for (; n < 12; n++) {
        for (const f of untrained()) try { trainNow(f); } catch (e) { }
        const m0 = G.money; due = advanceWeek() || [];
        if (due.length || (G.events && G.events.length) || G.money < 0 || G.fighters.some(f => f.fight && f.fight.wk - G.t <= 1) || (G.saga && G.saga.pend) || (m0 > 0 && G.money < m0 * .7)) { n++; break; }
      }
    } finally { G._skipping = 0; }
    if (typeof toast === 'function') toast(`⏩ Skipped ${n} week${n > 1 ? 's' : ''}`); UIH.afterSkip(due);
  }
  window.LOOP = { skipAhead, agendaModal, AG, weekOpts };

  if (typeof document !== 'undefined') {
    document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-skipahead]'); if (b) { e.stopPropagation(); skipAhead(); } }, true);
    setInterval(() => { try { document.querySelectorAll('[data-next]').forEach(b => { if (b.nextElementSibling && b.nextElementSibling.hasAttribute('data-skipahead')) return; const s = document.createElement('button'); s.className = 'skipah'; s.setAttribute('data-skipahead', ''); s.title = 'Fast-forward quiet weeks until something needs you'; s.textContent = '⏩'; b.after(s); }); const nx = document.getElementById('next'), sk = nx && nx.nextElementSibling; if (sk && sk.hasAttribute('data-skipahead')) { const r = nx.getBoundingClientRect(); if (r.width) { sk.style.cssText = `position:fixed;left:auto;right:${Math.round(innerWidth - r.left + 6)}px;top:${Math.round(r.top)}px;height:${Math.round(r.height)}px;bottom:auto;width:56px;z-index:5`; sk.title = 'Skip to next event'; } } } catch (e) { } }, 700);
  }
})();
