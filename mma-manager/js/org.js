// ===== Organisation depth: coaches who develop (and get poached), gym merch + seminar income =====
// New optional save fields: coach.xp, coach.raised (week of last pay review), G.orgFin {merch, sem} (last week's extra income).
// Hooks: wraps advanceWeek + applyResult; adds STORY.coachRaise. Disable: localStorage mmaOrg='0'.
const orgOn = () => { try { return localStorage.getItem('mmaOrg') !== '0'; } catch (e) { return true; } };
const coachList = () => Object.values(G.coaches || {}).filter(Boolean);
function coachXp(amt) {
  for (const c of coachList()) {
    if (c.cap == null) c.cap = Math.min(97, c.q + 25); // each coach has a ceiling
    c.xp = (c.xp || 0) + amt * .5 * (1.2 - c.q / 120); // good coaches improve more slowly
    while (c.xp >= 10 && c.q < c.cap) { c.xp -= 10; c.q++; const st = starsOf(c.q);
      if (st > c.st) { c.st = st; log(`📈 ${c.name} is now a ${st}★ coach — the results are showing.`, 'good');
        if (G.events && !evHas(e => e.key === 'coachRaise')) G.events.push({ type: 'story', key: 'coachRaise', fid: (G.fighters[0] || {}).id, cid: c.role, amt: Math.round(STAR_WAGE[st] * 1.05 / 10) * 10, poach: false }); } }
  }
}
// weekly merch from one fighter's fans: pennies for unknowns, real money for famous pros
// followers won by posting (share f.smr) watch for free and buy next to nothing
// (up to about 50,000 fans it grows faster than the fans do; after that every new fan buys a little less, or one famous man would earn more than the rest of the gym together)
function fanMerch(f) { const n = fanV(f.fans) * (1 - .92 * (f.smr || 0)), k = n / 10000; return n * .0012 + (f.level === 'pro' ? Math.min(Math.pow(k, 1.5) * 140, Math.pow(k, .84) * 420) : 0); }
function orgWeek() {
  if (!orgOn() || !G || !G.fighters) return;
  // saves from before the pay rebalance: famous pros drop to the new wage, nobody goes up mid-contract
  if (!G.pay78) { G.pay78 = 1; if (typeof demand === 'function') for (const f of G.fighters) if (f.level === 'pro' && f.contract && !f.contract.am) f.contract.stip = Math.min(f.contract.stip, demand(f).stip); }
  // income: merch from fan base, seminars by belt holders
  const amen = typeof facLvl === 'function' ? facLvl('amen') : 0;
  let merch = 0, sem = 0;
  for (const f of G.fighters) { merch += fanMerch(f) * (1 + amen * .1); if (allBelts(f).length) sem += f.level === 'pro' ? 140 : f.level === 'semipro' ? 60 : 25; }
  merch = Math.round(merch); G.orgFin = { merch, sem };
  if (merch + sem > 0) { G.money += merch + sem; for (const w of new Set([G.weekFin, G.lastWeek])) if (w) w.merch = merch + sem; }
  // rival gyms try to lure in-form 4-5 star coaches
  for (const c of coachList()) if (!isExF(c) && c.st >= 4 && (G.t - (c.raised || -99)) > 26 && Math.random() < .012 && G.events && !evHas(e => e.key === 'coachRaise')) {
    const gy = G.gyms && G.gyms.length ? G.gyms[Math.floor(Math.random() * G.gyms.length)] : null;
    G.events.push({ type: 'story', key: 'coachRaise', fid: (G.fighters[0] || {}).id, cid: c.role, amt: Math.round(c.wage * 1.35 / 10) * 10, poach: gy ? (gy.n || gy.name) : 'A rival gym' }); break; }
}
if (typeof STORY !== 'undefined') STORY.coachRaise = {
  icon: '🧢', title: (f, e) => e && e.poach ? 'Coach being poached' : 'Coach pay review', when: () => false,
  text: (f, e) => { const c = G.coaches[e.cid]; if (!c) return 'Staff matter resolved.';
    return e.poach ? `${e.poach} has offered ${c.name} ${money(e.amt)}/wk to run their ${c.role === 'head' ? 'whole camp' : c.style + ' program'}. He's on ${money(c.wage)}/wk with you.`
      : `${c.name} (${c.st}★ ${c.style}) has grown with the gym and wants ${money(e.amt)}/wk, up from ${money(c.wage)}/wk.`; },
  choices: (f, e) => { const c = G.coaches[e.cid]; return [{ t: `Pay ${money(e.amt)}/wk`, d: 'He stays and keeps improving' }, { t: 'Offer a smaller raise', d: `${money(Math.round(((c ? c.wage : 0) + e.amt) / 20) * 10)}/wk — he ${isExF(c) ? 'will' : 'might'} accept` }, { t: 'Refuse', d: isExF(c) ? 'He stays anyway. This is his gym' : e.poach ? 'He leaves for the rival gym' : 'He may walk' }]; },
  pick(f, i, e) {
    const c = G.coaches[e.cid]; if (!c) return 'Nothing to decide.'; c.raised = G.t;
    const leave = () => { delete G.coaches[e.cid]; log(`🚪 ${c.name} left the gym${e.poach ? ' for ' + e.poach : ''}.`, 'bad'); return `${c.name} clears out his locker.`; };
    if (i === 0) { c.wage = e.amt; return `${c.name} signs the new terms.`; }
    if (i === 1) { const mid = Math.round((c.wage + e.amt) / 20) * 10; if (isExF(c) || Math.random() < (e.poach ? .45 : .7)) { c.wage = mid; return `${c.name} accepts ${money(mid)}/wk.`; } return leave(); }
    if (!isExF(c) && Math.random() < (e.poach ? 1 : .4)) return leave(); return `${c.name} grumbles but stays on his old wage.`;
  },
};
(() => {
  if (typeof advanceWeek === 'function') { const _aw = advanceWeek; advanceWeek = function () { const r = _aw.apply(this, arguments); try { orgWeek(); } catch (e) { console.warn('org', e); } return r; }; }
  if (typeof applyResult === 'function') { const _ar = applyResult; applyResult = function (f, res) {
    const r = _ar.apply(this, arguments);
    try { if (orgOn() && res && res.winner != null && f && G.fighters.includes(f)) { const win = res.winner === 0;
      coachXp(win ? 1.2 + (/KO|Sub/.test(res.method || '') ? .6 : 0) + (f.belts && f.belts.length && res.title ? 4 : 0) : .3); } } catch (e) { }
    return r; }; }
})();
(typeof window !== 'undefined' ? window : globalThis).ORG = { orgWeek, coachXp };
