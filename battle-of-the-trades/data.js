'use strict';
/* Everything tunable lives here: trades, customers, maps, waves, weather, deals, crews, the firm and awards. */
const tea=(n,d,c)=>({name:'Fire Rate',ups:[['Cuppa','Works 20% faster',90],['Strong Brew','Works 45% faster',210],['Endless Tea','Works 80% faster',480],[n,d,c]]});
/* Each track has three levels, then a Master upgrade. A trade can only ever hold ONE Master. */
const TRADES={
 carp:{name:'Carpenter',cost:120,range:150,lock:1,job:'Fast nails. Shatters set customers.',paths:[
  {name:'Trigger',ups:[['Quick Trigger','Fires faster',90],['Drum Mag','Fires much faster',210],['Twin Guns','Two guns, non-stop nails',620],['Belt Feed','Twice as many nails again',1900]]},
  {name:'Piercing',ups:[['Long Nails','Pierce 3 customers',100],['Steel Nails','Pierce 5, double damage',260],['Roofing Spikes','Pierce 10, ignore armour',700],['Rail Spikes','Pierce 30, massive damage',2100]]},
  {name:'Range',ups:[['Tape Measure','Reaches further',70],['Laser Level','Reaches much further',160],['Site Survey','Huge reach',360],['Eyes Everywhere','Hits anyone on site, +40% damage',1500]]}],sp:['Nail Storm','Spins round firing nails everywhere',450,4]},
 plas:{name:'Plasterer',cost:140,range:128,lock:1,job:'Slows customers, then sets them solid.',paths:[
  {name:'Quick Set',ups:[['Warm Mix','Plaster sets sooner',110],['Brittle Mix','Set customers take +60% damage',260],['Flash Set','Near-instant set, +120% damage',640],['Showpiece','+200% damage, shatters hit 2.5x',1900]]},
  {name:'Full Skim',ups:[['Big Trowel','Bigger splat, coats some path',120],['Two Coats','Longer, lasting stretch',280],['Full Skim','Coats a huge stretch of path',600],['Endless Skim','Coats nearly half the route',1700]]},
  tea('Three Trowels','Flicks three lots at once',1500)],sp:['Mega Mix','Gets the bucket out, whisks up, and plasters the whole site',500,5]},
 brick:{name:'Bricklayer',cost:160,range:140,lock:1,job:'Heavy bricks. Good against armour.',paths:[
  {name:'Heavy Bricks',ups:[['Engineering Brick','Hits harder',110],['Breeze Block','Much harder, knocks back',290],['Concrete Lintel','Crushing splash damage',720],['Kerbstone King','Flattens whole groups',2200]]},
  {name:'Bouncing',ups:[['Skimmer','Bounces to 2 more customers',110],['Ricochet','Bounces to 4 more',260],['Zigzag','Bounces to 8 more',620],['Never Lands','Bounces to 14 more',1800]]},
  tea('Hod Full','Throws three at once',1700)],sp:['Brick Rain','Tips a whole pallet over the site',500,4]},
 plum:{name:'Plumber',cost:170,range:135,lock:1,job:'Soaks and pushes back. Sets up electric.',paths:[
  {name:'Pressure',ups:[['Booster Pump','Pushes back further',110],['Mains Feed','More push and damage',270],['Burst Main','Huge push and damage',680],['Fire Main','Washes them halfway home',2000]]},
  {name:'Wide Spray',ups:[['Fan Nozzle','Wider spray',100],['Shower Head','Wider still, soaks longer',240],['Sprinkler','Sprays all the way round',640],['Monsoon','Longer reach, soaks for ages',1500]]},
  tea('Boiler Fed','Scalding water keeps hurting',1600)],sp:['Burst Pipe','Floods the site, soaks and washes everyone back',450,3]},
 elec:{name:'Electrician',cost:220,range:135,lock:1,job:'Shock jumps between customers. Triple if wet.',paths:[
  {name:'More Jumps',ups:[['Extension Lead','5 targets',150],['Ring Main','8 targets, longer jumps',330],['Whole Grid','14 targets, longer jumps',780],['Power Station','30 targets, giant jumps',2000]]},
  {name:'High Voltage',ups:[['Fat Cable','More damage',160],['Three Phase','More damage and stuns',380],['Substation','Massive damage, long stun',900],['Pylon','Colossal damage, stuns bosses',2600]]},
  tea('Overclocked','Works 170% faster',1900)],sp:['Power Surge','Shocks the whole site again and again',600,3]},
 paint:{name:'Painter',cost:150,range:130,lock:2,job:'Painted customers take extra damage from everyone.',paths:[
  {name:'Gloss',ups:[['Undercoat','Painted: +30% damage taken',110],['Satin','+42% damage taken',260],['High Gloss','+60% damage taken',650],['Masterpiece','Painted customers take double',2000]]},
  {name:'Fumes',ups:[['Strong Smell','Paint hurts over time',110],['Solvent','Hurts a lot more',270],['Two-Part Mix','Serious fumes',660],['Industrial Grade','Unbearable fumes that spread',1900]]},
  tea('Spray Gun','Works 170% faster',1500)],sp:['Colour Bomb','Covers the whole site in paint',500,4]},
 roof:{name:'Roofer',cost:260,range:245,lock:3,job:'Long-range slates that knock armour off.',paths:[
  {name:'Heavy Slate',ups:[['Welsh Slate','Much more damage',180],['Ridge Tile','Huge damage',420],['Capstone','Enormous damage',950],['Weathercock','One slate, one customer',2600]]},
  {name:'Hot Tar',ups:[['Tar Pot','Leaves sticky, burning tar',160],['Big Brush','Longer, hotter patch',340],['Felt Torch','Serious burning',760],['Tar Lake','Covers a vast stretch',2000]]},
  tea('Slate Cannon','Works 170% faster',2000)],sp:['Slate Storm','Slates rain on the toughest customers',600,4]},
 fore:{name:'Foreman',cost:300,range:120,lock:4,job:'Boosts nearby trades. Finds hidden customers.',paths:[
  {name:'Motivation',ups:[['Pep Talk','Nearby trades 20% faster',200],['Deadline','30% faster',420],['Bonus Scheme','45% faster',900],['Site Legend','80% faster',2600]]},
  {name:'Clipboard',ups:[['Snag List','Nearby trades +10% damage',200],['Method Plan','+20% damage',420],['Gantt Chart','+35% damage',900],['The Blueprint','+70% damage',2600]]},
  {name:'Paperwork',ups:[['Invoices','Earns £40 a round',180],['Final Demands','Earns £90 a round',380],['Retainer Deal','Earns £190 a round',800],['Empire','£480 a round, nearby cash drops +40%',2000]]}],sp:['Overtime','Every trade works at double speed',650,6]}};
