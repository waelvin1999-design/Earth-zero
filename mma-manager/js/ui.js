// ===== UI (landscape game HUD) =====
{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let sheet = null, selF = null, selPromo = 'ckr', selWc = 'LW', fightQueue = [], fightOn = false;
const I = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const ICON = {
  social: I('<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M12 14.6c-2.6-1.6-3.4-2.8-3.4-4.2a1.8 1.8 0 0 1 3.4-.8 1.8 1.8 0 0 1 3.4.8c0 1.4-.8 2.6-3.4 4.2zM10.5 19h3"/>'),
  league: I('<ellipse cx="12" cy="9" rx="9" ry="3.6"/><path d="M3 9v6.6c0 2 4 3.8 9 3.8s9-1.8 9-3.8V9"/><path d="M8.4 12.4v6.6M15.6 12.4v6.6M12 5.4V2l3 1.1-3 1.1"/>'),
  train: I('<path d="M6.5 6.5l11 11M4 9l5-5M15 20l5-5M2.5 11.5l3-3M18.5 21.5l3-3"/>'),
  trophies: I('<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8"/>'),
  legacy: I('<path d="M4 20h16M6 20V10M10 20V10M14 20V10M18 20V10M3 10l9-6 9 6z"/>'),
  goals: I('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>'),
  fighter: I('<circle cx="12" cy="7" r="4"/><path d="M4 21c0-4 4-7 8-7s8 3 8 7"/>'),
  roster: I('<circle cx="12" cy="7" r="4"/><path d="M4 21c0-4 4-7 8-7s8 3 8 7"/>'),
  offers: I('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>'),
  scout: I('<circle cx="10" cy="10" r="6"/><path d="M15 15l6 6"/>'),
  fac: I('<path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12"/>'),
  staff: I('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M8 10h8M8 14h8M8 18h5"/>'),
  leagues: I('<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8"/>'),
  money: I('<circle cx="12" cy="12" r="9"/><path d="M15 9c-1-1-2-1.5-3-1.5-2 0-3 1-3 2.2 0 3 6 1.6 6 4.6 0 1.3-1.3 2.2-3 2.2-1.3 0-2.5-.5-3.3-1.5M12 6v1.5M12 16.5V18"/>'),
  news: I('<rect x="3" y="5" width="15" height="15" rx="1"/><path d="M18 9h3v9a2 2 0 0 1-2 2M6 9h9M6 13h9M6 17h6"/>'),
  home: I('<path d="M3 11l9-7 9 7M5 9.5V20h5v-6h4v6h5V9.5"/>'),
  menu: I('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>'),
};
const SI = {
  cash: '<svg viewBox="0 0 24 24" fill="none" stroke="#8fe0ac" stroke-width="2"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/></svg>',
  rep: '<svg viewBox="0 0 24 24" fill="#f0b429"><path d="M12 2l3 6.5 7 .8-5.2 4.8 1.5 7L12 17.6 5.7 21l1.5-7L2 9.3l7-.8z"/></svg>',
  mem: '<svg viewBox="0 0 24 24" fill="#4aa3ff"><circle cx="8" cy="8" r="3.5"/><circle cx="16.5" cy="9" r="3"/><path d="M1.5 20c0-4 3-6.5 6.5-6.5s6.5 2.5 6.5 6.5zM14 20c0-2-.6-3.8-1.8-5 1.3-.9 2.6-1.3 4.3-1.3 3 0 5.5 2.3 5.5 6.3z"/></svg>',
  wk: '<svg viewBox="0 0 24 24" fill="none" stroke="#ddd" stroke-width="2"><path d="M3 17l6-6 4 4 8-8M15 7h6v6"/></svg>',
};
const TITLES = { social: 'Social Media', league: 'Your League', legacy: 'Legacy', trophies: 'Season & Trophies', roster: 'Fighters', offers: 'Offers', scout: 'Scouting', fac: 'Gym Upgrades', staff: 'Coaching Staff', leagues: 'Rankings & Promotions', money: 'Finances', news: 'Decisions & News', menu: 'Menu', train: 'Training', goals: 'Career Goals', fighter: 'Fighter' };
let mode = 'home', heroIdx = 0;
const artCv = document.createElement('canvas'); artCv.className = 'art'; artCv.id = 'art';
function heroF() { const n = G.fighters.length; if (!n) return null; heroIdx = ((heroIdx % n) + n) % n; return G.fighters[heroIdx]; }

let toastQ = []; // two at most on screen, the rest wait their turn
// a message never sits on the title of a pop-up. a: there is room above and below it, b: a thin line at the bottom edge, '': nothing is open
function toastAt() {
  const m = $('#modal'), nb = $('#negm.on .ngb'), on = !!nb || m.classList.contains('on'), d = nb || on && m.querySelector('.dlg'), r = d && d.getBoundingClientRect(); document.body.dataset.tp = !on ? '' : r && r.top >= 34 ? 'a' : 'b';
  if (on && $('#fs') && !$('#fs').classList.contains('rscr')) document.querySelectorAll('.toast').forEach(x => x.remove()); // a fight has started: what was said before it is over
}
function toast(t) {
  const up = [...document.querySelectorAll('.toast')], n = up.some(x => x.dataset.s === '0') ? 1 : 0, d = document.createElement('div');
  if (up.length > 1) { if (toastQ.length < 12 && !toastQ.includes(t)) toastQ.push(t); return; }
  const bad = /not enough|can't|cannot|no room|need|invalid|not a valid|fail|too |already|full/i.test(t), ach = /achievement|🏆|champion/i.test(t);
  d.className = 'toast' + (bad ? ' t-bad' : ach ? ' t-ach' : ' t-ok'); d.textContent = t; d.dataset.s = n; d.style.setProperty('--ty', (n * 33) + 'px'); toastAt();
  document.body.appendChild(d); setTimeout(() => d.classList.add('out'), 2150); setTimeout(() => { d.remove(); const A = toastQ.filter(x => /Achievement —/.test(x)); if (A.length > 2) toastQ = [`🏅 ${A.length} more achievements. See Trophies`, ...toastQ.filter(x => !A.includes(x))]; if (toastQ.length) toast(toastQ.shift()); }, 2450);
}
// ---- polish helpers (stat bars, form guide, empty states) ----
const emptyB = (ic, t, d, act) => `<div class="empty"><span class="eic">${ICON[ic] || ICON.menu}</span><b>${t}</b><span>${d}</span>${act || ''}</div>`;
const formG = (f, n = 5) => { const h = (f.hist || []).filter(x => x.res === 'W' || x.res === 'L' || x.res === 'D').slice(0, n); return `<span class="form">${h.length ? h.map(x => `<i class="${x.res.toLowerCase()}">${x.res}</i>`).join('') : '<em>No fights</em>'}</span>`; };
const mbar = (l, v) => { v = Math.round(v); return `<div class="mb"><span>${l}</span><div><i style="width:${clamp(v, 2, 100)}%;background:${col(v)}"></i></div><b>${v}</b></div>`; };
const potS = n => `<span class="pstar">${'<i class="on">★</i>'.repeat(n)}${'<i>★</i>'.repeat(5 - n)}</span>`;
const athl = f => (f.a.car + f.a.spd + f.a.pow) / 3, grpl = f => (f.a.grp + f.a.wre) / 2;
const wcn = f => window.YOUTH ? YOUTH.cls(f) : wcById(f.wc).name; // a junior has no division yet
const lvlName = l => ({ youth: 'Junior', amateur: 'Amateur', semipro: 'Semi-Pro', pro: 'Pro' }[l]);
const col = v => v >= 80 ? '#e8c547' : v >= 65 ? '#4cc27a' : v >= 50 ? '#4aa3ff' : v >= 35 ? '#c98b2c' : '#d2453a';
const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);
const potStars = p => clamp(Math.round((p - 30) / 13), 1, 5), potF = f => window.JUN && JUN.kid(f) ? JUN.stars(f) : potS(potStars(potOvr(f))); // a junior: a range that closes in
function oppOvrTxt(op) { // scouting fog: a stable per-opponent error of up to ±3 (±1 with a scouting office, exact at L2)
  const lv = facLvl('scout'), o = ovr(op); if (lv >= 2) return String(o); let h = 0; for (const ch of String(op.id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const e = lv >= 1 ? (h % 3) - 1 : (h % 7) - 3; return '~' + Math.max(1, o + e);
}
function potShown(v) { const s = facLvl('scout') + (G.coaches.head ? 1 : 0); const step = s >= 3 ? 1 : s >= 1 ? 5 : 10; return Math.round(v / step) * step; }
const short = n => { const a = Math.abs(n), s = n < 0 ? '-' : ''; return a >= 999.5e6 ? s + cur() + (a / 1e9).toFixed(a >= 1e10 ? 1 : 2).replace(/\.?0+$/, '') + 'bn' : a >= 999500 ? s + cur() + (a / 1e6).toFixed(a >= 1e7 ? 1 : 2).replace(/\.?0+$/, '') + 'm' : a >= 10000 ? s + cur() + (a / 1000).toFixed(a >= 100000 ? 0 : 1) + 'k' : money(n); };
const rankTxt = f => { if (typeof divRankTxt === 'function') return divRankTxt(f); if (!f || !f.promo) return 'UR'; const r = rankOf(f.id, f.promo.id, f.wc); return r === 0 ? 'Champion' : r > 0 ? '#' + r : 'UR'; };
const HCV = document.getElementById('heroc');
const lowG = () => { try { return window.LOWGFX === true || localStorage.getItem('mmaGfx') === 'lo'; } catch (e) { return false; } };

// ---------- Top bar + hub ----------
function hud() {
  if (mode === 'home' && !document.body.classList.contains('home')) flyHub();
  document.body.classList.toggle('home', mode === 'home'); document.body.classList.toggle('gymmode', mode === 'gym');
  const f = heroF();
  const net = typeof weekNet === 'function' ? weekNet() : 0; // js/weekly.js
  $('#advbox').innerHTML = `<button class="skipah" data-skipahead title="Skip to the next event" ${G.over ? 'disabled' : ''}><svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 5l9 7-9 7zM12 5l9 7-9 7z"/></svg></button><button id="next" data-next ${G.over ? 'disabled' : ''}><span>Advance week</span><svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 3l15 9-15 9z"/></svg></button>`;
  const gw = esc(G.gymName || 'My Gym').split(' '), gl = gw.length > 1 ? gw.pop() : '';
  $('#top').innerHTML = `<div class="logo" style="--n:${(G.gymName || 'My Gym').length}">${gw.join(' ')}${gl ? ` <span>${gl}</span>` : ''}</div>
  ${window.HOOK && G.sea && G.fighters.length ? HOOK.top() : '<div class="tl"></div>'}
  <div class="stats"><div class="st"><span>Week</span><b>${((G.t - 1) % 52) + 1}<small> Y${Math.floor((G.t - 1) / 52) + 1}</small></b></div><div class="st"><span>Cash</span><b class="${G.money < 0 ? 'neg' : ''}">${short(G.money)}</b></div><div class="st"><span>Weekly</span><b class="${net < 0 ? 'neg' : 'pos'}">${net >= 0 ? '+' : ''}${short(net)}</b></div><div class="st"><span>Record</span><b>${G.clubRec.w}-${G.clubRec.l}</b></div><div class="st"><span>Rep</span><b>${G.rep >= 100 ? 100 : G.rep.toFixed(1)}${typeof prestTxt === 'function' ? prestTxt() : ''}</b></div><div class="st"><span>Members</span><b>${G.members}</b></div></div>`;
  window.KEEP && KEEP.cash();
  $('#crumb').innerHTML = `<button data-mode="home" class="${mode === 'home' ? 'on' : ''}">Home</button><button data-mode="gym" class="${mode === 'gym' ? 'on' : ''}">Gym view</button>${mode === 'gym' ? '<span class="mut" style="text-shadow:0 1px 3px #000">Tap a fighter to open him</span>' : ''}`;
  if (mode === 'home') {
    const nf = f && f.fight ? f : G.fighters.filter(x => x.fight && x.fight.type !== 'tourney').sort((a, b) => a.fight.wk - b.fight.wk)[0], hc = $('#hcard'); if (hc) { hc.innerHTML = f ? heroH(f, nf) : '<div class="pl"><div class="nm" style="--n:11">No fighters</div><div class="bar"></div><div class="me">Sign somebody in Scouting</div></div>';
      const key = f && `${f.id}|${G.t}|${f.inj ? 1 : 0}|${JSON.stringify(f.look).length}`, cv = hc.querySelector('canvas'); if (cv && hc._k === key && hc._cv) cv.replaceWith(hc._cv); else { drawPortraits(hc); hc._k = key; hc._cv = cv; } // the big picture is only drawn again when something changed
     
      hc.onclick = e => { if (e && e.target.closest('button')) return; if (hc._sw) { hc._sw = 0; return; } if (!sheet && f) { selF = f.id; openSheet('fighter'); } };
      if (!hc._t) { hc._t = 1; let x0 = null; hc.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true }); hc.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 40 && G.fighters.length > 1) { hc._sw = 1; heroIdx += dx < 0 ? 1 : -1; render(); setTimeout(() => hc._sw = 0, 400); } }); }
    }
    $('#hprev').style.display = $('#hnext').style.display = G.fighters.length > 1 ? '' : 'none';
  }
  drawPortraits($('#top'));
}

// the fighter on the left of the home screen
const nLen = s => { s = String(s); const w = s.split(/[ ]+/); return Math.max(5, s.length > 12 && w.length > 1 ? Math.max(...w.map(x => x.length)) : s.length); }; // how wide a name or a title gets: its longest line
function heroH(f, nf) {
  const jr = f.level === 'youth', ah = f.aH || (f.aH = [{ t: G.t, a: { ...f.a } }]); if (G.t - ah[ah.length - 1].t >= 4) { ah.push({ t: G.t, a: { ...f.a } }); if (ah.length > 2) ah.shift(); }
  const base = ah[0].a, rk = rankTxt(f), ch = rk === 'Champion' || (f.belts || []).length, org = f.promo && promoById(f.promo.id), form = (f.hist || []).filter(h => /^[WLD]$/.test(h.res)).slice(0, 5).reverse(), pr = canPromote(f), T = [];
  if (pr.to) T.push(`<button data-promote="${f.id}">Turn ${pr.to === 'pro' ? 'pro' : 'semi-pro'}</button>`); if (f.inj) T.push(`<span class="r">Injured${f.inj.wk ? `, ${f.inj.wk} wk${f.inj.wk > 1 ? 's' : ''}` : ''}</span>`); if (ch) T.push('<span class="y">Champion</span>');
  if (f.fight && f !== nf) { const w = f.fight.wk - G.t; T.push(`<span class="r">Fights ${w <= 0 ? 'now' : w === 1 ? 'next week' : `in ${w} wks`}</span>`); }
  if (!pr.to && (f.level === 'amateur' || f.level === 'semipro')) { const w = f.level === 'amateur' ? f.rec.am.w : f.rec.semi.w, n = needW(f); T.push(w < n ? `<span>${w} of ${n} wins to ${f.level === 'amateur' ? 'semi-pro' : 'pro'}</span>` : `<span>${f.level === 'amateur' ? 'Semi-pro at 18' : 'Pro at 19'}</span>`); }
  if (jr) T.push('<span>Amateur at 16</span>'); if (f.nick) T.push(`<span>${esc(f.nick)}</span>`); if (typeof fameLv === 'function' && fameLv(f) > 1) T.push(`<span class="r">${['', '', 'Regional', 'National', 'Star', 'Superstar'][fameLv(f)]}</span>`);
  let w = 0; const tg = T.filter((t, i) => { const z = t.replace(/<[^>]*>/g, '').length * 6.5 + 24; return !i || w + z < 216 ? (w += z, 1) : 0; }), rcT = jr ? `${YOUTH.J(f).w}-${f.jr.l}` : rec(f.level === 'pro' ? f.rec.pro : allRec(f)), fm = form.slice(-Math.max(1, Math.min(5, Math.floor((94 - rcT.length * 8.2) / 12)))), bar = (n, v, c) => `${n}<u class="${c}"><s style="width:${clamp(v, 0, 100)}%"></s></u>`;
  return `<canvas class="bu" data-fig="${f.id}" data-rim="1" width="700" height="700"></canvas><div class="ov"><b>${ovr(f)}</b><small>OVR</small></div><div class="rk ${ch ? 'ch' : ''}"><b>${jr ? age(f) : ch ? 'C' : /^#/.test(rk) ? rk : 'NR'}</b><small>${jr ? 'Junior' : esc(org ? org.n.split(' ')[0] : lvlName(f.level))}</small></div>
  <div class="hst"><div class="rc"><b>${rcT}</b><span>${fm.map(h => `<i class="${h.res}">${h.res}</i>`).join('')}</span></div>${ATTRS.map(([k, n]) => { const v = Math.round(f.a[k] || 0), d = Math.round((f.a[k] || 0) - (base[k] || 0)); return `<div class="at ${v < 35 ? 'lo' : ''}"><span>${n === 'Defense' ? 'Defence' : n}</span><em class="${d < 0 ? 'dn' : ''}">${d > 0 ? '▴' + d : d < 0 ? '▾' + -d : ''}</em><b>${v}</b><u><s style="width:${Math.min(100, v)}%"></s></u></div>`; }).join('')}</div>
  <div class="pl"><div class="tg">${tg.join('')}</div><div class="nm" style="--n:${(f.first + f.last).length + 1}">${esc(f.first)} ${esc(f.last)}</div><div class="bar"></div><div class="me">${jr ? `Junior, ${age(f)} years old, ${YOUTH.med(f) || 'no medals yet'}` : `${wcn(f)}, ${age(f)} years old, ${fansTxt(f.fans)} fans`}<i>${'★'.repeat(potStars(potOvr(f)))}</i></div><div class="co">${bar('Morale', f.morale, f.morale < 35 ? 'b' : f.morale < 50 ? 'a' : '')}${bar('Fatigue', f.fatigue, f.fatigue >= 70 ? 'b' : 'a')}${window.SOC ? SOC.btn(f) : ''}</div></div>`;
}

