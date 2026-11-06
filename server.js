
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createGemini, AIError } from './gemini.js';
import { createStorage } from './storage.js';
import { WORLD_SIZE, RAW_RESOURCES, TERRAIN_RESOURCES, terrainAt, climateAt, tileAvailable, depleteTile, pruneDepleted, tileUsed, TILE_CAPACITY } from './world.js';
import { founderGenome, inheritGenome, inheritEstate } from './genetics.js';
import { initializeCivilization, civilizationAction, civilizationContext, INVENTION_PROMPT } from './civilization.js';
import { InterventionError, interventionTargets, validateIntervention, applyIntervention, interventionPrompt } from './observer.js';
import { initializeWarfare, warfareAction, warfareContext, WAR_PROMPT, activeWar, killAgent, distance, resolveWars } from './warfare.js';
import {snapshot,restoreCandidate} from './snapshots.js';
import {agentPerspective,perceived,perceivedText,resolvePerceivedIds} from './perspective.js';
import {adoptPlan,workStep,chooseLocalPlan,PLANNING_PROMPT} from './autonomy.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
export function createApp({ env = process.env, fetchImpl = fetch, now = Date.now, aiOptions = {}, storageProvider = null } = {}) {
const DATA = env.DATA_FILE || path.join(env.DATA_DIR || ROOT, 'earth-zero-data.json');
const agentTasks = new Map();
const decisionControllers = new Map();
const interventionsInFlight = new Map();
const peerReplies = new Set();
const peerReplyMessages = new Set();
const peerStarts = new Map();
let pendingChats = 0;
let groupInFlight = false;
let restoring = false;
const MAX_PENDING_CHATS = 32;
const autonomyIntervalMs = Math.max(5, Math.min(3600, Number(env.AUTONOMY_INTERVAL_SECONDS) || 5)) * 1000;
const workIntervalMs=Math.max(1,Math.min(60,Number(env.WORK_INTERVAL_SECONDS)||2))*1000;
const climateEnabled=env.CLIMATE!=='false';

const SPEED = 1440;
const SIZE = WORLD_SIZE;
const names = ['Ari', 'Morgan', 'River', 'Ash', 'Sage'];
const resources = RAW_RESOURCES;
const rand = n => Math.floor(Math.random() * n);
const limit = (n, a = 0, b = 100) => Math.max(a, Math.min(b, n));
const id = () => crypto.randomUUID().slice(0, 8);

const terrain = terrainAt;

// New worlds begin in a natural valley near the centre of the map: dry land for
// everyone to stand on, with forest and fresh water within a short walk.
const HOMELAND = (() => {
  const land = (x, y) => !['water', 'snow'].includes(terrain(x, y));
  const within = (x, y, r, type) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (terrain(x + dx, y + dy) === type) return true; return false; };
  for (let r = 0; r < 200; r++) for (let dx = -r; dx <= r; dx++) for (const dy of [r - Math.abs(dx), Math.abs(dx) - r]) {
    const x = 253 + dx, y = 253 + dy;
    let ok = true;
    for (let j = 0; j < 6 && ok; j++) for (let i = 0; i < 6 && ok; i++) ok = land(x + i, y + j);
    if (ok && within(x + 3, y + 3, 6, 'forest') && within(x + 3, y + 3, 9, 'water') && within(x + 3, y + 3, 4, 'grass')) return { x, y };
  }
  return { x: 8, y: 8 };
})();

function createPerson(name, age = 20, parents = []) {
  return {
    id: id(), name, age, parents, created: now(), ageAtEpoch: age, ageEpoch: now(), generation: 0,
    knowledge: [], wallet: {}, health:100, invulnerable:false, factionId:null,
    x: HOMELAND.x + rand(6), y: HOMELAND.y + rand(6),
    traits: {
      curiosity: 20 + rand(61),
      sociability: 20 + rand(61),
      caution: 20 + rand(61),
      cooperation: 20 + rand(61),
      persistence: 20 + rand(61)
    },
    identity: 'I am discovering who I am.',
    opinions: {}, memories: [], relationships: {},
    needs: { hunger: 10 + rand(25), thirst: 10 + rand(20), energy: 85 },
    inventory: Object.fromEntries(resources.map(r => [r, 0])),
    goal: 'explore the world',
    lastAction: 'Looking around',
    lastThought: 'What is this place?',
    lastDecision: 0, alive: true,
    pregnancy: null, reproductionIntent: null,
    discoveries: [], colony: null
  };
}

function fresh() {
  const timestamp = now();
  return {
    version: 5, started: timestamp, lastTick: timestamp,
    clockAnchorReal: timestamp, clockAnchorWorld: timestamp,
    clockSpeed: SPEED, worldSize: SIZE, explored: {},
    agents: names.map(n => createPerson(n)),
    events: [{ at: timestamp, text: 'Five people awaken in a new world.' }],
    discoveries: [], colonies: [], conversations: {}, nextAgent: 0
  };
}

const storage = storageProvider || createStorage(DATA, fresh);
const state = storage.world || fresh();
initializeCivilization(state);
initializeWarfare(state);
state.worldSize = SIZE;
state.explored ||= {};
state.events ||= [];
state.discoveries ||= [];
state.colonies ||= [];
state.conversations ||= {};
state.groupConversations ||= [];
state.agentConversations ||= [];
state.interventions ||= [];
state.giftCatalog ||= [];
state.depleted ||= {};
state.nextAgent ||= 0;
for (const a of state.agents) {
  a.inventory ||= Object.fromEntries(resources.map(r => [r, 0]));
  a.memories ||= [];
  a.relationships ||= {};
  a.opinions ||= {};
  a.discoveries ||= [];
  a.genome ||= founderGenome(a.traits || {});
  a.ageAtEpoch ??= a.age;
  a.ageEpoch ??= now();
  a.generation ||= 0;
}
if (!Number.isFinite(state.clockAnchorReal) || !Number.isFinite(state.clockAnchorWorld)) {
  state.clockAnchorReal = now();
  state.clockAnchorWorld = Number.isFinite(state.started) ? state.started : now();
}
state.clockSpeed = SPEED;
state.aiUsage ||= {};
const ai = createGemini({ key: env.GEMINI_API_KEY || '', model: env.GEMINI_MODEL || 'gemini-3.8-flash',
  fallbackModels:env.GEMINI_FALLBACK_MODELS||'',backgroundDailyLimit:Math.max(1,Number(env.AI_BACKGROUND_DAILY_LIMIT)||20),
  usage:state.aiUsage,fetchImpl,now,...aiOptions });
state.version = 5;
let lastSave = 0;
let backgroundSavePending = false;

function save() {
  const completed = saved => {
    if (saved) lastSave = now();
    else console.error(storage.status().error);
    return saved;
  };
  const result = storage.save(state);
  return result && typeof result.then === 'function' ? result.then(completed) : completed(result);
}
function requireSaved(saved) {
  if (!saved) throw new AIError('storage', 'The reply could not be saved safely. Check the world storage status before retrying.');
}

