// yearbook.js: the end of year report. One page, once a year: money in and out, wins and losses, how much every fighter grew, the awards,
// and a mark out of 10 where 5 is an ordinary year. Old reports stay in Finances.
// G.yb = { t0, m, rep, mem, F: { money by kind }, q: { fighter id: how he started }, f: [fights], h: [finished years] }
window.YEAR = (() => {
  const E = s => UIH.esc(String(s)), pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, yr = t => Math.floor((t - 1) / 52) + 1, AK = ATTRS.map(a => a[0]), AN = Object.fromEntries(ATTRS), meds = f => f.jr ? f.jr.g + f.jr.s + f.jr.b : 0;
  const NAME = { members: 'Memberships', purses: 'Fight purses', sponsors: 'Sponsors', merch: 'Merch and seminars', ppv: 'Pay-per-view', rent: 'Rent', upkeep: 'Equipment upkeep', staff: 'Staff wages', stipends: 'Fighter pay', diets: 'Diets', medical: 'Medical bills', fights: 'Fight costs', loan: 'Loan', signing: 'Signings', bills: 'Utilities', tax: 'Tax', gyms: 'Your other gyms', league: 'Your own league', packs: 'Card packs', other: 'Prizes and deals' };
  const snap = f => ({ n: f.last, o: ovr(f), a: AK.map(k => Math.round(f.a[k])), md: meds(f), t: G.t });
  function fresh() { const h = G.yb ? G.yb.h : [], q = {}; for (const f of G.fighters) q[f.id] = snap(f); G.yb = { t0: G.t, lt: G.t, m: G.money, rep: G.rep, mem: G.members, F: {}, q, f: [], h }; }
  function tally() { // the week is over: every fight is done, every bill is paid
    const b = G.yb; if (b.lt === G.t) return; b.lt = G.t; const w = G.weekFin || {}, l = G.lastWeek || {}; for (const k of new Set([...Object.keys(w), ...Object.keys(l)])) { if (k === 'invest') continue; // a new gym is not a loss
      const x = +w[k] || 0, y = +l[k] || 0, v = Math.abs(x) >= Math.abs(y) ? x : y; if (v) b.F[k] = Math.round((b.F[k] || 0) + v); }
    for (const f of G.fighters) if (!b.q[f.id]) b.q[f.id] = { ...snap(f), j: 1 };
  }
  { const _lr = legacyResult; legacyResult = function (f, res, fi, opp) { try { if (G.yb) G.yb.f.push([f.id, f.last, res.winner === 0 ? 1 : res.winner === 1 ? 0 : 2, res.method, fi.title ? 1 : 0, opp ? opp.last : '', fi.defense ? 1 : 0, (promoById(fi.pid) || {}).tier || 0]); } catch (e) { console.error('year', e); } return _lr.apply(this, arguments); }; }

  // ---------- close the year ----------
  function close() {
    const b = G.yb, F = b.F, y = yr(G.t), inn = Object.values(F).filter(v => v > 0).reduce((s, v) => s + v, 0), out = -Object.values(F).filter(v => v < 0).reduce((s, v) => s + v, 0), p = inn - out, prev = b.h[0], wk = G.t - b.t0;
    const W = b.f.filter(x => x[2] === 1), l = b.f.filter(x => x[2] === 0).length, d = b.f.length - W.length - l, fin = W.filter(x => !/Decision/.test(x[3])).length, tit = W.filter(x => x[4] && !x[6]).length, def = W.filter(x => x[4] && x[6]).length;
    const rows = G.fighters.map(f => { const q = b.q[f.id] || snap(f), dl = AK.map((k, i) => [Math.round(f.a[k]) - q.a[i], k]).sort((a, c) => c[0] - a[0])[0], me = b.f.filter(x => x[0] === f.id); return { i: f.id, n: f.last, a: age(f), o: q.o, e: ovr(f), k: dl[0] > 0 ? [AN[dl[1]], dl[0]] : 0, w: me.filter(x => x[2] === 1).length, l: me.filter(x => x[2] === 0).length, md: meds(f) - (q.md || 0), y: f.level === 'youth' ? 1 : 0, j: q.j || 0 }; }).sort((x, z) => (z.e - z.o) - (x.e - x.o) || z.w - x.w);
    const left = Object.keys(b.q).filter(id => !G.fighters.some(f => String(f.id) === id)).map(id => b.q[id].n), grown = rows.filter(r => r.a < 31), avg = grown.length ? grown.reduce((s, r) => s + r.e - r.o, 0) / grown.length : 0, n = W.length + l;
    const past = b.h.slice(0, 3), usual = past.length ? past.reduce((s, x) => s + x.p, 0) / past.length : 0, up = past.length ? clamp((p - usual) / Math.max(20000, Math.abs(usual)) * 1.1, -.9, .9) : .2, world = W.filter(x => x[4] && x[7] >= 5).length;
    const s = clamp(Math.min(p < 0 ? 6.9 : 10, 4.3 + clamp(p / Math.max(4000, out) * 4, -2.2, 1.1) + up + clamp((W.length - l) / Math.max(8, n) * 2.2, -1.6, 1.3) + (grown.length ? clamp((avg - 3.8) * .3, -.8, .8) : 0) + Math.min(1.4, tit * .35 + def * .15 + world * .4) + clamp((G.members - b.mem) / Math.max(40, b.mem) * .9, -.6, .4)), 1, 10); // 5 is an ordinary year. A great one beats your own last three, and a year with a loss is never great
    const r = { y, wk, p, inn, out, m0: Math.round(b.m), m1: Math.round(G.money), F, w: W.length, l, d, fin, tit, def, md: rows.reduce((a, x) => a + Math.max(0, x.md), 0), rows: rows.slice(0, 12), nf: rows.length, left: left.slice(0, 6), jn: rows.filter(x => x.j).length, mem: [b.mem, G.members], rep: [Math.round(b.rep * 10) / 10, Math.round(G.rep * 10) / 10], s: Math.round(s * 10) / 10, avg: Math.round(avg * 10) / 10, g: grown.length, aw: ((G.awards || [])[0] || {}).year === y ? G.awards[0].aw : [], pr: prev ? [prev.p, prev.w] : 0, best: b.h.length ? [p > Math.max(...b.h.map(x => x.p)) ? 1 : 0, W.length > Math.max(...b.h.map(x => x.w)) ? 1 : 0] : [0, 0] };
    r.tip = tip(r, F); b.h.unshift({ y, p, w: r.w, l, s: r.s, k: r.k, r }); b.h.slice(10).forEach(x => { delete x.r; }); if (b.h.length > 40) b.h.length = 40; return r;
  }
  function tip(r, F) {
    const cost = Object.entries(F).filter(x => x[1] < 0 && x[0] !== 'tax').sort((a, b) => a[1] - b[1])[0], idle = r.rows.filter(x => !x.y && !x.w && !x.l && x.a > 17 && !x.j)[0], c = cost ? NAME[cost[0]].toLowerCase() : 'rent', sh = cost ? Math.round(-cost[1] / Math.max(1, r.out) * 100) : 0;
    const C = c.charAt(0).toUpperCase() + c.slice(1), was = G.yb.h[0] && G.yb.h[0].k, star = r.rows[0], old = G.fighters.filter(f => age(f) > PRIME).sort((a, b) => age(b) - age(a))[0], big = Object.entries(F).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1])[0];
    const all = [ // the first that fits, but never the same advice two years running
      ['loss', r.p < 0, `You lost money. ${C} took ${sh}% of everything you spent, so start there.`],
      ['idle', idle, idle && `${idle.n} did not fight once this year. Find him something, or let him go.`],
      ['rec', r.w + r.l > 3 && r.w < r.l, 'You lost more than you won. Look at the odds before you say yes.'],
      ['full', r.mem[1] >= memberCap() * .95, 'The gym is full. A bigger space would bring in more members.'],
      ['grow', r.g && r.avg < 2, `Your younger fighters gained ${r.avg} on average, which is slow. Better coaches or more rest would help.`],
      ['few', r.w + r.l < 4, 'Only a few fights this year. More fights mean more money and a bigger name.'],
      ['thin', r.nf < 3, r.nf ? `Only ${pl(r.nf, 'fighter')} on the team. One injury and the money stops, so look for another.` : 'Nobody on the team. Sign somebody before you do anything else.'],
      ['old', old, old && `${old.last} is ${age(old)}. Start looking for somebody to take his place.`],
      ['one', big && big[1] > r.inn * .6, big && `${Math.round(big[1] / Math.max(1, r.inn) * 100)}% of your money comes from ${NAME[big[0]].toLowerCase()}. A second source would make you safer.`],
      ['star', star && star.e - star.o > 5, star && `${star.n} is improving fast. Next year is the time to push him.`],
      ['up', r.s >= 7, 'Everything is going up. Aim for a bigger show next year.'],
      ['ok', 1, `Solid work. ${C} is still your biggest bill, at ${sh}% of your costs.`]].filter(x => x[1]);
    const t = all.find(x => x[0] !== was) || all[0]; r.k = t[0]; return t[2];
  }

  // ---------- the page ----------
  const k$ = v => { const a = Math.abs(v), s = v < 0 ? '−' : ''; return a >= 999.5e6 ? `${s}${cur()}${(a / 1e9).toFixed(1).replace('.0', '')}bn` : a >= 1e6 ? `${s}${cur()}${(a / 1e6).toFixed(a >= 1e7 ? 0 : 1)}m` : a >= 1e4 ? `${s}${cur()}${Math.round(a / 1e3)}k` : a >= 1e3 ? `${s}${cur()}${(a / 1e3).toFixed(1).replace('.0', '')}k` : `${s}${cur()}${Math.round(a)}`; };
  const word = s => s < 3 ? 'A bad year' : s < 4.5 ? 'A hard year' : s < 5.8 ? 'An ordinary year' : s < 7 ? 'A good year' : s < 8.5 ? 'A great year' : 'A year to remember';
  const cmp = (a, b, f) => a === b ? 'same as last year' : `${f(Math.abs(a - b))} ${a > b ? 'more' : 'less'} than last year`;
  function html(r, again) {
    const mx = Math.max(1, r.inn, r.out), bar = (n, v, c) => `<div class="yr-b"><span>${n}</span><i><u class="${c}" style="width:${Math.max(2, v / mx * 100)}%"></u></i><b>${k$(v)}</b></div>`, li = Object.entries(r.F).filter(x => Math.abs(x[1]) > 20), inc = li.filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3), exp = li.filter(x => x[1] < 0).sort((a, b) => a[1] - b[1]).slice(0, 3), rest = r.m1 - r.m0 - r.p, n = r.w + r.l;
    const row = ([k, v]) => `<p><span>${k === 'other' ? (v < 0 ? 'Other costs' : 'Prizes and deals') : NAME[k] || k}</span><b class="${v < 0 ? 'neg' : 'pos'}">${k$(v)}</b></p>`, star = b => b ? '<em>Best so far</em>' : '';
    return `<div class="yr"><div class="yr-h"><div><small>Year ${r.y}${r.wk < 50 ? `, last ${r.wk === 1 ? 'week' : wks(r.wk)}` : ''} at ${E(G.gymName)}</small><h2>${word(r.s)}</h2><p>${E(r.tip)}</p></div><div class="yr-s ${r.s >= 5.8 ? 'g' : r.s < 4.5 ? 'b' : ''}"><b>${r.s.toFixed(1)}</b><small>out of 10</small></div></div>
    <div class="yr-g"><section><h3>Money ${star(r.best[0])}</h3><strong class="${r.p < 0 ? 'neg' : 'pos'}">${r.p > 0 ? '+' : ''}${k$(r.p)}</strong><small>${r.p < 0 ? 'loss' : 'profit'}${r.pr ? `, ${cmp(r.p, r.pr[0], k$)}` : ''}</small>${bar('In', r.inn, 'g')}${bar('Out', r.out, 'r')}<div class="yr-l">${inc.map(row).join('')}${exp.map(row).join('')}${Math.abs(rest) > 400 ? `<p><span>${rest < 0 ? 'Upgrades and signings' : 'Loans and extras'}</span><b class="${rest < 0 ? 'neg' : 'pos'}">${k$(rest)}</b></p>` : ''}<p class="t"><span>Cash</span><b>${k$(r.m0)} → ${k$(r.m1)}</b></p></div></section>
    <section><h3>Fights ${star(r.best[1])}</h3><strong>${r.w}-${r.l}${r.d ? `-${r.d}` : ''}</strong><small>${n ? `${Math.round(r.w / n * 100)}% won` : 'no fights'}${r.pr ? `, ${cmp(r.w, r.pr[1], v => pl(v, 'win'))}` : ''}</small><div class="yr-c">${[[r.fin, 'finish', 'es'], [r.tit, 'title', 's'], [r.def, 'defence', 's'], [r.md, 'junior medal', 's']].filter(x => x[0] || x[1] === 'finish' || x[1] === 'title').map(x => `<span><b>${x[0]}</b>${x[1]}${x[0] === 1 ? '' : x[2]}</span>`).join('')}</div><div class="yr-l">${(r.aw || []).slice(0, 4).map(a => `<p class="aw"><span>${E(a.k)}</span><b>${E(a.n)}</b><small>${E(a.d)}</small></p>`).join('')}<p class="t"><span>Members</span><b>${r.mem[0]} → ${r.mem[1]}</b></p><p><span>Reputation</span><b>${r.rep[0]} → ${r.rep[1]}</b></p></div></section>
    <section><h3>Fighters${r.g ? ` <small>${r.avg >= 0 ? '+' : ''}${r.avg} on average</small>` : ''}</h3><div class="yr-f">${r.rows.map(x => { const f = getF(x.i), g = x.e - x.o; return `<div>${f ? UIH.fig(f, 34) : '<i></i>'}<span><b>${E(x.n)}</b><small>${x.y ? (x.md ? pl(x.md, 'medal') : `Junior, ${x.a}`) : x.w + x.l ? `${x.w}-${x.l}` : 'No fights'}${x.k ? `. ${x.k[0]} +${x.k[1]}` : ''}</small></span><em class="${g > 0 ? 'pos' : g < 0 ? 'neg' : ''}">${x.o} → ${x.e}</em></div>`; }).join('') || '<p class="mut">Nobody on the team.</p>'}</div>${r.nf > r.rows.length ? `<small>and ${r.nf - r.rows.length} more</small>` : ''}${r.jn || r.left.length ? `<p class="yr-j">${[r.jn && `${pl(r.jn, 'new face')}`, r.left.length && `Left: ${r.left.map(E).join(', ')}`].filter(Boolean).join('. ')}</p>` : ''}</section></div>
    <div class="row"><span class="mut">${again ? '' : 'You can read this again in Finances.'}</span><span class="sp"></span><button class="pri" id="lgok">${again ? 'Close' : `Start year ${r.y + 1}`}</button></div></div>`;
  }
  function show(y) { const x = G.yb && G.yb.h.find(z => z.y === y); if (!x || !x.r) return; modal(html(x.r, 1)); document.querySelector('#lgok').onclick = () => closeModal(); }
  const list = () => { const h = (G.yb && G.yb.h) || []; return `<div class="card"><h3>Year reports</h3>${h.length ? `<table class="yr-t"><tr><th>Year</th><th>Profit</th><th>Fights</th><th>Mark</th><th></th></tr>${h.map(x => `<tr><td>${x.y}</td><td class="${x.p < 0 ? 'neg' : 'pos'}">${k$(x.p)}</td><td>${x.w}-${x.l}</td><td>${x.s.toFixed(1)}</td><td>${x.r ? `<button class="sm" data-yrep="${x.y}">Read</button>` : ''}</td></tr>`).join('')}</table>` : `<p class="mut">Your first report comes at the end of year ${yr(G.t)}, in ${pl(52 - (G.t - 1) % 52, 'week')}.</p>`}</div>`; };
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-yrep]'); if (!b) return; e.stopPropagation(); show(+b.dataset.yrep); }, true);

  { const _aw = advanceWeek; advanceWeek = function () {
    let r = null; try { if (G && !G.over) { if (!G.yb) fresh(); else { tally(); if (G.t % 52 === 0) { legacyInit(); if (G.yr.fights.length) { yearAwards(); G.events = G.events.filter(e => e.kind !== 'awards'); } if (G.t - G.yb.t0 >= 8) r = close(); fresh(); } } } } catch (e) { console.error('year', e); }
    const out = _aw.apply(this, arguments); try { if (r && !G.over) { G.events.unshift({ type: 'legacy', kind: 'report', year: r.y, pop: 1 }); G.popT = G.t; log(`📊 Year ${r.y}: ${r.p < 0 ? 'a loss' : 'a profit'} of ${money(Math.abs(r.p))}, ${r.w} win${r.w === 1 ? '' : 's'} and ${r.l} loss${r.l === 1 ? '' : 'es'}.`, r.p < 0 ? 'bad' : 'good'); } } catch (e) { console.error('year', e); } return out; }; }
  return { html, show, list, word, close, fresh, tally, of: y => { const x = G.yb && G.yb.h.find(z => z.y === y); return x && x.r; } };
})();
