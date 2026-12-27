// juniors.js: raising a junior, 12 to 15. The younger he starts, the more he can become: better odds of real talent, a loyal heart and
// faster learning for life. A plan for every year, school, a mentor, a boy he keeps meeting in finals, a report that gets clearer on every
// birthday, and one thing he takes with him at 16.
window.JUN = (() => {
  const E = s => UIH.esc(String(s)), pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, $q = s => document.querySelector(s), kid = f => !!f && f.level === 'youth';
  const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }, both = (f, k, n) => { f.pot[k] = clamp(f.pot[k] + n, 5, 97); f.a[k] = Math.min(97, f.a[k] + n); };
  const up = (f, k, n) => { const m = canReach(f, k); if (f.a[k] < m) f.a[k] = Math.min(m, f.a[k] + n); }, banner = (...a) => { if (window.HOOK) HOOK.banner(...a); };

  // ---------- what starting young gives him ----------
  const EARLY = { 12: [4, .18, 'Four years as a junior. The best odds of real talent, learns 2% faster for life, very loyal.'], 13: [3, .13, 'Three years as a junior. Good odds of real talent, learns 1.5% faster for life, loyal.'], 14: [2, .08, 'Two years as a junior. Slightly better odds, learns 1% faster for life.'], 15: [1, .05, 'One year as a junior. Learns half a percent faster for life.'] };
  const start = (f, a, late, made = true) => { // called once, when he joins
    const z = EARLY[a], j = YOUTH.J(f); j.sch = 60; j.a0 = a; if (!z) return; const n = z[0]; f.lrn = 1 + n * .005; f.home = a; f.bond = Math.max(f.bond || 0, 57 + n * 7);
    if (made) { const gem = R() < z[1], g = n * (late ? 1.3 : .8) + (gem ? (late ? 8 : 5) : 0); for (const [k] of ATTRS) f.pot[k] = clamp(Math.round(f.pot[k] + g + gauss() * 1.5), 20, 97); f.talent = Math.min(1, (f.talent || .5) + n * .012 + (gem ? .06 : 0)); if (R() < .08 * n) f.pers = 'loyal'; }
    ask(f);
  };
  const J = f => { const j = YOUTH.J(f); if (j.sch == null) start(f, clamp(age(f), 12, 15), 0, false); return j; }; // signed from scouting, or from an older save
  const ask = f => { const j = YOUTH.J(f); j.pa = null; if (window.INBOX && !(G.box || []).some(m => m.e.type === 'jplan' && m.e.fid === f.id)) INBOX.put({ type: 'jplan', fid: f.id }); };

  // ---------- a plan for the year ----------
  const PL = {
    craft: ['📘', 'Learn the craft', 'Better defence and a cooler head. Nothing suffers', { def: 2, iq: 2 }],
    play: ['🤸', 'Play every sport', 'Quicker, fitter and happy. He stays fresh', { spd: 2, car: 2 }],
    hard: ['🔥', 'Train like the adults', 'Learns 15% faster. Tired, moody, and school suffers', { str: 1, wre: 1, grp: 1 }],
    comp: ['🏅', 'Compete every month', 'Twice the junior events, and a name by 16. A bit tiring', { str: 1.5, iq: 1 }],
    book: ['📚', 'School comes first', 'Learns 5% slower. Clever, and his family trusts you', { iq: 3 }],
  };
  const ORDER = ['craft', 'play', 'hard', 'comp', 'book'], plan = f => PL[J(f).pl] ? J(f).pl : 'craft';
  const learn = f => (f.lrn || 1) * (kid(f) ? { hard: 1.15, book: .95 }[plan(f)] || 1 : 1), events = f => ({ comp: 2, book: .6 }[plan(f)] || 1);
  const mentor = f => { const m = J(f).men && G.fighters.find(x => x.id === J(f).men && !kid(x)); if (!m && J(f).men) J(f).men = null; return m || null; };
  const best = f => ATTRS.map(([k, n]) => [f.a[k], k, n]).sort((a, b) => b[0] - a[0]), busy = m => G.fighters.filter(x => kid(x) && J(x).men === m.id).length;
  function week(f) {
    const j = J(f), p = plan(f); j.pw = (j.pw || 0) + 1; j.sch = clamp(j.sch + (55 - j.sch) * .004 + ({ hard: -.42, comp: -.22, book: .5, play: -.05 }[p] || 0), 0, 100);
    if (!f.inj) { if (p === 'craft') { up(f, 'def', .05); up(f, 'iq', .05); } else if (p === 'play') { up(f, 'spd', .05); up(f, 'car', .05); f.morale = clamp(f.morale + .3, 0, 100); f.fatigue = Math.max(0, f.fatigue - 1.5); } else if (p === 'hard') { f.fatigue = clamp(f.fatigue + 2, 0, 100); f.morale = clamp(f.morale - .4, 0, 100); } else if (p === 'comp') f.fatigue = clamp(f.fatigue + 1, 0, 100); else up(f, 'iq', .05); }
    const m = mentor(f); if (m && !f.inj && !m.inj) { for (const b of best(m).slice(0, 2)) up(f, b[1], .045); f.bond = clamp((f.bond || 55) + .08, 0, 100); if (m.morale < 78) m.morale += .15; }
    if (j.sch < 20 && !f.inj) { f.inj = { n: 'Kept at home for school', wk: 4 }; j.sch = 36; log(`📕 ${fname(f)}'s parents have seen his marks. No gym for four weeks.`, 'bad'); banner('📕', `${f.last} is kept at home`, 'Bad marks. No gym for four weeks'); }
  }
  { const _tw = trainWeek; trainWeek = function (f) { const out = _tw.apply(this, arguments); try { if (kid(f)) week(f); } catch (e) { console.error('juniors', e); } return out; }; }

  // ---------- the boy he keeps meeting ----------
  function met(f, op, p) { if (!op || p > 2) return; const j = J(f); if (!j.rv && (p === 2 || R() < .5)) { j.rv = { id: op.id, first: op.first, last: op.last, c: op.c, look: { ...op.look }, born: op.born, w: 0, l: 0 }; log(`👀 ${op.last} and ${f.last} stare at each other on the way out. They will meet again.`, 'info'); } if (j.rv && j.rv.id === op.id) j.rv[p === 1 ? 'w' : 'l']++; }
  const clone = (f, a, d) => { const v = J(f).rv, x = genFighter({ age: a, target: Math.max(12, Math.round(ovr(f) + d)), wc: f.wc }); Object.assign(x, { id: v.id, first: v.first, last: v.last, c: v.c, look: { ...v.look }, skin: v.look.skin, born: v.born, nick: '' }); return x; };
  { const _fo = fightOffer; fightOffer = function (f, p) { // the same name turns up again in the draw
    const n0 = G.offers.length, out = _fo.apply(this, arguments); try { const o = G.offers[n0], j = kid(f) && f.jr; if (o && o.type === 'tourney' && j && j.rv && R() < .6) { const x = clone(f, clamp(Math.floor((G.t - j.rv.born) / 52), 12, 15), rf(-1, 3)), t = G.npc[o.opp]; x.level = 'youth'; x.rec = t ? t.rec : x.rec; x.temp = true; if (t && t.temp) delete G.npc[o.opp]; G.npc[x.id] = x; o.opp = x.id; } } catch (e) { console.error('juniors', e); } return out; }; Object.assign(fightOffer, _fo); }
  const vs = f => { const v = f.jr && f.jr.rv; return v && v.w + v.l ? (v.w > v.l ? `You lead ${v.w}-${v.l}` : v.w < v.l ? `He leads ${v.l}-${v.w}` : `${v.w}-${v.l}, all square`) : ''; };
  const ring = f => PROMOS.find(q => eligibleLevel(f, q) && !q.roster && q.lvl !== 'bk' && q.lvl !== 'youth' && (!f.promo || f.promo.id === q.id));

  // ---------- how good can he be ---------- a range of stars that closes in on every birthday
  function range(f) { const p = UIH.potStars(potOvr(f)), h = hash(f.id), s3 = h % 4, s2 = clamp(s3 - (h >> 3) % 2, 0, 2), s1 = clamp(s2 - (h >> 5) % 2, 0, 1), a = age(f); let w = a < 13 ? 3 : a < 14 ? 2 : 1, s = a < 13 ? s3 : a < 14 ? s2 : s1; if (facLvl('scout') >= 3 && w > 1) { w--; s = Math.min(s, w); } const lo = clamp(p - s, 1, 5), hi = clamp(p - s + w, lo, 5); return [Math.max(1, Math.min(lo, 5)), hi]; }
  const stars = f => { const [a, b] = range(f); return `<span class="pstar" title="Between ${a} and ${b} stars">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= a ? 'on' : i <= b ? 'may' : ''}">★</i>`).join('')}</span>`; };
  const word = f => { const [a, b] = range(f), t = best(f)[0][2].toLowerCase(), n = f.first; return b - a > 2 ? `Too early to say. ${n}'s ${t} is ahead of the rest.` : b - a > 1 ? (b > 4 ? `He could be special. Ask me again next year.` : `He has something. I do not know how much yet.`) : a > 3 ? `I have not seen many like him.` : b > 3 ? `A good one. Maybe a very good one.` : b > 2 ? `He will be a solid fighter. Hard work decides the rest.` : `He loves it here. That may have to be enough.`; };

  // ---------- birthdays ----------
  { const _ob = onBirthday; onBirthday = function (f) { const k = kid(f), out = _ob.apply(this, arguments); try { if (k && isMine(f.id) && G.fighters.includes(f)) grew(f); } catch (e) { console.error('juniors', e); } return out; }; }
  function grew(f) {
    const j = J(f), p = plan(f), q = Math.min(1, (j.pw || 0) / 44); for (const k in PL[p][3]) f.pot[k] = Math.min(97, f.pot[k] + PL[p][3][k] * q); if (p === 'comp') f.hype = (f.hype || 0) + 2.5 * q; if (p === 'book') f.bond = clamp((f.bond || 55) + 4 * q, 0, 100);
    const m0 = j.m0 || 0, m1 = j.g + j.s + j.b; (j.y || (j.y = [])).push([age(f) - 1, p, m1 - m0, Math.round(ovr(f) - (j.o0 == null ? ovr(f) : j.o0))]); j.m0 = m1; j.o0 = ovr(f); j.pw = 0; if (kid(f)) ask(f);
  }

  // ---------- the card: a new year ----------
  function open(f, done) {
    const j = J(f), y = (j.y || []).slice(-1)[0], a = age(f); modal(`<div class="yw jy"><div class="yh"><b>🧒 ${E(f.first)} is ${a} ${stars(f)}</b></div><p class="yl">${y ? `Last year: ${PL[y[1]][1].toLowerCase()}, ${y[3] >= 0 ? '+' : ''}${y[3]} overall${y[2] ? `, ${pl(y[2], 'medal')}` : ''}. School ${Math.round(j.sch)} out of 100. ` : ''}Your coach says: "${E(word(f))}"</p><p class="jq">What is the plan for this year?</p><div class="jp">${ORDER.map(k => `<button data-jpl="${k}" class="${j.pl === k ? 'on' : ''}"><i>${PL[k][0]}</i><b>${PL[k][1]}</b><small>${PL[k][2]}</small></button>`).join('')}</div></div>`);
    document.querySelectorAll('#modal [data-jpl]').forEach(b => b.onclick = ev => { ev.stopPropagation(); j.pl = b.dataset.jpl; j.pa = a; if (j.o0 == null) j.o0 = ovr(f); closeModal(); UIH.toast(`${f.last}: ${PL[j.pl][1].toLowerCase()}`); done(); });
  }

  // ---------- 16: what he takes with him ----------
  const CL = { ironChin: 'glassJaw', hardWorker: 'lazy', durable: 'injuryProne' }, gene = f => { const m = mentor(f), t = m && (m.traits || []).find(t => TRAITS[t] && TRAITS[t].good && !f.traits.includes(t) && !f.traits.includes(CL[t])); return t ? [m, t] : null; };
  const GI = {
    ment: ['🧬', f => `Just like ${gene(f)[0].last}`, f => `He has his mentor's gift: ${TRAITS[gene(f)[1]].n}`, f => { f.traits.push(gene(f)[1]); }],
    craft: ['📘', () => 'Ring craft', () => '+4 defence, +3 fight IQ', f => { both(f, 'def', 4); both(f, 'iq', 3); }], eng: ['🫁', () => 'A big engine', () => '+5 cardio, +2 speed', f => { both(f, 'car', 5); both(f, 'spd', 2); }],
    base: ['🤼', () => 'A strong base', () => '+4 wrestling, +3 grappling', f => { both(f, 'wre', 4); both(f, 'grp', 3); }], hands: ['🥊', () => 'Heavy hands', () => '+4 power, +3 striking', f => { both(f, 'pow', 4); both(f, 'str', 3); }],
    star: ['📣', () => 'Local hero', () => '+10 hype, +8 gym members', f => { f.hype = (f.hype || 0) + 10; G.members = (G.members || 0) + 8; }],
  };
  function gifts(f) { const j = J(f), c = {}; for (const y of j.y || []) c[y[1]] = (c[y[1]] || 0) + 1; const top = Object.keys(c).sort((a, b) => c[b] - c[a]), of = { craft: 'craft', play: 'eng', hard: 'hands', comp: 'star', book: 'craft' }, o = gene(f) ? ['ment'] : [], rest = ['base', 'hands', 'eng', 'craft', 'star'].sort((a, b) => hash(f.id + a) - hash(f.id + b)); for (const k of [...top.map(t => of[t]), ...rest]) if (o.length < 3 && !o.includes(k)) o.push(k); return o; }
  function gift(f, k) { const j = J(f); if (j.gift || !GI[k]) return ''; const n = GI[k][1](f); GI[k][3](f); j.gift = k; if (j.sch >= 72) { both(f, 'iq', 3); log(`🎓 ${fname(f)} leaves school with good marks. +3 fight IQ.`, 'good'); } log(`🎂 ${fname(f)}, raised at ${G.gymName} since he was ${j.a0}. He takes with him: ${n.toLowerCase()}.`, 'good'); return n; }
  const verdict = f => ['', 'He will never be a star, and he will never miss a session.', 'An honest fighter. Pick his fights well.', 'A proper fighter. He can go as far as he wants to work.', 'A real talent. People are already asking about him.', 'The best junior you have ever had. Do not rush him.'][UIH.potStars(potOvr(f))];
  const rvn = f => f.jr && f.jr.rv ? `${f.jr.rv.first} ${f.jr.rv.last}` : 'An old name';
  const lapse = f => { if (f && !J(f).gift) gift(f, gifts(f)[0]); };

  // ---------- later ---------- the first belt of a boy you raised, and the rival from the finals
  { const _aw = advanceWeek; advanceWeek = function () { const out = _aw.apply(this, arguments); try { if (G && !G.over) for (const f of G.fighters) if (f.home && !f.hmB && (f.belts || []).length && !kid(f)) { f.hmB = 1; G.rep = Math.min(100, G.rep + 1.5); G.members = (G.members || 0) + 10; for (const x of G.fighters) if (kid(x)) x.morale = clamp(x.morale + 10, 0, 100); banner('🏠', `Home-grown champion: ${f.last}`, `Here since he was ${f.home}. +10 members, and every junior wants to be him`, 1); log(`🏠 ${fname(f)} walked in here at ${f.home}. Now he has a belt.`, 'good'); } } catch (e) { console.error('juniors', e); } return out; }; }
  const mor = (f, n) => f.morale = clamp(f.morale + n, 0, 100), bond = (f, n) => f.bond = clamp((f.bond == null ? 50 : f.bond) + n, 0, 100), pay = n => { G.money -= n; if (G.weekFin) G.weekFin.other = (G.weekFin.other || 0) - n; }, sch = (f, n) => { const j = J(f); j.sch = clamp(j.sch + n, 0, 100); };
  const idol = f => G.fighters.filter(m => !kid(m) && busy(m) < 2).sort((a, b) => ovr(b) - ovr(a))[0];
  Object.assign(STORY, {
    y_idol: { youth: 1, icon: '👀', title: f => 'He copies everything', when: f => !mentor(f) && !!idol(f) && R() < .8, text: f => `${f.first} wraps his hands the way ${idol(f).last} does. He walks like him too. ${idol(f).last} has noticed.`,
      choices: f => [{ t: `Ask ${f && idol(f) ? idol(f).last : 'him'} to be his mentor`, d: 'He learns from the best two skills. +6 bond' }, { t: 'He should find his own way', d: '+1.5 fight IQ, +3 morale' }],
      pick(f, i) { const m = idol(f); if (!i && m) { J(f).men = m.id; bond(f, 6); mor(m, 4); return `"Fine. But he carries the pads." ${f.first} would carry the ring.`; } f.a.iq = Math.min(f.pot.iq, f.a.iq + 1.5); mor(f, 3); return `He tries his own thing. It looks strange, and it works.`; } },
    y_exam: { youth: 1, icon: '📝', title: () => 'Exam month', when: f => J(f).sch < 70 && R() < .6, text: f => `${f.first} has exams and a tournament dream in the same month. His mum asks what you think.`,
      choices: () => [{ t: 'Books first', d: '+18 school, −12 fatigue, −2 morale' }, { t: 'An hour of each', d: '+7 school, +1 fight IQ, +8 fatigue' }, { t: 'He is going to be a fighter', d: '−14 school, +5 morale, −3 bond with his family' }],
      pick(f, i) { if (!i) { sch(f, 18); f.fatigue = Math.max(0, f.fatigue - 12); mor(f, -2); return `He passes all of them. His mum sends a cake to the gym.`; } if (i === 1) { sch(f, 7); up(f, 'iq', 1); f.fatigue = clamp(f.fatigue + 8, 0, 100); return `He learns the bones of the hand by hitting things with them.`; } sch(f, -14); mor(f, 5); bond(f, -3); return `${f.first} is delighted. His mum hangs up first.`; } },
    y_nerve: { youth: 1, icon: '🤢', title: () => 'Sick before every bout', when: f => !!f.jr && f.jr.w + f.jr.l > 2 && R() < .5, text: f => `${f.first} is sick before every bout. Every single one. He thinks nobody knows.`,
      choices: () => [{ t: 'Tell him you were the same', d: '+8 bond, +6 morale' }, { t: 'Give him a routine', d: '+2 fight IQ' }, { t: 'A month without events', d: '−20 fatigue, +4 morale' }],
      pick(f, i) { if (!i) { bond(f, 8); mor(f, 6); return `"You? Really?" He is still sick next time, but he laughs about it.`; } if (i === 1) { up(f, 'iq', 2); return `Ten breaths, two laces, one song. It becomes his thing.`; } f.fatigue = Math.max(0, f.fatigue - 20); mor(f, 4); return `He comes back asking when the next one is.`; } },
    y_shoes: { youth: 1, icon: '👟', title: () => 'Tape on his shoes', when: () => R() < .4, text: f => `${f.first} has been training in shoes held together with tape. He says he likes them that way.`,
      choices: () => [{ t: 'Buy him a pair, quietly', d: '−£120, +9 bond' }, { t: 'Start a box for old kit', d: '−£40, +5 morale for every junior' }, { t: 'Say nothing', d: '−2 morale' }],
      pick(f, i) { if (!i) { pay(120); bond(f, 9); return `He finds them in his bag. He looks at everybody in turn. You are very busy with a clipboard.`; } if (i === 1) { pay(40); for (const k of G.fighters.filter(kid)) mor(k, 5); return `By Friday the box is full, and nobody has to ask.`; } mor(f, -2); return `More tape.`; } },
    y_early: { youth: 1, icon: '💪', title: () => 'Bigger than the others', when: f => age(f) > 12 && hash(f.id) % 3 === 0 && R() < .5, text: f => `${f.first} has grown early. He wins everything by leaning on people. That will stop working when they catch up.`,
      choices: () => [{ t: 'Make him win with skill', d: 'Ceilings +2 defence and +2 grappling, −6 morale' }, { t: 'Enjoy it while it lasts', d: '+8 morale, +3 hype' }],
      pick(f, i) { if (!i) { f.pot.def = Math.min(97, f.pot.def + 2); f.pot.grp = Math.min(97, f.pot.grp + 2); mor(f, -6); return `He loses for a month and hates it. Then he starts winning differently.`; } mor(f, 8); f.hype = (f.hype || 0) + 3; return `He has never been happier. The others are eating their vegetables.`; } },
    y_quit: { youth: 1, icon: '🚪', title: () => 'He wants to stop', when: f => f.morale < 42, text: f => `${f.first} puts his gloves on your desk. "I do not think I like it any more."`,
      choices: () => [{ t: 'Take a month. No hard feelings', d: '+28 morale, 4 weeks away' }, { t: 'Ask him what he misses', d: '60%: +22 morale and an easier plan. Otherwise −6 morale' }, { t: 'You do not quit in this gym', d: '35%: +2 to his fight IQ and he stays angry. Otherwise −15 bond' }],
      pick(f, i) { if (!i) { mor(f, 28); f.inj = { n: 'A month off', wk: 4 }; return `Two weeks later he is outside, looking through the window.`; } if (i === 1) { if (R() < .6) { mor(f, 22); J(f).pl = 'play'; return `"Playing," he says. So you play. For a month the gym sounds like a school yard.`; } mor(f, -6); return `He shrugs. He takes the gloves back, slowly.`; } if (R() < .35) { up(f, 'iq', 2); return `He stays to prove you wrong. It works, but you both know it.`; } bond(f, -15); return `He stays. Something between you does not.`; } },
    y_back: { icon: '😤', title: f => 'A name from the juniors', when: f => !!(f.jr && f.jr.rv && !f.jr.rv.x) && age(f) >= 18 && f.level !== 'amateur' && !f.fight && !f.inj && !!ring(f) && R() < .8,
      text: f => `${rvn(f)}. The boy from the junior finals. He has grown up, he fights for another gym now, and he told a reporter that ${f.last} still owes him one.${vs(f) ? ` ${vs(f)} from back then.` : ''}`,
      choices: f => [{ t: 'Make the fight', d: 'A grudge match in Offers, 40% better pay' }, { t: 'Tell him to wait his turn', d: '+3 morale. He may ask again' }],
      pick(f, i) { const v = f.jr && f.jr.rv; if (!v) return 'It was a mix-up. Nobody of that name.'; if (i) { mor(f, 3); return `"He waited six years," says ${f.last}. "He can wait."`; } v.x = 1; const p = ring(f), n0 = G.offers.length; if (!p) return 'Nobody can find a date for it.'; fightOffer(f, p); const o = G.offers[n0]; if (!o || o.type === 'tourney') return 'Nobody can find a date for it.'; const t = G.npc[o.opp], x = clone(f, clamp(Math.floor((G.t - v.born) / 52), 18, 40), rf(-1, 4)); x.level = f.level; x.rec = t ? t.rec : x.rec; x.hype = 8; x.temp = true; if (t && t.temp) delete G.npc[o.opp]; G.npc[x.id] = x; o.opp = x.id; o.grudge = 1; o._sd = 1; o.exp = 4; o.show = Math.round(o.show * 1.4 / 50) * 50; o.win = Math.round(o.win * 1.4 / 50) * 50; f.rival = x.id; x.rival = f.id; return `It is on. The poster uses the photo from when they were thirteen.`; } },
  });

  // ---------- his page ----------
  function pane(f) {
    const j = J(f), p = PL[plan(f)], m = mentor(f), v = j.rv, nxt = 52 - Math.floor((G.t - f.born) % 52), due = (G.box || []).find(x => x.e.type === 'jplan' && x.e.fid === f.id), z = EARLY[j.a0], ad = G.fighters.filter(x => !kid(x) && (x.id === j.men || busy(x) < 2)), U = UIH;
    return `<div class="pf-ov jo"><div class="card"><h3>Growing up</h3><p class="jw">"${E(word(f))}"</p>${U.mbar('Morale', f.morale)}${U.mbar('Fatigue', 100 - f.fatigue).replace(/<b>\d+<\/b>/, `<b>${Math.round(f.fatigue)}</b>`)}${U.mbar('School', j.sch)}${U.mbar('Loyalty', f.bond || 55)}<p class="mut">${z ? `With you since he was ${j.a0}. Learns ${(((f.lrn || 1) - 1) * 100).toFixed(1).replace('.0', '')}% faster for life.` : ''}${f.inj ? ` ${E(f.inj.n)}, ${pl(f.inj.wk, 'week')}.` : ''}</p></div>
    <div class="card"><h3>This year</h3><div class="jn"><i>${p[0]}</i><div><b>${p[1]}</b><small>${p[2]}</small></div></div>${due ? `<button class="pri sm" data-jask="${f.id}">Pick a plan for this year</button>` : `<p class="mut">A new plan on his birthday, in ${pl(nxt, 'week')}.</p>`}${(j.y || []).length ? `<div class="jh">${j.y.map(y => `<span>${PL[y[1]][0]} Age ${y[0]}: ${PL[y[1]][1].toLowerCase()}, ${y[3] >= 0 ? '+' : ''}${y[3]}${y[2] ? `, ${pl(y[2], 'medal')}` : ''}</span>`).join('')}</div>` : ''}</div>
    <div class="card"><h3>Mentor</h3><select data-jmen="${f.id}"><option value="">Nobody</option>${ad.map(x => `<option value="${x.id}" ${x.id === j.men ? 'selected' : ''}>${E(x.last)}, ${best(x)[0][2].toLowerCase()}</option>`).join('')}</select><p class="mut">${m ? `He picks up ${best(m)[0][2].toLowerCase()} and ${best(m)[1][2].toLowerCase()} from ${E(m.last)}, and maybe more.` : 'An adult who looks after him. He learns that man\'s two best skills.'}</p>${v ? `<h3>Rival</h3><div class="jr"><canvas data-jrv="${f.id}" width="96" height="96"></canvas><div><b>${E(v.first)} ${E(v.last)}</b><small>${vs(f)}</small></div></div>` : ''}<div class="pf-act"><button class="sm" data-release="${f.id}">Release</button></div></div></div>`;
  }
  const paint = () => document.querySelectorAll('canvas[data-jrv]:not([data-ok])').forEach(c => { c.dataset.ok = 1; const f = getF(c.dataset.jrv) || G.fighters.find(x => String(x.id) === c.dataset.jrv), v = f && f.jr && f.jr.rv; if (v) try { drawBust(c.getContext('2d'), 96, 96, { ...v, kid: clamp(Math.floor((G.t - v.born) / 52), 12, 15) }, { flip: true }); } catch (e) { } });
  document.addEventListener('change', e => { const s = e.target.closest && e.target.closest('[data-jmen]'); if (!s) return; const f = G.fighters.find(x => String(x.id) === s.dataset.jmen); if (!f) return; const m = G.fighters.find(x => String(x.id) === s.value); J(f).men = m ? m.id : null; save(); UIH.render(); UIH.toast(m ? `${m.last} will look after ${f.first}` : `${f.first} has no mentor now`); });
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-jask]'); if (!b) return; e.stopPropagation(); const m = (G.box || []).find(x => x.e.type === 'jplan' && String(x.e.fid) === b.dataset.jask); if (m) INBOX.open(m.id); }, true);
  const early = a => EARLY[a] ? EARLY[a][2] : 'Raw, but the ceiling is real.', odds = a => { const z = EARLY[a], n = z ? z[0] : 0, d = v => '●'.repeat(v) + '○'.repeat(5 - v); return `<span>Talent <b>${d(1 + n)}</b></span><span>Loyalty <b>${d(1 + n)}</b></span><span>Learning <b>${n ? `+${n * .5}%` : 'normal'}</b></span>`; };
  return { start, J, PL, plan, learn, events, met, vs, stars, range, word, open, gifts, gift, GI, verdict, lapse, pane, paint, early, odds, mentor, kid };
})();
