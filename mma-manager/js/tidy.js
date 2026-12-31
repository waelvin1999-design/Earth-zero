// tidy.js: keeps the books straight in a long career. Nobody stays on a ladder for ever, no number runs past its end, every man is ranked in his own weight class.
(function () {
  const ranked = () => { const s = new Set(); for (const R of Object.values(G.ranks || {})) for (const L of Object.values(R)) for (const id of L) s.add(id); return s; };
  function sweep() { // champions who gave up a belt used to stay for good: a man of 220 was number one of the semi-pros. Whoever is not in use any more goes
    const rk = ranked(), S = JSON.stringify({ ...G, npc: 0, occ: 0, pools: 0 });
    for (const id in G.npc) { const x = G.npc[id]; if (x && !x.temp && !x.pool && !(x.ex && age(x) < MAXAGE) && !x.champP && !rk.has(x.id) && !(G.exes || []).includes(x.id) && !S.includes(`"${x.id}"`)) { unplace(x); delete G.npc[id]; } }
  }
  function classes() { // men who stood in the wrong weight class of a league
    for (const R of Object.values(G.ranks || {})) for (const wc in R) for (const id of R[wc]) { const x = G.npc[id]; if (x && x.wc !== wc && !mineF(x)) { x.wc = wc; x.wcLocked = true; fitClass(x); } }
  }
  function ends() {
    for (const f of G.fighters) { f.hype = clamp(f.hype || 0, 0, 100); for (const [k] of ATTRS) { if (f.a[k] > 99) f.a[k] = 99; if (f.pot[k] > 99) f.pot[k] = 99; } }
    G.members = Math.min(G.members, memberCap());
  }
  const safe = fn => { try { if (G && G.fighters && G.npc) fn(); } catch (e) { console.error('tidy', e); } };
  { const _cf = careerFix; careerFix = function () { const r = _cf.apply(this, arguments); safe(() => { classes(); sweep(); ends(); }); return r; }; }
  { const _aw = advanceWeek; advanceWeek = function () { const out = _aw.apply(this, arguments); safe(() => { if (G.t % 13 === 0) sweep(); ends(); }); return out; }; }
  { const _ar = applyResult; applyResult = function () { const out = _ar.apply(this, arguments); safe(ends); return out; }; }
})();
