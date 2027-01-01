// ===== Static game data =====
const NAMES = {
  USA: { f: ['Jake','Tyler','Marcus','Dustin','Cody','Bryce','Darnell','Trevor','Logan','Mason','Andre','Colby','Travis','Jalen','Nate','Derek','Chase','Brandon'], l: ['Miller','Hayes','Johnson','Walker','Reed','Coleman','Brooks','Carter','Turner','Price','Holloway','Wiremu','Lawson','Fletcher','Graves','Dalton'] },
  BRA: { f: ['Thiago','Rafael','Lucas','Gabriel','Matheus','Diego','Joao','Paulo','Renan','Caio','Vitor','Bruno'], l: ['Silva','Santos','Oliveira','Souza','Lima','Pereira','Costa','Almeida','Barbosa','Ribeiro','Nogueira','Machado'] },
  RUS: { f: ['Islam','Ali','Magomed','Ruslan','Zaur','Shamil','Umar','Arman','Timur','Rustam','Murad','Said'], l: ['Magomedov','Kurbanov','Aliev','Gadzhiev','Umarov','Gasanov','Petrosyan','Abdulov','Ismailov','Saidov','Rasulov'] },
  MEX: { f: ['Carlos','Jose','Alejandro','Luis','Brandon','Yair','Daniel','Ricardo','Eduardo','Jorge'], l: ['Hernandez','Rodriguez','Lopez','Moreno','Garcia','Ramirez','Ortega','Flores','Vargas','Castillo'] },
  IRL: { f: ['Conor','Sean','Liam','Darragh','Cian','Padraig','Rory','Eoin'], l: ["O'Brien",'Murphy','Kelly','Byrne','Walsh','Doyle','Gallagher','Quinn'] },
  ENG: { f: ['Tom','Lewis','Harry','Jack','Jamie','Ryan','Josh','Ollie','Callum','Danny'], l: ['Fletcher','Holt','Barnes','Allen','Smith','Taylor','Wright','Hughes','Clarke','Ward'] },
  JPN: { f: ['Kai','Takeshi','Yuki','Ryo','Kenji','Hiroshi','Daichi','Shota'], l: ['Tanaka','Sato','Suzuki','Watanabe','Yamamoto','Nakamura','Kobayashi','Ito'] },
  NGA: { f: ['Kunle','Segun','Chidi','Tunde','Emeka','Femi','Kelechi','Obinna'], l: ['Bello','Ogunleye','Okafor','Adeyemi','Eze','Nwosu','Balogun','Okonkwo'] },
  AUS: { f: ['Alex','Robert','Tai','Jack','Mitch','Riley','Blake','Dane'], l: ['Mitchell','Harris','Fifita','Russo','Murray','Kennedy','Hooper','Fraser'] },
  POL: { f: ['Jan','Mateusz','Kamil','Piotr','Marcin','Lukasz'], l: ['Lewandowski','Wojcik','Kowalski','Nowak','Wisniewski','Zielinski'] },
  KOR: { f: ['Jung','Doo-ho','Chan','Min-woo','Seung','Hyun'], l: ['Kim','Choi','Park','Jung','Lee','Kang'] },
  NZL: { f: ['Dan','Kai','Mark','Tane','Hemi','Ari'], l: ['Walker','Te Rangi','Wiremu','Ngata','Parata','Tipene'] },
  SWE: { f: ['Alexander','Khalil','Erik','Jonas','Oskar'], l: ['Andersson','Nilsson','Lindqvist','Berg','Holm'] },
  CHN: { f: ['Li','Song','Wei','Zhang','Yan','Hao'], l: ['Wang','Liu','Chen','Zhao','Huang'] },
};
const COUNTRY_N = { ENG: 'United Kingdom', IRL: 'Ireland', USA: 'United States', BRA: 'Brazil', RUS: 'Russia', MEX: 'Mexico', JPN: 'Japan', NGA: 'Nigeria', AUS: 'Australia', POL: 'Poland', KOR: 'South Korea', NZL: 'New Zealand', SWE: 'Sweden', CHN: 'China' };
const CUR = { ENG: '£', IRL: '€', POL: '€', SWE: '€' };
const COUNTRY_W = { USA: 26, BRA: 13, RUS: 10, MEX: 8, IRL: 4, ENG: 7, JPN: 4, NGA: 4, AUS: 5, POL: 4, KOR: 3, NZL: 2, SWE: 2, CHN: 3 };
const NICKS = ['The Hammer','Bad Intentions','The Reaper','Iceman','Mad Dog','The Machine','Bulldozer','The Spider','Killa','Hurricane','The Natural','Stone Hands','Showtime','The Python','Wolverine','Lightning','The Eagle','Cyborg','Bones','Danger','The Butcher','Silent Assassin','Thunder','The Professor','Mayhem','Rumble','The Gentleman','Smokin','Pitbull','The Anaconda','Kid Dynamite','No Mercy','The Viking','Psycho','Black Mamba','Typhoon','The Prodigy','Ninja','Diamond','El Toro'];

