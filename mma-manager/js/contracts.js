// ===== Contracts: amateurs unpaid (only bare-knuckle purses are split), negotiation table for semi-pro/pro =====
const isAmLvl = f => f.level === 'amateur' || f.level === 'youth';
const amDeal = () => ({ am: 1, weeks: 999, cut: 15, stip: 0 });
function amateurize(f) { if (f && isAmLvl(f) && !(f.contract && f.contract.am)) f.contract = amDeal(); }

// what a fighter wants (stipend/wk, max gym cut %, preferred length)
function demand(f) {
  const o = ovr(f), h = f.hype || 0, pro = f.level === 'pro';
  // pro wages follow skill more than fame: any pro is a real cost, but famous ones pay it back in purses and merch
  // a famous man and a rich gym: from 100,000 fans his wage follows his name, and above 80 it follows what is in your bank
  const star = pro ? Math.pow(Math.max(0, fanV(f.fans) - 1e5), .75) * .12 + Math.pow(Math.max(0, o - 80), 2) * 12 * clamp((G.money - 1e6) / 9e6, 0, 1.5) : 0;
  const stip = Math.round(((pro ? 330 : 25) + Math.max(o - 38, 0) * (pro ? 7 : 3.5) + h * 3 + star) / 5) * 5;
  const cut = clamp(Math.round((pro ? 22 : 25) - h / 8 - (o - 50) / 8 + ((f.bond || 50) - 50) / 12), 8, 30);
  const wk = f.amb === 'money' || f.pers === 'greedy' ? 52 : f.pers === 'loyal' ? 156 : 104;
  return { stip, cut, wk };
}
// 0..1 chance he signs this offer
function signOdds(f, d, s, c, w) {
  let sc = s / Math.max(1, d.stip) - Math.max(0, c - d.cut) * .045 + Math.max(0, d.cut - c) * .02 - Math.abs(w - d.wk) / 52 * .05;
  sc += ((f.morale || 60) - 60) / 300 + ((f.bond || 50) - 50) / 400 - (f._negF || 0) * .06;
  return clamp((sc - .72) / .3, 0, 1);
}

