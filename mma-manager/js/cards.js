// cards.js: forty more perks and forty more traits (the first ones are in depth.js, data.js and career.js). They only come out of packs (packs.js).
// id: [name, [level 1, 2, 3], text, effects, options]. An effect is worth the level's number times its factor.
//   s_str … s_all: added to a skill on the night, o_…: added to the opponent, s_reach in inches. The other keys are read by the fight (fight.js), see CFX0
//   when: only counts if this is true at the start of the fight, c = { me, op, title }. own: only useful to your own men, so opponents never have it
const CFX0 = { // what a fighter without cards has
  dh: 0, a_jab: 0, a_cross: 0, a_hook: 0, a_upper: 0, a_leg: 0, a_body: 0, a_head: 0, a_sbk: 0, a_shk: 0, a_sbf: 0, a_knee: 0, r1a: 0, tiA: 0, bhA: 0, // strikes land more often (points)
  d_jab: 0, d_cross: 0, d_hook: 0, d_upper: 0, d_leg: 0, d_body: 0, d_head: 0, d_sbk: 0, d_shk: 0, d_sbf: 0, d_knee: 0, r1p: 0, r3p: 0, lowP: 0, // and hurt more (%)
  w_jab: 0, w_cross: 0, w_hook: 0, w_upper: 0, w_leg: 0, w_body: 0, w_head: 0, w_sbk: 0, w_shk: 0, w_sbf: 0, w_knee: 0, vol: 0, // and are thrown more (%)
  rb: 0, rl: 0, r3r: 0, rg: 0, cr: 0, koR: 0, cut: 0, cuth: 0, ctrD: 0, noC: 0, jdg: 0, steady: 0, recL: 0, tireS: 0, tireG: 0, // takes less, gets up, cuts, counters, judges, gas
  td1: 0, tdT: 0, tdc: 0, tddc: 0, slam: 0, clA: 0, clK: 0, clDr: 0, clOut: 0, pass: 0, subB: 0, gM: 0, ctlS: 0, swp: 0, subT: 0, subR: 0 }; // takedowns, clinch, ground