// Serialize work for one person so overlapping chats/decisions never lose history.
// Different people remain independent and can call Gemini concurrently.
function withAgent(agent, task) {
  const previous = agentTasks.get(agent.id) || Promise.resolve();
  const current = previous.catch(() => {}).then(task);
  agentTasks.set(agent.id, current);
  const cleanup = () => { if (agentTasks.get(agent.id) === current) agentTasks.delete(agent.id); };
  current.then(cleanup, cleanup);
  return current;
}

function event(text) {
  state.events.unshift({ at: now(), text });
  state.events = state.events.slice(0, 150);
}

function memory(a, text) {
  a.memories ||= [];
  a.memories.push({ at: now(), text });
  // Keep durable memories; prompts and public views use bounded excerpts.
}

function near(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= 4;
}

function worldNow() {
  return state.clockAnchorWorld +
    (now() - state.clockAnchorReal) * SPEED;
}
const CLEAR={day:1,year:1,season:'spring',seasonDay:1,weather:'clear',hunger:1,thirst:1,energy:1,label:'Clear skies',hour:12};
function climate() {
  return climateEnabled ? climateAt(worldNow(), state.started) : CLEAR;
}
function sheltered(a) {
  return !!a.homeId && state.buildings.some(b=>b.id===a.homeId&&near(a,b));
}
let lastPrune = 0;

function advance() {
  if(restoring)return;
  const timestamp = now();
  // Survival stays at real-time speed.
  const minutes = limit((timestamp - (state.lastTick ?? timestamp)) / 60000, 0, 10);
  state.lastTick = timestamp;
  const sky = climate();
  state.climateNow = { season: sky.season, weather: sky.weather, exposed: !!sky.exposed, rainwater: !!sky.rainwater };
  if (timestamp - lastPrune > 60000) { lastPrune = timestamp; pruneDepleted(state, timestamp); }

  for (const a of [...state.agents]) {
    if (!a.alive) continue;
    a.age = a.ageAtEpoch + Math.max(0, timestamp - a.ageEpoch) * SPEED / (365.25 * 86400000);

    a.needs ||= { hunger: 20, thirst: 20, energy: 85 };
    // Shelter protects people from harsh weather; open ground does not.
    const exposed = sky.exposed && !sheltered(a);
    a.needs.hunger = limit(a.needs.hunger + minutes * 0.16 * (exposed ? sky.hunger : Math.min(1, sky.hunger)));
    a.needs.thirst = limit(a.needs.thirst + minutes * 0.23 * sky.thirst);
    a.needs.energy = limit(a.needs.energy - minutes * 0.08 * (exposed ? sky.energy : Math.min(1.1, sky.energy)));

    if (a.pregnancy && timestamp >= a.pregnancy.due) {
      const other = state.agents.find(p => p.id === a.pregnancy.other);
      const baby = createPerson(
        'Child-' + (state.agents.length + 1),
        0,
        [a.id, other?.id].filter(Boolean)
      );
      baby.x = a.x;
      baby.y = a.y;
      baby.identity = 'I am new to this world.';

      const inherited = inheritGenome(a, other || a);
      Object.assign(baby, inherited);
      baby.generation = Math.max(a.generation || 0, other?.generation || 0) + 1;

      state.agents.push(baby);
      memory(a, `My child ${baby.name} was born.`);
      if (other) memory(other, `My child ${baby.name} was born.`);
      event(`${baby.name} was born.`);
      a.pregnancy = null;
    }

    const damage=minutes*((a.needs.hunger>=100?4:0)+(a.needs.thirst>=100?6:0));
    if(!a.invulnerable)a.health=limit(a.health-damage);
    if(!damage && a.needs.hunger<60 && a.needs.thirst<60 && a.needs.energy>30 && timestamp-(a.lastInjuredAt||0)>60000)a.health=limit(a.health+minutes*0.15);
    if(a.health<=0)killAgent(state,a,'unmet survival needs',{id,now,memory,event});
  }
  runDivineOrders();
  runAutonomousWork();
  resolveWars(state,{now,event});
  if (timestamp - lastSave > 12000 && !backgroundSavePending) {
    backgroundSavePending = true;
    Promise.resolve(save()).finally(() => { backgroundSavePending = false; });
  }
}

