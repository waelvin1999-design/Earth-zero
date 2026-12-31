// packs.js: card packs. Perks, traits and gym perks only come from here, nobody is born with one and there is no other way to get one.
// Nine packs: a perk pack, a trait pack and a gym pack, each in level 1, 2 and 3. One card comes out, and its level is the level on the pack. They are bought with the gym's money, never with real money.
// G.cd = { p: unopened packs [perk 1, 2, 3, trait 1, 2, 3, gym 1, 2, 3], o: { card: how many }, s: { card: how often found } album, g: the cards that hang in the gym, r: the last five found, n: opened, b: [weeks in which a level 1, 2, 3 pack was bought], e: top yearly pay, see ref() }
// f.cards = up to three card ids. sync() works out f.cl (level of each perk and trait, read by cv() in data.js), f.perks, f.traits and f.tt from it
window.PACKS = (() => {
  const E = s => UIH.esc(String(s)), cl = clamp, SLOTS = 3, GSLOTS = 5, KN = ['Perk', 'Trait', 'Gym perk'], KS = ['Perk', 'Trait', 'Gym'], pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  // ================= the cards =================
  const C = {}, ALL = [], BASE = []; // id = base + level: heavyHands2, t_quick1, s_sniper3, g_rent1
  // how rare each card is, the same for its three levels. The more a card is worth, the rarer it is. What is not on these lists is common
  const RN = ['Common', 'Rare', 'Epic', 'Legendary'], RP = [55, 28, 13, 4]; // % chance per pack
  const RAR = {}; [`ironBody safeIn wallStall elbShield fence survivor dirtyBox scrambler lateThunder position legs jab skin straight feint subHunter slam busy
    t_veteran t_awkward t_reach s_sprawl t_steady t_economic t_roll t_lion s_marathon t_bjj t_quick t_late t_happy t_sponge t_hardWay t_showman t_brand t_camera t_durable t_sleeper
    g_rent g_wage g_strike g_wrest g_condi g_brain g_boss g_scout g_talk g_spons g_packs g_mood`,
  `chain ironLungs brawl fastStart smother hookArt tdMachine rollPunch kneeUp killer comeback heavyHands
    t_grudge t_underdog t_rebound t_southpaw t_giant t_wrestler t_gasTank t_cerebral s_sniper t_eyes t_ironChin t_judges t_boxOffice t_bargain
    g_corner g_plan g_power g_chin g_ppv g_fees g_lessons g_fresh`,
  `champHeart late highGuard wind counter granite t_allround t_bigNight s_slick s_acrobat t_hardWorker t_captain t_natural g_all g_title g_old g_purse`].forEach((t, i) => t.split(/\s+/).forEach(b => { RAR[b] = i + 1; }));
  const add = (b, k, n, d) => { BASE.push(b); for (const l of [1, 2, 3]) ALL.push(C[b + l] = { id: b + l, b, k, l, n, d: d(l), r: RAR[b] || 0 }); };
  for (const k in PERKS) add(k, 0, PERKS[k].n, l => PERKS[k].d(CV[k][l - 1]));
  for (const k in TRAITS) add('t_' + k, 1, TRAITS[k].n, l => TRAITS[k].d(CV['t_' + k][l - 1]));
  for (const k in TT) add('s_' + k, 1, TT[k].n, l => TT[k].d(l));
  for (const k in GYMP) add('g_' + k, 2, GYMP[k][0], l => GYMP[k][2](GYMP[k][1][l - 1]));
  const adult = f => f.level !== 'youth' && age(f) >= 16;

  // ================= fighters =================
  function put(f, L) { // L = [[base, level]]: what these cards give him
    f.cl = {}; f.perks = []; f.traits = []; f.tt = [];
    for (const [b, l] of L) if (b.startsWith('s_')) f.tt.push({ id: b.slice(2), t: l }); else { f.cl[b] = l; if (b.startsWith('t_')) f.traits.push(b.slice(2)); else f.perks.push(b); }
  }
  function sync(f) { f.cards = (f.cards || []).filter(id => C[id]).slice(0, SLOTS); put(f, f.cards.map(id => [C[id].b, C[id].l])); }
  const NB = BASE.filter(b => C[b + 1].k < 2 && !(PERKS[b] || TRAITS[b.replace(/^t_/, '')] || {}).own && !/^(t_(hardWorker|durable|fastHealer|showman|cutter|late)|s_(workhorse|acrobat|powerhouse|student|prodigy|recovery))$/.test(b));
  function npc(f) { // a good man from another gym has one, two or three cards as well
    const o = f.co = ovr(f), n = cl(Math.floor((o - 44) / 11), 0, SLOTS), L = []; while (L.length < n) { const b = pick(NB); if (!L.some(x => x[0] === b)) L.push([b, cl((o >= 82 ? 3 : o >= 68 ? 2 : 1) - (R() < .25 ? 1 : 0), 1, 3)]); } put(f, L);
  }

  // ================= the first time =================
  function init() {
    if (!G || !G.fighters) return null; if (G.cd && !G.cd.g) { G.cd.g = []; G.cd.p.push(1, 0, 0); log('🎴 New: gym perks. They hang in the gym and work for everybody in it. Your first gym pack is waiting in Packs.', 'good'); } if (G.cd && G.cd.e != null) return G.cd;
    for (const f of G.fighters) if (!f.mk && f.inc && f.contract) f.mk = f.inc.map(x => [x[0], Math.round(x[1] / (Math.max(5, f.contract.cut) / 100))]); // what the gym got from his fights gives what he got
    if (G.cd) { G.cd.e = 0; return G.cd; }
    const D = G.cd = { p: [0, 0, 0, 0, 0, 0, 0, 0, 0], o: {}, s: {}, g: [], n: 0, e: 0 };
    for (const L of [G.recruits, G.picks, (G.leads || []).map(l => l.f)]) for (const f of L || []) put(f, []);
    if (G.t <= 1) { D.p[0] = D.p[3] = D.p[6] = 1; if (G.pg) D.p[2] = D.p[5] = 1; return D; } // a new gym starts with three level 1 packs, after a prestige with two of level 3 on top
    // a career from before the packs: what your men could do turns into cards. The best three stay on each man, the others go to your collection. Bad traits are gone
    for (const f of G.fighters) {
      const L = [...(f.perks || []).map(k => k + 2), ...(f.traits || []).map(t => `t_${t}2`), ...(f.tt || []).map(x => `s_${x.id}${cl(x.t, 1, 3)}`)].filter(id => C[id]).sort((a, b) => C[b].l - C[a].l || C[a].k - C[b].k);
      f.cards = adult(f) ? L.splice(0, SLOTS) : []; for (const id of f.cards) D.s[id] = 1; for (const id of L) { D.o[id] = (D.o[id] || 0) + 1; D.s[id] = 1; } sync(f);
    }
    for (const id in G.npc) { const x = G.npc[id]; if (x) { delete x.perks; delete x.cl; x.traits = []; x.tt = []; } } // they get their cards the next time they fight
    D.p[2] = D.p[5] = D.p[6] = 1; log('🎴 New: card packs. The perks and traits your fighters had are cards now, up to three on each man and the rest in your collection. Three packs are waiting in Packs.', 'good'); return D;
  }

  const again = s => { delete G.cd; const D = init(); if (s) D.s = s; }; // after a prestige: only the album stays

  // ================= buying them ================= the price follows the man who earns the most: a base plus a part of what his fights paid him in the last 52 weeks (purses and PPV). Every pack of a level bought in the last 52 weeks adds 10%, so a rich gym cannot clear the shop
  const BASE_P = [1500, 7500, 30000], PART = [.002, .01, .04], nameOf = (k, l) => `Level ${l} ${KN[k].toLowerCase()} pack`;
  function paid(f, v) { if (f && v > 0) (f.mk = (f.mk || []).filter(x => G.t - x[0] < 52)).push([G.t, Math.round(v)]); } // f.mk = [[week, pay]]
  const made = f => (f.mk || []).reduce((s, x) => s + (G.t - x[0] < 52 ? x[1] : 0), 0), top = () => G.fighters.reduce((a, f) => made(f) > made(a || {}) ? f : a, null), ref = () => Math.max(top() ? made(top()) : 0, init().e || 0); // e: when a star goes, prices come down slowly
  const got = l => { const D = init(); if (!D.b || !Array.isArray(D.b[0])) D.b = [[], [], []]; return D.b[l - 1] = D.b[l - 1].filter(t => G.t - t < 52); };
  const price = l => { const v = (BASE_P[l - 1] + ref() * PART[l - 1]) * Math.pow(1.1, got(l).length) * (1 - gc('g_packs') / 100), q = Math.pow(10, Math.max(1, Math.floor(Math.log10(v)) - 1)); return Math.round(v / q) * q; };
  { const _ar = applyResult; applyResult = function (f, res) { const x = f && f.fight, a = x ? x.show || 0 : 0, b = x ? x.win || 0 : 0, out = _ar.apply(this, arguments); if (x && res) paid(f, a + (res.winner === 0 ? b : 0)); return out; }; }
  function buy(i) { const D = init(), l = i % 3 + 1, c = price(l); if (G.money < c) return 0; G.money -= c; if (G.weekFin) G.weekFin.packs = (G.weekFin.packs || 0) - c; got(l).push(G.t); D.p[i]++; return c; }
  function award(l, why, both) { const D = init(); if (!D) return; for (const k of both ? [0, 1] : [ri(0, 2)]) { D.p[k * 3 + l - 1]++; log(`🎴 ${nameOf(k, l)}: ${why}.`, 'good'); } } // the few free ones: a mentor's gift and the belt wall
  // one free level 1 pack for every day the game is opened: perk, trait and gym in turn. It goes to the career you play first that day. A clock turned back gives nothing
  const DK = 'mmaDayPack', today = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }, last = () => +localStorage.getItem(DK) || 0;
  function day() {
    try {
      const t = document.querySelector('#title.on'), d = today(); if (!G || !G.fighters || G.over || NOSAVE || t || d <= last() || !init()) return 0;
      localStorage.setItem(DK, d); if (last() !== d) return 0; // the phone could not write it down, so it would come again and again
      const k = d % 3; G.cd.p[k * 3]++; log(`🎴 Daily pack: a free ${nameOf(k, 1).toLowerCase()}. Open it in Packs.`, 'good'); save(); UIH.render(); UIH.toast(`🎴 Daily pack: ${nameOf(k, 1)}`); return 1;
    } catch (e) { console.error('day', e); return 0; }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(day, 600); });
  const n = () => { const D = G && G.cd; return D ? D.p.reduce((a, b) => a + b, 0) : 0; };
  { const _aw = advanceWeek; advanceWeek = function () { const out = _aw.apply(this, arguments); try { const D = init(); if (D) { D.e = Math.round(Math.max(top() ? made(top()) : 0, (D.e || 0) * .98)); for (const f of G.fighters) sync(f); } } catch (e) { console.error('packs', e); } day(); return out; }; } // a man who joins from another gym leaves his old cards there
  { const _cf = careerFix; careerFix = function () { try { init(); for (const f of G.fighters || []) sync(f); } catch (e) { console.error('packs', e); } setTimeout(day, 600); return _cf.apply(this, arguments); }; }

  // ================= opening and using =================
  // first how rare it is (RP), then which card: the ones you have had least often at this level, so none comes twice before you have had them all. Cards you never had at any level come sooner, and none of the last five comes back
  function draw(k, l) {
    const D = G.cd, r = wpick([0, 1, 2, 3], x => RP[x]), P = ALL.filter(c => c.k === k && c.l === l && c.r === r), n = c => D.s[c.id] || 0, m = Math.min(...P.map(n)), L = P.filter(c => n(c) === m), N = L.filter(c => !(D.r || []).includes(c.b));
    return wpick(N.length ? N : L, c => [1, 2, 3].some(x => D.s[c.b + x]) ? 1 : 3);
  }
  function open(i) { // one card of that kind and level
    const D = init(); if (!D || !(D.p[i] > 0)) return null; const c = draw(Math.floor(i / 3), i % 3 + 1), nw = !D.s[c.id];
    D.p[i]--; D.n++; D.o[c.id] = (D.o[c.id] || 0) + 1; D.s[c.id] = (D.s[c.id] || 0) + 1; D.r = [c.b, ...(D.r || [])].slice(0, 5); save(); return { i, id: c.id, nw };
  }
  const have = id => (G.cd && G.cd.o[id]) || 0, same = (f, id) => (f.cards || []).findIndex(x => C[x].b === C[id].b);
  const GY = { id: 'gym', gym: 1, get last() { return G.gymName; }, get cards() { return init().g; }, set cards(v) { G.cd.g = v; } }, mx = f => f.gym ? GSLOTS : SLOTS; // the gym takes cards the way a fighter does
  function why(f, id) { if (!!f.gym !== (C[id].k === 2)) return 'Not for him'; if (!f.gym && !adult(f)) return 'From 16'; const s = same(f, id); return s < 0 || C[f.cards[s]].l < C[id].l ? '' : f.cards[s] === id ? 'Has this card' : 'Has a better one'; } // why he cannot get it ('' = he can)
  function give(f, id, at) { // at: the place that goes when he has three. A higher level of a card he has takes its place by itself
    if (!have(id) || why(f, id)) return 0; const c = C[id], L = f.cards = f.cards || [], s = same(f, id); if (s >= 0) at = s; else if (L.length < mx(f)) at = L.length; else if (!(at >= 0 && at < L.length)) return 0;
    const old = L[at]; L[at] = id; if (--G.cd.o[id] <= 0) delete G.cd.o[id]; if (!f.gym) sync(f); log(`🎴 ${f.gym ? 'The gym' : fname(f)} gets ${c.n}, level ${c.l}${old ? s >= 0 ? `, up from level ${C[old].l}` : `, and gives up ${C[old].n}` : ''}.`, 'good'); save(); return `${f.gym ? 'In the gym' : f.last}: ${c.n}, level ${c.l}`;
  }

  // ================= screens =================
  let tab = 'packs', flt = '', rk = 0;
  const ic = i => `<svg viewBox="0 0 512 512" fill="currentColor">${PKI[i] || PKI.pack}</svg>`;
  const pip = b => `<span class="cxlv">${[1, 2, 3].map(l => `<s class="${G.cd.s[b + l] ? 'l' + l : ''}">${l}</s>`).join('')}</span>`;
  const rar = r => `<span class="cxq r${r}">${RN[r]}</span>`;
  const card = (id, o = {}) => { const c = C[id], q = o.hide, T = o.act ? 'button' : 'div'; return `<${T} class="cxc l${c.l} k${c.k} ${q ? 'un' : ''}" ${o.act ? `data-cx="${o.act}"` : ''}><span class="cxc-i"><small>${q ? KN[c.k] : `Level ${c.l} ${KS[c.k]}`}</small><i>${ic(c.b)}</i>${rar(c.r)}<b class="${c.n.length > 15 ? 'lo' : ''}">${E(c.n)}</b>${o.lv ? pip(c.b) : `<em>${E(c.d)}</em>`}</span>${o.n > 1 ? `<u>×${o.n}</u>` : ''}</${T}>`; };
  const wrap = i => { const k = Math.floor(i / 3), l = i % 3 + 1; return `<div class="cxw l${l} k${k}"><i class="cr"></i><small>IRON WILL</small><i class="em">${ic(['pack', 't_cerebral', 'g_pack'][k])}</i><b>${KS[k]}</b><strong>Level ${l}</strong><i class="cr bo"></i></div>`; };
  const bar = () => `<div class="nbar cxb">${[['packs', 'Packs'], ['cards', 'My cards'], ['album', 'Album'], ['odds', 'Rarity']].map(([k, t]) => `<button data-cx="tab|${k}" class="${tab === k ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  const owned = () => ALL.filter(c => have(c.id)).sort((a, b) => b.l - a.l || a.k - b.k || (a.n < b.n ? -1 : 1)), seen = () => ALL.filter(c => G.cd && G.cd.s[c.id]).length, total = () => owned().reduce((s, c) => s + have(c.id), 0);
  const sub = () => { init(); const k = n(); return tab === 'odds' ? 'How rare every card is' : tab === 'album' ? `${seen()} of ${ALL.length} found` : tab === 'cards' ? `${pl(total(), 'card')} to give` : k ? `${pl(k, 'pack')} to open` : `${money(G.money)} to spend`; };
  function view() {
    const D = init();
    if (tab === 'packs') return `<div class="cxp">${D.p.map((q, i) => { const c = price(i % 3 + 1), no = !q && G.money < c; return `<button class="cxt l${i % 3 + 1} ${no ? 'off' : ''}" ${no ? 'disabled' : `data-cx="${q ? 'open' : 'buy'}|${i}"`}>${wrap(i)}${q ? `<u>${q}</u>` : ''}<strong>${q ? 'Open' : c >= 1e6 ? UIH.short(c) : money(c)}</strong></button>`; }).join('')}<div class="cxi"><h3>Chance per pack</h3>${[3, 2, 1, 0].map(r => `<p>${rar(r)}<b>${RP[r]}%</b></p>`).join('')}<button class="ne sm" data-cx="tab|odds">See every card</button></div></div>
      <p class="mut cxn">One card in every pack. The level on the pack is guaranteed. Cards you have not had yet come first. ${top() && made(top()) ? `Prices follow your highest earner: ${E(top().last)} made ${money(made(top()))} from fights in the last year.` : 'Prices go up with what your highest earner makes from fights.'} Every pack you buy adds 10% to its level for a year. You get one free level 1 pack every day you play.</p>
      <div class="grid"><div class="card"><h3>Perk packs</h3><p>One of ${BASE.filter(b => C[b + 1].k === 0).length} perks. Most of them work on fight night. Three cards for each fighter.</p></div><div class="card"><h3>Trait packs</h3><p>One of ${BASE.filter(b => C[b + 1].k === 1).length} traits. Traits help in fights, in training and with fans.</p></div><div class="card"><h3>Gym packs</h3><p>One of ${BASE.filter(b => C[b + 1].k === 2).length} gym perks. They work for the whole gym, which has five places.</p></div></div>${gslots()}`;
    if (tab === 'cards') { const L = owned(), F = L.filter(c => flt === '' || c.k === +flt); return `<div class="cxf">${[['', 'All'], ['0', 'Perks'], ['1', 'Traits'], ['2', 'Gym']].map(([k, t]) => `<button data-cx="flt|${k}" class="${flt === k ? 'on' : ''}">${t} <small>${L.filter(c => k === '' || c.k === +k).reduce((s, c) => s + have(c.id), 0)}</small></button>`).join('')}</div>${F.length ? `<div class="cxg">${F.map(c => card(c.id, { act: `see|${c.id}`, n: have(c.id) })).join('')}</div>` : UIH.emptyB('packs', 'No cards here', n() ? 'You have a pack to open.' : 'Buy a pack to get one.')}`; }
    if (tab === 'odds') return `<div class="cxf">${['Perks', 'Traits', 'Gym'].map((t, k) => `<button data-cx="rk|${k}" class="${rk === k ? 'on' : ''}">${t}</button>`).join('')}</div><p class="mut">Better cards are rarer. No card comes twice before you have had every other card of its rarity and level. The numbers are for level 3.</p>${[3, 2, 1, 0].map(r => { const L = BASE.map(b => C[b + 3]).filter(c => c.k === rk && c.r === r).sort((a, b) => a.n < b.n ? -1 : 1); return `<h3 class="cxa">${rar(r)} <small>${RP[r]}% chance per pack, ${L.length} cards</small></h3><div class="cxrl">${L.map(c => `<button class="r${r}" data-cx="see|${[3, 2, 1].map(l => c.b + l).find(have) || c.id}"><i>${ic(c.b)}</i><span><b>${E(c.n)}</b><small>${E(c.d)}</small></span>${pip(c.b)}</button>`).join('')}</div>`; }).join('')}`;
    return `<div class="bar cxbar"><i style="width:${seen() / ALL.length * 100}%"></i></div>${[0, 1, 2].map(k => { const L = BASE.filter(b => C[b + 1].k === k).map(b => [b, [3, 2, 1].find(l => D.s[b + l]) || 0]).sort((a, b) => b[1] - a[1]); return `<h3 class="cxa">${KN[k]}s <small>${ALL.filter(c => c.k === k && D.s[c.id]).length} of ${L.length * 3}</small></h3><div class="cxg sm">${L.map(([b, l]) => card(b + (l || 1), { hide: !l, act: `see|${b + (l || 1)}`, lv: 1 })).join('')}</div>`; }).join('')}<p class="mut">Card icons: game-icons.net by Lorc, Delapouite and others, CC BY 3.0.</p>`;
  }
  // three places on every fighter, on his page
  function slots(f) { if (!adult(f)) return '<p class="mut">Cards from 16.</p>'; const L = f.cards || []; return `<div class="cxs3"><span class="ds-eyebrow">Cards ${L.length} of ${SLOTS}</span>${[0, 1, 2].map(i => { const c = C[L[i]]; return place(c, `${f.id}|${i}`); }).join('')}</div>`; }
  const place = (c, at) => c ? `<button class="cxl l${c.l}" data-cx="slot|${at}"><i>${ic(c.b)}</i><span><b>${E(c.n)} <em>${c.l}</em></b><small>${E(c.d)}</small></span></button>` : `<button class="cxl em" data-cx="slot|${at}"><i>+</i><span><b>Add a card</b></span></button>`;
  function gslots() { const L = init().g; return `<div class="cxs3 cxgy"><span class="ds-eyebrow">Gym perks ${L.length} of ${GSLOTS}</span>${[0, 1, 2, 3, 4].map(i => place(C[L[i]], `gym|${i}`)).join('')}</div>`; } // on the gym page and under the packs
  const pips = f => `<span class="cxpi">${[0, 1, 2].map(i => { const c = C[(f.cards || [])[i]]; return c ? `<i class="l${c.l}">${ic(c.b)}</i>` : '<i></i>'; }).join('')}</span>`;
  function dlg(h, cls) { modal(h); const m = document.querySelector('#modal .dlg'); if (!m) return; m.classList.add('cxd'); if (cls) m.classList.add(cls); m.querySelectorAll('.mx,.mfew').forEach(x => x.remove()); m.insertAdjacentHTML('beforeend', '<button class="mx" data-cx="x" aria-label="Close">✕</button>'); }
  function see(id) { // one card: what every level does and who can have it
    const c = C[id], k = have(id), rl = `${rar(c.r)} ${RP[c.r]}% chance per pack. `, lv = `<div class="cxls">${[1, 2, 3].map(l => `<p class="l${l}"><b>Level ${l}</b>${E(C[c.b + l].d)}</p>`).join('')}</div>`;
    if (c.k === 2) { const w = why(GY, id), at = same(GY, id); return dlg(`<div class="cxu">${card(id)}<div class="cxr"><h2>${E(c.n)}</h2><p class="mut">${rl}${k ? `You have ${k}. It works for the whole gym, for good.` : at >= 0 ? 'It hangs in your gym.' : 'You have none of these.'}</p>${lv}${k ? w ? `<p class="mut">The gym ${w === 'Has this card' ? 'has this card' : 'has a better one'} already.</p>` : `<button class="ne big" data-cx="give|${id}|gym">${at >= 0 ? 'Upgrade the gym' : GY.cards.length >= GSLOTS ? 'Swap it in' : 'Put it in the gym'}</button>` : ''}</div></div>`); }
    const L = G.fighters.map(f => [f, why(f, id)]).sort((a, b) => !!a[1] - !!b[1] || ovr(b[0]) - ovr(a[0]));
    dlg(`<div class="cxu">${card(id)}<div class="cxr"><h2>${E(c.n)}</h2><p class="mut">${rl}${k ? `You have ${k}. A fighter keeps it for good, three cards each.` : 'You have none of these to give.'}</p>${k ? `<div class="cxfl">${L.map(([f, w]) => `<div>${UIH.fig(f, 34)}<b>${E(f.last)}<small>${ovr(f)}</small></b><span>${pips(f)}</span>${w ? `<em>${w}</em>` : `<button class="ne sm" data-cx="give|${id}|${f.id}">${same(f, id) >= 0 ? 'Upgrade' : (f.cards || []).length >= SLOTS ? 'Swap' : 'Give'}</button>`}</div>`).join('') || '<p class="mut">You have no fighters.</p>'}</div>` : lv}</div></div>`);
  }
  function swap(id, f) { dlg(`<h2>${f.gym ? 'The gym has five cards' : `${E(f.last)} has three cards`}</h2><p class="mut">Which one makes room for ${E(C[id].n)}? The old card is gone for good.</p><div class="cxg ce">${f.cards.map((x, i) => card(x, { act: `drop|${id}|${f.id}|${i}` })).join('')}</div>`, 'wi'); }
  function slot(f, i) { // from his page: pick a card for this place
    const old = C[(f.cards || [])[i]], L = owned().filter(c => !why(f, c.id));
    dlg(`<h2>${old ? E(old.n) + ', level ' + old.l : f.gym ? 'A card for the gym' : `A card for ${E(f.last)}`}</h2><p class="mut">${old ? `${E(old.d)}. ` : ''}${L.length ? (old ? 'Tap another card to put it in this place. The old one is gone for good.' : f.gym ? 'The gym keeps it for good.' : 'He keeps it for good.') : f.gym ? 'You have no other card for the gym. Gym perks come out of gym packs.' : n() ? 'You have no other card for him, but there is a pack to open.' : 'You have no card for him yet. Perks and traits come out of packs.'}</p>${L.length ? `<div class="cxg">${L.map(c => card(c.id, { act: `drop|${c.id}|${f.id}|${i}`, n: have(c.id) })).join('')}</div>` : `<button class="ne big" data-cx="go">To the packs</button>`}`, 'wi');
  }
  // ---------- the show: tap, shake, tear, the card turns round ----------
  let ov = null, O = null, tm = [];
  const sfx = (k, a, b) => { try { R3D.sfx[k](a, b); } catch (e) { } }, buzz = p => { try { KEEP.buzz(p); } catch (e) { } }, later = (fn, t) => tm.push(setTimeout(fn, t));
  function shut() { tm.forEach(clearTimeout); tm = []; if (ov) ov.remove(); ov = O = null; UIH.render(); }
  function show(i) {
    if (ov) return; O = open(i); if (!O) return; const l = i % 3 + 1; ov = document.createElement('div'); ov.id = 'cxo'; ov.className = `l${l} k${Math.floor(i / 3)}`; ov.innerHTML = `<div class="cxo-bg"></div><div class="cxo-p">${wrap(i)}</div><div class="cxo-f"></div><p class="cxo-t">Tap the pack</p>`; document.body.appendChild(ov);
    ov.addEventListener('click', e => { e.stopPropagation(); if (!O) return; if (!O.st) return tear(); const b = e.target.closest('[data-o]'); if (!b) return O.st === 1 ? turn() : 0; const id = O.id, a = b.dataset.o; shut(); if (a === 'more') show(next(i)); else if (a === 'buy') shop(i); else if (a === 'give') { tab = 'cards'; UIH.render(); see(id); } });
  }
  function shop(i) { const c = price(i % 3 + 1), go = () => { if (buy(i)) show(i); }; if (G.money < c) return; if (c > G.money * .4) { confirmBox(`Spend ${money(c)} on one pack? That leaves the gym with ${money(G.money - c)}.`, go); document.querySelectorAll('#modal .mfew').forEach(x => x.remove()); } else go(); } // a big part of the money asks first
  const next = i => G.cd.p[i] ? i : [8, 5, 2, 7, 4, 1, 6, 3, 0].find(j => G.cd.p[j]);
  function tear() {
    O.st = .5; ov.classList.add('sh'); sfx('hit', 'body', .5); buzz(30); ov.querySelector('.cxo-t').textContent = '';
    later(() => { ov.classList.add('te'); sfx('hit', 'head', .9); buzz([40, 30, 60]); }, 480);
    later(() => { const c = C[O.id]; O.st = 1; ov.querySelector('.cxo-p').remove(); ov.classList.add('op'); ov.insertAdjacentHTML('beforeend', `<div class="cxo-l"><b>Level ${c.l}</b><span>${KN[c.k]}</span></div><div class="cxo-s"><div class="cxo-x"><div class="cxo-b"><span>${ic('pack')}<b>IRON WILL</b></span></div>${card(c.id)}</div></div><div class="cxo-r"><b class="r${c.r}">${RN[c.r]}</b><span>${O.nw ? 'New for your album' : have(c.id) > 1 ? `You have ${have(c.id)}` : 'You had this one before'}</span></div><div class="cxo-a"></div>`); later(turn, 900); }, 900);
  }
  function turn() {
    if (!O || O.st !== 1) return; O.st = 2; const l = C[O.id].l; ov.classList.add('up'); if (l === 3) { sfx('roar'); buzz([60, 40, 60, 40, 220]); } else if (l === 2) { sfx('crowd', 1); buzz([40, 40, 90]); } else sfx('hit', 'body', .3);
    later(() => { if (ov) ov.querySelector('.cxo-a').innerHTML = `<button class="ne" data-o="give">${C[O.id].k === 2 ? 'Put it in the gym' : 'Give it to a fighter'}</button>${n() ? `<button data-o="more">Open another (${n()})</button>` : G.money >= price(O.i % 3 + 1) ? `<button data-o="buy">Another for ${money(price(O.i % 3 + 1))}</button>` : ''}<button data-o="done">Done</button>`; }, 450);
  }

  // ================= taps =================
  function act(a, x, y, z) {
    const f = id => id === 'gym' ? GY : G.fighters.find(q => String(q.id) === String(id)), done = t => { closeModal(); UIH.render(); if (t) UIH.toast(`🎴 ${t}`); };
    if (a === 'tab') { tab = x; UIH.render(); const b = document.querySelector('#sbody'); if (b) b.scrollTop = 0; } else if (a === 'flt') { flt = x; UIH.render(); } else if (a === 'rk') { rk = +x; UIH.render(); } else if (a === 'open') show(+x); else if (a === 'buy') shop(+x); else if (a === 'x') closeModal(); else if (a === 'see') see(x);
    else if (a === 'go') { closeModal(); tab = 'packs'; UIH.go('packs'); }
    else if (a === 'give') { const q = f(y); if (!q) return; if ((q.cards || []).length >= mx(q) && same(q, x) < 0) return swap(x, q); done(give(q, x)); }
    else if (a === 'drop') { const q = f(y); if (q) done(give(q, x, +z)); } else if (a === 'slot') { const q = f(x); if (q) slot(q, Math.min(+y, (q.cards || []).length)); }
  }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-cx]'); if (!b || b.disabled) return; e.stopPropagation(); e.preventDefault(); act(...b.dataset.cx.split('|')); }, true);
  { const _b = window.androidBack; window.androidBack = () => { if (!ov) return _b ? _b() : false; if (!O.st) tear(); else if (O.st === 1) turn(); else if (O.st === 2) shut(); return true; }; }
  return { C, ALL, day, init, again, sync, npc, award, n, price, paid, made, top, buy, open, give, why, have, owned, view, bar, sub, slots, gslots, GY, RP, RN, see, show, shut };
})();
