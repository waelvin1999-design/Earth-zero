import { RAW_RESOURCES } from './world.js';
import { assignFaction, declareWar, makePeace, activeWar, factionMembers, killAgent } from './warfare.js';

export class InterventionError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; this.code = 'intervention'; }
}
const fail = message => { throw new InterventionError(message); };
const text = (value, max) => typeof value === 'string' && value.trim() && value.trim().length <= max
  ? value.trim() : fail(`Use nonempty text of at most ${max} characters.`);
const integer = (value, min, max) => Number.isSafeInteger(value) && value >= min && value <= max
  ? value : fail(`Use a whole number between ${min} and ${max}.`);

export function interventionTargets(state, selection, { includeDead = false } = {}) {
  const living = state.agents.filter(a => includeDead || a.alive);
  const targets = selection === 'all' ? living : living.filter(a => a.id === selection);
  if (!targets.length) fail('Choose a living person or everyone.');
  if (targets.length > 100 && !includeDead) fail('Choose one person when the population exceeds 100.');
  return targets;
}

// Validate the complete plan before any mutation. Model prose is never executed.
export function validateIntervention(state, raw, selection) {
  if (!Array.isArray(raw) || !raw.length || raw.length > 12) fail('A command must contain between 1 and 12 supported changes.');
  let objects = 0;
  const familyParents=new Set();
  const aliveAfter=new Map(state.agents.map(a=>[a.id,a.alive]));
  return raw.map(op => {
    if (!op || typeof op !== 'object') fail('Invalid world change.');
    const candidates=interventionTargets(state,selection,{includeDead:true});
    const allowed=candidates.filter(a=>op.type==='revive'||aliveAfter.get(a.id));
    if(!allowed.length)fail('Choose a living person, or revive them first.');
    if(allowed.length>100)fail('Choose one person when there are more than 100 recipients.');
    const requested = op.targets ?? ['all'];
    if (!Array.isArray(requested) || !requested.length || requested.length > 100) fail('Invalid recipients.');
    const targets = requested.includes('all') ? allowed : requested.map(value => {
      const a = allowed.find(a => a.id === value || a.name.toLowerCase() === String(value).toLowerCase());
      if (!a) fail('A named recipient is outside your selected living people.');
      return a;
    });
    const agentIds = [...new Set(targets.map(a => a.id))];
    const result = { type: op.type, agentIds };
    switch (op.type) {
      case 'remove': case 'gift': {
        result.name = text(op.name, 80);
        result.quantity = op.type==='remove' && op.quantity==='all' ? 'all' : integer(op.quantity, 1, 1000000);
        result.category = op.category || 'item';
        if (!['resource','item','food','drink','tool','material','structure','vehicle','weapon','armor',...(op.type==='remove'?['currency']:[])].includes(result.category)) fail('Unsupported item category.');
        if (result.category === 'resource') {
          result.name = result.name.toLowerCase();
          if (!RAW_RESOURCES.includes(result.name) && !(op.type==='remove'&&result.name==='*')) fail('Choose a known resource or give it as a custom item.');
        }
        result.description = op.description ? text(op.description, 500) : '';
        if (result.category === 'vehicle' && op.type==='gift') {
          if (!['land','water','air'].includes(op.medium)) fail('Choose land, water or air for a vehicle.');
          result.medium = op.medium;
        }
        if (['weapon','armor'].includes(result.category) && op.type==='gift')result.power=integer(op.power ?? (result.category==='weapon'?12:8),1,result.category==='weapon'?35:25);
        if (op.type==='gift' && ['structure','vehicle'].includes(result.category)) {
          objects += result.quantity * agentIds.length;
          if (objects > 100) fail('Give at most 100 buildings or vehicles per command.');
        }
        break;
      }
      case 'health':result.value=integer(op.value,0,100);if(result.value===0)for(const a of targets)aliveAfter.set(a.id,false);break;
      case 'protect':if(typeof op.value!=='boolean')fail('Protection must be true or false.');result.value=op.value;break;
      case 'revive':for(const a of targets)aliveAfter.set(a.id,true);break;
      case 'release':break;
      case 'faction':result.name=text(op.name,60);break;
      case 'war':case 'peace':case 'order':case 'family': {
        const resolve = value => state.agents.find(a=>aliveAfter.get(a.id) && (a.id===value||a.name.toLowerCase()===String(value).toLowerCase()));
        if(op.type==='war' || (op.type==='peace'&&op.enemy)){
          const enemy=resolve(op.enemy);if(!enemy||enemy.age<18)fail('Choose a living adult on the opposing side.');
          if(agentIds.includes(enemy.id))fail('The opposing side must be different from the selected people.');
          if(targets.some(a=>a.age<18))fail('War requires adult participants.');
          result.enemyId=enemy.id;result.reason=op.reason?text(op.reason,300):'Divine decree';
          result.enforce=op.enforce!==false;
        }
        if(op.type==='order'){
          if(!['attack','defend','retreat','gather','explore','rest','talk'].includes(op.action))fail('Unsupported enforced order.');
          result.action=op.action;result.repeat=op.repeat===undefined?op.action!=='talk':op.repeat!==false;
          if(['attack','retreat','talk'].includes(op.action)){
            const target=resolve(op.target);if(!target || agentIds.includes(target.id))fail('Choose a different living target.');
            if(op.action==='attack'&&(target.age<18||targets.some(a=>a.age<18)))fail('Combat requires adults.');
            result.target=target.id;
          }
          if(op.action==='gather'){
            if(!RAW_RESOURCES.includes(op.material))fail('Choose a known resource to gather.');result.material=op.material;
          }
          if(op.action==='talk')result.message=text(op.message,1000);
          if(op.action==='explore'){
            result.dx=integer(op.dx??1,-1,1);result.dy=integer(op.dy??0,-1,1);
          }
        }
        if(op.type==='family'){
          const partner=resolve(op.partner);
          if(agentIds.length!==1||!partner||partner.age<18||targets[0].age<18||partner.id===agentIds[0])fail('Choose two different living adults for a family.');
          if(partner.pregnancy||targets[0].pregnancy)fail('One of these adults is already expecting a child.');
          if(familyParents.has(partner.id)||familyParents.has(agentIds[0]))fail('Each adult can enter one new pregnancy per command.');
          familyParents.add(partner.id);familyParents.add(agentIds[0]);
          if(state.agents.length>=1000)fail('This world has reached its population limit.');
          result.partnerId=partner.id;
        }
        break;
      }
      case 'knowledge': case 'goal':
        result.text = text(op.text, op.type === 'goal' ? 120 : 1500);
        break;
      case 'needs': {
        result.values = {};
        if (!op.values || typeof op.values !== 'object') fail('Provide hunger, thirst or energy.');
        for (const [key, value] of Object.entries(op.values)) {
          if (!['hunger','thirst','energy'].includes(key)) fail('Unknown survival need.');
          result.values[key] = integer(value, 0, 100);
        }
        if (!Object.keys(result.values).length) fail('Provide at least one survival need.');
        break;
      }
      case 'move':
        result.x = integer(op.x, 0, state.worldSize - 1);
        result.y = integer(op.y, 0, state.worldSize - 1);
        break;
      default: fail('Unsupported power. Try gifts, removal, health, protection, revival, orders, factions, war, peace or families.');
    }
    return result;
  });
}

