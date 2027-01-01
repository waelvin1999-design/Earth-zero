// deals.js: league contracts that really end (by fights and by date), and moving a fighter to another weight class.
// f.promo = { id, fightsLeft, show, win, end: the week it runs out, ask: 1 once the league has offered its champion a new one }
window.DEALS = (() => {
  const $q = s => document.querySelector(s), E = s => UIH.esc(String(s)), mine = o => typeof o === 'string' ? G.fighters.find(x => String(x.id) === o) : o;
  const len = n => n * 18 + 16, lg = f => f.promo && promoById(f.promo.id), isC = f => { const p = lg(f); return !!p && p.roster && BELT.champ(p, f.wc) === f; };
  const newDeal = (f, p) => G.offers.find(o => o.type === 'contract' && o.fid === f.id && o.pid === p.id);
  // another league wants a man who is under contract: it has to pay about what he is on now, or more. cur(f, p) = his deal, if he is signed somewhere else than p
  const NEAR = .95, cur = (f, p) => { const q = lg(f); return q && q.roster && q.id !== p.id ? f.promo : null; }, floor = v => Math.ceil(v * NEAR / 50) * 50;
  const poor = (f, p) => { const P = cur(f, p); return !!P && (floor(P.show || 0) > p.show * 6 || floor(P.win || 0) > p.win * 6); }; // no league pays more than six times its basic purse
  { const _co = contractOffer; contractOffer = function (f, p) {
    const n = G.offers.length, out = _co.apply(this, arguments), o = G.offers[n], P = o && cur(f, p); if (!P) return out;
    const a = window.agOf && agOf(f), up = rf(NEAR, 1.3), v = (x, c) => Math.max(a ? Math.round(x * a.con / 50) * 50 : x, floor(c), Math.round(c * up / 50) * 50); // some only match it, some really want him
    o.show = v(o.show, P.show || 0); o.win = v(o.win, P.win || 0); o._ag = 1; if (a) o.agent = a.k; return out; }; }
  function fair() { for (const o of G.offers || []) { const f = o.type === 'contract' && !o.keep && mine(String(o.fid)), p = f && promoById(o.pid), P = p && cur(f, p); if (P) { o.show = Math.max(o.show, floor(P.show || 0)); o.win = Math.max(o.win, floor(P.win || 0)); } } } // offers from before v5.17
  { const _lc = loadCareer; loadCareer = function () { const out = _lc.apply(this, arguments); try { if (G && G.fighters) fair(); } catch (e) { console.error('deals', e); } return out; }; }
  // his deal is up while he holds the belt: he gets an offer, it is not signed for him any more
  function clause(f, p) {
    const P = f.promo, up = v => Math.max(v, Math.min(p.show * 6, Math.round(v * 1.4 / 25) * 25)); if (P.ask || newDeal(f, p)) return; P.ask = 1; P.fightsLeft = 0;
    G.offers.push({ id: 'o' + G.nextId++, type: 'contract', fid: f.id, pid: p.id, fights: ri(3, 4), show: up(P.show), win: up(P.win), exp: 7, keep: 1 });
    for (const q of PROMOS.filter(q => q.roster && q.opp[1] > p.opp[1] && (!q.req || q.req(f))).sort((a, b) => b.opp[1] - a.opp[1]).slice(0, 2)) if (!newDeal(f, q)) { contractOffer(f, q); G.offers[G.offers.length - 1].exp = 7; }
    log(`📄 ${fname(f)}'s contract with ${p.n} is up. Sign the new one in Offers, or he loses the belt.`, 'bad');
  }
  function week() {
    for (const f of G.fighters) {
      const P = f.promo, p = lg(f); if (!P || !p || !p.roster) continue; if (P.end == null) P.end = G.t + len(Math.max(1, P.fightsLeft)); // careers from before v5.05
      if (f.fight || P.fightsLeft > 0 && G.t < P.end) continue; // a booked fight still happens
      if (isC(f)) { if (!P.ask) clause(f, p); else if (!newDeal(f, p)) BELT.vacate(f, 'has no contract any more and gives back'); continue; }
      log(`📄 ${fname(f)}'s ${p.n} contract has run out. He is a free agent.`, 'info'); removeFromRanks(f.id); f.promo = null; G.offers = G.offers.filter(o => !(o.fid === f.id && o.pid === p.id && o.type === 'fight' && !o.mega)); BELT.sync(f);
    }
  }
  { const _aw = advanceWeek; advanceWeek = function () { const t = G.t, out = _aw.apply(this, arguments); try { if (G.t !== t) week(); } catch (e) { console.error('deals', e); } return out; }; }
  { const _ac = acceptOffer; acceptOffer = function (oid) {
    const o = G.offers.find(x => x.id === oid), f = o && o.type === 'contract' && G.fighters.find(x => x.id === o.fid); if (!f) return _ac.apply(this, arguments);
    const p = promoById(o.pid), same = f.promo && f.promo.id === o.pid;
    if (same) { f.promo = { id: p.id, fightsLeft: o.fights, show: o.show, win: o.win, end: G.t + len(o.fights) }; G.offers = G.offers.filter(x => !(x.fid === f.id && x.type === 'contract')); log(`✍️ ${fname(f)} signs again with ${p.n} for ${o.fights} fights (${money(o.show)} + ${money(o.win)}).`, 'good'); save(); return; }
    if (f.fight) return; if (isC(f)) BELT.vacate(f); const out = _ac.apply(this, arguments); if (f.promo) f.promo.end = G.t + len(f.promo.fightsLeft); return out; }; }
  const left = f => { const P = f.promo; if (!P) return ''; const w = P.end == null ? 0 : P.end - G.t; return P.fightsLeft <= 0 || w < 0 ? 'contract is up' : `${P.fightsLeft} fight${P.fightsLeft === 1 ? '' : 's'}${w ? ` or ${w} week${w === 1 ? '' : 's'}` : ''} left`; };

  // ---------- weight class ----------
  const at = id => WCS.findIndex(w => w.id === id), can = f => WCS.filter((w, i) => Math.abs(i - at(wcForWeight(f.wt))) <= 1);
  function move(f, id) {
    if (!f || f.wc === id || !wcById(id)) return ''; if (f.fight) { toast(`${f.last} has a fight booked. Change it after the fight`); return ''; }
    if (f.tb) TWO.drop(f, f.tb.w, 'gives back'); const old = wcById(f.wc).name, belt = isC(f); f.wc = id; f.wcLocked = true; delete f.wcL; G.offers = G.offers.filter(o => !(o.fid === f.id && (o.type === 'fight' || o.type === 'tourney' || o.keep)));
    BELT.sync(f); if (belt && f.promo.fightsLeft <= 0) { f.promo.fightsLeft = 1; delete f.promo.ask; } // the belt is gone, one last fight on the old deal
    log(`⚖️ ${fname(f)} moves from ${old} to ${wcById(id).name}.${belt ? ' He gives up his belt.' : ''}`, 'info'); toast(`${f.last} is now a ${wcById(id).name}`); save(); return 1;
  }
  const cutT = (f, w) => { const c = cutInfo({ ...f, wc: w.id }), kg = Math.round(Math.max(0, f.wt - w.lim)); return c.miss ? ['Likely to miss weight', 'r'] : c.pen > 0 ? [`Hard cut of ${kg} lb, tired on the night`, 'y'] : kg ? [`Cuts ${kg} lb, no problem`, 'g'] : ['No cut. Others will be bigger', 'y']; };
  function open(f) {
    if (!f) return; const b = isC(f);
    modal(`<h2>Weight class</h2><p>${E(f.last)} weighs ${f.wt} lb and fights at ${E(wcById(f.wc).name)}.${f.fight ? ' He has a fight booked, so he can only change after it.' : f.tb ? ' He holds two belts. If he moves, he gives up both.' : b ? ' He is champion here. If he moves, he gives up the belt. To fight for two belts, use “Go for a second belt”.' : f.promo ? ' He keeps his contract, but his ranking starts again.' : ''}</p>
      <div class="wcm">${can(f).map(w => { const c = cutT(f, w), on = w.id === f.wc || !!f.tb && w.id === f.tb.w; return `<button ${on || f.fight ? 'disabled' : ''} data-wcgo="${w.id}" data-wcf="${f.id}"><b>${E(w.name)}</b><small>Up to ${w.lim} lb</small><small class="${c[1]}">${c[0]}</small><em>${on ? 'Now' : 'Move'}</em></button>`; }).join('')}</div>`);
    const m = $q('#modal .dlg'); if (!m) return; m.querySelectorAll('.mx,.mfew').forEach(x => x.remove()); m.insertAdjacentHTML('beforeend', '<button class="mx" data-wcx aria-label="Close">✕</button>'); // he opened this one himself
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-wco],[data-wcgo],[data-wcx]'); if (!b || b.disabled) return; e.stopPropagation(); e.preventDefault(); const d = b.dataset;
    if (d.wco) return open(mine(d.wco)); $q('#modal').classList.remove('on'); if (d.wcgo) { move(mine(d.wcf), d.wcgo); render(); }
  }, true);
  return { clause, week, left, move, open, can, cur, floor, poor, champ: isC };
})();
