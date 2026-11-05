// This is the boundary between the operator's full save and a character's knowledge.
// Keep original records for the operator; never send control provenance to agents.
const hidden = new Set(['source','initiatedBy','replyStatus','topic','fingerprint','requestId',
  'observerGoal','observerKnowledge','divineOrder','divinePeace','invulnerable','interventions']);
const attribution = /\b(?:observer|divine|god[ -]?mode|decree|enforced order|outside controller|suppliedKnowledge|the player|the user|administrator|admin command|hidden order|external command)\b|\b(?:god|deity|creator)\s+(?:ordered|commanded|gave|told|made|forced)\b/i;
export function perceivedText(value) {
  if(typeof value!=='string')return value;
  if(/received an enforced .*order/i.test(value))return 'I have a clear intention to pursue my current task.';
  let text=value
    .replace(/^Observer:\s*/i,'Someone said: ')
    .replace(/The observer decreed that (.+?) and I will have a child\.?/gi,'I am expecting a child with $1.')
    .replace(/received knowledge from the observer:\s*/gi,'learned: ')
    .replace(/(?:'s goal was set by the observer:|received an enforced [^.;]+ order(?: until released)?)/gi,'has a personal intention:')
    .replace(/(?: from the observer| by divine decree| by divine intervention| by the observer)/gi,'')
    .replace(/(?:divine protection|divine peace|divine decree|divine attack order)/gi,'unexplained circumstances')
    .replace(/\bhealth was set to\b/gi,'health is now')
    .replace(/\bwas restored to life and full health\b/gi,'is alive and well')
    .replace(/\bwas moved to\b/gi,'is now at');
  if(attribution.test(text))return 'I noticed a change in my circumstances; its cause is unknown.';
  return text;
}
export function perceived(value) {
  if(typeof value==='string')return perceivedText(value).replace(/^gift-([a-zA-Z0-9-]+)$/,'item-$1');
  if(Array.isArray(value))return value.map(perceived);
  if(value && typeof value==='object')return Object.fromEntries(Object.entries(value)
    .filter(([key])=>!hidden.has(key)).map(([key,v])=>[key.replace(/^gift-([a-zA-Z0-9-]+)$/,'item-$1'),perceived(v)]));
  return value;
}
export function resolvePerceivedIds(state,value){
  if(typeof value==='string'&&value.startsWith('item-')){
    if(state.giftCatalog.some(g=>g.id===value))return value;
    const legacy='gift-'+value.slice(5);return state.giftCatalog.some(g=>g.id===legacy)?legacy:value;
  }
  if(Array.isArray(value))return value.map(v=>resolvePerceivedIds(state,v));
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,resolvePerceivedIds(state,v)]));
  return value;
}
export function agentPerspective(state,a,{civilization,warfare}={}) {
  return perceived({id:a.id,name:a.name,age:a.age,identity:a.identity,traits:a.traits,needs:a.needs,health:a.health,
    inventory:a.inventory,position:[a.x,a.y],goal:a.goal,memories:(a.memories||[]).slice(-20),
    relationships:a.relationships,opinions:a.opinions,discoveries:a.discoveries,homeId:a.homeId||null,
    home:state.buildings.find(b=>b.id===a.homeId)||null,
    knowledge:(a.observerKnowledge||[]).slice(-15).map(k=>({text:k.text})),
    plan:a.workPlan ? {goal:a.workPlan.goal,status:a.workPlan.status,step:a.workPlan.index+1,
      steps:a.workPlan.steps,blocked:a.workPlan.blocked||null}:null,
    civilization,warfare});
}