const SPCD=35,MASTER=4;
/* ---------- customers ---------- */
const FOES={
 leak:{n:'Haggler',d:'The everyday customer. Wants ten percent off.',hp:3,sp:62,pay:5,r:15,dmg:1,mass:1,sz:114,art:['haggler','shopper']},
 rat:{n:'Rusher',d:'Needs it done yesterday. Very quick.',hp:2.5,sp:122,pay:6,r:14,dmg:1,mass:.8,sz:108,art:['rusher','jogger']},
 rust:{n:'Landlord',d:'A briefcase stops nails and water. Bricks, slates and electric get through.',hp:11,sp:42,pay:12,r:19,dmg:3,mass:2.4,arm:1,sz:128,art:['landlord']},
 mold:{n:'Family',d:'Splits into smaller groups when hit hard enough.',hp:7,sp:50,pay:5,r:16,dmg:2,mass:1.2,sz:108,art:['mum']},
 wire:{n:'DIYer',d:'Rubber boots and gloves. Electric does nothing.',hp:9,sp:70,pay:12,r:17,dmg:2,mass:1,sz:114,art:['diyer']},
 nan:{n:'Nan',d:'Hands out sweets that heal everyone near her. Get her first.',hp:14,sp:44,pay:16,r:16,dmg:2,mass:1.1,sz:110,art:['nan']},
 influ:{n:'Influencer',d:'Live-streaming. Everyone nearby speeds up.',hp:9,sp:74,pay:14,r:15,dmg:2,mass:.9,sz:112,art:['influ']},
 ghost:{n:'The Ghoster',d:'Stops answering and fades away. Soak, paint or plaster them, or use a Foreman.',hp:8,sp:78,pay:14,r:15,dmg:2,mass:.9,sz:112,art:['ghost']},
 insp:{n:'Safety Inspector',d:'Protects everyone nearby. Cannot be set in plaster.',hp:20,sp:46,pay:20,r:18,dmg:3,mass:1.8,sz:120,art:['insp']},
 boss:{n:'The Nightmare Client',d:'One-star reviews stop your trades working.',hp:84,sp:29,pay:220,r:34,dmg:15,mass:14,arm:1,sz:196,art:['boss'],boss:1,cry:'"Wait until my friends hear about this!"'},
 soli:{n:'The Solicitor',d:'Shouts OBJECTION! and shrugs off everything for a moment.',hp:98,sp:30,pay:300,r:34,dmg:20,mass:14,sz:190,art:['soli'],boss:1,cry:'"I call my witnesses!"'},
 dev:{n:'The Developer',d:'Charges down the path and buys out your best trade.',hp:118,sp:30,pay:400,r:36,dmg:25,mass:16,arm:1,sz:200,art:['dev'],boss:1,cry:'"Everyone has a price!"'},
 tax:{n:'The Taxman',d:'Takes your cash as he walks. Beat him to get it back.',hp:190,sp:26,pay:600,r:36,dmg:40,mass:18,arm:1,sz:204,art:['tax'],boss:1,cry:'"This is going in the report."'}};