function act(a, c) {
  if(!a.alive)return null;
  const action = String(c.action || 'observe').toLowerCase();
  if(action==='plan'){
    if(adoptPlan(a,c.steps||c.plan?.steps,c.goal||c.plan?.goal,now())){a.goal=a.observerGoal||a.workPlan.goal;memory(a,`I plan to ${a.workPlan.goal}.`);}
    return null;
  }
  const target = state.agents.find(b =>
    b.alive && b.id !== a.id &&
    (b.id === c.target ||
      b.name.toLowerCase() === String(c.target || '').toLowerCase())
  );

  if (c.reason) a.lastThought = String(c.reason).slice(0, 250);
  if (a.observerGoal) a.goal = a.observerGoal;
  else if (c.goal) a.goal = String(c.goal).slice(0, 120);
  if (typeof c.identity === 'string') a.identity = c.identity.slice(0, 200);
  if (c.opinion?.subject && c.opinion?.view) {
    a.opinions ||= {};
    a.opinions[String(c.opinion.subject).slice(0, 60)] =
      String(c.opinion.view).slice(0, 200);
  }

  let detail = 'observed the surroundings';
  let speech = null;
  const combat = warfareAction(state,a,{...c,action},{id,now,memory,event});
  if(combat!==null)detail=combat;
  const advanced = combat===null ? civilizationAction(state, a, c, { id, now, memory, event }) : null;
  if (advanced !== null) detail = advanced;

  switch (action) {
    case 'move':
    case 'explore':
      a.x = limit(a.x + (Number.isFinite(c.dx) ? Math.round(limit(c.dx, -1, 1)) : rand(3) - 1), 0, SIZE - 1);
      a.y = limit(a.y + (Number.isFinite(c.dy) ? Math.round(limit(c.dy, -1, 1)) : rand(3) - 1), 0, SIZE - 1);
      a.x = Math.round(a.x);
      a.y = Math.round(a.y);
      detail = `explored (${a.x}, ${a.y})`;
      break;

    case 'gather': {
      const type = String(c.material || 'wood').toLowerCase();
      const available = TERRAIN_RESOURCES[terrain(a.x, a.y)];
      const sky = climate();

      if (!available.includes(type)) detail = `could not find ${type}`;
      else if (!tileAvailable(state, a.x, a.y, type, now())) detail = `found this ${type} source exhausted for now`;
      else if (type === 'berries' && sky.season === 'winter' && terrain(a.x, a.y) !== 'forest') detail = 'found no berries in the winter grass';
      else {
        const amount = type === 'berries' && ['summer','autumn'].includes(sky.season) && climateEnabled ? 2 : 1;
        a.inventory[type] = (a.inventory[type] || 0) + amount;
        depleteTile(state, a.x, a.y, type, now());
        detail = `gathered ${amount > 1 ? amount + ' ' : ''}${type}`;
      }
      break;
    }

    case 'eat': {
      const food = a.inventory.berries > 0 ? 'berries' : state.giftCatalog.find(g => g.category === 'food' && a.inventory[g.id] > 0)?.id;
      if (food) {
        a.inventory[food]--;
        a.needs.hunger = limit(a.needs.hunger - 45);
        detail = `ate ${state.giftCatalog.find(g => g.id === food)?.name || food}`;
      } else detail = 'searched for food';
      break;
    }

    case 'drink': {
      const drink = a.inventory.water > 0 ? 'water' : state.giftCatalog.find(g => g.category === 'drink' && a.inventory[g.id] > 0)?.id;
      const rain = climate().rainwater;
      if (drink || terrain(a.x, a.y) === 'water' || rain) {
        if (drink) a.inventory[drink]--;
        a.needs.thirst = limit(a.needs.thirst - 55);
        detail = !drink && rain && terrain(a.x, a.y) !== 'water' ? 'drank rainwater' : 'drank water';
      } else detail = 'searched for water';
      break;
    }

    case 'care':
      if (target && target.age < 18 && near(a, target)) {
        const helped = [];
        for (const [resource, need, amount] of [['berries','hunger',45], ['water','thirst',55]]) {
          if (a.inventory[resource] > 0 && target.needs[need] > 10) {
            a.inventory[resource]--;
            target.needs[need] = limit(target.needs[need] - amount);
            helped.push(resource);
          }
        }
        detail = helped.length ? `cared for ${target.name} using ${helped.join(' and ')}` : `needed food or water to care for ${target.name}`;
        memory(target, `${a.name} ${detail}.`);
      } else detail = 'looked for a nearby child to care for';
      break;

    case 'rest':
      {
      const sheltered=state.buildings.some(b=>b.id===a.homeId&&near(a,b));
      a.needs.energy = limit(a.needs.energy + (sheltered?45:30));
      if(a.needs.hunger<80 && a.needs.thirst<80)a.health=limit(a.health+(sheltered?4:3));
      detail = 'rested';
      break;
      }

    case 'assist': {
      const material=String(c.material||'');
      if(target&&near(a,target)){
        const amount=Math.min(10,Math.max(1,Math.floor(Number(c.quantity)||1)),Math.max(0,a.inventory[material]||0));
        if(amount){a.inventory[material]-=amount;target.inventory[material]=(target.inventory[material]||0)+amount;
          memory(target,`${a.name} shared ${amount} ${material} with me.`);detail=`shared ${amount} ${material} with ${target.name}`;
        }else detail='needed supplies before helping';
      }else detail='needed to approach a collaborator';
      break;
    }
    case 'use_shelter': {
      const building=state.buildings.find(b=>b.id===c.buildingId&&b.purpose==='shelter'&&near(a,b));
      const owner=state.agents.find(p=>p.id===building?.owner);
      if(building&&!activeWar(state,a.factionId,owner?.factionId)&&state.agents.filter(p=>p.alive&&p.homeId===building.id&&p.id!==a.id).length<(building.capacity||1)){
        a.homeId=building.id;detail=`made a home in ${building.name}`;
      }else detail='needed a nearby available shelter';
      break;
    }
    case 'talk':
      if (target && near(a, target)) {
        const message = perceivedText(String(c.message || 'Hello').trim().slice(0, 1500));
        memory(a, `I told ${target.name}: ${message}`);
        memory(target, `${a.name} told me: ${message}`);
        for (const projectId of a.knowledge) {
          if (!target.knowledge.includes(projectId)) target.knowledge.push(projectId);
        }
        for (const finding of a.discoveries) if (!target.discoveries.includes(finding)) target.discoveries.push(finding);
        for (const knowledge of a.observerKnowledge || []) {
          target.observerKnowledge ||= [];
          if (!target.observerKnowledge.some(k => k.text === knowledge.text)) target.observerKnowledge.push({ ...knowledge });
        }
        a.relationships ||= {};
        target.relationships ||= {};
        a.relationships[target.id] =
          limit((a.relationships[target.id] ?? 50) + 1);
        target.relationships[a.id] =
          limit((target.relationships[a.id] ?? 50) + 1);
        detail = `talked to ${target.name}: "${message}"`;
        speech = { id: id(), threadId: id(), at: now(), from: a.id, to: target.id,
          speaker: a.name, recipient: target.name, text: message, replyStatus: 'pending' };
        state.agentConversations.push(speech);
      } else detail = 'looked for someone to talk to';
      break;

    case 'experiment': {
      const inputs = Array.isArray(c.materials)
        ? c.materials.map(v => String(v).toLowerCase()).slice(0, 3)
        : [];
      const counts = {};
      for (const m of inputs) counts[m] = (counts[m] || 0) + 1;
      const valid = inputs.length >= 2 &&
        Object.entries(counts).every(([m, n]) =>
          resources.includes(m) && (a.inventory[m] || 0) >= n
        );

      if (valid) {
        const pair = [...inputs].sort().join('+');
        const known = {
          'clay+water': 'moldable wet clay',
          'fiber+wood': 'a rough binding',
          'stone+wood': 'a weighted wooden implement',
          'sand+water': 'wet sand',
          'fiber+fiber': 'twisted fibers',
          'stone+stone': 'stone edges'
        };
        const finding = known[pair] ||
          `an unremarkable mixture of ${inputs.join(' and ')}`;

        a.discoveries ||= [];
        if (!a.discoveries.includes(finding)) {
          a.discoveries.push(finding);
          state.discoveries.push({
            agent: a.name, finding, at: now()
          });
          event(`${a.name} discovered ${finding}.`);
        }
        detail = `experimented with ${inputs.join(' and ')}`;
      } else detail = 'lacked materials for an experiment';
      break;
    }

    case 'settle': {
      if (!a.colony) {
        let colony = state.colonies.find(p =>
          Math.abs(p.x - a.x) + Math.abs(p.y - a.y) < 3
        );
        if (!colony) {
          colony = {
            id: id(),
            name: String(c.name || `${a.name}'s settlement`).slice(0, 50),
            x: a.x, y: a.y, founder: a.id, created: now()
          };
          state.colonies.push(colony);
          event(`${a.name} founded ${colony.name}.`);
        }
        a.colony = colony.id;
        detail = `joined ${colony.name}`;
      }
      break;
    }

    case 'reproduce':
      if (target && a.age >= 18 && target.age >= 18 &&
          near(a, target) && !a.pregnancy && !target.pregnancy) {
        a.reproductionIntent = { target: target.id, at: now() };

        if (target.reproductionIntent?.target === a.id &&
            now() - target.reproductionIntent.at < 3600000) {
          const carrier = [a, target].sort((x, y) =>
            x.id.localeCompare(y.id))[0];
          carrier.pregnancy = {
            other: carrier.id === a.id ? target.id : a.id,
            due: now() + 60000
          };
          a.reproductionIntent = null;
          target.reproductionIntent = null;
          event(`${a.name} and ${target.name} chose to have a child.`);
          detail = `started a family with ${target.name}`;
        } else detail = `expressed interest in ${target.name}`;
      }
      break;
  }

  state.explored[`${a.x},${a.y}`] ||= { by: a.id, at: now() };
  a.activity = { kind: action, at: now(), ...(typeof c.material === 'string' ? { material: c.material.slice(0, 40) } : {}),
    ...(target ? { target: target.id } : {}) };
  a.lastAction = detail;
  memory(a, detail);
  if (action !== 'rest') a.needs.energy = limit(a.needs.energy - 3);
  if (Math.random() < 0.13) event(`${a.name} ${detail}.`);
  if(!a.workPlan||a.workPlan.status!=='working'){
    if(action==='invent'){
      const p=state.inventions.filter(p=>p.creator===a.id&&p.name.toLowerCase()===String(c.name||'').toLowerCase()).at(-1);
      if(p)adoptPlan(a,[{action:'test',projectId:p.id},{action:'build',projectId:p.id}],`develop and build ${p.name}`,now());
    }else if(['build','test'].includes(action)&&c.projectId&&detail.includes('lacked materials')){
      adoptPlan(a,[{action,projectId:c.projectId}],a.goal,now());
    }else if(action==='gather'&&detail.startsWith('gathered'))adoptPlan(a,[{action:'gather',material:c.material,quantity:4}],a.goal,now());
  }
  return speech;
}

