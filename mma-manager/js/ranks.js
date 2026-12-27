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
  if (f.level === 'pro' && !mineF(f)) for (const p of PROMOS) if (p.roster) { const L = G.ranks[p.id] && G.ranks[p.id][f.wc], r = L ? L.indexOf(f.id) : -1; if (r >= 0) return { r, of: L.length, lbl: `${p.n} ${wn}` }; } // roster fighters use their organisation's own ranking
  const d = DIV[f.level] || DIV.amateur;
  if (!mineF(f) && f.champP && (G.pch || {})[f.champP + '|' + f.wc] === f.id) return { r: 0, of: d.S, lbl: `${d.n} ${wn}` };
  if ((f.belts || []).some(b => PROMOS.some(p => p.lvl === f.level && b === `${p.n} ${wn} Champion`))) return { r: 0, of: d.S, lbl: `${d.n} ${wn}` };
  return { r: drkOf(f), of: d.S, lbl: `${d.n} ${wn}` };
}
// every fighter holds a numbered spot in his level's division
// unique ladder: one fighter per number in each level/weight class (G.occ)
const okey = (lv, wc) => lv + '|' + wc;
function occM(lv, wc) { G.occ = G.occ || {}; return G.occ[okey(lv, wc)] = G.occ[okey(lv, wc)] || {}; }
function occFree(m, r) { const id = m[r]; if (id == null) return true; const o = getF(id); if (!o || o.drk !== r || o.drkL == null) { delete m[r]; return true; } return false; }
function unplace(f) { if (f.drkL && f._dwc) { const m = occM(f.drkL, f._dwc); if (m[f.drk] === f.id) delete m[f.drk]; } }
function placeAt(f, want) {
  const d = DIV[f.level] || DIV.amateur, m = occM(f.level, f.wc); want = clamp(Math.round(want), 1, d.S);
  for (let k = 0; k < d.S; k++) for (const r of [want - k, want + k]) if (r >= 1 && r <= d.S && occFree(m, r)) { f.drk = r; f.drkL = f.level; f._dwc = f.wc; m[r] = f.id; return r; }
  f.drk = want; f.drkL = f.level; f._dwc = f.wc; return want;
}
function moveTo(f, r) {
  const d = DIV[f.level] || DIV.amateur, m = occM(f.level, f.wc), old = drkOf(f); r = clamp(r, 1, d.S); if (r === old) return;
  delete m[old];
  if (r < old) { for (let k = old - 1; k >= r; k--) if (!occFree(m, k)) { const o = getF(m[k]); delete m[k]; o.drk = k + 1; m[k + 1] = o.id; } }
  else { for (let k = old + 1; k <= r; k++) if (!occFree(m, k)) { const o = getF(m[k]); delete m[k]; o.drk = k - 1; m[k - 1] = o.id; } }
  f.drk = r; m[r] = f.id;
}
function drkOf(f) {
  const d = DIV[f.level] || DIV.amateur;
  if (f.drk && f.drkL === f.level && f._dwc === f.wc) { const m = occM(f.level, f.wc); if (m[f.drk] === f.id) return f.drk; if (occFree(m, f.drk)) { m[f.drk] = f.id; return f.drk; } return placeAt(f, f.drk); }
  const keep = f.drk && f.drkL === f.level ? f.drk : null; unplace(f);
  const want = keep || (mineF(f) ? (f.rp ? d.S * Math.exp(-f.rp / d.k) : Math.max(d.S * .15, rankFor(f.level, ovr(f) - 6))) : d.S * Math.exp(-estRp(f) / d.k)); // a new man starts a little below where his skill says, not in last place against beginners
  return placeAt(f, want);
}
const onRoster = (f, op) => !!(f && op && f.promo && G.ranks[f.promo.id] && (G.ranks[f.promo.id][f.wc] || []).includes(op.id));
function seedOpp(f, op) { // place a booked opponent near your fighter, by skill gap
  if (!op || op.ex || op.champP || onRoster(f, op)) return; // an organisation's own fighters keep their real rating
  if (op.pool && op.drk && op.drkL === f.level) return; // circuit regulars keep their own rank and rating
  if (op.drk && op.drkL === f.level && op._dwc === op.wc) { const t = ovrAt(f.level, op.drk); if (Math.abs(ovr(op) - t) > 4) fitOvr(op, t + gauss() * 1.5); return; }
  const dr = divRank(f), isCh = !!dr && dr.r === 0; op.level = f.level; unplace(op);
  if (isCh) { const r = placeAt(op, 1 + Math.floor(Math.random() * 10)); fitOvr(op, ovrAt(f.level, r) + gauss()); recFit(op, f.level, r); return; } // champions only face top-10 contenders
  const me = (dr && dr.r) || drkOf(f);
  // opponents sit near your rank, and their rating matches their rank (higher rank = better fighter)
  const d = DIV[f.level] || DIV.amateur, want = clamp(Math.round(me * Math.exp(gauss() * .3) * ((f.streak || 0) >= 2 ? Math.max(.6, 1 - .07 * f.streak) : (f.streak || 0) <= -2 ? Math.min(1.8, 1 - .15 * f.streak) : 1)), 1, d.S); // win streaks draw higher-ranked names
  const r = placeAt(op, want); fitOvr(op, ovrAt(f.level, r) + gauss()); recFit(op, f.level, r);
}
const RCURVE = { amateur: [57, 35.5], semipro: [66, 48], pro: [90, 55] }; // rating of the number one and of the last man on each ladder
function ovrAt(lv, r) { const d = DIV[lv] || DIV.amateur, c = RCURVE[lv] || RCURVE.amateur; return c[0] - (c[0] - c[1]) * Math.log(Math.max(1, r)) / Math.log(d.S); }
function rankFor(lv, o) { const d = DIV[lv] || DIV.amateur, c = RCURVE[lv] || RCURVE.amateur; return clamp(Math.round(Math.exp((c[0] - o) / (c[0] - c[1]) * Math.log(d.S))), 1, d.S); }
function fitOvr(op, target) { // shift every attribute equally so the opponent's overall matches the target
  if (!op || !op.a || mineF(op)) return; const dl = target - ovr(op); if (Math.abs(dl) < .5) return;
  for (const [k] of ATTRS) { op.a[k] = clamp(op.a[k] + dl, 5, 99); if (op.pot) op.pot[k] = Math.max(op.pot[k] || 0, op.a[k]); }
}
const unrk = x => x && x.r >= (DIV[(x.lbl || '').startsWith('Semi') ? 'semipro' : (x.lbl || '').startsWith('Amateur') ? 'amateur' : 'pro'] || {}).S && x.of > 40;
const noBouts = f => { if (!f || !f.rec || f.promo) return false; const r = f.rec[f.level === 'pro' ? 'pro' : f.level === 'semipro' ? 'semi' : 'am']; return !!r && r.w + r.l + (r.d || 0) === 0; }; // debut pending: no number yet
function divRankTxt(f) { const x = divRank(f); return !x ? 'UR' : x.r === 0 ? 'Champion' : unrk(x) || noBouts(f) ? 'Unranked' : '#' + x.r; }
function divRankLong(f) { const x = divRank(f); return !x ? '' : x.r === 0 ? `Champion · ${x.lbl}` : unrk(x) || noBouts(f) ? `Unranked · ${x.lbl}` : `#${x.r} of ${x.of} · ${x.lbl}`; }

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
          const them = op && op.drk ? drkOf(op) : me;
          if (win) { // every win is a real climb: bigger jumps lower down, finishes and streaks add more
            const fin = res.method && res.method !== 'Decision', gain = Math.max(3, Math.round(me * (.12 + (fin ? .04 : 0) + Math.min(4, f.streak || 0) * .015)));
            const qual = them > me ? Math.max(.4, 1 - (them - me) / (me + 40)) : 1; // a much weaker opponent is worth a bit less
            const r = lrec(f), fair = fairR(f.level, r.w, r.l), to = me - Math.max(2, Math.round(gain * qual * (fair > me ? .5 : 1))); // a man ranked above his record climbs slower, a man ranked below it catches up
            moveTo(f, Math.min(them < me ? them : me, fair < to ? to - Math.round((to - fair) * .25) : to));
          }
          else { const drop = them < me ? (me - them > 20 ? 1 : 2) : clamp(3 + Math.round((them - me) / 8), 3, 8); if (op && them > me) moveTo(op, Math.max(1, them - drop)); const r = lrec(f), fair = fairR(f.level, r.w, r.l); moveTo(f, drkOf(f) + drop + Math.max(0, Math.round((fair - me) * .15))); }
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
// Every open promotion with a belt (amateur, semi-pro) has its own champion per weight class, kept in G.pch and rated for that promotion.
// Roster promotions already have one: the man at the top of their list.
const CHAMPO = { ram: 53, nam: 57, icc: 63, scs: 68 };
function champFix() { // saves from before v4.92: champions had been pushed up to world level by every title offer
  if (G.chv) return; G.chv = 1; G.pch = G.pch || {};
  for (const k in G.champs || {}) { const o = getF(G.champs[k]); if (o) { delete o.champ; if (!mineF(o)) o.temp = false; } } delete G.champs;
  for (const p of PROMOS) if (p.roster) for (const wc in G.ranks[p.id] || {}) { const L = G.ranks[p.id][wc].map(getF).filter(x => x && !mineF(x)); L.forEach((x, i) => { const cap = lgAt(p, i); if (ovr(x) > cap + 3) fitOvr(x, cap); }); }
  for (const f of G.fighters) { const fi = f.fight, p = fi && promoById(fi.pid), o = fi && getF(fi.opp); if (o && fi.title && !fi.defense && CHAMPO[p.id] && ovr(o) > CHAMPO[p.id] + 3) fitOvr(o, CHAMPO[p.id]); }
}
function pChamp(p, wc, make) { // who holds this promotion's belt: an NPC, one of your fighters, or nobody yet
  if (!p || !CHAMPO[p.id]) return null; G.pch = G.pch || {}; const k = p.id + '|' + wc, me = G.fighters.find(x => x.wc === wc && x.level === p.lvl && (x.belts || []).some(b => b === `${p.n} ${wcById(wc).name} Champion`)); if (me) return me;
  let o = getF(G.pch[k]); if (o && (mineF(o) || o.wc !== wc || o.champP !== p.id)) o = null;
  if (!o && make) { o = genFighter({ age: ri(22, 32), target: Math.round(CHAMPO[p.id] + gauss()), wc }); o.rec = { am: { w: 0, l: 0, d: 0 }, semi: { w: 0, l: 0, d: 0 }, pro: { w: 0, l: 0, d: 0 } }; crownNew(o, p, wc); fitOvr(o, CHAMPO[p.id] + gauss()); recFit(o, p.lvl, 1, 1); }
  return o || null;
}
{ const _cf = careerFix; careerFix = function () { const r = _cf.apply(this, arguments); try { champFix(); rkOnce(); } catch (e) { console.error(e); } return r; }; }
// Every league keeps its standard. Without this the strong men aged out, their replacements all started at the bottom, and the best league in the world got easier every year.
const lgAt = (p, i) => i ? p.opp[1] - (p.opp[1] - p.opp[0]) * Math.min(1, i / 13) : p.opp[1] + 3; // the champion stands out
function leagueWeek() {
  if (G.t % 4) return;
  for (const p of PROMOS) if (p.roster) for (const wc in G.ranks[p.id] || {}) G.ranks[p.id][wc].forEach((id, i) => { const x = getF(id); if (!x || mineF(x) || x.ex) return; const d = lgAt(p, i) - ovr(x); if (d > 1.5) fitOvr(x, ovr(x) + Math.min(1.5, .5 + d * .15)); });
}
function champWeek() { // belts change hands without you now and then: champions retire or move up
  if (G.t % 13 || !G.pch) return;
  for (const k in G.pch) { const o = getF(G.pch[k]), [pid, wc] = k.split('|'), p = promoById(pid); if (!o || mineF(o) || !p) { delete G.pch[k]; continue; }
    if (G.fighters.some(f => f.fight && f.fight.opp === o.id) || G.offers.some(x => x.opp === o.id)) continue;
    if (age(o) < 36 && R() > .12) continue; const old = fname(o); delete o.champP; delete G.pch[k]; const n = pChamp(p, o.wc, 1);
    if (n && G.fighters.some(f => f.wc === o.wc && f.level === p.lvl)) log(`🏆 ${old} gives up the ${p.n} ${wcById(o.wc).name} title${p.lvl === 'semipro' ? ' and turns pro' : ' and moves up'}. ${fname(n)} is the new champion.`, 'info'); }
}
function crownNew(o, p, wc) { G.pch = G.pch || {}; const k = p.id + '|' + wc, old = getF(G.pch[k]); if (old && old !== o) { delete old.champP; if (!mineF(old)) old.temp = true; } o.level = p.lvl; o.wc = wc; o.temp = false; o.champP = p.id; G.npc[o.id] = o; G.pch[k] = o.id; unplace(o); placeAt(o, rankFor(p.lvl, ovr(o))); }
function crownOpp(f, op, o) { const p = o && promoById(o.pid); if (!p || !CHAMPO[p.id]) return; const c = pChamp(p, f.wc, 1); if (c && c !== op && !mineF(c)) { if (op && op.temp) delete G.npc[op.id]; o.opp = c.id; } }
// rank and record speak the same language. rq: how good a rank is, 0 (last) to 1 (first). cq: the same for a record. fairR: the rank a record deserves
const rq = (lv, r) => { const S = (DIV[lv] || DIV.amateur).S; return .5 * (1 - Math.log(Math.max(1, r)) / Math.log(S)) + .5 * (1 - r / S); };
const cq = (w, l) => { const n = w + l; return clamp(((w + 2) / (n + 4) - .33) / .52, 0, 1) * (.35 + .65 * Math.min(1, n / 12)); };
function fairR(lv, w, l) { const S = (DIV[lv] || DIV.amateur).S, q = cq(w, l); let a = 1, b = S; while (a < b) { const m = (a + b) >> 1; if (rq(lv, m) > q) a = m + 1; else b = m; } return a; }
const lrec = f => f.rec[f.level === 'pro' ? 'pro' : f.level === 'semipro' ? 'semi' : 'am'];
function rkOnce() { // saves from before v5.02: give the strangers on the ladders a record that fits their number. Men your fighters have met keep theirs
  if (G.rkv === 2 || !G.npc) return; G.rkv = 2; const met = new Set(); for (const f of G.fighters) for (const h of f.hist || []) met.add(h.opp);
  for (const id in G.npc) { const o = G.npc[id]; if (!o || !o.rec || !o.drk || o.ex || o.promo || !DIV[o.level] || o.drkL !== o.level || met.has(fname(o))) continue; delete o._rf; recFit(o, o.level, o.drk, !!o.champP); }
}
// a ranked fighter's record matches where he sits: higher = more fights and a better win rate (with some luck)
function recFit(op, lv, r, champ) {
  if (!op || !op.rec || (op._rf === lv && !champ) || mineF(op)) return; op._rf = lv;
  const q = clamp(rq(lv, r) + gauss() * .05 + (champ ? .05 : 0), .02, 1), b = lv === 'pro' ? 'pro' : lv === 'semipro' ? 'semi' : 'am';
  const n = Math.max(1, Math.round(q * (lv === 'amateur' ? 13 : lv === 'semipro' ? 11 : 17) + 1.5 + Math.random() * 4)); let w = 0; for (let k = 1; k <= n; k++) if (Math.abs(cq(k, n - k) - q) <= Math.abs(cq(w, n - w) - q)) w = k;
  op.rec[b] = { w, l: n - w, d: Math.random() < .1 ? 1 : 0 };
}
function ranksSeed() {
  for (const o of G.offers || []) if (o.opp != null && !o._sd) { const f = G.fighters.find(x => x.id === o.fid), op = getF(o.opp); if (!f || !op || f.level === 'youth') continue; o._sd = 1;
    if (o.title && !o.defense) crownOpp(f, op, o); else seedOpp(f, op); }
}
['titleShots', 'genOffers'].forEach(n => { const fn = window[n]; if (typeof fn === 'function' && !fn._rs) { window[n] = function () { const r = fn.apply(this, arguments); try { ranksSeed(); } catch (e) { console.error(e); } return r; }; window[n]._rs = 1; } });
function ranksWeek() {
  ranksSeed();
  for (const o of G.offers || []) if (o.opp != null && !o._sd) { o._sd = 1; const f = G.fighters.find(x => x.id === o.fid), op = getF(o.opp); if (f && op && f.level !== 'youth') seedOpp(f, op); }
  try { champWeek(); leagueWeek(); } catch (e) { console.error(e); }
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
  pick(f, i) { if (i) return `${f.last} stays at ${f.level === 'amateur' ? 'amateur' : 'semi-pro'} level for now.`; promote(f); return `${BELT.upTxt(f)}`; },
};