// ---------- Sheet ----------
function openSheet(k) { sheet = k; render(); $('#sbody').scrollTop = 0; }
function closeSheet() { sheet = null; render(); }
function render() {
  hud();
  const sh = $('#sheet');
  document.body.classList.toggle('sheet', !!sheet);
  const NAV = [['home', 'Home'], ['train', 'Training'], ['roster', 'Fighters'], ['social', 'Social'], ['offers', 'Offers'], ['scout', 'Scouting'], ['fac', 'Gym'], ['staff', 'Staff'], ['leagues', 'Rankings'], ...(window.LEAGUE && (G.lg || LEAGUE.near()) ? [['league', 'My league']] : []), ['money', 'Finances'], ['news', 'News'], ['goals', 'Goals'], ['legacy', 'Legacy'], ['trophies', 'Trophies'], ['menu', 'Menu']];
  $('#snav').innerHTML = NAV.map(([k, n]) => `<button data-nav="${k}" class="${(sheet === k || (sheet === 'fighter' && k === 'roster')) ? 'on' : ''}"><span class="nic">${ICON[k === 'roster' ? 'fighter' : k] || ICON.menu}</span><span class="ntx">${n}</span>${k === 'offers' && G.offers.length ? `<em>${G.offers.length}</em>` : k === 'news' && window.INBOX && INBOX.n() ? `<em>${INBOX.n()}</em>` : k === 'social' && window.SOC && SOC.due() ? `<em>${SOC.due()}</em>` : ''}</button>`).join('') + `<button data-next class="nadv" ${G.over ? 'disabled' : ''}><span>Advance week</span><svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 3l15 9-15 9z"/></svg></button>`;
  if (!sheet) { sh.classList.remove('on'); $('#veil').classList.remove('on'); mountHero(); return; }
  const views = { roster: vRoster, fighter: vFighter, offers: vOffers, scout: vScout, fac: vFac, staff: vStaff, leagues: vLeagues, money: vMoney, news: vNews, menu: vMenu, goals: vGoals, legacy: vLegacy, trophies: vTrophies, train: vTrain, social: () => SOC.view(), league: () => LEAGUE.view() };
  const pff = sheet === 'fighter' && getF(selF);
  $('#stitle').innerHTML = `${sheet === 'offers' && typeof negBar === 'function' ? negBar() : sheet === 'leagues' ? '<div class="nbar"><button class="ne" data-flf="1">Find a league</button></div>' : sheet === 'league' && G.lg ? LEAGUE.bar() : ''}<span class="shic">${ICON[sheet] || ICON.menu}</span><span class="stt"><b>${pff ? esc(fname(pff)) : sheet === 'league' && G.lg ? esc(G.lg.n) : TITLES[sheet]}</b><small>${pff ? esc((pff.nick ? `"${pff.nick}" · ` : '') + (pff.level === 'youth' ? '' : lvlName(pff.level) + ' · ') + wcn(pff) + ' · ' + pff.c) : esc(subTitle(sheet))}</small></span>`;
  sh.dataset.k = sheet;
  $('#sbody').innerHTML = views[sheet]();
  enhanceSelects(sh);
  sh.classList.toggle('wide', sheet === 'fighter');
  sh.classList.add('on'); $('#veil').classList.add('on');
  drawPortraits(sh);
  mountHero();
}
// live 3D preview on the fighter profile: borrow the home hero canvas (its renderer is bound to it) while the profile is open
function mountHero() {
  const host = sheet === 'fighter' && R3D.ok && !lowG() ? document.getElementById('pf3d') : null, home = document.getElementById('hero');
  if (host) { host.appendChild(HCV); host.classList.add('live'); }
  else if (home && HCV.parentNode !== home) home.prepend(HCV);
}
function feedN() { return ''; }
function subTitle(k) {
  const unt = untrained().length, cf = (G.coaches && Object.values(G.coaches).filter(Boolean).length) || 0;
  return ({ social: 'Posts build followers and hype', league: G.lg ? LEAGUE.sub() : 'A big step for a big gym', train: unt ? 'They train on their focus when you advance the week' : 'Everyone has trained this week',
    roster: `${G.fighters.length} fighter${G.fighters.length === 1 ? '' : 's'} signed · no roster limit`, offers: G.offers.length ? `${G.offers.length} offer${G.offers.length > 1 ? 's' : ''} on the table` : 'No offers this week',
    scout: `${(G.scouts || []).length} scout${(G.scouts || []).length === 1 ? '' : 's'} on the road · ${(G.leads || []).length} report${(G.leads || []).length === 1 ? '' : 's'}`,
    fac: `${gymSize().n || 'Gym'} · rent ${money(rent())}/wk`, staff: `${cf} coach${cf === 1 ? '' : 'es'} on the payroll`, leagues: (worldInit(), `${Object.keys(G.npc).length} active · ${G.worldN.toLocaleString()} fighters have competed in this world`),
    money: `${money(G.money)} in the bank`, news: window.INBOX && INBOX.n() ? `${INBOX.n()} waiting for you` : 'Nothing is waiting for you', goals: `${(G.goals || []).length} of ${GOALS.length} milestones complete`,
    menu: `${G.gymName} · save slot ${G.slot || 1}`, trophies: `${Object.keys(G.ach || {}).length}/${ACH.length} achievements · season and goals`, legacy: (legacyInit(), `${GYM_TIERS[G.tier].n} · records, Hall of Fame and awards`), fighter: (getF(selF) ? fname(getF(selF)) : '') })[k] || '';
}
// ---- custom picker replaces native <select> dropdowns everywhere ----
function enhanceSelects(root) {
  root.querySelectorAll('select:not([data-enh])').forEach(s => {
    s.dataset.enh = 1; s.style.display = 'none';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pick' + (s.disabled ? ' off' : ''); b.disabled = s.disabled;
    const lab = () => { const o = s.options[s.selectedIndex]; b.innerHTML = `<span>${esc(o ? o.text : '')}</span><i></i>`; };
    lab(); s.after(b); s._lab = lab;
    b.onclick = e => { e.stopPropagation(); openPicker(s); };
  });
}
function openPicker(s) {
  const lb = s.closest('.card, .dlg, #tpanel')?.querySelector('label, h3'), title = s.dataset.title || (s.previousElementSibling && s.previousElementSibling.tagName === 'LABEL' ? s.previousElementSibling.textContent : '') || 'Choose';
  const ov = document.createElement('div'); ov.id = 'picker';
  ov.innerHTML = `<div class="pk"><div class="pkh"><b>${esc(title)}</b><button class="x" data-pkx>✕</button></div><div class="pkl">${[...s.options].map((o, i) => `<button class="pko ${i === s.selectedIndex ? 'on' : ''}" data-pki="${i}"><span class="pkt">${esc(o.text)}</span>${o.dataset.d ? `<small>${esc(o.dataset.d)}</small>` : ''}<i></i></button>`).join('')}</div></div>`;
  document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add('on'));
  const close = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 180); };
  ov.onclick = e => { const t = e.target.closest('[data-pki]'); if (t) { s.selectedIndex = +t.dataset.pki; s._lab && s._lab(); s.dispatchEvent(new Event('change', { bubbles: true })); s.dispatchEvent(new Event('input', { bubbles: true })); close(); } else if (e.target === ov || e.target.closest('[data-pkx]')) close(); };
}
// in a long list only the first pictures are drawn at once, the others when they come close to the view
let PIO = null;
function drawPortraits(root) { if (window.YOUTH) YOUTH.demo(); const sb = window.IntersectionObserver && $('#sbody'), here = []; if (PIO && sb && root.contains(sb)) { PIO.disconnect(); PIO = null; }
  root.querySelectorAll('canvas[data-fig]').forEach(c => { const id = c.dataset.fig, f = getF(id) || G.recruits.find(r => r.id === id) || (G.picks || []).find(r => r.id === id) || (G.leads || []).map(l => l.f).find(r => r.id === id) || (G.events || []).map(e => e.f).find(r => r && r.id === id) || (G.box || []).map(m => m.e.f).find(r => r && r.id === id) || (window.LEAGUE && LEAGUE.star(id)) || (window.WCUP && WCUP.star(id)); if (!f) return;
    const go = () => { c._go = null; portrait(c, f, c.dataset.rim ? { rim: 1 } : null); }; if (!sb || !sb.contains(c) || here.push(c) < 9) return go();
    if (!PIO) PIO = new IntersectionObserver(E => E.forEach(x => { if (x.isIntersecting && x.target._go) { PIO && PIO.unobserve(x.target); x.target._go(); } }), { root: sb, rootMargin: '180px 0px' }); c._go = go; PIO.observe(c); }); }
function portrait(cv, f, o) { const id = f.id, go = () => { if (cv._id === id) drawBust(cv.getContext('2d'), cv.width, cv.height, f, { cut: 1, again: go, ...o }); }; cv._id = id; go(); }
const fig = (f, s = 52) => `<canvas data-fig="${f.id}" width="${s * 2}" height="${s * 2}" style="width:${s}px;height:${s}px"></canvas>`;
// shared helpers for other modules (profile.js etc.) — ui.js consts are block-scoped, so expose them here
// watchdog: never leave the player stuck behind an empty pop-up or a fight lock with no fight on screen
{ let bad = 0; setInterval(() => { try { const m = $('#modal'), on = m && m.classList.contains('on');
  const dead = (on && !m.querySelector('button, [data-evi], .bccard, canvas, input, select, [onclick]')) || (!on && fightOn && !fightQueue.length), wait = !on && !fightOn && fightQueue.length && !document.querySelector('#fs.on,#kmo.on,#negm.on,.sg-card');
  bad = dead || wait ? bad + 1 : 0; if (bad >= 3 && wait) { bad = 0; runQueue(); } else if (bad >= 3) { bad = 0; console.warn('watchdog: unstuck'); closeModal(); fightQueue = []; fightOn = false; render(); } } catch (e) { } }, 1500); }
window.UIH = { league: (p, w) => { selPromo = p; if (w) selWc = w; openSheet('leagues'); }, panel: p => titlePanel(p), event: then => openEvent(then), picker: () => showPicker(), toast: m => toast(m), render: () => render(), busy: () => fightQueue.length || fightOn, afterSkip: due => { fightQueue = due.slice(); render(); showEvents(runQueue); }, esc, ICON, emptyB, formG, mbar, potS, athl, grpl, lvlName, col, stars, potStars, potF, potShown, short, rankTxt, fig, lowG, selF: () => selF, attrRows: (f, p) => attrRows(f, p), statusChips: f => statusChips(f), campCard: f => campCard(f), evoCard: f => evoCard(f), legacy: () => vFighterOld() };

function statusChips(f) {
  let h = `<span class="chip">${lvlName(f.level)}</span>`;
  if (G.fighters.includes(f)) { const pk = PERS[persOf(f)]; h += `<span class="chip" title="${esc(pk.d)}">${pk.n}</span>`; }
  if (f.inj) h += `<span class="chip b">Injured: ${esc(f.inj.n)} (${f.inj.wk}w)</span>`;
  if (f.fight) h += `<span class="chip r">${f.fight.wk - G.t <= 0 ? 'Fight week' : f.fight.wk - G.t === 1 ? 'Next week' : `In ${f.fight.wk - G.t} weeks`} v ${esc(getF(f.fight.opp)?.last || '?')}</span>`;
  if (f.susp > 0) h += `<span class="chip b">Suspended ${f.susp}w</span>`;
  if (f.promo) h += `<span class="chip">${esc(promoById(f.promo.id).n)} (${Math.max(0, f.promo.fightsLeft)} left)</span>`;
  for (const b of f.belts) h += `<span class="chip y blt">${esc(b)}</span>`;
  return h;
}
function fRow(f) {
  const r = f.level === 'pro' ? f.rec.pro : allRec(f), ch = statusChips(f).replace(/^<span class="chip">[^<]*<\/span>/, '');
  return `<div class="card frow fcard" data-open="${f.id}"><div class="fc-pt">${fig(f, 60)}<div class="ovr">${ovr(f)}<small>OVR</small></div></div><div class="sp">
  <h3 class="fc-n">${esc(fname(f))}</h3><div class="fc-sub">${f.level === 'youth' ? '' : lvlName(f.level) + ', '}${wcn(f).toLowerCase()}, ${age(f)}${f.nick ? `, "${esc(f.nick)}"` : ''}</div>
  <div class="fc-rec">${f.level === 'youth' ? `<b>${YOUTH.med(f) || 'No medals yet'}</b>` : `<b>${rec(r)}</b>${formG(f)}`}${potF(f)}</div>
  <div class="fc-mini">${mbar('Striking', f.a.str)}${mbar('Grappling', grpl(f))}${mbar('Athletic', athl(f))}</div>
  ${ch ? `<div class="fc-ch">${ch}</div>` : ''}</div></div>`;
}