const WCS = [
  { id: 'FLY', name: 'Flyweight', lim: 125, h: 65 },
  { id: 'BW', name: 'Bantamweight', lim: 135, h: 67 },
  { id: 'FW', name: 'Featherweight', lim: 145, h: 68.5 },
  { id: 'LW', name: 'Lightweight', lim: 155, h: 70 },
  { id: 'WW', name: 'Welterweight', lim: 170, h: 71.5 },
  { id: 'MW', name: 'Middleweight', lim: 185, h: 73 },
  { id: 'LHW', name: 'Light Heavyweight', lim: 205, h: 74.5 },
  { id: 'HW', name: 'Heavyweight', lim: 265, h: 76 },
];

const ATTRS = [
  ['str', 'Striking'], ['pow', 'Power'], ['grp', 'Grappling'], ['wre', 'Wrestling'],
  ['car', 'Cardio'], ['chn', 'Chin'], ['spd', 'Speed'], ['iq', 'Fight IQ'], ['def', 'Defense'],
];
const OVR_W = { str: .16, pow: .10, grp: .13, wre: .13, car: .12, chn: .09, spd: .10, iq: .08, def: .09 };

// Perks and traits only come out of packs (packs.js), each in level 1, 2 or 3. CV holds what a level is worth, and the card text reads the same numbers.
// cv(f, key): the worth of the level this fighter has, 0 without the card. Keys of the traits below start with t_
const CV = {
  heavyHands: [3, 5, 8], ironLungs: [4, 7, 10], granite: [4, 7, 10], tdMachine: [2, 4, 6], champHeart: [1, 2, 3], late: [2, 4, 6],
  subHunter: [8, 15, 25], counter: [6, 10, 15], killer: [6, 10, 15], scrambler: [5, 9, 14], gnp: [10, 17, 25], fastStart: [6, 10, 15], jab: [3, 5, 8], liver: [10, 18, 28], legs: [12, 20, 30], brawl: [4, 6, 9],
  chain: [3, 5, 8], hips: [8, 14, 22], guard: [12, 20, 30], cage: [10, 17, 25], skin: [4, 7, 10], wind: [3, 6, 9], fresh: [8, 13, 20], crowd: [10, 18, 28],
  t_ironChin: [3, 5, 8], t_koPower: [2, 3, 4], t_wrestler: [2, 4, 6], t_bjj: [2, 4, 6], t_gasTank: [4, 7, 10], t_quick: [3, 5, 8], t_cerebral: [3, 5, 8], t_hardWorker: [6, 10, 15], t_durable: [12, 20, 30], t_fastHealer: [12, 20, 30], t_showman: [10, 18, 28], t_cutter: [2, 4, 6], t_late: [12, 20, 30],
};
const cv = (f, k) => { const l = f.cl && f.cl[k]; return l ? CV[k][l - 1] : 0; };
// gym perks (gymcards.js): what the card on the gym's wall is worth, 0 when it is not there
const GV = {}, gc = k => { for (const id of (G && G.cd && G.cd.g) || []) if (id.slice(0, -1) === k) return GV[k][id.slice(-1) - 1]; return 0; };
const TRAITS = {
  ironChin:   { n: 'Iron Chin', d: v => `+${v} chin in fights and much harder to knock out` },
  koPower:    { n: 'KO Power', d: v => `Clean head shots: ${v}% extra chance to drop him` },
  wrestler:   { n: 'Natural Wrestler', d: v => `+${v} wrestling in fights, learns it ${v * 5}% faster` },
  bjj:        { n: 'BJJ Savant', d: v => `+${v} grappling in fights, learns it ${v * 5}% faster` },
  gasTank:    { n: 'Gas Tank', d: v => `+${v} cardio in fights` },
  quick:      { n: 'Fast Twitch', d: v => `+${v} speed in fights` },
  cerebral:   { n: 'Cerebral', d: v => `+${v} fight IQ in fights` },
  hardWorker: { n: 'Hard Worker', d: v => `Learns ${v}% more from training` },
  durable:    { n: 'Durable', d: v => `Gets injured ${v}% less in training` },
  fastHealer: { n: 'Fast Healer', d: v => `Injuries heal ${v}% faster` },
  showman:    { n: 'Showman', d: v => `Wins bring ${v}% more hype and fans` },
  cutter:     { n: 'Weight Bully', d: v => `Can cut ${v}% more weight without paying for it` },
  late:       { n: 'Late Bloomer', d: v => `Learns more from 27 to 33, fades ${v}% slower after 35` },
};

