// tour.js — in-depth guided tutorial from the main menu. Runs in a practice gym (never saved), opens every
// screen in turn and spotlights the part being explained. Your real careers are restored when it ends.
(function () {
  const S = (sheet, sel, title, html) => ({ sheet, sel, title, html });
  const STEPS = [
    S(null, null, 'Welcome to Iron Will', `This tour walks you through <b>every part of the game</b> in a practice gym. Nothing here is saved, so tap anything you like.<br><br>Use <b>Next</b> and <b>Back</b>, or <b>Exit</b> at any time.`),
    S(null, '#top .stats, .stats', 'Your gym at a glance', `<b>Week</b>, <b>cash</b>, <b>weekly profit</b>, your fighters' combined <b>record</b>, gym <b>reputation</b> and <b>members</b>.<br><br>Reputation is everything: it brings members, sponsors, better prospects and bigger fights.`),
    S(null, '.hq-qa', 'Quick actions', `Everybody trains by himself each week, and tired men rest. <b>Train</b> and <b>Rest</b> do it right now if you want to see it. Next to them are <b>Offers</b>, your <b>Squad</b>, <b>Social</b> media, <b>Scouting</b>, the <b>Gym</b> and <b>More</b> (every other screen).`),
    S(null, '.hq-foc', 'Training focus', `Pick what each fighter works on this week: striking, grappling, wrestling, cardio, power and more. Focus beats random training. Fighters improve fastest while young and close to their potential.`),
    S(null, '.hq-ros', 'Squad: morale and energy', `Every face shows his overall rating and two bars. The top one is <b>morale</b>: happy fighters train harder and fight better. The lower one is <b>energy</b>: push too hard and injuries happen. Rest, ice baths and lighter weeks bring it back.`),
    S(null, '.hq-fin', 'Money', `Weekly income (members, purses, sponsors) against costs (rent, upkeep, staff, fighter stipends). Tap it for the full books.<br><br><b>8 weeks in debt and the bank closes the gym.</b>`),
    S(null, '#next', 'Advance the week', `Tap <b>Advance Week</b> when you are ready. Fights happen on their booked week, and now and then a press day or a story comes up. The blue double arrow skips the quiet weeks.<br><br>Every few weeks there is a <b>free day</b> in Decisions: film study, a community event or a team night out.`),
    S('train', '#sheet', 'Training', `Set each fighter's <b>focus</b> and <b>intensity</b>. Hard weeks give bigger gains but more fatigue and injury risk. Injured fighters can only rehab.<br><br>Coaches multiply every gain, so hire them early.`),
    S('roster', '#sheet', 'Your fighters', `Every fighter has <b>attributes</b>, an overall rating (<b>OVR</b>) and hidden <b>potential</b> (the ceiling). <b>Perks</b> and <b>traits</b> come out of card packs, and every fighter can have three.<br><br>Tap a fighter for their profile: record, rankings, contract, belts and history.`),
    S('roster', '#sheet', 'Careers: amateur → semi-pro → pro', `Fighters start as <b>amateurs</b> (unpaid). Win enough and the <b>Turn Semi-Pro</b> button appears, then <b>Turn Pro</b>. Pros sign with organisations for real money.<br><br>From a profile you can also hire an <b>agent</b> (bigger purses, better contracts, more offers), <b>release</b> a fighter, or have a veteran <b>retire to coach</b> at your gym. Released fighters may join rival gyms and come back for grudge matches!`),
    S('offers', '#sheet', 'Fight offers', `Organisations send offers with a <b>purse</b> (show money + win bonus), an opponent, rounds (pro fights are 5 rounds) and a date.<br><br>Look out for <b>title fights</b>, <b>PPV</b> main events and <b>grudge matches</b>. Offers expire, so decide quickly.`),
    S('offers', '[data-negf]', 'Negotiate a fight', `Don't wait for offers: <b>call someone out</b>. Challenge anyone within <b>40 ranks</b> of you, or the <b>champion</b> once you're top 15. Higher-ranked fighters may say no. An agent improves your chances.<br><br><b>Find a league</b> lists every fighting league. Pick one and negotiate a contract.`),
    S('leagues', '#sheet', 'Rankings and organisations', `Every division has a full ranking ladder. Wins move you up, losses move you down, and beating higher-ranked fighters moves you up faster.<br><br>Pro organisations have their own rosters and <b>champions</b>. Each new career has its own organisation names. Win the belt, then <b>defend it</b>; lose a defence and the belt goes with it.`),
    S('scout', '#sheet', 'Scouting', `Hire <b>scouts</b> to find prospects. Reports show estimated ratings and potential, and better scouts are more accurate.<br><br>At the top you can <b>create a junior</b>, aged 12 to 15. The younger he starts, the better his odds of real talent, and he learns faster and stays loyal. Pick a plan for him every year, find him a mentor, and at 16 he joins the adults.`),
    S('staff', '#sheet', 'Coaching staff', `Coaches boost training: <b>Head Coach</b> (everything), <b>Striking</b>, <b>BJJ</b>, <b>Wrestling</b> and <b>S&C</b>. Higher stars cost more but improve fighters much faster. Coaches gain experience over time.`),
    S('fac', '#sheet', 'Gym upgrades', `Build and upgrade facilities: training areas, recovery, a members' lounge and more. Better facilities mean faster training and <b>more members</b>.<br><br>Scroll down for the big plans: <b>your own fight league</b> (£750k), up to 5 more gyms (£1M to £15M), and prestige at £100M: give up everything, start again stronger.`),
    S('money', '#sheet', 'Finances', `Your full books. Set the <b>membership fee</b>: higher prices bring fewer members. Take a <b>bank loan</b> if you need it, but repayments are 118% over a year.<br><br>Tax is taken on profit, and losses carry forward. Every year ends with a <b>report</b>: profit, wins and losses, and how much each fighter grew. Old reports stay here.`),
    S('dec', '#sheet', 'Decisions', `Everything that waits for an answer, one at a time. What runs out first is on top: answer it and the next one comes up.<br><br>A <b>press day</b> or one story can open by itself each week. Tap the cross to leave it here for later, the rest wait here for up to four weeks. Hyping a fight brings money and fans but adds pressure; skipping the press means a fine.`),
    S('goals', '#sheet', 'Career goals', `Twelve chapters take you from a lock-up to the biggest name in the sport. Every chapter and every goal pays cash and reputation.`),
    S('legacy', '#sheet', 'Legacy', `Yearly <b>awards</b>, your gym's <b>tier</b>, the <b>Hall of Fame</b>, and rival gyms competing with you for talent and titles.`),
    S('trophies', '#sheet', 'Season, goals and trophies', `Every 26 weeks you race four rival gyms for season points. Goals pay cash and reputation, and achievements earn founder points for your next career.`),
    S(null, null, 'Fight night', `When a fight arrives you'll see the <b>tale of the tape</b>, then pick a <b>game plan</b>. During the fight, use the <b>corner calls</b> (pressure, takedown, body work, counter, survive, look for the KO) and watch the stamina bars.<br><br>Use 1×/2×/4× speed, or <b>Skip</b> to the result.`),
    S(null, null, 'You\'re ready', `That's everything. Start a <b>New Career</b>: pick your first fighter, train every week, take smart fights and build an empire.<br><br>You can replay this tour from the main menu any time.`),
  ];
  let T = null;
  function el() {
    let o = document.getElementById('tourv'); if (o) return o;
    o = document.createElement('div'); o.id = 'tourv';
    o.innerHTML = `<style>
#tourv{position:fixed;inset:0;z-index:99990}
#tourv .blk{position:absolute;inset:0}
#tourv .spot{position:fixed;border:2px solid #ffd21f;box-shadow:0 0 0 9999px rgba(3,5,16,.74);transition:all .35s cubic-bezier(.2,.9,.3,1);pointer-events:none}
#tourv .spot.none{border-color:transparent;box-shadow:0 0 0 9999px rgba(3,5,16,.8);left:50%!important;top:50%!important;width:0!important;height:0!important}
#tourv .card{position:fixed;width:min(420px,88vw);max-height:84vh;overflow:auto;background:linear-gradient(90deg,#ff1f3d 50%,#1f73ff 50%) 0 0/100% 3px no-repeat,linear-gradient(165deg,#14224f,#070c22)!important;border:1px solid rgba(96,150,255,.45)!important;border-radius:3px;padding:13px 16px 12px;color:#fff;box-shadow:0 20px 50px rgba(0,2,12,.7);transition:left .35s,top .35s}
#tourv .card small{color:#ffd21f;font:700 12px var(--cond);text-transform:none}
#tourv .card h3{margin:1px 0 5px;padding:0;font:900 italic 21px/1.1 var(--cond);text-transform:uppercase}#tourv .card h3::before,#tourv .card h3::after{display:none}
#tourv .card p{margin:0 0 10px;font-size:13.5px;line-height:1.45;color:#dbe5fb}
#tourv .card b{color:#fff}
#tourv .bar{height:4px;background:rgba(130,172,255,.2);border-radius:0;margin-bottom:9px}#tourv .bar i{display:block;height:100%;background:linear-gradient(90deg,#ff2645,#ffd21f);border-radius:0}
#tourv .row{display:flex;gap:7px;align-items:center}#tourv .row .sp{flex:1}
#tourv button{border:0;border-radius:0;min-height:38px;background:linear-gradient(180deg,#3a56a8,#22367c);color:#fff;font:800 italic 14px var(--cond);text-transform:uppercase;padding:0 17px;clip-path:polygon(6px 0,100% 0,calc(100% - 6px) 100%,0 100%)}
#tourv button.go{background:linear-gradient(180deg,#ffe65a,#ffb000);color:#0a0f24;font-weight:900;padding:0 24px}
</style><div class="blk"></div><div class="spot none"></div><div class="card"></div>`;
    document.body.appendChild(o); return o;
  }
  const vis = e => e && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
  function show(i) {
    if (!T) return; T.i = i = Math.max(0, Math.min(STEPS.length - 1, i)); const s = STEPS[i], o = el();
    try { if (s.sheet) openSheet(s.sheet); else if (typeof closeSheet === 'function') closeSheet(); } catch (e) { }
    if (typeof closeModal === 'function' && document.querySelector('#modal.on')) closeModal();
    document.querySelectorAll('.sg-card').forEach(x => x.remove()); const h = document.getElementById('htp'); h && h.classList.remove('on');
    const card = o.querySelector('.card'), spot = o.querySelector('.spot');
    card.innerHTML = `<div class="bar"><i style="width:${Math.round((i + 1) / STEPS.length * 100)}%"></i></div><small>Tutorial, ${i + 1} of ${STEPS.length}</small><h3>${s.title}</h3><p>${s.html}</p><div class="row"><button data-tx="1">Exit</button><span class="sp"></span>${i ? '<button data-tb="1">Back</button>' : ''}<button class="go" data-tn="1">${i === STEPS.length - 1 ? 'Finish' : 'Next'}</button></div>`;
    setTimeout(() => { // wait for the screen to render, then place the spotlight + card
      if (!T || T.i !== i) return;
      const t = s.sel && [...document.querySelectorAll(s.sel)].find(vis), vw = innerWidth, vh = innerHeight, cw = card.offsetWidth, ch = card.offsetHeight;
      if (t) { if (s.sel !== '#sheet') t.scrollIntoView({ block: 'nearest' }); const r = t.getBoundingClientRect(), pad = 6;
        spot.classList.remove('none'); Object.assign(spot.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
        let x, y; if (s.sel === '#sheet') { x = Math.max(10, r.left - cw - 14); if (x < 10 || r.left < cw + 24) x = vw - cw - 14; y = (vh - ch) / 2; }
        else { x = Math.min(vw - cw - 10, Math.max(10, r.left + r.width / 2 - cw / 2)); y = r.bottom + 14 + ch < vh ? r.bottom + 14 : r.top - ch - 14; if (y < 8) { y = (vh - ch) / 2; x = r.right + 14 + cw < vw ? r.right + 14 : Math.max(10, r.left - cw - 14); } }
        if (s.sel === '#sheet') { spot.style.boxShadow = '0 0 0 9999px rgba(3,5,16,.4)'; } else spot.style.boxShadow = '';
        card.style.left = x + 'px'; card.style.top = Math.max(8, Math.min(vh - ch - 8, y)) + 'px'; }
      else { spot.classList.add('none'); spot.style.boxShadow = ''; card.style.left = (vw - cw) / 2 + 'px'; card.style.top = (vh - ch) / 2 + 'px'; }
    }, 260);
  }
  function start() {
    if (T) return;
    T = { i: 0, stash: G, ns: NOSAVE };
    NOSAVE = true; G = { nextId: 1, t: 1, fac: {}, coaches: {} }; newGame('Practice Gym'); G.slot = 99; G.gymName = 'Practice Gym';
    try { if (G.picks && G.picks.length) choosePick(G.picks.slice().sort((a, b) => ovr(b) - ovr(a))[0].id); } catch (e) { }
    try { window.HOOK && HOOK.init(); } catch (e) { } G.money = Math.max(G.money, 25000); G.tut = 99; G.htp = 1; if (G.saga) G.saga.seen = 99; else G.saga = { ch: 0, done: [], seen: 99 };
    try { hideTitle(); } catch (e) { }
    setTimeout(() => show(0), 400);
  }
  function end() {
    if (!T) return; const o = document.getElementById('tourv'); o && o.remove();
    try { closeSheet(); } catch (e) { } try { closeModal(); } catch (e) { }
    G = T.stash; NOSAVE = T.ns; T = null; try { if (typeof orgNamesApply === 'function') orgNamesApply(); } catch (e) { }
    localStorage.setItem('ivTourDone', '1');
    try { showTitle(); } catch (e) { }
  }
  document.addEventListener('click', e => {
    const tm = e.target.closest && e.target.closest('[data-tm="tour"]'); if (tm) { e.stopPropagation(); e.preventDefault(); start(); return; }
    if (!T) return; const o = document.getElementById('tourv'); if (!o || !o.contains(e.target)) return;
    e.stopPropagation(); e.preventDefault();
    if (e.target.closest('[data-tx]')) return end();
    if (e.target.closest('[data-tb]')) return show(T.i - 1);
    if (e.target.closest('[data-tn]')) return T.i >= STEPS.length - 1 ? end() : show(T.i + 1);
  }, true);
  addEventListener('resize', () => T && show(T.i));
  window.TOUR = { start, end, STEPS };
})();