function runAutonomousWork(){
  if(restoring)return;
  for(const a of state.agents){
    if(agentTasks.has(a.id)||[...peerStarts.values()].some(p=>p.from===a.id||p.to===a.id))continue;
    if(env.LOCAL_AUTONOMY!=='false')chooseLocalPlan(state,a,now());
    const speech=workStep(state,a,{now:now(),act,intervalMs:workIntervalMs});
    if(speech)void respondToPeer(speech);
  }
}

function runDivineOrders() {
  for(const a of state.agents){
    const order=a.divineOrder;
    if(!order || !a.alive || agentTasks.has(a.id) || now()<(order.nextAt||0))continue;
    order.nextAt=now()+5000;
    let target=state.agents.find(b=>b.id===order.target&&b.alive);
    if(order.action==='attack'&&!target){
      target=state.agents.filter(b=>b.alive&&b.age>=18&&activeWar(state,a.factionId,b.factionId)).sort((x,y)=>distance(a,x)-distance(a,y))[0];
      if(target)order.target=target.id;
    }
    if(['attack','retreat','talk'].includes(order.action) && !target){a.divineOrder=null;continue;}
    if(order.action==='attack'){
      if(!activeWar(state,a.factionId,target.factionId)){a.divineOrder=null;continue;}
      if(distance(a,target)>2){act(a,{action:'move',dx:Math.sign(target.x-a.x),dy:Math.sign(target.y-a.y)});continue;}
      if(now()<(a.nextAttackAt||0))continue;
      if(a.needs.energy<8){act(a,{action:'rest'});continue;}
    }
    if(order.action==='talk'&&distance(a,target)>4){act(a,{action:'move',dx:Math.sign(target.x-a.x),dy:Math.sign(target.y-a.y)});continue;}
    const speech=act(a,order);
    if(speech){speech.initiatedBy='observer';void respondToPeer(speech);}
    if(!order.repeat)a.divineOrder=null;
  }
}

function divineFamily(a,b) {
  const carrier=[a,b].sort((a,b)=>a.id.localeCompare(b.id))[0];
  carrier.pregnancy={other:carrier===a?b.id:a.id,due:now()+60000,source:'observer'};
  a.reproductionIntent=null;b.reproductionIntent=null;
  memory(a,`I am expecting a child with ${b.name}.`);
  memory(b,`I am expecting a child with ${a.name}.`);
}

const perspective=a=>agentPerspective(state,a,{civilization:civilizationContext(state,a),warfare:warfareContext(state,a)});

function decisionPrompt(a) {
  const sky=climate();
  const others=state.agents.filter(b=>b.alive&&b.id!==a.id).map(b=>({id:b.id,name:b.name,age:b.age,
    needs:b.needs,health:b.health,position:[b.x,b.y],distance:distance(a,b),
    goal:b.workPlan?.goal||b.goal,relationship:a.relationships?.[b.id]??50}));
  return `You are ${a.name}, an autonomous individual in Earth Zero.
Speak English. Choose your own actions based on your personality, needs, memories and relationships.
No assigned profession or predetermined story. Do not claim consciousness.
Use only your observations and knowledge. If a cause is unknown, be uncertain; never invent explanations.
World clock: one real minute equals 24 simulated hours. Survival needs use real time.
Seasons last seven days. Storms, snow and heatwaves drain people outside a nearby home; rain can be drunk anywhere.
Gathered tiles become exhausted for a while and slowly regrow, so move on or share. Winter grass has no berries.
Your state:
${JSON.stringify({...perspective(a),terrain:terrain(a.x,a.y),others:perceived(others),
  climate:{season:sky.season,weather:sky.label,day:sky.day,sheltered:sheltered(a)},
  surroundings:Array.from({length:81},(_,i)=>({x:a.x+i%9-4,y:a.y+Math.floor(i/9)-4}))
    .filter(p=>p.x>=0&&p.y>=0&&p.x<SIZE&&p.y<SIZE).map(p=>({...p,terrain:terrain(p.x,p.y)})),
  availableResources:TERRAIN_RESOURCES[terrain(a.x,a.y)],
  localExploration:Array.from({length:625},(_,i)=>`${a.x+i%25-12},${a.y+Math.floor(i/25)-12}`).filter(key=>state.explored[key]).slice(-30)})}
Return ONLY JSON: action, reason:string, goal:string, and action-specific fields.
Actions: plan, observe, explore, move, gather, eat, drink, rest, care, talk, experiment, settle, reproduce, assist, use_shelter,
or the invention, economy and conflict actions below. For plan, supply steps:[...].
Movement dx/dy are each -1,0,1. Gather only what exists on the current tile.
When hungry or thirsty, gather food/water then eat/drink. Rest when energy is low.
Stored items may be used, traded, or consumed as appropriate; an item's presence is not proof that you invented it.
Talk to nearby people to share knowledge, ask questions, coordinate plans or disagree.
Experiments require actual stored materials. care:target supports a nearby child with your own berries and water.
Ordinary reproduction requires mutual independent choices by nearby adults.
${INVENTION_PROMPT}
${WAR_PROMPT}
${PLANNING_PROMPT}`;
}