// Facilities: level 0..5. cost[l] = price to reach level l. up = weekly upkeep per level.
const FACS = [
  { id: 'size', n: 'Gym Size', d: 'Lock-up unit → Small unit → Warehouse → Training centre → Performance institute. More fighters, more members, higher rent.', cost: [0, 0, 9000, 28000, 75000, 170000], up: 0 },
  { id: 'mats', n: 'Mat Room', d: 'Grappling & wrestling space.', aff: { grp: 1, wre: 1 }, cost: [0, 1500, 6000, 16000, 40000, 90000], up: 30 },
  { id: 'bags', n: 'Striking Zone', d: 'Heavy bags, pads, speed bags.', aff: { str: 1, pow: .6, spd: .4 }, cost: [0, 1200, 5000, 14000, 35000, 80000], up: 25 },
  { id: 'cage', n: 'Sparring Cage', d: 'Boxing ring → full octagon. Sparring, IQ & defense.', aff: { iq: 1, def: 1, str: .3 }, cost: [0, 4000, 10000, 25000, 60000, 130000], up: 45 },
  { id: 'weights', n: 'Strength Room', d: 'Power and neck strength (chin).', aff: { pow: 1, chn: .5 }, cost: [0, 2000, 7000, 18000, 42000, 95000], up: 30 },
  { id: 'cardio', n: 'Conditioning', d: 'Treadmills, assault bikes, altitude room.', aff: { car: 1, spd: .5 }, cost: [0, 1800, 6500, 17000, 40000, 90000], up: 30 },
  { id: 'ice', n: 'Ice Baths', d: 'Each level: training builds 10% less fatigue, faster weekly recovery.', rec: 1, cost: [0, 2500, 8000, 20000, 0, 0], max: 3, up: 35 },
  { id: 'sauna', n: 'Sauna & Steam', d: 'Each level: 5% less training fatigue, safer weight cuts.', rec: 1, cost: [0, 3000, 9000, 22000, 0, 0], max: 3, up: 35 },
  { id: 'medical', n: 'Physio & Medical', d: 'Fewer injuries, faster healing.', cost: [0, 6000, 15000, 35000, 70000, 140000], up: 70 },
  { id: 'kitchen', n: 'Nutrition Center', d: 'Boosts diet plans and weight cuts.', cost: [0, 4000, 12000, 30000, 0, 0], max: 3, up: 40 },
  { id: 'youth', n: 'Youth Academy', d: 'Unlocks youth prospects (12-17).', cost: [0, 5000, 14000, 32000, 0, 0], max: 3, up: 60 },
  { id: 'scout', n: 'Scouting Office', d: 'Bigger, better recruit pool & accurate reports.', cost: [0, 3000, 9000, 24000, 55000, 0], max: 4, up: 50 },
  { id: 'amen', n: 'Members Lounge', d: 'Showers, lockers, branding. More members.', cost: [0, 2000, 7000, 20000, 50000, 110000], up: 35 },
];

