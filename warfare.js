import { inheritEstate } from './genetics.js';

export const WAR_ACTIONS = ['form_faction','join_faction','declare_war','offer_peace','accept_peace','attack','defend','retreat','claim'];
export const distance = (a,b) => Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const clamp = n => Math.max(0,Math.min(100,n));
export function initializeWarfare(state) {
  for(const key of ['factions','wars','battles'])state[key] ||= [];
  for(const a of state.agents){
    a.health = Number.isFinite(a.health) ? clamp(a.health) : a.alive ? 100 : 0;
    a.invulnerable = a.invulnerable === true;
    a.factionId ||= null;
  }
}
export const factionMembers = (state,id) => state.agents.filter(a=>a.alive && a.factionId===id);
export const activeWar = (state,a,b) => a && b && a!==b ? state.wars.find(w=>w.status==='active' &&
  [w.sideA,w.sideB].includes(a) && [w.sideA,w.sideB].includes(b)) : null;
export function assignFaction(state,a,name,{id,now,event}) {
  let f=state.factions.find(f=>f.name.toLowerCase()===name.toLowerCase());
  if(!f){f={id:id(),name,leader:a.id,created:now()};state.factions.push(f);event(`${a.name} founded ${name}.`);}
  a.factionId=f.id;
  if(!factionMembers(state,f.id).some(p=>p.id===f.leader))f.leader=a.id;
  return f;
}
export function declareWar(state,a,b,reason,context,{divine=false}={}) {
  if(state.divinePeace && !divine)return null;
  if(!a.alive || !b.alive || a===b || a.age<18 || b.age<18)return null;
  const fa=state.factions.find(f=>f.id===a.factionId) || assignFaction(state,a,`${a.name}'s faction`,context);
  let fb=state.factions.find(f=>f.id===b.factionId) || assignFaction(state,b,`${b.name}'s faction`,context);
  if(fa.id===fb.id){
    if(!divine)return null;
    fb=assignFaction(state,b,`${b.name.slice(0,30)}'s opposing faction ${context.id()}`,context);
  }
  const current=activeWar(state,fa.id,fb.id);if(current)return current;
  const previous=state.wars.filter(w=>[w.sideA,w.sideB].includes(fa.id)&&[w.sideA,w.sideB].includes(fb.id)).at(-1);
  if(!divine && previous?.divinePeace)return null;
  const w={id:context.id(),sideA:fa.id,sideB:fb.id,status:'active',reason:String(reason||'Conflict over resources').slice(0,300),
    started:context.now(),casualties:[],peaceOffers:[],source:divine?'observer':'agents'};
  state.wars.push(w);context.event(`${fa.name} and ${fb.name} are at war${divine?' by divine decree':''}.`);
  for(const p of [...factionMembers(state,fa.id),...factionMembers(state,fb.id)])context.memory(p,
    divine?`Relations between ${fa.name} and ${fb.name} have turned hostile.`:`War began between ${fa.name} and ${fb.name}: ${w.reason}`);
  return w;
}
export function makePeace(state,war,context,{divine=false}={}) {
  war.status='peace';war.ended=context.now();war.divinePeace=divine;
  for(const a of state.agents)if([war.sideA,war.sideB].includes(a.factionId) && ['attack','defend','retreat'].includes(a.divineOrder?.action))a.divineOrder=null;
  context.event(`Peace ended the war${divine?' by divine decree':''}.`);
  for(const p of state.agents.filter(a=>a.alive&&[war.sideA,war.sideB].includes(a.factionId)))context.memory(p,'The war ended in peace.');
}
export function killAgent(state,a,cause,context) {
  if(!a.alive)return false;
  a.health=0;a.alive=false;a.pregnancy=null;a.divineOrder=null;
  a.diedAt=context.now();a.causeOfDeath=cause;
  inheritEstate(state,a,context.memory);
  context.event(`${a.name} died: ${cause}.`);
  for(const war of state.wars.filter(w=>w.status==='active'&&[w.sideA,w.sideB].includes(a.factionId))){
    war.casualties.push({agentId:a.id,at:context.now(),cause});
  }
  resolveWars(state,context);
  return true;
}
export function resolveWars(state,context){
  for(const war of state.wars.filter(w=>w.status==='active')){
    const a=factionMembers(state,war.sideA).some(p=>p.age>=18),b=factionMembers(state,war.sideB).some(p=>p.age>=18);
    if(a&&b)continue;
    war.status=a||b?'victory':'peace';war.winner=a?war.sideA:b?war.sideB:null;war.ended=context.now();
    context.event('A war ended because a side no longer had adult members.');
  }
}
export function equipment(state,a,category) {
  const items=[...(state.giftCatalog||[]),...(state.inventions||[]).filter(p=>p.status==='tested')];
  return items.filter(p=>p.category===category && (a.inventory[p.id]||0)>0)
    .reduce((best,p)=>Math.max(best,Math.min(category==='weapon'?35:25,Number(p.power)|| (category==='weapon'?12:8))),0);
}
export function warfareContext(state,a) {
  return { health:a.health,invulnerable:a.invulnerable,faction:state.factions.find(f=>f.id===a.factionId)||null,
    factions:state.factions.map(f=>({...f,members:factionMembers(state,f.id).map(p=>({id:p.id,name:p.name}))})),
    wars:state.wars.filter(w=>w.status==='active'&&[w.sideA,w.sideB].includes(a.factionId)).map(w=>
      w.source==='observer'?{...w,reason:'Relations are hostile; the cause is uncertain.'}:w),
    nearby:state.agents.filter(b=>b.alive&&b.id!==a.id&&distance(a,b)<=8).map(b=>({id:b.id,name:b.name,health:b.health,
      factionId:b.factionId,distance:distance(a,b),hostile:!!activeWar(state,a.factionId,b.factionId)})),
    weaponPower:equipment(state,a,'weapon'),armorPower:equipment(state,a,'armor'),
    divineOrder:a.divineOrder||null };
}
export function warfareAction(state,a,c,context) {
  const b=state.agents.find(p=>p.alive&&p.id!==a.id&&(p.id===c.target||p.name.toLowerCase()===String(c.target||'').toLowerCase()));
  switch(c.action){
    case 'form_faction': {
      const name=String(c.name||'').trim().slice(0,60);if(!name || a.age<18)return 'needed an adult founder and a faction name';
      if(state.factions.length>=100)return 'focused on existing factions';
      const f=assignFaction(state,a,name,context);return `joined ${f.name}`;
    }
    case 'join_faction': {
      const f=state.factions.find(f=>f.id===c.factionId||f.name===c.name);
      if(!f || a.age<18)return 'could not join that faction';
      a.factionId=f.id;return `joined ${f.name}`;
    }
    case 'declare_war': {
      if(!b)return 'needed another living adult to declare war';
      const f=state.factions.find(f=>f.id===a.factionId);
      if(f && factionMembers(state,f.id).some(p=>p.id===f.leader)&&f.leader!==a.id)return 'needed their faction leader to declare war';
      return declareWar(state,a,b,c.reason,context)?`declared war on ${b.name}'s faction`:'could not declare war under the current peace or faction rules';
    }
    case 'offer_peace': case 'accept_peace': {
      const war=state.wars.find(w=>w.status==='active'&&w.id===c.warId&&[w.sideA,w.sideB].includes(a.factionId));
      const f=state.factions.find(f=>f.id===a.factionId);
      if(!war || (f?.leader!==a.id&&factionMembers(state,f?.id).some(p=>p.id===f?.leader)))return 'needed an active war and authority to negotiate';
      if(!war.peaceOffers.includes(a.factionId))war.peaceOffers.push(a.factionId);
      if(war.peaceOffers.includes(war.sideA)&&war.peaceOffers.includes(war.sideB)){makePeace(state,war,context);return 'agreed to peace';}
      return 'offered peace; the opposing side must agree';
    }
    case 'attack': {
      if(!b || a.age<18 || b.age<18 || !activeWar(state,a.factionId,b.factionId))return 'needed an adult enemy in an active war';
      if(distance(a,b)>2)return 'needed to approach the enemy before attacking';
      if(context.now()<(a.nextAttackAt||0))return 'waited to recover between attacks';
      if(a.needs.energy<5)return 'needed rest before fighting';
      a.nextAttackAt=context.now()+30000;
      a.needs.energy=Math.max(0,a.needs.energy-5);
      const base=6+equipment(state,a,'weapon');
      const reduction=equipment(state,b,'armor')+(b.defendingUntil>context.now()?8:0);
      const damage=b.invulnerable?0:Math.min(b.health,Math.max(1,base-reduction));
      b.health=clamp(b.health-damage);
      b.lastInjuredAt=context.now();
      a.relationships[b.id]=0;b.relationships[a.id]=0;
      const battle={id:context.id(),at:context.now(),attacker:a.id,defender:b.id,damage,health:b.health};state.battles.push(battle);
      const detail=`attacked ${b.name} for ${damage} health${b.invulnerable?' (no injury)':''}`;
      context.memory(b,`${a.name} ${detail.replace(`attacked ${b.name}`,'attacked me')}.`);
      context.event(`${a.name} ${detail}.`);
      if(b.health<=0)killAgent(state,b,`combat with ${a.name}`,context);
      return detail;
    }
    case 'defend':a.defendingUntil=context.now()+60000;return 'took a defensive stance for one real minute';
    case 'retreat': {
      if(!b)return 'looked for a safe retreat route';
      a.x=Math.max(0,Math.min(state.worldSize-1,a.x+(Math.sign(a.x-b.x)||1)));
      a.y=Math.max(0,Math.min(state.worldSize-1,a.y+Math.sign(a.y-b.y)));
      return `retreated from ${b.name}`;
    }
    case 'claim': {
      const building=state.buildings.find(v=>v.id===c.buildingId);
      const owner=state.agents.find(p=>p.id===building?.owner);
      if(!building || !owner || !activeWar(state,a.factionId,owner.factionId)||distance(a,building)>2)return 'needed a nearby enemy building to capture';
      if(factionMembers(state,owner.factionId).some(p=>p.age>=18&&distance(p,building)<=4))return 'could not capture a defended building';
      building.owner=a.id;context.event(`${a.name} captured ${building.name}.`);return `captured ${building.name}`;
    }
    default:return null;
  }
}

export const WAR_PROMPT=`
Warfare is a simulated game system with real health consequences. You can cooperate, avoid conflict, defend, retreat or negotiate.
Actions: form_faction:name; join_faction:factionId; declare_war:target,reason (faction leaders only).
attack:target. Requires an adult enemy from an active opposing faction within 2 tiles, energy, and a 30-real-second cooldown.
Weapons and armor help only when held in inventory. No damage can be invented in text. Zero health causes death and inheritance.
defend lasts 60 real seconds; retreat:target moves away. Rest and adequate supplies aid recovery.
offer_peace:warId or accept_peace:warId. Both sides must agree; respect any existing peace conditions.
claim:buildingId captures an enemy building within 2 tiles only when no enemy adults defend it within 4 tiles.
Move toward hostile targets before attacking. You may discuss grievances and plans with allies.
`;