// --- negotiation modal (own overlay) ---
let NG = null;
function negOpen(f, kind, extra) {
  const d = demand(f), cur = f.contract && !f.contract.am && kind !== 'promo' && kind !== 'sign' ? f.contract : null;
  NG = { f, kind, extra: extra || {}, d, s: cur ? cur.stip : d.stip, c: cur ? cur.cut : d.cut, w: d.wk, pat: f.pers === 'volatile' ? 2 : 3 };
  negDraw();
}
function negDraw() {
  let el = document.getElementById('negm');
  if (!el) { el = document.createElement('div'); el.id = 'negm'; document.body.appendChild(el); el.addEventListener('click', negClick, true); el.addEventListener('input', negInput, true); }
  setTimeout(toastAt, 0); if (!NG) { el.className = ''; el.innerHTML = ''; return; }
  const { f, d, s, c, w } = NG, esc = UIH.esc, T = negTxt();
  const ttl = NG.kind === 'sign' ? `Sign ${esc(fname(f))}` : NG.kind === 'promo' ? `${esc(f.last)}'s first ${f.level === 'pro' ? 'PRO' : 'semi-pro'} contract` : NG.kind === 'reneg' ? `Renegotiate — ${esc(fname(f))}` : `Contract renewal — ${esc(fname(f))}`;
  const row = (k, min, max, step, v) => `<label><span data-ngt="${k}">${T[k]}</span><input type="range" data-ng="${k}" min="${min}" max="${max}" step="${step}" value="${v}"></label>`;
  el.className = 'on';
  el.innerHTML = `<div class="ngb"><h3>${ttl}</h3>
    <p class="mut">${esc(f.last)} wants about <b>${money(d.stip)}/wk</b>, a gym cut no higher than <b>${d.cut}%</b>, ${d.wk / 52} year${d.wk > 52 ? 's' : ''}. OVR ${ovr(f)} · morale ${Math.round(f.morale)}${NG.extra.fee ? ` · signing fee ${money(NG.extra.fee)}` : ''}${d.star ? `. <b style="color:#ffce5a">${STARPAY.why(f)}</b>` : ''}</p>
    ${row('s', 0, Math.max(50, d.stip * 2), 5, s)}${row('c', 5, 40, 1, c)}${row('w', 52, 156, 52, w)}
    <div class="ngp" data-ngt="p">${T.p}</div>
    <div class="row"><button class="sm" data-ngx="match">Meet his demands</button><button class="sm pri" data-ngx="offer">Make offer</button><button class="sm" data-ngx="close">${NG.kind === 'sign' || NG.kind === 'reneg' ? 'Walk away' : 'Later'}</button></div></div>`;
}
function negTxt() { // the words next to the sliders
  const { f, d, s, c, w } = NG, p = signOdds(f, d, s, c, w), lbl = p > .75 ? ['Very likely', '#3fae6b'] : p > .45 ? ['Possible', '#e8c25a'] : p > .15 ? ['Unlikely', '#e8873a'] : ['No chance', '#d2453a'], net = Math.round(s * 52 / 1000 * 10) / 10;
  return { s: `Stipend <b>${money(s)}/wk</b> <small class="mut">(~${cur()}${net}k/yr)</small>`, c: `Gym cut of purses & sponsors <b>${c}%</b>`, w: `Length <b>${w / 52} year${w > 52 ? 's' : ''}</b>`, p: `Chance he signs: <b style="color:${lbl[1]}">${lbl[0]} (${Math.round(p * 100)}%)</b> · patience ${'●'.repeat(NG.pat)}${'○'.repeat(Math.max(0, 3 - NG.pat))}` };
}
// only the words change while a finger is on a slider: drawing the window again would drop the drag
function negInput(e) { const k = e.target.dataset && e.target.dataset.ng; if (!k || !NG) return; NG[k] = +e.target.value; const T = negTxt(); for (const x of document.querySelectorAll('#negm [data-ngt]')) x.innerHTML = T[x.dataset.ngt]; }
function negClick(e) {
  const b = e.target.closest('[data-ngx]'); if (e.target.id === 'negm') { NG = null; negDraw(); return; } if (!b || !NG) return;
  e.stopPropagation(); const a = b.dataset.ngx, { f, d } = NG;
  if (a === 'close') { NG = null; negDraw(); return; }
  if (a === 'match') { NG.s = d.stip; NG.c = d.cut; NG.w = d.wk; if (R() < Math.max(.85, signOdds(f, d, NG.s, NG.c, NG.w))) return negDone(true); }
  if (R() < signOdds(f, d, NG.s, NG.c, NG.w)) return negDone(true);
  NG.pat--; f.morale = clamp(f.morale - 3, 0, 100); f._negF = (f._negF || 0) + 1;
  if (NG.pat <= 0) {
    const k = NG.kind; NG = null; negDraw();
    if (k === 'reneg') { f._rn = G.t; toastG(`${f.last} has heard enough — current deal stays.`); }
    else if (k === 'sign') toastG(`${f.last} walked away from the table.`);
    else toastG(`${f.last} is fed up. His original demands are on the table — take it or lose him.`);
    rer(); return;
  }
  toastG(pick([`${f.last}: "That's an insult."`, `${f.last} shakes his head. "Come back with something real."`, `${f.last}'s agent: "We're not there yet."`]));
  negDraw();
}
function negDone() {
  const { f, kind, s, c, w, extra } = NG; NG = null; negDraw(); f._negF = 0;
  if (kind === 'sign') { const err = _signR(extra.rid); if (err) { toastG(err); return rer(); } }
  f.contract = { weeks: w, cut: c, stip: s }; f._rn = G.t; f.morale = clamp(f.morale + 6, 0, 100);
  G.offers = G.offers.filter(o => !(o.type === 'renew' && o.fid === f.id));
  log(`✍️ ${fname(f)} signs: ${money(s)}/wk, ${c}% gym cut, ${w / 52} yr.`, 'good'); toastG(`✍️ Deal done with ${f.last}!`);
  save(); rer();
}
const toastG = t => { const b = document.createElement('div'); b.className = 'ngt'; b.textContent = t; document.body.appendChild(b); setTimeout(() => b.remove(), 2400); };
const rer = () => { try { UIH.render(); } catch (e) { } };