const DIETS = [
  { id: 'basic', n: 'Self-managed', cost: 0, gain: 1, rec: 0, cut: 0 },
  { id: 'plan', n: 'Meal Plan', cost: 60, gain: 1.04, rec: 3, cut: 3 },
  { id: 'nutri', n: 'Nutritionist', cost: 180, gain: 1.08, rec: 6, cut: 6 },
  { id: 'elite', n: 'Elite Performance', cost: 450, gain: 1.13, rec: 10, cut: 10 },
];

// Training focuses: weights on attributes, fatigue added, injury risk
const FOCUS = {
  balanced:  { n: 'Balanced', w: { str: .5, pow: .3, grp: .5, wre: .5, car: .5, chn: .1, spd: .3, iq: .3, def: .4 }, fat: 14, inj: 1, st: 'mix' },
  striking:  { n: 'Striking', w: { str: 1.2, pow: .5, spd: .4, def: .5 }, fat: 15, inj: 1, st: 'bags' },
  grappling: { n: 'BJJ', w: { grp: 1.4, iq: .2 }, fat: 14, inj: 1.1, st: 'mats' },
  wrestling: { n: 'Wrestling', w: { wre: 1.4, car: .3 }, fat: 17, inj: 1.2, st: 'mats' },
  strength:  { n: 'Strength', w: { pow: 1.2, chn: .6 }, fat: 15, inj: 1, st: 'weights' },
  cardio:    { n: 'Conditioning', w: { car: 1.4, spd: .4 }, fat: 18, inj: .7, st: 'cardio' },
  sparring:  { n: 'Hard Sparring', w: { str: .5, def: .7, iq: .9, grp: .3, wre: .3, chn: .2 }, fat: 22, inj: 2.4, st: 'cage' },
  film:      { n: 'Film & Tech', w: { iq: 1, def: .6 }, fat: 6, inj: .2, st: 'mix' },
  rest:      { n: 'Rest', w: {}, fat: -25, inj: 0, st: 'rest' },
};

const PLANS = {
  balanced: 'Balanced', strike: 'Keep it standing', wrestle: 'Wrestle-heavy', grapple: 'Hunt the submission', pressure: 'Pressure & brawl', counter: 'Counter-strike',
};

const INJURIES = [
  { n: 'Bruised ribs', w: [2, 4], p: 22 }, { n: 'Sprained ankle', w: [2, 5], p: 18 }, { n: 'Deep cut', w: [2, 4], p: 12 },
  { n: 'Concussion', w: [4, 8], p: 9 }, { n: 'Broken hand', w: [6, 10], p: 9 }, { n: 'Pulled hamstring', w: [3, 6], p: 12 },
  { n: 'Torn MCL', w: [10, 18], p: 5 }, { n: 'Broken orbital', w: [10, 16], p: 3 }, { n: 'Herniated disc', w: [8, 20], p: 4 },
  { n: 'Torn ACL', w: [30, 44], p: 2 }, { n: 'Shoulder dislocation', w: [8, 14], p: 4 },
];

