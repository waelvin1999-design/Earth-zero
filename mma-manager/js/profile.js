// ===== Fighter profile (premium fighter sheet) =====
// ui.js vFighter() delegates here: PF.view(f) -> HTML. Tabs (no long scroll), live 3D preview (ui.js mounts the
// home hero canvas into #pf3d unless LOWGFX; static R3D portrait otherwise), attribute/potential bars with
// development deltas, move stars, condition/personality, career timeline (f.hist), development graph.
// Save data: f.ah = [[t, ovr, str,pow,grp,wre,car,chn,spd,iq,def], ...] snapshot every 4 weeks, capped (new field, optional).
// Styles: css/profile.css (pf-*). Uses UIH helpers exposed by ui.js.
const PF = (() => {
  const esc = s => UIH.esc(s);
  const AK = ATTRS.map(a => a[0]), AH_MAX = 60, AH_EVERY = 4, DELTA_WK = 12;
  const SC = { ovr: '#ff3b2b', str: '#ff8a3c', pow: '#f5c04a', grp: '#3ddc84', wre: '#4a8dff', car: '#22c3a6', chn: '#b49cff', spd: '#ff5fa2', iq: '#e8e3d8', def: '#8fa0c0' };
  const SN = { ovr: 'OVR', str: 'STR', pow: 'POW', grp: 'BJJ', wre: 'WRE', car: 'CAR', chn: 'CHN', spd: 'SPD', iq: 'IQ', def: 'DEF' };
  const TABS = [['ov', 'Overview'], ['at', 'Attributes'], ['mv', 'Moves'], ['dv', 'Growth'], ['cr', 'Career'], ['pl', 'Plan'], ['so', 'Social']];
  let tab = 'ov', series = null, seriesFor = null;

  // ---------- development snapshots ----------
  function snap(f) {
    if (!f || !f.a || !G) return;
    const ah = Array.isArray(f.ah) ? f.ah : (f.ah = []), row = [G.t, ovr(f), ...AK.map(k => Math.round(f.a[k]))], last = ah[ah.length - 1];
    if (last && last[0] === G.t) ah[ah.length - 1] = row; else ah.push(row);
    if (ah.length > AH_MAX) { const keep = ah.filter((r, i) => i >= ah.length / 2 || i % 2 === 0); ah.length = 0; ah.push(...keep); } // thin old half, keep whole career
  }
  function snapAll() { if (!G || !G.fighters) return; for (const f of G.fighters) { const l = f.ah && f.ah[f.ah.length - 1]; if (!l || G.t - l[0] >= AH_EVERY) snap(f); } }
  if (typeof advanceWeek === 'function') {
    const _aw = advanceWeek;
    advanceWeek = function () { const r = _aw.apply(this, arguments); try { snapAll(); } catch (e) { } return r; };
  }
  const val = (f, k) => k === 'ovr' ? ovr(f) : Math.round(f.a[k]);
  const idx = k => k === 'ovr' ? 1 : 2 + AK.indexOf(k);
  function base(f) { // snapshot ~12 weeks ago (or the oldest one)
    const ah = f.ah || []; let b = null;
    for (const r of ah) if (r[0] <= G.t - DELTA_WK) b = r;
    return b || (ah.length && ah[0][0] < G.t ? ah[0] : null);
  }

  // ---------- helpers ----------
  function style(f) {
    const a = f.a, c = [['Striker', (a.str + a.spd) / 2], ['Puncher', (a.pow + a.chn) / 2], ['BJJ ace', a.grp], ['Wrestler', a.wre]].sort((x, y) => y[1] - x[1]);
    return c[0][1] - c[3][1] < 6 ? 'All-rounder' : c[0][1] - c[1][1] < 3 && /Sub|Wres/.test(c[0][0]) && /Sub|Wres/.test(c[1][0]) ? 'Grappler' : c[0][0];
  }
  const dl = d => d > 0 ? `<em class="up">+${d}</em>` : d < 0 ? `<em class="dn">${d}</em>` : '<em>–</em>';
  const fact = (l, v, cls = '') => `<div class="pf-f ${cls}"><span>${l}</span><b>${v}</b></div>`;
  const shortDate = t => `Y${Math.floor((t - 1) / 52) + 1} W${((t - 1) % 52) + 1}`;

  function attrPane(f) {
    const U = UIH, b = base(f), jr = window.JUN && JUN.kid(f);
    const rows = ATTRS.map(([k, n]) => {
      const v = Math.round(f.a[k]), p = jr ? 0 : U.potShown(f.pot[k]), d = b ? v - b[idx(k)] : 0, g = Math.max(0, d);
      return `<div class="pf-at"><span>${n}</span><div class="pf-bar"><i class="pot" style="width:${Math.min(100, p)}%"></i><i class="cur" style="width:${Math.max(0, v - g)}%;background:${U.col(v)}"></i>${g ? `<i class="gain" style="left:${v - g}%;width:${g}%"></i>` : ''}${jr ? '' : `<s style="left:${Math.min(99, p)}%"></s>`}</div><b>${v}</b><small>${jr ? '?' : p}</small>${dl(d)}</div>`;
    }).join('');
    const od = b ? ovr(f) - b[1] : 0;
    return `<div class="pf-at-h"><span>Attribute</span><span></span><span>Now</span><span>Pot</span><span>${b ? `${G.t - b[0]}w` : 'Δ'}</span></div><div class="pf-atg">${rows}</div>
    <div class="pf-leg"><span><i class="lc"></i>Current</span><span><i class="lg"></i>Gained (${b ? G.t - b[0] : 0}w)</span><span><i class="lp"></i>Est. ceiling</span><span class="sp"></span><span>OVR ${ovr(f)} ${dl(od)}${jr ? ' · his ceiling gets clearer every birthday' : ` · ceiling ~${U.potShown(potOvr(f))}`}</span></div>`;
  }

  function graph(f) {
    const ah = (f.ah || []).slice(); if (!ah.length || ah[ah.length - 1][0] !== G.t) ah.push([G.t, ovr(f), ...AK.map(k => Math.round(f.a[k]))]);
    if (seriesFor !== f.id || !series) {
      seriesFor = f.id; const b = ah[0];
      series = ['ovr', ...AK.slice().sort((x, y) => (f.a[y] - b[idx(y)]) - (f.a[x] - b[idx(x)])).slice(0, 2)];
    }
    const chips = ['ovr', ...AK].map(k => `<button class="pf-sc ${series.includes(k) ? 'on' : ''}" data-pfs="${k}" style="--c:${SC[k]}">${SN[k]}</button>`).join('');
    if (ah.length < 2) return `<div class="pf-gchips">${chips}</div>${UIH.emptyB('goals', 'Tracking started', 'Development snapshots are taken every 4 weeks. Train and fight to see the curve grow.')}`;
    const W = 600, H = 160, t0 = ah[0][0], t1 = ah[ah.length - 1][0], pot = UIH.potShown(potOvr(f));
    let lo = 100, hi = 0; for (const r of ah) for (const k of series) { lo = Math.min(lo, r[idx(k)]); hi = Math.max(hi, r[idx(k)]); }
    if (series.includes('ovr')) hi = Math.max(hi, pot);
    lo = Math.max(0, Math.floor((lo - 4) / 5) * 5); hi = Math.min(100, Math.ceil((hi + 4) / 5) * 5); if (hi - lo < 10) hi = Math.min(100, lo + 10);
    const X = t => ((t - t0) / Math.max(1, t1 - t0)) * W, Y = v => H - ((v - lo) / (hi - lo)) * H;
    const grid = [0, .25, .5, .75, 1].map(q => { const v = Math.round(lo + (hi - lo) * q); return `<line x1="0" x2="${W}" y1="${Y(v)}" y2="${Y(v)}"/>`; }).join('');
    const ylab = [0, .5, 1].map(q => { const v = Math.round(lo + (hi - lo) * q); return `<i style="top:${(1 - q) * 100}%">${v}</i>`; }).join('');
    const lines = series.map(k => { const pts = ah.map(r => `${X(r[0]).toFixed(1)},${Y(r[idx(k)]).toFixed(1)}`).join(' ');
      return `${k === 'ovr' ? `<polygon class="area" points="0,${H} ${pts} ${W},${H}"/>` : ''}<polyline points="${pts}" style="stroke:${SC[k]}" class="${k === 'ovr' ? 'main' : ''}"/>`; }).join('');
    const potL = series.includes('ovr') ? `<line class="pot" x1="0" x2="${W}" y1="${Y(pot)}" y2="${Y(pot)}"/>` : '';
    const first = ah[0], lastR = ah[ah.length - 1];
    const sum = series.map(k => { const d = lastR[idx(k)] - first[idx(k)]; return `<span style="--c:${SC[k]}"><b>${SN[k]}</b> ${lastR[idx(k)]} ${dl(d)}</span>`; }).join('');
    return `<div class="pf-gchips">${chips}</div><div class="pf-gwrap"><div class="pf-gy">${ylab}</div><div class="pf-gbox"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${grid}${potL}${lines}</svg>${series.includes('ovr') ? `<em class="pf-potl" style="top:${Y(pot) / H * 100}%">ceiling ~${pot}</em>` : ''}</div></div>
    <div class="pf-gx"><span>${shortDate(t0)}</span><span class="pf-gsum">${sum}</span><span>${shortDate(t1)}</span></div>`;
  }

  function fstats(f) {
    const H = (f.hist || []).filter(h => /^[WLD]$/.test(h.res)), W = H.filter(h => h.res === 'W');
    const tm = h => { const m = /R(\d+) (\d+):(\d+)/.exec(h.how || ''); return m ? (m[1] - 1) * 300 + (+m[2]) * 60 + (+m[3]) : null; };
    const fmt = x => x == null ? '–' : `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`;
    const best = re => { const t = W.filter(h => re.test(h.how || '')).map(tm).filter(x => x != null); return t.length ? Math.min(...t) : null; };
    let st = 0, bs = 0; for (const h of H.slice().reverse()) { st = h.res === 'W' ? st + 1 : 0; bs = Math.max(bs, st); }
    const c = re => W.filter(h => re.test(h.how || '')).length;
    return [['Fast win', fmt(best(/KO|Sub/))], ['Fast KO', fmt(best(/KO/))], ['Fast sub', fmt(best(/Sub/))], ['KOs', c(/KO/)], ['Subs', c(/Sub/)], ['Decs', c(/Decision/)], ['Streak', bs], ['KO losses', H.filter(h => h.res === 'L' && /KO/.test(h.how || '')).length]];
  }
  function careerPane(f) {
    const r = f.rec, belts = [...new Set(f.belts)], H = f.hist || [];
    const lv = [['Am', r.am], ['Semi', r.semi], ['Pro', r.pro]].concat(r.bk && (r.bk.w + r.bk.l) ? [['BKB', r.bk]] : []);
    const fin = H.filter(h => h.res === 'W' && !/Decision/.test(h.how || '')).length, wins = H.filter(h => h.res === 'W').length;
    const tl = H.slice(0, 40).map(h => { const c = h.res === 'W' || h.res === 'GOLD' ? 'w' : h.res === 'L' ? 'l' : 'd';
      return `<div class="pf-tl ${c}"><span class="pf-tld">${h.t ? shortDate(h.t) : ''}</span><b class="hres ${c}">${esc(h.res)}</b><div class="sp"><b>${esc(h.opp)}</b><small>${esc(h.how || '')}${h.promo ? ' · ' + esc(h.promo) : ''}</small></div></div>`; }).join('');
    return `<div class="pf-cr"><div class="pf-crs">
      <div class="pf-recs">${lv.map(([n, x]) => `<div><span>${n}</span><b class="pfn" style="--n:${rec(x).length}">${rec(x)}</b></div>`).join('')}</div>
      <div class="pf-recs">${fact('Fin%', wins ? Math.round(fin / wins * 100) + '%' : '–')}${fact('Defs', f.defs || 0)}${fact('Rival', f.rival && getF(f.rival) ? esc(getF(f.rival).last) : '–')}</div>
      <h3 style="margin:10px 0 4px">Fight stats</h3><div class="pf-recs pf-fst">${fstats(f).map(([l, v]) => fact(l, v)).join('')}</div>
      ${belts.length ? `<div class="pf-belts">${belts.map(b => `<span class="pf-belt">${beltIcon(b, 'bimg big')} ${esc(b)}</span>`).join('')}</div>` : (f.oldB || []).length ? '' : '<p class="mut">No belts yet. Win a title fight to hang gold in the gym.</p>'}${(f.oldB || []).length ? `<h3>Former titles</h3><div class="pf-old">${f.oldB.map(b => `<span class="chip">${esc(b.replace(/ Champion$/, ''))}</span>`).join('')}</div>` : ''}
      <div class="pf-spons"><span class="ds-eyebrow">Sponsors</span>${(f.spons || []).length ? f.spons.map(s => `<div class="row"><b class="sp">${esc(s.b)}</b><span class="mut">${money(s.pay)}/wk · ${s.wk}w</span></div>`).join('') : '<p class="mut">No deals yet. Brands call fighters with hype and fans.</p>'}</div>
    </div><div class="pf-tlw">${tl ? `<span class="ds-eyebrow">Fight history · ${H.length}</span>${tl}` : UIH.emptyB('offers', 'No fights yet', 'Accept a fight offer to start building a record.')}</div></div>`;
  }

  function lifeCard(f) { // fighterlife.js: ambition, gym bond, training partner
    const L = window.LIFE; if (!L || !L.AMBS) return ''; L.lifeInit(f); const A = L.AMBS[f.amb], s = L.ambSat(f), m = f.mate && getF(f.mate);
    const mood = s > .25 ? ['g', 'Fulfilled'] : s < -.2 ? ['b', 'Frustrated'] : ['y', 'Content'];
    return `<div class="pf-life"><div class="pf-amb" title="${esc(A ? A.d : '')}"><span>Ambition</span><b>${A ? A.n : '—'}</b><span class="chip ${mood[0]}">${mood[1]}</span></div>
      ${UIH.mbar('Gym bond', f.bond)}<div class="pf-amb"><span>Training partner</span><b>${m ? esc(fname(m)) : '<span class="mut">None in range</span>'}</b></div></div>`;
  }
  function overviewPane(f) {
    if (window.JUN && JUN.kid(f)) return JUN.pane(f);
    const U = UIH, pk = PERS[persOf(f)], pr = canPromote(f);
    const cond = `${U.mbar('Morale', f.morale)}${U.mbar('Fatigue', 100 - f.fatigue).replace(/<b>\d+<\/b>/, `<b>${Math.round(f.fatigue)}</b>`)}${U.mbar('Body', 100 - f.wear).replace(/<b>\d+<\/b>/, `<b>${Math.round(100 - f.wear)}</b>`)}`;
    const st = [f.inj ? `<span class="chip b">Injured: ${esc(f.inj.n)}, ${f.inj.wk} week${f.inj.wk > 1 ? 's' : ''}</span>` : '', f.susp > 0 ? `<span class="chip b">Suspended for ${f.susp} week${f.susp > 1 ? 's' : ''}</span>` : '', f.fight ? `<span class="chip y">Fights ${esc(getF(f.fight.opp)?.last || 'a tournament')} ${f.fight.wk - G.t < 1 ? 'this week' : f.fight.wk - G.t === 1 ? 'next week' : `in ${f.fight.wk - G.t} weeks`}</span>` : '', f.promo ? `<span class="chip">${esc(promoById(f.promo.id).n)} · ${DEALS.left(f)}</span>` : ''].join('') || '<span class="chip g">Fit &amp; available</span>';
    return `<div class="pf-ov">
      <div class="card"><h3>Condition</h3>${window.DIET ? DIET.warn(f) + DIET.btn(f) : ''}<button class="sm wcb" data-wco="${f.id}">Change weight class</button><div class="pf-cond">${cond}</div><div class="pf-phys"><span>${ft(f.h)}</span><span>${f.reach}" reach</span><span>${f.wt} lb</span><span>${esc(f.stance)}</span></div><div class="pf-chips">${st}</div></div>
      <div class="card"><h3>Personality</h3><div class="pf-pers"><b>${pk.n}</b><span>${esc(pk.d)}</span></div>
        <div class="pf-chips">${f.traits.map(t => `<span class="chip ${TRAITS[t].good ? 'g' : 'b'}" title="${esc(TRAITS[t].d)}">${TRAITS[t].n}</span>`).join('') || '<span class="mut">No notable traits</span>'}</div>
        ${(f.tt || []).length ? `<div class="pf-tt">${ttList(f)}</div>` : ''}${lifeCard(f)}</div>
      ${window.GROW ? GROW.chip(f) : ''}<div class="card pf-biz"><div class="pf-kv">
        ${f.contract.am || (typeof amateurize === 'function' && (amateurize(f), f.contract.am)) ? `<div><span>Contract</span><b>Amateur</b></div><div><span>Wage</span><b>Unpaid</b></div><div><span>PPV/BK cut</span><b>${f.contract.cut}%</b></div>` : `<div><span>Contract</span><b>${f.contract.weeks}w</b></div>${f.level === 'pro' && typeof fanMerch === 'function' ? `<div><span>Merch</span><b>${money(Math.round(fanMerch(f)))}</b></div>` : ''}<div><span>Stipend</span><b>${money(f.contract.stip)}</b></div><div><span>Gym cut</span><b>${f.contract.cut}%</b></div>`}
        <div><span>Hype</span><b>${Math.round(f.hype)}</b></div><div data-sheet="social"><span>Followers</span><b>${fansTxt(f.fans)} 📱</b></div><div><span>Evo pts</span><b>${f.ep || 0}</b></div></div>
        <div class="pf-act">${pr.to ? `<button class="gold sm" data-promote="${f.id}">Turn ${pr.to === 'pro' ? 'Pro' : 'Semi-Pro'}</button>` : `<span class="mut" title="${esc(pr.no)}">Next level: ${esc(pr.no)}</span>`}${f.level === 'youth' ? '' : `<button class="sm" data-flo="${f.id}">Find a league</button>`}${f.contract.am ? '' : `<button class="sm" data-reneg="${f.id}">Renegotiate</button>`}${typeof dropBtn === 'function' ? dropBtn(f) : ''}${typeof agentBtn === 'function' ? agentBtn(f) : ''}<button class="sm" data-release="${f.id}">Release</button></div></div>
    </div>`;
  }

  function planPane(f) {
    const ci = cutInfo(f), wcs = WCS.filter((w, i) => Math.abs(i - WCS.findIndex(x => x.id === wcForWeight(f.wt))) <= 1);
    return `<div class="pf-pl"><div class="card"><h3>Weekly plan</h3><div class="pf-sel">
      <div><label class="mut">Training focus</label><select data-set="focus">${Object.entries(FOCUS).map(([k, v]) => `<option value="${k}" ${f.focus === k ? 'selected' : ''}>${v.n}${v.inj > 1.5 ? ' (injury risk!)' : ''}</option>`).join('')}</select></div>
      <div><label class="mut">Diet</label><select data-set="diet">${DIETS.map(d => `<option value="${d.id}" ${f.diet === d.id ? 'selected' : ''}>${d.n} — ${money(d.cost)}/wk</option>`).join('')}</select></div>
      <div><label class="mut">Default gameplan</label><select data-set="plan">${Object.entries(PLANS).map(([k, v]) => `<option value="${k}" ${f.plan === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div><label class="mut">Division · ${Math.max(0, Math.round(ci.over))}% cut${ci.over > ci.allow ? ', too much' : ''}</label><select data-set="wc">${wcs.map(w => `<option value="${w.id}" ${f.wc === w.id ? 'selected' : ''}>${w.name} (${w.lim} lb)</option>`).join('')}</select></div></div>
      ${ci.pen > 0 ? `<p class="chip b">Brutal cut: −${Math.round(ci.pen)} cardio on fight night${ci.miss ? ', likely to MISS WEIGHT' : ''}</p>` : ''}
      ${eligibleLevel(f, promoById('bkb')) ? '<div class="pf-act"><button class="sm" data-bk>Find bare-knuckle fight</button></div>' : ''}</div>
      ${UIH.campCard(f)}</div>`;
  }

  function view(f) {
    const U = UIH;
    if (!f.ah || !f.ah.length) snap(f);
    const r = f.level === 'pro' ? f.rec.pro : allRec(f), belts = [...new Set(f.belts)], live = R3D.ok && !U.lowG(), rk = U.rankTxt(f);
    const panes = { ov: overviewPane, at: attrPane, mv: f => `<div class="pf-mv">${movesCard(f)}${U.evoCard(f)}</div>`, dv: f => `<div class="pf-dev" id="pfdev">${graph(f)}</div>`, cr: careerPane, pl: planPane, so: f => `<div class="pf-so">${SOC.pane(f)}</div>` };
    return `<div class="pf">
    <div class="pf-side"><div class="pf-stage ${belts.length ? 'champ' : ''}" id="pf3d">${live ? '' : U.fig(f, 150)}
      <div class="pf-ovr"><b>${ovr(f)}</b><small>OVR</small></div>
      <div class="pf-pot">${U.potF(f)}<small>Potential</small></div>
      <div class="pf-plate">${belts.length ? `<span class="pf-gold">🏆 Champion</span>` : !/^(UR|Unranked)$/.test(rk) ? `<span class="pf-rk">${rk}</span>` : ''}${belts.length ? '' : `<span>${esc(U.lvlName(f.level))}</span>`}</div>
    </div><button class="sm pf-back" data-sheet="roster">‹ All fighters</button></div>
    <div class="pf-main">
      <div class="pf-facts">${f.level === 'youth' ? `${fact('Bouts', `${YOUTH.J(f).w}-${f.jr.l}`, 'big')}${fact('Medals', YOUTH.med(f) || '—', 'md')}${fact('Age', age(f))}${fact('Style', style(f), 'st')}` : `${fact('Record', rec(r), 'big')}${fact('Rank', rk)}${fact('Belts', belts.length ? `🏆 ${belts.length}` : '—', belts.length ? 'gold' : '')}${typeof fameTag === 'function' ? fact('Fame', `<span title="${FAME[fameLv(f)][0]} · ${popOf(f)[2]}"><span style="color:${FAME[fameLv(f)][1]}">${fameLv(f)}★</span> ${popOf(f)[1]}</span>`) : ''}${fact('Age', age(f))}${fact('Style', style(f), 'st')}<div class="pf-f"><span>Form</span>${U.formG(f)}</div>`}</div>
      <div class="pf-tabs">${TABS.map(([k, n]) => `<button data-pft="${k}" class="${tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="pf-panes">${TABS.map(([k]) => `<div class="pf-pane ${tab === k ? 'on' : ''}" data-p="${k}">${panes[k](f)}</div>`).join('')}</div>
    </div></div>`;
  }

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-pft],[data-pfs]'); if (!t || !t.closest('.pf')) return;
    if (t.dataset.pft) {
      tab = t.dataset.pft;
      document.querySelectorAll('.pf-tabs [data-pft]').forEach(b => b.classList.toggle('on', b === t));
      document.querySelectorAll('.pf-pane').forEach(p => { p.classList.toggle('on', p.dataset.p === tab); if (p.dataset.p === tab) p.scrollTop = 0; });
    } else {
      const k = t.dataset.pfs, f = getF(UIH.selF()); if (!f) return;
      series = series.includes(k) ? (series.length > 1 ? series.filter(x => x !== k) : series) : [...series, k];
      const d = document.getElementById('pfdev'); if (d) d.innerHTML = graph(f);
    }
  });
  return { view, snap, snapAll, style, get tab() { return tab; }, set tab(v) { tab = v; } };
})();
