// arena.js: what you see while you watch a fight. Two cut-out portraits in the cage: how far apart they are, who is on top, who hits whom.
// ARENA.html(f, o): the box. ARENA.on(e, m): one fight event. ARENA.end(w): the winner stays, the other one is gone.
window.ARENA = (() => {
  const $q = s => document.querySelector(s), HIT = { jab: 'Jab', cross: 'Cross', hook: 'Hook', upper: 'Uppercut', body: 'To the body', leg: 'Leg kick', head: 'Head kick', knee: 'Knee', sbk: 'Spinning back kick', shk: 'Spinning heel kick', sbf: 'Spinning backfist', gnp: 'Ground and pound' };
  const GP = { half: 'Half guard', mount: 'Full mount', back: 'On his back', guard: 'In his guard', side: 'Side control' };
  const html = (f, o) => `<div id="arena" data-p="wait"><div class="ax a">${UIH.fig(f, 150).replace('<canvas', '<canvas data-rim="1"')}<b></b></div><div class="ax b">${UIH.fig(o, 150).replace('<canvas', '<canvas data-rim="1"')}<b></b></div><i class="ah"></i><span class="ap"></span></div>`;
  let tm = 0;
  const again = (el, c, ms) => { if (!el) return; el.classList.remove(c); void el.offsetWidth; el.classList.add(c); setTimeout(() => el.classList.remove(c), ms); };
  function on(e, m) {
    const B = $q('#arena'); if (!B || !e) return; const X = [B.querySelector('.a'), B.querySelector('.b')], pos = e.pos || (m && m.pos) || 'stand', top = e.top != null ? e.top : m ? m.top : -1, gp = e.gp || (m && m.gp);
    if (e.k === 'round') { B.className = ''; B.dataset.p = 'stand'; }
    B.dataset.p = pos === 'ground' && top >= 0 ? 'g' + top : pos === 'clinch' ? 'clinch' : 'stand'; B.querySelector('.ap').textContent = e.k === 'ko' || e.k === 'end' || (e.k === 'sub' && e.ok) ? '' : pos === 'ground' ? GP[gp] || 'On the floor' : pos === 'clinch' ? 'In the clinch' : '';
    const w = B.clientWidth || 500, d = pos === 'ground' ? .1 : pos === 'clinch' ? .125 : e.k === 'move' ? .25 : .205; // how far apart they stand
    for (let i = 0; i < 2; i++) { const g = pos === 'ground' && top >= 0, up = g && top === i, s = X[i].style; s.setProperty('--x', Math.round((i ? 1 : -1) * d * w) + 'px'); s.setProperty('--y', g ? up ? '-4%' : '22%' : '0'); s.setProperty('--s', g ? up ? 1 : .9 : 1); s.setProperty('--r', g && !up ? (i ? 13 : -13) + 'deg' : '0deg'); s.zIndex = up ? 2 : 1; s.opacity = g && !up ? .86 : 1; }
    for (let i = 0; i < 2; i++) { const hp = e.hp ? e.hp[i] : 100, st = e.st ? e.st[i] : 100, b = X[i].querySelector('b'); const won = e.k === 'end' && e.winner === i; b.textContent = won ? 'Winner' : e.k === 'end' || e.k === 'ko' ? '' : hp < 30 ? 'Hurt' : st < 25 ? 'Tired' : pos === 'ground' && top === i ? 'On top' : ''; b.className = won ? 'atW' : hp < 30 ? 'atR' : st < 25 ? 'atY' : ''; }
    const a = e.a, land = e.land || (e.k === 'sub' && e.ok) || (e.k === 'td' && e.ok) || e.k === 'ko'; let t = '';
    if (e.k === 'strike' || e.k === 'gnp') t = e.land ? e.kd ? 'Down!' : e.cl ? 'Dirty boxing' : HIT[e.kind || 'gnp'] || 'Clean shot' : 'Missed'; else if (e.k === 'td') t = e.ok ? 'Takedown' : 'Stuffed'; else if (e.k === 'sub') t = e.ok ? '' : 'Submission try'; else if (e.k === 'up') t = 'Back up';
    if (a === 0 || a === 1) { if (['strike', 'gnp', 'td', 'sub', 'ko'].includes(e.k)) again(X[a], 'axG', 260); if (land && e.k !== 'sub') again(X[1 - a], e.kd || e.k === 'ko' ? 'axK' : 'axH', e.kd ? 900 : e.k === 'ko' ? 9e5 : 320); } if (e.k === 'round') X.forEach(x => x.classList.remove('axK'));
    const h = B.querySelector('.ah'); clearTimeout(tm); if (e.k === 'ko' || e.k === 'end' || (e.k === 'sub' && e.ok)) h.className = 'ah'; else if (t && (a === 0 || a === 1)) { h.textContent = t; h.className = 'ah'; void h.offsetWidth; h.className = `ah ahS ${land ? (a ? 'ahB' : 'ahR') : 'ahN'} ${e.kd || e.k === 'ko' || e.crit ? 'ahX' : ''} ${land && e.k !== 'sub' ? (a ? 'ahL' : 'ahO') : a ? 'ahO' : 'ahL'}`; tm = setTimeout(() => { h.className = 'ah'; }, 900); }
  }
  return { html, on };
})();
