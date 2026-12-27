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
  function openCO(f) {
    const c = coList(f); if (!c) return;
    const wait = (f._co || -99) + (circuit(f) ? 1 : 4) - G.t, rest = Math.max(0, (f.lastFight || -99) + restWk(f) - G.t), why = f.inj ? 'Injured' : f.fight ? 'Already booked' : f.susp > 0 ? 'Suspended' : rest > 0 ? `Resting — ${rest} more week${rest > 1 ? 's' : ''}` : wait > 0 ? `Can negotiate again in ${wait} week${wait > 1 ? 's' : ''}` : '', busy = !!why;
    const rows = c.out.map(x => { const rk = f.level === 'pro' ? 'pro' : f.level === 'semipro' ? 'semi' : 'am', rr = x.o.rec && x.o.rec[rk], rec = rr ? `${rr.w}-${rr.l}` : '';
      return `<div class="row" style="gap:8px;align-items:center;padding:5px 0;border-bottom:1px solid #ffffff12"><b style="min-width:44px;${x.champ ? 'color:#e8c547' : ''}">${x.champ ? 'C' : '#' + x.r}</b><span style="flex:1">${esc(fname(x.o))} <span class="mut">${rec} · OVR ${Math.round(ovr(x.o))}</span></span><button class="sm${x.champ ? ' gold' : ''}" data-co="${f.id}|${x.id}" ${busy ? 'disabled' : ''}>${x.champ ? 'Title shot' : 'Offer fight'}</button></div>`; }).join('');
    modal(`<h3>🤝 Negotiate a fight — ${c.open ? esc(divRank(f).lbl) + ' rankings' : esc(c.p.n) + ' roster'}</h3><p class="mut" style="margin:2px 0 6px;font-size:13px">${esc(fname(f))} is ${c.me ? '#' + c.me : 'the champion'}. ${c.me ? `You can challenge anyone within 40 ranks${c.me <= 15 ? ', and the champion' : ' (the champion needs you in the top 15)'}. Higher-ranked fighters may turn the fight down.` : 'Whoever he fights in this league fights for his belt.'}${why ? `<br><b style="color:#ff9a3c">${why}.</b>` : ''}</p><div style="max-height:min(52vh,calc(100vh - 170px));overflow:auto">${rows}</div><div class="row" style="margin-top:8px"><span class="sp"></span><button data-cox="1">Close</button></div>`); { const d = document.querySelector('#modal .dlg'); if (d) { d.classList.add('co-dlg'); d.style.animation = 'none'; d.style.opacity = '1'; } }
  }
  function doCO(fid, oid) {
    const f = G.fighters.find(x => String(x.id) === fid), c = coList(f); if (!c) return; const x = c.out.find(y => String(y.id) === oid); if (!x) return;
    f._co = G.t; const up = c.me - x.r; // positive = calling out someone above you
    const beat = x.champ ? BELT.lost(f, x.id) : 0, odds = x.champ ? Math.max(.05, .45 + (f.hype || 0) / 160 + (window.agOdds ? agOdds(f) : 0) - beat * .3) : up <= 0 ? .9 : clamp(.8 - up * .012 + (f.hype || 0) / 200 + (window.agOdds ? agOdds(f) : 0), .25, .97);
    if (Math.random() > odds) { log(`🙅 ${fname(x.o)} turns down a fight with ${fname(f)}.${beat ? ' He has beaten him before, and wants a new name.' : ''}`, 'info'); closeModal(); toast(beat ? `${x.o.last} has beaten him already and wants a new name` : `${x.o.last} turned it down`); save(); return; }
    const n0 = G.offers.length; fightOffer(f, c.p, x.champ); const o = G.offers[n0]; if (!o) { closeModal(); return; }
    const tmp = G.npc[o.opp]; if (tmp && tmp.temp && o.opp !== x.id) delete G.npc[o.opp];
    o.opp = x.id; o._sd = 1; o.exp = 4; o.callout = 1; if (x.champ) { o.title = true; o.rounds = 5; }
    f.hype = (f.hype || 0) + (up > 0 ? 2 : 0);
    log(`🎯 ${fname(x.o)} agrees to fight ${fname(f)}${x.champ ? ' — TITLE FIGHT!' : ''}. Check Offers.`, 'good');
    closeModal(); toast(`${x.o.last} agreed! Fight added to Offers`); save(); if (typeof render === 'function') render();
  }
  // offers screen: "Negotiate a fight" -> pick a fighter (if several) -> that organisation's roster
  const elig = () => G.fighters.filter(f => { const c = coList(f); return c && c.out.length; });
  function pickF() { const fs = elig(); if (fs.length === 1) return openCO(fs[0]);
    if (!fs.length) { const why = G.fighters.map(f => `<li><b>${esc(fname(f))}</b> — ${f.level === 'youth' ? 'juniors cannot negotiate fights until 16' : 'no opponents in range right now'}</li>`).join(''); modal(`<h3>🤝 Negotiate a fight</h3><p class="mut">Nobody can negotiate right now.</p><ul style="margin:6px 0 10px 18px">${why || '<li>Sign a fighter first.</li>'}</ul><div class="row"><span class="sp"></span><button data-cox="1">Close</button></div>`); return; }
    modal(`<h3>🤝 Negotiate a fight</h3><p class="mut">Choose a fighter.</p>${fs.map(f => { const c = coList(f); return `<div class="row" style="gap:8px;align-items:center;padding:5px 0;border-bottom:1px solid #ffffff12"><span style="flex:1"><b>${esc(fname(f))}</b> <span class="mut">${c.me ? '#' + c.me : 'Champion'} · ${c.open ? esc(divRank(f).lbl) : esc(c.p.n)}</span></span><button class="sm" data-callout="${f.id}">Choose</button></div>`; }).join('')}<div class="row" style="margin-top:8px"><span class="sp"></span><button data-cox="1">Close</button></div>`); { const d = document.querySelector('#modal .dlg'); if (d) { d.classList.add('co-dlg'); d.style.animation = 'none'; d.style.opacity = '1'; } } }
  window.negBar = () => `<div class="row" style="margin:0 0 10px;align-items:center;gap:8px"><button data-negf="1" style="background:linear-gradient(135deg,#ff6a1a,#ff3d2e)!important;color:#fff!important;border:0;font-weight:800;opacity:1!important;filter:none!important">🤝 Negotiate a fight</button>${SF.btn()}<span class="mut">Pick an opponent from the rankings</span></div>`;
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