// division ladder table for the Rankings screen (amateur / semi-pro)
function divTable(lvl, wc) {
  const d = DIV[lvl]; if (!d) return '';
  G.ladder = G.ladder || {}; G.ladder[lvl] = G.ladder[lvl] || {};
  if (!G.ladder[lvl][wc]) G.ladder[lvl][wc] = Array.from({ length: 15 }, () => { const n = genName(); return `${n.first} ${n.last}`; });
  const names = G.ladder[lvl][wc], esc = UIH.esc;
  const mine = G.fighters.filter(f => f.level === lvl && f.wc === wc).map(f => ({ f, x: divRank(f) })).filter(o => o.x);
  const m = occM(lvl, wc), occN = r => { if (occFree(m, r)) return null; const o = getF(m[r]); return o ? fname(o) : null; };
  const rows = names.map((n, i) => ({ r: i + 1, n: occN(i + 1) || n, me: mineF(getF(m[i + 1]) || {}) ? 1 : 0 })).concat(mine.filter(o => o.x.r > 15 || o.x.r === 0).map(o => ({ r: o.x.r, n: fname(o.f), me: 1 })));
  rows.sort((a, b) => a.r - b.r || (b.me || 0) - (a.me || 0));
  let last = 0; const out = [];
  for (const row of rows) { if (row.r > last + 1 && last >= 15) out.push(`<tr><td colspan="2" class="mut">…</td></tr>`); out.push(`<tr class="${row.me ? 'me' : ''}"><td>${row.r === 0 ? '<b class="chc">C</b>' : '#' + row.r}</td><td>${esc(row.n)}${row.me ? ' ★' : ''}</td></tr>`); last = Math.max(last, row.r); }
  if (last < d.S) out.push(`<tr><td colspan="2" class="mut">… ${d.S} ranked fighters in this division</td></tr>`);
  return `<div class="card"><h3>${d.n} ${wcById(wc).name} rankings</h3><table><tr><th>Rank</th><th>Fighter</th></tr>${out.join('')}</table><p class="mut" style="margin-top:6px">Wins climb the ladder (finishes faster). Losses drop you. Ranking resets when a fighter moves up a level.</p></div>`;
}

