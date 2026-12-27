// worldcup.js: once a year the eight best gyms in the world meet for one evening. Three rounds, best of three fights in each, and a man who has
// already fought that night is tired. The rest of the world gets a little better every year, and a lot better every time you win.
// G.wc = { g: [7 gyms: { n, c, b strength, m: [4 men] }], l level, w cups won, run in a row, h: [{ y, p, by }], cur: tonight, t0 }
// p: 0 out in the quarter-final, 1 semi-final, 2 lost the final, 3 won it
window.WCUP = (() => {
  const E = s => UIH.esc(String(s)), pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, cl = clamp, $q = s => document.querySelector(s), WK = 40, REP = 90, RD = ['Quarter-final', 'Semi-final', 'Final'], OUT = ['Quarter-final', 'Semi-final', 'Lost the final', 'Won the cup'];
  const LIST = [['Osaka Fight Dojo', 'JPN'], ['Bahia Grappling House', 'BRA'], ['Kazan Combat School', 'RUS'], ['Texas Iron Yard', 'USA'], ['Casa Guadalajara', 'MEX'], ['Lagos Lion House', 'NGA'], ['Perth Pit', 'AUS'], ['Krakow Cage Club', 'POL'], ['Busan Tiger Hall', 'KOR'], ['Auckland Harbour Gym', 'NZL'], ['Stockholm North Wall', 'SWE'], ['Chengdu Sanda School', 'CHN'], ['Dublin Docklands', 'IRL'], ['Manchester Red Brick', 'ENG']];
  const OFF = [6, 4, 2.5, 1, -1, -3, -5], BASE = 84, TOP = 11, MEN = [3, 1, -1, -3], TIRED = 4, W_ = () => G && G.wc, yr = () => Math.floor((G.t - 1) / 52) + 1;
  const ag = m => Math.floor(m.y + (G.t - m.t0) / 52), prize = p => Math.round([15e3, 5e4, 12e4, 4e5][p] * (1 + Math.min(8, W_().w) * .5) / 5e3) * 5e3;

  // ---------- the other seven ----------
  function man(r, c) { const f = genFighter({ age: ri(21, 31), target: Math.round(cl(r, 50, 97)), wc: pick(WCS).id }), n = NAMES[c]; return { id: 'wc' + G.nextId++, first: n ? pick(n.f) : f.first, last: n ? pick(n.l) : f.last, c: n ? c : f.c, look: f.look, wc: f.wc, ty: pick(['r', 'b', 'g']), r, y: age(f), t0: G.t }; }
  function init() {
    if (W_()) return; const l = LIST.slice().sort(() => R() - .5).slice(0, 7), W = G.wc = { g: [], l: 0, w: 0, run: 0, h: [], t0: G.t };
    l.forEach(([n, c], i) => W.g.push({ n, c, b: OFF[i], m: MEN.map(o => man(BASE + OFF[i] + o + rf(-1, 1), c)) }));
  }
  const lvl = () => BASE + W_().l;
  function grow() { // a year goes by: the good get older, new men come in, and everybody follows the champions
    const W = W_(); W.l = Math.min(TOP, W.l + .42); for (const g of W.g) { g.b = cl(g.b + rf(-1.6, 1.6), -6, 7); g.m = g.m.map((m, i) => { const want = lvl() + g.b + MEN[i]; if (ag(m) > 35 || R() < .1) return man(want + rf(-1, 1), g.c); m.r = cl(m.r + (want - m.r) * .6 + rf(-.7, .7), 50, 97); return m; }).sort((a, b) => b.r - a.r); }
  }
  const str = g => g.m.slice(0, 3).reduce((s, m) => s + m.r, 0) / 3;

  // ---------- tonight ----------
  const adult = () => G.fighters.filter(f => f.level !== 'youth' && !f.inj && !(f.susp > 0) && !(f.fight && f.fight.wk <= G.t)).sort((a, b) => now(b) - now(a) || ovr(b) - ovr(a)).slice(0, 6), can = () => G && G.rep >= REP && G.fighters.filter(f => f.level === 'pro').length >= 3, due = () => G.t % 52 === WK;
  const mine = id => G.fighters.find(f => f.id === id), used = id => ((W_() && W_().cur && W_().cur.u) || {})[id] || 0, now = f => Math.max(20, ovr(f) - TIRED * used(f.id));
  function start() {
    init(); if (W_().h.length) grow(); const o = W_().g.map((_, i) => i).sort(() => R() - .5); // the draw
    W_().cur = { y: yr(), rd: 0, op: o, u: {}, tk: 2, won: {}, st: 'draw', s: [null, null, null], n: 0, w: 0, l: 0, res: [], line: [] }; order();
  }
  const foe = () => { const c = W_().cur; return W_().g[c.op[0]]; };
  function order() { const g = foe(); W_().cur.b = g.m.slice(0, 3).map(m => m.id).sort(() => R() - .5); } // the order in which they send their men
  const them = i => foe().m.find(m => m.id === W_().cur.b[i]) || foe().m[i], T = () => GROW.TY, adv = (f, m) => { const a = GROW.typ(f); return GROW.BEATS[a] === m.ty ? 1 : GROW.BEATS[m.ty] === a ? -1 : 0; };
  const odds = (f, m) => { const d = now(f) - m.r + adv(f, m) * 6; return d > 3 ? ['Favourite', 'u'] : d < -3 ? ['Underdog', 'd'] : ['Even', '']; };
  function body(m) { const f = genFighter({ age: cl(ag(m), 18, 40), target: Math.round(m.r), wc: m.wc }), k = { r: ['str', 'pow'], b: ['wre'], g: ['grp'] }; Object.assign(f, { first: m.first, last: m.last, c: m.c, look: { ...m.look }, level: 'pro', temp: true }); if (GROW.typ(f) !== m.ty) { const t = k[GROW.typ(f)], w = k[m.ty], hi = Math.max(...t.map(a => f.a[a])) + 3, lo = Math.min(...w.map(a => f.a[a])); for (const a of w) f.a[a] = Math.min(99, hi); for (const a of t) f.a[a] = Math.max(20, lo); } fitOvr(f, m.r); return f; }
  const ed = n => { const o = {}; if (n) for (const k of ['str', 'pow', 'wre', 'grp', 'def', 'car', 'spd']) o[k] = n; return o; };
  function opts(f, m, o, talk) { const v = adv(f, m); return { rounds: 3, plans: [autoPlan(f), autoPlan(o)], mine: [true, false], edge: [ed(Math.max(0, v) * 6 + (talk ? 5 : 0) - TIRED * used(f.id)), ed(Math.max(0, -v) * 6)], _sg: 1 }; }
  function settle(f, r) { // one fight is over
    const c = W_().cur, w = r.winner === 0 || (r.winner === -1 && R() < .5); c.res[c.n] = { w: w ? 1 : 0, f: f.id, n: f.last, o: them(c.n).last, t: r.method === 'Decision' ? 'Decision' : `${r.method}, round ${r.round}` }; if (w) { c.w++; c.won[f.id] = (c.won[f.id] || 0) + 1; } else c.l++;
    c.u[f.id] = (c.u[f.id] || 0) + 1; f.fatigue = cl((f.fatigue || 0) + 9, 0, 100); f.xp2 = (f.xp2 || 0) + (w ? 2 : 1); f.morale = cl(f.morale + (w ? 5 : -4), 0, 100); c.n++; if (c.w > 1 || c.l > 1) c.st = 'over'; save();
  }
  function bout(talk) { const c = W_().cur, f = mine(c.s[c.n]), m = them(c.n), o = body(m), sv = f.fight; f.fight = null; let r; try { r = simFight(f, o, opts(f, m, o, talk)); } finally { f.fight = sv; delete f._sgNote; } if (talk) c.tk--; settle(f, r); try { r.winner === 0 ? R3D.sfx.roar() : R3D.sfx.bell && R3D.sfx.bell(); } catch (e) { } }
  function corner(then) { // one all in the final: you take the last corner yourself
    const c = W_().cur, f = mine(c.s[c.n]), m = them(c.n), o = body(m), sv = f.fight; f.fight = null; KEEP.play(f, o, 'World Gym Cup, the last fight', { ...opts(f, m, o, 0), title: true }, r => { f.fight = sv; delete f._sgNote; settle(f, r); then(); });
  }
  // the other games of the round, and who is left
  function others() { const c = W_().cur, L = c.op.slice(1), next = []; for (let i = 0; i + 1 < L.length + 1; i += 2) { const a = L[i], b = L[i + 1]; if (b == null) { if (a != null) next.push(a); continue; } const A = W_().g[a], B = W_().g[b], p = 1 / (1 + Math.exp(-(str(A) - str(B)) / 4)), w = R() < p; next.push(w ? a : b); c.line.push([w ? A.n : B.n, w ? B.n : A.n, c.rd]); } return next; }
  function advance() { const c = W_().cur, nx = others(); c.rd++; c.op = nx; Object.assign(c, { st: 'pick', s: [null, null, null], n: 0, w: 0, l: 0, res: [] }); order(); save(); }
  function pay(p) { // the evening is over: money, fans, a place in the book
    const W = W_(), c = W.cur, cash = prize(p), by = p < 3 ? foe().n : ''; G.money += cash; for (const F of [G.weekFin]) if (F) F.other = (F.other || 0) + cash; W.h.push({ y: c.y, p, by }); if (p === 3) { W.w++; W.run++; W.l = Math.min(TOP, W.l + 1.2); if (window.HOOK) HOOK.give(10); G.rep = cl(G.rep + 2, 0, 100); if (G.lg) G.lg.f = Math.round(G.lg.f * 1.05); } else W.run = 0;
    for (const id in c.won) { const f = G.fighters.find(z => String(z.id) === id); if (f) { f.fans = Math.round((f.fans || 0) * (1 + .03 * c.won[id]) + 1500 * c.won[id]); f.hype = cl((f.hype || 0) + 3 * c.won[id], 0, 100); if (p === 3) f.wcw = (f.wcw || 0) + 1; } } for (const f of G.fighters) f.morale = cl(f.morale + [-2, 2, 4, 12][p], 0, 100);
    log(p === 3 ? `🌍 ${G.gymName} win the World Gym Cup${W.w > 1 ? `, for the ${ord(W.w)} time` : ''}. +${money(cash)}.` : `🌍 World Gym Cup: ${G.gymName} go out in the ${RD[p].toLowerCase()} against ${by}. +${money(cash)}.`, p === 3 ? 'good' : 'info'); W.cur = null; save(); return { p, cash, by, w: W.w, run: W.run };
  }
  const ord = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');

  // ---------- the best three, worked out: used by "Pick for me" and by the assistant ----------
  const ch = (f, m) => 1 / (1 + Math.exp(-(now(f) - m.r + adv(f, m) * 6) / 6));
  function best() { const P = adult(), c = W_().cur, B = [0, 1, 2].map(them); let b = null, s = -9; for (const x of P) for (const y of P) for (const z of P) { if (x === y || y === z || x === z) continue; const p = [ch(x, B[0]), ch(y, B[1]), ch(z, B[2])], v = p[0] * p[1] + p[0] * p[2] + p[1] * p[2] - 2 * p[0] * p[1] * p[2]; if (v > s) { s = v; b = [x, y, z]; } } if (b) c.s = b.map(f => f.id); return s; }
  function auto() { if (!W_() || !W_().cur || W_().cur.y !== yr()) start(); const c = W_().cur; for (;;) { if (c.st === 'draw') c.st = 'pick'; if (c.st === 'pick') { if (adult().length < 3) return pay(c.rd); if (c.s.some(x => x == null)) best(); c.st = 'on'; } while (c.st === 'on') bout(c.tk > 0 && c.n === 1 ? 1 : 0); if (c.l > 1) return pay(c.rd); if (c.rd === 2) return pay(3); advance(); } }

  // ---------- the screens ----------
  const cv = (id, s) => `<canvas data-fig="${id}" width="${s * 2}" height="${s * 2}" style="width:${s}px;height:${s}px"></canvas>`, stars = g => { const t = [...W_().g].sort((a, b) => str(b) - str(a)).indexOf(g); return ['Favourites', 'Very strong', 'Strong', 'Strong', 'Dangerous', 'Outsiders', 'Outsiders'][t]; };
  const head = (t, s, r = '') => `<div class="gh wch"><div><small>🏆 World Gym Cup, year ${W_().cur.y}</small><h2>${t}</h2></div><div class="nsc">${r || s}</div></div>`;
  function drawH() {
    const c = W_().cur, o = c.op, G1 = [[null, o[0]], [o[1], o[2]], [o[3], o[4]], [o[5], o[6]]], L = W_().h.slice(-1)[0], side = i => i == null ? `<b class="me">${E(G.gymName)}</b><small>${E(COUNTRY_N[G.country] || 'You')}</small>` : `<b>${E(W_().g[i].n)}</b><small>${E(COUNTRY_N[W_().g[i].c] || '')} · ${stars(W_().g[i])}</small>`;
    return `<div class="gwrap night wcup">${head('Eight gyms, one evening', '', W_().w ? `${pl(W_().w, 'cup')} won` : 'Win three rounds')}<div class="wcd">${G1.map(([a, b]) => `<div class="${a == null ? 'my' : ''}"><span>${side(a)}</span><i>v</i><span>${side(b)}</span></div>`).join('')}</div><p class="mut wcp">Three fights in each round, and two wins take it. A man who has fought tonight loses ${TIRED} points for the next one, so do not use everybody at once.${L && L.p < 3 ? ` Last year ${E(L.by)} sent you home.` : L ? ' You are the champions. Everybody here has trained for you.' : ''}</p><div class="row"><button id="wca">Send the assistant</button><span class="sp"></span><button class="pri" id="wcg">Pick your team</button></div></div>`;
  }
  function pickH() {
    const c = W_().cur, g = foe(), P = adult(), on = c.st === 'on', dn = c.s.every(x => x != null), last = on && c.rd === 2 && c.n === 2;
    const row = i => { const m = them(i), f = c.s[i] != null && mine(c.s[i]), r = c.res[i], k = f && !r && odds(f, m), v = f && adv(f, m), cur = on && i === c.n; return `<div class="nrow ${r ? (r.w ? 'won' : 'lost') : cur ? 'cur' : ''}"><div class="nm" ${!on && f ? `data-wx="${i}"` : ''}>${f ? `${cv(f.id, 36)}<span><b>${E(f.last)}</b><small>${T()[GROW.typ(f)][0]} ${r ? ovr(f) : now(f)}${!r && used(f.id) ? ' tired' : ''}</small></span>` : `<b class="mut">${c.s.findIndex(x => x == null) === i ? 'Tap a fighter' : ''}</b>`}</div><div class="nv">${r ? `<b>${r.w ? 'WIN' : 'LOSS'}</b><small>${E(r.t)}</small>` : k ? `<b class="${k[1]}">${k[0]}</b><small>${v > 0 ? 'His style beats this one' : v < 0 ? 'Bad style for him' : ''}</small>` : '<b class="mut">v</b>'}</div><div class="nm o"><span><b>${E(m.last)}</b><small>${Math.round(m.r)} ${T()[m.ty][0]} ${T()[m.ty][1]}</small></span>${cv(m.id, 36)}</div></div>`; };
    return `<div class="gwrap night wcup">${head(`${RD[c.rd]}: ${E(g.n)}`, '', on ? `${c.w} – ${c.l}` : `Round ${c.rd + 1} of 3`)}${[0, 1, 2].map(row).join('')}${on ? '' : `<div class="npk">${P.map(f => `<button data-wp="${f.id}" ${c.s.includes(f.id) ? 'disabled' : ''}>${T()[GROW.typ(f)][0]} <b>${E(f.last)}</b> ${now(f)}${used(f.id) ? '<em>tired</em>' : ''}</button>`).join('')}</div>`}<div class="row"><span class="mut nrul">${on ? (last ? 'One all in the final. This one is yours to call.' : '') : '👊 striker beats 🐍 grappler beats 🤼 wrestler beats 👊'}</span><span class="sp"></span>${on ? (last ? '<button class="gold" id="wcl">Take the corner</button>' : `<button id="wct" ${c.tk ? '' : 'disabled'}>📣 Team talk, then fight (${c.tk} left)</button><button class="pri" id="wcf">Fight ${c.n + 1}</button>`) : `<button id="wcb">Pick for me</button><button class="pri" id="wcs" ${dn ? '' : 'disabled'}>Start</button>`}</div></div>`;
  }
  function overH() {
    const c = W_().cur, w = c.w > 1, nx = c.rd < 2, L = c.res.map(r => `<p class="wcr ${r.w ? 'g' : 'b'}"><b>${E(r.n)}</b> ${r.w ? 'beat' : 'lost to'} <b>${E(r.o)}</b><small>${E(r.t)}</small></p>`).join('');
    return `<div class="gwrap wcup">${head(w ? (nx ? `You are in the ${RD[c.rd + 1].toLowerCase()}` : 'Champions of the world') : `${E(foe().n)} win`, '', `${c.w} – ${c.l}`)}${L}${w && nx ? `<p class="mut wcp">Tired tonight: ${Object.keys(c.u).map(id => { const f = G.fighters.find(z => String(z.id) === id); return f ? `${E(f.last)} −${TIRED * c.u[id]}` : ''; }).filter(Boolean).join(', ')}. Everybody else is fresh.</p>` : ''}<div class="row"><span class="sp"></span><button class="${w && !nx ? 'gold' : 'pri'}" id="wcn">${w ? (nx ? `On to the ${RD[c.rd + 1].toLowerCase()}` : 'Lift the cup') : 'Go home'}</button></div></div>`;
  }
  function endH(r) {
    return `<div class="celeb wce ${r.p === 3 ? 'w' : ''}"><div class="cb">${['🏁', '🥉', '🥈', '🏆'][r.p]}</div><h2>${r.p === 3 ? 'World Gym Cup' : r.p === 2 ? 'So close' : `Out in the ${RD[r.p].toLowerCase()}`}</h2><p class="mut">${r.p === 3 ? `${E(G.gymName)} are the best gym in the world. ${r.run > 1 ? `${pl(r.run, 'year')} in a row. ` : ''}From tomorrow, the other seven train to beat you.` : `${E(r.by)} were better tonight. They will be back next year, and so will you.`}</p><p><span class="chip g">+${money(r.cash)}</span>${r.p === 3 ? ` <span class="chip y">Cup number ${r.w}</span> <span class="chip">+10 founder points</span>${G.lg ? ' <span class="chip">5% more league followers</span>' : ''}` : ''}</p><button class="pri" id="wce">Continue</button></div>`;
  }
  function show(then) {
    if (!W_() || !W_().cur || W_().cur.y !== yr()) start(); const c = W_().cur, modal = h => { window.modal(h); const d = $q('#modal .dlg'); if (d) d.classList.add('wcdlg'); if (window.INBOX) INBOX.deco(); }, on = (s, fn) => { const x = $q(s); if (x) x.onclick = ev => { ev.stopPropagation(); fn(); }; }, again = () => show(then);
    const end = r => { modal(endH(r)); try { if (r.p === 3) { R3D.sfx.roar(); KEEP.buzz([40, 50, 40, 50, 160]); } } catch (e) { } on('#wce', () => { if (G.events[0] && G.events[0].type === 'cup') G.events.shift(); save(); closeModal(); UIH.render(); then(); }); };
    if (c.st !== 'over' && adult().length < 3) { log('🌍 World Gym Cup: you do not have three healthy fighters, so you stay at home this year.', 'bad'); toast('Not enough healthy fighters for the World Gym Cup'); W_().cur = null; if (G.events[0] && G.events[0].type === 'cup') G.events.shift(); save(); closeModal(); return then(); }
    if (c.st === 'draw') { modal(drawH()); on('#wca', () => end(auto())); on('#wcg', () => { c.st = 'pick'; if (window.INBOX) INBOX.lock(); again(); }); return; }
    if (c.st === 'over') { modal(overH()); if (window.INBOX) INBOX.lock(); on('#wcn', () => { if (c.w < 2) return end(pay(c.rd)); if (c.rd === 2) return end(pay(3)); advance(); again(); }); return; }
    c.s = c.s.map((id, i) => id != null && (c.res[i] || adult().some(f => f.id === id)) ? id : null); modal(pickH()); if (window.INBOX) INBOX.lock();
    document.querySelectorAll('[data-wp]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const i = c.s.findIndex(x => x == null); if (i < 0) return; const f = adult().find(z => String(z.id) === b.dataset.wp); if (f) c.s[i] = f.id; again(); }); document.querySelectorAll('[data-wx]').forEach(b => b.onclick = ev => { ev.stopPropagation(); c.s[+b.dataset.wx] = null; again(); });
    on('#wcb', () => { best(); again(); }); on('#wcs', () => { c.st = 'on'; save(); again(); }); on('#wcf', () => { bout(0); again(); }); on('#wct', () => { if (!c.tk) return; bout(1); again(); }); on('#wcl', () => corner(again));
  }

  // ---------- where it lives ----------
  function week() {
    if (G.over || G.picks || !can()) return; const w = G.t % 52; if (w === WK - 4) { init(); log(`🌍 The World Gym Cup is in four weeks. Eight gyms, three rounds. Keep three or more good men fresh for week ${WK}.`, 'info'); if (window.HOOK) HOOK.banner('🏆', 'World Gym Cup in 4 weeks', 'Keep your best men fresh'); }
    if (due() && !(G.events || []).some(e => e.type === 'cup') && !(G.box || []).some(m => m.e.type === 'cup') && !(W_() && W_().h.some(h => h.y === yr())) && adult().length >= 3) (G.events = G.events || []).push({ type: 'cup' });
  }
  const soon = () => { const w = G.t % 52; return can() && w >= WK - 4 && w < WK ? WK - w : 0; };
  const card = () => { const W = W_(); if (!W && !can()) return `<div class="card wck"><h3>🏆 World Gym Cup</h3><p class="mut">Every year in week ${WK} the eight best gyms in the world meet for one evening. You are invited from ${REP} reputation, with three pros.</p></div>`; const w = G.t % 52, n = (WK - w + 52) % 52; return `<div class="card wck"><h3>🏆 World Gym Cup <small class="mut">${W && W.w ? `${pl(W.w, 'cup')} won` : 'not won yet'}</small></h3><p class="mut">${W && W.h.length ? '' : 'The eight best gyms in the world meet for one evening. Three rounds, three fights in each. '}${n ? `Next one in ${pl(n, 'week')}.` : 'This week.'}${W && W.w ? ' Every cup you win makes the other seven better.' : ''}</p>${W && W.h.length ? `<div class="wcy">${W.h.slice(-10).map(h => `<span class="${h.p === 3 ? 'w' : ''}"><b>${h.p === 3 ? '🏆' : `Year ${h.y}`}</b><small>${h.p === 3 ? `Year ${h.y}` : OUT[h.p]}</small></span>`).join('')}</div>` : ''}</div>`; };
  const star = id => { const W = W_(); if (!W || !/^wc/.test(String(id))) return null; for (const g of W.g) for (const m of g.m) if (m.id === id) return m; return null; };
  { const _aw = advanceWeek; advanceWeek = function () { const t = G.t, out = _aw.apply(this, arguments); try { if (G.t !== t) week(); } catch (e) { console.error('cup', e); } return out; }; }
  if (window.HOOK) { const _r = HOOK.hqRows; HOOK.hqRows = () => { const n = soon(); return (n ? `<div class="hq-u goal" data-sheet="trophies"><span class="ui">🏆</span><span class="ut"><b>World Gym Cup in ${pl(n, 'week')}</b></span><span class="ua">Rest your best</span></div>` : '') + _r(); }; }
  if (typeof GOALS !== 'undefined') GOALS.push({ id: 'wc1', n: 'Win the World Gym Cup', c: () => (G.wc && G.wc.w || 0) >= 1, cash: 3e5, rep: 3 }, { id: 'wc3', n: 'Win the World Gym Cup 3 times', p: () => [(G.wc && G.wc.w) || 0, 3], c: () => (G.wc && G.wc.w || 0) >= 3, cash: 1e6, rep: 3 }, { id: 'wcr', n: 'Win the World Gym Cup two years in a row', c: () => (G.wc && G.wc.run || 0) >= 2, cash: 1.5e6, rep: 3 }, { id: 'wc7', n: 'Win the World Gym Cup 7 times', p: () => [(G.wc && G.wc.w) || 0, 7], c: () => (G.wc && G.wc.w || 0) >= 7, cash: 5e6, rep: 3 });
  return { event: (e, then) => show(then), auto, card, star, soon, can, init, due, WK, best, now, str, _: { start, bout, advance, pay } };
})();