export function applyIntervention(state, operations, { requestId, command, id, now, memory, event, family }) {
  state.giftCatalog ||= [];
  state.interventions ||= [];
  const changes = [];
  for (const op of operations) {
    let item;
    if (op.type === 'gift' && op.category !== 'resource') {
      item = state.giftCatalog.find(g => g.name.toLowerCase() === op.name.toLowerCase() &&
        g.category === op.category && g.medium === op.medium && g.description === op.description && g.power === op.power);
      if (!item) {
        item = { id: 'item-' + id(), name: op.name, category: op.category,
          description: op.description, ...(op.medium ? { medium: op.medium } : {}), ...(op.power ? {power:op.power} : {}), source: 'observer' };
        state.giftCatalog.push(item);
      }
    }
    for (const agentId of op.agentIds) {
      const a = state.agents.find(a => a.id === agentId);
      let change;
      if (op.type === 'gift') {
        if (['structure','vehicle'].includes(op.category)) {
          const collection = op.category === 'structure' ? state.buildings : state.vehicles;
          for (let i = 0; i < op.quantity; i++) collection.push({ id: id(), projectId: item.id,
            name: item.name, x: a.x, y: a.y, owner: a.id, created: now(), source: 'observer',
            ...(op.medium ? { medium: op.medium } : {}) });
        } else {
          const key = item?.id || op.name;
          a.inventory[key] = Math.min(Number.MAX_SAFE_INTEGER, (a.inventory[key] || 0) + op.quantity);
        }
        change = `${a.name} received ${op.quantity.toLocaleString('en-US')} ${op.name} from the observer`;
      } else if (op.type === 'remove') {
        let remaining=op.quantity==='all'?Infinity:op.quantity,removed=0;
        const matches=(name,key)=>op.name==='*'||key===op.name||String(name).toLowerCase()===op.name.toLowerCase();
        if(['structure','vehicle'].includes(op.category)){
          const key=op.category==='structure'?'buildings':'vehicles';
          state[key]=state[key].filter(b=>{
            if(b.owner===a.id && matches(b.name,b.id) && remaining>0){remaining--;removed++;return false;}return true;
          });
        }else{
          const collection=op.category==='currency'?(a.wallet||{}):a.inventory;
          for(const [key,value] of Object.entries(collection)){
            const definition=[...state.giftCatalog,...state.inventions,...state.institutions].find(g=>g.id===key);
            if(!matches(definition?.name||key,key)||remaining<=0)continue;
            const amount=Math.min(Math.max(0,value),remaining);collection[key]-=amount;remaining-=amount;removed+=amount;
          }
        }
        change=`${removed} ${op.name} taken away from ${a.name} by divine decree`;
      } else if(op.type==='health'){
        a.health=op.value;
        if(a.health===0)killAgent(state,a,'an unexplained collapse',{id,now,memory,event});
        change=`${a.name}'s health was set to ${op.value} by divine decree`;
      } else if(op.type==='protect'){
        a.invulnerable=op.value;change=`${a.name} ${op.value?'received':'lost'} divine protection`;
      } else if(op.type==='revive'){
        if(a.alive)change=`${a.name} is already alive; no revival was needed`;
        else{
          a.alive=true;a.health=100;a.needs={hunger:0,thirst:0,energy:100};a.pregnancy=null;a.divineOrder=null;
          change=`${a.name} was restored to life and full health by divine decree; inherited property stays with its heirs`;
        }
      } else if(op.type==='release'){
        a.divineOrder=null;delete a.observerGoal;change=`${a.name} was released from enforced orders and can choose their own goal`;
      } else if(op.type==='faction'){
        const f=assignFaction(state,a,op.name,{id,now,event});change=`${a.name} was assigned to ${f.name} by divine decree`;
      } else if(op.type==='war'){
        const enemy=state.agents.find(b=>b.id===op.enemyId);
        state.divinePeace=false;
        const war=declareWar(state,a,enemy,op.reason,{id,now,memory,event},{divine:true});
        if(war && op.enforce)for(const p of [...factionMembers(state,war.sideA),...factionMembers(state,war.sideB)].filter(p=>p.age>=18)){
          const foes=factionMembers(state,p.factionId===war.sideA?war.sideB:war.sideA).filter(p=>p.age>=18);
          if(foes.length)p.divineOrder={action:'attack',target:foes[0].id,repeat:true,nextAt:now(),source:'observer'};
        }
        change=`${a.name}'s faction and ${enemy.name}'s faction are at war${op.enforce?' with enforced battle orders':''}`;
      } else if(op.type==='peace'){
        const enemy=state.agents.find(b=>b.id===op.enemyId);
        const wars=state.wars.filter(w=>w.status==='active'&&[w.sideA,w.sideB].includes(a.factionId)&&(!enemy||[w.sideA,w.sideB].includes(enemy.factionId)));
        for(const war of wars)makePeace(state,war,{id,now,memory,event},{divine:true});
        if(!enemy && state.agents.filter(p=>p.alive&&p.age>=18).every(p=>op.agentIds.includes(p.id)))state.divinePeace=true;
        if(['attack','defend','retreat'].includes(a.divineOrder?.action))a.divineOrder=null;
        change=`${a.name} received an enforced divine peace decree`;
      } else if(op.type==='order'){
        if(op.action==='attack'){
          const enemy=state.agents.find(b=>b.id===op.target);state.divinePeace=false;
          declareWar(state,a,enemy,'Divine attack order',{id,now,memory,event},{divine:true});
        }
        a.divineOrder={...op,agentIds:undefined,type:undefined,nextAt:now(),source:'observer'};
        change=`${a.name} received an enforced ${op.action} order${op.repeat?' until released':''}`;
      } else if(op.type==='family'){
        const partner=state.agents.find(b=>b.id===op.partnerId);family(a,partner);
        change=`${a.name} and ${partner.name} will have a child by divine intervention; birth is due in 60 real seconds`;
      } else if (op.type === 'knowledge') {
        a.observerKnowledge ||= [];
        a.observerKnowledge.push({ at: now(), text: op.text });
        change = `${a.name} received knowledge from the observer: ${op.text}`;
      } else if (op.type === 'goal') {
        a.goal = op.text;
        a.observerGoal = op.text;
        a.workPlan=null;a.lastDecision=0;
        change = `${a.name}'s goal was set by the observer: ${op.text}`;
      } else if (op.type === 'needs') {
        Object.assign(a.needs, op.values);
        change = `${a.name}'s needs were changed by the observer: ${Object.entries(op.values).map(([k,v]) => `${k} ${v}`).join(', ')}`;
      } else if (op.type === 'move') {
        a.x = op.x; a.y = op.y;
        state.explored[`${a.x},${a.y}`] ||= { by: a.id, at: now() };
        change = `${a.name} was moved by the observer to (${a.x}, ${a.y})`;
      }
      // The receipt is operator-only. People remember observable effects, never provenance.
      const observations={
        gift:`My belongings now include ${op.quantity} ${op.name}.`,remove:`I noticed that ${op.name} is missing from my possessions.`,
        health:`My health is now ${op.value}.`,protect:'I noticed a change in how my body withstands injury.',
        revive:'I am alive and feeling well.',release:'I am reconsidering what I want to do next.',
        faction:`I now identify with ${op.name}.`,war:'Relations have turned hostile and a conflict has begun.',
        peace:'Fighting has stopped and peaceful relations are possible.',order:'I feel a strong intention to pursue my current task.',
        family:'My family is growing.',knowledge:`I learned: ${op.text}`,goal:`I want to ${op.text}`,
        needs:'I noticed a change in my hunger, thirst and energy.',move:`I am now at (${a.x}, ${a.y}).`
      };
      memory(a, observations[op.type] || 'I noticed a change in my circumstances.');
      changes.push(change);
    }
  }
  const receipt = { requestId, command, at: now(), changes };
  state.interventions.push(receipt);
  event(`Observer changed the world: ${changes.slice(0, 3).join('; ')}${changes.length > 3 ? `; and ${changes.length - 3} more changes` : ''}.`);
  return receipt;
}

