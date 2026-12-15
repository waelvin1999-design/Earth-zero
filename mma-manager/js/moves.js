// ===== Move mastery: every move has a 0–5 star rating =====
// Bonus to damage and speed (hand/foot speed = chance to land) per star: 1★ 1%, 2★ 2%, 3★ 3%, 4★ 4%, 5★ 10%
const MOVES = {
  jab: ['Jab', 'str'], cross: ['Cross', 'str'], hook: ['Hook', 'pow'], upper: ['Uppercut', 'pow'],
  leg: ['Leg kick', 'str'], body: ['Body kick', 'str'], head: ['Head kick', 'spd'], knee: ['Knee', 'pow'],
  sbk: ['Spinning back kick', 'spin'], shk: ['Spinning heel kick', 'spin'], sbf: ['Spinning back fist', 'spin'],
  td: ['Takedown', 'wre'], gnp: ['Ground & pound', 'pow'], sub: ['Submissions', 'grp'],
};
const MV_BONUS = [0, .01, .02, .03, .04, .10];
const MV_XP = [0, 8, 24, 55, 110, 220];
const mvScore = (f, k) => {
  const a = f.a, ac = (f.tt || []).find(x => x.id === 'acrobat');
  switch (k) {
    case 'cross': return (a.str + a.pow) / 2;
    case 'hook': case 'knee': return a.pow * .6 + a.str * .4;
    case 'head': return a.spd * .5 + a.str * .5;
    case 'sbk': case 'shk': case 'sbf': return a.spd * .5 + a.str * .5 - 12 + (ac ? ac.t * 8 : 0);
    case 'gnp': return a.pow * .6 + a.wre * .4;
    default: return a[MOVES[k][1]] || 40;
  }
};
const starFromScore = s => s >= 85 ? 5 : s >= 75 ? 4 : s >= 65 ? 3 : s >= 55 ? 2 : s >= 45 ? 1 : 0;
const starFromXP = x => { let s = 0; while (s < 5 && x >= MV_XP[s + 1]) s++; return s; };
function mvInit(f) {
  if (f.mx) return f.mx;
  f.mx = {}; for (const k in MOVES) { const s = starFromScore(mvScore(f, k)); f.mx[k] = MV_XP[s] + Math.floor(R() * 4); }
  return f.mx;
}
function moveStars(f) {
  const o = {}; const mine = typeof isMine === 'function' && G && G.fighters && isMine(f.id);
  if (mine) mvInit(f);
  for (const k in MOVES) o[k] = f.mx ? starFromXP(f.mx[k] || 0) : starFromScore(mvScore(f, k));
  return o;
}
const mvB = (s, k) => MV_BONUS[(s && s.mv && s.mv[k]) || 0];
const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);
function mvGain(f, k, xp) {
  const mx = mvInit(f), b = starFromXP(mx[k] || 0); mx[k] = (mx[k] || 0) + xp; const a = starFromXP(mx[k]);
  if (a > b) log(`⭐ ${fname(f)}'s ${MOVES[k][0]} is now ${a}★${a === 5 ? ' — MASTERED (+10%)' : ''}`, 'good');
}
// which moves each training focus sharpens (xp per session)
const MV_FOCUS = {
  striking: { jab: 3, cross: 3, hook: 3, upper: 2, leg: 2, body: 2, head: 2, knee: 1, sbk: 1, shk: 1, sbf: 1 },
  strength: { hook: 2, upper: 2, knee: 2, gnp: 2 }, wrestling: { td: 4, gnp: 1 }, grappling: { sub: 4 },
  sparring: { jab: 2, cross: 2, hook: 2, leg: 2, body: 1, head: 1, td: 2, sub: 1, gnp: 1, sbk: 1, shk: 1, sbf: 1 },
  balanced: { jab: 1, cross: 1, hook: 1, leg: 1, body: 1, td: 1, sub: 1, gnp: 1 }, film: { jab: 1, cross: 1, td: 1, sub: 1 },
};
{
  const _tn = trainNow;
  trainNow = function (f) {
    const was = f.trained, r = _tn.apply(this, arguments);
    if (!r && f.trained === G.t && was !== G.t) {
      const m = MV_FOCUS[f.focus] || {}, cm = 1 + (has(f, 'hardWorker') ? .25 : 0) - (has(f, 'lazy') ? .25 : 0);
      for (const [k, x] of Object.entries(m)) mvGain(f, k, x * cm);
    }
    return r;
  };
}
// landing moves in a real fight is the fastest teacher
function mvFight(f, res, side) {
  if (!res || !res.ev) return;
  for (const e of res.ev) {
    if (e.a !== side) continue;
    if (e.k === 'strike' && e.land && MOVES[e.kind]) mvGain(f, e.kind, MOVES[e.kind][1] === 'spin' ? 4 : 1.5);
    else if (e.k === 'td' && e.ok) mvGain(f, 'td', 2.5);
    else if (e.k === 'gnp' && e.land) mvGain(f, 'gnp', 1);
    else if (e.k === 'sub' && e.ok) mvGain(f, 'sub', 6);
    else if (e.k === 'ko' && MOVES[e.kind]) mvGain(f, e.kind, 6);
  }
}
{
  const _ar = applyResult;
  applyResult = function (f, res) { try { mvFight(f, res, 0); } catch (e) { } return _ar.apply(this, arguments); };
}
function movesCard(f) {
  const st = moveStars(f), mx = f.mx || {};
  return `<div class="card"><h3>Move mastery</h3><p class="mut" style="font-size:11px;margin:0 0 6px">Bonus damage &amp; speed: 1★ 1% · 2★ 2% · 3★ 3% · 4★ 4% · 5★ 10%. Grows with training focus and landing it in fights.</p>
  <div class="mvg">${Object.entries(MOVES).map(([k, [n]]) => { const s = st[k], nx = MV_XP[s + 1], pr = s >= 5 ? 1 : clamp(((mx[k] || 0) - MV_XP[s]) / (nx - MV_XP[s]), 0, 1);
    return `<div class="mv s${s}"><span>${n}</span><b>${stars(s)}</b><i style="width:${pr * 100}%"></i></div>`; }).join('')}</div></div>`;
}