// ---------- Views ----------
function vNews() { return `${window.HQ && HQ.listH ? HQ.listH() : ''}<div class="log">${G.log.slice(0, 80).map(l => `<div class="${l.type}"><span class="mut">${dateStr(l.t).replace('Year ', 'Y').replace(', Week ', ' W')}</span> ${esc(l.text)}</div>`).join('')}</div>`; }
function vRoster() {
  return `<div class="row" style="margin-bottom:8px"><button class="ne smgo" data-sheet="social">Social media${SOC.left().length ? ` (${SOC.left().length})` : ''}</button><span class="mut sp">Tap a fighter to set training, diet and gameplan.</span></div><div class="grid">${G.fighters.map(fRow).join('')}</div>${G.fighters.length ? '' : emptyB('roster', 'Roster empty', 'Sign prospects from Scouting to build your team.', '<button class="pri sm" data-sheet="scout">Go to Scouting</button>')}${window.BYE ? BYE.card() : ''}`;
}
function attrRows(f, showPot) {
  return ATTRS.map(([k, n]) => { const v = Math.round(f.a[k]), p = potShown(f.pot[k]); return `<div class="attr"><span>${n}</span><div class="bar">${showPot ? `<i style="width:${p}%;background:rgba(130,172,255,.189)"></i>` : ''}<i style="width:${v}%;background:${col(v)}"></i></div><b>${v}</b></div>`; }).join('');
}
function vFighter() {
  const f = G.fighters.find(x => x.id === selF); if (!f) { sheet = 'roster'; return vRoster(); }
  if (typeof PF !== 'undefined') { try { return PF.view(f); } catch (e) { console.warn('profile', e); } }
  return vFighterOld();
}
function vFighterOld() {
  const f = G.fighters.find(x => x.id === selF); if (!f) { sheet = 'roster'; return vRoster(); }
  const pr = canPromote(f); const ci = cutInfo(f);
  const wcs = WCS.filter((w, i) => Math.abs(i - WCS.findIndex(x => x.id === wcForWeight(f.wt))) <= 1);
  return `<div class="row" style="margin-bottom:6px"><button class="sm" data-sheet="roster">‹ All fighters</button></div>
  <div class="card fhero"><div class="fh-pt">${fig(f, 92)}</div><div class="sp fh-main"><h2>${esc(fname(f))}</h2>${f.nick ? `<div class="fh-nick">"${esc(f.nick)}"</div>` : ''}<div class="fh-ch">${statusChips(f)}</div>
  <div class="fh-strip"><div><span>Record</span><b>${rec(f.level === 'pro' ? f.rec.pro : allRec(f))}</b></div><div><span>Form</span>${formG(f)}</div><div><span>Division</span><b>${wcById(f.wc).name}</b></div><div><span>Age</span><b>${age(f)}</b></div><div><span>Rank</span><b>${rankTxt(f)}</b></div></div></div>
  <div class="fh-ovr"><div class="ovr">${ovr(f)}<small>OVR</small></div>${potF(f)}<small class="mut">potential</small></div>
  <div class="fh-cond">${mbar('Morale', f.morale)}${mbar('Fatigue', 100 - f.fatigue).replace(/<b>\d+<\/b>/, `<b>${Math.round(f.fatigue)}</b>`)}${mbar('Fresh', 100 - f.wear).replace('Fresh', 'Body')}</div></div>
  <div class="cols3 fcols"><div class="card"><h3>Profile</h3>
  <div class="kv"><div><span>Age</span>${age(f)}</div><div><span>Nation</span>${f.c}</div><div><span>Height</span>${ft(f.h)}</div><div><span>Reach</span>${f.reach}" (${f.ape >= 0 ? '+' : ''}${f.ape})</div><div><span>Walks at</span>${f.wt} lb</div><div><span>Body</span>${bodyType(f)}</div>${f.rec.bk && (f.rec.bk.w + f.rec.bk.l) ? `<div><span>Bare knuckle</span>${rec(f.rec.bk)}</div>` : ''}<div><span>Stance</span>${f.stance}</div><div><span>Potential</span><span style="color:var(--gold);display:inline">${stars(potStars(potOvr(f)))}</span></div><div><span>Amateur</span>${rec(f.rec.am)}</div><div><span>Semi-pro</span>${rec(f.rec.semi)}</div><div><span>Pro</span>${rec(f.rec.pro)}</div><div><span>Hype</span>${Math.round(f.hype)}</div><div><span>Fans</span>${fansTxt(f.fans)}</div><div><span>Evo pts</span>${f.ep || 0}</div>${f.defs ? `<div><span>Defenses</span>${f.defs}</div>` : ''}${f.rival && getF(f.rival) ? `<div><span>Rival</span>${esc(getF(f.rival).last)}</div>` : ''}<div><span>Morale</span>${Math.round(f.morale)}</div><div><span>Fatigue</span>${Math.round(f.fatigue)}</div><div><span>Career wear</span>${Math.round(f.wear)}%</div></div>
  <p class="mut">Contract: ${typeof contractTxt === 'function' ? contractTxt(f) : f.contract.weeks + 'w'}</p>
  <div>${f.traits.map(t => `<span class="chip ${TRAITS[t].good ? 'g' : 'b'}">${TRAITS[t].n}</span>`).join('') || '<span class="mut">No notable traits</span>'}</div>
  ${f.traits.length ? `<p class="mut">${f.traits.map(t => `<b>${TRAITS[t].n}:</b> ${TRAITS[t].d}`).join(' ')}</p>` : ''}${(f.tt || []).length ? `<h3 style="margin-top:8px">Signature traits</h3>${ttList(f)}` : ''}</div>
  <div class="card"><h3>Attributes</h3>${attrRows(f, true)}<p class="mut">Faint bar = estimated ceiling (sharper with a Head Coach and Scouting Office).</p></div>
  <div class="card"><h3>Weekly plan</h3>
  <label class="mut">Training focus</label><select data-set="focus">${Object.entries(FOCUS).map(([k, v]) => `<option value="${k}" ${f.focus === k ? 'selected' : ''}>${v.n}${v.inj > 1.5 ? ' (injury risk!)' : ''}</option>`).join('')}</select>
  <label class="mut">Diet</label><select data-set="diet">${DIETS.map(d => `<option value="${d.id}" ${f.diet === d.id ? 'selected' : ''}>${d.n} — ${money(d.cost)}/wk</option>`).join('')}</select>
  <label class="mut">Default gameplan</label><select data-set="plan">${Object.entries(PLANS).map(([k, v]) => `<option value="${k}" ${f.plan === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
  <label class="mut">Division · cut ${ci.over.toFixed(1)}% (safe ≤${ci.allow}%)</label><select data-set="wc">${wcs.map(w => `<option value="${w.id}" ${f.wc === w.id ? 'selected' : ''}>${w.name} (${w.lim} lb)</option>`).join('')}</select>
  ${ci.pen > 0 ? `<p class="chip b">Brutal cut: −${Math.round(ci.pen)} cardio on fight night${ci.miss ? ', likely to MISS WEIGHT' : ''}</p>` : ''}
  <div class="row" style="margin-top:8px">${pr.to ? `<button class="gold" data-promote="${f.id}">Turn ${pr.to === 'pro' ? 'Pro' : 'Semi-Pro'}</button>` : `<span class="mut">Next level: ${esc(pr.no)}</span>`}<span class="sp"></span>${eligibleLevel(f, promoById('bkb')) ? '<button class="sm" data-bk>Find bare-knuckle fight</button>' : ''}<button class="sm" data-release="${f.id}">Release</button></div></div></div>
  <div class="cols3">${campCard(f)}${movesCard(f)}${evoCard(f)}<div class="card"><h3>Sponsors</h3>${(f.spons || []).length ? f.spons.map(s => `<div class="row"><b class="sp">${esc(s.b)}</b><span>${money(s.pay)}/wk · ${s.wk}w</span></div><div class="mut" style="font-size:11px">+${money(s.wins)}/win · ${CLAUSE[s.cl]}</div>`).join('') : '<p class="mut">No deals yet. Brands call fighters with hype and fans.</p>'}${f.belts.length ? `<h3 style="margin-top:8px">Belts</h3>${f.belts.map(b => `<div class="chip y">🏆 ${esc(b)}</div>`).join('')}` : ''}${(f.oldB || []).length ? `<h3 style="margin-top:8px">Former titles</h3>${f.oldB.map(b => `<div class="chip">${esc(b.replace(/ Champion$/, ''))}</div>`).join('')}` : ''}</div></div>
  <div class="card"><h3>Fight history</h3>${f.hist.length ? `<table>${f.hist.slice(0, 25).map(h => `<tr><td><b class="hres ${h.res === 'W' || h.res === 'GOLD' ? 'w' : h.res === 'L' ? 'l' : 'd'}">${h.res}</b></td><td>${esc(h.opp)}</td><td>${esc(h.how)}</td><td class="mut">${esc(h.promo || '')}</td></tr>`).join('')}</table>` : emptyB('offers', 'No fights yet', 'Accept a fight offer to start building a record.')}</div>`;
}
// a fighter you can sign: his face on a poster, his numbers under it
const prospect = (f, btn, chips, o = {}) => `<div class="card off pk"><div class="po one">${face(f, 'a')}<div class="hd"><b>${wcById(f.wc).name}</b><small>${o.top || `${age(f)}, ${f.c}`}</small></div><div class="big"><b>${o.ovr || ovr(f)}</b><small>${o.ol || 'OVR'}</small></div></div><div class="tx"><div class="nm"><div><b>${esc(fname(f))}</b><small>${ft(f.h)}, ${f.reach}" reach, ${f.wt} lb, ${bodyType(f).toLowerCase()}</small></div></div>${o.bars === 0 ? '' : mbar('Striking', f.a.str) + mbar('Grappling', (f.a.grp + f.a.wre) / 2) + mbar('Athletic', (f.a.car + f.a.spd + f.a.pow) / 3)}${chips ? `<div class="pkc">${chips}</div>` : ''}${o.txt || ''}</div><div class="bt">${btn}</div></div>`;
const face = (f, c) => `<canvas class="${c}" data-fig="${f.id}" width="300" height="300"></canvas>`;
function vOffers() {
  if (!G.offers.length) return emptyB('offers', 'No offers right now', 'Offers arrive weekly for healthy fighters without a booked fight. Gym rep and fighter hype make promoters call more.');
  const top = o => o.type === 'fight' || o.type === 'rival' ? (o.title || o.defense ? 0 : o.sf ? 1 : 5) : { renew: 2, surgery: 3, contract: 4, tourney: 6 }[o.type] ?? (o.opp ? 5 : 7);
  const rk = (t, me) => t === 'Champion' ? 'champion' : t === 'UR' || t === 'Unranked' ? (me ? 'unranked' : 'an unranked man') : t, side = (f, o) => `<div><b>${esc(f.last)}</b><small>${rec(f.rec.pro.w + f.rec.pro.l && f.level === 'pro' ? f.rec.pro : allRec(f))}, ${o} OVR</small></div>`;
  return `<div class="grid ogrid">` + G.offers.slice().sort((a, b) => top(a) - top(b) || a.exp - b.exp).map(o => { // the big ones first, then what runs out first
    const f = G.fighters.find(x => x.id === o.fid); if (!f && o.type !== 'gymsp') return '';
    const p = promoById(o.pid), left = `${o.exp} week${o.exp === 1 ? '' : 's'} left`; let po, tx;
    // deals: one man and a headline. Fights: two men, the belt between them when there is one
    const deal = (kind, big, sub, t) => { po = `<div class="po one ${kind === 'Surgery' ? 'red' : ''}">${f ? face(f, 'a') : ''}<div class="hd"><b>${kind}</b><small>${left}</small></div><div class="bg"><b style="--n:${nLen(String(big).replace(/<[^>]*>/g, ''))}">${big}</b><span>${sub}</span></div></div>`; tx = `${f ? `<div class="nm"><div><b>${esc(f.last)}</b><small>${esc(f.first)}, ${ovr(f)} OVR</small></div></div>` : ''}${t}`; };
    if (o.type === 'spons') deal('Sponsor', esc(o.b), `<b>${money(o.pay)}</b> a week`, `<p>${o.weeks} weeks, plus <b>${money(o.wins)}</b> for every win. ${CLAUSE[o.cl]}. The gym takes ${f.contract.cut}%.</p>`);
    else if (o.type === 'gymsp') deal('Gym sponsor', esc(o.b), `<b>${money(o.pay)}</b> a week`, `<p>Straight to the gym for ${o.weeks} weeks. They pull out if your rep drops below ${o.min}.</p>`);
    else if (o.type === 'surgery') deal('Surgery', esc(f.inj ? f.inj.n : 'Injury'), `<b>${money(o.cost)}</b>`, `<p>Back <b>${wks(o.save)}</b> sooner. If you say no he rests it, with a 30% chance it lingers for six months.</p>`);
    else if (o.type === 'renew') deal('New contract', `<b>${money(o.stip)}</b> a week`, `for ${(o.weeks || 104) / 52} year${(o.weeks || 104) > 52 ? 's' : ''}`, `<p>He is on ${money(f.contract.stip)} now, and wants the gym to take ${o.cut}% at most. ${window.STARPAY && STARPAY.share(f) >= o.stip * .95 && STARPAY.share(f) ? STARPAY.why(f) + ' ' : ''}Say no and he walks.</p>`);
    else if (o.type === 'contract') deal('Contract', esc(p.n), `<b>${o.fights} fights</b>`, `<p><b>${money(o.show)}</b> to show, <b>${money(o.win)}</b> to win. ${o.keep ? 'He keeps his belt. Say no and he gives it up.' : DEALS.cur(f, p) ? `He is on ${money(f.promo.show)} + ${money(f.promo.win)} now. ${DEALS.champ(f) ? 'If he signs, he gives up his belt and starts again there.' : 'If he signs, he starts again there.'}` : 'He fights for nobody else until it is done.'}</p>`);
    else if (o.type === 'tourney') deal('Tournament', esc(p.n), o.wkIn > 1 ? `In ${o.wkIn} weeks` : 'Next week', `<p>Up to three bouts, and you are in his corner. Entry ${money(p.fee)}.</p>`);
    else {
      const op = getF(o.opp), ti = o.title || o.defense, G2 = o.card != null && G.gyms && G.gyms[o.card], T = [o.sf ? ['sf', 'Superfight'] : 0, ti ? ['y', o.defense ? 'Title defence' : o.db ? 'Champion v champion' : 'Title fight'] : 0, o.ppv || o.sf ? ['y', 'PPV'] : 0 /* a superfight always is */, o.hot ? ['w', 'Streak bonus'] : 0, G2 ? ['r', 'Rival gym'] : 0, o.ex ? ['r', 'Former fighter'] : o.rematch ? ['r', 'Rematch'] : 0, o.agent ? ['', 'Agent deal'] : 0].filter(Boolean), nt = o.sf ? 3 : ti && !o.ppv ? 1 : 2, show = T.slice(0, nt), more = T.slice(nt).map(t => t[1]).concat(G2 ? [G2.n] : [], o.db ? [`His ${promoById(o.db).n} belt is on the line`] : []);
      const ranks = typeof divRankTxt === 'function' && f.level !== 'youth' && p.lvl !== 'bk' ? `, ${rk(divRankTxt(f), 1)} v ${rk(divRankTxt(op))}` : '';
      po = `<div class="po ${ti ? 'tf' : ''}">${face(f, 'a')}${face(op, 'b')}<div class="hd"><b>${esc(p.n)}</b><small>${left}</small></div>${show.length ? `<div class="tg">${show.map(([c, t]) => `<span class="${c}">${t}</span>`).join('')}</div>` : ''}${ti ? `<img class="belt" src="${beltImg(BELT.lg(o))}" alt="">` : show.length < 2 ? `<div class="vs ${show.length ? 'lo' : ''}">VS</div>` : ''}</div>`;
      tx = `<div class="nm">${side(f, ovr(f))}${side(op, oppOvrTxt(op))}</div><p>${o.wkIn > 1 ? `In ${o.wkIn} weeks` : 'Next week'}, ${o.rounds} rounds${ranks}${o.sf ? `, camp ${money(p.fee)}` : ''}</p><p>${o.show || o.win ? `Purse <b>${o.sf ? short(o.show) : money(o.show)}</b> to show, <b>${o.sf ? short(o.win) : money(o.win)}</b> to win` : 'No purse, he is an amateur'}</p>${o.sf ? `<p>If he wins, your gym gets about <b>${short(SF.gym(o, f))}</b></p><p class="oft">${esc((o.defense ? 'His belt is on the line. ' : '') + (o.sfw || ''))}</p>` : `<p class="sm">Camp ${money(p.fee)}, he is ${age(op)}${o.show ? `, your cut ${f.contract.cut}%` : ''}${more.length ? `. <b>${esc(more.join(', '))}</b>` : ''}</p>${KEEP.tag(o, f, p) || ''}`}`;
    }
    return `<div class="card off">${po}<div class="tx">${tx}</div><div class="bt"><button class="no" data-decline="${o.id}">${o.type === 'surgery' ? 'Rehab' : 'Decline'}</button>${!o.neg && o.type !== 'surgery' && o.type !== 'tourney' && (o.show || o.pay || o.stip) ? `<button class="ne" data-neg="${o.id}">Negotiate</button>` : ''}<button class="ye" data-accept="${o.id}">${o.type === 'surgery' ? 'Surgery' : 'Accept'}</button></div></div>`;
  }).join('') + `</div>`;
}
function vScout() {
  const sc = facLvl('scout'), pt = f => f.scoutPot != null ? `<p class="ptl">Potential <b>${stars(potStars(Math.max(f.scoutPot, ovr(f))))}</b> ${Math.max(f.scoutPot, ovr(f))}, give or take ${f.scoutErr}</p>` : '', o = { ol: 'NOW' };
  const leads = `<h3>Scout reports</h3>${G.leads.length ? `<div class="grid ogrid">${G.leads.map(l => { const f = l.f, b = (m, n, c) => `<button class="${c}" data-lead="${l.id}" data-m="${m}">${n}<small>${short(Math.round(l.ask * m / 50) * 50)}</small></button>`; return prospect(f, b('.7', 'Low', 'no') + b('1', 'Fair', 'bl') + b('1.4', 'High', 'ne'), (f.tt || []).map(ttChip).join(''), { ...o, txt: `${pt(f)}<p class="sm">${esc(l.by)} found him ${esc(l.where)}. He wants about ${money(l.ask)}. ${l.exp} week${l.exp === 1 ? '' : 's'} left.</p>` }).replace('class="bt"', 'class="bt two"'); }).join('')}</div>` : `<p class="mut">${G.scouts.length ? 'Your scouts are out looking. Reports come in over the next weeks.' : 'Hire a scout in Staff to have prospects found for you.'}</p>`}<h3>Free agents</h3>`;
  return (window.YOUTH ? YOUTH.card() : '') + leads + `<p class="mut">New names every 4 weeks. Your scouting office is right to within ${[18, 12, 8, 5, 3][sc]} points. ${facLvl('youth') ? 'The youth academy also finds 12 to 17 year olds.' : 'Build a youth academy to find kids too.'}</p>
  <div class="grid ogrid">${G.recruits.length ? '' : emptyB('scout', 'No free agents', 'New prospects arrive every 4 weeks.')}${G.recruits.map(f => { const c = signCost(f), showT = sc >= 2 ? f.traits : f.traits.slice(0, sc >= 1 ? 2 : 1); return prospect(f, `<button class="ne" data-sign="${f.id}">Sign, ${money(c.fee)}</button>`, `${(f.tt || []).map(ttChip).join('')}${showT.map(t => `<span class="chip ${TRAITS[t].good ? 'g' : 'b'}">${TRAITS[t].n}</span>`).join('')}${f.traits.length > showT.length ? '<span class="chip">? hidden</span>' : ''}`, { ...o, txt: `${pt(f)}<p class="sm">${f.level === 'amateur' || f.level === 'youth' ? 'Amateur, no wage' : 'He wants a weekly wage'}</p>` }); }).join('')}</div>`;
}
function eqRow(fc) {
  if (!EQ_FACS.includes(fc.id)) return '';
  const n = eqLvl(fc.id), cap = eqCap(fc.id), c = eqCost(fc.id);
  const what = fc.aff ? Object.keys(fc.aff).map(k => (ATTRS.find(a => a[0] === k) || [k, k])[1]).join('/') + ' training' : fc.id === 'medical' ? 'fewer injuries' : fc.id === 'kitchen' ? 'diet gains' : 'recovery';
  return `<div class="eqr"><div class="row"><span class="sp"><b>Equipment ${n}/15</b> <span class="mut">+${n}% ${what}</span></span>${n >= 15 ? '<span class="chip y">FULL</span>' : n >= cap ? `<span class="mut" style="font-size:11px">${cap ? 'Upgrade facility for more' : 'Build first'}</span>` : `<button class="sm ${G.money >= c ? 'pri' : ''}" data-eq="${fc.id}">+1% · ${short(c)}</button>`}</div><div class="eqb"><i style="width:${n / 15 * 100}%"></i><i class="cap" style="left:${cap / 15 * 100}%"></i></div></div>`;
}
const sizeTx = (l, max) => { const S = SIZE[l], N = l < max && SIZE[l + 1], c = memberCap(); return `Now: ${S.n}, up to ${c} members and ${S.roster} fighters, rent ${money(S.rent)} a week.${N ? ` <b>Next: ${N.n}, up to ${Math.round(c * N.spots / S.spots)} members and ${N.roster} fighters, rent ${money(N.rent)} a week.</b>` : ''}`; };
function vFac() {
  return `<p class="mut">Upkeep ${money(weeklyUpkeep())}/wk + rent ${money(rent())}/wk (${gymSize().n}: ${gymSize().spots} training spots). Better facilities speed up training and attract members.</p><div class="grid">${FACS.map(fc => {
    const l = facLvl(fc.id), max = facTop(fc), c = fc.cost[l + 1], big = max > 5;
    return `<div class="card"><div class="row"><h3 class="sp">${fc.n}</h3><span class="pips ${big ? 'big' : ''}">${[...Array(max)].map((_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</span></div><p class="mut" style="margin:2px 0 6px">${fc.id === 'size' ? sizeTx(l, max) : big && l < max && window.LATE ? LATE.what(fc) : fc.d}</p><div class="row"><span class="mut sp">Upkeep ${money(fc.up * l)}/wk${l < max ? ` → ${money(fc.up * (l + 1))}` : ''}</span>${l < max ? `<button class="sm ${G.money >= c ? 'pri' : ''}" data-up="${fc.id}">Build ${short(c)}</button>` : '<span class="chip y">MAX</span>'}</div>${eqRow(fc)}</div>`;
  }).join('')}</div>${window.LATE ? LATE.first() : ''}${typeof branchCard === 'function' ? `<div style="margin-top:12px">${branchCard()}${prestCard()}</div>` : ''}`;
}
function coachPerkTxt(id, n) { return { head: `+${n}% all training`, striking: `+${n}% strike damage`, bjj: `+${n * 3}% submission chance`, wrestling: `+${n * 2}% takedown success`, sc: `+${n * 2}% recovery, +stamina between rounds` }[id] || ''; }
function vStaff() {
  const cst = c => `<span style="color:var(--gold)">${'★'.repeat(c.st || starsOf(c.q))}<span style="opacity:.25">${'★'.repeat(5 - (c.st || starsOf(c.q)))}</span></span>`;
  const pw = c => `${money(c.wage)} a week`, stl = c => Object.entries(c.sty || {}).map(([k, v]) => ATTRS.find(a => a[0] === k)[1].toLowerCase()).join(', ');
  return `<div class="grid stg">${COACH_ROLES.map(r => { const c = G.coaches[r.id]; return `<div class="card stc ${c ? '' : 'vac'}"><small>${r.n}</small>${c ? `<b>${esc(c.name)}</b>${cst(c)}<p>${esc(c.style || 'General')}, ${pw(c)}</p><p class="perk">${coachPerkTxt(r.id, c.st || starsOf(c.q))}</p>${isExF(c) ? '<p>One of yours. He never leaves.</p>' : ''}<button class="sm" data-fire="${r.id}">${isExF(c) ? 'Step back' : 'Fire'}</button>` : '<b>Vacant</b><p>Hire somebody below.</p>'}</div>`; }).join('')}</div>
  <h3>Scouts, ${G.scouts.length} of ${maxScouts()}</h3><p class="mut">Scouts find prospects for you. Their reports are under Scouting. Upgrade the Scouting Office to employ more.</p>
  <div class="grid stg">${G.scouts.map(s => `<div class="card stc"><small>${SCOUT_TYPES[s.type].n}</small><b>${esc(s.name)}</b>${cst(s)}<p>${SCOUT_TYPES[s.type].d}</p><p>${pw(s)}</p><button class="sm" data-fscout="${s.id}">Fire</button></div>`).join('')}
  ${G.scoutPool.map(s => `<div class="card stc hire"><small>${SCOUT_TYPES[s.type].n}</small><b>${esc(s.name)}</b>${cst(s)}<p>${SCOUT_TYPES[s.type].d}</p><p>${pw(s)}</p><button class="sm pri" data-hscout="${s.id}">Hire, ${money(s.hire)}</button></div>`).join('')}</div>
  <h3>Coaches for hire</h3><p class="mut">New names every 8 weeks. A better reputation brings better coaches.</p><div class="grid stg">${G.coachPool.map(c => `<div class="card stc hire"><small>${COACH_ROLES.find(r => r.id === c.role).n}</small><b>${esc(c.name)}</b>${cst(c)}<p>${esc(c.style || 'General')}${stl(c) ? `: ${stl(c)}` : ''}</p><p class="perk">${coachPerkTxt(c.role, c.st || starsOf(c.q))}</p><p>${pw(c)}</p><button class="sm pri" data-hire="${c.id}">Hire, ${money(c.hire)}</button></div>`).join('')}</div>`;
}
function vLeagues() {
  const p = promoById(selPromo);
  let body = `<div class="card"><h3 style="color:${p.col}">${esc(p.n)}</h3><p class="mut">${esc(p.desc)} Level: ${lvlName(p.lvl)} · Opponents ~${p.opp[0]}-${p.opp[1]} OVR · ${p.show ? `Purse ${money(p.show)} + ${money(p.win)}` : 'No purse'} · Camp ${money(p.fee)}${p.reqT ? ' · Requires ' + p.reqT : ''}${p.belt ? ' · Title shot after 7 wins here' : ''}</p></div>`;
  if (p.roster) {
    if (typeof ensureRanks === 'function') ensureRanks(); const L = G.ranks[p.id][selWc];
    body += `<div class="tabs">${WCS.map(w => `<button class="sm ${w.id === selWc ? 'pri' : ''}" data-wc="${w.id}">${w.id}</button>`).join('')}</div>
    <div class="card"><table><tr><th>#</th><th>Fighter</th><th>Record</th><th>Age</th><th>OVR</th></tr>${L.map((id, i) => { const f = getF(id); if (!f) return ''; return `<tr class="${isMine(id) ? 'me' : ''}"><td>${i === 0 ? '<b class="chc">C</b>' : i}</td><td>${esc(fname(f))}${isMine(id) ? ' ★' : ''}</td><td>${rec(f.rec.pro)}</td><td>${age(f)}</td><td>${isMine(f.id) ? ovr(f) : oppOvrTxt(f)}</td></tr>`; }).join('')}</table></div>`;
  }
  else if ((p.lvl === 'amateur' || p.lvl === 'semipro') && typeof divTable === 'function') body += `<div class="tabs">${WCS.map(w => `<button class="sm ${w.id === selWc ? 'pri' : ''}" data-wc="${w.id}">${w.id}</button>`).join('')}</div>${divTable(p.lvl, selWc)}`;
  return `<div class="tabs">${PROMOS.map(x => `<button class="sm ${x.id === selPromo ? 'pri' : ''}" data-promo="${x.id}">${esc(x.n)}</button>`).join('')}</div>${body}`;
}
function vMoney() {
  const lw = G.lastWeek || {};
  const rows = [['Memberships', lw.members], ['Purse cuts', lw.purses], ['Sponsorship cuts', lw.sponsors], ...(lw.merch ? [['Merch & seminars', lw.merch]] : []), ['Rent', lw.rent], ['Facility upkeep', lw.upkeep], ['Staff wages', lw.staff], ['Fighter stipends', lw.stipends], ['Diet plans', lw.diets], ['Medical bills', lw.medical], ['Fight camps', lw.fights], ['Loan', lw.loan], ['PPV share', lw.ppv], ['Your other gyms', lw.gyms], ['Your own league', lw.league], ['Prizes and other deals', lw.other], ['Bought for the gym', lw.invest], ['Utilities & bills', lw.bills], ['Business tax', lw.tax]].filter(r => r[1]);
  const mx = Math.max(1, ...G.fin.map(x => Math.abs(x.money)));
  return `<div class="grid"><div class="card"><h3>Last week</h3><table>${rows.map(([n, v]) => `<tr><td>${n}</td><td style="text-align:right" class="${v < 0 ? 'neg' : 'pos'}">${money(v)}</td></tr>`).join('') || '<tr><td class="mut">Advance a week to see your books.</td></tr>'}</table></div>
  <div class="card"><h3>Membership</h3><p>${G.members} members paying <b>${money(G.fee)}/wk</b>. Capacity ${memberCap()}, trending to ${memberTarget()}.</p><div class="row"><button class="sm" data-fee="-2">−£2</button><b>${money(G.fee)}</b><button class="sm" data-fee="2">+£2</button></div><p class="mut">Higher price = more per head, fewer members. Rep, facilities and the Members Lounge grow the base.</p></div>
  <div class="card"><h3>Bank</h3>${G.loan ? `<p>Loan: ${money(G.loan.pay)}/wk, ${wks(G.loan.left)} left.</p>` : `<p class="mut">Borrow ${money(10000 + Math.round(G.rep) * 300)}, repay 118% over 52 weeks.</p><button data-loan>Take loan</button>`}${G.debtWeeks ? `<p class="chip b">In debt ${G.debtWeeks} of ${8 + (G.grace || 0)} weeks. Then the bank closes the gym</p>` : ''}</div>
  <div class="card"><h3>Cash, last year</h3><div style="display:flex;align-items:flex-end;gap:2px;height:90px">${G.fin.slice(-52).map(x => `<i style="flex:1;height:${Math.max(2, Math.abs(x.money) / mx * 100)}%;background:${x.money < 0 ? 'var(--red)' : 'var(--grn)'}"></i>`).join('')}</div></div>${YEAR.list()}</div>`;
}
function campCard(f) {
  if (!f.fight || f.fight.type === 'tourney') return `<div class="card"><h3>Fight camp</h3><p class="mut">Book a fight to set camp intensity, bring in sparring partners, scout the opponent and handle the media.</p></div>`;
  const c = f.fight.camp || {}, op = getF(f.fight.opp);
  return `<div class="card"><h3>Fight camp · vs ${esc(op ? op.last : '?')} · ${Math.max(0, f.fight.wk - G.t)}w</h3>${op && typeof sagaReport === 'function' ? sagaReport(f, op, 1) : ''}
  <label class="mut">Intensity</label><select data-camp="int">${Object.entries(CAMP.int).map(([k, v]) => `<option value="${k}" ${(c.int || 'normal') === k ? 'selected' : ''}>${v.n} — ${v.d}</option>`).join('')}</select>
  <label class="mut">Weight cut</label><select data-camp="cut">${Object.entries(CAMP.cut).map(([k, v]) => `<option value="${k}" ${(c.cut || 'normal') === k ? 'selected' : ''}>${v.n} — ${v.d}</option>`).join('')}</select>
  <label class="mut">Camp location</label><select data-camp="loc" ${c.loc && c.loc !== 'home' ? 'disabled' : ''}>${Object.entries(CAMP_LOC).map(([k, v]) => `<option value="${k}" ${(c.loc || 'home') === k ? 'selected' : ''}>${v.n}${v.c ? ' · ' + money(locCost(f, k)) : ''} — ${v.d}</option>`).join('')}</select>
  <label class="mut">Media approach</label><select data-camp="media"><option value="">Stay quiet</option>${Object.entries(CAMP.media).map(([k, v]) => `<option value="${k}" ${c.media === k ? 'selected' : ''}>${v.n} — ${v.d}</option>`).join('')}</select>
  <div class="row" style="margin-top:8px">${c.spar ? '<span class="chip g">Sparring partners ✓</span>' : `<button class="sm" data-campbuy="spar">Sparring partners ${money(campCost(f, 'spar'))}</button>`}${c.scout ? '<span class="chip g">Opponent scouted ✓</span>' : `<button class="sm" data-campbuy="scout">Scout tape ${money(campCost(f, 'scout'))}</button>`}</div>
  <p class="mut" style="font-size:11px">Partners: +2 striking/wrestling/BJJ. Scouting: +3 IQ, +2 defense, reveals exact opponent stats.</p></div>`;
}
function evoCard(f) {
  const have = f.perks || [];
  return `<div class="card"><h3>Evolution · ${f.ep || 0} pts</h3><p class="mut" style="font-size:11px;margin:0 0 4px">Earned every fight (win 2, finish +1, title +2, loss 1).</p>
  ${Object.keys(PERK_G).map(g => `<label class="mut pkg">${PERK_G[g]}</label>${Object.entries(PERKS).filter(([, p]) => p.g === g).map(([k, p]) => `<div class="row" style="margin:2px 0"><span class="sp"><b>${p.n}</b> <span class="mut" style="font-size:11px">${p.d}</span></span>${have.includes(k) ? '<span class="chip g">✓</span>' : `<button class="sm ${(f.ep || 0) >= p.c ? 'pri' : ''}" data-perk="${k}">${p.c} pts</button>`}</div>`).join('')}`).join('')}
  <label class="mut">Raise a ceiling (+3, 3 pts)</label><div class="row" style="flex-wrap:wrap;gap:4px">${ATTRS.map(([k, n]) => `<button class="sm" data-cap="${k}">${n.split(' ')[0]} ${Math.round(f.pot[k])}</button>`).join('')}</div></div>`;
}
function vLegacy() {
  legacyInit();
  const ti = G.tier, nx = GYM_TIERS[ti + 1], R0 = G.recs;
  const RN = { fastKO: 'Fastest knockout', fastSub: 'Fastest submission', streak: 'Longest win streak', wins: 'Most career wins', belts: 'Most belts', purse: 'Biggest purse', fans: 'Biggest fanbase' };
  const gyms = [{ n: G.gymName, rep: G.rep, w: G.clubRec.w, l: G.clubRec.l, me: 1 }, ...G.gyms].sort((a, b) => b.rep - a.rep);
  return `<div class="grid">${typeof rivalsCard === 'function' ? rivalsCard() : ''}
  <div class="card"><h3>Gym prestige</h3><p style="font:900 italic 26px var(--cond);margin:4px 0;text-transform:uppercase">${GYM_TIERS[ti].n}</p>
  ${nx ? `<p class="mut">Next: <b>${nx.n}</b> — reputation ${nx.rep}${nx.t ? ` and ${nx.t} title${nx.t > 1 ? 's' : ''}` : ''} (you: ${G.rep.toFixed(1)} rep, ${G.titles || 0} titles)</p><div class="bar" style="height:6px;border-radius:4px;background:rgba(130,172,255,.145)"><i style="display:block;height:100%;border-radius:4px;width:${clamp(G.rep / nx.rep * 100, 0, 100)}%;background:linear-gradient(90deg,#ff3b2b,#ffc93c)"></i></div>` : '<p class="mut">The top of the sport. A true legend.</p>'}</div>
  <div class="card"><h3>Gym standings</h3><table><tr><th>Gym</th><th>Rep</th><th>W-L</th></tr>${gyms.map(g => `<tr class="${g.me ? 'me' : ''}"><td>${g.me ? '<b>' + esc(g.n) + '</b>' : `<span style="color:${g.c}">●</span> ${esc(g.n)}`}</td><td>${g.rep.toFixed(1)}</td><td>${g.w}-${g.l}</td></tr>`).join('')}</table></div>
  <div class="card"><h3>Records book</h3>${Object.keys(RN).filter(k => R0[k]).map(k => `<div class="row" style="padding:5px 0;border-bottom:1px solid rgba(130,172,255,.087)"><span class="mut sp">${RN[k]}</span><b>${esc(R0[k].name)}</b><span class="mut" style="margin-left:8px">${esc(R0[k].txt)}</span></div>`).join('') || '<p class="mut">Win fights to set the first gym records.</p>'}</div>
  ${PREST.past()}
  <div class="card"><h3>Hall of Fame${G.hof.length > 9 ? ` <small class="mut">${G.hof.length} fighters</small>` : ''}</h3>${G.hof.slice(0, 40).map(h => `<div style="padding:6px 0;border-bottom:1px solid rgba(130,172,255,.087)"><b>🏛️ ${esc(h.n)}</b>${h.nick ? ` <span class="mut">"${esc(h.nick)}"</span>` : ''}<div class="mut" style="font-size:12px">${h.rec} · ${esc(h.wc)} · inducted year ${h.yr}${h.belts.length ? ' · ' + h.belts.map(esc).join(', ') : ''}</div></div>`).join('') || '<p class="mut">Retired greats are enshrined here: a belt, 8 pro wins or 15 career wins earns a place.</p>'}${G.hof.length > 40 ? `<p class="mut">And ${G.hof.length - 40} more from earlier years.</p>` : ''}</div>
  <div class="card"><h3>Year-end awards</h3>${G.awards.slice(0, 5).map(y => `<div style="padding:6px 0;border-bottom:1px solid rgba(130,172,255,.087)"><b>Year ${y.year}</b>${y.aw.map(a => `<div class="mut" style="font-size:12px">${a.rival ? '✗' : '🏆'} ${esc(a.k)}: <b style="color:${a.rival ? '#9eadcf' : '#fff'}">${esc(a.n)}</b> — ${esc(a.d)}</div>`).join('')}</div>`).join('') || '<p class="mut">Awards are handed out at the end of every year.</p>'}</div>
  </div>`;
}
const goalBar = g => { const [a, z] = g.p(), q = n => n >= 1e6 ? +(n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'k' : Math.max(0, Math.round(n)).toLocaleString('en-GB'); return `<div class="gpb"><i style="width:${clamp(a / z * 100, 0, 100)}%"></i><span>${q(Math.min(a, z))} of ${q(z)}</span></div>`; };
function vGoals() {
  const done = G.goals || [];
  return `<div class="grid gls">${GOALS.slice().sort((a, b) => done.includes(a.id) - done.includes(b.id)).map(g => `<div class="card" style="${done.includes(g.id) ? 'opacity:.55' : ''}"><div class="row"><b class="sp"><span class="gk ${done.includes(g.id) ? 'on' : ''}">${done.includes(g.id) ? '✓' : ''}</span>${esc(g.n)}</b></div><p class="mut" style="margin:4px 0 0">${g.cash ? money(g.cash) : ''}${g.cash && g.rep ? ' · ' : ''}${g.rep ? '+' + g.rep + ' rep' : ''}</p>${g.p && !done.includes(g.id) ? goalBar(g) : ''}</div>`).join('')}</div>`;
}
function vMenu() {
  return `<div class="mgrid">
  <button class="mtile" data-tquit><b>Save & exit</b><span>Back to the main menu</span></button>
  ${G.iron ? '<button class="mtile" disabled><b>Ironman</b><span>Autosave only, no reloading</span></button>' : `<button class="mtile" data-msave><b>Save now</b><span>Slot ${G.slot || 1} · autosaves weekly</span></button>
  <button class="mtile" data-tquit="load"><b>Load career</b><span>Switch save slot</span></button>`}
  <button class="mtile" data-htp><b>How to play</b><span>Quick guide to the game</span></button>
  <button class="mtile" data-bkup><b>Backup & transfer</b><span>Export / import save, restore auto-backup</span></button>
  <button class="mtile" data-tquit="set"><b>Settings</b><span>Sound & graphics</span></button>
  <button class="mtile" data-tquit="new"><b>New career</b><span>Pick an empty or used slot</span></button>
</div>
  ${G.iron ? '' : `<div class="card" style="margin-top:10px"><h3>Backup code</h3><p class="mut">Copy your career to another phone.</p><button class="sm" data-export>Show save code</button><textarea id="savebox" rows="3" style="margin-top:6px" placeholder="Paste a save code to load it"></textarea><div class="row" style="margin-top:6px"><button class="sm" data-copy>Copy</button><button class="sm" data-import>Load code</button></div></div>`}`;
}

// ---------- Input ----------
document.addEventListener('click', e => {
  const t = e.target.closest('button,[data-open],[data-sheet],[data-train],[data-trainall],[data-hist]'); if (!t) return;
  const d = t.dataset;
  if ('next' in d) { nextWeek(); return; }
  if (d.nav) { d.nav === 'home' ? closeSheet() : openSheet(d.nav); return; }
  if (d.mode) { mode = d.mode; sheet = null; render(); return; }
  if ('train' in d) { openSheet('train'); return; }
  if ('hist' in d) { const f = heroF(); if (f) { selF = f.id; openSheet('fighter'); } else openSheet('scout'); return; }
  if (d.sheet) { if (d.sheet === 'leagues' && sheet !== 'leagues') { const mf = G.fighters.find(f => f.level !== 'youth'); if (mf) { selWc = mf.wc; selPromo = mf.promo ? mf.promo.id : mf.level === 'semipro' ? 'icc' : 'ram'; } } sheet === d.sheet ? closeSheet() : openSheet(d.sheet); return; }
  if (d.open) { selF = d.open; const hi = G.fighters.findIndex(x => x.id === d.open); if (hi >= 0) heroIdx = hi; openSheet('fighter'); return; }
  if (d.accept) {
    const o = G.offers.find(x => x.id === d.accept), f = o && G.fighters.find(x => x.id === o.fid);
    if (o && f && !['renew', 'contract', 'spons', 'gymsp', 'surgery'].includes(o.type) && !available(f)) {
      const n = fname(f), r = f.inj ? `${n} is injured (${f.inj.wk || '?'} wk${f.inj.wk === 1 ? '' : 's'} left) and can't take this fight` : f.fight ? `${n} is already booked for a fight` : f.susp > 0 ? `${n} is suspended for ${f.susp} more week${f.susp === 1 ? '' : 's'}` : `${n} needs rest: ${Math.max(1, restWk(f) - (G.t - f.lastFight))} more week${3 - (G.t - f.lastFight) === 1 ? '' : 's'} before fighting again`;
      toast('⚠️ ' + r); render(); return;
    }
    const had = f && f.fight; acceptOffer(d.accept);
    if (G.offers.some(x => x.id === d.accept)) { if (!document.querySelector('#modal.on')) toast("⚠️ Couldn't accept this offer right now"); }
    else if (o && f && f.fight && !had) { const q = getF(f.fight.opp), w = f.fight.wk - G.t; toast(`🥊 Booked: ${f.last}${q ? ` v ${q.last}` : ''}, ${w > 1 ? `in ${w} weeks` : 'next week'}`); }
    else if (o && !document.querySelector('.toast')) toast(o.type === 'renew' ? `✍️ ${f.last} stays with you` : o.type === 'contract' ? `✍️ ${f.last} signs with ${promoById(o.pid).n}` : o.type === 'surgery' ? `🏥 ${f.last} goes in for surgery` : '✅ Deal done');
    render(); return;
  }
  if (d.decline) { declineOffer(d.decline); render(); return; }
  if (d.trainf) { const f = G.fighters.find(x => x.id === d.trainf); const err = f && trainNow(f); if (err) toast(err); render(); return; }
  if ('restall' in d) { let n = 0; for (const f of untrained()) { restNow(f); n++; } if (n) toast(`😴 ${n} fighter${n > 1 ? 's' : ''} resting this week: fatigue down`); save(); render(); return; }
  if ('trainall' in d) { const u = untrained(); autoTrain(); const r = u.filter(f => f.restWk === G.t).length; if (r) toast(`${u.length - r} trained. ${r} too tired, resting`); render(); return; }
  if (d.lead) { toast(approachLead(d.lead, +d.m)); render(); return; }
  if (d.hscout) { const err = hireScout(d.hscout); if (err) toast(err); render(); return; }
  if (d.fscout) { fireScout(d.fscout); render(); return; }
  if ('bk' in d) { const f = G.fighters.find(x => x.id === selF); if (f) toast(seekBareKnuckle(f)); render(); return; }
  if (d.neg) { const o = G.offers.find(x => x.id === +d.neg || x.id === d.neg); if (o && o.show && o.type !== 'renew') { negDlg(o); return; } toast(negotiate(d.neg)); save(); render(); return; }
  if (d.negask) { const pv = +$('#negp').value; closeModal(); toast(negotiatePct(G.offers.find(x => String(x.id) === d.negask)?.id, pv)); save(); render(); return; }
  if (d.perk || d.cap || d.campbuy) { const f = G.fighters.find(x => x.id === selF); if (!f) return; const err = d.perk ? buyPerk(f, d.perk) : d.cap ? raiseCap(f, d.cap) : setCamp(f, d.campbuy); if (err) toast(err); render(); return; }
  if (d.host) { const t = G.tier || 0, c = showCost(); if (G.money < c) return toast(`You need ${money(c)}`); confirmBox(`Put on a fight night at your gym for ${money(c)}? It brings about ${6 + t * 4} members and ${(1.5 + t * .6).toFixed(1)} reputation, and every fighter gets more hype and fans.`, () => { toast(hostShow()); render(); }); return; }
  if (d.sign) { const err = signRecruit(d.sign); if (err) toast(err); render(); return; }
  if (d.eq) { const err = upgradeEq(d.eq); if (err) toast(err); render(); return; }
  if (d.up) { const err = upgradeFac(d.up); if (err) toast(err); render(); return; }
  if (d.hire) { const err = hireCoach(d.hire); if (err) toast(err); render(); return; }
  if (d.fire) { fireCoach(d.fire); render(); return; }
  if (d.promo) { selPromo = d.promo; const mf = G.fighters.find(f => f.level === promoById(d.promo).lvl) || G.fighters[0]; if (mf) selWc = mf.wc; render(); return; }
  if (d.wc) { selWc = d.wc; render(); return; }
  if (d.fee) { G.fee = clamp(G.fee + +d.fee, 4, 40); save(); render(); return; }
  if ('loan' in d) { const err = takeLoan(); if (err) toast(err); render(); return; }
  if (d.promote) { const f = G.fighters.find(f => String(f.id) === d.promote); const to = f && canPromote(f).to, need = to === 'pro' ? 62 : 48;
    if (to && ovr(f) < need && !d._ok) { confirmBox(`${f.last} is OVR ${ovr(f)}. Most ${to === 'pro' ? 'pros' : 'semi-pros'} are ${need}+ — he'll likely lose a lot and his hype will drop. Promote anyway?`, () => { promote(f); toast(`⬆ ${BELT.upTxt(f)}`); render(); }); return; }
    if (f && canPromote(f).to) { promote(f); toast(`⬆ ${BELT.upTxt(f)}`); } render(); return; }
  if (d.release) { const f = G.fighters.find(x => x.id === d.release); const old = age(f) > PRIME; confirmBox(`Release ${fname(f)}? ${old ? `He is ${age(f)}, so he stops fighting for good.` : 'He leaves for good.'}`, () => { if (old) { retireToCoach(f); f._bye = 'retire'; } releaseFighter(f); save(); openSheet('roster'); }); return; }
  if ('export' in d) { $('#savebox').value = exportSave(); return; }
  if ('copy' in d) { navigator.clipboard?.writeText($('#savebox').value).then(() => toast('Copied'), () => { $('#savebox').select(); toast('Select and copy manually'); }); return; }
  if ('import' in d) { try { importSave($('#savebox').value); toast('Save loaded'); closeSheet(); } catch (er) { toast('That code is not a valid save'); } return; }
  if (d.qtf) { const f = G.fighters.find(x => String(x.id) === d.qtf); if (!f) return; modal(`<h2 style="margin:0">Training focus</h2><p class="mut" style="margin:2px 0 10px">${esc(fname(f))} · now <b>${(FOCUS[f.focus] || FOCUS.balanced).n}</b></p><div class="qtf">${Object.entries(FOCUS).map(([k, o]) => `<button class="${(f.focus || 'balanced') === k ? 'pri' : ''}" data-tf="${f.id}" data-tk="${k}"><b>${o.n}<em>${o.fat > 0 ? '+' : '−'}${Math.abs(o.fat)} 💤</em></b><small>${k === 'balanced' ? 'A bit of everything' : Object.entries(o.w).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([a]) => (ATTRS.find(t => t[0] === a) || [a, a])[1].toLowerCase()).join(', ') || 'Recover, no training'}</small></button>`).join('')}</div><div class="row" style="margin-top:10px"><label class="mut"><input type="checkbox" id="qtfall"> Apply to whole squad</label><span class="sp"></span><button id="qtfx">Close</button></div>`); $('#qtfx').onclick = closeModal; return; }
  if (d.tf) { const all = $('#qtfall') && $('#qtfall').checked; for (const f of G.fighters) if (all ? f.level !== 'youth' || String(f.id) === d.tf : String(f.id) === d.tf) f.focus = d.tk; if ($('#modal').classList.contains('on') && $('.qtf')) { closeModal(); toast(`Training focus: ${FOCUS[d.tk].n}${all ? ' (whole squad)' : ''}`); } save(); render(); return; }
  if ('tquit' in d) { save(); closeSheet(); showTitle(d.tquit || undefined); return; }
  if ('msave' in d) { if (save()) toast('Saved to slot ' + (G.slot || 1)); return; }
  if ('new' in d) { confirmBox('Start a new career? Your current save will be lost.', () => { newGame($('#newname').value.trim() || 'Iron Will MMA', $('#newcountry').value); closeSheet(); showPicker(); }); return; }
});
$('#sclose').onclick = closeSheet; $('#veil').onclick = closeSheet;
document.addEventListener('change', e => {
  if (e.target.dataset.tfocus) { const f = G.fighters.find(x => x.id === e.target.dataset.tfocus); if (f) { f.focus = e.target.value; save(); } return; }
  const f = G.fighters.find(x => x.id === selF); if (!f) return;
  if (e.target.dataset.camp) { setCamp(f, e.target.dataset.camp, e.target.value); render(); return; }
  const s = e.target.dataset.set; if (!s) return;
  if (s === 'wc') DEALS.move(f, e.target.value); else f[s] = e.target.value;
  save(); render();
});
$('#gymc').addEventListener('pointerup', e => {
  if (R3D.ok) return;
  const v = gym.view; if (!v || mode !== 'gym') return;
  const x = (e.clientX - v.ox) / v.s, y = (e.clientY - v.oy) / v.s;
  const h = gym.hits.find(h => x >= h.x - 10 && x <= h.x + h.w + 10 && y >= h.y && y <= h.y + h.h);
  if (h) { selF = h.id; openSheet('fighter'); }
});
function nextWeek() {
  if (fightQueue.length || fightOn || G.over) return;
  if (G.picks) return showPicker();
  if (window.INBOX) INBOX.clear();
  const was = new Set(G.offers.map(o => o.id)), m0 = G.money, due = oneSave(() => { autoTrain(); return advanceWeek(); });
  fightQueue = due.slice();
  render();
  if (sheet && !due.length && !G.over) { const n = G.offers.filter(o => !was.has(o.id)).length, d = Math.round(G.money - m0); toast(`📅 Week ${(G.t - 1) % 52 + 1}. ${d < 0 ? '−' : '+'}${money(Math.abs(d))}${n ? `, ${n} new offer${n > 1 ? 's' : ''}` : ''}`); }
  showEvents(runQueue);
}
function showEvents(then) { if (window.INBOX) INBOX.take(); if (!G.events.length) return then(); const go = () => showEvents(then); window.INBOX ? INBOX.auto(go) : openEvent(go); }
function openEvent(then) { // the first event in the queue, then carry on
  const e = G.events[0]; if (!e) return then();
  if (e.type === 'legacy') {
    G.events.shift(); save();
    if (e.kind === 'tier') modal(`<div class="celeb"><div class="cb">🏛️</div><h2>Gym promoted!</h2><p style="font:900 italic 30px var(--cond);text-transform:uppercase;color:#ffc93c;margin:4px 0">${GYM_TIERS[e.tier].n}</p><p class="mut">Your reputation has grown. Bonus: ${money(e.cash)}.</p><button class="pri" id="lgok">Let's go</button></div>`);
    else if (e.kind === 'season') modal(HOOK.seasonH(e));
    else if (e.kind === 'report') { const r = YEAR.of(e.year); if (!r) return then(); modal(YEAR.html(r)); }
    else modal(`<div class="celeb"><div class="cb">🏆</div><h2>Year ${e.year} awards</h2>${e.aw.map(a => `<div class="awr ${a.rival ? 'rv' : ''}"><small>${esc(a.k)}</small><b>${esc(a.n)}</b><span>${esc(a.d)}</span></div>`).join('')}<button class="pri" id="lgok">Continue</button></div>`);
    if (e.kind !== 'report') R3D.sfx && R3D.sfx.roar && R3D.sfx.roar();
    $('#lgok').onclick = () => { closeModal(); render(); then(); }; return;
  }
  if (e.type === 'grow') return GROW.event(e, then); // season plan, gym night
  if (e.type === 'cup') return WCUP.event(e, then); // the World Gym Cup
  if (e.type === 'keep') return KEEP.event(e, then); // the last stand
  if (e.type === 'bye') return BYE.event(e, then); // somebody has left the gym
  if (e.type === 'story') {
    const d = storyModalData(e); if (!d) { G.events.shift(); return then(); }
    modal(`<h2>${d.S.icon} ${esc(d.title)}</h2><div class="frow">${d.S.pic ? d.S.pic(e) : fig(d.f, 90)}<div class="sp"><p>${esc(d.text)}</p>${d.S.pic ? '' : `<span class="chip">${esc(d.f.first)} ${esc(d.f.last)} · ${PERS[persOf(d.f)].n}</span>`}</div></div><div class="evc${d.choices.length > 4 ? ' c3' : ''}">${d.choices.map((c, i) => `<button class="evo" data-evi="${i}"><b>${esc(c.t)}</b><small>${esc(c.d)}</small></button>`).join('')}</div>`);
    document.querySelectorAll('[data-evi]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const msg = storyAnswer(+b.dataset.evi); closeModal(); if (msg) toast(msg); render(); then(); });
    return;
  }
  const f = e.f;
  modal(`<h2>👀 One of your members looks promising</h2><div class="frow">${fig(f, 90)}<div class="sp"><p><b>${esc(fname(f))}</b>, ${age(f)}, ${ft(f.h)}, ${f.wt} lb (${bodyType(f)}) ${esc(e.line)}.</p><p class="mut">Striking ~${Math.round(f.a.str / 5) * 5} · Grappling ~${Math.round((f.a.grp + f.a.wre) / 10) * 5} · Potential: unknown. Roster ${G.fighters.length}.</p><div>${(f.tt || []).map(ttChip).join('')}</div></div></div><p>Ask him to take a fight?</p><div class="row"><button id="eno">Not now</button><span class="sp"></span><button class="pri" id="eyes">Ask him</button></div>`);
  $('#eno').onclick = () => { memberAnswer(false); closeModal(); then(); };
  $('#eyes').onclick = () => { const m = memberAnswer(true); if (m) toast(m); closeModal(); render(); then(); };
}
function showPicker() {
  if (!G.picks) return; if (window.liftPicks) liftPicks(); const jr = G.fighters.find(f => f.level === 'youth');
  modal(`<div id="fs" class="pks"><div class="pkh1"><h2>${jr ? `${esc(jr.first)} is in. Now an adult` : 'Choose your first fighter'}</h2><p>${jr ? `${esc(jr.first)} can fight at 16. Sign somebody who can fight now. <button class="sm" data-jonly>Start with just ${esc(jr.first)}</button>` : 'Six hopefuls walked in this week. Some have real gifts, some never will. You find out in the cage.'}</p></div>
  <div class="grid ogrid pickr">${G.picks.map(f => prospect(f, `<button class="ne" data-pick="${f.id}">Sign ${esc(f.first)}</button>`, `${(f.tt || []).map(ttChip).join('')}${f.traits.length ? `<span class="chip">${TRAITS[f.traits[0]].n}${f.traits.length > 1 ? ' +?' : ''}</span>` : ''}`)).join('')}
  <div class="card off own"><div class="po one"><div class="bgc"><b>Create<br>your own</b></div></div><div class="tx"><p>${jr ? 'Name, country, weight class, style and age.' : 'Pick his name, face, country and style. From 12 years old: a junior grows up in your gym and fights at 16.'}</p></div><div class="bt"><button class="ne" id="mkf">Fighter creator</button></div></div></div></div>`, true);
  $('#mkf').onclick = () => { closeModal(); showCreator(); };
  document.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { choosePick(b.dataset.pick); closeModal(); heroIdx = 0; render(); let s = 0; try { s = localStorage.getItem('mmaHtp'); } catch (e) { } if (s) toast('Choose his training, then advance the week'); }); // a new player gets the guide instead
}
const FOC_UI = { balanced: ['BAL', 'All-round'], striking: ['STR', 'Striking · speed · defence'], grappling: ['BJJ', 'Submissions'], wrestling: ['WRS', 'Takedowns · cardio'], strength: ['PWR', 'Power · chin'], cardio: ['CAR', 'Cardio · speed'], sparring: ['SPR', 'IQ · defence · risky'], film: ['IQ', 'Fight IQ · defence'], rest: ['RST', 'Recover fatigue'] };
function vTrain() {
  if (!G.fighters.length) return '<div class="empty"><b>No fighters yet</b><span>Sign your first prospect in Scouting.</span></div>';
  const unt = untrained().length;
  return `<div class="trhead"><p class="mut">Pick a focus for each fighter. They train by themselves when you advance the week, and tired ones rest.</p>${unt ? `<button class="pri big" data-trainall>Train now (${unt})</button>` : '<span class="chip g">✓ All trained</span>'}</div>
  <div class="trlist">${G.fighters.map(f => { const done = f.trained === G.t, fat = Math.round(f.fatigue), fc = fat > 60 ? 'var(--red)' : fat > 35 ? 'var(--gold)' : 'var(--grn)';
    return `<div class="card trc ${done ? 'done' : ''}"><div class="trl">${fig(f, 64)}<div class="sp"><h3>${esc(fname(f))}</h3><div class="mut">${f.fight ? `<b class="gy">${f.fight.wk - G.t <= 0 ? 'Fight week' : f.fight.wk - G.t === 1 ? 'Fight next week' : `Fight in ${f.fight.wk - G.t} weeks`}</b>` : `${bodyType(f)}, ${f.wt} lb`}</div>
      <div class="fatb"><span>Fatigue</span><div><i style="width:${Math.min(100, fat)}%;background:${fc}"></i></div><b style="color:${fc}">${fat}</b></div></div><div class="ovr">${ovr(f)}<small>OVR</small></div></div>${window.DIET ? DIET.warn(f) + DIET.btn(f) : ''}
    ${f.inj ? `<div class="injbox">Injured: ${esc(f.inj.n)} · ${wks(f.inj.wk)} — rehab only</div>` : done ? `<div class="trdone"><span class="chip g">✓ Trained · ${esc(FOCUS[f.focus]?.n || '')}</span>${f.lastGain ? `<span class="gain">${esc(f.lastGain)}</span>` : ''}</div>`
      : `<div class="foc">${Object.entries(FOCUS).map(([k, v]) => `<button class="ft ${f.focus === k ? 'on' : ''} ${v.inj > 1.5 ? 'risk' : ''}" data-tf="${f.id}" data-tk="${k}"><b>${FOC_UI[k] ? FOC_UI[k][0] : k.slice(0, 3).toUpperCase()}</b><span>${v.n}</span><small>${FOC_UI[k] ? FOC_UI[k][1] : ''}</small></button>`).join('')}</div>
      <button class="pri trb" data-trainf="${f.id}">Train ${esc(FOCUS[f.focus]?.n || '')}</button>`}</div>`; }).join('')}</div>`;
}
$('#hprev').onclick = () => { heroIdx--; render(); };
$('#hnext').onclick = () => { heroIdx++; render(); };
$('#heroc').onclick = () => { if (sheet) return; const f = heroF(); if (f) { selF = f.id; openSheet('fighter'); } };

// ---------- Gym loop ----------
const gcv = $('#gymc');
function sizeGym() { const dpr = Math.min(2, window.devicePixelRatio || 1); gcv.width = Math.round(innerWidth * dpr); gcv.height = Math.round(innerHeight * dpr); }
if (!R3D.ok) sizeGym(); else R3D.gymInit(gcv, id => { if (mode !== 'gym') return; selF = id; const hi = G.fighters.findIndex(x => x.id === id); if (hi >= 0) heroIdx = hi; openSheet('fighter'); });
window.addEventListener('resize', () => { if (R3D.ok) return; sizeGym(); const fc = $('#fightc'); if (fc) sizeFight(fc); });

// ---------- Modal ----------
function negDlg(o) {
  const f = G.fighters.find(x => x.id === o.fid);
  modal(`<h3>Negotiate purse</h3><p class="mut">${esc(fname(f))} · hype ${Math.round(f.hype || 0)} · ${fansTxt(f.fans || 0)} fans. More fame and hype = more leverage.</p>
  <p>Current: <b>${money(o.show)}</b> + <b>${money(o.win)}</b></p>
  <input type="range" id="negp" min="5" max="60" step="5" value="15" style="width:100%">
  <p>Ask for <b id="negv"></b> → <b id="nega"></b><br><span class="mut">Chance they agree: </span><b id="negc"></b> <span class="mut">(they may counter, or walk away if you push too hard)</span></p>
  <div class="row"><button class="sm" id="negx">Cancel</button><button class="sm pri" data-negask="${o.id}">Ask</button></div>`);
  const upd = () => { const p = +$('#negp').value, k = 1 + p / 100, c = negChance(o, f, p); $('#negv').textContent = `+${p}%`; $('#nega').textContent = `${money(Math.round(o.show * k / 50) * 50)} + ${money(Math.round(o.win * k / 50) * 50)}`; $('#negc').textContent = Math.round(c * 100) + '%'; $('#negc').style.color = c > .6 ? 'var(--grn)' : c > .3 ? 'var(--gold)' : 'var(--red)'; };
  $('#negp').oninput = upd; upd(); $('#negx').onclick = closeModal;
}
function modal(html, full) { $('#modal').innerHTML = full ? html : `<div class="dlg">${html}</div>`; $('#modal').classList.add('on'); if (window.INBOX) INBOX.deco(); drawPortraits($('#modal')); enhanceSelects($('#modal')); toastAt(); }
function closeModal() { $('#modal').classList.remove('on'); $('#modal').innerHTML = ''; document.body.dataset.tp = ''; if (fightOn && typeof Music !== 'undefined') Music.menu(); fightOn = false; if (R3D.ok) R3D.fightDispose(); }
function confirmBox(msg, ok) {
  modal(`<p>${esc(msg)}</p><div class="row"><span class="sp"></span><button id="cno">Cancel</button><button class="pri" id="cyes">Confirm</button></div>`);
  $('#cno').onclick = closeModal; $('#cyes').onclick = () => { closeModal(); ok(); };
}

// ---------- Fight night ----------
function weighIn(f) { setDef(f); const ci = cutInfo(f); if (ci.miss && !f.fight.wg) { f.fight.show = Math.round(f.fight.show * .8); f.morale -= 8; log(`⚖️ ${fname(f)} MISSED WEIGHT and forfeits 20% of his purse.`, 'bad'); } f.fight.wg = 1; return ci; }
function pushedCut(f, ci) { if (f.fight.camp && f.fight.camp.cut === 'hard' && !ci.miss && R() < .12) { f.fight.show = Math.round(f.fight.show * .8); f.morale -= 8; log(`⚖️ ${fname(f)} pushed the cut too far and MISSED WEIGHT (−20% purse).`, 'bad'); } }
const boutOpt = (f, opp, p, plan) => ({ rounds: p.lvl === 'pro' ? 5 : f.fight.rounds, plans: [plan || f.plan || 'balanced', autoPlan(opp)], mine: [true, false], title: f.fight.title, bk: p.lvl === 'bk', fire: f.fight.fire || 0 });
function quickAll(list) { // several fights in one week: every result on one screen
  const L = []; for (const f of list) { const opp = f.fight && getF(f.fight.opp); if (!opp) continue; const p = promoById(f.fight.pid); pushedCut(f, weighIn(f));
    const res = simFight(f, opp, boutOpt(f, opp, p)), w = res.winner === 0, d = res.winner === -1, purse = f.fight.show + (w ? f.fight.win : 0), cut = Math.round(purse * f.contract.cut / 100), t = f.fight.title && setDef(f) | 2; f.lastDepth = null; applyResult(f, res); L.push({ f, opp, p, res, w, d, cut, t }); }
  fightQueue = fightQueue.filter(x => !list.includes(x)); const n = L.filter(x => x.w).length, l = L.filter(x => !x.w && !x.d).length, sum = L.reduce((s, x) => s + x.cut, 0);
  modal(`<h2>${n} win${n === 1 ? '' : 's'}, ${l} defeat${l === 1 ? '' : 's'}</h2><div class="qall">${L.map(x => `<div class="${x.w ? 'w' : x.d ? 'd' : 'l'}">${fig(x.f, 44)}<span><b>${x.w ? 'WIN' : x.d ? 'DRAW' : 'LOSS'}</b>${esc(x.f.last)} v ${esc(x.opp.last)}${x.w && x.t ? ` 🏆 ${x.t & 1 ? 'And still' : 'And new'} champion` : ''}<small>${esc(x.p.n)}. ${x.res.method}${x.res.method === 'Decision' ? '' : `, round ${x.res.round}`}${x.f.inj ? `. <em>Injured: ${esc(x.f.inj.n)}, ${x.f.inj.wk}w</em>` : ''}</small></span><u>${x.cut ? '+' + money(x.cut) : ''}</u></div>`).join('')}</div><div class="row"><span class="mut sp">${sum ? `The gym takes ${money(sum)}` : ''}</span><button class="pri" id="cont">Continue</button></div>`);
  $('#cont').onclick = () => { closeModal(); runQueue(); }; hud();
}
function runQueue() {
  const f = fightQueue.shift();
  if (!f) { closeModal(); render(); if (INBOX.now() && GROW.pending()) return GROW.show(runQueue); if (KEEP.pending()) return KEEP.show(runQueue); if (window.LEAGUE && LEAGUE.pending()) return LEAGUE.show(runQueue); if (G.over) { if (G.iron) { deleteSlot(G.slot || 1); NOSAVE = true; } modal(`<h2>Game over</h2>${HOOK.overH()}<div class="row"><button id="ovpk">Founder perks</button><span class="sp"></span><button class="pri" id="again">Start again</button></div>`); $('#again').onclick = () => { closeModal(); showTitle('new'); }; $('#ovpk').onclick = () => { closeModal(); showTitle('perk'); }; } return; }
  if (!f.fight || !G.fighters.includes(f)) return runQueue();
  const opp = getF(f.fight.opp); const p = promoById(f.fight.pid);
  if (f.fight.type === 'tourney') { if (window.YOUTH) return YOUTH.day(f, runQueue);
    const res = simTourney(f); applyResult(f, res);
    modal(`<h2>${esc(p.n)}</h2><div class="frow">${fig(f, 70)}<p>${esc(fname(f))} finished: <b style="color:var(--gold)">${['', 'GOLD 🥇', 'SILVER 🥈', 'BRONZE 🥉', 'Out in the first round'][res.place]}</b></p></div><div class="row"><span class="sp"></span><button class="pri" id="cont">Continue</button></div>`);
    $('#cont').onclick = () => { closeModal(); runQueue(); }; return;
  }
  if (!opp) { f.fight = null; return runQueue(); }
  fightOn = true;
  const ci = weighIn(f), rest = fightQueue.filter(x => x.fight && x.fight.type !== 'tourney' && getF(x.fight.opp));
  const rowT = (l, a, b, hi) => `<div class="${hi === 0 ? 'w' : ''}">${a}</div><div class="l">${l}</div><div class="${hi === 1 ? 'w' : ''}">${b}</div>`;
  const cmp = (a, b) => a > b ? 0 : b > a ? 1 : -1;
  const sct = f.fight.camp && f.fight.camp.scout, ap = v => sct ? Math.round(v) : Math.round(v / 5) * 5, oo = ap(ovr(opp));
  modal(`<div id="fs"><div class="tape">
  <div class="side">${fig(f, 230).replace('<canvas', '<canvas data-rim="1"')}<div class="fname" style="--n:${nLen(f.last)}">${esc(f.first)}<b>${esc(f.last)}</b></div><div class="mut">${f.nick ? '"' + esc(f.nick) + '", ' : ''}<span class="nw">${f.c}, ${rec(f.level === 'pro' ? f.rec.pro : allRec(f))}</span></div></div>
  <div class="mid"><div class="th">${f.fight.title || f.fight.defense ? `<img src="${beltImg(BELT.lg(f.fight))}" alt="">` : ''}<div><b>${f.fight.sf ? 'Superfight' : f.fight.defense ? 'Title defence' : f.fight.title ? 'Title fight' : f.rival === opp.id ? 'Grudge match' : 'Fight night'}</b><span>${esc(p.n)}, ${f.fight.rounds} rounds</span></div></div>
  ${HOOK.stakes(f, opp)}<div class="tt">${rowT('Age', age(f), age(opp))}${rowT('Height', ft(f.h), ft(opp.h), cmp(f.h, opp.h))}${rowT('Reach', f.reach + '"', opp.reach + '"', cmp(f.reach, opp.reach))}${rowT('Overall', ovr(f), '~' + oo, cmp(ovr(f), oo))}${rowT('Striking', Math.round(f.a.str), '~' + ap(opp.a.str), cmp(f.a.str, opp.a.str))}${rowT('Power', Math.round(f.a.pow), '~' + ap(opp.a.pow), cmp(f.a.pow, opp.a.pow))}${rowT('Wrestling', Math.round(f.a.wre), '~' + ap(opp.a.wre), cmp(f.a.wre, opp.a.wre))}${rowT('BJJ', Math.round(f.a.grp), '~' + ap(opp.a.grp), cmp(f.a.grp, opp.a.grp))}${rowT('Stance', f.stance, opp.stance)}</div>
  <p class="mut" style="text-align:center;margin:6px 0">${ci.over > 0 ? `Cut ${ci.over.toFixed(1)}%` : 'No weight to cut'} ${ci.pen > 0 ? `<span class="chip b">−${Math.round(ci.pen)} cardio</span>` : '<span class="chip g">made weight easily</span>'}, fatigue ${Math.round(f.fatigue)}${ci.miss ? ' <span class="chip b">MISSED WEIGHT</span>' : ''}</p>
  ${typeof sagaReport === 'function' ? sagaReport(f, opp) : ''}
  <div class="prego"><select id="gp">${Object.entries(PLANS).map(([k, v]) => { const ft = typeof sgFit === 'function' ? sgFit(k, opp) : 0; return `<option value="${k}" ${f.plan === k ? 'selected' : ''}>Gameplan: ${v}${ft > 0 && f.fight.camp && f.fight.camp.scout ? ' ★ exploits him' : ft < 0 ? ' ⚠ risky' : ''}</option>`; }).join('')}</select><div class="row">${rest.length ? `<button id="qall">All ${rest.length + 1}<small>Every result</small></button>` : ''}<button id="quick">Quick<small>Result only</small></button><button id="watch">Watch<small>Whole fight</small></button><button class="pri" id="kmb">Key moments<small>You decide</small></button></div></div></div>
  <div class="side r">${fig(opp, 230).replace('<canvas', '<canvas data-flip="1" data-rim="1"')}<div class="fname" style="--n:${nLen(opp.last)}">${esc(opp.first)}<b>${esc(opp.last)}</b></div><div class="mut">${opp.nick ? '"' + esc(opp.nick) + '", ' : ''}<span class="nw">${opp.c}, ${rec(opp.rec.pro.w + opp.rec.pro.l ? opp.rec.pro : allRec(opp))}</span></div></div>
  </div></div>`, true);
  const go = watch => {
    pushedCut(f, ci); const opt = boutOpt(f, opp, p, $('#gp').value);
    if (watch === 'km') KEEP.play(f, opp, p.n, opt, res => finish(f, opp, p, res));
    else if (watch) { opt.snap = 1; const m = makeFight(f, opp, opt); m.tick(); watchFight(f, opp, p, m, opt); }
    else finish(f, opp, p, simFight(f, opp, opt));
  };
  if (rest.length) $('#qall').onclick = () => { f.plan = $('#gp').value; quickAll([f, ...rest]); };
  $('#quick').onclick = () => go(false); $('#watch').onclick = () => go(true); $('#kmb').onclick = () => go('km');
}
function sizeFight(cv) { const dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr); }

function watchFight(f, opp, p, m, opt) {
  if (typeof Music !== 'undefined') Music.walk();
  let res = null; const evs = m.ev; m.now = (evs[0] || {}).tt; // the numbers on screen belong to the moment on screen
  modal(`<div id="fs" class="wf"><canvas id="fightc"></canvas>
  <div class="fhud"><div>${fig(f, 60)}<div class="nm">${esc(f.last.toUpperCase())}<span class="cutb" id="c0"></span></div><div class="bar"><i id="h0" style="width:100%;background:var(--grn)"></i></div><div class="bar" style="height:5px"><i id="s0" style="width:100%;background:var(--blu)"></i></div></div>
  <div class="clock" id="clk">R1 5:00</div><div class="mom"><i id="mom"></i></div>
  <div class="r">${fig(opp, 60)}<div class="nm"><span class="cutb" id="c1"></span>${esc(opp.last.toUpperCase())}</div><div class="bar"><i id="h1" style="width:100%;background:var(--grn);left:auto;right:0"></i></div><div class="bar" style="height:5px"><i id="s1" style="width:100%;background:var(--blu);left:auto;right:0"></i></div></div></div>
  <div class="lower" id="pbp"><div>${esc(p.n)}: ${esc(fname(f))} v ${esc(fname(opp))}</div></div>
  <div class="fctl"><button class="sm" id="vtog"></button><button class="sm" data-sp="1">1×</button><button class="sm pri" data-sp="2">2×</button><button class="sm" data-sp="4">4×</button><button class="sm" id="skip">Skip</button></div>
  <div id="cmt"><div id="cmtl"></div>${ARENA.html(f, opp)}<div id="cst"></div></div><div id="calls">${[["pressure","Pressure"],["takedown","Takedown"],["body","Body work"],["counter","Counter"],["survive","Survive"],["ko","Look for the KO"],["finish","Finish him!"]].filter(x => !(p.lvl === "bk" && x[0] === "takedown")).map(([k, n]) => `<button data-call="${k}">${n}</button>`).join("")}<span id="callcd"></span></div><div id="fban"></div><div id="fsub"></div><div id="kmo"></div><div id="corner"></div></div>`, true);
  const cv = $('#fightc'); sizeFight(cv);
  const v = makeFightView(f, opp, ['#b3261e', '#1d4fa3']); v.promo = p.n.toUpperCase(); v.bk = p.lvl === 'bk';
  if (R3D.ok) R3D.fightInit(cv, v, p.n, f, opp);
  // commentary is the default fight view; 3D is an opt-in toggle (remembered)
  let cm = !R3D.ok || localStorage.getItem('mmaView') !== '3d';
  const rpl = () => !cm && R3D.replaying && R3D.replaying();
  const setView = () => { $('#fs').classList.toggle('cm', cm); $('#vtog') && ($('#vtog').textContent = cm ? '📺 Watch 3D' : '📝 Commentary'); };
  setView(); if (!R3D.ok) $('#vtog').remove();
  $('#vtog') && ($('#vtog').onclick = e => { e.stopPropagation(); cm = !cm; localStorage.setItem('mmaView', cm ? 'c' : '3d'); if (cm && R3D.replayStop) R3D.replayStop(); setView(); });
  let speed = 2, i = 0, last = performance.now(), nextAt = 0, done = false, ended = false;
  // ---- introductions + tale of the tape ----
  const odds = (() => { const d = ovr(f) - ovr(opp), pa = clamp(1 / (1 + Math.exp(-d / 7)), .04, .96); const am = q => Math.round(q * 100) + '%'; return [am(pa), am(1 - pa)]; })();
  const rowT = (l, a, b) => `<tr><td>${a}</td><th>${l}</th><td>${b}</td></tr>`;
  const card = (F, side) => { setTimeout(() => $('#intro') && drawPortraits($('#intro')), 0); return `<div class="icard ${side}">${fig(F, 200).replace('<canvas', '<canvas data-rim="1"')}<div><div class="icorner">${side === 'a' ? 'Red corner' : 'Blue corner'}</div><div class="iname">${esc(F.first)}<b>${esc(F.last)}</b></div><div class="irec">${rec(F.level === 'pro' ? F.rec.pro : allRec(F))}, ${esc(COUNTRY_N[F.c] || F.c || '')}</div></div></div>`; };
  const introBase = [
    [0, () => { v.intro = { who: 0 }; $('#intro').innerHTML = card(f, 'a'); R3D.sfx.crowd(1.5); }],
    [2300, () => { v.intro = { who: 1 }; $('#intro').innerHTML = card(opp, 'b'); R3D.sfx.crowd(1.5); }],
    [4600, () => { v.intro = { who: -1 }; $('#intro').innerHTML = `<div class="tott"><h3>${v.bk ? 'BARE KNUCKLE' : esc(p.n)}${f.fight.title ? ' · <span style="color:var(--gold)">TITLE FIGHT</span>' : ''}</h3><div class="tnames"><b style="color:#ff5e73">${esc(f.last)}</b><span>TALE OF THE TAPE</span><b style="color:#6fa8ff">${esc(opp.last)}</b></div><table>${rowT('Record', rec(f.level === 'pro' ? f.rec.pro : allRec(f)), rec(opp.level === 'pro' ? opp.rec.pro : allRec(opp)))}${rowT('Age', age(f), age(opp))}${rowT('Height', ft(f.h), ft(opp.h))}${rowT('Reach', f.reach + '"', opp.reach + '"')}${rowT('Overall', ovr(f), ovr(opp))}${rowT('Chance', odds[0], odds[1])}</table><p class="mut">Tap to skip</p></div>`; }],
    [8200, () => { introEnd(); }],
  ];
  const walks = !cm && R3D.canWalk && R3D.canWalk() && localStorage.getItem('mmaWalk') !== '0';
  const introSteps = walks ? [
    [0, () => { v.intro = { who: -2 }; R3D.walk(1, fname(opp), 'BLUE CORNER'); $('#intro').innerHTML = card(opp, 'b'); R3D.sfx.crowd(1.2); }],
    [7700, () => { R3D.walk(0, fname(f), 'RED CORNER'); $('#intro').innerHTML = card(f, 'a'); R3D.sfx.crowd(2.2); }],
    [15400, () => { R3D.walk(-1); introBase[2][1](); }],
    [19000, () => { introEnd(); }],
  ] : introBase;
  const introT = []; let introDone = false;
  const introEnd = () => { if (introDone) return; introDone = true; R3D.walk && R3D.walk(-1); $('#wskip') && $('#wskip').remove(); if (typeof Music !== 'undefined') Music.fade(2.5); introT.forEach(clearTimeout); v.intro = null; $('#intro') && ($('#intro').innerHTML = ''); $('#intro') && $('#intro').remove(); v.banner = { t: 'FIGHT!', life: 1.2 }; R3D.sfx.bell(1); paused = false; nextAt = 0; };
  $('#fs').insertAdjacentHTML('beforeend', '<div id="intro"></div>');
  $('#intro').onclick = introEnd;
  if (walks) { $('#fs').insertAdjacentHTML('beforeend', '<button id="wskip">Skip walkout ›</button>'); $('#wskip').onclick = e => { e.stopPropagation(); introEnd(); }; }
  let introClock = 0, introStep = 0;
  const introTick = dt => { if (introDone) return; introClock += dt * 1000; while (introStep < introSteps.length && introClock >= introSteps[introStep][0]) introSteps[introStep++][1](); };
  const lines = [], kc = localStorage.getItem('mmaKM') !== '0' && { f, o: opp, bk: opt.bk, rounds: opt.rounds }; // the fight stops for big decisions
  const hudU = e => {
    for (let k = 0; k < 2; k++) { const h = $('#h' + k); if (!h) return; h.style.width = Math.max(0, e.hp[k]) + '%'; h.style.background = e.hp[k] < 30 ? 'var(--red)' : e.hp[k] < 60 ? 'var(--gold)' : 'var(--grn)'; $('#s' + k).style.width = Math.max(0, e.st[k]) + '%'; }
    $('#clk').textContent = `R${e.r} ${e.tm}`;
    if (e.mo !== undefined) { const mm = $('#mom'); const w = Math.abs(e.mo) / 2; mm.style.width = w + '%'; mm.style.left = e.mo > 0 ? (50 - w) + '%' : '50%'; mm.className = e.mo > 0 ? 'r' : 'b'; }
    if (e.cuts) for (let k = 0; k < 2; k++) $('#c' + k).textContent = e.cuts[k] ? ' ✚'.repeat(Math.min(3, e.cuts[k])) : '';
    lines.unshift(e.txt); lines.length = Math.min(lines.length, 2);
    $('#pbp').innerHTML = lines.map(l => `<div>${esc(l)}</div>`).join('');
    m.now = e.tt; cstU(e); ARENA.on(e, m); if (window.bcSync) bcSync();
    cmtAdd(e.txt, e.k === 'round' || e.k === 'bell' ? 'rd' : (e.k === 'ko' || e.k === 'sub' || e.k === 'end' || e.k === 'kd') ? 'big' : '');
  };
  const cstU = e => { const el = $('#cst'); if (!el) return; const [A, B] = e.tt || m.tot, pc = (a, b) => b ? Math.round(a / b * 100) + '%' : '–', mm = x => `${Math.floor(x * 10 / 60)}:${String(x * 10 % 60).padStart(2, '0')}`;
    const row = (n, a, b, na = +a, nb = +b) => `<div class="cr"><b class="${na > nb ? 'w' : ''}">${a}</b><span>${n}</span><b class="${nb > na ? 'w' : ''}">${b}</b></div>`;
    el.innerHTML = `<div class="cr h"><b>${esc(f.last)}</b><span></span><b>${esc(opp.last)}</b></div>
      ${row('Sig. strikes', `${A.ss}/${A.sa}`, `${B.ss}/${B.sa}`, A.ss, B.ss)}${row('Accuracy', pc(A.ss, A.sa), pc(B.ss, B.sa), A.sa ? A.ss / A.sa : 0, B.sa ? B.ss / B.sa : 0)}${row('Takedowns', `${A.td}/${A.tda}`, `${B.td}/${B.tda}`, A.td, B.td)}${row('Knockdowns', A.kd, B.kd)}${row('Sub attempts', A.sub, B.sub)}${row('Control', mm(A.ctl), mm(B.ctl), A.ctl, B.ctl)}`; };
  const cmtAdd = (t, c) => { const l = $('#cmtl'); if (!l || !t) return; const d = document.createElement('div'); if (c) d.className = c; d.textContent = /[a-z0-9]$/i.test(t) && c !== 'rd' ? t + '.' : t; l.prepend(d); while (l.children.length > 60) l.lastChild.remove(); };
  const endWatch = () => { if (ended) return; ended = true; finish(f, opp, p, res, true); };
  let paused = true;
  const fin = () => { res = m.finish(); };
  const showCorner = () => {
    paused = true;
    const hp = m.hp, st = m.st, rs = m.roundStats, me = rs.reduce((t, r) => t + r.filter(x => x[0] > x[1]).length - r.filter(x => x[0] < x[1]).length, 0);
    const tip = m.cuts[0] >= 2 ? "That cut's bad — the doctor is watching. Get it closed or we lose this." : hp[0] < 40 ? "You're hurt — survive this round." : st[0] < 40 ? 'Gas tank is low. Slow it down.' : me < 0 ? "You're losing on the cards. You need this round!" : me > 0 ? "You're up on the cards. Stay smart." : "It's close. Win the next round.";
    const cq = Math.min(1, Object.values(G.coaches || {}).reduce((t, c) => t + (c.st || 2), 0) / 12), T0 = m.tot[0], T1 = m.tot[1];
    const cards = rs.map((r, k) => `<tr><td>R${k + 1}</td>${r.map(x => `<td class="${x[0] > x[1] ? 'w' : x[0] < x[1] ? 'l' : ''}">${x[0]}-${x[1]}</td>`).join('')}</tr>`).join('');
    const stat = (n, a, b) => `<div class="cs"><b class="${a > b ? 'w' : ''}">${a}</b><span>${n}</span><b class="${b > a ? 'w' : ''}">${b}</b></div>`;
    const { txt: read, rec } = KEEP.read(m, opp);
    const oa = opp.a || {}, wk = [['chn', 'His chin is suspect. Hunt the head.', 'head'], ['car', 'His cardio is poor. Go to the body and drain him.', 'body'], ['spd', 'He is slow on his feet. Chop the lead leg.', 'legs'], ['wre', 'His wrestling is weak. He cannot stop the takedown.', ''], ['def', 'His defence is leaky. Sit down on your shots.', 'head']].sort((x, y) => (oa[x[0]] || 50) - (oa[y[0]] || 50))[0];
    const pk = (at, L, cur) => L.map(([k, n, t]) => `<button class="${cur === k ? 'pri' : ''}" data-${at}="${k}"${t ? ` title="${t}"` : ''}>${n}</button>`).join(''), nc = Object.keys(G.coaches || {}).length;
    $('#corner').innerHTML = `<div class="dlg crn"><div class="crn-h"><h2>After round ${m.r}</h2><span>${nc ? `${nc} coach${nc > 1 ? 'es' : ''} in the corner` : 'Just you in the corner'}</span></div>
    <p class="crn-tip">${tip}</p>
    <div class="crn-g"><div class="crn-hp"><div class="a"><span>${esc(f.last)}</span>${mbar('Health', hp[0])}${mbar('Gas', st[0])}</div><div class="b"><span>${esc(opp.last)}</span>${mbar('Health', hp[1])}${mbar('Gas', st[1])}</div></div>
    <table class="crn-sc"><tr><th></th><th>Judge 1</th><th>Judge 2</th><th>Judge 3</th></tr>${cards}</table>
    <div class="crn-st">${stat('Strikes landed', T0.ss, T1.ss)}${stat('Takedowns', T0.td, T1.td)}${stat('Knockdowns', T0.kd, T1.kd)}</div></div>
    <p class="crn-read"><b>Your coach:</b> ${read}${/take|taking/.test(read) && !wk[2] ? '' : ' ' + wk[1]}</p>
    <div class="crn-x"><span>Plan</span><select id="cplan">${Object.entries(PLANS).map(([k, v]) => `<option value="${k}" ${m.plans[0] === k ? 'selected' : ''}>Gameplan: ${v}${k === rec ? ' (your coach says this)' : ''}</option>`).join('')}</select></div>
    <div class="crn-x"><span>Aim</span>${pk('tgt', [['', 'Mix it up'], ['head', 'Head'], ['body', 'Body'], ['legs', 'Legs']], m._tgt || '')}<button class="${m._tdd ? 'pri' : ''}" data-tdd>Stay on the feet</button></div>
    <div class="crn-x"><span>Pace</span>${pk('pace', [['calm', 'Recover', `More gas and health${cq ? ', better with good coaches' : ''}`], ['', 'Same'], ['push', 'Push'], ['broke', 'Go for broke', 'More power, less defence and gas']], '')}</div>
    ${m.cuts[0] ? `<div class="crn-x"><span>Cut</span>${pk('cutw', [['quick', 'Quick patch'], ['full', 'Full treatment, costs gas']], 'quick')}${m.cuts[0] >= 2 ? '<em>The doctor is watching that cut</em>' : ''}</div>` : ''}
    <div class="crn-nav"><button class="no" id="towel">Throw in the towel</button><button class="pri" id="nxr">Next round</button></div></div>`;
    let pace = '';
    $('#corner').querySelectorAll('[data-pace]').forEach(b => b.onclick = e => { e.stopPropagation(); pace = b.dataset.pace; $('#corner').querySelectorAll('[data-pace]').forEach(x => x.classList.toggle('pri', x === b)); });
    let tgt = m._tgt || '', tdd = !!m._tdd, cutw = m.cuts[0] ? 'quick' : '';
    const tog = (sel, b) => $('#corner').querySelectorAll(sel).forEach(x => x.classList.toggle('pri', x === b));
    $('#corner').querySelectorAll('[data-tgt]').forEach(b => b.onclick = e => { e.stopPropagation(); tgt = b.dataset.tgt; tog('[data-tgt]', b); });
    $('#corner').querySelectorAll('[data-cutw]').forEach(b => b.onclick = e => { e.stopPropagation(); cutw = b.dataset.cutw; tog('[data-cutw]', b); });
    const td = $('#corner [data-tdd]'); if (td) td.onclick = e => { e.stopPropagation(); tdd = !tdd; td.classList.toggle('pri', tdd); };
    $('#towel').onclick = e => { e.stopPropagation(); const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to stop the fight'; b.classList.add('pri'); return; }
      m.towel(0); $('#corner').innerHTML = ''; fin(); paused = false; nextAt = 0; };
    $('#nxr').onclick = e => {
      e.stopPropagation(); m._tgt = tgt; m._tdd = tdd;
      m.corner(0, { plan: $('#cplan').value, pace, cq, cutman: Object.keys(G.coaches || {}).length >= 3 ? 1 : 0, tgt, tdd, cutw }); m.aiCorner(1);
      $('#corner').innerHTML = ''; m.tick(); if (m.done && !m.live) fin(); paused = false; nextAt = 0;
    };
  };
  const loop = ts => {
    if (!$('#fightc')) return;
    const dt = Math.min(.05, (ts - last) / 1000); last = ts;
    introTick(dt);
    if (rpl()) nextAt = Math.max(nextAt, ts + 400);
    if (!done && !paused && ts >= nextAt && i >= evs.length && m.live) { const k = kc && KEEP.find(m, kc); if (k) { paused = true; KEEP.ask(k, m, () => { paused = false; nextAt = 0; }); } else m.tick(); }
    if (!done && !paused && ts >= nextAt && i < evs.length) {
      const e = evs[i++]; hudU(e);
      if (e.k === 'round') R3D.sfx.bell(1);
      if (e.k === 'ko' || (e.k === 'sub' && e.ok)) stamp(e.k === 'ko' ? (e.mt === 'KO' ? 'KNOCKOUT!' : 'TKO!') : 'TAP OUT!');
      if (e.k === 'end') { R3D.sfx.bell(3); if (e.winner >= 0) v.celebrate = { w: e.winner, title: !!f.fight.title }; }
      for (const [ms, fn] of animEvent(v, e)) setTimeout(fn, ms / speed);
      nextAt = ts + ({ move: 500, round: 1600, bell: 1400, end: 600, ko: 2200 }[e.k] || 900) / speed;
      if (i >= evs.length && !m.live) {
        if (!res && !m.done) setTimeout(showCorner, 900 / speed);
        else if (!res) fin();
        else { done = true; setTimeout(function ew() { rpl() ? setTimeout(ew, 300) : endWatch(); }, 1800 / speed); }
      }
    }
    if (!cm) { if (R3D.ok) R3D.fightRender(cv, v, dt * Math.min(speed, 2)); else drawFight(cv, v, dt * Math.min(speed, 2)); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  let cdUntil = 0;
  const CALLTXT = { pressure: 'Walk him down! Pressure!', takedown: 'Change levels — take him down!', body: 'Go to the body!', counter: "Make him miss, make him pay!", survive: 'Tie up, recover, survive!', ko: 'Sit down on your shots — look for the KO!', finish: "He's hurt — FINISH HIM!" };
  document.querySelectorAll('[data-call]').forEach(b => b.onclick = e => { e.stopPropagation(); const now = performance.now(); if (now < cdUntil || done || paused || !m.live) return;
    m.call(0, b.dataset.call); cdUntil = now + 9000 / speed; lines.unshift('Corner: "' + CALLTXT[b.dataset.call] + '"'); lines.length = 2; cmtAdd(lines[0], 'rd'); $('#pbp').innerHTML = lines.map(l => `<div>${esc(l)}</div>`).join('');
    document.querySelectorAll('[data-call]').forEach(x => x.classList.toggle('on', x === b)); });
  const callTick = setInterval(() => { if (!$('#calls')) return clearInterval(callTick); if (done || ended) { $('#calls').style.display = 'none'; if (ended) { const fc = $('#fs .fctl'); fc && (fc.style.display = 'none'); } return; } const left = Math.max(0, cdUntil - performance.now()); $('#calls').classList.toggle('cd', left > 0 || done || paused); $('#callcd').textContent = left > 0 ? Math.ceil(left / 1000) + 's' : ''; if (!left) document.querySelectorAll('[data-call].on').forEach(x => x.classList.remove('on')); const fb = $('[data-call=finish]'); if (fb) fb.classList.toggle('hot', m.hp[1] < 45); }, 250);
  document.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { speed = +b.dataset.sp; document.querySelectorAll('[data-sp]').forEach(x => x.classList.toggle('pri', x === b)); });
  $('#skip').onclick = () => { R3D.replayStop && R3D.replayStop(); introEnd(); $('#corner').innerHTML = ''; $('#kmo').innerHTML = ''; $('#kmo').classList.remove('on'); paused = false; while (m.live) m.tick(); while (!m.done) { m.step(); if (!m.done) m.aiCorner(1); } if (!res) fin(); while (i < evs.length) hudU(evs[i++]); if (res.method !== 'Decision' && res.winner >= 0) v.tp[1 - res.winner] = POSES.ko; animEvent(v, res.ev[res.ev.length - 1]); done = true; endWatch(); };
}

function stamp(t) {
  const s = document.createElement('div'); s.className = 'stamp'; s.textContent = t; const o = $('#fs'); if (o) o.classList.add('over'); (o || document.body).appendChild(s);
  R3D.sfx.roar(); setTimeout(() => s.remove(), 2600);
}
function boutStats(ev) {
  const S = [0, 1].map(() => ({ thr: 0, land: 0, kd: 0, td: 0, tda: 0, sub: 0 }));
  for (const e of ev || []) { const a = e.a ?? 0; if (!S[a]) continue;
    if (e.k === 'strike' || e.k === 'gnp') { S[a].thr++; if (e.land) S[a].land++; if (e.kd) S[a].kd++; }
    else if (e.k === 'ko') { S[a].thr++; S[a].land++; S[a].kd++; }
    else if (e.k === 'td') { S[a].tda++; if (e.ok) S[a].td++; } else if (e.k === 'sub') S[a].sub++; }
  return S;
}
function countUp(el) { const to = +el.dataset.to; let t0 = null; const step = ts => { t0 = t0 || ts; const k = Math.min(1, (ts - t0) / 1100); el.textContent = money(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }
function finish(f, opp, p, res, inline) {
  const won = res.winner === 0;
  const purse = f.fight.show + (won ? f.fight.win : 0);
  const cut = Math.round(purse * f.contract.cut / 100);
  setDef(f); const title = f.fight.title, bp = BELT.lg(f.fight) || p;
  f.lastDepth = null; applyResult(f, res);
  const html = `<div class="result ${won ? 'rs-w' : res.winner === -1 ? 'rs-d' : 'rs-l'}"><h2>${won ? 'Victory' : res.winner === -1 ? 'Draw' : 'Defeat'}${won && title ? `<small>${beltTxt(f, 0)} CHAMPION</small>` : ''}</h2>
  <p><b>${esc(fname(res.winner === 1 ? opp : f))}</b> ${res.winner === -1 ? 'and ' + esc(fname(opp)) + ' fight to a draw' : 'wins by ' + res.method + (res.dec ? ' (' + res.dec + ')' : '') + ', round ' + res.round + ' (' + res.time + ')'}</p>
  ${HOOK.after(f)}
  ${res.method === 'Decision' && res.cards ? `<div class="jcards">${res.cards.map((c, i) => `<div class="${c[0] > c[1] ? 'r' : c[1] > c[0] ? 'b' : ''}"><span>Judge ${i + 1}</span><b>${c.join('–')}</b></div>`).join('')}</div>` : ''}
  ${(() => { const S = res.tot ? res.tot.map(t => ({ land: t.ss, thr: t.sa, kd: t.kd, td: t.td, sub: t.sub })) : boutStats(res.ev); const bar = (l, a, b) => { const tot = Math.max(1, a + b); return `<div class="srow"><b>${a}</b><div class="sbar2"><i style="width:${a / tot * 100}%"></i><u style="width:${b / tot * 100}%"></u></div><b>${b}</b><span>${l}</span></div>`; };
    return `<div class="fstats"><div class="snames"><span style="color:#ff5e73">${esc(f.last)}</span><span>Fight stats</span><span style="color:#6fa8ff">${esc(opp.last)}</span></div>${bar('Strikes landed', S[0].land, S[1].land)}${bar('Strikes thrown', S[0].thr, S[1].thr)}${bar('Knockdowns', S[0].kd, S[1].kd)}${bar('Takedowns', S[0].td, S[1].td)}${bar('Sub attempts', S[0].sub, S[1].sub)}</div>`; })()}
  ${purse > 0 ? `<div class="earn"><div><span>Purse</span><b data-to="${purse}">${money(0)}</b></div><div><span>Gym cut</span><b data-to="${cut}">${money(0)}</b></div></div>` : '<div class="earn nop"><div><span>Purse</span><b>Amateur bout</b></div></div>'}
  <p class="mut">Record ${rec(f.level === 'pro' ? f.rec.pro : allRec(f))}${f.inj ? ` · <span class="neg">Injured: ${esc(f.inj.n)} (${f.inj.wk}w)</span>` : ''}${f.susp ? ` · suspended ${f.susp}w` : ''}</p>
  ${(() => { const d = f.lastDepth; if (!d) return ''; return `<p>${d.bonus.map(b => `<span class="chip y">${b[0]} ${money(b[1])}</span>`).join(' ')}${d.ppv ? ` <span class="chip ppv">${d.buys ? `${d.buys.toLocaleString('en-GB')} PPV buys, gym gets ` : 'PPV '}${money(d.ppv)}</span>${d.ppvw ? ` <span class="chip">${d.ppvw}</span>` : ''}` : ''} <span class="chip g">+${d.ep} evolution pts</span> <span class="chip">${fansTxt(f.fans)} fans</span></p>`; })()}
  <div class="rbtn">${BUSY.btn(f)}<button class="pri" id="cont">CONTINUE</button></div></div>`;
  modal(`<div id="fs" class="rscr ${res.winner === 1 ? 'lost' : ''}"><div class="rgrid"><div class="rwin ${won && title ? 'wb' : ''}">${fig(res.winner === 1 ? opp : f, 230).replace('<canvas', '<canvas data-rim="1"')}${won && title ? `<img src="${beltImg(bp)}" alt="">` : ''}<div class="fname" style="--n:${nLen((res.winner === 1 ? opp : f).last)}">${esc((res.winner === 1 ? opp : f).first)}<b>${esc((res.winner === 1 ? opp : f).last)}</b></div></div>${html}<div class="rlog"><h3>Fight log</h3><div class="log">${res.ev.slice().reverse().filter(e => e.k !== 'move').map(e => `<div><span class="mut">R${e.r} ${e.tm}</span> ${esc(e.txt)}</div>`).join('')}</div></div></div></div>`, true);
  if (inline && window.BC) BC.cards(res);
  setTimeout(() => { document.querySelectorAll('.earn b[data-to]').forEach(countUp); if (purse > 0) setTimeout(() => R3D.sfx.cash(), 1000); }, 300);
  $('#cont').onclick = () => { closeModal(); runQueue(); };
  hud();
}

// Android back button: close overlays before leaving the app
window.androidBack = () => {
  if ($('#modal').classList.contains('on')) { const x = $('#modal [data-mlater]'); if (x) x.click(); return true; }
  if (sheet) { closeSheet(); return true; }
  if (mode !== 'home') { mode = 'home'; render(); return true; }
  return false;
};
// ---------- Title screen ----------
let titleOn = false;
const CTY_OPTS = sel => Object.entries(COUNTRY_N).map(([k, n]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${n}</option>`).join('');
function slotCard(n, act) {
  const s = slotInfo(n);
  if (!s) return `<button class="slot empty" data-tslot="${n}" data-act="${act}"><span class="sn">SLOT ${n}</span><b>Empty</b><span class="mut">${act === 'new' ? 'Start a new career here' : '—'}</span></button>`;
  return `<button class="slot" data-tslot="${n}" data-act="${act}"><span class="sn">SLOT ${n} · ${esc(COUNTRY_N[s.cty] || '')}</span><b>${esc(s.gym)}</b><span class="mut">${dateStr(s.t)} · ${s.n} fighter${s.n === 1 ? '' : 's'}${s.rec ? ` · ${s.rec.w}-${s.rec.l}-${s.rec.d}` : ''}</span><span class="mut">${s.best ? 'Top: ' + esc(s.best) : 'No fighters yet'}</span></button>`;
}
function titlePanel(p) {
  const tp = $('#tpanel'); const last = +(localStorage.getItem('mmaLastSlot') || 1), cont = slotInfo(last);
  tp.dataset.p = p; $('#tmenu').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.tm === p));
  if (p === 'new') tp.innerHTML = `<h3>New career</h3><label>Gym name</label><input id="tgn" value="Iron Will MMA" maxlength="28"><label>Country</label><select id="tgc">${CTY_OPTS('ENG')}</select><label>Difficulty</label><select id="tdf">${Object.entries(DIFF).map(([k, v]) => `<option value="${k}" ${k === 'normal' ? 'selected' : ''}>${v.n}, ${money(v.cash)}${v.opp ? (v.opp > 0 ? ', tougher' : ', weaker') + ' opponents' : ''}</option>`).join('')}</select><div class="tset"><span>Ironman mode<small>One life: no reloading, game over wipes the save</small></span><button class="tog" id="tir" data-tiron></button></div>${window.HOOK ? HOOK.newH() : ''}<label id="tslots">Save slot</label><div class="slots">${[1, 2, 3].map(n => slotCard(n, 'new')).join('')}</div><div class="tgo"><button data-tgo>${[1, 2, 3].some(n => !slotInfo(n)) ? 'Start career' : 'Choose a save slot'}</button></div>`;
  else if (p === 'perk') tp.innerHTML = HOOK.perkH();
  else if (p === 'load') tp.innerHTML = `<h3>Load career</h3><div class="slots">${[1, 2, 3].map(n => slotCard(n, 'load')).join('')}</div><p class="mut" style="margin-top:10px">Deleting a slot also deletes its backups.</p><div class="row">${[1, 2, 3].map(n => slotInfo(n) ? `<button class="sm" data-tdel="${n}">Delete slot ${n}</button>` : '').join('')}</div>`;
  else if (p === 'set') { const sfx = localStorage.getItem('mmaSfx') !== '0', hk = localStorage.getItem('mmaHK') !== '0', lo = localStorage.getItem('mmaGfx') === 'lo';
    tp.innerHTML = `<h3>Settings</h3><div class="tset"><span>Sound effects<small>Punch impacts and crowd noise</small></span><button class="tog ${sfx ? 'on' : ''}" data-tset="mmaSfx"></button></div><div class="tset"><span>Music<small>Menu theme and walkout tracks</small></span><button class="tog ${localStorage.getItem('mmaMusic') !== '0' ? 'on' : ''}" data-tset="mmaMusic"></button></div><div class="tset"><span>Weekly report opens by itself<small>Off: read it in News when you want</small></span><button class="tog ${localStorage.getItem('mmaHQwk') === '1' ? 'on' : ''}" data-tset="mmaHQwk"></button></div><div class="tset t3r"><span>Pop-ups<small>${{ '': 'Fights, and now and then a story', 1: 'Everything opens straight away', 2: 'Only fights. The rest waits in Decisions' }[INBOX.lvl()]}</small></span><span class="t3">${[['2', 'Fewest'], ['', 'A few'], ['1', 'All']].map(([k, n]) => `<button class="${INBOX.lvl() === k ? 'on' : ''}" data-tpop="${k}">${n}</button>`).join('')}</span></div><div class="tset"><span>Vibration<small>Short buzz on big moments</small></span><button class="tog ${localStorage.getItem('mmaVib') !== '0' ? 'on' : ''}" data-tset="mmaVib"></button></div><div class="tset"><span>Key moments when watching<small>The fight stops for big decisions</small></span><button class="tog ${localStorage.getItem('mmaKM') !== '0' ? 'on' : ''}" data-tset="mmaKM"></button></div><div class="tset"><span>Ring walks<small>Fighters walk out before each pro fight (skippable)</small></span><button class="tog ${localStorage.getItem('mmaWalk') !== '0' ? 'on' : ''}" data-tset="mmaWalk"></button></div><div class="tset"><span>Performance mode<small>Lower resolution, faster frame rate</small></span><button class="tog ${lo ? 'on' : ''}" data-tset="mmaGfx"></button></div><p class="mut">Graphics changes apply after restarting the app.</p>`; }
  else if (p === 'help') tp.innerHTML = `<h3>How to play</h3><p>You run a fight gym. Each week: <b>train</b> every fighter (tap Train), accept or negotiate <b>fight offers</b>, then <b>Advance</b>.</p><p>Fighters start as amateurs (16+), move to semi-pro and pro at 18. Wins build hype and fans, which earn bigger promotions, sponsors and title shots.</p><p>Hire coaches and scouts, upgrade the gym, and watch the bank balance — eight weeks in debt and the bank takes the gym.</p>`;
  else tp.innerHTML = cont ? `<h3>Continue</h3>${slotCard(last, 'load')}` : `<h3>Welcome</h3><p>Start a new career to open your first gym.</p>`;
}
function showTitle(p) {
  titleOn = true; sheet = null; closeModal(); $('#title').classList.add('on');
  const cont = slotInfo(+(localStorage.getItem('mmaLastSlot') || 1));
  $('#tmenu').innerHTML = `${cont ? `<button data-tm="cont"><b>Continue</b><span>${esc(cont.gym)} · ${dateStr(cont.t)}</span></button>` : ''}<button data-tm="new"><b>New Career</b><span>Open a new gym</span></button><button data-tm="life"><b>Legacy</b><span>Live one fighter's whole life</span></button><button data-tm="tour"><b>Tutorial</b><span>Walk through everything</span></button><button data-tm="load"><b>Load Career</b><span>Three save slots</span></button><button data-tm="set"><b>Settings</b><span>Sound & graphics</span></button><button data-tm="help"><b>How to Play</b><span>The basics</span></button>`;
  titlePanel(p || (cont ? 'cont' : 'new'));
  window.KEEP && KEEP.dailyDraw();
}
function hideTitle() { titleOn = false; $('#title').classList.remove('on'); render(); flyHub(); }
function flyHub() { const h = $('#hub'); if (!h) return; h.classList.remove('fly'); void h.offsetWidth; h.classList.add('fly'); clearTimeout(h._ft); h._ft = setTimeout(() => h.classList.remove('fly'), 1300); }
// tilt the 3D menu deck with the phone (or the pointer on desktop)
{ let b0 = null; const set = (x, y) => { const r = document.documentElement.style; r.setProperty('--tx', clamp(x, -6, 6).toFixed(2) + 'deg'); r.setProperty('--ty', clamp(y, -7, 7).toFixed(2) + 'deg'); };
  addEventListener('deviceorientation', e => { if (e.beta == null) return; if (!b0) b0 = [e.beta, e.gamma]; b0[0] += (e.beta - b0[0]) * .01; b0[1] += (e.gamma - b0[1]) * .01; set((e.gamma - b0[1]) * .35, (e.beta - b0[0]) * .35); });
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') set((.5 - e.clientY / innerHeight) * 6, (e.clientX / innerWidth - .5) * 8); }); }
function startCareer(slot) {
  const nm = ($('#tgn').value || '').trim() || 'Iron Will MMA', cty = $('#tgc').value;
  NOSAVE = true; G = { nextId: 1, t: 1, fac: {}, coaches: {} }; newGame(nm, cty); G.slot = slot; NOSAVE = false; G.gymName = nm; G.country = cty; G.diff = $('#tdf') ? $('#tdf').value : 'normal'; G.iron = !!($('#tir') && $('#tir').classList.contains('on')); G.money = (DIFF[G.diff] || DIFF.normal).cash;
  const chg = $('#tch') ? $('#tch').value : '';
  genPicks(); refreshRecruits(); HOOK.born(chg); G.log[0].text = `Welcome to ${G.gymName}. Rent is due every week — build the gym, build the fighters.`; save();
  hideTitle(); showPicker();
}
function loadCareer(n) { if (!load(n)) return; const lp = +localStorage.getItem('mmaHQlp' + n) || 0; NOSAVE = false; careerFix(); localStorage.setItem('mmaLastSlot', n); try { HOOK.init(); HOOK.deal(); } catch (e) { console.warn('hook', e); } hideTitle(); const wb = lp && HOOK.back(Date.now() - lp); if (wb) setTimeout(() => { if (titleOn || fightOn || $('#modal').classList.contains('on')) return; modal(wb); $('#hkb').onclick = () => closeModal(); }, 1400); if (G.picks) setTimeout(showPicker, 50); else resume(); }
function resume() { // the app was closed half-way through a week: carry on from there
  const due = G.fighters.filter(f => f.fight && f.fight.wk <= G.t), last = G.events.some(e => e.kind === 'last'); if (last) G.over = false; if (G.over || !(due.length || G.events.length || (window.KEEP && KEEP.pending()) || (window.LEAGUE && LEAGUE.pending()))) return;
  const g = G; setTimeout(() => { if (titleOn || fightOn || G !== g || $('#modal').classList.contains('on')) return; UIH.afterSkip(due); }, 700); }
document.addEventListener('click', e => {
  if (!titleOn) return;
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.tm) { if (d.tm === 'cont' && e.target.closest('#tmenu')) { loadCareer(+(localStorage.getItem('mmaLastSlot') || 1)); return; } titlePanel(d.tm); return; }
  if ('tgo' in d) { const n = [1, 2, 3].find(n => !slotInfo(n)); if (n) startCareer(n); else $('#tslots').scrollIntoView({ block: 'start', behavior: 'smooth' }); return; } // the first empty slot
  if (d.tslot) { const n = +d.tslot; if (d.act === 'load') { if (slotInfo(n)) loadCareer(n); return; }
    if (slotInfo(n)) confirmBox(`Overwrite slot ${n} (${slotInfo(n).gym})?`, () => startCareer(n)); else startCareer(n); return; }
  if (d.tdel) { const n = +d.tdel; confirmBox(`Delete slot ${n} (${slotInfo(n).gym}) forever?`, () => { deleteSlot(n); showTitle('load'); }); return; }
  if ('tiron' in d) { b.classList.toggle('on'); return; }
  if ('tpop' in d) { localStorage.setItem('mmaPop', d.tpop); const y = $('#tpanel').scrollTop; titlePanel('set'); $('#tpanel').scrollTop = y; return; }
  if (d.tset) { if (d.tset === 'mmaMusic') setTimeout(() => Music.on() ? Music.menu() : Music.stop(), 0); const k = d.tset, on = b.classList.toggle('on'); localStorage.setItem(k, k === 'mmaGfx' ? (on ? 'lo' : 'hi') : (on ? '1' : '0')); return; }
});
// ---------- Boot ----------
if (load() && G && G.fighters) careerFix();
else { NOSAVE = true; G = { nextId: 1, t: 1, fac: {}, coaches: {} }; newGame('Iron Will MMA'); }
showTitle();
render();
HK.onReady(() => render());
const hcv = $('#heroc');
let lastT = performance.now();
const labBox = $('#glabels'), labEls = new Map();
function gymLabels() {
  if (mode !== 'gym' || !R3D.ok || sheet) { labBox.style.display = 'none'; return; }
  labBox.style.display = '';
  const seen = new Set();
  for (const l of R3D.gymLabels()) {
    let el = labEls.get(l.id); if (!el) { el = document.createElement('div'); el.className = 'glab'; el.onclick = () => { selF = l.id; openSheet('fighter'); }; labBox.appendChild(el); labEls.set(l.id, el); }
    const txt = l.f.last + (l.f.inj ? ' · injured' : l.f.fight ? ' · fight in ' + Math.max(0, l.f.fight.wk - G.t) + 'w' : '') + ' · ' + FOCUS[l.f.focus].n;
    if (el.textContent !== txt) el.textContent = txt;
    el.classList.toggle('inj', !!l.f.inj);
    el.style.transform = `translate(${l.x}px,${l.y}px) translate(-50%,-100%)`; seen.add(l.id);
  }
  for (const [id, el] of labEls) if (!seen.has(id)) { el.remove(); labEls.delete(id); }
}
(function loop(ts) {
  const now = performance.now(), dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
  if (titleOn && !window.LIFE_ON) { R3D.menu && R3D.titleRender($('#titlec'), dt); }
  else if (!fightOn) {
    const f = heroF();
    if (R3D.ok) {
      R3D.gymRender(gcv, dt, mode === 'home');
      if (sheet === 'fighter' && HCV.parentNode && HCV.parentNode.id === 'pf3d') R3D.heroRender(hcv, getF(selF), dt);
      else if (mode === 'home') { R3D.heroRender(hcv, f, dt); if (artCv.isConnected) R3D.artRender(artCv, f, dt); }
      gymLabels();
    } else {
      if (mode === 'home') drawBackdrop(gcv); else { gcv._bk = ''; drawGym(gcv); }
      if (mode === 'home') { if (hcv.width) { hcv.width = 0; } /* cartoon hero figure removed */ if (artCv.isConnected) drawArt(artCv, f); }
    }
  }
  requestAnimationFrame(loop);
})();
}