export function interventionPrompt(state, command, selection) {
  const people = interventionTargets(state, selection,{includeDead:true}).map(a => ({ id: a.id, name: a.name,alive:a.alive }));
  return `Translate an observer's direct Earth Zero command into supported world changes.
The observer is a god in this simulation. Apply clear commands faithfully as direct changes or enforced orders, not suggestions.
Agents cannot refuse supported divine operations. Return ONLY JSON.
All interventions are secret from the characters. Goal/knowledge text, faction names, messages and reasons must describe in-world intentions or observations without naming an observer, god, command, simulation controller or divine intervention.
Private receipts are kept separately. Never invent a character's proven discovery to explain an injected item.
Allowed recipients: ${JSON.stringify(people)}. targets:["all"] means all selected people.
Use exact IDs or names for individual recipients within this selection. Never silently change named recipients.
Known resources: ${RAW_RESOURCES.join(', ')}. Food can be berries or a custom food gift.
World coordinates: integers 0 through ${state.worldSize - 1}.
Return {"operations":[...]} or {"operations":[],"unsupported":"short explanation"} if the command cannot be represented faithfully.
Supported operation shapes:
{"type":"gift","targets":["all"],"name":"wood","quantity":100,"category":"resource"}
Gift category: resource|item|food|drink|tool|material|structure|vehicle|weapon|armor. Custom names are allowed.
Weapon power defaults to 12, maximum 35. Armor power defaults to 8, maximum 25. These are abstract combat statistics.
Optional description explains the gift. Vehicles require medium:land|water|air. At most 100 structures/vehicles total.
For gifts, quantity must be an integer 1..1000000. Default quantity 1 when unspecified.
{"type":"knowledge","targets":["Ari"],"text":"concrete useful knowledge to teach"}
Knowledge is supplied by the observer, never presented as an independently proven discovery.
{"type":"goal","targets":["all"],"text":"goal of at most 120 characters"}
{"type":"needs","targets":["all"],"values":{"hunger":0,"thirst":0,"energy":100}}
Need values are integers 0..100; low hunger/thirst is good, high energy is good.
{"type":"move","targets":["all"],"x":10,"y":10}
Additional god powers:
{"type":"remove","targets":["Ari"],"name":"wood","category":"resource","quantity":"all"} removes possessions. Quantity can also be 1..1000000. Buildings/vehicles use their categories; custom items may be named or use IDs.
Use name:"*" for everything in that category. Use separate operations for inventory (category:item), structures, vehicles and currency balances (category:currency).
{"type":"health","targets":["all"],"value":100} heals; value 0 kills. Other values set health exactly.
{"type":"protect","targets":["all"],"value":true} prevents combat and survival damage; false removes protection.
{"type":"revive","targets":["Ari"]} restores a deceased person with memories intact; already inherited assets are not duplicated.
{"type":"faction","targets":["Ari","Ash"],"name":"Sun clan"} assigns faction membership directly.
{"type":"war","targets":["Ari"],"enemy":"Morgan","reason":"divine decree","enforce":true} starts war between their factions and enforces battle orders.
{"type":"peace","targets":["all"]} ends wars and forbids new autonomous declarations. Optional enemy names a specific opposing person.
{"type":"order","targets":["Ari"],"action":"attack","target":"Morgan","repeat":true} forces actions immediately and every five real seconds as rules permit.
Orders support attack, defend, retreat(target), gather(material), explore(dx/dy each -1..1), rest, talk(target,message). Attacks obey range, energy and cooldown; movement towards the target is automatic.
{"type":"release","targets":["all"]} ends enforced orders and priority goals, restoring autonomous choices.
{"type":"family","targets":["Ari"],"partner":"Morgan"} starts a divine pregnancy between two living adults, due in 60 real seconds. No prior mutual choice or proximity is required for this divine power.
Other living people available as enemies, partners or order targets: ${JSON.stringify(state.agents.filter(a=>a.alive).map(a=>({id:a.id,name:a.name,age:a.age,factionId:a.factionId})))}.
Factions: ${JSON.stringify((state.factions||[]).map(f=>({id:f.id,name:f.name,members:state.agents.filter(a=>a.alive&&a.factionId===f.id).map(a=>({id:a.id,name:a.name}))})))}.
Inventory and property: ${JSON.stringify(state.agents.filter(a=>people.some(p=>p.id===a.id)).map(a=>({name:a.name,inventory:a.inventory,health:a.health})))}.
Item definitions: ${JSON.stringify([...(state.giftCatalog||[]),...state.inventions].map(p=>({id:p.id,name:p.name,category:p.category})).slice(-80))}.
At most 12 operations. Do not invent unsupported mechanics, code execution, arbitrary new people, money systems or secret access.
Objects use this game's abstract rules; descriptions cannot create new physical capabilities.
Observer command: ${JSON.stringify(command)}`;
}