// --- hooks ---
const _signR = signRecruit;
signRecruit = function (id) {
  const f = G.recruits.find(r => r.id === id); if (!f) return 'Gone';
  if (isAmLvl(f)) { const e = _signR(id); if (!e) amateurize(f); return e; }
  if (G.fighters.length >= rosterCap()) return 'Roster full — upgrade Gym Size';
  const fee = signCost(f).fee; if (G.money < fee) return 'Not enough money';
  negOpen(f, 'sign', { rid: id, fee }); return 'Negotiate his terms';
};
if (typeof addFighter === 'function') { const _af = addFighter; addFighter = function (f, st) { _af(f, st); amateurize(f); }; }
const _promote = promote;
promote = function (f) {
  const was = f && f.level; _promote(f);
  if (f && f.level !== was && !isAmLvl(f)) {
    if (f.contract && f.contract.am) f.contract = { weeks: 6, cut: 15, stip: 0 };
    G.offers = G.offers.filter(o => !(o.type === 'renew' && o.fid === f.id));
    const d = demand(f); G.offers.push({ id: 'o' + G.nextId++, type: 'renew', fid: f.id, stip: d.stip, cut: d.cut, weeks: d.wk, exp: 6 });
    log(`📝 ${fname(f)} now wants a proper ${f.level === 'pro' ? 'pro' : 'semi-pro'} contract — negotiate it in Offers within 6 weeks or he leaves.`, 'info');
    setTimeout(() => negOpen(f, 'promo'), 300);
  }
};
renewalOffer = function (f) {
  if (f.contract && f.contract.am || G.offers.some(o => o.type === 'renew' && o.fid === f.id)) return;
  const d = demand(f); G.offers.push({ id: 'o' + G.nextId++, type: 'renew', fid: f.id, stip: d.stip, cut: d.cut, weeks: d.wk, exp: 4 });
  log(`📝 ${fname(f)}'s contract is expiring. He wants ${money(d.stip)}/wk and at most a ${d.cut}% gym cut — negotiate in Offers.${d.star ? ' ' + STARPAY.why(f) : ''}`, 'info');
};
const _neg = negotiate;
negotiate = function (oid) {
  const o = G.offers.find(x => x.id === oid || x.id === +oid);
  if (o && o.type === 'renew') { const f = G.fighters.find(x => x.id === o.fid); if (f) { negOpen(f, 'renew'); return 'Make your offer'; } }
  return _neg(oid);
};
function contractsWeek() { for (const f of G.fighters) { amateurize(f); if (f.contract.am) f.contract.weeks = 999; } }
if (!advanceWeek._ct) { const _aw = advanceWeek; advanceWeek = function () { try { contractsWeek(); } catch (e) { } const o = _aw.apply(this, arguments); try { contractsWeek(); } catch (e) { } return o; }; advanceWeek._ct = 1; }
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-reneg]'); if (!b) return; e.stopPropagation();
  const f = G.fighters.find(x => String(x.id) === b.dataset.reneg); if (!f) return;
  if (G.t - (f._rn || -99) < 26) return toastG(`${f.last} won't reopen talks until week ${(f._rn || 0) + 26}.`);
  negOpen(f, 'reneg');
}, true);
function contractTxt(f) { amateurize(f); return f.contract.am ? (f.level === 'youth' ? 'Youth member — no contract' : 'Amateur — unpaid, no contract. Only earns from bare knuckle or PPV once a champion (gym takes 15%)') : `${f.contract.weeks}w left · ${money(f.contract.stip)}/wk · gym takes ${f.contract.cut}%`; }