const LET={L:'leak',R:'rat',U:'rust',M:'mold',m:'mold',W:'wire',N:'nan',F:'influ',G:'ghost',I:'insp',B:'boss',S:'soli',D:'dev',T:'tax'};
const VIP={gold:{n:'Loaded',c:'#ffd23a',i:'£',d:'Twice as tough, pays four times as much'},fast:{n:'In a Hurry',c:'#ff7a3a',i:'»',d:'40% quicker'},tough:{n:'Stubborn',c:'#b58cff',i:'!',d:'Cannot be pushed, set or stunned'},regen:{n:'Persistent',c:'#6fe07a',i:'+',d:'Recovers over time'}};
const WIN=40;
const WAVES=('L8/1.1|L13/.8|L8/.9 R5/.8|R12/.6 L6/.6|M6/1.3 L10/.5|U4/2 R10/.5|W5/1.4 L14/.45|M10/.9 N2/3 L10/.4|U7/1.3 F2/3 W6/1|L10/.5 B1/1 R8/.6|'+
'R26/.28 L10/.4 F2/2|G6/1 U8/1|W14/.7 N3/2 R10/.4|I2/3 m6/1.5 L20/.3|U14/.8 G8/.7|R40/.2 F4/1.5 M10/.6|I3/2 m10/1.1 U8/.9|W20/.5 N4/1.5 U10/.8|L40/.16 G12/.5 m8/.9|U6/.8 S1/1 W10/.6 I2/2|'+
'U22/.55 N4/1 M16/.45|W26/.38 F5/1 R26/.22|I5/1.2 m16/.7 U12/.7|R60/.13 G18/.35|U30/.42 N6/.8 m10/.7|W34/.3 I5/.8 M24/.3|F8/.6 m24/.5 R40/.16|G30/.28 U30/.33|I8/.7 m20/.5 U24/.4 N6/.6|U16/.5 D1/1 m12/.6 F6/.8|'+
'R70/.11 G24/.25 F6/.6|I10/.5 U36/.3 N8/.5|m30/.4 W36/.25|G40/.2 R50/.12 F10/.4|U44/.26 I10/.4 N10/.4|m36/.35 G20/.25|W50/.18 U40/.22 I8/.4|R90/.08 m24/.35 F12/.3|U50/.2 N12/.35 G30/.2 m20/.3|I8/.4 T1/1 U30/.25 B1/1 m16/.3').split('|');
const TIPS={1:'Customers incoming! Tap a trade, then tap the site to place it.',3:'Rushers are quick. Plaster slows them down.',4:'Save up for a Special, then tap its round button to set it off.',5:'Families split up when you hit them hard enough.',6:'Landlords hide behind a briefcase. Use bricks or electric.',7:'DIYers wear rubber boots. Electric does nothing!',8:'Nans heal everyone near them. Deal with them first.',9:'Influencers speed up the crowd around them.',10:'THE NIGHTMARE CLIENT! One-star reviews stop your trades working.',12:'Ghosters fade away. Water, paint or plaster shows them up.',14:'Safety Inspectors protect everyone nearby.',20:'THE SOLICITOR! Wait out the objections, then hit hard.',30:'THE DEVELOPER! Charges, and buys out your best trade.',40:'THE TAXMAN is here for your cash. Last one!'};
/* ---------- weather ---------- */
const WX={rain:{n:'Rain',i:'🌧',d:'Everyone is soaked. Plaster sets slower.'},heat:{n:'Heatwave',i:'☀',d:'Plaster sets twice as fast. Customers flag.'},wind:{n:'High Winds',i:'💨',d:'Range down 12%. Pushing works far better.'},pay:{n:'Pay Day',i:'💷',d:'Customers carry 50% more cash, and fight harder for it.'},dark:{n:'Power Cut',i:'🌙',d:'Electricians 35% slower. Cash up 30%.'}};
/* ---------- maps: one or more lanes, props, and hot spots worth fighting over ---------- */
const GR={g1:'#6cbf3a',g2:'#7fd046',ge:'#3f8a2a'};
const MAPS=[
 {name:'Back Garden',note:'Medium',lock:1,th:{...GR,d1:'#e8b874',d2:'#dca760',pe:'#d9cdb8',p1:'#b3a38e',p2:'#96856f',grass:.1,tufts:420},lanes:[[[-60,130],[250,130],[250,430],[470,430],[470,170],[720,170],[720,460],[955,460]]],
  spots:[['gen',185,330],['scaf',595,245],['lamp',560,475]],props:[['mixer',360,290],['skip',860,230],['sand',110,300],['loo',590,545],['bricks',600,335],['digger',120,500],['pipes',350,60],['planks',860,70],['puddle',170,210],['puddle',820,545],['cone',300,520],['cone',800,360],['bush',40,40],['bush',560,45],['bush',955,40],['bush',690,560],['bush',370,560]]},
 {name:'Loft Conversion',note:'Easier, long route',lock:1,th:{...GR,d1:'#e9d9b0',d2:'#dccb9d',pe:'#cfc6ba',p1:'#a39a92',p2:'#877e78',grass:-.1,tufts:120},lanes:[[[-60,90],[860,90],[860,300],[140,300],[140,500],[955,500]]],
  spots:[['scaf',700,190],['gen',420,400]],props:[['bricks',50,200],['planks',500,195],['loo',950,200],['sand',50,400],['mixer',560,400],['skip',820,400],['pipes',300,560],['puddle',330,400],['cone',730,240],['cone',940,410],['barrow',680,560],['digger',330,195]]},
 {name:'Basement Dig',note:'Harder, short route',lock:1,th:{...GR,d1:'#d28a5c',d2:'#c47a4d',pe:'#b9a79b',p1:'#8f7f78',p2:'#74655f',grass:-.4,tufts:30},lanes:[[[-60,480],[300,480],[300,150],[620,150],[620,400],[955,400]]],
  spots:[['lamp',545,225],['gen',375,400],['scaf',700,490]],props:[['skip',130,220],['mixer',460,300],['sand',840,230],['bricks',400,530],['loo',940,90],['barrow',760,540],['planks',140,70],['pipes',760,80],['puddle',900,500],['puddle',200,380],['cone',390,230],['cone',700,300],['digger',560,520]]},
 {name:'Twin Terrace',note:'Two routes at once',lock:2,th:{...GR,d1:'#d8c3a5',d2:'#cbb592',pe:'#c9c9c9',p1:'#9a9fa6',p2:'#7f848c',grass:.02,tufts:260},lanes:[[[-60,110],[300,110],[300,235],[640,235],[640,110],[955,110]],[[-60,490],[300,490],[300,365],[640,365],[640,490],[955,490]]],
  spots:[['gen',470,300],['lamp',215,300],['scaf',730,300]],props:[['mixer',470,110],['skip',470,490],['sand',90,300],['loo',870,300],['cone',130,205],['cone',130,395],['bush',40,40],['bush',40,560],['bush',820,30],['bush',820,570],['barrow',200,565],['planks',210,35],['puddle',560,300]]},
 {name:'The Roundabout',note:'The route crosses itself',lock:3,th:{...GR,d1:'#dcb584',d2:'#cfa570',pe:'#d6d0c4',p1:'#8e939b',p2:'#747981',grass:.16,tufts:520},lanes:[[[-60,300],[640,300],[640,110],[330,110],[330,490],[955,490]]],
  spots:[['lamp',485,205],['gen',400,370],['scaf',250,210]],props:[['digger',820,180],['skip',150,130],['sand',120,460],['mixer',560,395],['loo',930,90],['bricks',790,330],['pipes',470,40],['planks',210,550],['bush',40,40],['bush',740,50],['bush',60,555],['puddle',730,400],['cone',560,560],['cone',250,400]]},
 {name:'High Street',note:'Two ways in, one way out',lock:5,th:{...GR,d1:'#cfc6b6',d2:'#c2b8a6',pe:'#c4c4c8',p1:'#8b8f98',p2:'#70747d',grass:-.25,tufts:60},lanes:[[[-60,110],[360,110],[360,300],[560,300],[560,130],[780,130],[780,470],[955,470]],[[-60,490],[360,490],[360,300],[560,300],[560,130],[780,130],[780,470],[955,470]]],
  spots:[['lamp',285,300],['gen',670,220],['scaf',640,380]],props:[['loo',130,300],['skip',460,470],['mixer',460,200],['bricks',900,300],['sand',900,90],['pipes',180,200],['planks',180,400],['barrow',660,500],['cone',440,40],['cone',860,390],['digger',560,555],['puddle',440,390]]}];
