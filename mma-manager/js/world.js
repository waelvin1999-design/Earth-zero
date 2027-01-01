// ===== Living world: an endless stream of new fighters =====
// Pro divisions keep turning over: prospects debut, fighters peak and decline with age,
// contenders get called up to bigger promotions, veterans drop down or retire.
// Only active fighters are kept in the save, so the world never runs out of new people.
function worldInit() { if (G.worldN == null) G.worldN = Object.keys(G.npc || {}).length + (G.fighters || []).length; G.worldRet = G.worldRet || 0; }
const worldRefs = () => { const k = new Set(); for (const o of G.offers || []) k.add(String(o.opp)); for (const f of G.fighters) { if (f.fight) k.add(String(f.fight.opp)); if (f.rival) k.add(String(f.rival)); } return k; };
// a stand-in opponent goes, unless somebody else of yours is booked against him or has an offer with him (o = the offer that lets him go, f = the man who just fought him)
const onLadder = n => Object.values((G && G.ranks) || {}).some(R => (R[n.wc] || []).includes(n.id));
function dropTemp(id, o, f) { const n = G.npc[id], s = String(id); if (n && n.temp && onLadder(n)) { n.temp = false; return; } if (n && n.temp && !G.fighters.some(x => x !== f && x.fight && String(x.fight.opp) === s) && !(G.offers || []).some(x => x !== o && String(x.opp) === s)) delete G.npc[id]; }
function worldDrop(id, refs) { const n = G.npc[id]; if (!n) return; if (refs.has(String(id))) n.temp = true; else delete G.npc[id]; }
function worldNew(p, wc) {
  const n = genFighter({ age: ri(20, 27), target: ri(p.opp[0], p.opp[0] + 10), wc });
  G.npc[n.id] = n; G.worldN++; return n;
}
function worldWeek() {
  worldInit();
  const refs = worldRefs(), pros = PROMOS.filter(p => p.roster).sort((a, b) => a.tier - b.tier), news = [];
  for (const p of pros) for (const w of WCS) {
    const L = G.ranks[p.id] && G.ranks[p.id][w.id]; if (!L || !L.length) continue;
    // ageing curve: young fighters improve, veterans slip (every 4 weeks)
    if (G.t % 4 === 0) for (const id of L) {
      const n = G.npc[id]; if (!n || isMine(id)) continue; const ag = age(n);
      const d = ag < 27 ? rf(0, .35) : ag > PRIME ? -(ag - PRIME) * rf(.05, .16) : rf(-.08, .08);
      for (const [k] of ATTRS) n.a[k] = clamp(n.a[k] + d * rf(.5, 1.5), 15, Math.max(n.a[k], n.pot[k] || 99));
    }
    // veterans retire (champions hang on a little longer)
    for (let i = L.length - 1; i >= 1; i--) {
      const n = G.npc[L[i]]; if (!n || isMine(L[i])) continue; const ag = age(n);
      if (ag >= MAXAGE || ag >= 36 && R() < .004 * (ag - 35)) {
        if (i <= 5) news.push(`📰 ${p.n}: #${i} ${w.name} ${fname(n)} retires at ${ag} (${rec(allRec(n))}).`);
        L.splice(i, 1); worldDrop(n.id, refs); G.worldRet++; L.push(worldNew(p, w.id).id);
      }
    }
    { const n = G.npc[L[0]], ag = n && !isMine(L[0]) ? age(n) : 0; // champions stay on longer, but not for ever
      if (ag >= 38 && !refs.has(String(n.id)) && (ag >= MAXAGE || R() < .006 * (ag - 37))) { L.shift(); worldDrop(n.id, refs); G.worldRet++; L.push(worldNew(p, w.id).id); const h = BELT.heir(p, w.id); news.unshift(`📰 ${p.n}: ${w.name} champion ${fname(n)} retires at ${ag} (${rec(allRec(n))}).${h ? ` ${fname(h)} takes the belt.` : ''}`); } }
    // new blood: the bottom of the division is cut and a debutant signs
    if (R() < .1 && L.length > 4) { const id = L[L.length - 1]; if (!isMine(id)) { L.pop(); worldDrop(id, refs); G.worldRet++; L.push(worldNew(p, w.id).id); } }
  }
  // call-ups: a hot contender moves up a level, the bigger promotion's bottom fighter drops down
  if (G.t % 6 === 0) for (let t = 0; t < pros.length - 1; t++) {
    const lo = pros[t], hi = pros[t + 1], w = pick(WCS), A = G.ranks[lo.id][w.id], B = G.ranks[hi.id][w.id];
    if (!A || !B || A.length < 3 || B.length < 3) continue;
    const ui = ri(1, 2), up = A[ui], dn = B[B.length - 1]; if (isMine(up) || isMine(dn)) continue;
    const u = G.npc[up], d = G.npc[dn]; if (!u || !d || ovr(u) < hi.opp[0] - 4) continue;
    A[ui] = dn; B[B.length - 1] = up;
    if (R() < .5) news.push(`📰 ${fname(u)} (${rec(allRec(u))}) signs with ${hi.n} after a run in ${lo.n}.`);
  }
  for (const t of news.slice(0, 2)) log(t, 'info');
}
{
  const _ch = churnRankings;
  churnRankings = function () { worldInit(); const r = _ch.apply(this, arguments); try { worldWeek(); } catch (e) { } return r; };
}
