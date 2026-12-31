// social.js: every fighter can post once a week. Posts bring followers (they are his fans), and hype that grows as his fight gets closer.
// Going viral: 1% under 10k followers, 4% under 50k, 8% from 50k. Hype from posts mostly fades once the fight is over.
window.SOC = (() => {
  const can = f => f && f.level !== 'youth' && age(f) >= 16, E = s => UIH.esc(s), n0 = f => Math.max(0, Math.round(f.fans || 0)), num = n => Math.round(n).toLocaleString('en-GB');
  const odds = f => (n0(f) < 1e4 ? .01 : n0(f) < 5e4 ? .04 : .08) * (G.bk && G.bk.viral ? 2 : 1), weeks = f => f.fight && f.fight.type !== 'tourney' ? Math.max(1, f.fight.wk - G.t) : 0;
  const near = f => { const w = weeks(f); return !w ? .25 : w <= 1 ? 3 : w === 2 ? 2.2 : w === 3 ? 1.6 : w === 4 ? 1.2 : .8; };
  const big = n => Math.max(0, n - 1e5); // from 100,000 followers the account grows by itself: every post reaches people who tell others
  const CAP = 20, circ = f => typeof circuit === 'function' && circuit(f) ? .5 : 1;
  const K = {
    clip: ['🥊', 'Training clip', 'Most followers. +3 fatigue', f => !f.inj, 1.5, .7, ['Six in the morning. Pads are already warm.', 'New combination. Do not blink.', 'Round ten. Still smiling.', 'Coach said one more. He lied.', 'Slow motion makes this look easy. It is not.', 'Sparring day. Nobody was hurt. Much.', 'This is what a Tuesday looks like.', 'Working on the thing I got caught with.']],
    post: ['📸', 'Photo post', 'Safe: some followers, some hype', () => true, 1, 1, ['Rest day. Mum made dinner.', 'Same gym, same mat, bigger goals.', 'Thank you for every message this week.', 'Met some of you at the shop today. Best part of the job.', 'Hand wraps, coffee, quiet.', 'Throwback to my first ever fight. Look at that haircut.', 'New shorts. Yes or no?', 'The team that never lets me skip leg day.']],
    talk: ['🔥', 'Fight talk', 'Most hype. 1 in 8 backfires', f => weeks(f) > 0, 1.1, 1.8, ['@ has had an easy life so far. That ends soon.', 'I have watched every fight @ ever had. I slept well.', 'Tell @ to bring a pillow.', '@ says he is ready. They all say that.', 'Counting the days, @. Are you?', 'I respect @. I am still going to beat him.', 'No excuses afterwards, @.']],
  };
  const BAD = ['The joke about @ did not land. He deletes it an hour later.', 'He spelled his own name wrong. The internet noticed.', 'Old footage of him losing gets more likes than the post.'];
  const COM = ['Future champ', 'Book your tickets now', 'My nan hits harder', 'This man never sleeps', 'Who is he fighting next?', 'Best gym in the country', 'I was there when he had 40 followers', 'Hands up, my guy', 'Someone stop him', 'The other one is in trouble', 'Teach me that!', 'Not bad. Not great', 'Goosebumps'];
  const VIR = ['Ten million people have seen it by breakfast.', 'A famous singer shared it. His phone has not stopped since.', 'It is on the evening news.', 'Schoolkids are copying it.', 'Every fight page has reposted it.'];
  const done = f => f.smT === G.t, feed = () => (G.smf = G.smf || []);
  function post(f, k) {
    const D = K[k]; if (!can(f) || !D || !D[3](f) || done(f)) return null;
    f.smT = G.t; const n = n0(f), o = f.fight && getF(f.fight.opp), at = s => s.replace(/@/g, o ? o.last : 'him'), hm = (typeof hypeMul === 'function' ? hypeMul(f) : 1) * circ(f), h0 = f.hype || 0;
    const hype = v => { const room = Math.max(0, CAP - (f.smh || 0)), g = Math.min(room, v); f.hype = Math.max(f.hype || 0, Math.min(100, (f.hype || 0) + g)); f.smh = (f.smh || 0) + g; };
    if (k === 'clip') f.fatigue = clamp(f.fatigue + 3, 0, 100);
    const e = { t: G.t, id: f.id, n: fname(f), k }, viral = R() < odds(f);
    if (viral) {
      const g = n < 1e4 ? rf(600, 2500) + n * .5 : n < 5e4 ? rf(2500, 8000) : 5000 * Math.pow(n / 5e4, .4) * rf(.7, 2) + big(n) * rf(.05, .14) * fanK(f);
      f.fans = Math.round(n + g); hype(9 * hm); f.viT = G.t; f.viN = (f.viN || 0) + 1; Object.assign(e, { v: 1, x: at(pick(D[6])), s: pick(VIR), l: Math.round((n + g) * rf(4, 12)) });
      log(`📱 VIRAL! ${fname(f)}'s ${D[1].toLowerCase()} is everywhere: +${num(g)} followers.`, 'good'); if (window.HOOK) HOOK.banner('📱', `${f.last} has gone viral`, `+${num(g)} followers`, 1);
    } else if (k === 'talk' && R() < 1 / 8) {
      f.fans = Math.round(n * .98); f.hype = Math.max(0, h0 - 1); f.morale = clamp(f.morale - 3, 0, 100); Object.assign(e, { b: 1, x: at(pick(BAD)), l: Math.round(n * rf(.01, .03)) });
    } else {
      f.fans = n + Math.max(1, Math.round((6 + Math.pow(n, .6) * .3 + big(n) * .002 * fanK(f)) * D[4] * (1 + (cv(f, 't_camera') + gc('g_posts')) / 100) * rf(.6, 1.5) * (weeks(f) && weeks(f) <= 2 ? 1.3 : 1))); hype(D[5] * near(f) * hm); Object.assign(e, { x: at(pick(D[6])), s: '“' + pick(COM) + '”', l: Math.round(4 + f.fans * rf(.04, .14)) });
    }
    f.fw = f.fans; fanTop(f);
    if (n0(f) > n) f.smr = ((f.smr || 0) * n + n0(f) - n) / n0(f); // which part of his followers came from posts
    e.f = n0(f) - n; e.h = Math.round(((f.hype || 0) - h0) * 10) / 10; feed().unshift(e); feed().length = Math.min(14, feed().length); return e;
  }
  const best = f => weeks(f) && weeks(f) <= 4 ? 'talk' : !f.inj && f.fatigue < 70 ? 'clip' : 'post', left = () => G.fighters.filter(f => can(f) && !done(f));
  const all = () => left().map(f => post(f, best(f))).filter(Boolean);
  const sg = (v, t) => `<i class="${v < 0 ? 'neg' : 'pos'}">${v > 0 ? '+' : v < 0 ? '−' : ''}${num(Math.abs(v)) === '0' && v ? Math.abs(v) : typeof v === 'number' && v % 1 ? Math.abs(v) : num(Math.abs(v))} ${t}</i>`;
  function when(f) { const w = weeks(f); return w ? `<span class="chip ${w <= 2 ? 'y' : ''}">${w === 1 ? 'Fights next week' : `Fights in ${w} weeks`} · hype ×${near(f)}</span>` : '<span class="chip">No fight booked · little hype</span>'; }
  function view() {
    const L = G.fighters.filter(can).sort((a, b) => (weeks(a) || 99) - (weeks(b) || 99) || n0(b) - n0(a)), F = feed(), l = left().length;
    if (!L.length) return UIH.emptyB('roster', 'Nobody to post', 'Fighters can post from the age of 16.');
    return `<div class="row smt"><button class="pri" data-small ${l ? '' : 'disabled'}>${l ? `Post for everyone (${l})` : 'Everyone has posted this week'}</button><span class="mut">One post a week each. Hype grows as the fight gets closer. Going viral before a fight sells more pay-per-views. Wins, belts and superfights decide how fast an account grows. 101 million is the most anybody gets, and after that he loses some every week.</span></div>
    <div class="smg"><div class="sml">${L.map(f => card(f, F)).join('')}</div>${feedH(F)}</div>`;
  }
  const feedH = F => `<div class="card smf"><h3>Feed</h3>${F.length ? F.map(e => `<div class="sme ${e.v ? 'v' : e.b ? 'b' : ''}"><b>${E(e.n)} <span>${K[e.k][0]} ${e.t === G.t ? 'this week' : `${G.t - e.t}w ago`}</span></b><p>${E(e.x)}</p>${e.s ? `<small>${E(e.s)}</small>` : ''}<u>♥ ${fansTxt(e.l)} ${sg(e.f, 'followers')}</u></div>`).join('') : '<p class="mut">Nothing posted yet.</p>'}</div>`;
  // one fighter, on his own page
  const pane = f => can(f) ? `<div class="smg"><div class="sml">${card(f, feed())}</div>${feedH(feed().filter(e => e.id === f.id))}</div>` : UIH.emptyB('roster', 'No account yet', 'Fighters can post from the age of 16.');
  // on the main screen: a button under the fighter's name opens his posts right there
  const btn = f => can(f) ? `<button class="hpost ${done(f) ? 'dn' : ''}" data-smq="${f.id}">${UIH.ICON.social}${done(f) ? 'Posted' : 'Post'}</button>` : '';
  function quick(f) {
    if (!f) return UIH.render(); // he left while his button was still on the screen
    const l = left().filter(x => x !== f).length;
    modal(`<h2>Social media</h2><div class="smqk">${card(f, feed())}</div><div class="byeb"><button data-smo>Open social</button><button data-small ${l ? '' : 'disabled'}>${l ? `Post for the other ${l}` : 'Everyone has posted'}</button><button class="pri" data-smx>Done</button></div>`); modal.f = f.id;
  }
  function card(f, F) { const p = done(f) && F.find(e => e.id === f.id && e.t === G.t);
      return `<div class="card smc"><div class="smh">${UIH.fig(f, 44)}<div class="sp"><b>${E(fname(f))}</b><span>${fansTxt(f.fans)} followers${f.fpk ? ', falling' : ''} · hype ${Math.round(f.hype || 0)}</span></div><em>${Math.round(odds(f) * 100)}%<small>viral</small></em></div><div class="smw">${when(f)}</div>
      ${done(f) ? `<p class="smd">${p ? (p.v ? 'Viral! ' : p.b ? 'It backfired. ' : 'Posted. ') + sg(p.f, 'followers') + (p.h ? ' ' + sg(p.h, 'hype') : '') : 'Posted this week.'}</p>` : `<div class="smb">${Object.entries(K).map(([k, D]) => `<button data-smp="${f.id}|${k}" ${D[3](f) ? '' : 'disabled'}><b>${D[1]}</b><small>${D[3](f) ? D[2] : k === 'talk' ? 'Needs a booked fight' : 'Not while injured'}</small></button>`).join('')}</div>`}</div>`; }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-smp],[data-small],[data-smq],[data-smx],[data-smo]'); if (!b || b.disabled) return; e.stopPropagation(); e.preventDefault(); const d = b.dataset, inM = b.closest('#modal');
    if (d.smq) return quick(getF(+d.smq) || G.fighters.find(f => String(f.id) === d.smq)); if ('smx' in d) return closeModal(); if ('smo' in d) { closeModal(); return openSheet('social'); }
    const y = document.querySelector('#sbody'), s = y ? y.scrollTop : 0; if (b.dataset.smp) { const [id, k] = b.dataset.smp.split('|'); post(G.fighters.find(f => String(f.id) === id), k); } else all(); save(); UIH.render(); if (y) y.scrollTop = s; if (inM) { const f = getF(modal.f); if (f) quick(f); } }, true);
  // most of the hype from posts is gone once the fight is over
  { const _ar = applyResult; applyResult = function (f) { const T = !f.fight || f.fight.type === 'tourney', out = _ar.apply(this, arguments); if (!T && f.smh) { f.hype = clamp((f.hype || 0) - f.smh * .7, 0, 100); f.smh = 0; } return out; }; }
  // without a fight it fades slowly
  { const _aw = advanceWeek; advanceWeek = function () { const t = G.t, out = _aw.apply(this, arguments); try { if (G.t !== t) for (const f of G.fighters) if (f.smh > 0 && !f.fight) { const d = Math.min(f.smh, .4); f.smh -= d; f.hype = Math.max(0, f.hype - d); } } catch (e) { console.error('social', e); } return out; }; }
  const row = () => { const f = left().filter(x => weeks(x) && weeks(x) <= 3).sort((a, b) => weeks(a) - weeks(b))[0]; return f && [`${f.last}: post something`, `Fight ${weeks(f) === 1 ? 'next week' : `in ${weeks(f)} weeks`}, hype ×${near(f)}`]; };
  return { post, all, view, btn, quick, left, row, odds, near, pane, due: () => left().filter(x => weeks(x) && weeks(x) <= 3).length, hot: f => f.viT != null && G.t - f.viT <= 8 };
})();
