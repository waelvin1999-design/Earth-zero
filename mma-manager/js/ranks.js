// ===== Division rankings (full ladders: "#298 of 420") + visible promotion =====
const DIV = { amateur: { S: 420, k: 27, n: 'Amateur', pid: 'ram' }, semipro: { S: 260, k: 22, n: 'Semi-Pro', pid: 'icc' }, pro: { S: 600, k: 32, n: 'Pro' } };
const mineF = f => G.fighters.includes(f);
function estRp(f) { const d = DIV[f.level] || DIV.amateur; return mineF(f) ? (f.rp || 0) : Math.max(0, (ovr(f) - (f.level === 'pro' ? 40 : f.level === 'semipro' ? 32 : 24)) * 2.6); }
function jit(f) { let h = 0; for (const c of String(f.id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return ((h + G.t * 7) % 7) - 3; }
// returns { r: number (0 = champion), of: size, lbl: 'Amateur Lightweight' }
function divRank(f) {
  if (!f || f.level === 'youth') return null;
  const wn = wcById(f.wc).name;
  if (f.level === 'pro' && f.promo) {
    const p = promoById(f.promo.id), L = G.ranks[f.promo.id] && G.ranks[f.promo.id][f.wc];
    const r = L ? L.indexOf(f.id) : -1;
    if (r >= 0) return { r, of: L.length, lbl: `${p.n} ${wn}` };
  }
  const d = DIV[f.level] || DIV.amateur;
  if ((f.belts || []).some(b => b.includes(wn) && PROMOS.some(p => p.lvl === f.level && b.startsWith(p.n)))) return { r: 0, of: d.S, lbl: `${d.n} ${wn}` };
  return { r: drkOf(f), of: d.S, lbl: `${d.n} ${wn}` };
}
// every fighter holds a numbered spot in his level's division
function drkOf(f) {
  const d = DIV[f.level] || DIV.amateur;
  if (f.drk && f.drkL === f.level) return f.drk;
  f.drkL = f.level;
  f.drk = mineF(f) ? (f.rp ? clamp(Math.round(d.S * Math.exp(-f.rp / d.k)), 1, d.S) : d.S) : clamp(Math.round(d.S * Math.exp(-estRp(f) / d.k)), 1, d.S);
  return f.drk;
}
function seedOpp(f, op) { // place a booked opponent near your fighter, by skill gap
  if (!op || (op.drk && op.drkL === f.level)) return;
  const d = DIV[f.level] || DIV.amateur, me = drkOf(f);
  op.drkL = f.level; op.drk = clamp(Math.round(me - (ovr(op) - ovr(f)) * 5 + gauss() * Math.max(4, me * .12)), 1, d.S);
}
function divRankTxt(f) { const x = divRank(f); return !x ? 'UR' : x.r === 0 ? 'Champion' : '#' + x.r; }
function divRankLong(f) { const x = divRank(f); return !x ? 'Youth — unranked' : x.r === 0 ? `Champion · ${x.lbl}` : `#${x.r} of ${x.of} · ${x.lbl}`; }

// ranking points from results
if (typeof applyResult === 'function' && !applyResult._rk) {
  const _ar = applyResult;
  applyResult = function (f, res) {
    const fi = f.fight ? { ...f.fight } : null, lv = f.level, before = divRank(f);
    const out = _ar.apply(this, arguments);
    try {
      if (fi && fi.type !== 'tourney' && f.level === lv) {
        const win = res.winner === 0, draw = res.winner === -1, op = fi.opp != null ? getF(fi.opp) : null, d = DIV[f.level] || DIV.amateur;
        const inRoster = before && f.level === 'pro' && f.promo && (G.ranks[f.promo.id] || {})[f.wc] && G.ranks[f.promo.id][f.wc].includes(f.id);
        if (!inRoster && !draw && (promoById(fi.pid) || {}).lvl !== 'bk') {
          const me = drkOf(f); if (op) { op.level = op.level || f.level; if (op.drkL !== f.level) seedOpp(f, op); }
          const them = op && op.drk ? op.drk : me;
          if (win) { if (them < me) { f.drk = them; op.drk = Math.min(d.S, them + 1); } else f.drk = Math.max(1, me - 1); }
          else { const drop = them < me ? (me - them > 20 ? 1 : 2) : clamp(3 + Math.round((them - me) / 8), 3, 8); f.drk = Math.min(d.S, me + drop); if (op && them > me) op.drk = Math.max(1, them - drop); }
        }
        const after = divRank(f);
        if (before && after && after.r > 0 && before.r > 0 && after.r > before.r) log(`📉 ${fname(f)} drops to #${after.r} (was #${before.r}).`, 'bad');
        if (before && after && after.r > 0 && before.r > after.r) log(`📈 ${fname(f)} moves up to ${divRankLong(f)} (was #${before.r}).`, 'good');
      }
    } catch (e) { console.error(e); }
    return out;
  };
  applyResult._rk = 1;
}

// weekly: decay, reset on level change, promotion prompt
function ranksWeek() {
  for (const o of G.offers || []) if (o.opp != null && !o._sd) { o._sd = 1; const f = G.fighters.find(x => x.id === o.fid), op = getF(o.opp); if (f && op && f.level !== 'youth') seedOpp(f, op); }
  for (const f of G.fighters) {
    if (f._rl !== f.level) { if (f._rl) f.rp = 0; f._rl = f.level; }
    if (f.rp) f.rp *= .996;
    const c = typeof canPromote === 'function' ? canPromote(f) : {};
    if (c.to && f._prN !== f.level + c.to && G.events) { f._prN = f.level + c.to; G.events.push({ type: 'story', key: 'promoReady', fid: f.id, to: c.to }); }
  }
}
if (typeof advanceWeek === 'function' && !advanceWeek._rk) { const _aw = advanceWeek; advanceWeek = function () { const o = _aw.apply(this, arguments); try { ranksWeek(); } catch (e) { console.error(e); } return o; }; advanceWeek._rk = 1; }

if (typeof STORY === 'object') STORY.promoReady = {
  icon: '⬆️', title: (f, e) => `${f.last} can turn ${e && e.to === 'pro' ? 'PRO' : 'Semi-Pro'}!`, when: () => false,
  text: (f, e) => e && e.to === 'pro'
    ? `${fname(f)} has done enough on the semi-pro circuit. Turning professional means real purses, promotion contracts, rankings and title belts — and much tougher opponents. Currently ${divRankLong(f)}.`
    : `${fname(f)} has proven himself as an amateur. Semi-pro means paid fights (small purses) and a tougher field. Currently ${divRankLong(f)}.`,
  choices: (f, e) => [{ t: `Turn ${e && e.to === 'pro' ? 'Pro' : 'Semi-Pro'} now`, d: 'Bigger purses, harder fights, a fresh ranking ladder' }, { t: 'Not yet', d: 'Keep building — you can promote any time from his profile or the home screen' }],
  pick(f, i) { if (i) return `${f.last} stays at ${f.level === 'amateur' ? 'amateur' : 'semi-pro'} level for now.`; promote(f); return `${f.last} is now ${f.level === 'pro' ? 'a PROFESSIONAL' : 'semi-pro'}!`; },
};

// division ladder table for the Rankings screen (amateur / semi-pro)
function divTable(lvl, wc) {
  const d = DIV[lvl]; if (!d) return '';
  G.ladder = G.ladder || {}; G.ladder[lvl] = G.ladder[lvl] || {};
  if (!G.ladder[lvl][wc]) G.ladder[lvl][wc] = Array.from({ length: 15 }, () => { const n = genName(); return `${n.first} ${n.last}`; });
  const names = G.ladder[lvl][wc], esc = UIH.esc;
  const mine = G.fighters.filter(f => f.level === lvl && f.wc === wc).map(f => ({ f, x: divRank(f) })).filter(o => o.x);
  const rows = names.map((n, i) => ({ r: i + 1, n })).concat(mine.map(o => ({ r: o.x.r, n: fname(o.f), me: 1 })));
  rows.sort((a, b) => a.r - b.r || (b.me || 0) - (a.me || 0));
  let last = 0; const out = [];
  for (const row of rows) { if (row.r > last + 1 && last >= 15) out.push(`<tr><td colspan="2" class="mut">…</td></tr>`); out.push(`<tr class="${row.me ? 'me' : ''}"><td>${row.r === 0 ? '👑' : '#' + row.r}</td><td>${esc(row.n)}${row.me ? ' ★' : ''}</td></tr>`); last = Math.max(last, row.r); }
  if (last < d.S) out.push(`<tr><td colspan="2" class="mut">… ${d.S} ranked fighters in this division</td></tr>`);
  return `<div class="card"><h3>${d.n} ${wcById(wc).name} rankings</h3><table><tr><th>Rank</th><th>Fighter</th></tr>${out.join('')}</table><p class="mut" style="margin-top:6px">Wins climb the ladder (finishes faster). Losses drop you. Ranking resets when a fighter moves up a level.</p></div>`;
}
