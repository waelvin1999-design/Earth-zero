// agents.js — hire an agent per fighter: weekly retainer + a cut of purses, in return for bigger purses,
// better organisation contracts, extra fight offers and better odds when negotiating a fight.
(function () {
  const AGENTS = [
    { k: 'kole', n: 'Danny Kole', co: 'Kole Sports', fee: 25, cut: 5, pay: 1.06, con: 1.05, extra: .05, odds: .03, req: () => null, d: 'Local hustler. Knows every promoter on the regional scene.' },
    { k: 'voss', n: 'Marla Voss', co: 'Steel Management', fee: 100, cut: 8, pay: 1.14, con: 1.12, extra: .12, odds: .07, req: f => f.level === 'amateur' && ovr(f) < 45 ? 'Needs OVR 45+ or semi-pro level' : null, d: 'Sharp negotiator. Squeezes promoters for every pound.' },
    { k: 'laine', n: 'Theo Laine', co: 'Crown Sports Group', fee: 300, cut: 10, pay: 1.24, con: 1.2, extra: .2, odds: .12, req: f => f.level === 'amateur' || ovr(f) < 58 ? 'Only signs semi-pros/pros with OVR 58+' : null, d: 'Connected with the big organisations. Gets you on the good cards.' },
    { k: 'moreau', n: 'Rex Moreau', co: 'Titan Talent', fee: 800, cut: 12, pay: 1.38, con: 1.3, extra: .3, odds: .18, req: f => f.level !== 'pro' || (f.hype || 0) < 20 || ovr(f) < 66 ? 'Only represents pros with OVR 66+ and 20+ hype' : null, d: 'Elite power broker. Main events, title talks, PPV money.' },
  ];
  const A = f => f && f.agent && AGENTS.find(a => a.k === f.agent);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  window.agOf = A;
  window.agOdds = f => (A(f) || {}).odds || 0;
  // boost every new offer once
  function sweep() { for (const o of G.offers || []) { if (o._ag) continue; o._ag = 1; const f = G.fighters.find(x => x.id === o.fid), a = A(f); if (!a) continue;
    if (o.type === 'fight') { o.show = Math.round(o.show * a.pay / 50) * 50; o.win = Math.round(o.win * a.pay / 50) * 50; o.agent = a.k; }
    else if (o.type === 'contract') { if (o.show) o.show = Math.round(o.show * a.con / 50) * 50; if (o.win) o.win = Math.round(o.win * a.con / 50) * 50; o.agent = a.k; } } }
  window.agSweep = sweep;
  const circuit = f => f.promo && (promoById(f.promo.id) || {}).roster ? promoById(f.promo.id) : promoById(f.level === 'pro' ? 'ckr' : f.level === 'semipro' ? 'icc' : 'ram');
  if (typeof fightOffer === 'function' && !fightOffer._ag) { const _fo = fightOffer; fightOffer = function () { const r = _fo.apply(this, arguments); try { sweep(); } catch (e) { } return r; }; fightOffer._ag = 1; }
  if (typeof advanceWeek === 'function' && !advanceWeek._ag) {
    const _aw = advanceWeek;
    advanceWeek = function () {
      const out = _aw.apply(this, arguments);
      try { const F = G.weekFin || {};
        for (const f of G.fighters) { const a = A(f); if (!a) continue;
          G.money -= a.fee; F.staff = (F.staff || 0) - a.fee;
          if (f.level !== 'youth' && !f.fight && !f.inj && !G.offers.some(o => o.fid === f.id && o.type === 'fight') && Math.random() < a.extra) { const p = circuit(f); if (p) { const n0 = G.offers.length; fightOffer(f, p); if (G.offers.length > n0) log(`🤵 ${a.n} lined up a fight for ${fname(f)}.`, 'good'); } } }
        sweep(); } catch (e) { console.error('agents', e); }
      return out;
    };
    advanceWeek._ag = 1;
  }
  // agent's cut of fight money
  if (typeof applyResult === 'function' && !applyResult._ag) {
    const _ar = applyResult;
    applyResult = function (f) { const m0 = G.money, r = _ar.apply(this, arguments); try { const a = A(f), gain = G.money - m0; if (a && gain > 0) { const c = Math.round(gain * a.cut / 100); G.money -= c; if (G.weekFin) G.weekFin.purses = (G.weekFin.purses || 0) - c; log(`🤵 ${a.n} takes ${a.cut}% (${money(c)}).`, 'info'); } } catch (e) { } return r; };
    applyResult._ag = 1;
  }
  window.agentBtn = f => f && f.level !== 'youth' ? `<button class="sm" data-agent="${f.id}">🤵 ${A(f) ? esc(A(f).n) : 'Hire agent'}</button>` : '';
  function open(f) {
    const cur = A(f);
    const rows = AGENTS.map(a => { const no = a.req(f); return `<div class="row" style="gap:10px;align-items:center;padding:7px 0;border-bottom:1px solid rgba(130,172,255,.102)"><div style="flex:1"><b>${esc(a.n)}</b> <span class="mut">· ${esc(a.co)}</span><br><small class="mut">${esc(a.d)}</small><br><small>${money(a.fee)}/wk + ${a.cut}% of purses · purses <b style="color:#3fae6b">+${Math.round((a.pay - 1) * 100)}%</b> · contracts <b style="color:#3fae6b">+${Math.round((a.con - 1) * 100)}%</b> · extra offers · negotiation +${Math.round(a.odds * 100)}%</small>${no ? `<br><small style="color:#ecb736">${esc(no)}</small>` : ''}</div>${cur && cur.k === a.k ? '<span class="chip g">Current</span>' : `<button class="sm" data-aghire="${f.id}|${a.k}" ${no ? 'disabled' : ''}>Hire</button>`}</div>`; }).join('');
    modal(`<h3>🤵 Agent — ${esc(fname(f))}</h3><p class="mut">An agent negotiates purses and contracts, finds fights and talks opponents into saying yes. Paid weekly plus a cut of fight money.</p><div style="max-height:56vh;overflow:auto">${rows}</div><div class="row" style="margin-top:8px">${cur ? `<button data-agfire="${f.id}">Fire ${esc(cur.n)}</button>` : ''}<span class="sp"></span><button data-agx="1">Close</button></div>`);
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-agent],[data-aghire],[data-agfire],[data-agx]'); if (!b) return;
    e.stopPropagation(); e.preventDefault(); const fid = id => G.fighters.find(x => String(x.id) === id);
    if (b.dataset.agx) return closeModal();
    if (b.dataset.agent) return open(fid(b.dataset.agent));
    if (b.dataset.agfire) { const f = fid(b.dataset.agfire); log(`🤵 ${fname(f)} parts ways with ${A(f).n}.`, 'info'); f.agent = null; closeModal(); save(); UIH.render(); return; }
    if (b.dataset.aghire) { const [i, k] = b.dataset.aghire.split('|'), f = fid(i), a = AGENTS.find(x => x.k === k); if (!f || !a || a.req(f)) return;
      f.agent = k; log(`🤵 ${fname(f)} signs with ${a.n} (${a.co}).`, 'good'); closeModal(); toast(`${a.n} now represents ${f.last}`); save(); UIH.render(); }
  }, true);
  window.AGENTS = AGENTS;
})();