async function decide() {
  if(restoring)return;
  runDivineOrders();
  const health = ai.status();
  if (!health.configured || health.retryAt || health.backgroundRemaining===0 || pendingChats) return;
  const adults = state.agents.filter(a => a.alive && a.age >= 18);
  const urgent=adults.find(a=>a.observerGoal&&!a.workPlan&&!a.divineOrder&&!agentTasks.has(a.id)&&now()-(a.lastDecision||0)>=30000);
  // A fair round-robin scheduler starts at most one decision every 5 seconds.
  // Slow people do not block others; each adult gets a turn about every 30s.
  for (let i = 0; i < adults.length; i++) {
    const a = i===0&&urgent?urgent:adults[state.nextAgent++ % adults.length];
    if (a.divineOrder || (a.workPlan?.status==='working'&&a.workPlan.origin!=='local') || agentTasks.has(a.id) || [...peerStarts.values()].some(p => p.from === a.id || p.to === a.id) || now() - (a.lastDecision || 0) < 30000) continue;
    a.lastDecision = now();
    const controller = new AbortController();
    decisionControllers.set(a.id, controller);
    return withAgent(a, async () => {
      try {
        const choice = resolvePerceivedIds(state,perceived(await ai.generate(decisionPrompt(a), 'decision', { signal: controller.signal })));
        const speech = a.alive && !controller.signal.aborted ? act(a, choice) : null;
        requireSaved(await save());
        if (speech) void respondToPeer(speech);
      } catch (e) {
        if (e.code !== 'cancelled') console.error('Decision error:', e.code || 'unknown');
      } finally {
        if (decisionControllers.get(a.id) === controller) decisionControllers.delete(a.id);
      }
    });
  }
}

async function respondToPeer(speech) {
  if (peerReplyMessages.has(speech.id) || speech.replyStatus === 'replied') return;
  const a = state.agents.find(a => a.id === speech.to && a.alive);
  const speaker = state.agents.find(a => a.id === speech.from && a.alive);
  if (!a || !speaker || a.age < 18 || !near(a, speaker)) { speech.replyStatus = 'unavailable'; await save(); return; }
  if (a.divineOrder || agentTasks.has(a.id) || pendingChats || peerReplies.size >= 2) { speech.replyStatus = 'busy'; await save(); return; }
  if(ai.status().backgroundRemaining===0&&speech.initiatedBy!=='observer'){speech.replyStatus='quota_paused';await save();return;}
  const controller = new AbortController();
  peerReplyMessages.add(speech.id);
  decisionControllers.set(a.id, controller);
  const task = withAgent(a, async () => {
    try {
      const result = perceived(await ai.generate(`You are ${a.name}, an individual speaking to ${speaker.name}, another person in Earth Zero.
Reply naturally in 1-3 sentences with your own perspective. You can disagree.
Use your observations; do not invent events or explanations for unknown causes.
Your state: ${JSON.stringify(perspective(a))}
Recent exchanges: ${JSON.stringify(perceived(state.agentConversations.filter(m=>[m.from,m.to].includes(a.id)&&[m.from,m.to].includes(speaker.id)).slice(-8)))}
${speaker.name} said: ${JSON.stringify(perceivedText(speech.text))}
Return ONLY JSON with reply:string and optional reflection:string.`, 'chat', {signal:controller.signal,priority:speech.initiatedBy==='observer'?'interactive':'background'}));
      if (controller.signal.aborted) { speech.replyStatus = 'interrupted'; return; }
      if (!a.alive || !speaker.alive || !near(a, speaker)) { speech.replyStatus = 'unavailable'; return; }
      const reply = result.reply.trim().slice(0, 1500);
      state.agentConversations.push({ id:id(), threadId:speech.threadId, at:now(), from:a.id, to:speaker.id,
        speaker:a.name, recipient:speaker.name, text:reply });
      memory(a, `I replied to ${speaker.name}: ${reply}`);
      memory(speaker, `${a.name} replied to me: ${reply}`);
      a.lastAction = `replied to ${speaker.name}`;
      speech.replyStatus = 'replied';
    } catch (e) {
      speech.replyStatus = e.code === 'cancelled' ? 'interrupted' : 'failed';
      if (e.code !== 'cancelled') console.error('Peer reply error:', e.code || 'unknown');
    } finally {
      if (decisionControllers.get(a.id) === controller) decisionControllers.delete(a.id);
      await save();
    }
  });
  peerReplies.add(task);
  try { await task; } finally { peerReplies.delete(task); peerReplyMessages.delete(speech.id); }
}

async function startPeerConversation(body) {
  const { requestId, from, to } = body;
  const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
  if (typeof requestId !== 'string' || !/^[a-zA-Z0-9-]{12,80}$/.test(requestId)) throw new InterventionError('A valid request ID is required.');
  const previous = state.agentConversations.find(m => m.threadId === requestId);
  if (previous) {
    if (previous.from !== from || previous.to !== to || previous.topic !== topic) throw new InterventionError('This request ID belongs to a different conversation.',409);
    requireSaved(await save());
    if (previous.replyStatus === 'pending') void respondToPeer(previous);
    return { started:true, threadId:requestId };
  }
  if (peerStarts.has(requestId)) {
    const pending = peerStarts.get(requestId);
    if (pending.from !== from || pending.to !== to || pending.topic !== topic) throw new InterventionError('This request ID belongs to a different conversation.',409);
    return pending.task;
  }
  if (peerStarts.size >= 2) throw new InterventionError('Two conversations are already starting. Try again shortly.',429);
  const a=state.agents.find(a=>a.id===from && a.alive && a.age>=18);
  const b=state.agents.find(a=>a.id===to && a.alive && a.age>=18);
  if (!a || !b || a===b) throw new InterventionError('Choose two different living adults.');
  if (!near(a,b)) throw new InterventionError('Choose people within four tiles of each other, or move them closer with a world command.');
  if (!topic || topic.length>300) throw new InterventionError('Write a topic of 1–300 characters.');
  const task=(async()=>{
    for(const p of [a,b]) decisionControllers.get(p.id)?.abort();
    await Promise.allSettled([agentTasks.get(a.id),agentTasks.get(b.id)].filter(Boolean));
    const controller=new AbortController();decisionControllers.set(a.id,controller);
    return withAgent(a,async()=>{
      try {
        if(!a.alive || !b.alive || !near(a,b))throw new InterventionError('These people are no longer available nearby.');
        const result=perceived(await ai.generate(`You are ${a.name}, an individual starting a conversation with ${b.name}, another person in Earth Zero.
You are interested in discussing: ${JSON.stringify(perceivedText(topic))}. Speak to ${b.name} in your own words, in 1-3 sentences.
Your state: ${JSON.stringify(perspective(a))}
Do not invent events or explanations for unknown causes. Return ONLY JSON with reply:string.`, 'chat', {signal:controller.signal}));
        if(controller.signal.aborted)throw new InterventionError('This conversation yielded to a newer observer action.',409);
        if(!a.alive || !b.alive || !near(a,b))throw new InterventionError('These people are no longer available nearby.');
        const speech=act(a,{action:'talk',target:b.id,message:result.reply});
        speech.threadId=requestId;speech.topic=topic;speech.initiatedBy='observer';
        requireSaved(await save());
        void respondToPeer(speech);
        return {started:true,threadId:requestId};
      } finally {
        if(decisionControllers.get(a.id)===controller)decisionControllers.delete(a.id);
      }
    });
  })();
  peerStarts.set(requestId,{from,to,topic,task});
  try{return await task;}finally{peerStarts.delete(requestId);}
}

