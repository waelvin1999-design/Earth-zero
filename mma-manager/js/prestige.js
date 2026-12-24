// prestige.js — reputation keeps meaning something after it hits 100.
// Every 20 weeks spent at max rep (≥99) earns an elite bonus (G.prest; the bought prestige is G.pg in branches.js): cash bonus, member boost, better sponsors via hype.
(function () {
  if (typeof advanceWeek !== 'function' || advanceWeek._pp2) return;
  const _aw = advanceWeek;
  advanceWeek = function () {
    const out = _aw.apply(this, arguments);
    try {
      if (typeof G === 'undefined' || !G) return out;
      G.prest = G.prest || 0; G.prestW = G.prestW || 0;
      if (G.rep >= 99) G.prestW++; else G.prestW = Math.max(0, G.prestW - 2);
      if (G.prestW >= 20) {
        G.prestW = 0; G.prest++;
        const cash = 4000 * G.prest, mem = Math.round(G.members * .06) + 5;
        G.money += cash; G.members += mem;
        for (const f of G.fighters) f.hype = Math.min(100, (f.hype || 0) + 4);
        G.rep = Math.max(80, G.rep - 15); // the bar resets a little: you have to keep earning it
        log(`⭐ ELITE GYM! Twenty weeks at the very top. +${money(cash)}, +${mem} members, fighters' hype up.`, 'good');
        typeof toast === 'function' && toast(`⭐ Elite gym bonus: +${money(cash)}`);
      }
    } catch (e) { console.error(e); }
    return out;
  };
  advanceWeek._pp2 = 1;
})();
function prestTxt() { return typeof G !== 'undefined' && G && G.pg ? ` <small style="color:#ffb02e">P${G.pg}</small>` : ''; }
