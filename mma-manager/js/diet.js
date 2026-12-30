// ===== Diet: one tap from Training and from the fighter's Overview, and a red line when he is too heavy for his class =====
const DIET = (() => {
  const E = s => UIH.esc(String(s)), $q = s => document.querySelector(s), of = f => DIETS.find(d => d.id === f.diet) || DIETS[0], mine = id => G.fighters.find(x => String(x.id) === String(id));
  const kid = f => f.level === 'youth'; // juniors just grow, nobody puts them on a diet
  const EFF = { basic: 'He eats what he likes and slowly gets fatter', plan: 'Burns a little fat every week', nutri: 'Burns fat every week', elite: 'Burns fat fastest and trains best' };
  const night = c => c.miss ? [`Misses weight, −${Math.round(c.pen)} cardio`, 'r'] : c.pen > 0 ? [`−${Math.max(1, Math.round(c.pen))} cardio on the night`, 'y'] : ['Makes weight', 'g'];
  const heavy = f => !kid(f) && cutInfo(f).pen > 0;
  const btn = f => kid(f) ? '' : `<button class="sm dib ${heavy(f) ? 'bad' : ''}" data-dio="${f.id}">Diet: ${E(of(f).id === 'elite' ? 'Elite' : of(f).n)}</button>`;
  const warn = f => { if (!heavy(f)) return ''; const c = cutInfo(f); return `<p class="diw"><b>Too heavy: ${f.wt} lb, limit ${wcById(f.wc).lim}</b><span>${c.miss ? 'Will miss weight, ' : 'On fight night '}−${Math.max(1, Math.round(c.pen))} cardio</span></p>`; };
  function open(f) {
    if (!f) return; const best = cutInfo({ ...f, diet: 'elite' }), w = wcById(f.wc);
    modal(`<h2>Diet</h2><p>${E(f.last)} weighs ${f.wt} lb. The ${E(w.name.toLowerCase())} limit is ${w.lim} lb.${best.pen > 0 ? ' No diet fixes this at once. Sauna & Steam and the Nutrition Center, both under Gym, make bigger cuts possible.' : ''}</p>
      <div class="dim">${DIETS.map(d => { const n = night(cutInfo({ ...f, diet: d.id })), on = d.id === of(f).id; return `<button class="${on ? 'on' : ''}" data-dig="${d.id}" data-dif="${f.id}"><b>${E(d.n)}</b><em>${d.cost ? money(d.cost) + ' a week' : 'Free'}</em><small>${EFF[d.id]}</small><small class="${n[1]}">${n[0]}</small></button>`; }).join('')}</div>`);
    const m = $q('#modal .dlg'); if (!m) return; m.querySelectorAll('.mx,.mfew').forEach(x => x.remove()); m.insertAdjacentHTML('beforeend', '<button class="mx" data-dix aria-label="Close">✕</button>'); // the player opened this one himself
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-dio],[data-dig],[data-dix]'); if (!b) return; e.stopPropagation(); e.preventDefault(); const d = b.dataset;
    if (d.dio) return open(mine(d.dio)); $q('#modal').classList.remove('on'); const f = d.dig && mine(d.dif); if (!f || of(f).id === d.dig) return;
    f.diet = d.dig; toast(`${f.last}: ${of(f).n} diet`); save(); render();
  }, true);
  return { btn, warn, open, heavy };
})();
window.DIET = DIET;
