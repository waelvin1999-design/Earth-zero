// ===== Rivals: nemesis gym, head-to-head, NPC callouts, hosted shows, champion bonuses, belt images =====
// belt image: img/belts/<promo id>.png (falls back to 🏆 if missing)
function beltPromo(b) { return PROMOS.find(p => String(b).startsWith(p.n)); }
function beltIcon(b, cls) { const p = beltPromo(b); return p ? `<img class="${cls || 'bimg'}" src="img/belts/${p.id}.png" alt="" onerror="this.outerHTML='🏆'">` : '🏆'; }

function rvInit() { legacyInit(); for (const g of G.gyms) { g.hw = g.hw || 0; g.hl = g.hl || 0; g.heat = g.heat || 0; } }
const nemesis = () => G.nem != null ? G.gyms[G.nem] : null;
const isNemF = o => { const g = gymOf(o); return !!g && g === nemesis(); };

// head-to-head + heat from every fight vs a rival gym fighter
if (typeof legacyResult === 'function' && !legacyResult._rv) {
  const _lr = legacyResult;
  legacyResult = function (f, res, fi, opp) {
    _lr.apply(this, arguments);
    try { // public image + fan reaction
      const sec = typeof secs === 'function' ? secs(res) : 900, fin = res.winner === 0 && res.method !== 'Decision';
      if (res.winner === 0) popAdj(f, fin ? (sec < 120 ? 6 : 3) : 1);
      if (fi && fi.pid === 'bkb') popAdj(f, -4);
      if ((f.pop || 0) <= -60) f.hype += 2; // people pay to see the villain lose
      if ((f.pop || 0) >= 60) f.fans = Math.round((f.fans || 0) * 1.06);
    } catch (e) { }
    rvInit(); const g = gymOf(opp); if (!g) return;
    const nem = g === nemesis();
    if (res.winner === 0) { g.hw++; g.heat += 1; if (nem) { G.rep += .8; f.hype += 4; f.morale = clamp(f.morale + 6, 0, 100); log(`⚔️ ${fname(f)} beat ${g.n}'s ${opp.last} — nemesis gym humbled! (+rep, +hype)`, 'good'); } }
    else if (res.winner === 1) { g.hl++; g.heat += 2; if (nem) { f.morale = clamp(f.morale - 6, 0, 100); G.rep = Math.max(0, G.rep - .4); log(`⚔️ ${g.n} took that one. They'll be gloating for weeks.`, 'bad'); } }
    // a loss to a rival-gym fighter, or a war, sparks a fighter rivalry
    if (!f.rival && res.winner === 1 && R() < .7) f.rival = opp.id;
  };
  legacyResult._rv = 1;
}

function rivalsWeek() {
  rvInit();
  for (const g of G.gyms) g.heat = Math.max(0, g.heat - .02);
  // crown a nemesis
  const hot = [...G.gyms].sort((a, b) => b.heat - a.heat)[0], ni = G.gyms.indexOf(hot);
  if (hot.heat >= 5 && G.t >= 52 && hot.hw + hot.hl >= 4 && G.nem !== ni && (G.nem == null || hot.heat > nemesis().heat + 2)) {
    G.nem = ni; G.events.push({ type: 'story', key: 'nemesis', fid: (G.fighters[0] || {}).id, gym: hot.n });
    log(`🔥 ${hot.n} is now your NEMESIS gym. Every fight against them counts double.`, 'info');
  }
  // NPC callouts: a ranked fighter from a rival gym targets yours
  if (G.t % 3 === 0) for (const f of G.fighters) {
    if (f.rival || f.fight || f.level === 'youth' || !f.promo || R() > .05) continue;
    const L = G.ranks?.[f.promo]?.[f.wc]; if (!L) continue;
    const my = L.indexOf(f.id), c = L.filter((id, i) => i !== my && Math.abs(i - (my < 0 ? L.length : my)) <= 5).map(getF).filter(o => o && gymOf(o));
    if (!c.length) continue;
    const o = c.find(isNemF) || pick(c); f.rival = o.id;
    G.events.push({ type: 'story', key: 'callout', fid: f.id }); break;
  }
  // rival gyms (nemesis first) go after your champions, however happy they are
  const champs = G.fighters.filter(f => (f.belts || []).length && !f.fight && f.level !== 'youth');
  if (champs.length && !G.events.some(e => e.key === 'poach') && R() < .02 && typeof fairPay === 'function') {
    const f = pick(champs), gy = nemesis() || pick(G.gyms);
    G.events.push({ type: 'story', key: 'poach', fid: f.id, amt: Math.max(250, Math.round(fairPay(f) * 2.2 / 10) * 10), gym: gy.n });
    log(`💼 ${gy.n} is making a big offer to your champion ${fname(f)}.`, 'bad');
  }
  // nemesis trash talk
  const N = nemesis();
  if (N && G.fighters.length && R() < .03) G.events.push({ type: 'story', key: 'trash', fid: pick(G.fighters).id, gym: N.n });
  // champions expect a share: belt bonuses (late-game money sink)
  let bill = 0; for (const f of G.fighters) bill += [...new Set(f.belts || [])].reduce((s, b) => s + ((beltPromo(b) || {}).tier || 1) * 90, 0);
  if (bill) { G.money -= bill; if (G.weekFin) G.weekFin.staff = (G.weekFin.staff || 0) - bill; }
}
if (typeof careerWeek === 'function' && !careerWeek._rv) { const _cw = careerWeek; careerWeek = function () { const o = _cw.apply(this, arguments); try { rivalsWeek(); } catch (e) { console.error(e); } return o; }; careerWeek._rv = 1; }

