// belts.js: every fight a champion takes is a title defence, whoever it is against and whichever league puts it on. One rule for every belt. The man at the top of a league's list is its champion and has its belt. Whoever fights him there fights for it, only a
// title fight can move it, and a fighter who goes up a level, changes division or leaves the league gives it back. It stays on his record in f.oldB.
window.BELT = (() => {
  const wn = f => wcById(f.wc).name, all = allBelts, r25 = v => Math.round(v / 25) * 25;
  const champ = (p, wc, make) => !p ? null : p.roster ? getF(((G.ranks[p.id] || {})[wc] || [])[0]) || null : pChamp(p, wc, make);
  const second = (f, b) => { const t = f.tb, p = t && promoById(t.p); return !!p && !!f.promo && f.promo.id === p.id && b === `${p.n} ${wcById(t.w).name} Champion` && champ(p, t.w) === f; }; // the belt of his other division (twobelt.js)
  const holds = (f, b) => { if (second(f, b)) return true; const p = beltPromo(b); return !!p && p.lvl === f.level && b === `${p.n} ${wn(f)} Champion` && (!p.roster || (!!f.promo && f.promo.id === p.id && champ(p, f.wc) === f)); };
  // a signed man stands on his league's list once, in the division he fights in now (he may have grown out of the old one)
  function seat(f) {
    const p = f.promo && promoById(f.promo.id), W = p && p.roster && G.ranks[p.id]; if (!W || !W[f.wc]) return; if (f.tb && f.tb.t) return; const at = Object.keys(W).filter(w => W[w].includes(f.id) && !(f.tb && f.tb.w === w)); if (at.length === 1 && at[0] === f.wc) return;
    for (const w of at) if (w !== f.wc) { const top = W[w][0] === f.id; W[w] = W[w].filter(x => x !== f.id); if (top) heir(p, w); } if (!at.includes(f.wc)) seedIn(f, W[f.wc]);
  }
  function sync(f) { // belts he no longer holds go to his record; a champion without his belt gets it (careers from before v5.00)
    if (G.fighters.includes(f)) seat(f); const have = [...new Set(f.belts || [])], gone = have.filter(b => !holds(f, b)); if (gone.length || have.length !== (f.belts || []).length) f.belts = have.filter(b => !gone.includes(b));
    for (const b of gone) if (!(f.oldB = f.oldB || []).includes(b)) f.oldB.push(b); if (gone.length && !f.belts.length) f.defs = 0;
    const p = f.promo && promoById(f.promo.id), b = p && `${p.n} ${wn(f)} Champion`;
    if (p && p.roster && champ(p, f.wc) === f && !f.belts.includes(b)) { f.belts.push(b); G.titles = (G.titles || 0) + 1; if (G.bw && !G.bw[p.id]) { G.bw[p.id] = { n: f.last, t: G.t }; (G.bq = G.bq || []).push(p.id); } log(`🏆 ${fname(f)} is the ${p.n} champion, and now he has the belt to prove it.`, 'good'); }
    return gone;
  }
  // the next man who is not yours moves up when a champion leaves the list
  function heir(p, wc) { const L = (G.ranks[p.id] || {})[wc]; if (!L) return null; const j = L.findIndex(id => !isMine(id) && getF(id)); if (j > 0) L.unshift(L.splice(j, 1)[0]); return getF(L[0]); }
  function vacate(f, why) {
    if (f.tb && window.TWO) TWO.home(f);
    const p = f.promo && promoById(f.promo.id); if (!p || !p.roster || champ(p, f.wc) !== f) return; removeFromRanks(f.id); f.promo = null; if (f.tb) { heir(p, f.tb.w); delete f.tb; } const n = heir(p, f.wc); sync(f);
    G.offers = G.offers.filter(o => !(o.fid === f.id && o.pid === p.id)); log(`🏆 ${fname(f)} ${why || 'gives back'} the ${p.n} ${wn(f)} belt.${n ? ` ${fname(n)} is the new champion.` : ''}`, 'info');
  }
  // his deal is up while he is champion: the league pays to keep its belt
  const bigger = (f, p) => PROMOS.filter(q => q.roster && q.opp[1] > p.opp[1] && (!q.req || q.req(f))).sort((a, b) => b.opp[1] - a.opp[1]);
  function clause(f, p, fresh) {
    if (fresh) { f.promo.fightsLeft = 2; f.promo.end = Math.max(f.promo.end || 0, G.t + 52); log(`📄 ${fname(f)} won the belt in the last fight of his deal, so ${p.n} adds two fights to it.`, 'info'); return; } // winning a title never ends a contract
    if (outgrown(f, p, 5)) call(f, p); DEALS.clause(f, p);
  }
  // a champion who is far better than anybody in his league: bigger leagues send him offers, but he keeps his contract and his belt until you sign one
  const above = p => PROMOS.filter(q => q.roster && q.opp[1] > p.opp[1]).sort((a, b) => a.opp[1] - b.opp[1]), outgrown = (f, p, n) => ovr(f) >= p.opp[1] + n && above(p).length > 0;
  function call(f, p) { const Q = above(p), i = Q.findIndex(q => q.opp[1] + 3 >= ovr(f)), L = Q.slice(i < 0 ? -1 : i).slice(0, 2); f.upTo = Math.max(f.upTo || 0, ...L.map(q => q.opp[1])); return L; }
  function goBig(f, p) { // the week after his win (f.gb), at most twice a year
    if (G.t - (f.gbT == null ? -99 : f.gbT) < 26) return; f.gbT = G.t; const L = call(f, p).filter(q => !G.offers.some(o => o.type === 'contract' && o.fid === f.id && o.pid === q.id));
    for (const q of L) { contractOffer(f, q); G.offers[G.offers.length - 1].exp = 6; } if (L.length) log(`🏆 ${fname(f)} looks too good for ${p.n}. ${L.map(q => q.n).join(' and ')} ${L.length > 1 ? 'have sent offers' : 'has sent an offer'}. He keeps his contract and his belt unless you sign.`, 'info');
  }
  for (const q of PROMOS) if (q.roster && q.req) { const r = q.req; q.req = f => r(f) || (f.upTo || 0) >= q.opp[1]; } // the league that called him does not ask for more wins first
  const bigOf = (f, e, i) => { const q = e && (e.q || [])[i]; return q ? G.offers.find(o => o.type === 'contract' && o.fid === f.id && o.pid === q) : null; };
  if (typeof STORY === 'object') STORY.goBig = {
    icon: '🏆', title: () => 'Nobody left to beat', when: () => false, def: 0,
    text: (f, e) => `${promoById(e.from).n} cannot find anybody for ${f.last} any more. The last man they called pretended to have a cold. ${f.last} hands back the belt as champion, and ${e.q.length > 1 ? 'two bigger leagues want' : 'a bigger league wants'} him.`,
    choices: (f, e) => [...e.q.map((id, i) => { const q = promoById(id), o = bigOf(f, e, i); return { t: q.n, d: o ? `${money(o.show)} a fight, ${money(o.win)} more for a win. The men there are rated ${q.opp[0]} to ${q.opp[1] + 3}` : 'The offer is gone' }; }), { t: 'Stay a free agent', d: 'Both contracts wait in Offers for a while' }],
    pick(f, i, e) { const o = bigOf(f, e, i); if (!o || f.promo) return `${f.last} takes his time.`; acceptOffer(o.id); G.offers = G.offers.filter(x => !(x.fid === f.id && x.type === 'contract')); return `${f.last} signs with ${promoById(o.pid).n}. He starts at the bottom of a much harder list.`; },
  };
  if (typeof STORY === 'object') STORY.champDeal = {
    icon: '🏆', title: () => 'The champion can walk', when: () => false,
    text: f => { const p = f.promo && promoById(f.promo.id), q = p && bigger(f, p)[0]; return p ? `${f.last}'s deal with ${p.n} is up. They have paid him more to stay and defend the belt. ${q ? `${q.n} would sign him tomorrow, but only without it.` : ''}` : `${f.last} has already moved on.`; },
    choices: () => [{ t: 'Stay and defend it', d: 'Three more fights on better money' }, { t: 'Give the belt back', d: 'He is a free agent, and the bigger leagues call' }],
    pick(f, i) { const p = f.promo && promoById(f.promo.id); if (!i || !p) return `${f.last} stays. The belt goes back in its glass case.`; if (f.fight) return `${f.last} has already signed for his next fight. He stays.`; const Q = bigger(f, p).slice(0, 2); vacate(f); for (const q of Q) if (!G.offers.some(o => o.type === 'contract' && o.fid === f.id && o.pid === q.id)) contractOffer(f, q); return `${f.last} leaves the belt on the desk.${Q.length ? ` ${Q[0].n} have sent a contract.` : ''}`; },
  };

  // ---- the same champion again and again: each title fight lost to him means a longer way back ----
  const lost = (f, id) => (f.tl || {})[id] || 0, back = (f, id) => Math.min(4, 2 * lost(f, id));
  // the league whose belt he defends when he fights in league p: that league's own if he has it, otherwise the biggest one he holds
  const held = (f, p) => !f || f.level === 'youth' ? null : p && beltOf(f, p) ? p : PROMOS.filter(q => (q.roster || q.belt) && q.lvl === f.level && beltOf(f, q)).sort((a, b) => b.opp[1] - a.opp[1])[0] || null;
  // what is on the line in x (an offer or a booked fight). x.db: his belt from another league. With x.defense off, it is champion against champion, for both belts
  function stake(x, f, p, q) {
    delete x.db; const L = held(f, p), him = !x.sf && !!(p.roster || p.belt) && !!q && champ(p, f.wc) === q; if (!L && !him) return false;
    x.title = true; x.defense = !!L && !him; if (L) x.ppv = 1; /* a champion always fights on pay-per-view */ if (L && L !== p) x.db = L.id; return true;
  }
  const lg = x => promoById(x.defense && x.db || x.pid); // the league whose belt is shown
  const mark = f => { const fi = f && f.fight, p = fi && fi.type !== 'tourney' && fi.pid !== 'own' && promoById(fi.pid), q = p && getF(fi.opp); if (q && held(f, p)) stake(fi, f, p, q); };
  // the belt goes to the man who beat him
  function lose(f, L, o) {
    if (!o || mineF(o)) return; if (!L.roster) { if (CHAMPO[L.id]) crownNew(o, L, f.wc); return; } if (champ(L, f.wc) === o) return;
    removeFromRanks(o.id); Object.assign(o, { wc: f.wc, level: L.lvl, temp: false }); G.npc[o.id] = o; const l = G.ranks[L.id][f.wc]; if (l[0] === f.id) l.splice(2, 0, l.shift()); l.unshift(o.id);
  }
  // a champion's offer is for his belt, an offer against a champion is for theirs, and a title offer follows the belt if it has moved
  function fix(o) {
    if (o.type !== 'fight' || o.opp == null) return; const f = G.fighters.find(x => x.id === o.fid), p = promoById(o.pid), q = getF(o.opp); if (!f || !p || !q) return; if (o.up && o.up !== f.wc && window.TWO) return TWO.as(f, o.up, () => fix(o));
    const was = o.title, db = o.db, half = () => { o.title = o.defense = false; o.show = r25((o.show || 0) / 2); o.win = r25((o.win || 0) / 2); };
    if (was && !db && !o.sf && (p.roster || p.belt) && !beltOf(f, p)) { const c = champ(p, f.wc, 1); if (c && c !== q && !mineF(c)) { dropTemp(q.id, o); o.opp = c.id; } else if (c && c !== q && !held(f, p)) return half(); }
    if (stake(o, f, p, getF(o.opp))) { if (!was && !o.sf) { o.show = (o.show || 0) * 2; o.win = (o.win || 0) * 2; } o.rounds = 5; return; }
    if (was && o.sf) o.title = o.defense = false; else if (was && db) { half(); o.rounds = p.lvl === 'pro' ? 5 : 3; } // he has lost that belt since
  }
  // the night itself: what is really on the line
  function real(f) {
    const fi = f && f.fight; if (!fi || fi.type === 'tourney' || fi.pid === 'own') return; const p = promoById(fi.pid), q = getF(fi.opp); if (!p || !q) return;
    const was = fi.title, db = fi.db, c = p.roster || p.belt ? champ(p, f.wc) : null;
    if (stake(fi, f, p, q)) { if (!was && !fi.defense) log(`🏆 ${fname(q)} has won the ${p.n} belt since you signed. It is on the line tonight.`, 'info'); fi.rounds = 5; return; }
    if (fi.sf || db || !(p.roster || p.belt)) { fi.title = fi.defense = false; return; }
    if (!fi.title) return; fi.defense = false;
    if (c && mineF(c)) { fi.title = false; log(`🏆 The ${p.n} belt already belongs to ${c.last}, so tonight it stays at home.`, 'info'); return; }
    if (p.roster) { const L = G.ranks[p.id][f.wc], i = L.indexOf(q.id); if (i > 0) L.splice(i, 1); if (i) L.unshift(q.id); q.temp = false; } else crownNew(q, p, f.wc); // the belt moved before the night: this man took it
  }
  const _sd = setDef; setDef = function (f) { try { real(f); } catch (e) { console.error('belt', e); } return _sd.apply(this, arguments); };
  { const _ar = applyResult; applyResult = function (f, res) { const r0 = f && f.fight, id = r0 && r0.opp, out = _ar.apply(this, arguments);
    try { if (r0 && r0.title && !r0.defense && res.winner === 1) { f.tl = f.tl || {}; f.tl[id] = (f.tl[id] || 0) + 1; f.tlp = f.tlp || {}; f.tlp[r0.pid] = (f.promoWins[r0.pid] || 0) + 3 + 2 * f.tl[id]; } sync(f); const p = f.promo && promoById(f.promo.id); if (r0 && r0.title && res.winner === 0 && p && p.roster && champ(p, f.wc) === f && outgrown(f, p, 9)) f.gb = p.id; } catch (e) { console.error('belt', e); } return out; }; }
  { const _ao = acceptOffer; acceptOffer = function (id) { const o = G.offers.find(x => x.id === id); if (o) fix(o); const f = o && G.fighters.find(x => x.id === o.fid), out = _ao.apply(this, arguments); if (o && o.db && f && f.fight && f.fight.opp === o.opp) f.fight.db = o.db; return out; }; }
  { const _rl = releaseFighter; releaseFighter = function (f) { try { vacate(f, 'leaves the gym, and leaves behind'); } catch (e) { } const out = _rl.apply(this, arguments); if (f && (f.belts || []).length) { f.oldB = all(f); f.belts = []; } return out; }; releaseFighter._ex = 1; }
  // going up a level: not in the middle of a fight camp, and the belts of the old level stay behind
  { const _pr = promote; promote = function (f) { const c = canPromote(f); if (c.to && f.fight && f.fight.type !== 'tourney') { f.goUp = 1; log(`⬆️ ${fname(f)} turns ${c.to === 'pro' ? 'pro' : 'semi-pro'} as soon as this fight is over.`, 'good'); save(); return; } const out = _pr.apply(this, arguments); sync(f); return out; }; }
  const upTxt = f => f.goUp ? `${f.last} goes up a level after his next fight` : `${f.last} is now ${f.level === 'pro' ? 'PRO' : 'SEMI-PRO'}!`;
  function week() { for (const f of G.fighters) { if (f.gb) { const p = promoById(f.gb); delete f.gb; if (p && p.roster && !f.fight && f.promo && f.promo.id === p.id && champ(p, f.wc) === f && above(p).length) goBig(f, p); } if (f.wcL && !f.fight) growUpdate(f); if (f.goUp && !f.fight) { delete f.goUp; if (canPromote(f).to) promote(f); } const g = sync(f); if (g.length) log(`🏆 ${fname(f)} no longer holds the ${g.join(' or the ')} title. It stays on his record.`, 'info'); } for (const o of G.offers) fix(o); G.fighters.forEach(mark); }
  { const _aw = advanceWeek; advanceWeek = function () { const t = G.t, out = _aw.apply(this, arguments); try { if (G.t !== t) week(); } catch (e) { console.error('belt', e); } return out; }; }
  { const _cf = careerFix; careerFix = function () { const out = _cf.apply(this, arguments); try { if (G && G.fighters && G.ranks) { for (const f of G.fighters) sync(f); for (const o of G.offers || []) fix(o); G.fighters.forEach(mark); } } catch (e) { console.error('belt', e); } return out; }; }
  return { champ, sync, vacate, clause, heir, back, lost, fix, real, upTxt, held, lg, mark, lose };
})();
