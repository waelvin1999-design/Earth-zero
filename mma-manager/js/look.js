// look.js: the scale of the home screen, top bar and menu (css/look.css draws them for a screen 412 high; every phone gets the same picture, larger or smaller)
(() => {
  if (typeof document === 'undefined') return;
  const fit = () => document.documentElement.style.setProperty('--z', Math.max(.7, Math.min(1.8, innerHeight / 412, innerWidth / 800)).toFixed(4));
  fit(); addEventListener('resize', fit);
  // which of the five belts: amateur red or blue, semi-pro green, professional white or black
  window.beltImg = p => { const L = PROMOS.filter(x => x.lvl === p.lvl), k = Math.max(0, L.indexOf(p)); return `img/belt${{ amateur: 1 + k % 2, semipro: 3 }[p.lvl] || 4 + (k + 1) % 2}.webp`; };
})();