// host your own fight night (money sink with real upside)
const showCost = () => 20000 + (G.tier || 0) * 15000 + Math.round(Math.max(0, G.money - 150000) * .08 / 1000) * 1000;
function hostShow() {
  rvInit();
  if (G.t - (G.lastShow || -99) < 12) return `Next show possible in ${12 - (G.t - G.lastShow)} weeks.`;
  const c = showCost(); if (G.money < c) return `Need ${money(c)}.`;
  G.money -= c; G.lastShow = G.t; G.shows = (G.shows || 0) + 1;
  const t = G.tier || 0, rep = 1.5 + t * .6, mem = 6 + t * 4;
  G.rep += rep; G.members = (G.members || 0) + mem;
  for (const f of G.fighters) { f.hype += 3 + t; f.morale = clamp(f.morale + 5, 0, 100); f.fans = Math.round((f.fans || 0) * 1.08 + 40); }
  const N = nemesis(); if (N) { N.rep = Math.max(0, N.rep - 1); N.heat += 1; }
  log(`🎪 ${G.gymName} Fight Night sold out! +${rep.toFixed(1)} rep, +${mem} members, whole roster hyped.`, 'good');
  save(); return `Fight Night hosted for ${money(c)}.`;
}

if (typeof STORY === 'object') {
  STORY.nemesis = {
    icon: '🔥', title: () => 'A nemesis is born', when: () => false,
    text: (f, e) => `${e.gym} has had enough of ${G.gymName}. Their head coach told the press your gym is "a fluke with a nice logo". From now on, fights against their fighters carry extra weight: wins boost rep and hype, losses hurt morale.`,
    choices: () => [{ t: 'Fire back in the press', d: '+2 hype to everyone, heat rises' }, { t: 'Let results talk', d: '+3 morale to everyone' }],
    pick(f, i, e) { const N = nemesis(); if (!i) for (const x of G.fighters) popAdj(x, -4); if (i) { for (const x of G.fighters) x.morale = clamp(x.morale + 3, 0, 100); return 'Heads down. Work speaks louder.'; } for (const x of G.fighters) x.hype += 2; if (N) N.heat += 2; return `"Tell ${e.gym} to bring their best." The feud is on.`; },
  };
  STORY.trash = {
    icon: '🗯️', title: () => 'Trash talk', when: () => false,
    text: (f, e) => `${e.gym} posted a video mocking ${fname(f)}'s last performance. The comments are brutal.`,
    choices: f => [{ t: `${f.last} responds`, d: '+4 hype, fans start to hate him' }, { t: 'Ignore it', d: '−2 morale, public respects it' }],
    pick(f, i) { if (i) { f.morale = clamp(f.morale - 2, 0, 100); popAdj(f, 2); return `${f.last} stews in silence.`; } f.hype += 4; popAdj(f, -8); if (R() < .3) { f.morale = clamp(f.morale - 4, 0, 100); return `The clapback went viral… but it got under ${f.last}'s skin.`; } return `${f.last}'s reply went viral. +4 hype.`; },
  };
}

// Rivals card + host button on the Legacy screen (ui.js calls rivalsCard)
function rivalsCard() {
  rvInit(); const esc = UIH.esc, N = nemesis(), wait = 12 - (G.t - (G.lastShow || -99));
  const riv = G.fighters.filter(f => f.rival && getF(f.rival)).map(f => { const o = getF(f.rival), h = (f.hist || []).filter(x => x.opp === fname(o)); const w = h.filter(x => x.res === 'W').length; return `<div class="row" style="padding:4px 0;border-bottom:1px solid rgba(255,255,255,.06)"><span class="sp"><b>${esc(f.last)}</b> vs ${esc(fname(o))}${gymOf(o) ? ` <span class="mut">(${esc(gymOf(o).n)})</span>` : ''}</span><span>${h.length ? `${w}-${h.length - w}` : 'unfought'}</span></div>`; }).join('');
  return `<div class="card"><h3>Rivals</h3>
    ${N ? `<p style="margin:2px 0 8px"><b style="color:${N.c}">🔥 Nemesis: ${esc(N.n)}</b></p>` : '<p class="mut">No nemesis yet — keep fighting rival gyms.</p>'}
    <table><tr><th>Gym</th><th>H2H</th><th>Heat</th></tr>${G.gyms.map((g, i) => `<tr><td><span style="color:${g.c}">${esc(g.n)}</span>${i === G.nem ? ' 🔥' : ''}</td><td>${g.hw}-${g.hl}</td><td>${'▮'.repeat(Math.min(8, Math.round(g.heat)))}</td></tr>`).join('')}</table>
    <h3 style="margin-top:10px">Fighter feuds</h3>${riv || '<p class="mut">None yet.</p>'}
    <h3 style="margin-top:10px">Host a Fight Night</h3><p class="mut">Rep, members, hype for the roster; dents your nemesis. Every 12 weeks.</p>
    <button class="pri" data-host="1" ${wait > 0 ? 'disabled' : ''}>${wait > 0 ? `Ready in ${wait} wk` : `Host for ${money(showCost())}`}</button></div>`;
}
