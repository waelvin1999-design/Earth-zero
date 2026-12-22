// lifemode_data.js — data tables for Legacy mode: traits, school, degrees, careers, fight actions, goals, activities.
window.LIFE_DATA = (() => {
  // id: [icon, name, description, modifiers]. Multipliers: gain, hurt, inj, fame, love, luck, job. Additions: tal, dis, sma, hap, age, big (title fights); cap = skill ceilings.
  const TRAITS = {
    natural: ['⚡', 'Natural', 'Learns every skill faster', { gain: 1.15 }], iron: ['🪨', 'Iron chin', 'Very hard to knock out', { cap: { chin: 11 }, hurt: .8 }], glass: ['🥛', 'Glass jaw', 'Punches hurt you more', { cap: { chin: -14 }, hurt: 1.2 }], engine: ['🫁', 'Big engine', 'Never gets tired', { cap: { car: 11 } }], heavy: ['🔨', 'Heavy hands', 'Born to knock people out', { cap: { pow: 11 } }], bendy: ['🪢', 'Bendy', 'Made for submissions', { cap: { bjj: 11 } }], strong: ['🐂', 'Farm strong', 'Made for wrestling', { cap: { wre: 11 } }], sharp: ['🎯', 'Sharp eyes', 'Made for striking', { cap: { str: 11 } }],
    charm: ['😎', 'Charmer', 'People like you quickly', { love: 1.4, fame: 1.2 }], hot: ['🌋', 'Hot-headed', 'Hits harder, thinks later', { dis: -14, cap: { pow: 5 } }], cool: ['🧊', 'Ice cold', 'At your best in title fights', { big: 4 }], bright: ['🧠', 'Bright', 'School is easy for you', { sma: 20, job: 1.2 }], early: ['🌅', 'Early bloomer', 'Peaks young, fades young', { gain: 1.2, age: -3 }], late: ['🌇', 'Late bloomer', 'Slow start, long career', { gain: .93, age: 4 }], rubber: ['🧽', 'Rubber bones', 'Rarely gets injured', { inj: .5 }], brittle: ['🦴', 'Brittle', 'Gets injured more often', { inj: 1.5 }],
    lucky: ['🍀', 'Lucky', 'Gambles tend to pay off', { luck: .12 }], sunny: ['☀️', 'Sunny', 'Hard to keep you down', { hap: 9 }], worry: ['🌧️', 'Worrier', 'Struggles with dark moods', { hap: -9, dis: 6 }], stub: ['🐐', 'Stubborn', 'Huge discipline, hard to coach', { dis: 14, love: .8 }],
    // earned during life
    heart: ['❤️‍🔥', 'Warrior\'s heart', 'Won a fight you were losing badly', { big: 2, fame: 1.1 }], villain: ['😈', 'Villain', 'The crowd loves to hate you', { fame: 1.3 }], hero: ['🦸', 'People\'s champion', 'The crowd carries you', { fame: 1.15, big: 2 }], wise: ['🦉', 'Ring wise', 'Twenty-five pro fights of experience', { big: 2, hurt: .9 }], 
    killer: ['🔪', 'Finisher', 'Stops hurt opponents', { ko: 1.18 }, 1], ghost: ['👻', 'Ghost', 'Very hard to hit cleanly', { eva: .92 }, 1], ribs: ['🫁', 'Rib breaker', 'Body work drains far more', { body: 1.3 }, 1], clutch: ['⏱️', 'Championship rounds', 'Stronger in the last round', { last: 2 }, 1], shrewd: ['🤑', 'Shrewd', 'Bigger purses', { purse: 1.12 }, 1], street: ['🐺', 'Streetwise', 'Better at crime, harder to catch', { street: .07 }, 1], showm: ['🎪', 'Showman', 'Fame comes faster', { fame: 1.25 }, 1],
    scarred: ['🩹', 'Scarred', 'Cuts open more easily', { hurt: 1.08 }],
  };
  const BORN = Object.keys(TRAITS).slice(0, 20), CLASH = [['iron', 'glass'], ['early', 'late'], ['rubber', 'brittle'], ['sunny', 'worry'], ['hot', 'cool']];
  // school clubs: id: [icon, name, text, yearly effects]
  const CLUBS = { wrest: ['🤼', 'Wrestling team', 'Takedowns and toughness', 'wre+2 dis+1'], box: ['🥊', 'Boxing club', 'Hands and footwork', 'str+2 chin+1'], judo: ['🥋', 'Judo', 'Throws and holds', 'bjj+1 wre+1 dis+1'], foot: ['⚽', 'Football', 'Fitness and friends', 'car+2 hap+2 friend+3'], swim: ['🏊', 'Swimming', 'Lungs and health', 'car+2 hea+2'], drama: ['🎭', 'Drama group', 'Confidence in front of a crowd', 'hap+3 fam+1'], chess: ['♟️', 'Chess club', 'Thinking ahead', 'sma+3 dis+1'] };
  // degrees: id: [icon, name, smarts needed, yearly cost, text]
  const DEG = { sport: ['🏃', 'Sports science', 40, 6000, 'Better training for life'], biz: ['📊', 'Business', 50, 8000, 'Better deals and better jobs'], law: ['⚖️', 'Law', 68, 9000, 'Nobody will ever cheat you on a contract'], art: ['🎬', 'Acting', 30, 7000, 'Opens the door to film work'], med: ['🩻', 'Physiotherapy', 60, 9000, 'Heals injuries, gives a good job'] };
  // careers: id: [icon, name, min age, smarts, degree, heavy, [[title, pay] x4], special]
  const JOBS = {
    shop: ['🛒', 'Shop work', 16, 0, 0, 0, [['Shop assistant', 13000], ['Supervisor', 19000], ['Store manager', 31000], ['Area manager', 52000]]],
    door: ['🚪', 'Security', 18, 0, 0, 1, [['Nightclub doorman', 17000], ['Head doorman', 25000], ['Bodyguard', 44000], ['Security boss', 75000]]],
    site: ['🏗️', 'Building', 17, 0, 0, 1, [['Labourer', 21000], ['Bricklayer', 30000], ['Site foreman', 43000], ['Contractor', 78000]]],
    chef: ['👨‍🍳', 'Kitchen', 16, 15, 0, 1, [['Pot washer', 13000], ['Line cook', 22000], ['Head chef', 41000], ['Restaurant owner', 90000]]],
    pt: ['💪', 'Fitness', 18, 30, 0, 0, [['Gym helper', 15000], ['Personal trainer', 25000], ['Fitness coach', 40000], ['Trainer to the stars', 85000]]],
    fire: ['🚒', 'Fire service', 20, 42, 0, 1, [['Trainee firefighter', 25000], ['Firefighter', 35000], ['Crew leader', 46000], ['Fire chief', 72000]]],
    phys: ['🩻', 'Physio', 21, 50, 'med', 0, [['Junior physio', 28000], ['Physio', 40000], ['Team physio', 62000], ['Clinic owner', 120000]]],
    off: ['🗂️', 'Business', 21, 45, 'biz', 0, [['Office junior', 26000], ['Manager', 45000], ['Director', 90000], ['Chief executive', 230000]]],
    law: ['⚖️', 'Law', 21, 65, 'law', 0, [['Trainee lawyer', 32000], ['Lawyer', 68000], ['Partner', 140000], ['Judge', 190000]]],
    act: ['🎬', 'Acting', 21, 20, 'art', 0, [['Extra', 9000], ['Soap regular', 38000], ['Film actor', 130000], ['Movie star', 600000]]],
    coachj: ['📋', 'Coaching', 20, 0, 0, 0, [['Assistant coach', 20000], ['Fight coach', 38000], ['Head coach', 70000], ['Coach of champions', 160000]], 'fights'],
    ref: ['🧑‍⚖️', 'Refereeing', 26, 30, 0, 0, [['Local referee', 18000], ['Licensed referee', 34000], ['Title-fight referee', 80000], ['Head of officials', 125000]], 'ret'],
    tv: ['🎙️', 'TV', 24, 25, 0, 0, [['Studio guest', 30000], ['Fight analyst', 85000], ['Lead commentator', 190000], ['Face of the sport', 420000]], 'fame'],
  };
  // fight actions: [id, icon, name, position, attack weights, defence weights, damage, wind, moves to, extras, success texts]
  // extras: k = knockout chance, s = submission chance, risk = how much a miss costs, rec = wind back, legs = drains him, safe = easier
  const S = { str: .7, car: .3 }, P = { pow: .6, str: .4 }, DS = { str: .5, chin: .2, car: .3 }, W = { wre: .75, car: .25 }, G = { bjj: .7, wre: .3 }, DG = { bjj: .65, wre: .35 };
  const ACT = [
    ['jab', '👊', 'Jab', 'stand', S, DS, 5, 6, 0, { risk: .7, safe: 3 }, ['Your jab snaps his head back.', 'Jab, jab, jab. He cannot get set.']],
    ['combo', '🥊', 'Combination', 'stand', S, DS, 9, 11, 0, { k: 1, risk: 1 }, ['Three punches land clean.', 'You go body, body, head. He grunts.']],
    ['power', '💥', 'Power shot', 'stand', P, { chin: .5, str: .5 }, 15, 15, 0, { k: 2.4, risk: 1.6, safe: -3 }, ['A huge right hand lands. His legs wobble.', 'You load up and it connects. The crowd gasps.']],
    ['shoot', '🤼', 'Takedown', 'stand', W, W, 4, 13, 'top', { risk: .8 }, ['You drive through his hips and put him down.', 'You catch a kick and dump him.']],
    ['clinch', '🫂', 'Clinch', 'stand', { wre: .5, pow: .5 }, { wre: .5, str: .5 }, 3, 8, 'clinch', { risk: .8, safe: 1 }, ['You tie him up on the cage.', 'You smother him and lean on him.']],
    ['body', '🫁', 'Body work', 'stand', S, { car: .5, str: .5 }, 6, 8, 0, { body: 16, k: .5, risk: .9, safe: 1 }, ['Two hooks to the ribs. You hear the air leave him.', 'You dig to the body. His hands drop.', 'Right hand to the stomach. He takes a step back.']],
    ['circle', '🌀', 'Circle and breathe', 'stand', { car: .6, str: .4 }, { car: .4, str: .6 }, 2, -9, 0, { risk: .55, safe: 4 }, ['You make him miss and get your wind back.', 'You slide out of range. He sighs.']],
    ['knee', '🦵', 'Knees', 'clinch', { pow: .5, str: .5 }, { chin: .4, wre: .6 }, 9, 10, 0, { k: 1.3, risk: 1 }, ['A knee digs into his ribs.', 'You pull his head down onto your knee.']],
    ['dirty', '👊', 'Dirty boxing', 'clinch', { str: .5, pow: .5 }, { str: .5, wre: .5 }, 6, 7, 0, { risk: .7, safe: 2 }, ['Short uppercuts, inside. Ugly and good.', 'You frame his face and punch.']],
    ['cbody', '🫁', 'Punch the body', 'clinch', { str: .5, pow: .5 }, { car: .5, wre: .5 }, 5, 6, 0, { body: 13, risk: .7, safe: 2 }, ['Short hooks under his elbows, again and again.', 'You work his ribs against the cage.']],
    ['trip', '🦶', 'Trip', 'clinch', W, W, 4, 9, 'top', { risk: .8, safe: 1 }, ['You hook his leg and he falls under you.', 'A lovely inside trip.']],
    ['push', '🙌', 'Break away', 'clinch', { car: .5, pow: .5 }, W, 1, 3, 'stand', { risk: .6, safe: 6 }, ['You shove him off and reset.']],
    ['gnp', '🔨', 'Ground and pound', 'top', { pow: .4, wre: .6 }, { bjj: .5, chin: .2, wre: .3 }, 11, 11, 0, { k: 1.6, risk: .7 }, ['You posture up and drop punches.', 'Elbow, punch, elbow. He covers up.']],
    ['gbody', '🫁', 'Elbow the ribs', 'top', { pow: .4, wre: .6 }, { bjj: .5, car: .5 }, 6, 7, 0, { body: 14, risk: .5, safe: 2 }, ['Your elbow finds the same rib three times.', 'He cannot get a full breath under you.']],
    ['hold', '🧱', 'Hold him down', 'top', W, { bjj: .4, wre: .6 }, 3, 3, 0, { risk: .3, safe: 5, ctl: 6 }, ['You are a wet blanket. He goes nowhere.', 'Heavy hips. The clock runs.']],
    ['back', '🎒', 'Take his back', 'top', G, DG, 3, 9, 'back', { risk: .8 }, ['He turns, and you are on his back.', 'You slide the hooks in.']],
    ['sub', '🐍', 'Look for a submission', 'top', G, DG, 3, 11, 0, { s: 1, risk: 1.1 }, ['You nearly have the arm.', 'He escapes a choke by an inch.']],
    ['standup', '🧍', 'Get up', 'bottom', { wre: .5, car: .5 }, W, 1, 11, 'stand', { risk: .8, safe: 2 }, ['You wall-walk and get back up.', 'You explode to your feet.']],
    ['sweep', '🔄', 'Sweep', 'bottom', G, { wre: .7, bjj: .3 }, 3, 11, 'top', { risk: 1 }, ['You flip him over. Now you are on top.', 'You bridge and roll him.']],
    ['gsub', '🪤', 'Attack from your back', 'bottom', { bjj: 1 }, DG, 3, 9, 0, { s: 1, risk: 1.2 }, ['Your legs climb high. He has to back out.', 'You threaten an arm. He panics.']],
    ['cover', '🛡️', 'Cover up', 'bottom', { chin: .5, bjj: .5 }, { pow: .5, wre: .5 }, 0, -7, 0, { risk: .45, safe: 4 }, ['You stay tight and he hits gloves.']],
    ['choke', '🐍', 'Go for the choke', 'back', G, DG, 3, 10, 0, { s: 2, risk: .8 }, ['Your arm is under his chin. He fights the hands.', 'It is on the jaw. So close.']],
    ['bpunch', '🔨', 'Punch from the back', 'back', { pow: .5, bjj: .5 }, { chin: .5, bjj: .5 }, 8, 8, 0, { k: 1, risk: .5 }, ['You flatten him out and punch.', 'Short shots around his guard.']],
    ['bhold', '🧱', 'Stay on his back', 'back', G, DG, 2, 2, 0, { risk: .2, safe: 5, ctl: 7 }, ['You ride him like a rucksack.']],
  ];
  // learnable moves: as above, plus [skill, minimum] at the end
  const MOVES = [
    ['calf', '🦵', 'Calf kick', 'stand', S, DS, 7, 7, 0, { legs: 12, risk: .8, safe: 1 }, ['You chop his calf. He switches stance.', 'Another calf kick. He is limping.'], ['str', 25]],
    ['bkick', '🦶', 'Body kick', 'stand', S, { car: .5, str: .5 }, 10, 11, 0, { body: 22, k: 1, risk: 1.2 }, ['Your shin folds around his ribs. You can hear it in the cheap seats.'], ['str', 38]],
    ['liver', '🫳', 'Liver shot', 'stand', { str: .6, pow: .4 }, { car: .6, str: .4 }, 11, 11, 0, { k: 2, body: 18, risk: 1.1 }, ['It lands under the elbow. He folds, then straightens. Just.'], ['str', 45]],
    ['head', '🌪️', 'Head kick', 'stand', { str: .8, pow: .2 }, DS, 16, 15, 0, { k: 3.2, risk: 1.7, safe: -5 }, ['Shin meets temple. He staggers.'], ['str', 55]],
    ['spin', '💫', 'Spinning backfist', 'stand', { str: .5, pow: .5 }, { str: .7, chin: .3 }, 14, 13, 0, { k: 2.8, risk: 1.8, safe: -4 }, ['You spin. He does not see it.'], ['str', 50]],
    ['upper', '⬆️', 'Uppercut', 'stand', P, { chin: .4, wre: .6 }, 12, 11, 0, { k: 2, risk: 1.2 }, ['He ducks right into it.'], ['pow', 40]],
    ['fly', '🦘', 'Flying knee', 'stand', { pow: .6, car: .4 }, { str: .5, chin: .5 }, 18, 19, 0, { k: 4, risk: 2.1, safe: -7 }, ['You take off. It lands on the way down.'], ['pow', 58]],
    ['coun', '🎯', 'Slip and counter', 'stand', { str: .7, car: .3 }, { str: .4, pow: .6 }, 11, 7, 0, { k: 1.9, risk: 1 }, ['He swings, you are not there, then you are.'], ['str', 60]],
    ['blast', '🚂', 'Blast double', 'stand', { wre: .7, pow: .3 }, W, 8, 15, 'top', { risk: 1, k: .4 }, ['You hit him like a van. Down he goes.'], ['wre', 45]],
    ['single', '🪝', 'Single leg', 'stand', W, { wre: .6, car: .4 }, 3, 9, 'top', { risk: .6, safe: 2 }, ['You have the leg. You run the pipe.'], ['wre', 28]],
    ['snap', '🫳', 'Snap to the back', 'stand', { wre: .6, bjj: .4 }, W, 2, 12, 'back', { risk: 1 }, ['You snap him down and spin behind.'], ['wre', 62]],
    ['guil', '🦑', 'Guillotine', 'stand', G, DG, 2, 11, 0, { s: 1.7, risk: 1.2 }, ['You wrap his neck. His feet leave the floor.'], ['bjj', 35]],
    ['celb', '🔪', 'Clinch elbows', 'clinch', { str: .7, pow: .3 }, { str: .5, wre: .5 }, 12, 9, 0, { k: 1.8, risk: 1, cut: 1 }, ['The elbow opens a cut over his eye.'], ['str', 48]],
    ['throw', '🥋', 'Hip throw', 'clinch', { wre: .6, bjj: .4 }, W, 9, 11, 'top', { risk: .9 }, ['Over your hip and into the floor.'], ['wre', 40]],
    ['dars', '🪢', 'Standing choke', 'clinch', G, DG, 2, 10, 0, { s: 1.7, risk: .9 }, ['You squeeze. He goes very quiet.'], ['bjj', 52]],
    ['elb', '🔪', 'Ground elbows', 'top', { pow: .5, wre: .5 }, { bjj: .5, chin: .5 }, 14, 12, 0, { k: 2.2, risk: .8, cut: 1 }, ['The elbow slices. Blood everywhere.'], ['pow', 45]],
    ['armt', '🔺', 'Arm triangle', 'top', G, DG, 3, 12, 0, { s: 2, risk: .9 }, ['Head and arm trapped. He turns purple.'], ['bjj', 48]],
    ['kimu', '🗝️', 'Kimura', 'top', { bjj: .6, wre: .4 }, DG, 4, 11, 0, { s: 1.7, risk: .8 }, ['His shoulder creaks. He rolls out.'], ['bjj', 36]],
    ['cruc', '✝️', 'Crucifix', 'top', { wre: .6, bjj: .4 }, DG, 15, 14, 0, { k: 2.8, risk: 1.1, safe: -3 }, ['Both his arms are pinned. You do not stop.'], ['wre', 66]],
    ['tri', '🔻', 'Triangle', 'bottom', { bjj: 1 }, DG, 3, 11, 0, { s: 2, risk: 1.1 }, ['Your legs lock around his neck.'], ['bjj', 44]],
    ['armb', '💪', 'Armbar', 'bottom', { bjj: 1 }, DG, 4, 10, 0, { s: 1.8, risk: 1.1 }, ['You swing to the arm. He yanks it free.'], ['bjj', 32]],
    ['heel', '🦿', 'Heel hook', 'bottom', { bjj: 1 }, { bjj: 1 }, 6, 12, 0, { s: 2.6, risk: 1.6, legs: 8 }, ['You dive on the leg. He yelps.'], ['bjj', 64]],
    ['upk', '🐴', 'Upkick', 'bottom', P, { chin: .5, wre: .5 }, 13, 9, 'stand', { k: 2.2, risk: 1.2, safe: -3 }, ['Your heel meets his jaw. You scramble up.'], ['pow', 50]],
    ['rnc', '🐍', 'Rear naked choke', 'back', { bjj: .85, wre: .15 }, DG, 3, 9, 0, { s: 3.2, risk: .7 }, ['The arm is all the way under.'], ['bjj', 46]],
    ['bodyt', '🔗', 'Body triangle', 'back', G, DG, 6, 6, 0, { risk: .2, safe: 5, ctl: 8, legs: 10 }, ['You squeeze the air out of him.'], ['bjj', 40]],
  ];
  // life goals: id: [icon, text, progress(L) 0..1, reward effects]
  const pw = L => L.rec.pro.w, GOALS = {
    champ: ['🏆', 'Become world champion', L => L.belts.length ? 1 : L.lvl === 'pro' ? Math.max(0, 1 - L.bestRank / 150) * .9 : 0], win20: ['🥊', 'Win 20 professional fights', L => pw(L) / 20], ko10: ['💥', 'Finish 12 opponents', L => L.ko / 12], million: ['💰', 'Have £1 million in the bank', L => L.money / 1e6], fam3: ['👨‍👩‍👧', 'Raise three children', L => L.kids.length / 3], loved: ['❤️', 'Stay married for 20 years', L => (L.myrs || 0) / 20], villa: ['🏝️', 'Own a beach villa', L => L.assets.some(a => a.id === 'villa') ? 1 : L.money / 1.4e6], deg: ['🎓', 'Get a degree', L => (L.deg || []).length ? 1 : L.study ? .5 : 0], boss: ['👔', 'Reach the top of a career', L => L.topjob ? 1 : (L.jl || 0) / 3], king: ['👑', 'Train a world champion in your own gym', L => (L.made || 0) ? 1 : L.biz ? .3 : 0], rival: ['🔥', 'Beat your rival three times', L => (L.rivw || 0) / 3], fame: ['⭐', 'Reach 80 fame', L => L.fam / 80], moves: ['📖', 'Learn 15 special moves', L => Object.keys(L.mv || {}).length / 15], saint: ['😇', 'Be remembered as a good person', L => (L.kar - 50) / 40],
  };
  // injuries: name, skill it affects, years to heal by itself, surgery cost
  const INJ = [['Broken hand', 'str', 1, 4000], ['Torn knee ligament', 'wre', 2, 9000], ['Dislocated shoulder', 'wre', 1, 6000], ['Broken nose', 'chin', 1, 1500], ['Cracked ribs', 'car', 1, 1000], ['Torn elbow', 'bjj', 1, 5000], ['Slipped disc', 'pow', 2, 11000], ['Broken foot', 'car', 1, 3000]];
  const NAT = { warm: ['Warm', 1.25, 'loves a long chat'], stub: ['Stubborn', .8, 'never says sorry first'], funny: ['Funny', 1.15, 'has a joke for everything'], jeal: ['Jealous', .9, 'keeps score'], quiet: ['Quiet', 1, 'says little, means it'], proud: ['Proud', .9, 'hates asking for help'], wild: ['Wild', 1.05, 'always has a plan, usually bad'] };
  return { TRAITS, BORN, CLASH, CLUBS, DEG, JOBS, ACT, MOVES, GOALS, INJ, NAT };
})();
