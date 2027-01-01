// ===== Pacing: early fights, popup cooldowns, payoff feedback, member form, founding fighter =====
(() => {
  // ---- 1) guaranteed fight offers in the first 12 weeks ----
  function earlyOffers() {
    if (G.t > 12 || typeof fightOffer !== 'function') return;
    for (const f of G.fighters) {
      if (f.level === 'youth' || f.fight || f.inj || age(f) < 16) continue;
      if (G.offers.some(o => o.fid === f.id && (o.type === 'fight' || o.type === 'tourney'))) continue;
      if (G.t <= 1 && typeof render === 'function') setTimeout(() => { try { render(); } catch (e) { } }, 0);
      const p = promoById(f.level === 'semipro' ? 'icc' : 'smk'); if (p) try { fightOffer(f, p); } catch (e) { }
    }
  }

  // ---- 2) popup cooldowns + max 1 optional story popup per week ----
  const KEEP = { press: 1, nemesis: 1, poach: 1, callout: 1, coachRaise: 1, promoReady: 1 };
  const CD = { bid: 26, trouble: 20, trash: 14, energy: 30 };
  function thinEvents() {
    if (!G.events || !G.events.length) return;
    G.evCd = G.evCd || {}; let opt = 0;
    G.events = G.events.filter(e => {
      if (e.type !== 'story' || !e.key || KEEP[e.key]) return true;
      if ((G.evCd[e.key] || 0) > G.t || opt >= 1) return false;
      opt++; G.evCd[e.key] = G.t + (CD[e.key] || 16); return true;
    });
  }

  // ---- 4) members follow results ----
  if (typeof memberTarget === 'function' && !memberTarget._pc) {
    const _mt = memberTarget;
    memberTarget = function () { const t = _mt.apply(this, arguments); if (G.t < 8) return t; const w = (G.winsT || []).filter(x => G.t - x <= 12).length; return Math.round(t * clamp(.8 + w * .06, .8, 1.15)); };
    memberTarget._pc = 1;
  }

  // ---- 3) monthly gym report ----
  function report() {
    if (G.t % 4 || !G.fighters.length) return;
    const prev = G._ovr4 || {}, now = {}; let d = 0;
    for (const f of G.fighters) { now[f.id] = ovr(f); if (prev[f.id] != null) d += now[f.id] - prev[f.id]; }
    G._ovr4 = now; if (!Object.keys(prev).length) return;
    const eq = typeof EQ_FACS !== 'undefined' ? EQ_FACS.reduce((s, id) => s + eqLvl(id), 0) : 0;
    const ch = typeof coachSt === 'function' ? COACH_ROLES.reduce((s, r) => s + coachSt(r.id), 0) : 0;
    const w = (G.winsT || []).filter(x => G.t - x <= 4).length;
    log(`📊 Monthly report: squad ${d >= 0 ? '+' : ''}${d} OVR · ${w} win${w === 1 ? '' : 's'} · ${eq} equipment upgrades · ${ch}★ of coaching · ${G.members} members`, 'info');
  }

  // ---- 5) founding fighter ----
  const isFounder = f => f && G.founder === f.id;
  window.isFounder = isFounder;
  function lift(f, tgt) { const fct = tgt / Math.max(1, ovr(f)); for (const [k] of ATTRS) { f.a[k] = clamp(f.a[k] * fct, 12, 90); f.pot[k] = Math.max(f.pot[k], f.a[k] + 14); } f._lift = 1; f.aH = null; }
  // the six on the first screen show what they are really worth: the same lift the first fighter gets, before you choose, best to worst 45 to 39
  window.liftPicks = () => { const L = (G.picks || []).filter(f => !f._lift && f.level !== 'youth'); if (!L.length) return; const o = L.map(f => ovr(f)), lo = Math.min(...o), hi = Math.max(...o, lo + 1); L.forEach((f, i) => lift(f, Math.round(39 + (o[i] - lo) / (hi - lo) * 6))); save(); };
  function founderWeek() {
    if (G.picks) return; // still choosing
    if (G.founder == null && G.fighters.length && G.t <= 4) {
      const f = G.fighters.find(x => x.level !== 'youth') || G.fighters[0]; G.founder = f.id;
      for (const [k] of ATTRS) f.pot[k] = Math.max(f.pot[k], Math.min(92, f.pot[k] + 6));
      f.talent = Math.min(1, (f.talent || .5) + .1);
      if (f.level !== 'youth' && !f._lift) lift(f, 40 + Math.floor(Math.random() * 7)); // start level with the amateur field (~40-46 OVR)
      log(`🏛️ ${fname(f)} is your founding fighter. Every gym has its first story — this is yours. (Higher ceiling)`, 'good');
    }
    const f = G.fighters.find(isFounder);
    if (f && f.level !== f._fl) { if (f._fl && f.level !== 'youth') { f.hype += 6; f.morale = clamp(f.morale + 10, 0, 100); log(`🏛️ Founding fighter ${fname(f)} moves up to ${f.level === 'pro' ? 'the PROS' : f.level === 'amateur' ? 'the amateurs' : 'semi-pro'}. The whole gym turned up to watch him sign.`, 'good'); } f._fl = f.level; }
  }

  // ---- results: wins timeline, payoff lines, founder milestones ----
  if (typeof applyResult === 'function' && !applyResult._pc) {
    const _ar = applyResult;
    applyResult = function (f, res) {
      const fi = f.fight ? { ...f.fight } : null;
      const out = _ar.apply(this, arguments);
      try {
        if (!fi || fi.type === 'tourney' || res.winner !== 0) return out;
        (G.winsT = G.winsT || []).push(G.t); if (G.winsT.length > 60) G.winsT.shift();
        const m = res.method || '', ed = [];
        if (/KO/.test(m) && coachSt('striking')) ed.push(`striking coach (+${coachSt('striking')}% damage)`);
        if (/Sub/.test(m) && coachSt('bjj')) ed.push(`BJJ coach (+${coachSt('bjj') * 3}% sub chance)`);
        if (/Decision/.test(m) && coachSt('sc')) ed.push(`S&C coach (fresher late rounds)`);
        const eq = EQ_FACS.reduce((s, id) => s + eqLvl(id), 0); if (eq >= 5) ed.push(`${eq} equipment upgrades in camp`);
        if (ed.length) log(`🧠 The edge for ${f.last}: ${ed.join(' · ')}.`, 'info');
        if (isFounder(f)) {
          const w = allRec(f).w;
          const ms = { 1: 'his first ever win — the gym erupts', 3: 'three wins. People are starting to talk', 5: 'five wins. This is a real fighter now', 10: 'TEN wins. A gym legend in the making' }[w];
          if (ms) { f.hype += 3; f.morale = clamp(f.morale + 6, 0, 100); log(`🏛️ Founding fighter ${fname(f)}: ${ms}.`, 'good'); }
          if (fi.title) { G.rep += 2; log(`🏛️ The founding fighter is a CHAMPION. This is the night the gym was built for.`, 'good'); }
        }
      } catch (e) { console.error(e); }
      return out;
    };
    applyResult._pc = 1;
  }

  // ---- weekly hook ----
  if (typeof advanceWeek === 'function' && !advanceWeek._pc) {
    const _aw = advanceWeek;
    advanceWeek = function () {
      const out = _aw.apply(this, arguments);
      try { founderWeek(); earlyOffers(); report(); thinEvents(); } catch (e) { console.error(e); }
      return out;
    };
    advanceWeek._pc = 1;
  }
  // offer on day one too
  document.addEventListener('click', () => setTimeout(() => { try { if (typeof G !== 'undefined' && G && G.fighters && G.fighters.length && !G.picks && G.t <= 1 && !G._day1) { G._day1 = 1; founderWeek(); earlyOffers(); if (typeof save === 'function') save(); } } catch (e) { } }, 50), true);
})();