const SPOT={gen:{n:'Generator',d:'+20% fire rate',R:.2,c:'#ffb52e',i:'⚡'},scaf:{n:'Scaffold',d:'+25% range',G:.25,c:'#7cc8ff',i:'▲'},lamp:{n:'Floodlight',d:'+20% damage',D:.2,c:'#fff3a8',i:'✦'}};
/* ---------- crews: stand the right trades together ---------- */
const CREWD=112,CREWS=[['First Fix','carp','roof','+12% damage',{D:.12}],['Second Fix','carp','elec','+12% fire rate',{R:.12}],['Wet Room','plum','elec','+15% damage',{D:.15}],['Solid Work','brick','plas','+12% damage',{D:.12}],['Finishing Touch','plas','paint','+15% fire rate',{R:.15}],['Topping Out','brick','roof','+12% range',{G:.12}],['Colour Wash','paint','plum','+12% fire rate',{R:.12}],['Chasing Out','carp','brick','+10% damage',{D:.1}]];
const RANKS=['Apprentice','Improver','Journeyman','Craftsman','Master Builder','Living Legend'],RANKAT=[120,500,1800,6000,20000];
/* ---------- deals: pick one of three at the start and every five rounds ---------- */
const DEALS={
 toes:{n:'Steel Toecaps',d:'All trades +10% damage'},brew:{n:'Proper Brew',d:'All trades 8% faster'},tape:{n:'Extra Long Tape',d:'All trades +10% range'},
 mates:{n:'Mates Rates',d:'Upgrades cost 12% less'},acct:{n:'Trade Account',d:'New trades cost 18% less'},tips:{n:'Tip Jar',d:'Customers drop 18% more cash'},
 ret:{n:'Retainer',d:'+£60 at the end of every round'},rep:{n:'Glowing Reviews',d:'+12 reputation right now'},lump:{n:'Clearance Sale',d:'A lump of cash right now'},
 pud:{n:'Puddle Trouble',d:'Electric does +1x more to soaked customers'},shat:{n:'Flying Debris',d:'Shatters are 40% bigger and hit 50% harder'},grip:{n:'Grippy Mix',d:'Plaster slows customers even more'},
 hose:{n:'Power Hose',d:'Water pushes 45% further'},paint:{n:'Lead-Free Lie',d:'Painted customers take a further 15%'},tar:{n:'Naked Flame',d:'Burning does double damage'},
 quick:{n:'Short Breaks',d:'Specials recharge 30% faster'},shift:{n:'Double Shift',d:'Specials last 40% longer'},crowd:{n:'Boss Breaker',d:'+30% damage to bosses'},
 nerve:{n:'Thick Skin',d:'Trades recover from reviews and buy-outs twice as fast'},learn:{n:'Fast Learners',d:'Trades gain ranks twice as fast'},
 int:{r:1,n:'Compound Interest',d:'Earn 6% on your cash each round, up to £250'},union:{r:1,n:'Union Rules',d:'Crew bonuses are doubled'},skel:{r:1,n:'Skeleton Crew',d:'+45% damage while you have 10 trades or fewer'},
 danger:{r:1,n:'Danger Money',d:'+40% damage while below half reputation'},fever:{r:1,n:'Gold Fever',d:'+3 gold nails at every boss'},second:{r:1,n:'Second Chance',d:'Once: survive closing down with 10 reputation'},multi:{r:1,n:'Overkill',d:'10% of hits do triple damage'}};
