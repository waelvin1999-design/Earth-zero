// starpay.js: a star knows what he earns the gym. At a new deal he wants a fifth of what the gym made from his fights in the last year.
window.STARPAY = (() => {
  const inc = () => G.weekFin ? (G.weekFin.purses || 0) + (G.weekFin.ppv || 0) : 0;
  const earned = f => (f.inc || []).reduce((s, x) => s + (G.t - x[0] < 52 ? x[1] : 0), 0);
  const share = f => f && f.level === 'pro' ? Math.round(earned(f) * .2 / 52 / 10) * 10 : 0;
  { const _ar = applyResult; applyResult = function (f) { const a = inc(), out = _ar.apply(this, arguments), d = inc() - a; if (f && f.level === 'pro' && d > 0) (f.inc = (f.inc || []).filter(x => G.t - x[0] < 52)).push([G.t, Math.round(d)]); return out; }; }
  { const _d = demand; demand = function (f) { const r = _d.apply(this, arguments), s = share(f); if (r && s > r.stip) { r.stip = s; r.star = 1; r.wk = 52; } return r; }; }
  { const _fp = fairPay; fairPay = function (f) { return Math.max(_fp.apply(this, arguments), Math.round(share(f) * .75)); }; }
  return { earned, share, why: f => `He made the gym ${money(earned(f))} in the last year, and he knows it.` };
})();