// ===== PPV: champions headline pay-per-view cards (amateur streams pay pennies, pros pay big) =====
const PPV_PRICE = p => p.lvl === 'amateur' ? 2.99 : p.lvl === 'semipro' || p.lvl === 'bk' ? 4.99 : p.tier === 5 ? 19.99 : p.tier >= 4 ? 14.99 : 9.99;
const PPV_SHARE = { amateur: .8, semipro: .6, bk: .6, pro: .2 }; // the fighter's part of the sales. The gym takes its cut of that
// how often these two have met, and what that does for the sales: people pay to see it settled, but nobody needs a fourth one
const metN = (f, o) => o ? (f.hist || []).filter(h => h.opp === fname(o)).length : 0, metMul = n => n === 1 ? 1.4 : n === 2 ? 1.6 : n > 2 ? 1.2 : 1;
function isChamp(f) { return (f.belts || []).length > 0; }
function ppvEst(f, fi) { // buys on an average night
  const p = fi && promoById(fi.pid), lv = p && p.lvl !== 'bk' ? p.lvl : f.level, n = f.fans || 0; if (!PPV_SHARE[lv]) return 0;
  // people pay to see the man, not the league: a star sells anywhere, a big league only helps a little
  const base = lv === 'amateur' ? 150 + Math.min(n, 2e4) * .12 + Math.max(0, n - 2e4) * .04 : lv === 'semipro' ? 500 + Math.min(n, 1e5) * .16 + Math.max(0, n - 1e5) * .05 : 1500 + (n < 1e5 ? n * .3 : 3e4 * Math.pow(n / 1e5, .62));
  return base * (p && p.tier === 5 ? 1.3 : p && p.tier >= 4 ? 1.15 : 1) * (.75 + Math.min(80, f.hype || 0) / 130);
}
// nobody knows how a card will sell: anything from a third to three times the guess, and now and then a flop, a hit or a night for the history books. Average about 1.
function ppvLuck() {
  const r = R(), z = () => (Math.random() + Math.random() + Math.random() - 1.5) / .5;
  if (r > .985) return { m: rf(3.5, 6), w: pick(['📈 The whole world was watching', '📈 It was on every front page', '📈 The biggest night anyone can remember']) };
  if (r < .12) return { m: rf(.08, .35), w: pick(['📉 A big football match was on', '📉 The stream kept freezing', '📉 Nobody liked the undercard', '📉 Half the country watched a pirate stream']) };
  if (r < .22) return { m: rf(1.8, 3.5), w: pick(['📈 The face-off went viral', '📈 A celebrity posted about it', '📈 The undercard was stacked', '📈 Everybody was talking about it']) };
  return { m: clamp(Math.exp(z() * .55) * .73, .25, 3), w: '' };
}
if (!applyResult._ppv) {
  const _ar2 = applyResult;
  applyResult = function (f, res) {
    const fi = f.fight ? { ...f.fight } : null, champ = isChamp(f), met = fi ? metN(f, getF(fi.opp)) : 0;
    const wait = f && circuit(f) && window.BUSY ? BUSY.part(f) : 1; // nobody pays for the same man every week
    const out = _ar2.apply(this, arguments);
    try {
      const p = fi && promoById(fi.pid);
      if (fi && p && (fi.ppv || fi.sf || fi.title && p.tier >= 4 && fi.pid !== 'own') && fi.type !== 'tourney' && PPV_SHARE[p.lvl]) {
        const win = res.winner === 0, op = getF(fi.opp), grudge = f.rival === fi.opp || (op && op.rival === f.id), fin = res.method && res.method !== 'Decision';
        // buys swing with both fighters' hype, grudges, titles, how it ends, and luck
        const mult = (win ? 1 : .6) * (1 + Math.min(80, (op && op.hype) || 0) / 160) * (grudge ? 1.5 : 1) * (fi.title && !fi.sf ? 1.35 : 1) * (fi.card ? 1.2 : 1) * (fin ? 1.15 : 1) * (fi.sf ? 1.7 : 1) * metMul(met) * (window.SOC && SOC.hot(f) ? 1.25 : 1) * (fi.camp && fi.camp.media === 'trash' ? 1.15 : 1), luck = ppvLuck();
        const buys = Math.max(20, Math.round(ppvEst(f, fi) * mult * luck.m * wait * (1 + cv(f, 't_boxOffice') / 100))), sales = buys * PPV_PRICE(p), tot = Math.round(sales * PPV_SHARE[p.lvl] * (fi.sf ? SF.PPV : 1));
        const cut = Math.round(tot * f.contract.cut / 100 * (G.bk && G.bk.ppv ? 1.2 : 1) * (1 + gc('g_ppv') / 100)); if (f.lastDepth) Object.assign(f.lastDepth, { ppv: cut, buys, sales, ppvw: luck.w }); if (buys > ((G.ppvR || {}).n || 0)) G.ppvR = { n: buys, f: fname(f), t: G.t };
        G.money += cut; if (G.weekFin) G.weekFin.ppv = (G.weekFin.ppv || 0) + cut;
        PACKS.paid(f, tot); f.morale = clamp(f.morale + 4, 0, 100);
        log(`📺 PPV: ${fname(f)} headlined ${p.n}: ${buys.toLocaleString('en-GB')} buys, ${money(sales)} in sales${luck.w ? ` (${luck.w.slice(3)})` : met ? ` (${met === 1 ? 'the rematch' : met === 2 ? 'the third fight' : 'another rematch'} sold ${met < 3 ? 'big' : 'well'})` : grudge ? ' (the grudge match sold big)' : fi.title ? ' (title fight boost)' : ''}, ${f.last} is paid ${money(tot)}, the gym's ${f.contract.cut}%${G.bk && G.bk.ppv ? ' plus a fifth' : ''} is ${money(cut)}.`, 'good');
      }
    } catch (e) { console.error(e); }
    return out;
  };
  applyResult._ppv = 1;
}