/* ---------- the firm: permanent progress ---------- */
const FIRM={van:['Van Stock','+£30 starting cash'],name:['Good Name','+3 starting reputation'],bulk:['Bulk Buying','Trades cost 2% less'],train:['Training Days','+3% damage'],brew:['Better Brews','+2% fire rate'],ladder:['Taller Ladders','+2% range'],books:['Sharp Accountant','+4% cash from customers'],charge:['Spare Batteries','Specials recharge 4% faster'],deal:['Smooth Talker','+1 deal re-roll per job']};
const FIRMC=[3,6,10,16,24];
const CONDS={tight:['Tight Budget','Half starting cash',.25],storm:['Stormy Season','Weather every round',.1],vip:['VIP List','Three times as many VIPs',.25],star:['One Star Away','Only 10 reputation',.4],rush:['Rush Job','Customers 15% faster',.3],keep:['No Refunds','Trades cannot be sold',.1]};
const DIFF={Easy:{lives:60,hp:.5,g:1},Normal:{lives:40,hp:.72,g:1.5},Hard:{lives:25,hp:.95,g:2.2}};
const AWARDS={w10:['Open for Business','Clear round 10',3],boss:['Five Stars','Beat The Nightmare Client',3],soli:['Case Dismissed','Beat The Solicitor',5],dev:['Not For Sale','Beat The Developer',8],tax:['Tax Free','Beat The Taxman',12],shat:['Smashing Time','Shatter into 6 customers at once',4],master:['Top of the Trade','Buy a Master upgrade',4],rich:['Cash in Hand','Hold £5,000',5],crew:['Dream Team','Have 5 different crews working',5],vip:['Red Carpet','See off 25 VIPs in one job',5],clean:['Spotless','Reach round 20 without losing reputation',8],hard:['Hard Hat','Finish a job on Hard',15],cond:['Awkward Customer','Finish a job with 3 conditions',15],maps:['Nationwide','Finish every map',25]};