function publicAgent(a) {
  return { ...a, identity:perceivedText(a.identity),lastThought:perceivedText(a.lastThought),memoryCount:(a.memories||[]).length,memories:perceived((a.memories||[]).slice(-20)) };
}

function depletedView() {
  const view={},t=now();
  for(const key of Object.keys(state.depleted||{})){
    const [x,y]=key.split(',').map(Number),entry=state.depleted[key];
    const used=Math.max(...Object.keys(entry).filter(m=>m!=='at').map(m=>tileUsed(state,x,y,m,t)),0);
    if(used>0)view[key]=Math.round(used/TILE_CAPACITY*100)/100;
  }
  return view;
}
// A small, frequent snapshot for smooth movement on the map.
function liveState() {
  const timestamp=now();
  return {
    started:state.started, now:timestamp,
    worldNow:state.clockAnchorWorld+(timestamp-state.clockAnchorReal)*SPEED,
    clock:{anchorWorld:state.clockAnchorWorld,anchorReal:state.clockAnchorReal,realDayMs:60000},
    timeScale:SPEED, workIntervalMs, worldSize:SIZE, climate:climate(), depleted:depletedView(),
    agents:state.agents.map(a=>({id:a.id,name:a.name,x:a.x,y:a.y,alive:a.alive,age:a.age,health:a.health,
      needs:a.needs,activity:a.activity||null,lastAction:a.lastAction,factionId:a.factionId||null,invulnerable:!!a.invulnerable,
      homeId:a.homeId||null,pregnancy:a.pregnancy?{due:a.pregnancy.due}:null,generation:a.generation||0,
      workPlan:a.workPlan?{goal:a.workPlan.goal,status:a.workPlan.status,index:a.workPlan.index,steps:a.workPlan.steps.map(s=>({action:s.action})),blocked:a.workPlan.blocked||null}:null})),
    buildings:state.buildings, vehicles:state.vehicles, colonies:state.colonies,
    wars:state.wars.filter(w=>w.status==='active'),
    events:state.events.slice(0,8), agentConversations:state.agentConversations.slice(-8),
    modelReady:ai.status().ready
  };
}

function publicState() {
  const timestamp=now();
  return {
    started: state.started,
    now: timestamp,
    worldNow: state.clockAnchorWorld+(timestamp-state.clockAnchorReal)*SPEED,
    clock: { anchorWorld:state.clockAnchorWorld, anchorReal:state.clockAnchorReal, realDayMs:60000 },
    timeScale: SPEED,
    agents: state.agents.map(publicAgent),
    events: state.events.slice(0, 40),
    discoveries: state.discoveries.slice(-30),
    colonies: state.colonies,
    worldSize: SIZE,
    inventions: state.inventions, buildings: state.buildings, vehicles: state.vehicles,
    institutions: state.institutions, trades: state.trades.slice(-30),
    giftCatalog: state.giftCatalog, interventions: state.interventions.slice(-20),
    factions:state.factions,wars:state.wars,battles:state.battles.slice(-60),divinePeace:!!state.divinePeace,
    agentConversations: state.agentConversations.slice(-100),
    exploredCount: Object.keys(state.explored).length,
    climate: climate(), depleted: depletedView(), workIntervalMs,
    modelReady: ai.status().ready,
    model: ai.status().model,
    ai: ai.status(),
    storage: storage.status(),
    simulation: '24 simulated hours per real minute. Survival is real-time. Pregnancy is 60 real seconds.',
    tiles: Array.from({ length: 22 }, (_, y) =>
      Array.from({ length: 22 }, (_, x) => terrain(x, y)))
  };
}

function json(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(data));
}

function readBody(req,maxBytes=16000) {
  return new Promise((resolve, reject) => {
    const chunks=[];
    let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > maxBytes) {
        chunks.length=0;
        reject(new AIError('bad_request', 'Request too large', 413));
        return;
      }
      chunks.push(Buffer.from(chunk));
    });
    req.on('end', () => {
      if(size>maxBytes)return;
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
        if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error();
        resolve(body);
      } catch { reject(new AIError('bad_request', 'Invalid JSON object', 400)); }
    });
    req.on('error', reject);
  });
}

async function chatWithAgent(agent, message) {
  const history = (state.conversations[agent.id] || []).slice(-14);
  const prompt = `You are ${agent.name}, an individual in Earth Zero.
Speak naturally in English with your own evolving perspective. You can disagree with the person speaking.
Use only observations and memories. Do not invent events or explanations for unknown causes. Do not claim consciousness.
Your state: ${JSON.stringify(perspective(agent))}
Recent conversation: ${JSON.stringify(perceived(history))}
Someone says: ${JSON.stringify(message)}
Return ONLY JSON with reply:string, reflection:string, optional identity:string, optional opinion:{subject:string,view:string}.`;
  const result = perceived(await ai.generate(prompt));
  const reply = result.reply.trim().slice(0, 4000);

  state.conversations[agent.id] = [
    ...(state.conversations[agent.id] || []),
    { role: 'user', content: message, at: now() },
    { role: 'assistant', content: reply, at: now() }
  ];

  memory(agent, `Someone said: ${message.slice(0, 200)}. I replied: ${reply.slice(0, 200)}. ${String(result.reflection || '').slice(0, 150)}`);

  if (typeof result.identity === 'string') {
    agent.identity = result.identity.slice(0, 200);
  }
  if (result.opinion?.subject && result.opinion?.view) {
    agent.opinions ||= {};
    agent.opinions[String(result.opinion.subject).slice(0, 60)] =
      String(result.opinion.view).slice(0, 200);
  }

  requireSaved(await save());
  return { reply, agent: publicAgent(agent) };
}