// Promotions
const PROMOS = [
  { id: 'jr', n: 'Junior Grappling Open', lvl: 'youth', tier: 0, col: '#4aa3ff', fee: 60, rep: .3, opp: [10, 30], desc: 'Grappling for juniors, 12 to 15.' },
  { id: 'jk', n: 'Schools Kickboxing Cup', lvl: 'youth', tier: 0, col: '#ffb24a', fee: 60, rep: .3, opp: [10, 30], desc: 'Light-contact kickboxing for juniors, 12 to 15.' },
  { id: 'jm', n: 'Junior MMA League', lvl: 'youth', tier: 0, col: '#55d98a', fee: 80, rep: .3, opp: [10, 30], desc: 'MMA with headguards for juniors, 12 to 15.' },
  { id: 'bkb', n: 'Underground Bare Knuckle', lvl: 'bk', tier: 1, col: '#8a5a3c', fee: 0, show: 250, win: 250, rep: 0, opp: [28, 48], desc: 'Unlicensed bare-knuckle scraps. Quick cash for 18+ amateurs, but cuts and broken hands are common. No effect on your MMA record.' },
  { id: 'smk', n: 'Backyard Smoker Series', lvl: 'amateur', tier: 0, col: '#9b8f7a', fee: 40, show: 0, win: 0, rep: .5, opp: [22, 40], desc: 'Unsanctioned-feel local amateur shows. Everyone starts here.' },
  { id: 'ram', n: 'Regional Amateur League', lvl: 'amateur', tier: 1, col: '#3fae6b', fee: 60, show: 0, win: 0, rep: 1, opp: [35, 51], req: f => amW(f) >= 2, reqT: '2+ amateur wins', belt: 1, desc: 'Sanctioned amateur circuit with a title.' },
  { id: 'ccc', n: 'City Cage Amateur Cup', lvl: 'amateur', tier: 0, col: '#6f9fb8', fee: 50, show: 0, win: 0, rep: .7, opp: [28, 46], desc: 'Busy city amateur nights. Good for getting rounds in.' },
  { id: 'nam', n: 'National Amateur MMA Federation', lvl: 'amateur', tier: 1, col: '#2fbf9f', fee: 80, show: 0, win: 0, rep: 1.4, opp: [41, 57], req: f => amW(f) >= 4, reqT: '4+ amateur wins', belt: 1, desc: 'The top amateur body. National title and the best amateur prospects.' },
  { id: 'icc', n: 'Iron Cage Semi-Pro', lvl: 'semipro', tier: 2, col: '#c98b2c', fee: 80, show: 250, win: 250, rep: 1.5, opp: [45, 60], belt: 1, desc: 'Semi-pro rules, small purses. Must be 18+.' },
  { id: 'scs', n: 'Steel Coast Semi-Pro', lvl: 'semipro', tier: 2, col: '#b0663a', fee: 100, show: 350, win: 350, rep: 1.8, opp: [51, 65], req: f => f.rec.semi.w >= 2, reqT: '2+ semi-pro wins', belt: 1, desc: 'Tougher semi-pro league with a respected belt and bigger purses.' },
  { id: 'ckr', n: 'Cage Kings Regional', lvl: 'pro', tier: 3, col: '#d2453a', fee: 450, show: 1200, win: 1200, rep: 2.5, opp: [62, 77], roster: 1, desc: 'Entry-level pro promotion with rankings and a belt.' },
  { id: 'vcl', n: 'Vanguard Combat League', lvl: 'pro', tier: 3, col: '#3f7fd8', fee: 600, show: 2000, win: 2000, rep: 3, opp: [66, 81], roster: 1, req: f => f.rec.pro.w >= 2, reqT: '2+ pro wins', desc: 'Regional pro league with streaming deals and a deep roster.' },
  { id: 'tfa', n: 'Titan Fighting Alliance', lvl: 'pro', tier: 4, col: '#7b5cff', fee: 900, show: 4000, win: 4000, rep: 5, opp: [71, 86], roster: 1, req: f => f.rec.pro.w >= 5 && f.hype >= 20, reqT: '5+ pro wins, hype 20+', desc: 'National stage. TV deals and real money.' },
  { id: 'gws', n: 'Global Warrior Series', lvl: 'pro', tier: 4, col: '#1fa88a', fee: 1200, show: 6000, win: 6000, rep: 6, opp: [75, 90], roster: 1, req: f => f.rec.pro.w >= 7 && f.hype >= 30, reqT: '7+ pro wins, hype 30+', desc: 'International tour with season-long rankings and TV money.' },
  { id: 'afc', n: 'Apex Fighting Championship', lvl: 'pro', tier: 5, col: '#e8c547', fee: 2000, show: 12000, win: 12000, rep: 10, opp: [80, 95], roster: 1, req: f => f.rec.pro.w >= 9 && f.hype >= 45, reqT: '9+ pro wins, hype 45+', desc: 'The biggest show on earth. Legends are made here.' },
];
const amW = f => f.rec.am.w + f.rec.semi.w;

