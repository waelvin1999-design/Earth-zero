// gymcards.js: gym perks, the third kind of card (packs.js). They hang in the gym, five places, and work for everybody in it.
// id: [name, [level 1, 2, 3], text]. gc('g_id') in data.js gives the number of the level that hangs there, 0 without
const GYMP = {
  // money
  rent: ['Long Lease', [4, 7, 11], v => `Rent is ${v}% lower`],
  fees: ['VIP Members', [4, 7, 10], v => `Memberships bring in ${v}% more`],
  space: ['Bigger Timetable', [6, 10, 15], v => `Room for ${v}% more members`],
  buzz: ['Word on the Street', [5, 9, 14], v => `${v}% more people want to join`],
  upkeep: ['Handyman', [10, 18, 28], v => `Equipment upkeep is ${v}% lower`],
  wage: ['Loyal Staff', [5, 9, 14], v => `Coaches and scouts cost ${v}% less`],
  spons: ['Sponsor Wall', [7, 12, 18], v => `All sponsors pay ${v}% more`],
  purse: ['Top Dollar', [3, 5, 8], v => `All fight purses are ${v}% bigger`],
  ppv: ['Own Broadcast', [5, 9, 14], v => `The gym earns ${v}% more from pay-per-view`],
  shirt: ['T-Shirt Stand', [5, 9, 14], v => `Every win sells shirts: £${v} for each point of reputation`],
  packs: ['Bulk Buyer', [4, 7, 10], v => `Card packs are ${v}% cheaper`],
  medic: ['Good Insurance', [12, 20, 30], v => `Medical bills are ${v}% lower`],
  boss: ['Fair Boss', [3, 5, 8], v => `Fighters ask for ${v}% less pay`],
  // training
  strike: ['Boxing Room', [4, 7, 10], v => `Everybody learns striking, power and speed ${v}% faster`],
  wrest: ['Wrestling Club', [4, 7, 10], v => `Everybody learns wrestling and BJJ ${v}% faster`],
  condi: ['Altitude Room', [4, 7, 10], v => `Everybody builds cardio and chin ${v}% faster`],
  brain: ['Video Room', [4, 7, 10], v => `Everybody learns fight IQ and defence ${v}% faster`],
  all: ['House Rules', [2, 4, 6], v => `Everybody learns everything ${v}% faster`],
  junior: ['Kids Academy', [6, 10, 15], v => `Juniors learn ${v}% faster`],
  vets: ['Old School', [6, 10, 15], v => `Fighters over 30 learn ${v}% more`],
  lessons: ['Fight Lessons', [12, 20, 30], v => `Every fight teaches ${v}% more IQ and defence`],
  // bodies
  fresh: ['Cold Plunge', [1, 2, 3], v => `Everybody loses ${v} more fatigue a week`],
  rest: ['Nap Room', [3, 5, 8], v => `A week of rest takes ${v} more fatigue away`],
  safe: ['Soft Mats', [10, 18, 28], v => `${v}% fewer injuries in training`],
  heal: ['Physio Room', [8, 14, 22], v => `Injuries heal ${v}% faster`],
  wear: ['Sports Doctor', [6, 10, 15], v => `Fights wear bodies down ${v}% less`],
  old: ['Longevity Lab', [8, 14, 22], v => `Everybody slows down ${v}% less after 35`],
  cut: ['Weight Room', [1, 2, 3], v => `Everybody can cut ${v}% more weight without paying for it`],
  // fight night
  corner: ['Corner Crew', [2, 3, 4], v => `All get ${v} more gas back between rounds`],
  plan: ['War Room', [1, 2, 4], v => `+${v} fight IQ and defence for all in fights`],
  chin: ['Tough House', [1, 2, 4], v => `+${v} chin for everybody in fights`],
  power: ['Iron House', [1, 2, 4], v => `+${v} power for everybody in fights`],
  title: ['Champion Factory', [1, 2, 3], v => `+${v} to everything for all in title fights`],
  // people
  mood: ['Good Vibes', [2, 4, 6], v => `Everybody's morale settles ${v} points higher`],
  dinner: ['Team Dinner', [1, 2, 3], v => `Every win lifts everybody's morale by ${v}`],
  fame: ['Media Team', [6, 10, 15], v => `Wins bring everybody ${v}% more fans`],
  posts: ['Content House', [6, 10, 15], v => `Posts bring everybody ${v}% more followers`],
  rep: ['Good Name', [5, 9, 14], v => `Wins bring the gym ${v}% more reputation`],
  scout: ['Scout Network', [1, 2, 3], v => `New free agents have ${v} more potential`],
  talk: ['Deal Maker', [3, 5, 8], v => `Fight deals work out ${v}% more often`],
};
for (const k in GYMP) GV['g_' + k] = GYMP[k][1];
{
  const _fs = fightStats; fightStats = function (f, mine, title) { const s = _fs.apply(this, arguments); if (mine) { s.chn += gc('g_chin'); s.pow += gc('g_power'); s.iq += gc('g_plan'); s.def += gc('g_plan'); s.pk.wind += gc('g_corner'); const t = title ? gc('g_title') : 0; if (t) for (const [a] of ATTRS) s[a] += t; } return s; };
  const _nc = negChance; negChance = function () { return Math.min(.95, _nc.apply(this, arguments) + gc('g_talk') / 100); };
  const _d = demand; demand = function () { const r = _d.apply(this, arguments), v = gc('g_boss'); if (r && r.stip && v) r.stip = Math.round(r.stip * (1 - v / 100) / 5) * 5; return r; };
  const _aw = advanceWeek; advanceWeek = function () {
    const out = _aw.apply(this, arguments), v = gc('g_fresh'), p = gc('g_scout'); if (v) for (const f of G.fighters) f.fatigue = Math.max(0, f.fatigue - v);
    if (p) for (const f of G.recruits || []) if (!f._gy) { f._gy = 1; for (const [k] of ATTRS) f.pot[k] = Math.min(97, f.pot[k] + p); if (f.scoutPot != null) f.scoutPot = Math.min(99, f.scoutPot + p); }
    return out;
  };
}
