// ===== Fight-night broadcast package (CAGESIDE LIVE) =====
// Standalone layer over ui.js watchFight / finish. No ui.js edits: hooks are global function wraps
// (makeFight, makeFightView, animEvent) + DOM observers on #fs/#intro/#pbp/#corner/#after + R3D.replaying (holds the event loop
// while a full-screen card is up). Exposes window.BC (on/off via localStorage mmaBC='0').
(() => {
  if (typeof makeFight !== 'function' || typeof makeFightView !== 'function' || typeof animEvent !== 'function') return;
  const q = (s, r) => (r || document).querySelector(s);
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pk = a => a[Math.floor(Math.random() * a.length)];
  const NET = 'CAGESIDE <b>LIVE</b>';
  const KIND = { jab: 'Jab', cross: 'Straight right', hook: 'Left hook', upper: 'Uppercut', leg: 'Leg kick', body: 'Body kick', head: 'Head kick', sbk: 'Spinning back kick', shk: 'Spinning heel kick', sbf: 'Spinning back fist', knee: 'Knee', gnp: 'Ground & pound', cut: 'Doctor stoppage' };
  const GPN = { guard: 'full guard', half: 'half guard', side: 'side control', mount: 'full mount', back: 'the back' };
  const PLN = { balanced: 'well-rounded', strike: 'striker', wrestle: 'wrestler', grapple: 'submission hunter', pressure: 'pressure fighter', counter: 'counter-puncher' };
  const BELT = `<svg class="bcbelt" viewBox="0 0 120 44"><defs><linearGradient id="bcg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".45" stop-color="#e8b53a"/><stop offset="1" stop-color="#8a5a10"/></linearGradient></defs><rect x="2" y="14" width="116" height="16" rx="4" fill="#1a1410" stroke="#6b4a12"/><rect x="8" y="16" width="14" height="12" rx="2" fill="url(#bcg)"/><rect x="98" y="16" width="14" height="12" rx="2" fill="url(#bcg)"/><ellipse cx="60" cy="22" rx="27" ry="20" fill="url(#bcg)" stroke="#5a3a08" stroke-width="1.5"/><ellipse cx="60" cy="22" rx="19" ry="13" fill="#b3261e" stroke="#fff3b0" stroke-width="1"/><path d="M60 13l2.6 5.6 6 .6-4.6 4 1.4 6-5.4-3.2-5.4 3.2 1.4-6-4.6-4 6-.6z" fill="#fff3b0"/></svg>`;
  const on = () => localStorage.getItem('mmaBC') !== '0';
  let last = null, S = null; // last: newest player fight {A,B,opt,m,res}; S: live broadcast state

  // ---------- hooks ----------
  const _mf = window.makeFight;
  window.makeFight = function (A, B, opt) {
    const m = _mf.apply(this, arguments);
    if (opt && opt.mine && opt.mine[0]) {
      const L = last = { A, B, opt, m, res: null }; const _fin = m.finish;
      m.finish = function () { const r = _fin.apply(this, arguments); L.res = r; return r; };
    }
    return m;
  };
  const _mv = window.makeFightView;
  window.makeFightView = function (A, B) { const v = _mv.apply(this, arguments); try { if (on() && last && last.A === A && last.B === B && !last.v && q('#fs #fightc')) { last.v = v; start(last, v); } } catch (e) { console.warn('BC', e); } return v; };
  const _ae = window.animEvent;
  window.animEvent = function (v, e) { const r = _ae.apply(this, arguments); if (S && v === S.v) try { onEv(e); } catch (x) { console.warn('BC', x); } return r; };
  if (typeof R3D !== 'undefined' && R3D) { const _rp = R3D.replaying; R3D.replaying = () => !!(S && S.hold && q('#fs #fightc')) || !!(_rp && _rp()); }
  // quick-result screen: offer the analysis panel
  new MutationObserver(() => { const r = q('#modal #fs.rscr .result'); if (r && !q('.bcqa', r) && last && last.res && on()) { const b = document.createElement('button'); b.className = 'sm bcqa'; b.textContent = 'Fight analysis ▸'; b.onclick = () => post(last, last.res, q('#fs.rscr'), true); r.insertBefore(b, q('.rbtn', r) || q('#cont', r)); } }).observe(document.getElementById('modal') || document.body, { childList: true });

  // ---------- helpers ----------
  const rec2 = F => { try { return rec(F.level === 'pro' || (F.rec.pro.w + F.rec.pro.l) ? F.rec.pro : allRec(F)); } catch (e) { return '—'; } };
  const wcN = F => { try { return wcById(F.wc).name; } catch (e) { return ''; } };
  const rankTxt = (F, pid) => { try { const k = rankOf(F.id, pid, F.wc); if (k < 0 && typeof divRankTxt === 'function') { const t = divRankTxt(F); return t === 'Champion' ? 'CHAMPION' : t === 'UR' ? 'UNRANKED' : t; } return k === 0 ? 'CHAMPION' : k > 0 ? '#' + k : 'UNRANKED'; } catch (e) { return '—'; } };
  const odds = (A, B) => { const d = ovr(A) - ovr(B), pa = Math.min(.96, Math.max(.04, 1 / (1 + Math.exp(-d / 7)))); const am = x => x >= .5 ? '-' + Math.round(x / (1 - x) * 100) : '+' + Math.round((1 - x) / x * 100); return [am(pa), am(1 - pa), pa]; };
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
  const left2el = tm => { const [a, b] = String(tm || '5:00').split(':').map(Number); return mmss(Math.max(0, 300 - (a * 60 + b))); };
  const ctl = t => mmss((t.ctl || 0) * 10);
  const cl = o => o.map(t => ({ ...t }));
  const portrait = (F, flip) => {
    const c = document.createElement('canvas'); c.width = c.height = 160; c.className = 'bcpt';
    try { if (typeof R3D !== 'undefined' && R3D.ok && R3D.portrait) { const s = R3D.portrait(F); const x = c.getContext('2d'); if (flip) { x.translate(160, 0); x.scale(-1, 1); } x.drawImage(s, 0, 0, 160, 160); } else if (typeof drawBust === 'function') drawBust(c.getContext('2d'), 160, 160, F, { flip }); } catch (e) { }
    let n = 0; const iv = setInterval(() => { try { if (++n > 25 || !c.isConnected && n > 3) return clearInterval(iv); if (typeof drawBust === 'function' && !(typeof R3D !== 'undefined' && R3D.ok)) drawBust(c.getContext('2d'), 160, 160, F, { flip }); } catch (e) { clearInterval(iv); } }, 200);
    return c;
  };
  const layer = () => { let b = q('#fs #bc'); if (!b && q('#fs')) { q('#fs').insertAdjacentHTML('beforeend', '<div id="bc"></div>'); b = q('#fs #bc'); } return b; };
  const card = (cls, html, ms, onClose) => {
    const L = layer(); if (!L) return null; L.innerHTML = ''; const d = document.createElement('div'); d.className = 'bccard ' + cls; d.innerHTML = html; L.appendChild(d);
    let t = 0; const close = () => { if (!d.isConnected || d._x) return; d._x = 1; clearTimeout(t); d.classList.add('out'); setTimeout(() => d.remove(), 260); onClose && onClose(); };
    d.onclick = e => { e.stopPropagation(); close(); }; if (ms) t = setTimeout(close, ms);
    return { d, close };
  };
  const bar = (l, a, b, fa, fb) => { const t = Math.max(1e-6, a + b), w = a / t * 100; return `<div class="bcsb"><b class="${a > b ? 'hi' : ''}">${fa ?? a}</b><div><span>${l}</span><i><u style="width:${a + b ? w : 50}%"></u><s style="width:${a + b ? 100 - w : 50}%"></s></i></div><b class="${b > a ? 'hi' : ''}">${fb ?? b}</b></div>`; };

  // ---------- commentary ----------
  const T = {
    open: [c => `${c.A} versus ${c.B}. One of these men leaves with a loss tonight — let's find out who.`, c => `Referee gives the final instructions. Lights down, crowd up — here we go!`, c => `Big night for both of these guys. A win here changes careers.`, c => (PLN[c.pa] || 1) === (PLN[c.pb] || 1) ? `${c.A} and ${c.B} fight the same way. Tonight we find out who does it better.` : `${c.A} the ${PLN[c.pa] || 'all-rounder'} against ${c.B} the ${PLN[c.pb] || 'all-rounder'}. Two very different men.`, c => `Both men touch gloves. ${c.fav} comes in as the betting favourite.`, c => `${c.A} has a ${c.reach} reach edge — watch how he uses that range.`, c => `Here we go! The crowd is on its feet for ${c.A} and ${c.B}.`],
    openWr: [c => `${c.W} will want this on the mat — ${c.S} has to keep it standing.`, c => `Classic striker versus grappler. Every takedown attempt matters here.`],
    rnd: [c => `Round ${c.r}. Corners have both told their man the same thing — win THIS round.`, c => `Here's round ${c.r}. ${c.tired} took longer to get off the stool.`, c => `Round ${c.r}. ${c.lead ? c.lead + ' edged the last one on our card.' : 'Too close to call so far.'}`, c => `Round ${c.r} underway. ${c.tired} looks the more tired of the two.`, c => `Into round ${c.r}. Corners have had their say — let's see the adjustments.`],
    champ: [c => `Championship rounds! This is where titles are won and lost.`, c => `Round ${c.r} — deep water now. Cardio decides this.`],
    kd: [c => `HE DROPPED HIM! ${c.d} is on wobbly legs — the crowd is on its feet!`, c => `BANG! ${c.a} puts ${c.d} on the seat of his pants!`, c => `Timber! ${c.d} goes down and this place ERUPTS!`, c => `${c.d} is DOWN! ${c.a} is all over him — can he survive this?!`, c => `DOWN GOES ${c.d.toUpperCase()}! ${c.a} drops him!`, c => `What a shot! ${c.d} is on the canvas!`, c => `${c.a} has him hurt — the referee is taking a close look!`],
    crit: [c => `Ohhh, ${c.d} did NOT like that one!`, c => `That ${c.k.toLowerCase()} rattled his teeth — you could hear it from up here.`, c => `Flush! ${c.a} just found the home for that ${c.k.toLowerCase()}.`, c => `OOF! ${c.d} ate that ${c.k.toLowerCase()} flush. His legs are gone!`, c => `Big ${c.k.toLowerCase()} from ${c.a}! That one shook him.`, c => `${c.d} felt that ${c.k.toLowerCase()} — his legs wobbled.`, c => `Huge connection! ${c.a} is finding the range.`],
    body: [c => `Ooh, right in the liver. ${c.d} is folding.`, c => `${c.a} is digging to the body — that's money in the bank for later.`, c => `Investing in the body — that pays off in the later rounds.`, c => `${c.a} going downstairs. You can hear that one.`],
    leg: [c => `Another calf kick — ${c.d} is starting to switch stances to hide that leg.`, c => `CRACK. That leg kick echoed round the arena.`, c => `${c.d} is limping now — that lead leg is compromised!`, c => `Those calf kicks add up. ${c.d}'s lead leg is turning red.`, c => `${c.a} chopping the leg again — smart work.`],
    land: [c => `${c.a} is starting to find his timing.`, c => `Crisp. ${c.a} is putting it together now.`, c => `${c.d} is eating too many of those.`, c => `Clean ${c.k.toLowerCase()} from ${c.a}.`, c => `${c.a} is landing the cleaner shots in this exchange.`, c => `Nice work from ${c.a} — sharp and on target.`],
    clinchK: [c => `${c.a} with knees in the clinch — ugly, but effective.`, c => `Dirty boxing on the fence — ${c.a} making him carry that weight.`, c => `Short shots in the clinch. ${c.a} is grinding.`],
    tdok: [c => `SLAM! ${c.a} lifts him and dumps him on the canvas!`, c => `${c.a} chains it beautifully — single leg to the trip. He's on top.`, c => `${c.a} dumps him on the mat! ${c.d} is going to have to work off his back.`, c => `${c.a} gets him down! ${c.d} has work to do now.`, c => `Great level change from ${c.a}. ${c.td} takedown${c.tdn > 1 ? 's' : ''} landed so far.`, c => `Textbook takedown. That's ${c.a}'s world now.`],
    tdno: [c => `${c.d} reads it all the way and shrugs him off.`, c => `Nothing doing! ${c.d} is not going down today.`, c => `Stuffed! ${c.d}'s takedown defence is holding up.`, c => `${c.a} shoots but can't finish — wasted energy.`, c => `Great sprawl from ${c.d}.`],
    gnp: [c => `Elbows! ${c.a} is slicing him up from the top.`, c => `${c.d} is turtling — he's got to give the referee a reason not to stop this!`, c => `${c.a} has his posture up and he's landing HUGE elbows — this doesn't look good for ${c.d}!`, c => `Brutal shots raining down from ${c.a}! ${c.d} needs to get out of there NOW.`, c => `${c.d} is just covering up — the ref is inching closer!`, c => `${c.a} posturing up from ${GPN[c.gp] || 'top'} — heavy shots.`, c => `${c.d} has to scramble. This ground and pound is mounting.`, c => `The referee is watching closely — ${c.d} needs to intelligently defend.`],
    sub: [c => `${c.a} is threatening the ${c.sub} — he's a shark on the mat.`, c => `OH, that ${c.sub} looked DEEP for a second — but ${c.d} somehow slips out!`, c => `${c.d}'s face turned red in that ${c.sub}... how did he survive that?!`, c => `${c.a} is hunting the ${c.sub}! Is it tight?`, c => `Dangerous ${c.sub} attempt — ${c.d} is fighting the hands.`, c => `${c.d} escapes the ${c.sub}! Huge composure.`],
    ctrl: [c => `${c.a} switches to ${GPN[c.gp] || 'a dominant spot'} — slick transition.`, c => `Heavy hips from ${c.a}. ${c.d} is carrying all that weight.`, c => `${c.a} slides into ${GPN[c.gp] || 'a dominant spot'} — ${c.d} is in real trouble here.`, c => `${c.d} can't do anything from underneath. ${c.a} is smothering him.`, c => `${c.a} advances to ${GPN[c.gp] || 'a dominant spot'}. Total control.`, c => `Patient passing from ${c.a}. He's in ${GPN[c.gp] || 'top position'} now.`, c => `${c.a} has racked up ${c.ctl} of control time.`],
    clinch: [c => `They're locked up against the cage. Lots of hand-fighting here.`, c => `${c.a} pins him on the cage — that saps the gas tank.`, c => `Grinding work against the fence from ${c.a}.`],
    up: [c => `${c.a} gets back up — huge for him, he did NOT want to be down there.`, c => `Great scramble! We're back on the feet.`, c => `Back to the feet. The referee wants action.`, c => `Reset. ${c.a} wanted to stay on the mat there.`],
    mswing: [c => `What a moment! The whole fight has flipped — ${c.a} is taking over!`, c => `${c.a} just turned this into a different fight!`, c => `The momentum has shifted — ${c.a} has taken over!`, c => `What a turnaround! ${c.a} is in control of this fight now.`, c => `Huge swing! ${c.a} has the crowd behind him.`],
    hurt: [c => `${c.d} is out on his feet! The referee is right there!`, c => `${c.d} is just trying to survive now — he's holding on for dear life.`, c => `${c.d} is in trouble — he needs to survive.`, c => `${c.d} is badly hurt. Can he hang on?`, c => `${c.d}'s legs aren't under him!`],
    worn: [c => `${c.d}'s face is starting to show the damage.`, c => `${c.d} is taking real damage here.`, c => `The accumulation is showing on ${c.d}.`],
    gas: [c => `${c.d} is leaning on him — he's tired, no question.`, c => `Look at ${c.d}'s shoulders. He's exhausted.`, c => `${c.d}'s hands are dropping — he's slowing down.`, c => `${c.d} breathing through his mouth. The gas tank is running low.`],
    cut: [c => `The blood is pouring down into ${c.d}'s eye.`, c => `That's a nasty gash on ${c.d}. The cutman will be busy.`, c => `There's blood! ${c.d} is cut.`, c => `That cut on ${c.d} is getting worse — the doctor may need a look.`],
    fill: [c => `Feints and footwork. Both men respecting each other here.`, c => `${c.lead} is controlling the centre of the cage.`, c => `Lot of fight left in this one.`, c => `${c.A} ${c.s0}–${c.s1} ${c.B} in significant strikes.`, c => `${c.lead} is out-landing his man right now.`, c => `Tactical phase. Both men looking for an opening.`, c => `${c.A} with ${c.tdA} takedown${c.tdA === 1 ? '' : 's'}, ${c.B} with ${c.tdB}.`],
    bell: [c => `Saved by the bell? ${c.lead ? c.lead + ' will be happier with that round.' : 'Very hard round to score.'}`, c => `There's the bell! ${c.lead ? c.lead + "'s round, I think." : 'Close round.'}`, c => `End of round ${c.r}. ${c.lead ? 'Clear edge to ' + c.lead + '.' : 'Could go either way.'}`],
    hx: [],
    stall: [c => `The crowd is getting restless — boos ringing out. ${c.a} has to do something with this position.`, c => `Referee warns them to work. ${c.a} is just lying on him.`, c => `${c.a} is happy to ride out the clock here. The fans aren't.`],
    late: [c => `Under a minute left in the round! ${c.trail ? c.trail + ' needs something big.' : 'Every exchange counts now.'}`, c => `Final minute — ${c.trail ? c.trail + ' is behind in this round and he knows it.' : 'this round is up for grabs.'}`, c => `Sixty seconds to go! ${c.lead ? c.lead + ' just needs to see this out.' : 'Big finish needed!'}`],
    lateF: [c => `Final round, final minute! ${c.trail ? c.trail + ' has to go for broke!' : 'Leave it all in there, boys!'}`, c => `This is it — last minute of the fight! ${c.trail ? 'If ' + c.trail + " doesn't finish it, he loses." : 'Too close to call!'}`],
    towel: [c => `The towel comes in! ${c.d}'s corner has seen enough — the right call to protect their fighter.`, c => `That's a tough decision from ${c.d}'s corner, but you have to respect it. ${c.a} gets the win.`],
    finish: [c => `GOOD NIGHT! ${c.a} finishes it in style and the place goes absolutely wild!`, c => `That's how you end a fight! ${c.a} is the winner!`, c => `IT'S ALL OVER! ${c.a} with a statement finish!`, c => `Unbelievable! ${c.a} gets it done!`],
  };
  { const M = {
    open: [c => `The ref brings them together. ${c.A} won't touch gloves — interesting.`, c => `Walkouts done, nerves gone. Time to fight.`, c => `${c.A} bouncing on his toes, ${c.B} stone-faced. Very different energy in there.`],
    rnd: [c => `Round ${c.r}. Water's in, Vaseline's on, coaches have said their piece.`, c => `Round ${c.r} underway — ${c.tired} is breathing through his mouth already.`],
    kd: [c => `DOWN GOES ${String(c.d).toUpperCase()}! Where did that come from?!`, c => `${c.a} with the drop! ${c.d}'s legs have gone to jelly!`, c => `Flash knockdown! ${c.d} pops right back up but he felt that.`],
    crit: [c => `Big ${c.k.toLowerCase()} lands! ${c.d}'s mouthpiece nearly came out.`, c => `${c.d}'s head snapped back on that one.`, c => `Thudding ${c.k.toLowerCase()} from ${c.a}. Heavy, heavy hands.`],
    body: [c => `${c.d} drops his elbows — that body shot hurt more than he's showing.`, c => `${c.a} goes downstairs again. Smart fighting.`],
    leg: [c => `${c.a} chopping that lead leg like he's felling a tree.`, c => `Checked! ${c.d} sees the kick coming and lifts the shin.`, c => `${c.d} wobbles on the landing — that leg is getting heavy.`],
    land: [c => `Double jab, right hand — textbook from ${c.a}.`, c => `${c.a} slips one and comes back with interest.`, c => `${c.a} is landing the cleaner work in these exchanges.`, c => `Nice feint, nice shot — ${c.a} is thinking in there.`, c => `${c.d} is a step behind right now.`],
    clinchK: [c => `Thai plum from ${c.a} — knees coming up the middle!`, c => `Elbow on the break! ${c.a} sneaks it in.`],
    tdok: [c => `Blast double from ${c.a}! Clean as you like.`, c => `${c.a} catches the kick and puts him down!`, c => `Body lock, trip, and ${c.d} is on his back.`],
    tdno: [c => `${c.d} sprawls hard and makes ${c.a} pay for that shot.`, c => `Great underhook from ${c.d} — that takedown is going nowhere.`, c => `${c.a} gets in deep but ${c.d} balances on one leg and fights it off.`],
    gnp: [c => `${c.a} is raining down short punches — the ref is taking a long look.`, c => `Hammerfists from ${c.a}! ${c.d} has to move!`, c => `${c.a} postures and drops a big right hand.`],
    sub: [c => `${c.a} isolating the arm — this is dangerous for ${c.d}!`, c => `${c.a} climbs to a high guard, looking for the ${c.sub}.`, c => `${c.d} defends the ${c.sub} with both hands — smart, patient defence.`],
    ctrl: [c => `${c.a} kills the space and settles into ${GPN[c.gp] || 'top position'}.`, c => `Shoulder pressure from ${c.a} — ${c.d} can barely breathe under that.`, c => `${c.d} is framing, trying to rebuild guard, but ${c.a} keeps passing.`],
    clinch: [c => `Collar tie, wrist control — they're fighting for every inch on the fence.`, c => `${c.a} switches to an underhook and turns him into the cage.`],
    up: [c => `${c.d} can't hold him — ${c.a} wall-walks back to his feet.`, c => `Technical stand-up from ${c.a}. Textbook.`],
    hurt: [c => `${c.d} is covering up — he's in real danger here!`, c => `${c.d} is wobbled and backing to the fence!`],
    gas: [c => `${c.d}'s mouth is wide open. The tank is running low.`, c => `${c.d} is slowing down — his punches have no snap left.`],
    fill: [c => `Neither man wants to make the first mistake.`, c => `Ring generalship from ${c.lead} — he's cutting the cage off nicely.`, c => `Corners shouting instructions. Too much respect in there right now.`, c => `Lots of feints, not much landing. Chess match.`],
    bell: [c => `Bell goes. ${c.lead ? c.lead + ' edges that, for me.' : "Coin flip of a round."}`, c => `End of the round. ${c.lead ? c.lead + ' did the cleaner work.' : 'Hard to split them.'}`],
    finish: [c => `OVER! ${c.a} gets the stoppage and climbs the cage!`, c => `What a finish! ${c.a} just made a lot of people sit up and take notice!`, c => `${c.a} gets it done! Pure class.`],
  }; for (const k in M) if (T[k]) T[k].push(...M[k]); }
  function histLines(A, B) {
    const out = [], fn = F => F.first + ' ' + F.last, H = F => (F.hist || []).filter(h => /^[WLD]$/.test(h.res));
    const strk = (h, r) => { let n = 0; for (const x of h) { if (x.res === r) n++; else break; } return n; };
    for (const [F, O] of [[A, B], [B, A]]) {
      const h = H(F), w = strk(h, 'W'), l = strk(h, 'L'), ko = h.filter(x => x.res === 'W' && /KO/.test(x.how || '')).length, sb = h.filter(x => x.res === 'W' && /Sub|choke|lock|bar|triangle|guillotine/i.test(x.how || '')).length;
      if (!h.length) out.push(`This is ${fn(F)}'s debut — nobody knows how he handles the bright lights.`);
      if (w >= 3) out.push(`${F.last} comes in riding a ${w}-fight win streak. Confidence is sky high.`);
      if (l >= 2) out.push(`${F.last} has dropped his last ${l}. Another loss and his career is in real trouble.`);
      if (ko >= 3) out.push(`${F.last} has ${ko} knockouts on his record — ${O.last} cannot afford to get careless.`);
      if (sb >= 2) out.push(`${F.last} has ${sb} submission wins. If this hits the mat, ${O.last} is in his world.`);
      const pm = (F.hist || []).find(x => x.opp === fn(O)); if (pm) out.push(`These two have met before — ${F.last} ${pm.res === 'W' ? 'won' : pm.res === 'L' ? 'lost' : 'drew'} that one by ${pm.how}. ${pm.res === 'L' ? 'Revenge on his mind tonight.' : ''}`);
      if (F.rival === O.id) out.push(`There is real bad blood here. ${F.last} has been calling ${O.last} out for months.`);
      if (F.nick) out.push(`They call him "${F.nick}" — let's see if he lives up to it.`);
    }
    try { if (typeof divRankTxt === 'function') { const ra = divRankTxt(A), rb = divRankTxt(B); if (ra !== 'UR' && rb !== 'UR') out.push(`In the rankings, ${A.last} comes in ${ra === 'Champion' ? 'as champion' : 'at ' + ra} and ${B.last} ${rb === 'Champion' ? 'is the champion' : 'at ' + rb}. A win here moves the ladder.`); } } catch (e) { }
    try { if (A.fight && A.fight.ppv) out.push(`This one's on pay-per-view tonight — a lot of people paid to see ${A.last}.`); } catch (e) { }
    for (const F of [A, B]) { if ((F.belts || []).length) out.push(`${F.last} carries ${F.belts.length > 1 ? F.belts.length + ' belts' : 'a belt'} into this cage — everyone wants a piece of him.`); if (F.traits && F.traits.includes && F.traits.includes('glassJaw')) out.push(`Questions about ${F.last}'s chin — he's been hurt before.`); if (F.traits && F.traits.includes && F.traits.includes('gasTank')) out.push(`${F.last} has a famous gas tank. If this goes long, it favours him.`); }
    if (A.c && B.c && A.c !== B.c) out.push(`${A.c} versus ${B.c} — both sets of fans making themselves heard.`);
    const ag = (typeof age === 'function' ? age(A) - age(B) : 0); if (Math.abs(ag) >= 7) out.push(`Big age gap tonight — ${ag > 0 ? A.last : B.last} is the veteran, ${ag > 0 ? B.last : A.last} the young gun.`);
    return out.sort(() => R() - .5);
  }
  function sayRaw(txt) { if (!S || !txt) return; S.sayT = performance.now(); const el = q('#bclt .an'); if (el) { el.innerHTML = `<span>ANALYST</span>${E(txt)}`; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); } const cl = q('#cmtl'); if (cl) { const d = document.createElement('div'); d.className = 'an'; d.textContent = '🎙 ' + txt; cl.prepend(d); } }
  function say(key, c, imp) {
    if (!S) return; const now = performance.now();
    if (!imp && now - S.sayT < 4500) return;
    const L = T[key]; if (!L) return;
    const opts = L.map((_, i) => i).filter(i => !S.used.includes(key + i)); const i = opts.length ? pk(opts) : pk(L.map((_, i) => i));
    S.used.push(key + i); if (S.used.length > 14) S.used.shift();
    let txt; try { txt = L[i](c); } catch (e) { return; }
    S.sayT = now; const el = q('#bclt .an'); if (el) { el.innerHTML = `<span>ANALYST</span>${E(txt)}`; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); } { const cl = q('#cmtl'); if (cl) { const d = document.createElement('div'); d.className = 'an'; d.textContent = '🎙 ' + txt; cl.prepend(d); } }
  }
  const ctxOf = e => { const a = e.a ?? 0, N = S.N; return { a: N[a], d: N[1 - a], A: N[0], B: N[1], k: KIND[e.kind] || 'shot', gp: e.gp, sub: e.sub || 'submission', td: S.m.tot[a].td, tdn: S.m.tot[a].td, ctl: ctl(S.m.tot[a]) }; };

  function onEv(e) {
    const m = S.m, a = e.a ?? 0, d = 1 - a, c = ctxOf(e);
    const mo = e.mo ?? 0;
    if (e.k === 'round') { S.rStart = cl(m.tot); S.r = e.r;
      const pl = S.opt.plans || [], tA = m.tot[0], tB = m.tot[1];
      if (e.r === 1) { const W = /wrestle|grapple/.test(pl[0]) && !/wrestle|grapple/.test(pl[1]) ? [0, 1] : /wrestle|grapple/.test(pl[1]) && !/wrestle|grapple/.test(pl[0]) ? [1, 0] : null;
        if (W) say('openWr', { W: S.N[W[0]], S: S.N[W[1]] }, 1); else say('open', { A: S.N[0], B: S.N[1], pa: pl[0], pb: pl[1], fav: S.N[S.odds[2] >= .5 ? 0 : 1], reach: Math.abs(S.A.reach - S.B.reach) + '"' }, 1);
        if (S.hx.length) setTimeout(() => S && sayRaw(S.hx[S.hxU++]), 3500);
      }
      else if (e.r >= 4) say('champ', { r: e.r }, 1);
      else { const rs = m.roundStats[e.r - 2] || [], w0 = rs.filter(x => x[0] > x[1]).length; say('rnd', { r: e.r, lead: rs.length ? S.N[w0 >= 2 ? 0 : 1] : '', tired: S.N[e.st[0] < e.st[1] ? 0 : 1] }, 1); }
      return; }
    if (e.k === 'bell') { const rs = m.roundStats[e.r - 1] || [], w0 = rs.filter(x => x[0] > x[1]).length; say('bell', { r: e.r, lead: rs.length ? S.N[w0 >= 2 ? 0 : 1] : '' }, 1); roundCard(e); return; }
    if (e.k === 'ko' || (e.k === 'sub' && e.ok)) { say(e.kind === 'towel' ? 'towel' : 'finish', c, 1); return; }
    if (e.k === 'end') return;
    if (/^0:/.test(e.tm || '') && e.tm !== '0:00' && !S.flag['late' + e.r]) { S.flag['late' + e.r] = 1; const rr = m.roundStats.length >= e.r ? null : null, sc0 = (S.rStart ? m.tot[0].ss - S.rStart[0].ss : 0) - (S.rStart ? m.tot[1].ss - S.rStart[1].ss : 0); const lead = sc0 > 3 ? S.N[0] : sc0 < -3 ? S.N[1] : '', trail = sc0 > 3 ? S.N[1] : sc0 < -3 ? S.N[0] : ''; return say(e.r >= (S.opt.rounds || 3) ? 'lateF' : 'late', { lead, trail }, 1); }
    // state-driven lines first (damage, momentum, cuts, gas)
    for (let i = 0; i < 2; i++) {
      const cc = { d: S.N[i], a: S.N[1 - i] };
      if (e.hp[i] < 30 && !S.flag['h30' + i]) { S.flag['h30' + i] = 1; S.flag['h55' + i] = 1; return say('hurt', cc, 1); }
      if (e.hp[i] < 55 && !S.flag['h55' + i]) { S.flag['h55' + i] = 1; return say('worn', cc, 1); }
      if (e.cuts && e.cuts[i] > (S.cuts[i] || 0)) { S.cuts[i] = e.cuts[i]; return say('cut', cc, 1); }
      if (e.st[i] < 32 && !S.flag['g' + i + S.r]) { S.flag['g' + i + S.r] = 1; return say('gas', cc); }
    }
    if ((S.mo > 25 && mo < -15) || (S.mo < -25 && mo > 15)) { S.mo = mo; return say('mswing', { a: S.N[mo > 0 ? 0 : 1] }, 1); }
    S.mo = Math.abs(mo) > 25 ? mo : S.mo * .9 + mo * .1;
    if (e.k === 'strike' && e.land) { if (e.kd) return say('kd', c, 1); if (e.crit) return say('crit', c, 1); if (e.cl) return say('clinchK', c); if (e.kind === 'body' || e.kind === 'sbk') return say('body', c); if (e.kind === 'leg') return say('leg', c); if ((e.dmg || 0) > 7) return say('land', c); }
    if (e.k === 'td') return say(e.ok ? 'tdok' : 'tdno', e.ok ? c : { a: S.N[a], d: S.N[d] }, e.ok);
    if (e.k === 'gnp' && e.land) return say('gnp', c);
    if (e.k === 'sub') return say('sub', c, 1);
    if (e.k === 'ctrl') { S.gc = (S.gc || 0) + 1; if (S.gc >= 4 && !S.flag['st' + S.r]) { S.flag['st' + S.r] = 1; return say('stall', c); } } else if (e.k === 'gnp' || e.k === 'up' || e.k === 'sub' || e.k === 'strike') S.gc = 0;
    if (e.k === 'ctrl' && e.gp !== S.gp) { S.gp = e.gp; return say('ctrl', c); }
    if (e.k === 'clinch') return say('clinch', c);
    if (e.k === 'up') return say('up', c);
    if (performance.now() - S.sayT > 11000 && S.hxU < S.hx.length && R() < .5) return sayRaw(S.hx[S.hxU++]);
    if (performance.now() - S.sayT > 11000) { const t = m.tot; say('fill', { A: S.N[0], B: S.N[1], s0: t[0].ss, s1: t[1].ss, lead: S.N[t[0].ss >= t[1].ss ? 0 : 1], tdA: t[0].td, tdB: t[1].td }); }
  }

  // ---------- live overlay ----------
  function start(L, v) {
    const fs = q('#fs'); if (!fs) return;
    const A = L.A, B = L.B, fi = A.fight || {}, p = (typeof promoById === 'function' && promoById(fi.pid)) || { n: 'Fight Night' };
    S = { L, v, m: L.m, A, B, opt: L.opt, p, N: [A.last, B.last], title: !!(L.opt.title || fi.title), def: !!fi.defense, hold: false, used: [], sayT: 0, flag: {}, cuts: [0, 0], mo: 0, gp: '', r: 1, rStart: cl(L.m.tot), odds: odds(A, B), tape: false, post: false };
    fs.classList.add('bc'); if (S.title) fs.classList.add('bc-title');
    try { S.hx = histLines(A, B); } catch (e) { S.hx = []; } S.hxU = 0;
    const hud = q('.fhud', fs);
    if (hud) {
      hud.insertAdjacentHTML('beforeend', `<div class="bcbug"><div class="bcnet">${NET}</div><div class="bcclk"><b id="bcr">R1</b><span id="bct">5:00</span><i>/${L.opt.rounds || 3}</i></div><div class="bcmom"><u id="bcm"></u></div></div>`);
      const sides = [hud.firstElementChild, q('.r', hud)];
      sides.forEach((s, i) => s && s.insertAdjacentHTML('beforeend', `<div class="bcst" id="bcst${i}"></div>`));
    }
    fs.insertAdjacentHTML('beforeend', `<div id="bclt"><div class="pb"></div><div class="an"></div><em>${NET}</em></div>`);
    const pbp = q('#pbp', fs);
    const mir = () => { const f = pbp && pbp.firstElementChild, el = q('#bclt .pb'); if (f && el && el.textContent !== f.textContent) { el.textContent = f.textContent; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); } };
    if (pbp) { new MutationObserver(mir).observe(pbp, { childList: true, subtree: true, characterData: true }); mir(); }
    // intro tale of the tape: replace the stock card, and guarantee it is seen once even if the intro is skipped
    const obs = new MutationObserver(() => {
      if (!S || S.v !== v) return obs.disconnect();
      const ti = q('#intro .tott', fs); if (ti && !S.tape) tape();
      if (!q('#intro', fs)) { S.tape = true; const o = q('.bctape', fs) || q('.bctape'); if (o && !S.post) o.click(); } // intro skipped: the screen before the fight already showed it
      const af = q('#after .result', fs); if (af && !S.post) { S.post = true; S.hold = false; setTimeout(() => S && post(L, L.res, fs), 50); }
    });
    obs.observe(fs, { childList: true, subtree: true });
    const iv = setInterval(() => {
      if (!S || S.v !== v || !q('#fs #fightc')) { clearInterval(iv); if (S && S.v === v) S = null; return; }
      const ck = q('#clk'); const mm = ck && /R(\d+)\s+(\S+)/.exec(ck.textContent);
      if (mm) { q('#bcr').textContent = 'R' + mm[1]; q('#bct').textContent = mm[2]; }
      const mo = S.m.mo || 0, w = Math.min(50, Math.abs(mo) / 2), bm = q('#bcm');
      if (bm) { bm.style.width = w + '%'; bm.style.left = mo > 0 ? (50 - w) + '%' : '50%'; bm.className = mo > 0 ? 'r' : 'b'; }
      const t = S.m.tot;
      for (let i = 0; i < 2; i++) { const el = q('#bcst' + i); if (el) el.innerHTML = `<span>SIG <b>${t[i].ss}</b></span><span>TD <b>${t[i].td}</b></span><span>CTRL <b>${ctl(t[i])}</b></span>`; }
    }, 300);
  }

  function tape() {
    if (!S || S.tape) return; S.tape = true; S.hold = true;
    const A = S.A, B = S.B, o = S.odds, pid = (A.fight || {}).pid, pl = S.opt.plans || [];
    const row = (l, a, b, hi) => `<tr><td class="${hi === 0 ? 'hi' : ''}">${a}</td><th>${l}</th><td class="${hi === 1 ? 'hi' : ''}">${b}</td></tr>`;
    const cm = (a, b) => a > b ? 0 : b > a ? 1 : -1;
    const head = S.title ? `<div class="bctitle">${BELT}<div><small>${E(S.p.n)}</small><b>${E(wcN(A))} ${S.def ? 'Title Defence' : 'Championship'}</b></div>${BELT}</div>` : `<div class="bchead"><small>${E(S.p.n)}</small><b>${E(wcN(A))} bout · ${S.opt.rounds || 3} rounds</b></div>`;
    const c = card('bctape', `${head}<div class="bcgrid"><div class="bcside a"><div class="bcpf"></div><div class="nm"><small>${E(A.first)}</small>${E(A.last)}</div><div class="rk">${(t => t === 'CHAMPION' ? '<b style="color:#f5c04a">C · CHAMPION</b>' : t)(rankTxt(A, pid))}</div></div>
      <table>${row('Record', rec2(A), rec2(B))}${row('Age', age(A), age(B), cm(age(B), age(A)))}${row('Height', ft(A.h), ft(B.h), cm(A.h, B.h))}${row('Reach', A.reach + '"', B.reach + '"', cm(A.reach, B.reach))}${row('Style', E(PLN[pl[0]] || '—'), E(PLN[pl[1]] || '—'))}${row('Stance', E(A.stance || '—'), E(B.stance || '—'))}${row('Odds', o[0], o[1], o[2] >= .5 ? 0 : 1)}</table>
      <div class="bcside b"><div class="bcpf"></div><div class="nm"><small>${E(B.first)}</small>${E(B.last)}</div><div class="rk">${(t => t === 'CHAMPION' ? '<b style="color:#f5c04a">C · CHAMPION</b>' : t)(rankTxt(B, pid))}</div></div></div><div class="bcfoot">${NET} · TALE OF THE TAPE<span>Tap to continue ›</span></div>`, 11000, () => { if (!S) return; S.hold = false; if (S.v && !q('#intro')) S.v.banner = { t: 'FIGHT!', life: 1.2 }; });
    if (!c) { S.hold = false; return; }
    q('.bcside.a .bcpf', c.d).appendChild(portrait(A)); q('.bcside.b .bcpf', c.d).appendChild(portrait(B, 1));
  }

  function roundCard(e) {
    const m = S.m, t = m.tot, s = S.rStart || cl(t), D = [0, 1].map(i => { const o = {}; for (const k in t[i]) o[k] = t[i][k] - (s[i][k] || 0); return o; });
    const rs = m.roundStats[e.r - 1] || [], w0 = rs.filter(x => x[0] > x[1]).length, w = rs.length ? (w0 >= 2 ? 0 : 1) : -1;
    const sc = rs.length ? (rs.find(x => (x[0] > x[1]) === (w === 0)) || rs[0]) : null;
    const pc = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
    S.hold = true; q('#fs').classList.add('bc-rc');
    card('bcround', `<div class="bchead"><small>${NET}</small><b>End of Round ${e.r}</b></div>
      <div class="bcnames"><span class="a">${E(S.N[0])}</span><span>ROUND ${e.r} STATS</span><span class="b">${E(S.N[1])}</span></div>
      ${bar('Sig. strikes', D[0].ss, D[1].ss)}${bar('Sig. accuracy', D[0].sa ? D[0].ss / D[0].sa : 0, D[1].sa ? D[1].ss / D[1].sa : 0, pc(D[0].ss, D[0].sa), pc(D[1].ss, D[1].sa))}${bar('Takedowns', D[0].td, D[1].td, `${D[0].td}/${D[0].tda}`, `${D[1].td}/${D[1].tda}`)}${bar('Knockdowns', D[0].kd, D[1].kd)}${bar('Control', D[0].ctl, D[1].ctl, ctl(D[0]), ctl(D[1]))}
      ${sc ? `<div class="bcverd ${w ? 'b' : 'a'}">Broadcast scorecard <b>${Math.max(...sc)}–${Math.min(...sc)} ${E(S.N[w])}</b></div>` : ''}<div class="bcfoot"><span>Tap to continue ›</span></div>`, 6500, () => { if (S) S.hold = false; const f = q('#fs'); f && f.classList.remove('bc-rc'); });
  }

  // ---------- post fight ----------
  function moments(res, N) {
    const out = [];
    for (const e of res.ev || []) {
      const a = e.a ?? 0, t = `R${e.r} ${left2el(e.tm)}`;
      if (e.k === 'strike' && e.land && e.kd) out.push([5, t, `${N[a]} scores a knockdown (${(KIND[e.kind] || 'strike').toLowerCase()})`, a]);
      else if (e.k === 'strike' && e.land && e.crit) out.push([3, t, `${N[a]} lands a big ${(KIND[e.kind] || 'strike').toLowerCase()}`, a]);
      else if (e.k === 'td' && e.ok) out.push([2, t, `${N[a]} takedown${e.cl ? ' from the clinch' : ''}`, a]);
      else if (e.k === 'sub' && !e.ok) out.push([3, t, `${N[a]} threatens a ${e.sub}`, a]);
      else if (e.k === 'ko' || (e.k === 'sub' && e.ok)) out.push([9, t, e.k === 'sub' ? `${N[a]} finishes with ${aN(e.sub)}` : `${N[a]} finishes it — ${(KIND[e.kind] || 'strikes').toLowerCase()}`, a]);
      else if (e.k === 'ctrl' && (e.gp === 'mount' || e.gp === 'back')) out.push([2, t, `${N[a]} takes ${GPN[e.gp]}`, a]);
    }
    const top = out.map((x, i) => [...x, i]).sort((x, y) => y[0] - x[0] || x[4] - y[4]).slice(0, 5).sort((x, y) => x[4] - y[4]);
    return top;
  }
  function rating(res, i) {
    const t = res.tot[i], o = res.tot[1 - i], won = res.winner === i, fin = won && res.method !== 'Decision';
    let r = 4.6 + (t.ss - o.ss) * .045 + t.kd * 1.1 + t.td * .35 + t.ctl * .03 + t.sub * .25 + (t.sa ? (t.ss / t.sa - .42) * 4 : 0) - (100 - (res.hp ? res.hp[i] : 50)) / 70;
    if (won) r += 1.4; if (fin) r += 1.2 + (4 - Math.min(3, res.round)) * .3; if (res.winner === 1 - i && res.method !== 'Decision') r -= .8;
    r = Math.max(2, Math.min(10, r)); return Math.round(r * 10) / 10;
  }
  const grade = r => r >= 9 ? 'ELITE' : r >= 8 ? 'EXCELLENT' : r >= 6.5 ? 'SOLID' : r >= 5 ? 'AVERAGE' : 'POOR';
  function post(L, res, host, quick) {
    if (!res || !host) return;
    const N = [L.A.last, L.B.last], F = [L.A, L.B], W = res.winner, fs = host;
    if (!q('#bc', fs)) fs.insertAdjacentHTML('beforeend', '<div id="bc"></div>');
    fs.classList.add('bc-post');
    const done = () => { fs.classList.remove('bc-post'); fs.classList.add('bc-done'); const b = q('#bc', fs); if (b) b.innerHTML = ''; };
    const pages = [];
    if (res.method === 'Decision' && res.rs && res.rs.length) {
      const JN = ['M. Okafor', 'L. Brandt', 'S. Varga'], nr = res.rs.length;
      pages.push(`<div class="bchead ${W < 0 ? '' : W ? 'b' : 'a'}"><small>${NET} · OFFICIAL SCORECARDS</small><b>${W < 0 ? 'Draw' : E(res.dec || '') + ' Decision'}</b></div>
        <table class="bcjt"><tr><th></th>${res.rs.map((_, r) => `<th>R${r + 1}</th>`).join('')}<th>TOTAL</th></tr>
        ${[0, 1, 2].map(j => { const c = res.cards[j]; return `<tr><td class="jn">${JN[j]}</td>${res.rs.map(r => `<td><i class="${r[j][0] > r[j][1] ? 'a' : 'b'}">${r[j][0]}–${r[j][1]}</i></td>`).join('')}<td class="tot ${c[0] > c[1] ? 'a' : c[1] > c[0] ? 'b' : ''}">${c[0]}–${c[1]}</td></tr>`; }).join('')}</table>
        <div class="bcjk"><span class="a">${E(N[0])}</span> first · <span class="b">${E(N[1])}</span> second${W >= 0 ? ` · Winner: <b class="${W ? 'b' : 'a'}">${E(F[W].first + ' ' + F[W].last)}</b>` : ''}</div>`);
    } else if (W >= 0) {
      const fe = (res.ev || []).slice().reverse().find(e => e.k === 'ko' || (e.k === 'sub' && e.ok)) || {};
      const big = res.method === 'Submission' ? 'SUBMISSION' : res.method;
      const how = fe.k === 'sub' ? fe.sub : fe.kind === 'cut' ? 'Doctor stoppage' : KIND[fe.kind] ? KIND[fe.kind] + (res.method === 'TKO' && fe.kind !== 'gnp' ? ' & follow-up' : '') : '';
      pages.push(`<div class="bcstop ${W ? 'b' : 'a'}"><small>${NET} · OFFICIAL RESULT</small><div class="big">${big}</div><div class="who">${E(F[W].first)} <b>${E(F[W].last)}</b></div><div class="how">${E(how)}</div><div class="rt"><span>ROUND <b>${res.round}</b></span><span>TIME <b>${fe.kind === 'cut' && res.time === '0:00' ? 'B/R' : res.time}</b></span></div>${L.opt.title && W >= 0 ? `<div class="nc">${BELT}<b>${beltTxt(L.A, W)} CHAMPION</b></div>` : ''}</div>`);
    }
    const t = res.tot, pc = (a, b) => b ? Math.round(a / b * 100) + '%' : '—', mo = moments(res, N), rt = [rating(res, 0), rating(res, 1)];
    pages.push(`<div class="bchead"><small>${NET} · POST-FIGHT ANALYSIS</small><b>${E(N[0])} vs ${E(N[1])}</b></div><div class="bcan">
      <div class="col"><div class="bcnames"><span class="a">${E(N[0])}</span><span>FIGHT STATS</span><span class="b">${E(N[1])}</span></div>
      ${bar('Sig. strikes', t[0].ss, t[1].ss)}${bar('Accuracy', t[0].sa ? t[0].ss / t[0].sa : 0, t[1].sa ? t[1].ss / t[1].sa : 0, pc(t[0].ss, t[0].sa), pc(t[1].ss, t[1].sa))}${bar('Takedowns', t[0].td, t[1].td, `${t[0].td}/${t[0].tda}`, `${t[1].td}/${t[1].tda}`)}${bar('Knockdowns', t[0].kd, t[1].kd)}${bar('Control', t[0].ctl, t[1].ctl, ctl(t[0]), ctl(t[1]))}${bar('Sub attempts', t[0].sub, t[1].sub)}</div>
      <div class="col"><h4>Key moments</h4><ol class="bcmo">${mo.length ? mo.map(x => `<li class="${x[3] ? 'b' : 'a'}"><em>${x[1]}</em>${E(x[2])}</li>`).join('') : '<li>A tactical, low-event contest.</li>'}</ol>
      <h4>Performance rating</h4><div class="bcrt">${[0, 1].map(i => `<div class="${i ? 'b' : 'a'}"><span>${E(N[i])}</span><b>${rt[i].toFixed(1)}</b><small>${grade(rt[i])}</small></div>`).join('')}</div></div></div>`);
    let k = 0;
    const show = () => {
      if (k >= pages.length) return done();
      const last2 = k === pages.length - 1;
      const c = card('bcpost' + (S && S.title || L.opt.title ? ' gold' : ''), pages[k] + `<div class="bcfoot"><span>${last2 ? (quick ? 'Close ›' : 'Continue to results ›') : 'Next ›'}</span><button class="sm bcskip">Skip</button></div>`, 0, () => { k++; setTimeout(show, 120); });
      if (!c) return done();
      q('.bcskip', c.d).onclick = ev => { ev.stopPropagation(); k = pages.length; c.close(); };
    };
    const L0 = q('#bc', fs); if (L0 !== layer()) { /* quick-result modal (#fs.rscr) */ }
    show();
  }
  window.BC = { post: (res) => last && post(last, res || last.res, q('#fs'), true), get state() { return S; }, get last() { return last; }, _round: e => S && roundCard(e) };
})();