// PPV only for some events: champions & top-10 fighters on tier 1+ shows
function ppvMark() {
  for (const o of G.offers || []) {
    if (o._pc || o.type === 'renew' || o.type === 'tourney' || !o.pid) continue; o._pc = 1;
    const f = G.fighters.find(x => x.id === o.fid), p = promoById(o.pid); if (!f || !p || p.tier < 1 || p.lvl === 'bk') continue;
    const r = divRank(f), top = r && r.r > 0 && r.r <= 10, ch = isChamp(f);
    const n = p.lvl === 'youth' ? 0 : metN(f, getF(o.opp)); if (n) o.rematch = true;
    const odds = Math.min(.95, ((o.title || o.defense) && (ch || top) ? .9 : ch ? .45 : top ? .2 : 0) + (n ? .3 : 0)), star = f.level === 'pro' ? clamp(Math.log10(Math.max(1, (f.fans || 0) / 1e5)) * .32, 0, .95) : 0; // rematches get on pay-per-view more often, and so does a famous man in any league
    if (R() < Math.max(odds, star) * (circuit(f) ? .3 : 1)) o.ppv = 1;
  }
}
const _acc = acceptOffer;
acceptOffer = function (oid) { const o = G.offers.find(x => x.id === oid), f = o && G.fighters.find(x => x.id === o.fid); const r = _acc.apply(this, arguments); if (o && f && f.fight && f.fight.opp === o.opp) { if (o.ppv) f.fight.ppv = 1; if (o.card != null) { f.fight.card = o.card; f.fight.cardB = o.cardB; } } return r; };
function ensureRanks() {
  for (const p of PROMOS.filter(p => p.roster)) {
    G.ranks[p.id] = G.ranks[p.id] || {};
    for (const w of WCS) if (!G.ranks[p.id][w.id]) {
      const list = [];
      for (let i = 0; i < 14; i++) { const n = genFighter({ age: ri(22, 35), target: Math.round(p.opp[1] + (i ? 0 : 3) - (p.opp[1] - p.opp[0]) * (i / 13) + gauss() * (i ? 2 : 1)), wc: w.id }); n.level = 'pro'; G.npc[n.id] = n; list.push(n.id); }
      G.ranks[p.id][w.id] = list;
    }
  }
}
if (!advanceWeek._pp) { const _aw2 = advanceWeek; advanceWeek = function () { try { ensureRanks(); } catch (e) { } const o = _aw2.apply(this, arguments); try { ppvMark(); } catch (e) { console.error(e); } return o; }; advanceWeek._pp = 1; }

// "Are you sure?" before turning semi-pro / pro (capture phase, before ui.js handler)
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-promote]'); if (!b || b.dataset.ok) return;
  e.stopPropagation(); e.preventDefault();
  const f = G.fighters.find(x => String(x.id) === b.dataset.promote), c = f && canPromote(f); if (!c || !c.to) return;
  let el = document.getElementById('negm'); if (!el) { negDraw(); el = document.getElementById('negm'); }
  const pro = c.to === 'pro';
  el.className = 'on';
  el.innerHTML = `<div class="ngb"><h3>Turn ${UIH.esc(f.last)} ${pro ? 'PRO' : 'SEMI-PRO'}?</h3><p class="mut">This can't be undone. ${pro ? 'Pro fights pay real purses but the opposition is much tougher' : 'Semi-pro fights pay small purses and the field is tougher'}. He'll start at the bottom of the ${pro ? 'pro' : 'semi-pro'} rankings and will want a paid contract.</p><p>Current: <b>${UIH.esc(divRankLong(f))}</b> · OVR ${ovr(f)}</p><div class="row"><button class="sm" data-pcx="no">Not yet</button><button class="sm pri" data-pcx="yes">Yes, turn ${pro ? 'pro' : 'semi-pro'}</button></div></div>`;
  el.querySelector('[data-pcx=no]').onclick = ev => { ev.stopPropagation(); el.className = ''; el.innerHTML = ''; };
  el.querySelector('[data-pcx=yes]').onclick = ev => { ev.stopPropagation(); el.className = ''; el.innerHTML = ''; promote(f); toastG(`⬆ ${BELT.upTxt(f)}`); rer(); };
}, true);
