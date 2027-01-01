// ===== Fighter life: ambitions, gym bond (loyalty), training partners, rival-gym poaching =====
// New optional save fields: f.amb (ambition id), f.bond (0..100 loyalty to the gym), f.mate (training partner id), f.mates {id: weeks}.
// Hooks: wraps advanceWeek + applyResult; adds STORY.poach (modal via the story event queue). Disable: localStorage mmaLife='0'.
const AMBS = {
  gold: { n: 'Championship gold', d: 'Wants belts. Happy on win streaks and title runs; restless after losses or long layoffs.' },
  money: { n: 'Get paid', d: 'Measures respect in pay. Unhappy if the stipend is below what his level deserves.' },
  star: { n: 'Become a star', d: 'Wants the spotlight: hype and fans keep him happy.' },
  unbeaten: { n: 'Stay unbeaten', d: 'Lives for the perfect record. Losses hit him much harder.' },
  active: { n: 'Stay busy', d: 'Wants to fight often. Long gaps between fights frustrate him.' },
  craft: { n: 'Master the craft', d: 'Cares about coaching and facilities. Thrives in a well-equipped gym.' },
};
const lifeOn = () => { try { return localStorage.getItem('mmaLife') !== '0'; } catch (e) { return true; } };
function lifeInit(f) {
  if (!f.amb) { let h = 0; for (const ch of String(f.id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; const p = typeof persOf === 'function' ? persOf(f) : '';
    f.amb = p === 'showman' ? 'star' : p === 'driven' ? (h % 2 ? 'gold' : 'craft') : Object.keys(AMBS)[h % 6]; }
  if (f.bond == null) f.bond = 55;
  if (!f.mates) f.mates = {};
}
function fairPay(f) { const o = ovr(f); return Math.round(Math.max(0, o - 35) * (f.level === 'pro' ? 14 : f.level === 'semipro' ? 7 : 3)); }
// -1..1: how well the gym is serving this fighter's ambition right now
function ambSat(f) {
  const idle = G.t - f.lastFight, last = f.hist && f.hist[0], lost = last && /^L/.test(last.res || '');
  switch (f.amb) {
    case 'gold': return (f.belts && f.belts.length ? .6 : 0) + (f.streak >= 3 ? .4 : f.streak > 0 ? .15 : 0) - (lost ? .4 : 0) - (idle > 14 ? .3 : 0);
    case 'money': { const fp = fairPay(f); return fp <= 0 ? .2 : Math.max(-1, Math.min(.8, (f.contract.stip - fp) / Math.max(40, fp))); }
    case 'star': return Math.max(-.6, Math.min(.7, (f.hype - (({ pro: 8, semipro: 4 })[f.level] || 1)) / 12)) + (f.fans > 20000 ? .2 : 0);
    case 'unbeaten': return lost ? -.6 : f.streak >= 2 ? .4 : .1;
    case 'active': return idle <= 6 || f.fight ? .4 : idle > 12 ? -.6 : -.1;
    case 'craft': { let s = 0; for (const k of ['bags', 'mats', 'cage', 'weights', 'cardio']) s += typeof facLvl === 'function' ? facLvl(k) : 0; return Math.max(-.4, Math.min(.6, (s - 3 - (f.level === 'pro' ? 5 : 0)) / 10)) + (Object.keys(G.coaches || {}).length >= 1 ? .15 : 0); }
  }
  return 0;
}
function lifeWeek() {
  if (!lifeOn() || !G || !G.fighters) return;
  const fs = G.fighters;
  for (const f of fs) {
    lifeInit(f); const s = ambSat(f); f._sat = s;
    f.morale = Math.max(0, Math.min(100, f.morale + s * .35));
    const pull = (f.morale - 65) / 50 * .15 + s * .25 - (f.contract && f.contract.weeks < 6 ? .2 : 0) + ((f.home ? 110 - f.home * 3 : 55) - f.bond) * .012; // drifts back toward ~55 unless the gym keeps earning it
    f.bond = Math.max(0, Math.min(100, f.bond + pull + (f.pers === 'loyal' ? .15 : 0)));
  }
  // training partners: best-matched teammate (same or next weight class, close in level) -> small shared gains
  const wi = f => WCS.findIndex(w => w.id === f.wc);
  for (const f of fs) {
    if (f.inj) { f.mate = null; continue; }
    let best = null, bs = -1;
    for (const o of fs) { if (o === f || o.inj || Math.abs(wi(o) - wi(f)) > 1) continue; const d = ovr(o) - ovr(f); if (d < -12 || d > 20) continue; const sc = 20 - Math.abs(d - 4) + (f.mates[o.id] || 0) * .05; if (sc > bs) { bs = sc; best = o; } }
    f.mate = best ? best.id : null;
    if (best) { f.mates[best.id] = Math.min(400, (f.mates[best.id] || 0) + 1);
      if (ovr(best) > ovr(f)) { const keys = Object.keys(f.a).filter(k => f.a[k] < (f.pot[k] || 0)); if (keys.length) { const k = keys[Math.floor(Math.random() * keys.length)]; f.a[k] = Math.min(f.pot[k], f.a[k] + .04 + Math.min(.05, (ovr(best) - ovr(f)) / 400)); } }
      f.morale = Math.min(100, f.morale + .15); }
  }
  // rival gyms circle unhappy talent
  if (G.events && !evHas(e => e.key === 'poach')) {
    const cand = fs.filter(f => f.bond < 32 && !f.fight && ovr(f) >= 45 && f.level !== 'youth');
    if (cand.length && Math.random() < .05) { const f = cand[Math.floor(Math.random() * cand.length)], gy = G.gyms && G.gyms.length ? G.gyms[Math.floor(Math.random() * G.gyms.length)] : null;
      G.events.push({ type: 'story', key: 'poach', fid: f.id, amt: Math.max(150, Math.round(fairPay(f) * 1.6 / 10) * 10), gym: gy ? (gy.n || gy.name || 'A rival gym') : 'A rival gym' }); }
  }
}
if (typeof STORY !== 'undefined') STORY.poach = {
  icon: '🕵️', title: () => 'Rival gym approach',
  when: () => false, // only queued by lifeWeek
  text: (f, e) => `${e && e.gym || 'A rival gym'} has been in ${f.last}'s ear, offering ${money((e && e.amt) || 200)}/wk to switch camps. His bond with the gym is low (${Math.round(f.bond || 0)}). Ambition: ${AMBS[f.amb] ? AMBS[f.amb].n : '—'}.`,
  choices: (f, e) => [
    { t: `Match it: stipend to ${money((e && e.amt) || 200)}/wk`, d: 'He stays; bond +25, morale +10' },
    { t: 'Sit down and talk him round', d: `Free. Works more often if he's loyal or the gym is serving his ambition` },
    { t: 'Let him go', d: `He leaves; you receive a ${money(Math.max(500, ovr(f) * 120))} release fee` }],
  pick(f, i, e) {
    const amt = (e && e.amt) || 200;
    if (i === 0) { f.contract.stip = Math.max(f.contract.stip, amt); f.bond = Math.min(100, f.bond + 25); f.morale = Math.min(100, f.morale + 10); return `${f.last} signs the improved deal and stays put.`; }
    if (i === 1) { const p = .35 + (f.pers === 'loyal' ? .3 : 0) + Math.max(0, f._sat || 0) * .3 + (G.rep || 0) / 100;
      if (Math.random() < p) { f.bond = Math.min(100, f.bond + 15); return `A long talk after training. ${f.last} commits to the gym.`; }
      f._bye = 'poach'; releaseFighter(f, true); log(`💼 ${fname(f)} left for ${e && e.gym || 'a rival gym'}.`, 'bad'); return `${f.last} has made up his mind. He's gone.`; }
    const fee = Math.max(500, ovr(f) * 120); G.money += fee; f._bye = 'sold'; releaseFighter(f, true); log(`💼 ${fname(f)} moved to ${e && e.gym || 'a rival gym'} (release fee ${money(fee)}).`, 'info'); return `Business is business. ${money(fee)} received.`;
  },
};
(() => {
  // contracts: loyal fighters give a hometown discount, unhappy or money-minded ones ask for more; re-signing strengthens the bond
  if (typeof renewalOffer === 'function') { const _ro = renewalOffer; renewalOffer = function (f) {
    const r = _ro.apply(this, arguments);
    try { if (lifeOn()) { lifeInit(f); const o = G.offers[G.offers.length - 1]; if (o && o.type === 'renew' && o.fid === f.id) {
      const k = 1 + (50 - f.bond) / 250 + (f.amb === 'money' ? .15 : 0); o.stip = Math.round(o.stip * k / 5) * 5;
      if (f.bond >= 75) o.cut = Math.min(25, o.cut + 2); if (f.bond < 30) o.cut = Math.max(8, o.cut - 3); o.life = Math.round((k - 1) * 100); } } } catch (e) { }
    return r; }; }
  if (typeof acceptOffer === 'function') { const _ao = acceptOffer; acceptOffer = function (oid) {
    const o = G.offers.find(x => x.id === oid), f = o && o.type === 'renew' && G.fighters.find(x => x.id === o.fid);
    const r = _ao.apply(this, arguments); if (f && f.contract && f.contract.stip === o.stip && lifeOn()) { lifeInit(f); f.bond = Math.min(100, f.bond + 12); } return r; }; }
  if (typeof advanceWeek === 'function') { const _aw = advanceWeek; advanceWeek = function () { const r = _aw.apply(this, arguments); try { lifeWeek(); } catch (e) { console.warn('life', e); } return r; }; }
  if (typeof applyResult === 'function') { const _ar = applyResult; applyResult = function (f, res) {
    const r = _ar.apply(this, arguments);
    try { if (lifeOn() && f && res && f.fight == null) { lifeInit(f); const win = res.winner === 0, loss = res.winner === 1;
      f.bond = Math.max(0, Math.min(100, f.bond + (win ? 3 : loss ? -2 : 0)));
      if (loss && f.amb === 'unbeaten') f.morale = Math.max(0, f.morale - 10);
      if (win && f.amb === 'gold' && f.belts && f.belts.length) f.morale = Math.min(100, f.morale + 6);
      if (f.amb === 'star' && win && /KO|Sub/.test(res.method || '')) f.morale = Math.min(100, f.morale + 4); } } catch (e) { }
    return r; }; }
})();
(typeof window !== "undefined" ? window : globalThis).LIFE = { AMBS, ambSat, fairPay, lifeInit, lifeWeek };