const COACH_ROLES = [
  { id: 'head', n: 'Head Coach', aff: { iq: 1, def: .6 } },
  { id: 'striking', n: 'Striking Coach', aff: { str: 1, pow: .4, spd: .3 } },
  { id: 'bjj', n: 'BJJ Coach', aff: { grp: 1 } },
  { id: 'wrestling', n: 'Wrestling Coach', aff: { wre: 1 } },
  { id: 'sc', n: 'S&C Coach', aff: { car: 1, pow: .4, chn: .3 } },
];

const aN = w => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;
const SUBS = ['Rear-Naked Choke', 'Guillotine Choke', 'Armbar', 'Triangle Choke', 'Kimura', 'Arm-Triangle Choke', 'Heel Hook', "D'Arce Choke", 'Anaconda Choke'];
// weights per skin tone (same order as SKIN) so looks fit the fighter's country
const SKINW = { IRL: [4,1,0,0,0,0,4], POL: [4,1,0,0,0,0,4], SWE: [4,1,0,0,0,0,4], RUS: [4,2,1,0,0,0,3], ENG: [4,3,1,1,1,1,2], AUS: [4,3,1,1,1,1,2], USA: [3,3,2,2,2,2,1], NZL: [3,3,3,2,0,0,1], NGA: [0,0,0,1,3,4,0], JPN: [3,3,1,0,0,0,3], KOR: [3,3,1,0,0,0,3], CHN: [3,3,1,0,0,0,3], MEX: [1,3,4,2,1,0,0], BRA: [1,3,4,2,2,1,0] };
const skinFor = c => { const w = SKINW[c]; if (!w) return pick(SKIN); let r = R() * w.reduce((a, b) => a + b), i = 0; while ((r -= w[i]) > 0) i++; return SKIN[i]; };
const SKIN = ['#f1c9a5', '#e0ac85', '#c68e65', '#a86f4a', '#7d4f32', '#5a3a26', '#f5d5b8'];
const HAIR = ['#1b1410', '#3b2516', '#6b4423', '#a07240', '#d8b36a', '#222', '#8a3b1d'];
const SHORTS = ['#d2453a', '#2c6fd6', '#1f1f1f', '#e8c547', '#3fae6b', '#ffffff', '#7b5cff', '#ff7a1a', '#16a3a3'];
// wider name pools (local recruitment draws heavily on one country); merged into NAMES, duplicates ignored
(() => { const X = {
  USA: ['Kyle Ethan Shane Wyatt Austin Garrett Dominic Isaiah Caleb Malik Devin Brent Corey Grant Hunter Jordan Quinn Reggie Terrell Zach Owen Cole', 'Parker Reed Coleman Brooks Hayes Turner Bishop Lowry Walsh Sutton Dawson Pruitt Hollis Barker Kemp Rollins Vance Tatum Crowley Fenton Gaines Mercer'],
  BRA: ['Felipe Henrique Igor Leandro Marcelo Pedro Rodrigo Samuel Tiago Wesley Alan Davi Eduardo Fabio Gustavo Kaique', 'Pereira Costa Almeida Ribeiro Carvalho Gomes Martins Araujo Barbosa Rocha Dias Teixeira Moura Cardoso Nunes Freitas'],
  RUS: ['Artem Dmitri Ivan Kirill Maxim Nikita Pavel Sergei Vadim Yuri Akhmed Bekhan Hamzat Ibragim Khabib Zubair', 'Ivanov Petrov Smirnov Volkov Sokolov Orlov Morozov Kuznetsov Abdulaev Isaev Dudaev Khasanov Gasanov Saidov Umarov Zakharov'],
  MEX: ['Adrian Andres Cesar Emilio Ernesto Fernando Hector Ivan Javier Manuel Mario Oscar Pablo Raul Sergio Victor', 'Gonzalez Perez Sanchez Ramirez Flores Torres Rivera Gomez Diaz Cruz Reyes Morales Ortiz Ruiz Vargas Castillo'],
  IRL: ['Aidan Brendan Ciaran Colm Declan Eamon Fionn Kieran Niall Oisin Ronan Shane Tadhg Donal Killian Cathal', 'Ryan Kavanagh Brennan Nolan Dunne Lynch McCarthy Fitzgerald Healy Keane Moran Duffy Carroll Hogan Regan Sheridan'],
  ENG: ['Adam Ben Charlie Connor Dean Ellis Finley George Joe Kieran Liam Luke Mason Nathan Owen Reece Sam Scott Theo Will Alfie Billy Craig Jordan Kyle Marcus Toby Aaron', 'Archer Bailey Bennett Bradley Brooks Carter Cooper Dawson Ellis Foster Gibson Graham Harper Hayes Hunt Jennings Kemp Lawson Marsh Mills Morgan Parker Pearce Price Reeves Riley Shaw Turner Walker Webb'],
  JPN: ['Haruto Kazuki Kenta Masato Naoki Ren Riku Sho Sota Taiga Takumi Tatsuya Yamato Yusuke Daiki Genki', 'Kato Yoshida Yamada Sasaki Matsumoto Inoue Kimura Hayashi Shimizu Mori Ikeda Hashimoto Ishikawa Ogawa Okada Fujita'],
  NGA: ['Ade Babatunde Chinedu Damola Ifeanyi Jide Kayode Nnamdi Olumide Seun Tobi Uche Wale Yemi Bayo Ikenna', 'Ojo Adebayo Okoro Chukwu Afolabi Nnamdi Oyelaran Ibekwe Olawale Ezeh Akinola Uzor Fashola Obi Nwachukwu Adeleke'],
  AUS: ['Ash Brody Cam Corey Flynn Hamish Jayden Kane Lachlan Nate Reece Sam Tom Ty Zac Bailey', 'Campbell Clarke Douglas Fisher Gordon Hall Hughes Kelly Lawson McKenzie Morris Patterson Ross Stewart Thompson Wallace'],
  POL: ['Adam Bartosz Dawid Filip Grzegorz Jakub Krzysztof Michal Pawel Szymon Tomasz Wojciech', 'Wozniak Kaminski Kowalczyk Szymanski Dabrowski Kozlowski Jankowski Mazur Krawczyk Piotrowski Grabowski Pawlak'],
  KOR: ['Dong-hyun Jae-won Ji-hoon Sang-woo Sung-min Tae-yang Woo-jin Young-soo Hyun-woo Jin-ho', 'Yoon Jang Lim Han Oh Seo Shin Kwon Hwang Ahn'],
  NZL: ['Ben Jacob Liam Manaia Nikau Rawiri Sione Tama Wiremu Zane Josh Rua', 'Smith Brown Wilson Thompson Henare Karaka Hohaia Tamihana Rangi Paewai Maaka Horomona'],
  SWE: ['Anton Axel Emil Filip Gustav Hugo Isak Johan Lukas Nils Viktor Albin', 'Johansson Karlsson Larsson Olsson Persson Svensson Eriksson Lindberg Sandberg Wallin Ekstrom Nyberg'],
  CHN: ['Bo Chen Feng Gang Jian Jun Kai Lei Ming Peng Qiang Tao', 'Li Yang Zhou Wu Xu Sun Ma Zhu Hu Guo Lin He'],
}; for (const [c, [f, l]] of Object.entries(X)) if (NAMES[c]) { for (const n of f.split(' ')) if (!NAMES[c].f.includes(n)) NAMES[c].f.push(n); for (const n of l.split(' ')) if (!NAMES[c].l.includes(n)) NAMES[c].l.push(n); } })();
// the record that never goes away: this gym and every gym you gave up. The game itself (goals, story, tiers) counts from the last prestige
const atRec = (g = G) => { const c = g.clubRec || {}, r = { w: c.w || 0, l: c.l || 0, d: c.d || 0, ti: g.titles || 0 }; for (const x of g.past || []) for (const k in r) r[k] += x[k] || 0; return r; };
