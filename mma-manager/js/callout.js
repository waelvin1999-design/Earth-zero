// callout.js — "Negotiate a fight" (offers screen): challenge anyone on your organisation's roster within 40 ranks; the champion once you're top 15
(function () {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function coList(f) {
    if (!f) return null;
    if (!f.promo || !(promoById(f.promo.id) || {}).roster) return divList(f);
    const p = promoById(f.promo.id);
    const L = (G.ranks[p.id] || {})[f.wc]; if (!L) return divList(f); const me = L.indexOf(f.id); if (me < 0) return divList(f);
    const out = [];
    L.forEach((id, r) => { if (id === f.id || G.fighters.some(x => x.id === id)) return; const o = getF(id); if (!o) return;
      if (r === 0 ? me <= 15 && me > 0 : Math.abs(r - me) <= 40) out.push({ id, r, o, champ: r === 0 }); });
    return { p, L, me, out };
  }
  // unsigned fighters: negotiate on the open division ladder (amateur / semi-pro / pro free agents)
  function divList(f) {
    if (!f || !DIV[f.level] || typeof occM !== 'function') return null;
    const p = promoById(f.level === 'pro' ? 'ckr' : DIV[f.level].pid); if (!p) return null;
    const dr = divRank(f); const me = dr ? dr.r : drkOf(f); const m = occM(f.level, f.wc), out = [], seen = new Set();
    const ch = pChamp(p, f.wc, me > 0 && me <= 15);
    if (ch && me > 0 && me <= 15 && !G.fighters.includes(ch) && ch.level === f.level) { out.push({ id: ch.id, r: 0, o: ch, champ: true }); seen.add(ch.id); }
    for (let r = Math.max(1, me - 40); r <= me + 40; r++) { const id = m[r]; if (id == null || id === f.id || seen.has(id) || G.fighters.some(x => x.id === id)) continue; const o = getF(id); if (!o || o.drk !== r || o.level !== f.level) continue; seen.add(id); out.push({ id, r, o, champ: false }); }
    // the open ladder fills in as names appear: add a few ranked fighters around you so there is always someone to call
    const S = DIV[f.level].S, lo = Math.max(1, me - 40), hi = Math.min(S, me + 40);
    for (let k = 0; out.length < 8 && k < 40; k++) { const r = lo + Math.floor(Math.random() * (hi - lo + 1)); if (r === me || m[r] != null) continue;
      try { const o = genFighter({ age: ri(18, 31), target: Math.round(ovrAt(f.level, r)), wc: f.wc }); o.level = f.level; o.rec = { am: { w: 0, l: 0, d: 0 }, semi: { w: 0, l: 0, d: 0 }, pro: { w: 0, l: 0, d: 0 } };
        G.npc[o.id] = o; o.pool = 1; placeAt(o, r); if (o.drk !== r) { unplace(o); delete G.npc[o.id]; continue; } fitOvr(o, ovrAt(f.level, r)); recFit(o, f.level, r);
        G.pools = G.pools || {}; const P = G.pools[f.level + '|' + f.wc] = G.pools[f.level + '|' + f.wc] || []; if (P.length < 30) P.push(o.id);
        out.push({ id: o.id, r, o, champ: false }); } catch (e) { console.error(e); break; } }
    out.sort((a, b) => a.r - b.r);
    return { p, L: null, me, out, open: 1 };
  }
  window.calloutBtn = f => { const c = coList(f); return c && c.out.length ? `<button class="sm" data-callout="${f.id}">🤝 Negotiate a fight</button>` : ''; };
  // one line of the list: face, rank, name, rating, button. Faces further down are drawn when they scroll into view
  const row = (f, rk, sub, btn, i) => `<div class="cor${rk === 'C' ? ' c' : ''}"><canvas data-${i < 9 ? 'fig' : 'lfig'}="${f.id}" width="92" height="92"></canvas><i>${rk}</i><div><b>${esc(fname(f))}</b><span>${sub}</span></div><em>${Math.round(ovr(f))}</em>${btn}</div>`;
  function show(t, p, rows) {
    modal(`<button class="mx" data-cox="1" aria-label="Close">×</button><h2 class="coh">${t}</h2><p class="cop">${p}</p><div class="cors">${rows}</div>`);
    const d = document.querySelector('#modal .dlg'); if (!d) return; d.classList.add('co-dlg'); d.style.animation = 'none'; d.style.opacity = '1';
    const L = d.querySelectorAll('[data-lfig]'), go = c => { c.dataset.fig = c.dataset.lfig; c.removeAttribute('data-lfig'); drawPortraits(c.parentNode); };
    if (!window.IntersectionObserver) return L.forEach(go);
    const io = new IntersectionObserver(E => E.forEach(x => { if (x.isIntersecting) { io.unobserve(x.target); go(x.target); } }), { root: d.querySelector('.cors'), rootMargin: '120px' }); L.forEach(c => io.observe(c));
  }
  window.CO = { show, row };
  function openCO(f) {
    const c = coList(f); if (!c) return;
    const wait = (f._co || -99) + (circuit(f) ? 1 : 4) - G.t, rest = Math.max(0, (f.lastFight || -99) + restWk(f) - G.t), why = f.inj ? 'Injured' : f.fight ? 'Already booked' : f.susp > 0 ? 'Suspended' : rest > 0 ? `Resting for ${rest} more week${rest > 1 ? 's' : ''}` : wait > 0 ? `Can negotiate again in ${wait} week${wait > 1 ? 's' : ''}` : '', busy = !!why;
    const rows = c.out.map((x, i) => { const rk = f.level === 'pro' ? 'pro' : f.level === 'semipro' ? 'semi' : 'am', rr = x.o.rec && x.o.rec[rk];
      return row(x.o, x.champ ? 'C' : '#' + x.r, `${rr ? `${rr.w}-${rr.l}, ` : ''}${age(x.o)} years old`, `<button class="sm${x.champ ? ' gold' : ''}" data-co="${f.id}|${x.id}" ${busy ? 'disabled' : ''}>${x.champ ? 'Title shot' : 'Offer fight'}</button>`, i); }).join('');
    show(`${c.open ? esc(divRank(f).lbl) : esc(c.p.n)}`, `${esc(f.last)} is ${c.me ? `#${c.me}, and can challenge 40 ranks up or down${c.me <= 15 ? ', or the champion' : '. The champion needs him in the top 15'}. Higher ranks may say no.` : 'the champion. Whoever he fights in this league fights for his belt.'}${why ? ` <b>${why}.</b>` : ''}`, rows);
  }
  function doCO(fid, oid) {
    const f = G.fighters.find(x => String(x.id) === fid), c = coList(f); if (!c) return; const x = c.out.find(y => String(y.id) === oid); if (!x) return;
    f._co = G.t; const up = c.me - x.r; // positive = calling out someone above you
    const beat = x.champ ? BELT.lost(f, x.id) : 0, odds = x.champ ? Math.max(.05, .45 + (f.hype || 0) / 160 + (window.agOdds ? agOdds(f) : 0) - beat * .3) : up <= 0 ? .9 : clamp(.8 - up * .012 + (f.hype || 0) / 200 + (window.agOdds ? agOdds(f) : 0), .25, .97);
    if (Math.random() > odds) { log(`🙅 ${fname(x.o)} turns down a fight with ${fname(f)}.${beat ? ' He has beaten him before, and wants a new name.' : ''}`, 'info'); closeModal(); toast(beat ? `${x.o.last} has beaten him already and wants a new name` : `${x.o.last} turned it down`); save(); return; }
    const n0 = G.offers.length; fightOffer(f, c.p, x.champ); const o = G.offers[n0]; if (!o) { closeModal(); return; }
    const tmp = G.npc[o.opp]; if (tmp && tmp.temp && o.opp !== x.id) delete G.npc[o.opp];
    o.opp = x.id; o._sd = 1; o.exp = 4; o.callout = 1; if (x.champ) { o.title = true; o.rounds = 5; } BELT.fix(o);
    f.hype = (f.hype || 0) + (up > 0 ? 2 : 0);
    log(`🎯 ${fname(x.o)} agrees to fight ${fname(f)}${x.champ ? ' — TITLE FIGHT!' : ''}. Check Offers.`, 'good');
    closeModal(); toast(`${x.o.last} agreed! Fight added to Offers`); save(); if (typeof render === 'function') render();
  }
  // offers screen: "Negotiate a fight" -> pick a fighter (if several) -> that organisation's roster
  const elig = () => G.fighters.filter(f => { const c = coList(f); return c && c.out.length; });
  function pickF() { const fs = elig(); if (fs.length === 1) return openCO(fs[0]);
    if (!fs.length) { const why = G.fighters.map(f => `<li><b>${esc(fname(f))}</b> — ${f.level === 'youth' ? 'juniors cannot negotiate fights until 16' : 'no opponents in range right now'}</li>`).join(''); modal(`<h3>🤝 Negotiate a fight</h3><p class="mut">Nobody can negotiate right now.</p><ul style="margin:6px 0 10px 18px">${why || '<li>Sign a fighter first.</li>'}</ul><div class="row"><span class="sp"></span><button data-cox="1">Close</button></div>`); return; }
    show('Negotiate a fight', 'Who do you want to book?', fs.map((f, i) => { const c = coList(f); return row(f, c.me ? '#' + c.me : 'C', c.open ? esc(divRank(f).lbl) : esc(c.p.n), `<button class="sm" data-callout="${f.id}">Choose</button>`, i); }).join('')); }
  window.negBar = () => `<div class="nbar"><button class="ne" data-negf="1">Negotiate a fight</button><button class="ne" data-flf="1">Find a league</button>${SF.btn()}</div>`;
  document.addEventListener('click', e => {
    if (e.target.id === 'modal' && document.querySelector('#modal .co-dlg')) { e.stopPropagation(); return closeModal(); } // tap outside closes
    const b = e.target.closest('[data-callout],[data-co],[data-cox],[data-negf]'); if (!b) return;
    e.stopPropagation(); e.preventDefault();
    if (b.dataset.cox) return closeModal();
    if (b.dataset.negf) return pickF();
    if (b.dataset.callout) return openCO(G.fighters.find(f => String(f.id) === b.dataset.callout));
    const [fid, oid] = b.dataset.co.split('|'); doCO(fid, oid);
  }, true);
})();
