// findleague.js: "Find a league". A list of every fighting league. Pros negotiate a contract there (how many fights, how much money),
// amateurs and semi-pros ask for a place on the next show. Opened from Offers, Rankings and a fighter's own page.
// f._lgn = { league id: week of the last talks }; they talk again after WAIT weeks
window.FINDL = (() => {
  const E = s => UIH.esc(String(s)), WAIT = 4, ASK = [['Their price', 0, 0], ['+15%', .15, .25], ['+30%', .3, .48], ['+50%', .5, .75]], mine = id => G.fighters.find(f => String(f.id) === String(id));
  const ord = { amateur: 0, semipro: 1, pro: 2 }, all = () => PROMOS.filter(p => p.lvl in ord), pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, rd = v => v >= 1000 ? Math.round(v / 100) * 100 : Math.round(v / 50) * 50;
  let cur = null;
  const same = (f, p) => !!f.promo && f.promo.id === p.id, isC = f => { const p = f.promo && promoById(f.promo.id); return !!p && p.roster && BELT.champ(p, f.wc) === f; };
  const streak = f => { let n = 0; for (const h of f.hist || []) { if (h.res !== 'W') break; n++; } return n; };
  // what they would pay without any haggling: as in contractOffer, with his agent's work already in it
  const terms = (f, p, m) => { const z = price(f, p), q = v => rd(v * m), top = (v, b) => Math.min(q(v), Math.max(b * 6, v)); return { show: top(z.show, p.show), win: top(z.win, p.win) }; }; // a new deal in the same league cannot climb for ever
  function price(f, p) { const h = 1 + f.hype / 60 + Math.max(0, ovr(f) - p.opp[0]) / 40, a = window.agOf && agOf(f), P = same(f, p) ? f.promo : null, C = DEALS.cur(f, p), v = (x, y, c) => Math.max(rd(x * h * (a ? a.con : 1)), P ? y : 0, C && !DEALS.poor(f, p) ? DEALS.floor(c || 0) : 0); return { show: v(p.show, P && P.show, C && C.show), win: v(p.win, P && P.win, C && C.win) }; }
  function odds(f, p, n, k) { const x = (ovr(f) - p.opp[0]) / (p.opp[1] - p.opp[0]), l = (f.hist || [])[0]; return clamp(.3 + x * .5 + Math.min(100, f.hype) / 350 + Math.min(5, streak(f)) * .025 - (l && l.res === 'L' ? .08 : 0) + (window.agOdds ? agOdds(f) : 0) + (same(f, p) ? .15 : 0) - ASK[k][2] - (n > 4 ? .06 : 0), .03, .94); }
  // why not, in a few words. Empty: they will talk
  function why(f, p) {
    if (f.level !== p.lvl) return ord[f.level] > ord[p.lvl] ? 'He has outgrown it' : `For ${p.lvl === 'pro' ? 'pros' : 'semi-pros'}`;
    if (!same(f, p) && p.req && !p.req(f)) return `Needs ${p.reqT}`;
    if (p.lvl !== 'pro') { const w = (f._co || -99) + 1 - G.t, r = (f.lastFight || -99) + restWk(f) - G.t; return f.inj ? 'Injured' : f.fight ? 'Already booked' : f.susp > 0 ? 'Suspended' : r > 0 ? `Resting, ${pl(r, 'week')}` : w > 0 ? 'Ask again next week' : ''; }
    const P = f.promo, q = P && promoById(P.id); if (P && q && q.roster) { const wk = P.end == null ? 99 : P.end - G.t; if (same(f, p) ? P.fightsLeft > 2 && wk > 20 : P.fightsLeft > 1 && wk > 12) return same(f, p) ? `${pl(P.fightsLeft, 'fight')} left` : 'Under contract'; }
    if (DEALS.poor(f, p)) return 'Cannot pay him';
    if (G.offers.some(o => o.type === 'contract' && o.fid === f.id && o.pid === p.id && !(o.keep && !o.neg))) return 'Offer on the table';
    if (f.fight && !same(f, p)) return 'After his fight'; const w = ((f._lgn || {})[p.id] || -99) + WAIT - G.t; return w > 0 ? `Ask again in ${pl(w, 'week')}` : '';
  }
  function dress() { const d = document.querySelector('#modal .dlg'); if (!d) return; d.style.animation = 'none'; d.style.opacity = '1'; d.querySelectorAll('.mfew,.mx:not([data-cox])').forEach(x => x.remove()); }
  function champT(f, p) { const c = p.roster ? BELT.champ(p, f.wc) : p.belt && pChamp(p, f.wc); return c ? c === f ? 'He is champion here' : `Champion: ${E(c.last)}, about ${G.fighters.includes(c) ? ovr(c) : Math.round(ovr(c) / 5) * 5}` : p.roster ? 'No champion right now' : p.belt ? 'Nobody holds the belt yet' : 'No belt here'; }
  function open(f) {
    if (!f || !(f.level in ord)) return; if (typeof ensureRanks === 'function') ensureRanks(); const P = f.promo && promoById(f.promo.id), pro = f.level === 'pro';
    const L = all().sort((a, b) => (b.lvl === f.level) - (a.lvl === f.level) || (a.lvl === f.level ? same(f, b) - same(f, a) || b.opp[1] - a.opp[1] : ord[a.lvl] - ord[b.lvl] || a.opp[1] - b.opp[1])).filter(p => ord[p.lvl] >= ord[f.level]);
    const rows = L.map(p => { const w = why(f, p), z = p.lvl === 'pro' ? price(f, p) : null, o = Math.round((p.lvl === 'pro' ? odds(f, p, 3, 0) : .92) * 100), on = p.lvl === f.level;
      return `<div class="cor flr${same(f, p) ? ' c' : ''}${on ? '' : ' flx'}" style="--c:${p.col}"><img class="flb" src="${beltImg(p)}" alt=""><div data-flv="${p.id}"><b>${E(p.n)}</b><span>Rated ${p.opp[0]} to ${p.opp[1]}${on && z ? ` · about ${money(z.show)} + ${money(z.win)}` : p.show ? ` · from ${money(p.show)} + ${money(p.win)}` : ' · no pay'}</span><span>${on ? same(f, p) ? `His league, ${DEALS.left(f)}` : champT(f, p) : p.reqT ? `Needs ${p.reqT}` : ''}</span></div><em class="${w ? '' : o >= 60 ? 'g' : o >= 35 ? 'y' : 'r'}">${w ? '' : o + '%'}</em><button class="sm${w ? '' : ' gold'}" data-flt="${f.id}|${p.id}" ${w ? 'disabled' : ''}>${w || (pro ? same(f, p) ? 'New deal' : 'Negotiate' : 'Ask for a fight')}</button></div>`; }).join('');
    CO.show(`Leagues for ${E(f.last)}`, `${ovr(f)} overall, ${rec(pro ? f.rec.pro : allRec(f))}. ${pro ? P && P.roster ? `Signed with ${E(P.n)} for ${money(f.promo.show)} + ${money(f.promo.win)}. From his last fight there, other leagues can offer about the same or more.` : 'No contract right now. Pick a league and talk money.' : 'Pick a show and ask for a place on it.'} Tap a league to see its fighters.`, rows); dress();
  }
  function pickF() {
    const fs = G.fighters.filter(f => f.level in ord).sort((a, b) => (b.level === 'pro' && !b.promo) - (a.level === 'pro' && !a.promo) || ord[b.level] - ord[a.level] || ovr(b) - ovr(a)); if (fs.length === 1) return open(fs[0]); if (!fs.length) return toast('Nobody is old enough. Juniors join a league at 16');
    CO.show('Find a league', 'Who are you talking for?', fs.map((f, i) => { const p = f.promo && promoById(f.promo.id); return CO.row(f, f.level === 'pro' ? 'Pro' : f.level === 'semipro' ? 'Semi' : 'Am', p && p.roster ? `${E(p.n)}, ${DEALS.left(f)}` : f.level === 'pro' ? 'No league' : 'Fights show by show', `<button class="sm${f.level === 'pro' && !p ? ' gold' : ''}" data-flo="${f.id}">Leagues</button>`, i); }).join('')); dress();
  }
  function talk() { // the table: fights and money, with the chance they say yes
    const { f, p, n, k } = cur, z = terms(f, p, 1 + ASK[k][1]), o = Math.round(odds(f, p, n, k) * 100), chip = (a, v, on, t) => `<button class="flc ${on ? 'on' : ''}" data-fls="${a}${v}">${t}</button>`;
    modal(`<h2>${E(p.n)}</h2><p>They sign fighters rated ${p.opp[0]} to ${p.opp[1]}. ${E(f.last)} is ${ovr(f)}${streak(f) > 1 ? ` and has won ${streak(f)} in a row` : ''}.${DEALS.cur(f, p) ? ` He is on ${money(f.promo.show)} + ${money(f.promo.win)} now.` : ''}${isC(f) && !same(f, p) ? ' <b class="flw">If he signs, he gives up his belt.</b>' : ''}</p>
      <div class="flk"><span>Fights</span><div>${[2, 3, 4, 5, 6].map(v => chip('n', v, v === n, v)).join('')}</div><span>Pay</span><div>${ASK.map((a, i) => chip('k', i, i === k, a[0])).join('')}</div></div>
      <div class="flq"><div><b>${money(z.show)}</b><small>to show</small></div><div><b>${money(z.win)}</b><small>extra to win</small></div><div class="${o >= 60 ? 'g' : o >= 35 ? 'y' : 'r'}"><b>${o}%</b><small>they say yes</small></div></div>
      <div class="byeb"><button data-flo="${f.id}">Back</button><button class="pri" data-fld>Make the offer</button></div>`); dress();
  }
  function put(f, p, n, m) { const z = terms(f, p, m), a = window.agOf && agOf(f), o = { id: 'o' + G.nextId++, type: 'contract', fid: f.id, pid: p.id, fights: n, show: z.show, win: z.win, exp: 4, neg: 1, _ag: 1 }; if (a) o.agent = a.k; if (same(f, p) && isC(f)) o.keep = 1; G.offers = G.offers.filter(x => !(x.type === 'contract' && x.fid === f.id && x.pid === p.id)); G.offers.push(o); return o; }
  function deal() {
    const { f, p, n, k } = cur; if (why(f, p)) return open(f); const r = Math.random(), od = odds(f, p, n, k), yes = r < od, half = !yes && k && r < od + .25; (f._lgn = f._lgn || {})[p.id] = G.t;
    if (!yes && !half) { log(`🙅 ${p.n} turn down ${fname(f)}.`, 'info'); save(); UIH.render();
      modal(`<h2>They say no</h2><p>${E(p.n)} ${k > 1 ? `will not pay that. Ask for less next time.` : ovr(f) < p.opp[0] + 4 ? `want somebody better. ${E(f.last)} is ${ovr(f)}, and most of their fighters are above that.` : `have no room at ${E(wcById(f.wc).name).toLowerCase()} right now.`} You can ask again in ${WAIT} weeks.</p><div class="byeb"><button data-cox="1">Close</button><button class="pri" data-flo="${f.id}">Other leagues</button></div>`); return dress(); }
    const o = put(f, p, n, 1 + (half ? ASK[k][1] / 2 : ASK[k][1])); log(`📄 ${p.n} ${half ? 'make a counter-offer to' : 'agree terms with'} ${fname(f)}: ${n} fights, ${money(o.show)} + ${money(o.win)}.`, 'good'); save(); UIH.render();
    modal(`<h2>${half ? 'They meet you halfway' : 'They say yes'}</h2><div class="bye1">${UIH.fig(f, 96)}<div><p>${E(p.n)} ${half ? 'will not pay all of it, but they want him.' : 'want him.'} ${pl(n, 'fight')}, <b>${money(o.show)}</b> to show and <b>${money(o.win)}</b> extra to win.${isC(f) && !same(f, p) ? ' <b class="flw">He gives up his belt.</b>' : ''}</p></div></div><div class="byeb"><button data-fll>Decide later</button><button class="pri" data-fly="${o.id}">Sign</button></div>`); dress();
  }
  function ask(f, p) { // amateurs and semi-pros: a place on the next show
    f._co = G.t; const n0 = G.offers.length; if (Math.random() < .92) fightOffer(f, p); const o = G.offers[n0]; save(); closeModal(); toast(o ? `${p.n} have a fight for ${f.last}. It is in Offers` : `${p.n} are full this week. Ask again next week`); UIH.render();
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-flf],[data-flo],[data-flt],[data-fls],[data-fld],[data-fly],[data-fll],[data-flv]'); if (!b || b.disabled) return; e.stopPropagation(); e.preventDefault(); const d = b.dataset;
    if ('flf' in d) return pickF(); if (d.flo) return open(mine(d.flo));
    if (d.flv) { const f = e.target.closest('.flr').querySelector('[data-flt]').dataset.flt.split('|')[0]; closeModal(); return UIH.league(d.flv, (mine(f) || {}).wc); }
    if (d.flt) { const [i, q] = d.flt.split('|'), f = mine(i), p = promoById(q); if (!f || why(f, p)) return; if (p.lvl !== 'pro') return ask(f, p); cur = { f, p, n: 3, k: 0 }; return talk(); }
    if (d.fls) { cur[d.fls[0]] = +d.fls.slice(1); return talk(); } if ('fld' in d) return deal();
    if ('fll' in d) { closeModal(); toast('The offer stays open for 4 weeks'); return UIH.render(); }
    if (d.fly) { const o = G.offers.find(x => x.id === d.fly), f = o && mine(o.fid), p = o && promoById(o.pid); closeModal(); if (!o) return; acceptOffer(o.id); save(); UIH.render(); toast(f.promo && f.promo.id === p.id ? `${f.last} signs with ${p.n}` : 'He can sign after his fight. The offer is in Offers'); }
  }, true);
  return { pickF, open, why, odds, price };
})();
