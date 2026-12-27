// weekly.js: the "a week" number on home. What comes in and goes out every week, plus the average of the last eight weeks for things that jump
// (purses, pay-per-view, fight costs, doctors, tax). One-off money (a prize, a new roof, a signing) is not a weekly income, so it is left out.
// G.wkl = the jumpy part of the last eight weeks.
const weekNet = (() => {
  const JUMP = ['purses', 'ppv', 'fights', 'medical', 'tax'], ONCE = ['other', 'signing', 'invest'];
  const jump = F => JUMP.reduce((s, k) => s + (+F[k] || 0), 0);
  { const _aw = advanceWeek; advanceWeek = function () { const t = G.t, out = _aw.apply(this, arguments); try { if (G.t !== t && G.lastWeek) { (G.wkl = G.wkl || []).push(Math.round(jump(G.lastWeek))); if (G.wkl.length > 8) G.wkl.shift(); } G.rep = clamp(G.rep || 0, 0, 100); } catch (e) { console.error('weekly', e); } return out; }; }
  { const _ar = applyResult; applyResult = function () { const out = _ar.apply(this, arguments); G.rep = clamp(G.rep || 0, 0, 100); return out; }; }
  return () => { const F = G && G.lastWeek, L = (G && G.wkl) || []; if (!F) return 0; return Object.entries(F).reduce((s, [k, v]) => s + (JUMP.includes(k) || ONCE.includes(k) ? 0 : +v || 0), 0) + (L.length ? L.reduce((s, v) => s + v, 0) / L.length : jump(F)); };
})();
