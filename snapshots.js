import { parseWorld } from './storage.js';
import { initializeCivilization } from './civilization.js';
import { initializeWarfare } from './warfare.js';
import {TRAITS} from './genetics.js';
import {validWorkPlan} from './autonomy.js';

export const SAVE_FORMAT='earth-zero-save-v1';
export const snapshot=(state,now=Date.now())=>({format:SAVE_FORMAT,savedAt:now,world:structuredClone(state)});
export function restoreCandidate(envelope) {
  const bad=()=>{throw Error('Invalid or incompatible Earth Zero backup. The current world was left unchanged.');};
  if(envelope?.format!==SAVE_FORMAT || !envelope.world)bad();
  const state=parseWorld(JSON.stringify(envelope.world));
  let nodes=0;
  const walk=(value,depth=0)=>{
    if(++nodes>500000 || depth>80)bad();
    if(value&&typeof value==='object')for(const [key,child] of Object.entries(value)){
      if(['__proto__','constructor','prototype'].includes(key))bad();walk(child,depth+1);
    }
  };walk(state);
  const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
  const str=v=>typeof v==='string'&&v.length>0&&v.length<=200;
  const number=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isFinite(v)&&v>=min&&v<=max;
  const list=(value,check)=>Array.isArray(value)&&value.every(check);
  const counts=v=>object(v)&&Object.values(v).every(n=>Number.isSafeInteger(n)&&n>=0);
  if(state.worldSize!==512 || !list(state.agents,a=>object(a)) || state.agents.length>1000)bad();
  const ids=new Set();
  for(const a of state.agents){
    if(!str(a.id)||!str(a.name)||ids.has(a.id)||['__proto__','constructor','prototype'].includes(a.id))bad();ids.add(a.id);
    if(typeof a.alive!=='boolean'||!number(a.age)||!Number.isInteger(a.x)||!Number.isInteger(a.y)||!number(a.x,0,511)||!number(a.y,0,511))bad();
    if(!object(a.needs)||!['hunger','thirst','energy'].every(k=>number(a.needs[k],0,100)))bad();
    if(!object(a.traits)||!Object.values(a.traits).every(n=>number(n,0,100))||!counts(a.inventory)||!counts(a.wallet||{}))bad();
    if(a.genome!==undefined&&(!object(a.genome)||!TRAITS.every(k=>Array.isArray(a.genome[k])&&a.genome[k].length===2&&a.genome[k].every(n=>number(n,0,100)))))bad();
    if(!list(a.memories,m=>object(m)&&typeof m.text==='string')||!list(a.knowledge,k=>typeof k==='string')||!list(a.discoveries,k=>typeof k==='string'))bad();
    if(!object(a.relationships)||!Object.values(a.relationships).every(n=>number(n,0,100))||!object(a.opinions))bad();
    if(a.health!==undefined&&!number(a.health,0,100))bad();
    if(!number(a.ageAtEpoch)||!number(a.ageEpoch))bad();
    if(a.divineOrder && (!object(a.divineOrder)||!['attack','defend','retreat','gather','explore','rest','talk'].includes(a.divineOrder.action)))bad();
    if(a.workPlan && !validWorkPlan(a.workPlan))bad();
    if(a.pregnancy && (!object(a.pregnancy)||!str(a.pregnancy.other)||!number(a.pregnancy.due)))bad();
  }
  for(const k of ['started','lastTick','clockAnchorReal','clockAnchorWorld'])if(!number(state[k]))bad();
  for(const k of ['events','discoveries','colonies','inventions','buildings','vehicles','tradeOffers','trades','institutions','groupConversations','agentConversations','interventions','giftCatalog','factions','wars','battles']){
    if(state[k]!==undefined&&!list(state[k],object))bad();state[k] ||= [];
  }
  if(!object(state.conversations)||!Object.values(state.conversations).every(messages=>list(messages,m=>object(m)&&typeof m.content==='string')))bad();
  if(!object(state.explored))bad();
  if(!state.inventions.every(p=>str(p.id)&&str(p.name)&&counts(p.materials)&&list(p.trials,t=>object(t)&&typeof t.success==='boolean')))bad();
  for(const k of ['buildings','vehicles'])if(!state[k].every(b=>str(b.id)&&str(b.name)&&str(b.owner)&&Number.isInteger(b.x)&&number(b.x,0,511)&&Number.isInteger(b.y)&&number(b.y,0,511)))bad();
  if(!state.institutions.every(i=>str(i.id)&&str(i.name)&&Array.isArray(i.members)))bad();
  if(!state.interventions.every(r=>str(r.requestId)&&typeof r.command==='string'&&list(r.changes,c=>typeof c==='string')))bad();
  if(!state.giftCatalog.every(g=>str(g.id)&&str(g.name)&&str(g.category)))bad();
  if(!state.factions.every(f=>str(f.id)&&str(f.name)&&str(f.leader)))bad();
  if(!state.wars.every(w=>str(w.id)&&str(w.sideA)&&str(w.sideB)&&['active','peace','victory'].includes(w.status)&&Array.isArray(w.peaceOffers)&&Array.isArray(w.casualties)))bad();
  if(!state.agentConversations.every(m=>['id','threadId','from','to','speaker','recipient','text'].every(k=>typeof m[k]==='string')))bad();
  state.nextAgent=Number.isSafeInteger(state.nextAgent)&&state.nextAgent>=0?state.nextAgent:0;
  initializeCivilization(state);initializeWarfare(state);
  return state;
}