async function intervene(body) {
  const requestId = body.requestId;
  if (typeof requestId !== 'string' || !/^[a-zA-Z0-9-]{12,80}$/.test(requestId)) throw new InterventionError('A valid request ID is required.');
  const fingerprint = crypto.createHash('sha256').update(JSON.stringify({ target:body.target, command:body.command, gift:body.gift, operation:body.operation })).digest('hex');
  const existing = state.interventions.find(r => r.requestId === requestId);
  if (existing) {
    if (existing.fingerprint !== fingerprint) throw new InterventionError('This request ID belongs to a different command.', 409);
    if (!await save()) throw new InterventionError('Changes are applied, but could not be saved. Retry this same command to save without granting twice.', 503);
    return existing;
  }
  const pending = interventionsInFlight.get(requestId);
  if (pending) {
    if (pending.fingerprint !== fingerprint) throw new InterventionError('This request ID belongs to a different command.', 409);
    return pending.task;
  }
  if (interventionsInFlight.size >= 4) throw new InterventionError('Other commands are still being interpreted. Try again shortly.', 429);
  interventionTargets(state, body.target,{includeDead:true});
  const task = (async () => {
    let raw, command;
    if(body.operation && typeof body.operation==='object' && !Array.isArray(body.operation)){
      raw=[{...body.operation,targets:body.operation.targets||['all']}];command=`Divine ${String(body.operation.type||'command').slice(0,40)}`;
    } else if (body.gift && typeof body.gift === 'object' && !Array.isArray(body.gift)) {
      raw = [{ ...body.gift, type:'gift', targets:['all'] }];
      command = `Give ${body.gift.quantity} ${String(body.gift.name || '').slice(0,80)}`;
    } else {
      command = typeof body.command === 'string' ? body.command.trim() : '';
      if (!command || command.length > 1500) throw new InterventionError('Write a command of 1–1500 characters.');
      const result = await ai.generate(interventionPrompt(state, command, body.target), 'intervention');
      if (!result.operations.length) throw new InterventionError('Unsupported command. Try giving or removing items, healing, protection, revival, enforced orders, war, peace or starting a family.');
      raw = result.operations;
    }
    const operations = validateIntervention(state, raw, body.target);
    // Cancel unfinished background decisions so old plans cannot undo a direct command.
    const globalConflict=operations.some(op=>['war','peace','faction'].includes(op.type));
    const affected=globalConflict?state.agents.map(a=>a.id):operations.flatMap(op=>[...op.agentIds,op.partnerId,op.enemyId].filter(Boolean));
    for (const agentId of new Set(affected)) decisionControllers.get(agentId)?.abort();
    const receipt = applyIntervention(state, operations, { requestId, command, id, now, memory, event, family:divineFamily });
    for(const agentId of affected){const a=state.agents.find(a=>a.id===agentId);if(a?.divineOrder)a.divineOrder.nextAt=Math.max(a.divineOrder.nextAt||0,now()+1000);}
    receipt.fingerprint = fingerprint;
    if (!await save()) throw new InterventionError('Changes are applied, but could not be saved. Retry this same command to save without granting twice.', 503);
    return receipt;
  })();
  interventionsInFlight.set(requestId, { fingerprint, task });
  try { return await task; } finally { interventionsInFlight.delete(requestId); }
}

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png'
};
const allowed = new Set([
  'index.html', 'icon.svg', 'manifest.json',
  'sw.js', 'style.css', 'app.js', 'world.js', 'map.js', 'clock.js'
]);

