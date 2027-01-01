// mega.js: once in a career a man is so good that somebody puts silly money on the table. A long unbeaten run in one of the three biggest leagues,
// a long reign, a third fight to settle it, two champions of the same league, or a name the whole world knows. f.mg = { what he has been asked for }, G.mgT = week of the last one.
// It is a superfight (o.sf) with o.mega = 1. No knock-out bonus on top (engine.js). The other man is as good as yours, or a little better.
window.MEGA = (() => {
  const LG = { afc: 1, gws: .2, tfa: .08 }, RUN = [[10, 15e6], [15, 5e7], [20, 7e7], [25, 9e7], [30, 1e8]]; // unbeaten fights in that league and the money to show, the same again to win
  const run = f => f.promo && LG[f.promo.id] ? Math.min(Math.max(0, f.streak || 0), (f.promoWins || {})[f.promo.id] || 0) : 0;
  const ok = o => o && !o.temp && !o.retired && o.level === 'pro' && age(o) < MAXAGE - 1 && !isMine(o.id);
  const free = f => f.level === 'pro' && f.promo && LG[f.promo.id] && available(f) && !G.offers.some(o => o.fid === f.id && o.sf);
  function decider(f) { // one win each, and both still here
    const S = {}; for (const h of f.hist || []) if (h.opp && (h.res === 'W' || h.res === 'L')) { const s = S[h.opp] = S[h.opp] || [0, 0]; s[h.res === 'W' ? 0 : 1]++; }
    const N = Object.keys(S).filter(n => S[n][0] === 1 && S[n][1] === 1); if (!N.length) return null;
    const L = [f.rival, ...(((G.ranks || {})[f.promo.id] || {})[f.wc] || [])].map(id => id != null && getF(id)); return L.find(o => ok(o) && N.includes(fname(o)) && Math.abs(ovr(o) - ovr(f)) <= 9) || null;
  }
  function double(f) { // the champion one class up or down, in the same league
    const L = (G.ranks || {})[f.promo.id] || {}; if ((L[f.wc] || [])[0] !== f.id) return null; const i = WCS.findIndex(w => w.id === f.wc);
    return [WCS[i + 1], WCS[i - 1]].filter(Boolean).map(w => getF((L[w.id] || [])[0])).find(o => ok(o) && Math.abs(ovr(o) - ovr(f)) <= 8) || null;
  }
  // [key, money, what they say, opponent or null, 1 = comes at once]
  function reason(f) {
    const M = f.mg || {}, k = LG[f.promo.id], n = run(f), P = promoById(f.promo.id).n, r = [...RUN].reverse().find(r => n >= r[0]);
    if (r && !M['r' + r[0]] && !RUN.some(x => x[0] > r[0] && M['r' + x[0]])) return ['r' + r[0], r[1] * k, `${n} wins in a row in this league.`, null, 1];
    if (f.promo.id !== 'afc') return null;
    const d = f.defs || 0; if (d >= 10 && !M.d10) return ['d10', 45e6, `${d} title defences. Is he the best ever?`, null, 1];
    if (d >= 5 && d < 10 && !M.d5) return ['d5', 2e7, `${d} title defences, and nobody left to beat.`, null, 0];
    if (!M.tri) { const o = decider(f); if (o) return ['tri', 25e6, `One win each. This one settles it.`, o, 0]; }
    if (!M.two) { const o = double(f); if (o) return ['two', 3e7, `Two ${P} champions, one night.`, o, 0]; }
    if (!M.fame && (f.fans || 0) >= 5e7) return ['fame', 35e6, `${Math.floor(f.fans / 1e6)} million followers. They all want this.`, null, 0];
    return null;
  }
  function stranger(f) { // the unbeaten champion of another country, as good as he is
    const q = genFighter({ age: ri(26, 33), target: Math.min(98, ovr(f)), wc: f.wc }); q.level = 'pro'; { const t = Math.min(98, ovr(f) + rf(-2, 1)); for (let i = 0; i < 4; i++) fitOvr(q, t); } // a stat stops at 99, so it takes a few goes
    q.rec = { am: { w: 0, l: 0, d: 0 }, semi: { w: 0, l: 0, d: 0 }, pro: { w: ri(17, 29), l: 0, d: 0 } }; q.streak = q.rec.pro.w; q.hype = ri(65, 95); q.fans = Math.round(2e6 * rf(1, 6)); PACKS.npc(q); q.temp = true; G.npc[q.id] = q; return q;
  }
  const nice = v => v >= 1e7 ? Math.round(v / 1e6) * 1e6 : v >= 1e6 ? Math.round(v / 25e4) * 25e4 : Math.round(v / 5e4) * 5e4;
  function make(f, w) {
    const [key, m, why, o0] = w, near = o0 ? null : SF.foes(f).filter(x => ovr(x[0]) >= ovr(f) - 3), real = near && near.length && R() < .4 ? pick(near) : null, o = o0 || (real ? real[0] : stranger(f)), v = m * (key === 'r15' ? rf(.96, 1.16) : rf(.85, 1.2));
    const show = nice(v), win = nice(R() < .7 ? show : show * pick([.8, 1.2, 1.4])), of = { id: 'o' + G.nextId++, type: 'fight', fid: f.id, pid: f.promo.id, opp: o.id, wkIn: ri(8, 12), show, win, title: false, defense: false, rounds: 5, exp: 6, sf: 1, mega: 1, ppv: 1, rematch: metN(f, o) > 0, _pc: 1, _sd: 1, grudge: 0, sfw: `${why} ${real ? real[2] : o0 ? '' : `${o.last} has never lost.`}`.trim() };
    f.mg = f.mg || {}; f.mg[key] = G.t; for (const r of RUN) if (key[0] === 'r' && r[0] < +key.slice(1)) f.mg['r' + r[0]] = f.mg['r' + r[0]] || G.t; // the smaller ones are behind him
    G.offers.push(of); G.mgT = G.sfT = G.t; BELT.fix(of); log(`💰 MEGA FIGHT: ${fname(f)} v ${fname(o)}. ${why} ${money(of.show)} to show and ${money(of.win)} to win. Check Offers.`, 'good');
    if (window.HOOK) HOOK.banner('💰', `${UIH.short(of.show)} mega fight`, `${f.last} v ${o.last}. It is in Offers`, 1); return of;
  }
  function week() {
    if (!G || G.over || !G.offers) return; const since = G.t - (G.mgT == null ? -99 : G.mgT);
    for (const f of [...G.fighters].sort((a, b) => run(b) - run(a))) { if (!free(f)) continue; const w = reason(f); if (!w || since < (w[4] ? 10 : 40) || !w[4] && R() > .2) continue; make(f, w); return; }
  }
  { const _ac = acceptOffer; acceptOffer = function (oid) { const o = G.offers.find(x => x.id === oid), f = o && o.mega && G.fighters.find(x => x.id === o.fid), out = _ac.apply(this, arguments); if (f && f.fight && f.fight.opp === o.opp) { f.fight.mega = 1; save(); } return out; }; }
  { const _ar = applyResult; applyResult = function (f, res) {
    const fi = f && f.fight && f.fight.mega ? { ...f.fight } : null, out = _ar.apply(this, arguments); if (!fi) return out;
    const w = res.winner === 0, v = fi.show + (w ? fi.win : 0); if (w) { f.mgw = (f.mgw || 0) + 1; G.rep = clamp(G.rep + 2, 0, 100); }
    log(`💰 ${fname(f)} ${w ? 'wins' : res.winner === 1 ? 'loses' : 'draws'} the mega fight and makes ${money(v)}. The gym's part is ${money(Math.round(v * f.contract.cut / 100))}.`, w ? 'good' : 'info'); return out; }; }
  { const _aw = advanceWeek; advanceWeek = function () { const t = G.t, out = _aw.apply(this, arguments); try { if (G.t !== t) week(); } catch (e) { console.error('mega', e); } return out; }; }
  return { LG, RUN, run, reason, make, week };
})();
