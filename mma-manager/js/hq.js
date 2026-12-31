// hq.js — HQ home dashboard, main-menu save cards / transitions, week-advance wrap-up.
// DOM-level enhancement of ui.js: observes #hub (re-rendered by hud()) and #tpanel/#title,
// delegates clicks to ui.js data-attributes (data-open, data-sheet, data-trainall, data-mode, data-next).
// Wraps globals: advanceWeek (money history + wrap-up), save (last-played stamp).
// Disable with localStorage mmaHQ='0' (dashboard) / mmaHQwk='0' (week wrap-up).
(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  const $ = s => document.querySelector(s);
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ON = () => { try { return localStorage.getItem('mmaHQ') !== '0'; } catch (e) { return true; } };
  const WKON = () => { try { return localStorage.getItem('mmaHQwk') === '1'; } catch (e) { return false; } };
  const HMAX = 26;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const M = n => { try { return money(n); } catch (e) { return '£' + Math.round(n); } };
  const SM = n => { const a = Math.abs(n); if (a < 10000) return M(n); try { if (a >= 999.5e6) return (n < 0 ? '-' : '') + cur() + (a / 1e9).toFixed(a >= 1e10 ? 1 : 2).replace(/\.?0+$/, '') + 'bn'; if (a >= 999500) return (n < 0 ? '-' : '') + cur() + (a / 1e6).toFixed(a >= 1e7 ? 1 : 2).replace(/\.?0+$/, '') + 'm'; return (n < 0 ? '-' : '') + cur() + (a / 1000).toFixed(a >= 100000 ? 0 : 1) + 'k'; } catch (e) { return M(n); } };
  const wkOf = t => ((t - 1) % 52) + 1, yrOf = t => Math.floor((t - 1) / 52) + 1;
  const sv = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const IC = {
    phone: sv('<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M12 14.6c-2.6-1.6-3.4-2.8-3.4-4.2a1.8 1.8 0 0 1 3.4-.8 1.8 1.8 0 0 1 3.4.8c0 1.4-.8 2.6-3.4 4.2zM10.5 19h3"/>'),
    glove: sv('<path d="M6 10a3 3 0 0 1 3-3h7a3 3 0 0 1 3 3v3a7 7 0 0 1-7 7h-1a5 5 0 0 1-5-5z"/><path d="M9 7V5.5a2 2 0 0 1 4 0V7M6 13h7"/>'),
    med: sv('<path d="M12 5v14M5 12h14"/>'),
    gear: sv('<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M5.6 18.4l2.2-2.2M16.2 7.8l2.2-2.2"/>'),
    doc: sv('<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>'),
    cash: sv('<rect x="3" y="6" width="18" height="12" rx="1"/><circle cx="12" cy="12" r="2.5"/>'),
    warn: sv('<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>'),
    bolt: sv('<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>'),
    mood: sv('<circle cx="12" cy="12" r="8.5"/><path d="M8.5 16c2-2 5-2 7 0M9 10h.01M15 10h.01"/>'),
    glad: sv('<circle cx="12" cy="12" r="8.5"/><path d="M8.3 14c2 2.6 5.4 2.6 7.4 0M9 10h.01M15 10h.01"/>'), calm: sv('<circle cx="12" cy="12" r="8.5"/><path d="M8.8 15h6.4M9 10h.01M15 10h.01"/>'), mind: sv('<path d="M9.2 17.5v-1.3C7.300 15 6 13 6 10.700a6 6 0 0 1 12 0c0 2.300-1.300 4.300-3.200 5.500v1.300zM10 20.500h4"/>'),
    mail: sv('<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M3 7l9 6 9-6"/>'),
    train: sv('<path d="M3 12h3M18 12h3M6 8v8M18 8v8M9 10v4h6v-4z"/>'),
    show: sv('<ellipse cx="12" cy="9" rx="9" ry="3.6"/><path d="M3 9v6.6c0 2 4 3.8 9 3.8s9-1.8 9-3.8V9"/><path d="M8.4 12.4v6.6M15.6 12.4v6.6M12 5.4V2l3 1.1-3 1.1"/>'),
    trophy: sv('<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8"/>'),
    scout: sv('<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>'),
    users: sv('<circle cx="9" cy="8" r="3.5"/><path d="M3 20a6 6 0 0 1 12 0M16 4a3.5 3.5 0 0 1 0 7M21 20a6 6 0 0 0-4-5.6"/>'),
    gym: sv('<path d="M3 21V9l9-5 9 5v12M8 21v-7h8v7"/>'),
    rank: sv('<path d="M5 20V12M12 20V6M19 20v-5"/>'),
    menu: sv('<path d="M4 7h16M4 12h16M4 17h16"/>'),
    eye: sv('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/>'),
    star: sv('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'),
    belt: sv('<rect x="2" y="9" width="20" height="6" rx="1"/><circle cx="12" cy="12" r="3.6"/>'),
    bed: sv('<path d="M3 18v-9M3 14h18v4M21 14v-1.5a3 3 0 0 0-3-3h-7V14"/><circle cx="7" cy="11" r="1.6"/>'),
    aim: sv('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>'),
    bar: sv('<path d="M6 7v10M3 9.5v5M18 7v10M21 9.5v5M6 12h12"/>'),
    mic: sv('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6"/>'),
    cal: sv('<rect x="4" y="5" width="16" height="15" rx="1"/><path d="M4 10h16M8 3v4M16 3v4"/>'),
    flame: sv('<path d="M12 21a6 6 0 0 0 6-6c0-4-3-6-4-10-2 2-3 4-3 6-1-1-2-2-2-4-2 2-3 5-3 8a6 6 0 0 0 6 6z"/>'),
    shield: sv('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>'),
    up: sv('<path d="M12 20V5M6 11l6-6 6 6"/>'),
    down: sv('<path d="M12 4v15M6 13l6 6 6-6"/>'),
    crown: sv('<path d="M4 18h16M4 15L3 6l5 4 4-6 4 6 5-4-1 9z"/>'),
    flag: sv('<path d="M5 21V4M5 5h13l-3 4 3 4H5"/>'),
    ok: sv('<path d="M4 13l5 5L20 6"/>'),
    no: sv('<path d="M6 6l12 12M18 6L6 18"/>'),
    medal: sv('<circle cx="12" cy="15" r="5.5"/><path d="M9 10L6 3M15 10l3-7M12 13v4"/>'),
    work: sv('<rect x="3" y="8" width="18" height="12" rx="1"/><path d="M9 8V5h6v3M3 13h18"/>'),
    lock: sv('<rect x="5" y="11" width="14" height="9" rx="1"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    tv: sv('<rect x="3" y="5" width="18" height="12" rx="1"/><path d="M8 21h8"/>'),
    clock: sv('<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>')
  };

  // ---------------- data helpers ----------------
  const fighters = () => (G && G.fighters) || [];
  const offTxt = f => f.last || f.first || '?';
  function hqInit() {
    if (!G) return;
    if (!Array.isArray(G.hqHist)) G.hqHist = (G.fin || []).slice(-HMAX).map(x => ({ t: x.t, m: Math.round(x.money) }));
    if (G.hqHist.length > HMAX) G.hqHist.splice(0, G.hqHist.length - HMAX);
  }
  const weeklyNet = () => typeof weekNet === 'function' ? weekNet() : 0; // js/weekly.js
  function idleOf(f) { return G.t - (f.lastFight == null ? -99 : f.lastFight); }
  function urgent() {
    const U = [], fs = fighters(), net = weeklyNet();
    const add = (pri, sev, ic, head, txt, act, lab) => U.push({ pri, sev, ic, head, txt, act, lab });
    if (G.over) add(100, 'crit', 'warn', 'Gym closed', 'The bank foreclosed on the gym', 'data-sheet="menu"', 'Menu');
    if (G.money < 0) add(95, 'crit', 'cash', 'In the red', `${wks(8 + (G.grace || 0) - (G.debtWeeks || 0))} before the bank closes the gym`, 'data-sheet="money"', 'Fix');
    else if (net < 0 && G.money / -net < 26) add(G.money / -net < 8 ? 70 : 62, 'warn', 'cash', 'Losing money', `About ${wks(Math.max(1, Math.floor(G.money / -net)))} of runway at ${SM(net)}/wk`, 'data-sheet="money"', 'Review');
    try { if (memberTarget() > memberCap() && G.members >= memberCap() - 3) add(57, 'warn', 'warn', 'Gym full', `${memberCap()} members, no room for more`, 'data-sheet="fac"', 'Upgrade'); } catch (e) { }
    const offs = G.offers || [];
    for (const o of offs) if (o.type === 'renew') { const f = fs.find(x => x.id === o.fid); if (f) add(88, 'crit', 'doc', `${offTxt(f)} contract`, `Renewal on the table · ${f.contract ? f.contract.weeks : '?'} wks left`, 'data-sheet="offers"', 'Renew'); }
    const fo = offs.filter(o => o.type !== 'renew');
    if (fo.length) { const exp = fo.filter(o => o.exp <= 1).length; add(exp ? 80 : 60, exp ? 'warn' : 'info', 'mail', `${fo.length} offer${fo.length > 1 ? 's' : ''}`, exp ? `${exp} expire${exp > 1 ? '' : 's'} this week` : 'Waiting for a reply', 'data-sheet="offers"', 'Open'); }
    for (const f of fs) { const pc = typeof canPromote === 'function' ? canPromote(f) : {}; if (pc.to) add(80, 'info', 'trophy', offTxt(f), `Ready to turn ${pc.to === 'pro' ? 'pro' : 'semi-pro'}: bigger purses, tougher fights`, `data-promote="${f.id}"`, pc.to === 'pro' ? 'Turn Pro' : 'Go Semi-Pro'); }
    for (const f of fs) {
      if (f.inj) add(75, 'warn', 'med', `${offTxt(f)} injured`, `${E(f.inj.n || f.inj.type || 'Out')}, ${f.inj.wk} wk${f.inj.wk === 1 ? '' : 's'}`, `data-open="${f.id}"`, 'View');
      else if (f.fatigue >= 70 && f.fight && f.fight.wk - G.t <= 2) add(66, 'warn', 'bolt', `${offTxt(f)} is tired`, `Fight ${f.fight.wk - G.t === 1 ? 'next week' : 'in 2 weeks'}, fatigue ${Math.round(f.fatigue)}`, `data-open="${f.id}"`, 'Rest');
      if (f.morale < 35) add(f.morale < 18 ? 78 : 58, f.morale < 18 ? 'crit' : 'warn', 'mood', `${offTxt(f)} unhappy`, `Morale ${Math.round(f.morale)} · may walk out`, `data-open="${f.id}"`, 'Talk');
      if (f.contract && f.contract.weeks <= 8 && !offs.some(o => o.type === 'renew' && o.fid === f.id)) add(52, 'info', 'doc', `${offTxt(f)} contract`, `Expires in ${f.contract.weeks} wks`, `data-open="${f.id}"`, 'View');
      if (!f.fight && !f.inj && f.level !== 'youth' && idleOf(f) > 8) add(48 + Math.min(10, idleOf(f) / 4), 'info', 'glove', `${offTxt(f)} unbooked`, idleOf(f) > 60 ? 'Has not fought yet' : `${idleOf(f)} weeks since last fight`, 'data-sheet="offers"', 'Book');
    }
    if (window.BYE) U.push(...BYE.rows());
    if (window.SOC) { const s = SOC.row(); if (s) add(50, 'info', 'bolt', s[0], s[1], 'data-sheet="social"', 'Post'); }
    if (window.LEAGUE) { const l = LEAGUE.row(); if (l) U.push({ ...l, act: 'data-sheet="league"' }); }
    if (window.INBOX) try { U.push(...INBOX.rows()); } catch (e) { console.warn('hq box', e); }
    if (!fs.length) add(90, 'warn', 'scout', 'No fighters', 'Sign a prospect to start your gym', 'data-sheet="scout"', 'Scout');
    return U.sort((a, b) => b.pri - a.pri);
  }
  // one icon set on the home screen: emojis from the inbox and the goals become the icon that fits, one without a match stays as it is
  const EMI = {}; for (const [k, v] of Object.entries({ mic: '🎤🎙📣🗣', doc: '📰📖📋📜📝✍📕📘📚📓📄🎓🧾✏✎📏⚖', mind: '🧠💡', glad: '😊👍❤♥😅😇🫀', calm: '😮😐😴🙉', cal: '📅📆🎂', star: '⭐🌟✨🧬🎗🎉💎🎆', show: '🎪🏟🎟🎬🎭', trophy: '🏆', medal: '🏅🎖🥇🥈🥉', flag: '🏁', up: '⬆', down: '⬇📉🤼', rank: '📈📊🔁🔄🪜', crown: '👑', train: '💪🏋🤸🏃', eye: '👀👁🔎🕵', glove: '🥊🥋👊⚔✊', aim: '🎯', shield: '🛡⚓🧱🪨', users: '👥🧒🤝🫂🧍👬👋🧓🧑👨🧢', cash: '💷💰🏦💸', flame: '🔥', bolt: '⚡💥💣💨🌪💢🫁🌬🌀🌊', mood: '😤😈😠👎💔😞', med: '🩺🚑🩹🩸🏥🤕🧊🤢🌧', gym: '🏠🏗🏢🏫🏛🏚🏘🔧🛠🌍🌇', work: '💼🤵👔', lock: '🔒🔑🐍', tv: '📺📱🎥📼📸', clock: '⏱⏳⌛⏩', warn: '⚠🚨💀🛑', ok: '✅', no: '❌🙅🚫', mail: '✉📨💌', bed: '🛌💤🥤' })) for (const c of v) EMI[c] = k;
  // emojis in the texts become the game's own icons: one we have no picture for is left out, unless it stands alone
  const RX = /(?:[\u{1F300}-\u{1FAFF}]|[\u23e9-\u23fa\u2600-\u2604\u2607-\u2712\u2716-\u2719\u271b-\u27bf\u2b00-\u2bff])\ufe0f?/u, MED = { '🥇': 'mg', '🥈': 'ms', '🥉': 'mb' };
  const swap = t => { const f = document.createDocumentFragment(); let s = t.data, m; const alone = !s.replace(new RegExp(RX.source, 'gu'), '').trim() && !(t.parentNode.childElementCount || /[a-z]/i.test(t.parentNode.textContent));
    while ((m = RX.exec(s))) { if (m.index) f.append(s.slice(0, m.index)); const c = m[0].replace('\ufe0f', ''), k = EMI[c] || (alone ? 'star' : ''); if (k) { const x = document.createElement('g-i'); x.className = 'ei ' + k + (MED[c] ? ' ' + MED[c] : ''); x.innerHTML = IC[k]; f.append(x); } s = s.slice(m.index + m[0].length); if (!k) s = s.replace(/^\s+/, ''); }
    if (s) f.append(s); t.replaceWith(f); };
  function deco(n) {
    if (n.nodeType === 3) { if (RX.test(n.data)) swap(n); return; }
    if (n.nodeType !== 1 || /^(script|style|canvas|svg|textarea|input|img)$/i.test(n.nodeName)) return;
    if (n.nodeName === 'OPTION') { if (RX.test(n.textContent)) n.textContent = n.textContent.replace(new RegExp(RX.source, 'gu'), '').trim(); return; }
    for (let c = n.firstChild, x; c; c = x) { x = c.nextSibling; deco(c); }
  }
  if (typeof MutationObserver === 'function' && document.body) new MutationObserver(L => { for (const m of L) { const t = m.target; if (m.type === 'childList' && m.addedNodes.length && !(t.closest && t.closest('#lfm,#lfpick'))) for (const n of m.addedNodes) if (n.isConnected && !(n.id && /^lf/.test(n.id))) deco(n); } }).observe(document.body, { childList: true, subtree: true });
  const icon = (e, ic) => { const k = e && EMI[e.replace(/\ufe0f/g, '')]; return k ? [IC[k], ''] : e ? [e, 'em'] : [IC[ic] || IC.warn, '']; };
  const rowH = u => `<div class="hq-u ${u.sev}" ${u.act}><span class="ui ${icon(u.em, u.ic)[1]}">${icon(u.em, u.ic)[0]}</span><span class="ut"><b>${E(u.head)}</b><small>${u.txt}</small></span><span class="ua">${u.lab}</span></div>`;
  // the whole list, on the News screen
  function listH() { const U = urgent(); return `<section class="ib">${U.length ? U.map(rowH).join('') : '<p class="mut">Nothing is waiting for you.</p>'}${lastP && lastP.t === G.t ? '<a class="ib-r" data-wkrep>Last week\'s report ›</a>' : ''}</section>`; }
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-wkrep]') && lastP) { e.stopPropagation(); showWk(lastP); } }, true);
  function calendar(n) {
    const out = [];
    for (let i = 0; i < n; i++) out.push({ t: G.t + i, ev: [], camp: false });
    const at = (t, o) => { const c = out[t - G.t]; if (c) c.ev.push(o); };
    for (const f of fighters()) {
      const fi = f.fight;
      if (fi) { at(fi.wk, { k: fi.title ? 'title' : 'fight', l: fi.title ? 'Title' : 'Fight', n: offTxt(f) }); for (const c of out) if (c.t >= (fi.bk ?? fi.wk - 5) && c.t < fi.wk) c.camp = true; }
      if (f.inj) at(G.t + f.inj.wk, { k: 'med', l: 'Fit', n: offTxt(f) });
      if (f.contract && f.contract.weeks <= n) at(G.t + f.contract.weeks, { k: 'doc', l: 'Deal', n: offTxt(f) });
    }
    if (G.lg && G.lg.sh && !G.lg.sh.o.own) at(G.lg.sh.t, { k: 'show', l: 'Show', n: 'Your own show' });
    for (const o of G.offers || []) if (o.exp <= n) at(G.t + o.exp - 1, { k: 'mail', l: 'Offer' });
    for (const c of out) {
      if (c.t > G.t && c.t % 4 === 0) c.ev.push({ k: 'scout', l: 'Scout' });
      if (wkOf(c.t) === 52) c.ev.push({ k: 'trophy', l: 'Awards' });
      if (G.loan && G.loan.left && c.t === G.t + G.loan.left) c.ev.push({ k: 'cash', l: 'Loan end' });
    }
    return out;
  }
  function spark(hist, w, h) {
    const pts = hist.map(x => x.m); if (pts.length < 2) pts.unshift(pts[0] ?? G.money);
    let mn = Math.min(...pts), mx = Math.max(...pts); if (mn < 0 && mx > 0) { mn = Math.min(mn, 0); }
    const pad = Math.max((mx - mn) * .15, Math.abs(mx) * .02, 50); mn -= pad; mx += pad; const r = mx - mn || 1;
    const P = pts.map((v, i) => [(i / (pts.length - 1)) * w, h - 2 - ((v - mn) / r) * (h - 4)]);
    const line = P.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
    const zy = h - 2 - ((0 - mn) / r) * (h - 4);
    const up = pts[pts.length - 1] >= pts[0];
    const last = P[P.length - 1];
    return `<svg class="hq-spk ${up ? 'up' : 'dn'}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path class="ar" d="M0,${h} L${line.replace(/ /g, ' L')} L${w},${h}Z"/>${mn < 0 ? `<line class="z" x1="0" x2="${w}" y1="${zy}" y2="${zy}"/>` : ''}<polyline points="${line}"/><circle cx="${last[0]}" cy="${last[1]}" r="2.6"/></svg>`;
  }
  const meter = (v, bad) => { v = cl(Math.round(v), 0, 100); const c = bad ? (v >= 70 ? 'r' : v >= 45 ? 'a' : 'g') : (v < 30 ? 'r' : v < 50 ? 'a' : 'g'); return `<i class="hq-m ${c}"><b style="width:${Math.max(4, v)}%"></b></i>`; };

  // ---------------- HQ render ----------------
  let hqEl = null, lastSig = '';
  function ensureHQ() {
    if (hqEl && hqEl.isConnected) return hqEl;
    hqEl = document.createElement('section'); hqEl.id = 'hq';
    const hub = $('#hub'); hub && hub.parentNode ? hub.parentNode.insertBefore(hqEl, hub.nextSibling) : document.body.appendChild(hqEl);
    return hqEl;
  }
  let nR = 0;
  function renderHQ() {
    nR++;
    const bc = document.body.classList;
    if (!ON() || !G || !G.fighters) { if (bc.contains('hqon')) bc.remove('hqon'); return; }
    const home = bc.contains('home');
    if (!bc.contains('hqon')) bc.add('hqon');
    if (!home) return;
    hqInit();
    const el = ensureHQ(), fs = fighters();
    // next fights
    const booked = fs.filter(f => f.fight).sort((a, b) => a.fight.wk - b.fight.wk);
    let fightH; const face = (id, c) => `<canvas class="${c}" data-fig="${id}" width="240" height="240"></canvas>`, V = (a, b, sub) => `<div class="fv" style="--n:${Math.max(a.length, b.length, 5)}"><span>${E(a)}</span><i>${sub}</i><span>${E(b)}</span></div>`;
    if (booked.length) {
      const f = booked[0], fi = f.fight, o = (typeof getF === 'function' && getF(fi.opp)) || null, p = (typeof promoById === 'function' && promoById(fi.pid)) || { n: fi.type === 'tourney' ? 'Tournament' : 'Fight night' }, jrE = fi.type === 'tourney' && window.YOUTH && (YOUTH.EV[fi.pid] || YOUTH.EV.jr), wks = fi.wk - G.t;
      const st = window.HOOK && G.sea && o ? HOOK.stakes(f, o, 1).replace(/^[^\w]+/, '') : '', pay = fi.show ? `<b>${SM(fi.show)}</b> to show, <b>${SM(fi.win || 0)}</b> to win` : `${E(p.n)}${fi.rounds && !jrE ? `, ${fi.rounds} rounds` : ''}`;
      fightH = `<div class="hq-card hq-fight ${fi.title ? 'title' : ''}" data-open="${f.id}"><div class="hq-k">${fi.title ? IC.belt : IC.glove}<span>${fi.title ? fi.defense ? 'Title defence' : 'Title fight' : jrE ? 'Next up' : 'Next fight'}</span><em>${wks <= 0 ? (jrE ? 'Today' : 'Fight week') : `<b>${wks}</b> week${wks > 1 ? 's' : ''} to go`}</em></div>
        <div class="fo">${face(f.id, 'a')}${o ? face(o.id, 'b') : `<span class="em">${jrE ? jrE.ic || '🏅' : '🏆'}</span>`}${V(f.last, jrE ? jrE.t : o ? o.last : 'TBA', jrE ? 'at' : 'v')}</div><div class="fp">${st ? `<b>${st}</b>, ` : ''}${st && fi.show ? `${SM(fi.show + (fi.win || 0))} purse` : pay}</div></div>`;
    } else {
      const n = (G.offers || []).filter(o => o.type !== 'renew').length, f = fs.slice().sort((a, b) => ovr(b) - ovr(a))[0];
      fightH = `<div class="hq-card hq-fight none" data-sheet="offers"><div class="hq-k">${IC.glove}<span>Next fight</span>${n ? `<em><b>${n}</b> offer${n > 1 ? 's' : ''}</em>` : ''}</div><div class="fo">${f ? face(f.id, 'a') : ''}<span class="em q">?</span>${V('No fight', 'booked', '&nbsp;')}</div><div class="fp">${n ? 'Tap to choose his next opponent' : 'Promoters call every week'}</div></div>`;
    }
    // finances
    const net = weeklyNet(), hist = (G.hqHist || []).concat(G.hqHist && G.hqHist.length && G.hqHist[G.hqHist.length - 1].t === G.t ? [] : [{ t: G.t, m: Math.round(G.money) }]);
    const run = net < 0 ? Math.max(0, Math.floor(G.money / -net)) : null;
    const wl = G.money < 0 ? Math.max(0, 8 + (G.grace || 0) - (G.debtWeeks || 0)) : run;
    const finH = `<div class="hq-card hq-fin" data-sheet="money"><div class="hq-k">${IC.cash}<span>Bank</span><small>${hist.length > 1 ? 'last ' + Math.min(HMAX, hist.length) + ' weeks' : 'this week'}</small></div><div class="hq-cash ${G.money < 0 ? 'neg' : ''}">${SM(G.money)}</div>
      <div class="hq-fl"><b class="${net < 0 ? 'neg' : 'pos'}">${net >= 0 ? '+' : ''}${SM(net)}</b> a week${wl != null && wl < 60 ? `, <b class="${wl < 12 ? 'neg' : ''}">${wl} week${wl === 1 ? '' : 's'} left</b>` : ''}</div>${spark(hist.slice(-HMAX), 200, 40)}</div>`;
    // urgent
    const U = urgent();
    const urgH = `<div class="hq-card hq-urg"><div class="hq-k" data-sheet="news">${IC.warn}<span>Decisions</span><small>${U.length ? U.length + ' waiting ›' : 'All clear ›'}</small></div><div class="hq-ul">${U.length ? U.map(rowH).join('') : window.HOOK && G.gl && G.gl.length ? '' : '<div class="hq-ok">Nothing urgent. Train, scout or advance the week.</div>'}${window.HOOK ? HOOK.hqRows() : ''}</div></div>`;
    // roster condition
    let un = []; try { un = untrained(); } catch (e) { }
    const tr = fs.length ? fs.length - un.length : 0;
    const rosH = `<div class="hq-card hq-ros"><div class="hq-k" data-sheet="roster">${IC.users}<span>Squad</span><small>${fs.length > 5 ? `5 of ${fs.length} ›` : 'morale, energy'}</small></div>${fs.length ? `<div class="hq-rl">${fs.slice().sort((a, b) => (b.inj ? 1 : 0) - (a.inj ? 1 : 0) || (b.fight ? 1 : 0) - (a.fight ? 1 : 0) || ovr(b) - ovr(a)).slice(0, 5).map(f => `<div class="hq-r ${f.inj ? 'inj' : ''}" data-open="${f.id}" title="${E(f.last)}"><span class="fc">${face(f.id, '')}</span><b>${ovr(f)}</b>${meter(f.morale)}${meter(100 - f.fatigue)}</div>`).join('')}</div>` : '<div class="hq-ok">No fighters signed</div>'}</div>`;
    // quick actions
    const nOff = (G.offers || []).length;
    const qa = [[`data-trainall`, IC.train, un.length ? 'Train' : 'Trained', `<sup>${tr}/${fs.length}</sup>`, un.length ? 'hot' : 'done'], [`data-restall`, IC.bed, un.length ? 'Rest' : 'Rested', '', un.length ? 'rest' : 'done'], [`data-sheet="offers"`, IC.mail, 'Offers', nOff ? `<sup class="n">${nOff}</sup>` : '', ''], [`data-sheet="roster"`, IC.users, 'Squad', '', ''], [`data-sheet="social"`, IC.phone, 'Social', window.SOC && SOC.due() ? `<sup class="n">${SOC.due()}</sup>` : '', ''],
      [`data-sheet="packs"`, IC.trophy, 'Packs', PACKS.n() ? `<sup class="n">${PACKS.n()}</sup>` : '', ''],
      [`data-sheet="scout"`, IC.scout, 'Scout', '', ''], [`data-sheet="fac"`, IC.bar, 'Gym', '', ''], [`data-sheet="menu"`, IC.menu, 'More', '', '']];
    const fcs = (un.length ? un : fs).slice(0, 2), rest = (un.length || fs.length) - fcs.length, foc = `<div class="hq-foc">${fcs.length ? `<span>${IC.aim}Focus</span>${fcs.map(f => `<button data-qtf="${f.id}"><b>${E(f.last)}</b> ${E((FOCUS[f.focus] || FOCUS.balanced).n)} ▾</button>`).join('')}${rest > 0 ? `<button data-sheet="train" class="mo">+${rest} more</button>` : ''}` : ''}</div>`;
    const qaH = `${foc}<div class="hq-qa">${qa.map(([a, ic, l, x, c]) => `<button class="${c}" ${a}${/all$/.test(a) && !un.length ? ' disabled' : ''}>${ic}<span>${l}</span>${x}</button>`).join('')}</div>`;
    // the next eight weeks
    const cal = calendar(8), RK = ['title', 'fight', 'show', 'mail', 'doc', 'med', 'cash', 'trophy', 'scout'];
    const calH = `<div class="hq-cal">${cal.map((c, i) => { const ev = c.ev.sort((a, b) => RK.indexOf(a.k) - RK.indexOf(b.k)), k = (ev[0] || {}).k; return `<div class="hq-c ${i === 0 ? 'now' : ''} ${c.camp ? 'camp' : ''} ${k === 'fight' ? 'fn' : k === 'title' ? 'ti' : ''}"><span class="cw">${i === 0 ? 'Now' : 'W' + wkOf(c.t)}</span><span class="ce">${ev.slice(0, 1).map(e => `<i title="${E(e.n || e.l)}">${IC[e.k === 'title' ? 'belt' : e.k === 'fight' ? 'glove' : e.k] || ''}</i>`).join('')}</span></div>`; }).join('')}</div>`;
    const html = `<div class="hq-head"><span class="hq-tier">${E(tierName(G))}</span><span class="hq-date">Week ${wkOf(G.t)}, Year ${yrOf(G.t)}</span>${typeof sagaChip === 'function' ? sagaChip() : ''}</div>${fightH}${finH}${urgH}${rosH}${qaH}${calH}`;
    if (html === lastSig && el.isConnected) { fitLists(el); return; }
    const fresh = !el.firstChild;
    lastSig = html; el.innerHTML = html; if (typeof drawPortraits === 'function') try { drawPortraits(el); } catch (e) { }
    if (fresh) intro();
    fitLists(el);
  }
  function tierName(g) { try { return GYM_TIERS[g.tier || 0].n; } catch (e) { return 'Gym'; } }
  // a row that would be cut in half is left out: the headline says how many wait
  function fitLists(el) { const box = el.querySelector('.hq-ul'); if (!box) return; const rows = [...box.querySelectorAll('.hq-u')], H = box.clientHeight; rows.forEach(r => r.style.display = ''); for (const r of rows) if (r.offsetTop + r.offsetHeight > H + 1) r.style.display = 'none'; }
  function intro() {
    const el = hqEl; if (!el) return;
    el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('in'), 1200);
  }
  let rq = 0;
  const schedule = () => { if (rq) return; rq = requestAnimationFrame(() => { rq = 0; try { renderHQ(); } catch (e) { console.warn('hq', e); } }); };

  // ---------------- week advance wrap-up ----------------
  let baseAttr = null, baseG = null, pend = null, lastP = null, gainOf = {};
  function snapAttr() { const m = {}; for (const f of fighters()) m[f.id] = { a: { ...f.a }, n: f.last }; return m; }
  function wrapAdvance() {
    if (typeof advanceWeek !== 'function' || advanceWeek._hq) return;
    const prev = advanceWeek;
    const w = function () {
      const t0 = G ? G.t : 0, m0 = G ? G.money : 0, ln = G && G.log ? G.log.length : 0;
      if (!baseAttr || baseG !== G) { baseAttr = snapAttr(); baseG = G; }
      hideWk();
      const r = prev.apply(this, arguments);
      try {
        if (G && G.t !== t0) {
          hqInit(); G.hqHist.push({ t: G.t, m: Math.round(G.money) }); if (G.hqHist.length > HMAX) G.hqHist.splice(0, G.hqHist.length - HMAX);
          pend = { t0, m0, t: G.t, base: baseAttr, due: (r || []).map(f => f.id) };
        }
      } catch (e) { console.warn('hq adv', e); }
      return r;
    };
    w._hq = true; w._prev = prev;
    window.advanceWeek = w;
    try { advanceWeek = w; } catch (e) { }
  }
  function wrapSave() {
    if (typeof save !== 'function' || save._hq) return;
    const prev = save;
    const w = function () { const r = prev.apply(this, arguments); try { if (G && !NOSAVE) localStorage.setItem('mmaHQlp' + (G.slot || 1), String(Date.now())); } catch (e) { } return r; };
    w._hq = true; window.save = w; try { save = w; } catch (e) { }
  }
  let idleN = 0;
  function busy() {
    const m = $('#modal'); if (m && m.classList.contains('on')) return true;
    const t = $('#title'); if (t && t.classList.contains('on')) return true;
    return false;
  }
  setInterval(() => {
    if (!pend) { idleN = 0; return; }
    if (!G || G.t !== pend.t) { pend = null; return; }
    if (busy()) { idleN = 0; return; }
    if (++idleN < 2) return;
    const p = pend; pend = null; idleN = 0; lastP = p; gainOf = {}; for (const d of deltas(p.base)) gainOf[d.f.id] = ATTRS.reduce((s, [k]) => s + d.f.a[k] - p.base[d.f.id].a[k], 0); lastSig = ''; schedule();
    try { if (WKON()) showWk(p); } catch (e) { console.warn('hq wk', e); }
    baseAttr = snapAttr(); baseG = G;
  }, 280);
  function deltas(base) {
    const out = [];
    for (const f of fighters()) {
      const b = base && base[f.id]; if (!b) continue;
      const g = ATTRS.map(([k, n]) => [n, (f.a[k] || 0) - (b.a[k] || 0)]).filter(x => Math.abs(x[1]) >= .05).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]));
      if (g.length) out.push({ f, g: g.slice(0, 3), tot: g.reduce((s, x) => s + x[1], 0) });
    }
    return out.sort((a, b) => b.tot - a.tot);
  }
  function showWk(p) {
    let box = $('#hqwk'); if (!box) { box = document.createElement('div'); box.id = 'hqwk'; document.body.appendChild(box); }
    const res = [];
    for (const f of fighters()) for (const h of f.hist || []) if (h.t === G.t) res.push({ f, h });
    const resIds = new Set(res.map(r => r.f.last));
    const dm = G.money - p.m0, D = deltas(p.base);
    const news = (G.log || []).filter(l => l.t === G.t && !/ def\. | lost to | drew /.test(l.text)).slice(0, 4);
    const strip = s => E(String(s).replace(/^[^\w$"£€(]+\s*/, ''));
    const resH = res.length ? res.slice(0, 3).map(({ f, h }) => `<div class="w-res ${h.res === 'W' || h.res === 'GOLD' ? 'w' : h.res === 'L' || h.res === 'OUT' ? 'l' : 'd'}"><b class="rr">${E(h.res === 'GOLD' ? 'G' : h.res === 'SILVER' ? 'S' : h.res === 'BRONZE' ? 'B' : h.res === 'OUT' ? 'L' : h.res)}</b><span><b>${E(f.last)}</b> vs ${E(h.opp)}<small>${E(h.how || '')}${h.promo ? ' · ' + E(h.promo) : ''}</small></span></div>`).join('') : '';
    const devH = D.length ? D.slice(0, 3).map(d => `<div class="w-dev"><b>${E(d.f.last)}</b><span class="dg">${d.g.map(([n, v]) => `<span class="${v < 0 ? 'neg' : 'pos'}">${E(n)} ${v > 0 ? '+' : ''}${v.toFixed(1)}</span>`).join('')}</span></div>`).join('') : '<div class="w-dev mut">No attribute changes this week</div>';
    const newsH = news.length ? news.map(l => `<div class="w-n ${l.type}">${strip(l.text)}</div>`).join('') : '<div class="w-n mut">A quiet week at the gym</div>';
    const nb = (G.hqHist || []).slice(-8);
    box.innerHTML = `<div class="w-card" role="dialog">
      <div class="w-top"><span class="w-tag">Week ${wkOf(G.t)}</span><b>${res.length ? 'Fight week wrap' : 'Weekly wrap'}</b><small>Year ${yrOf(G.t)} · ${E(G.gymName || '')}</small><button class="w-x" data-hqwk>Skip ›</button></div>
      <div class="w-body">
        <div class="w-col">${res.length ? `<h4>Results</h4>${resH}` : ''}<h4>Development</h4>${devH}</div>
        <div class="w-col"><h4>Money</h4><div class="w-money"><b class="${dm < 0 ? 'neg' : 'pos'}" data-to="${Math.round(dm)}">${dm >= 0 ? '+' : ''}${SM(dm)}</b><span>Bank ${SM(G.money)}</span>${nb.length > 1 ? spark(nb, 120, 26) : ''}</div><h4>Headlines</h4>${newsH}</div>
      </div>${window.HOOK ? `<div class="w-tz">${E(HOOK.tease())}</div>` : ''}<i class="w-tm"></i></div>`;
    box.classList.remove('out'); box.classList.add('on');
    const b = box.querySelector('.w-money b'); if (b) countUp(b, dm);
    clearTimeout(box._t); box._q = !res.length; document.body.classList.add('wkon'); box._t = setTimeout(hideWk, res.length ? 9000 : 3500);
    box.querySelector('.w-tm').style.animationDuration = (res.length ? 9 : 3.5) + 's';
    try { R3D && R3D.sfx && R3D.sfx.whoosh && R3D.sfx.whoosh(); } catch (e) { }
  }
  function countUp(el, to) {
    let t0 = 0; const st = ts => { t0 = t0 || ts; const k = Math.min(1, (ts - t0) / 700), v = to * (1 - Math.pow(1 - k, 3)); el.textContent = (to >= 0 ? '+' : '') + SM(Math.round(v)); if (k < 1 && el.isConnected) requestAnimationFrame(st); }; requestAnimationFrame(st);
  }
  function hideWk(clear) { if (clear === true) pend = null;
    hideWk2(); }
  function hideWk2() { const b = $('#hqwk'); if (!b || !b.classList.contains('on')) return; clearTimeout(b._t); b.classList.add('out'); b.classList.remove('on'); document.body.classList.remove('wkon'); setTimeout(() => { if (!b.classList.contains('on')) b.innerHTML = ''; }, 260); }
  document.addEventListener('click', e => { const b = $('#hqwk'); if (b && b.classList.contains('on') && e.target.closest('#hqwk')) { e.stopPropagation(); e.preventDefault(); hideWk(); if (b._q && !e.target.closest('.w-card')) { const u = document.elementFromPoint(e.clientX, e.clientY), t = u && u.closest('button,[data-sheet],[data-open]'); if (t) t.click(); } } }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hideWk(); });

  // ---------------- main menu: save cards + transitions ----------------
  const slotCache = {};
  function slotRich(n) {
    let s = null; try { s = localStorage.getItem(slotKey(n)); } catch (e) { }
    if (!s) return null;
    const c = slotCache[n]; if (c && c.len === s.length && c.h === s.slice(-64)) return c.v;
    let v = null;
    try {
      const g = JSON.parse(s), fs = g.fighters || [];
      const champs = fs.filter(f => (f.belts || []).length).length, belts = fs.reduce((a, f) => a + (f.belts || []).length, 0);
      const best = fs.slice().sort((a, b) => ovr(b) - ovr(a))[0];
      v = { gym: g.gymName || 'Gym', cty: g.country, t: g.t || 1, money: g.money || 0, rep: g.rep || 0, tier: (() => { try { return GYM_TIERS[g.tier || 0].n; } catch (e) { return ''; } })(), tierI: g.tier || 0,
        n: fs.length, champs, belts, titles: g.titles || 0, ach: Object.keys(g.ach || {}).length, iron: !!g.iron, diff: g.diff || 'normal', over: !!g.over, rec: g.clubRec || { w: 0, l: 0, d: 0 },
        best: best ? best.first + ' ' + best.last : '', bestO: best ? ovr(best) : 0 };
    } catch (e) { v = null; }
    slotCache[n] = { len: s.length, h: s.slice(-64), v }; return v;
  }
  function ago(ms) { if (!ms) return ''; const d = (Date.now() - ms) / 1000; if (d < 60) return 'just now'; if (d < 3600) return Math.round(d / 60) + 'm ago'; if (d < 86400) return Math.round(d / 3600) + 'h ago'; if (d < 86400 * 30) return Math.round(d / 86400) + 'd ago'; return new Date(ms).toLocaleDateString(); }
  function richSlot(btn) {
    const n = +btn.dataset.tslot, v = slotRich(n); btn.dataset.hq = '1';
    if (!v) { btn.classList.add('hq-slot', 'empty'); btn.innerHTML = `<span class="sl-n">${n}</span><span class="sl-m"><b>Empty slot</b><small>${btn.dataset.act === 'new' ? 'Start a new career here' : 'No career saved'}</small></span>`; return; }
    let lp = 0; try { lp = +localStorage.getItem('mmaHQlp' + n) || 0; } catch (e) { }
    btn.classList.add('hq-slot'); btn.classList.toggle('over', v.over);
    btn.innerHTML = `<span class="sl-n">${n}</span><span class="sl-m">
      <span class="sl-t"><b>${E(v.gym)}</b>${v.iron ? '<em class="iron">Ironman</em>' : ''}${v.over ? '<em class="dead">Closed</em>' : ''}${lp ? '<span class="lp">' + ago(lp) + '</span>' : ''}</span>
      <small class="sl-s"><span class="tier t${v.tierI}">${E(v.tier)}</span>★ ${v.rep.toFixed(1)} · Year ${yrOf(v.t)} Wk ${wkOf(v.t)}${v.diff !== 'normal' ? ' · ' + E(v.diff) : ''}</small>
      <span class="sl-g"><span><b class="${v.money < 0 ? 'neg' : ''}">${SM(v.money)}</b><i>Bank</i></span><span><b>${v.n}</b><i>Squad</i></span><span><b>${v.rec.w}-${v.rec.l}</b><i>W-L</i></span><span><b>${v.belts}</b><i>Belts</i></span></span>
      <small class="sl-f">${v.best ? 'Top: ' + E(v.best) + ' (' + v.bestO + ')' : 'No fighters yet'}${v.champs ? ' · ' + v.champs + ' champ' + (v.champs > 1 ? 's' : '') : ''} · ${v.ach} achievement${v.ach === 1 ? '' : 's'}</small></span>`;
  }
  function enhanceTitle() {
    const tp = $('#tpanel'); if (!tp) return;
    const fresh = tp.querySelectorAll('button[data-tslot]:not([data-hq])'); if (fresh.length) tp.scrollTop = 0;
    fresh.forEach(richSlot);
    tp.classList.toggle('hq-cont', !!tp.querySelector('.hq-slot') && !tp.querySelector('.slots'));
    const tm = $('#tmenu'); if (tm && !tm.dataset.hq) {
      const ICM = { cont: IC.flame, new: IC.gym, life: IC.glove, tour: IC.flag, load: IC.doc, set: IC.gear, help: IC.eye };
      tm.querySelectorAll('button[data-tm]').forEach((b, i) => { if (!b.querySelector('.tmi')) b.insertAdjacentHTML('afterbegin', `<i class="tmi">${ICM[b.dataset.tm] || IC.star}</i>`); b.style.setProperty('--i', i); });
      tm.dataset.hq = '1';
    }
  }
  function wipe() {
    let w = $('#hqwipe'); if (!w) { w = document.createElement('div'); w.id = 'hqwipe'; w.innerHTML = '<i></i><i></i><b></b>'; document.body.appendChild(w); }
    const gb = w.querySelector('b'); if (gb && G) gb.textContent = G.gymName || '';
    w.classList.remove('go'); void w.offsetWidth; w.classList.add('go');
    clearTimeout(w._t); w._t = setTimeout(() => w.classList.remove('go'), 1100);
  }

  // ---------------- wiring ----------------
  function boot() {
    wrapAdvance(); wrapSave();
    const top = $('#top'); if (top) new MutationObserver(schedule).observe(top, { childList: true });
    new MutationObserver(schedule).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    const tp = $('#tpanel'); if (tp) new MutationObserver(enhanceTitle).observe(tp, { childList: true });
    const tm = $('#tmenu'); if (tm) new MutationObserver(() => { tm.dataset.hq = ''; delete tm.dataset.hq; enhanceTitle(); }).observe(tm, { childList: true });
    const ti = $('#title'); if (ti) { let was = ti.classList.contains('on'); new MutationObserver(() => { const on = ti.classList.contains('on'); if (was && !on) { wipe(); hideWk(); lastSig = ''; if (hqEl) hqEl.innerHTML = ''; schedule(); } if (on && !was) { pend = null; hideWk(); ti.classList.remove('hqin'); void ti.offsetWidth; ti.classList.add('hqin'); } was = on; }).observe(ti, { attributes: true, attributeFilter: ['class'] }); if (was) ti.classList.add('hqin'); }
    addEventListener('resize', () => { lastSig = ''; schedule(); });
    enhanceTitle(); schedule();
  }
  window.HQ = { get n() { return nR; }, render: () => { lastSig = ''; renderHQ(); }, wrap: showWk, hideWrap: () => hideWk(true), urgent: () => urgent(), icon, listH, calendar: n => calendar(n || 8) };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