// ---- belts belong to one promotion + weight class: champions defend them in every fight there, and lose them on a loss ----
function beltOf(f, p) { if (!f || !p) return null; const wn = wcById(f.wc).name; return (f.belts || []).find(b => b === `${p.n} ${wn} Champion`) || (p.roster && typeof champOf === 'function' && champOf(f) && f.promo.id === p.id ? `${p.n} ${wn} Champion` : null); }
// is this title fight a defence? Settled just before the fight, and remembered for the result screens (f.fight is gone by then)
function setDef(f) { const fi = f && f.fight; if (fi && fi.type !== 'tourney') { if (fi.title && !fi.sf && beltOf(f, promoById(fi.pid))) fi.defense = true; f.wasDef = !!(fi.title && fi.defense); } return !!(f && f.wasDef); }
const beltTxt = (f, w) => (w === 0) === !f.wasDef ? 'AND NEW' : 'AND STILL'; // w: 0 my man won, 1 the other
if (typeof fightOffer === 'function' && !fightOffer._belt) {
  const _fo = fightOffer;
  fightOffer = function (f, p, title) {
    const n0 = G.offers.length, out = _fo.apply(this, arguments), o = G.offers[n0];
    if (o && f && o.show != null) { // purses swing fight to fight: hype, fame and luck of the negotiation
      const fame = typeof fameLv === 'function' ? fameLv(f) : 0, m = (.78 + Math.random() * .5) * (1 + fame * .06) * (f.promo ? 1 + (f.hype || 0) / 140 : 1);
      o.show = Math.max(0, Math.round(o.show * m / 25) * 25); o.win = Math.max(0, Math.round(o.win * (m + (Math.random() - .5) * .2) / 25) * 25); }
    if (o && f && p && beltOf(f, p)) { if (!o.title) { o.show *= 2; o.win *= 2; } o.title = true; o.defense = true; o.rounds = 5; if (o.rematch) o.rematch = false; }
    return out;
  };
  fightOffer._belt = 1;
}
if (typeof applyResult === 'function' && !applyResult._belt) {
  const _ar2 = applyResult;
  applyResult = function (f, res) {
    const fi = f && f.fight ? { ...f.fight } : null, p = fi ? promoById(fi.pid) : null, held = fi && fi.type !== 'tourney' && !fi.sf ? beltOf(f, p) : null, op = fi && fi.opp != null ? getF(fi.opp) : null;
    if (held && res.winner === 1 && op) op.temp = false; // the new champion stays in the world
    if (fi && fi.title && !held && res.winner === 0 && op && op.champP) { delete (G.pch || {})[op.champP + '|' + op.wc]; delete op.champP; } // beaten champion
    const out = _ar2.apply(this, arguments);
    try {
      if (held && res.winner === 1) {
        const wn = wcById(f.wc).name; { const b = `${p.n} ${wn} Champion`; f.belts = (f.belts || []).filter(x => x !== b); if (!(f.oldB = f.oldB || []).includes(b)) f.oldB.push(b); } f.defs = 0;
        if (op && !G.fighters.includes(op) && CHAMPO[p.id]) crownNew(op, p, f.wc); // the man who took it is the champion now
        log(`💔 ${fname(f)} loses the ${p.n} ${wn} title${op ? ' to ' + fname(op) : ''}.`, 'bad');
      }
    } catch (e) { console.error(e); }
    return out;
  };
  applyResult._belt = 1;
}