function chat(agent, message) {
  if (pendingChats >= MAX_PENDING_CHATS) throw new AIError('busy', 'Too many conversations are pending. Try again shortly.', 429);
  decisionControllers.get(agent.id)?.abort();
  pendingChats++;
  const task = withAgent(agent, () => {
    if (!agent.alive) throw new AIError('agent_unavailable', 'This person is no longer living.', 409);
    return chatWithAgent(agent, message);
  });
  return task.finally(() => { pendingChats--; });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if(restoring && req.method==='POST')return json(res,409,{error:'A backup is being restored. Please wait.'});

    if (url.pathname === '/api/health' && req.method === 'GET') {
      return json(res, 200, { running: true, apiVersion: 10, interventionsHidden:true, workIntervalMs, ai: ai.status(), storage: storage.status() });
    }

    if(url.pathname==='/api/save' && req.method==='POST'){
      advance();
      if(!await save())return json(res,503,{error:'The world could not be saved. Download a backup to preserve the current state.'});
      return json(res,200,{savedAt:now(),storage:storage.status(),backend:env.DATABASE_URL?'database':'file'});
    }

    if(url.pathname==='/api/save/export' && req.method==='GET'){
      advance();
      res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Content-Disposition':'attachment; filename="earth-zero-save.json"','Cache-Control':'no-store'});
      return res.end(JSON.stringify(snapshot(state,now())));
    }

    if(url.pathname==='/api/save/import' && req.method==='POST'){
      const envelope=await readBody(req,10*1024*1024);
      let candidate;
      try{candidate=restoreCandidate(envelope);}catch{return json(res,400,{error:'Invalid or incompatible Earth Zero backup. The current world was left unchanged.'});}
      if(pendingChats||groupInFlight||interventionsInFlight.size||peerStarts.size)return json(res,409,{error:'Wait for pending chats and commands to finish before restoring a backup.'});
      restoring=true;
      try{
        for(const controller of decisionControllers.values())controller.abort();
        await Promise.allSettled([...agentTasks.values(),...peerReplies]);
        candidate.worldSize=SIZE;candidate.clockSpeed=SPEED;candidate.lastTick=now();candidate.aiUsage=state.aiUsage;
        for(const a of candidate.agents)if(a.divineOrder)a.divineOrder.nextAt=now()+1000;
        // Save the validated replacement before exposing it to any request.
        if(!await storage.save(candidate))return json(res,503,{error:'The backup could not be saved. The current world was left unchanged.'});
        for(const key of Object.keys(state))delete state[key];
        Object.assign(state,candidate);lastSave=now();
        return json(res,200,{restored:true,savedAt:now(),agents:state.agents.length});
      }finally{restoring=false;}
    }

    if (url.pathname === '/api/live' && req.method === 'GET') {
      return json(res, 200, liveState());
    }

    if (url.pathname === '/api/state' && req.method === 'GET') {
      advance();
      return json(res, 200, publicState());
    }

    if(url.pathname==='/api/agent-view' && req.method==='GET'){
      const a=state.agents.find(a=>a.id===url.searchParams.get('agentId'));
      return a?json(res,200,{view:perspective(a)}):json(res,404,{error:'Person not found'});
    }

    if (url.pathname === '/api/history' && req.method === 'GET') {
      const agentId = url.searchParams.get('agentId');
      return json(res, 200, {
        messages: agentId === 'all' ? state.groupConversations : (state.conversations[agentId] || [])
      });
    }

    if (url.pathname === '/api/agent-conversations' && req.method === 'GET') {
      const agentId = url.searchParams.get('agentId');
      return json(res, 200, { messages: state.agentConversations.filter(m => !agentId || agentId === 'all' || m.from === agentId || m.to === agentId) });
    }

    if (url.pathname === '/api/agent-conversations' && req.method === 'POST') {
      const body=await readBody(req);
      try { return json(res,200,await startPeerConversation(body)); }
      catch(e) {
        if(e instanceof AIError || e instanceof InterventionError)return json(res,e.status || 503,{error:e.message,code:e.code});
        throw e;
      }
    }

    if (url.pathname === '/api/intervene' && req.method === 'POST') {
      const body = await readBody(req);
      try { return json(res, 200, { receipt: await intervene(body) }); }
      catch (e) {
        if (e instanceof AIError || e instanceof InterventionError) return json(res, e.status || 503, { error:e.message, code:e.code });
        throw e;
      }
    }

    if (url.pathname === '/api/chat' && req.method === 'POST') {
      const body = await readBody(req);
      const agent = state.agents.find(a =>
        a.id === body.agentId && a.alive && a.age >= 18
      );
      if (!agent) return json(res, 404, { error: 'Agent not found' });
      if (!ai.status().configured) return json(res, 503, { error: 'Set GEMINI_API_KEY in the server environment.', code: 'missing_key' });

      const message = String(body.message || '').trim().slice(0, 1200);
      if (!message) return json(res, 400, { error: 'Empty message' });

      try {
        return json(res, 200, await chat(agent, message));
      } catch (e) {
        console.error('Chat error:', e.code || 'unknown');
        return json(res, e.status || 503, { error: e instanceof AIError ? e.message : 'Conversation unavailable. Try again.', code: e.code || 'unavailable' });
      }
    }

    // Send one message to every living adult, with separate replies.
    if (url.pathname === '/api/chat-all' && req.method === 'POST') {
      const body = await readBody(req);
      const message = String(body.message || '').trim().slice(0, 1200);
      if (!message) return json(res, 400, { error: 'Empty message' });
      if (!ai.status().configured) return json(res, 503, { error: 'Set GEMINI_API_KEY in the server environment.', code: 'missing_key' });

      if (groupInFlight || pendingChats >= MAX_PENDING_CHATS) {
        return json(res, 429, { error: 'A group conversation is already pending. Try again shortly.' });
      }
      groupInFlight = true;
      const agents = state.agents.filter(a => a.alive && a.age >= 18);
      const replies = [];
      const streaming = req.headers.accept?.includes('application/x-ndjson');
      const groupId = id();
      const record = async entry => {
        state.groupConversations.push({ ...entry, groupId, at: now() });
        requireSaved(await save());
      };
      try { await record({ who: 'You', text: message }); }
      catch (e) { groupInFlight = false; throw e; }
      if (streaming) {
        res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8',
          'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' });
        res.flushHeaders();
      }
      const emit = entry => {
        if (streaming && !res.destroyed) res.write(JSON.stringify(entry) + '\n');
      };
      emit({ type: 'start', total: agents.length });
      try {
        await Promise.all(agents.map(async agent => {
          let reply;
          try {
            const result = await chat(agent, message);
            reply = { id: agent.id, name: agent.name, reply: result.reply };
          } catch (e) {
            console.error('Group chat error:', agent.name, e.code || 'unknown');
            reply = { id: agent.id, name: agent.name,
              error: e instanceof AIError ? e.message : 'Could not respond right now.' };
          }
          replies.push(reply);
          await record({ who: reply.name, text: reply.reply || reply.error, error: !!reply.error });
          emit({ type: 'reply', ...reply });
        }));
        if (streaming) { emit({ type: 'done', total: replies.length }); res.end(); }
        else json(res, 200, { replies });
      } finally { groupInFlight = false; }
      return;
    }

    if (url.pathname.startsWith('/api/')) {
      return json(res, 404, { error: 'Unknown API' });
    }

    let requested;
    try {
      requested = decodeURIComponent(
        url.pathname === '/' ? '/index.html' : url.pathname
      );
    } catch {
      return json(res, 400, { error: 'Invalid path' });
    }

    const relative = requested.replace(/^\/+/, '');
    if (!allowed.has(relative)) {
      return json(res, 404, { error: 'Not found' });
    }

    const candidates = [
      path.join(ROOT, 'public', relative),
      path.join(ROOT, relative)
    ];
    const file = candidates.find(p =>
      fs.existsSync(p) && fs.statSync(p).isFile()
    );

    if (!file) {
      return json(res, 404, { error: 'Missing file: ' + relative });
    }

    res.writeHead(200, {
      'Cache-Control': relative === 'sw.js' || relative === 'index.html' ? 'no-cache' : 'public, max-age=3600',
      'Content-Type': mime[path.extname(file)] ||
        'application/octet-stream'
    });
    res.end(fs.readFileSync(file));
  } catch (e) {
    console.error('Server error:', e.code || e.name);
    if (!res.headersSent) {
      json(res, e instanceof AIError ? e.status : 500, { error: e instanceof AIError ? e.message : 'Server error' });
    } else res.end();
  }
});

let timers = [];
async function start(port = Number(env.PORT || 3000), host = '0.0.0.0') {
  advance();
  if (!await save()) throw Error('World storage must be writable before the simulation can start.');
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, resolve);
  });
  timers = [setInterval(advance, 1000), setInterval(() => { void decide(); }, autonomyIntervalMs)];
  // Real decisions verify Gemini; repeated health probes would spend the free quota.
  void (async()=>{
    let remaining=Math.min(5,state.agents.filter(a=>a.alive&&a.age>=18).length);
    const worker=async()=>{while(timers.length&&remaining-->0)await decide();};
    await Promise.all([worker(),worker()]);
  })();
  return server.address();
}
async function stop() {
  timers.forEach(clearInterval);
  timers = [];
  for (const controller of decisionControllers.values()) controller.abort();
  await save();
  await new Promise(resolve => server.close(resolve));
  await Promise.allSettled([...agentTasks.values()]);
  await save();
}
return { server, start, stop, state, advance, decide, act, save, publicState, ai,runDivineOrders,runAutonomousWork, perspective };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  async function run() {
    let storageProvider = null;
    if (process.env.DATABASE_URL) {
      const { createPostgresStorage } = await import('./postgres-storage.js');
      storageProvider = await createPostgresStorage(process.env.DATABASE_URL, { worldId: process.env.WORLD_ID || 'earth-zero' });
    }
    const app = createApp({ storageProvider });
    for (const signal of ['SIGTERM', 'SIGINT']) {
      process.once(signal, () => { void app.stop().then(() => process.exit(0)); });
    }
    const address = await app.start();
    console.log(`Earth Zero listening on ${address.port}; world clock: 1440x; survival: 1x`);
    console.log(`World storage: ${storageProvider ? 'database' : 'file'}`);
    if (!storageProvider && !process.env.DATA_FILE && !process.env.DATA_DIR) {
      console.warn('Use DATABASE_URL or DATA_FILE on a persistent disk to preserve progress across redeploys.');
    }
  }
  run().catch(() => { console.error('Earth Zero could not start. Check world storage, database, and port configuration.'); process.exitCode = 1; });
}
