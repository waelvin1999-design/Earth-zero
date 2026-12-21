// callout.js — "Negotiate a fight" (offers screen): challenge anyone on your organisation's roster within 40 ranks; the champion once you're top 15
(function () {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function coList(f) {
    if (!f || !f.promo) return null; const p = promoById(f.promo.id); if (!p || !p.roster) return null;
    const L = (G.ranks[p.id] || {})[f.wc]; if (!L) return null; const me = L.indexOf(f.id); if (me < 0) return null;
    const out = [];
    L.forEach((id, r) => { if (id === f.id || G.fighters.some(x => x.id === id)) return; const o = getF(id); if (!o) return;
      if (r === 0 ? me <= 15 && me > 0 : Math.abs(r - me) <= 40) out.push({ id, r, o, champ: r === 0 }); });
    return { p, L, me, out };
  }
  window.calloutBtn = f => { const c = coList(f); return c && c.out.length ? `<button class="sm" data-callout="${f.id}">🤝 Negotiate a fight</button>` : ''; };
  function openCO(f) {
    const c = coList(f); if (!c) return;
    const wait = (f._co || -99) + 4 - G.t, busy = !available(f) || G.offers.some(o => o.fid === f.id && o.type === 'fight');
    const rows = c.out.map(x => { const rec = x.o.rec && x.o.rec.pro ? `${x.o.rec.pro.w}-${x.o.rec.pro.l}` : '';
      return `<div class="row" style="gap:8px;align-items:center;padding:5px 0;border-bottom:1px solid #ffffff12"><b style="min-width:44px;${x.champ ? 'color:#e8c547' : ''}">${x.champ ? 'C' : '#' + x.r}</b><span style="flex:1">${esc(fname(x.o))} <span class="mut">${rec} · OVR ${Math.round(ovr(x.o))}</span></span><button class="sm${x.champ ? ' gold' : ''}" data-co="${f.id}|${x.id}" ${busy || wait > 0 ? 'disabled' : ''}>${x.champ ? 'Title shot' : 'Offer fight'}</button></div>`; }).join('');
    modal(`<h3>🤝 Negotiate a fight — ${esc(c.p.n)} roster</h3><p class="mut">${esc(fname(f))} is #${c.me}. You can challenge anyone within 40 ranks${c.me <= 15 ? ', and the champion' : ' (the champion needs you in the top 15)'}. Higher-ranked fighters may turn the fight down.${busy ? '<br><b>Busy: already booked, injured, resting or has an offer.</b>' : wait > 0 ? `<br><b>Wait ${wait} more week${wait > 1 ? 's' : ''} before negotiating again.</b>` : ''}</p><div style="max-height:52vh;overflow:auto">${rows}</div><div class="row" style="margin-top:8px"><span class="sp"></span><button data-cox="1">Close</button></div>`);
  }
  function doCO(fid, oid) {
    const f = G.fighters.find(x => String(x.id) === fid), c = coList(f); if (!c) return; const x = c.out.find(y => String(y.id) === oid); if (!x) return;
    f._co = G.t; const up = c.me - x.r; // positive = calling out someone above you
    const odds = x.champ ? .45 + (f.hype || 0) / 160 : up <= 0 ? .9 : clamp(.8 - up * .012 + (f.hype || 0) / 200, .25, .9);
    if (Math.random() > odds) { log(`🙅 ${fname(x.o)} turns down a fight with ${fname(f)}.`, 'info'); closeModal(); toast(`${x.o.last} turned it down`); save(); return; }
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
    modal(`<h3>🤝 Negotiate a fight</h3><p class="mut">Choose a fighter.</p>${fs.map(f => { const c = coList(f); return `<div class="row" style="gap:8px;align-items:center;padding:5px 0;border-bottom:1px solid #ffffff12"><span style="flex:1"><b>${esc(fname(f))}</b> <span class="mut">#${c.me} · ${esc(c.p.n)}</span></span><button class="sm" data-callout="${f.id}">Choose</button></div>`; }).join('')}<div class="row" style="margin-top:8px"><span class="sp"></span><button data-cox="1">Close</button></div>`); }
  window.negBar = () => { const fs = elig();
    return `<div class="row" style="margin:0 0 10px;align-items:center;gap:8px"><button data-negf="1" style="background:linear-gradient(135deg,#ff6a1a,#ff3d2e);color:#fff;border:0;font-weight:800" ${fs.length ? '' : 'disabled'}>🤝 Negotiate a fight</button><span class="mut">${fs.length ? 'Pick an opponent from your organisation\'s roster' : 'Sign with a pro organisation to negotiate fights'}</span></div>`; };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-callout],[data-co],[data-cox],[data-negf]'); if (!b) return;
    e.stopPropagation(); e.preventDefault();
    if (b.dataset.cox) return closeModal();
    if (b.dataset.negf) return pickF();
    if (b.dataset.callout) return openCO(G.fighters.find(f => String(f.id) === b.dataset.callout));
    const [fid, oid] = b.dataset.co.split('|'); doCO(fid, oid);
  }, true);
})();