const CFX = {}, fxAll = (v, ...K) => Object.fromEntries(K.map(k => [k, v]));
{
  const NEWP = {
    hookArt: ['Hook Artist', [3, 5, 8], v => `Hooks land ${v}% more often and hurt ${v}% more`, { a_hook: 1, d_hook: 1 }],
    upperCut: ['Uppercut King', [4, 7, 10], v => `Uppercuts land ${v}% more often and hurt ${v}% more`, { a_upper: 1, d_upper: 1, w_upper: 5 }],
    highKick: ['Headhunter Kicks', [3, 5, 8], v => `Throws more high kicks, and ${v}% more of them land`, { a_head: 1, w_head: 12 }],
    spinner: ['Spinning Stuff', [3, 5, 8], v => `Spins more often, and ${v}% more spins land`, { ...fxAll(1, 'a_sbk', 'a_shk', 'a_sbf'), ...fxAll(12, 'w_sbk', 'w_shk', 'w_sbf') }],
    kneeUp: ['Flying Knees', [4, 7, 10], v => `Throws more knees, and ${v}% more of them land`, { a_knee: 1, w_knee: 10 }],
    busy: ['Busy Hands', [8, 14, 22], v => `Throws ${v}% more small shots all fight long`, { vol: 1 }],
    straight: ['Straight Shooter', [5, 9, 14], v => `Jabs and straight punches hurt ${v}% more`, { d_jab: 1, d_cross: 1 }],
    earlyBomb: ['Early Bomb', [5, 9, 13], v => `Hits ${v}% harder in round 1`, { r1p: 1 }],
    lateThunder: ['Late Thunder', [5, 9, 13], v => `Hits ${v}% harder from round 3`, { r3p: 1 }],
    wounded: ['Wounded Animal', [10, 18, 28], v => `Hits ${v}% harder when he is badly hurt`, { lowP: 1 }],
    comeback: ['Comeback Kid', [3, 5, 8], v => `Lands ${v}% more when he is behind on the scorecards`, { bhA: 1 }],
    feint: ['Feint Master', [2, 4, 6], v => `Lands ${v}% more in round 1`, { r1a: 1 }],
    tiredHunt: ['Pace Setter', [2, 4, 6], v => `Lands ${v}% more on a tired opponent`, { tiA: 1 }],
    ctrPow: ['Heavy Counters', [12, 20, 30], v => `His counters hurt ${v}% more`, { ctrD: 1 }],
    safeIn: ['Safe Entries', [3, 5, 8], v => `${v}% less likely to get countered`, { noC: 1 }],
    sharpElb: ['Sharp Elbows', [10, 18, 28], v => `Cuts opponents open ${v}% more often`, { cut: 1 }],
    highGuard: ['High Guard', [2, 4, 6], v => `Shots to the head land ${v}% less often`, { dh: 1 }],
    kickCheck: ['Kick Checker', [12, 20, 30], v => `Leg kicks hurt ${v}% less and slow him down less`, { rl: 1 }],
    ironBody: ['Iron Body', [8, 14, 22], v => `Body shots and knees hurt ${v}% less`, { rb: 1 }],
    rollPunch: ['Rolls with Punches', [6, 11, 17], v => `${v}% less likely to be dropped by a clean shot`, { cr: 1 }],
    survivor: ['Survivor', [4, 7, 11], v => `${v}% better at surviving when he is hurt`, { koR: 1 }],
    lateShell: ['Late Shell', [4, 7, 11], v => `Takes ${v}% less from strikes from round 3`, { r3r: 1 }],
    cutman: ['Clots Quickly', [15, 25, 35], v => `${v}% chance to close a cut between rounds`, { cuth: 1 }],
    blast: ['Blast Double', [3, 5, 8], v => `Takedowns ${v}% more likely in round 1`, { td1: 1 }],
    lateShot: ['Late Shot', [4, 8, 12], v => `Takedowns ${v}% more likely on a tired opponent`, { tdT: 1 }],
    slam: ['Slammer', [2, 3, 4], v => `Every takedown also does ${v} damage`, { slam: 1 }],
    trip: ['Trip Artist', [4, 7, 11], v => `Takedowns from the clinch ${v}% more likely`, { tdc: 1 }],
    fence: ['Fence Balance', [5, 9, 14], v => `${v}% harder to take down from the clinch`, { tddc: 1 }],
    dirtyBox: ['Dirty Boxer', [4, 7, 11], v => `Strikes in the clinch land ${v}% more often`, { clA: 1 }],
    clinchKnee: ['Thai Clinch', [12, 20, 30], v => `Knees in the clinch hurt ${v}% more`, { clK: 1 }],
    wallStall: ['Wall and Stall', [1, 2, 3], v => `Holding him on the fence costs him ${v} more gas`, { clDr: 1 }],
    slippery: ['Slippery', [6, 10, 16], v => `${v}% harder to tie up in the clinch`, { clOut: 1 }],
    position: ['Position First', [4, 7, 11], v => `${v}% more likely to improve his position on top`, { pass: 1 }],
    backAtk: ['Back Attack', [12, 20, 30], v => `Submissions from the back ${v}% more likely to finish`, { subB: 1 }],
    mount: ['Mount Punisher', [12, 20, 30], v => `Shots from mount and the back hurt ${v}% more`, { gM: 1 }],
    smother: ['Smothering Top', [1, 2, 3], v => `Holding him down costs him ${v} more gas`, { ctlS: 1 }],
    sweeper: ['Sweeper', [12, 20, 30], v => `Sweeps from the bottom ${v}% more often`, { swp: 1 }],
    smellBlood: ['Smells Blood', [10, 18, 28], v => `Submissions ${v}% more likely on a tired opponent`, { subT: 1 }],
    tapProof: ['Tap Proof', [10, 18, 28], v => `Submissions against him ${v}% less likely`, { subR: 1 }],
    elbShield: ['Elbow Shield', [7, 12, 18], v => `Ground and pound hurts him ${v}% less`, { rg: 1 }],
  };
  const all = v => `+${v} to everything`, NEWT = {
    underdog: ['Underdog', [1, 2, 3], v => `${all(v)} against a higher rated opponent`, { s_all: 1 }, { when: c => ovr(c.op) > ovr(c.me) }],
    giant: ['Giant Killer', [2, 3, 5], v => `+${v} striking and defence against a taller man`, { s_str: 1, s_def: 1 }, { when: c => c.op.h > c.me.h }],
    reach: ['Long Arms', [1, 2, 3], v => `Fights as if his reach was ${v} inch${v > 1 ? 'es' : ''} longer`, { s_reach: 1 }],
    southpaw: ['Southpaw Solver', [3, 5, 7], v => `+${v} striking and defence against southpaws`, { s_str: 1, s_def: 1 }, { when: c => c.op.stance === 'Southpaw' }],
    grudge: ['Holds a Grudge', [1, 2, 3], v => `${all(v)} against his rival`, { s_all: 1 }, { own: 1, when: c => !!c.op.id && c.me.rival === c.op.id || !!c.me.id && c.op.rival === c.me.id }],
    rebound: ['Bounces Back', [1, 2, 3], v => `${all(v)} in the fight after a loss`, { s_all: 1 }, { when: c => (c.me.streak || 0) < 0 }],
    roll: ['On a Roll', [2, 4, 6], v => `+${v} power and speed after three wins in a row`, { s_pow: 1, s_spd: 1 }, { when: c => (c.me.streak || 0) >= 3 }],
    young: ['Young Gun', [2, 4, 6], v => `+${v} speed and power until he is 24`, { s_spd: 1, s_pow: 1 }, { when: c => age(c.me) <= 24 }],
    lion: ['Old Lion', [3, 5, 8], v => `+${v} fight IQ and defence from 33`, { s_iq: 1, s_def: 1 }, { when: c => age(c.me) >= 33 }],
    bigNight: ['Big Night', [1, 2, 3], v => `${all(v)} in superfights and pay-per-views`, { s_all: 1 }, { own: 1, when: c => !!(c.me.fight && (c.me.fight.ppv || c.me.fight.sf)) }],
    veteran: ['Seen It All', [3, 5, 7], v => `+${v} fight IQ and defence after 20 fights`, { s_iq: 1, s_def: 1 }, { when: c => { const r = c.me.rec ? allRec(c.me) : { w: 0, l: 0 }; return r.w + r.l >= 20; } }],
    awkward: ['Awkward Style', [4, 7, 10], v => `Takes ${v} fight IQ off his opponent`, { o_iq: -1 }],
    steady: ['Never Off Form', [15, 25, 35], v => `His bad nights are ${v}% less bad`, { steady: 1 }],
    judges: ['Crowd Pleaser', [1, 2, 3], v => `Judges give him ${v} extra point${v > 1 ? 's' : ''} in close rounds`, { jdg: 1 }],
    ropeDope: ['Rope Trick', [5, 8, 12], v => `Gets ${v} more gas back after a round he lost`, { recL: 1 }],
    economic: ['Economical', [4, 7, 10], v => `Tires ${v}% slower on the feet`, { tireS: 1 }],
    matRat: ['Mat Rat', [7, 12, 18], v => `Tires ${v}% slower on the ground`, { tireG: 1 }],
    natural: ['Farm Strong', [2, 3, 5], v => `+${v} power and wrestling in fights`, { s_pow: 1, s_wre: 1 }],
    eyes: ['Good Eyes', [3, 5, 8], v => `+${v} defence in fights`, { s_def: 1 }],
    allround: ['Complete Fighter', [1, 2, 3], v => `+${v} striking, wrestling, BJJ and defence in fights`, { s_str: 1, s_wre: 1, s_grp: 1, s_def: 1 }],
    sponge: ['Sponge', [8, 14, 20], v => `Learns ${v}% more until he is 21`, null, { own: 1 }],
    happy: ['Happy Camper', [4, 7, 11], v => `Learns ${v}% more with morale over 75`, null, { own: 1 }],
    hardWay: ['Learns the Hard Way', [8, 14, 20], v => `Learns ${v}% more for 10 weeks after a loss`, null, { own: 1 }],
    defSchool: ['Defence School', [8, 15, 25], v => `Learns defence ${v}% faster`, null, { own: 1 }],
    runner: ['Track Runner', [8, 15, 25], v => `Speed training ${v}% more effective`, null, { own: 1 }],
    sleeper: ['Deep Sleeper', [4, 7, 10], v => `A week of rest takes ${v} more fatigue away`, null, { own: 1 }],
    campAnimal: ['Camp Animal', [2, 4, 6], v => `Hard camps cost ${v} less fatigue a week`, null, { own: 1 }],
    mileage: ['Low Mileage', [8, 14, 22], v => `Fights wear his body down ${v}% less`, null, { own: 1 }],
    rubber: ['Rubber Bones', [10, 18, 28], v => `Gets injured ${v}% less in fights`, null, { own: 1 }],
    smoothCut: ['Smooth Cut', [12, 20, 30], v => `A hard weight cut costs him ${v}% less strength`, null, { own: 1 }],
    sunny: ['Sunny Side', [4, 7, 11], v => `His morale settles ${v} points higher`, null, { own: 1 }],
    memory: ['Short Memory', [15, 25, 35], v => `Losing costs him ${v}% less morale`, null, { own: 1 }],
    cult: ['Cult Hero', [15, 25, 35], v => `Loses ${v}% fewer fans when he loses`, null, { own: 1 }],
    boxOffice: ['Box Office', [4, 7, 11], v => `His pay-per-views sell ${v}% more`, null, { own: 1 }],
    brand: ['Brand Friendly', [7, 12, 18], v => `Sponsors pay ${v}% more for him`, null, { own: 1 }],
    bargain: ['Hard Bargain', [3, 5, 8], v => `His purses are ${v}% bigger`, null, { own: 1 }],
    camera: ['Camera Ready', [10, 17, 25], v => `His posts bring ${v}% more followers`, null, { own: 1 }],
    captain: ['Team Captain', [1, 2, 3], v => `Everybody else in the gym learns ${v}% more`, null, { own: 1 }],
    local: ['Local Hero', [2, 4, 6], v => `Every win brings ${v} new gym members`, null, { own: 1 }],
    loud: ['Stays Famous', [12, 20, 30], v => `His hype fades ${v}% slower`, null, { own: 1 }],
  };
  const reg = (L, T, pre) => { for (const k in L) { const [n, v, d, fx, o] = L[k]; CV[pre + k] = v; T[k] = { n, d, ...o }; if (fx) CFX[pre + k] = { fx, when: o && o.when }; } };
  reg(NEWP, PERKS, ''); reg(NEWT, TRAITS, 't_');
}
// before the first bell: what the cards of both men are worth in this fight
function cardFx(F, S, opt) {
  const X = [Object.create(CFX0), Object.create(CFX0)];
  for (let i = 0; i < 2; i++) for (const b in F[i].cl || {}) {
    const q = CFX[b]; if (!q || q.when && !q.when({ me: F[i], op: F[1 - i], title: opt.title })) continue; const v = cv(F[i], b);
    for (const k in q.fx) { const x = v * q.fx[k], t = k.slice(2), s = k.startsWith('s_') ? S[i] : k.startsWith('o_') ? S[1 - i] : null; if (!s) X[i][k] += x; else if (t === 'all') for (const [a] of ATTRS) s[a] += x; else s[t] += x; }
  }
  return X;
}
// training: everything a card adds to one week, 1 = nothing
function cardTrain(f, ag) {
  let c = 0; if (G.fighters.length > 1) for (const x of G.fighters) if (x !== f) c += cv(x, 't_captain');
  return 1 + ((ag <= 21 ? cv(f, 't_sponge') : 0) + (f.morale >= 75 ? cv(f, 't_happy') : 0) + (f.cl && f.cl.t_hardWay && (f.hist || []).some(h => h.res === 'L' && G.t - h.t <= 10) ? cv(f, 't_hardWay') : 0) + Math.min(6, c) + gc('g_all') + (f.level === 'youth' ? gc('g_junior') : ag > 30 ? gc('g_vets') : 0)) / 100;
}
