import {RAW_RESOURCES,TERRAIN_RESOURCES,terrainAt,tileAvailable} from './world.js';

const ACTIONS=new Set(['observe','explore','move','gather','eat','drink','rest','care','talk','experiment','settle','reproduce',
  'invent','test','build','assist','use_shelter','offer_trade','accept_trade','found_institution','join_institution','issue_currency','travel',
  'form_faction','join_faction','declare_war','offer_peace','accept_peace','attack','defend','retreat','claim']);
const clean=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const count=v=>Number.isSafeInteger(v)?Math.max(1,Math.min(30,v)):1;
export function normalizeStep(raw){
  if(!raw||typeof raw!=='object')return raw;
  const s={...(raw.parameters||raw.params||{}),...raw};
  s.action=String(s.action||s.type||'').trim().toLowerCase();
  s.material=s.material??s.item??s.resource;
  if(typeof s.material==='string')s.material=s.material.trim().toLowerCase();
  s.quantity=count(Number(s.quantity??s.amount??s.count??1));
  s.projectId=s.projectId??s.designId??(typeof s.project==='string'?s.project:undefined);
  s.projectName=s.projectName??s.designName??(typeof s.project==='string'?s.project:undefined);
  if(s.materials&&!Array.isArray(s.materials)&&typeof s.materials==='object')s.materials=Object.entries(s.materials).map(([item,quantity])=>({item,quantity}));
  if(Array.isArray(s.materials))s.materials=s.materials.map(m=>m&&typeof m==='object'?{...m,item:m.item??m.material??m.resource,quantity:m.quantity??m.amount??1}:m);
  return Object.fromEntries(Object.entries(s).filter(([,value])=>value!==undefined));
}
export function validWorkPlan(plan){
  return !!plan&&typeof plan==='object'&&Array.isArray(plan.steps)&&plan.steps.length>0&&plan.steps.length<=12&&
    plan.steps.every(s=>s&&ACTIONS.has(s.action)&&Number.isSafeInteger(s.quantity)&&s.quantity>=1&&s.quantity<=30)&&
    Number.isSafeInteger(plan.index)&&plan.index>=0&&plan.index<=plan.steps.length&&
    ['working','blocked','completed'].includes(plan.status)&&Number.isSafeInteger(plan.remaining)&&plan.remaining>=0&&plan.remaining<=30;
}

export function adoptPlan(a,steps,goal,now) {
  if(!Array.isArray(steps)||!steps.length||steps.length>12)return false;
  const normalized=structuredClone(steps).map(normalizeStep);
  if(normalized.some(s=>!s||!ACTIONS.has(s.action)))return false;
  a.workPlan={goal:clean(goal,180)||a.goal,steps:normalized,
    index:0,remaining:0,status:'working',startedAt:now,nextAt:now+1000,completedActions:0,blocked:null};
  return true;
}
export function nearestResource(state,a,material,radius=32,now=Date.now()) {
  const winterBerries=material==='berries'&&state.climateNow?.season==='winter';
  for(let r=0;r<=radius;r++)for(let dx=-r;dx<=r;dx++){
    const dy=r-Math.abs(dx);
    for(const offset of dy===0?[0]:[dy,-dy]){
      const x=a.x+dx,y=a.y+offset;
      if(x<0||y<0||x>=state.worldSize||y>=state.worldSize)continue;
      const tile=terrainAt(x,y);
      if(TERRAIN_RESOURCES[tile].includes(material)&&(!winterBerries||tile==='forest')&&tileAvailable(state,x,y,material,now))return {x,y};
    }
  }
  return null;
}
const matchingProject=(state,a,step)=>state.inventions.filter(p=>a.knowledge.includes(p.id)&&
  (p.id===step.projectId||p.name.toLowerCase()===String(step.projectName||step.projectId||'').trim().toLowerCase())).at(-1);

// Choose one bounded physical step. Nothing is granted or fabricated here.
export function workStep(state,a,{now,act,intervalMs=5000}) {
  if(!a.alive||a.age<18||a.divineOrder)return null;
  const plan=a.workPlan;
  if(plan?.steps){
    plan.steps=plan.steps.map(normalizeStep);
    if(plan.status==='blocked'&&plan.blocked==='I need a known raw material to gather.'&&RAW_RESOURCES.includes(plan.steps[plan.index]?.material)){
      plan.status='working';plan.blocked=null;
    }
  }
  if(now<(a.nextWorkAt||0))return null;
  a.nextWorkAt=now+intervalMs;
  const perform=choice=>{const speech=act(a,choice);if(plan)plan.completedActions++;return speech;};
  const moveTo=p=>perform({action:'move',dx:Math.sign(p.x-a.x),dy:Math.sign(p.y-a.y)});
  let blocked=null;
  const gather=material=>{
    const p=nearestResource(state,a,material,32,now);
    if(!p){blocked=`No nearby source of ${material}; I need to explore or trade.`;return false;}
    if(p.x!==a.x||p.y!==a.y)moveTo(p);else perform({action:'gather',material});
    return true;
  };
  // Basic survival continues without spending an API request for every sip/rest.
  if(a.needs.thirst>=55){
    if(a.inventory.water>0||terrainAt(a.x,a.y)==='water'||state.climateNow?.rainwater||state.giftCatalog?.some(g=>g.category==='drink'&&a.inventory[g.id]>0))return perform({action:'drink'});
    if(gather('water'))return null;
  }
  if(a.needs.hunger>=55){
    if(a.inventory.berries>0||state.giftCatalog?.some(g=>g.category==='food'&&a.inventory[g.id]>0))return perform({action:'eat'});
    if(gather('berries'))return null;
  }
  // Harsh weather sends people with a home back to shelter to recover.
  const home=a.homeId&&state.buildings?.find(b=>b.id===a.homeId);
  if(home&&state.climateNow?.exposed&&a.needs.energy<70){
    if(Math.abs(a.x-home.x)+Math.abs(a.y-home.y)>4){moveTo(home);return null;}
    a.recovering=true;return perform({action:'rest'});
  }
  if(a.needs.energy<30 || (a.recovering && a.needs.energy<80)){a.recovering=true;return perform({action:'rest'});}
  a.recovering=false;
  if(plan?.status==='blocked'&&now-(plan.blockedAt||0)>=30000)plan.status='working';
  const followDesign=()=>{
    if(!plan)return false;
    const project=state.inventions.filter(p=>p.creator===a.id&&p.source!=='observer'&&p.created>=plan.startedAt&&
      !state.buildings.some(b=>b.projectId===p.id)&&!state.vehicles.some(v=>v.projectId===p.id)&&!(a.inventory[p.id]>0)).at(-1);
    if(!project)return false;
    adoptPlan(a,[{action:'test',projectId:project.id},{action:'build',projectId:project.id}],`test and build ${project.name}`,now);
    return true;
  };
  if(plan?.status==='completed'){followDesign();return null;}
  if(!plan||plan.status!=='working')return null;
  const step=plan.steps[plan.index];
  if(!step){plan.status='completed';plan.completedAt=now;return null;}
  const advance=()=>{plan.index++;plan.remaining=0;plan.blocked=null;if(plan.index>=plan.steps.length){plan.status='completed';plan.completedAt=now;followDesign();}};
  const finishTesting=project=>{
    const last=plan.index===plan.steps.length-1;advance();
    const exists=state.buildings.some(b=>b.projectId===project.id)||state.vehicles.some(v=>v.projectId===project.id)||(a.inventory[project.id]||0)>0;
    if(last&&a.workPlan===plan&&!exists)adoptPlan(a,[{action:'build',projectId:project.id}],`build ${project.name}`,now);
  };
  const block=reason=>{plan.status='blocked';plan.blocked=reason;plan.blockedAt=now;plan.blockedSince ||= now;};
  const ensureMaterials=(materials,depth=0)=>{
    if(depth>5){blocked='This component chain is too complex; I need to revise the design.';return false;}
    for(const [item,quantity] of Object.entries(materials))if((a.inventory[item]||0)<quantity){
      if(RAW_RESOURCES.includes(item)){gather(item);return false;}
      const component=state.inventions.find(p=>p.id===item&&p.status==='tested'&&a.knowledge.includes(p.id));
      if(!component){blocked=`I need to trade for or discover a source of ${item}.`;return false;}
      if(['structure','vehicle'].includes(component.category)){blocked='I need a portable component rather than consuming a building or vehicle.';return false;}
      if(!ensureMaterials(component.materials,depth+1))return false;
      perform({action:'build',projectId:component.id});return false;
    }
    return true;
  };
  if(step.action==='gather'){
    if(!RAW_RESOURCES.includes(step.material)){block('I need a known raw material to gather.');return null;}
    const before=a.inventory[step.material]||0;
    gather(step.material);
    if(blocked){block(blocked);return null;}
    if((a.inventory[step.material]||0)>before){plan.remaining=(plan.remaining||step.quantity)-1;if(plan.remaining<=0)advance();}
    return null;
  }
  if(['test','build'].includes(step.action)){
    const p=matchingProject(state,a,step);
    if(!p){block('I need to design or learn this project first.');return null;}
    if(step.action==='test' && p.status==='tested'){finishTesting(p);return null;}
    if(step.action==='build' && p.status!=='tested'){
      // Complete the same resource-backed trials before fabricating anything.
      const composites=Object.keys(p.materials).filter(k=>!RAW_RESOURCES.includes(k)).length;
      const units=Object.values(p.materials).reduce((sum,n)=>sum+n,0);
      if(units<(p.category==='vehicle'?(p.medium==='air'?8:p.medium==='water'?4:3):p.category==='structure'?3:1)||
        (p.category==='vehicle'&&p.medium==='air'&&composites<2)){block('The design needs more components before it can work.');return null;}
    }
    if(p.trials.length>=16&&p.status!=='tested'){block('Repeated trials failed; I need to revise this design.');return null;}
    if(!ensureMaterials(p.materials)){if(blocked)block(blocked);return null;}
    if(p.status!=='tested'){
      perform({action:'test',projectId:p.id,method:step.method||'Check the assembly under repeated practical use.'});
      if(p.trials.at(-1)?.observation.includes('lacked sufficient components'))block('The design needs more components.');
      if(p.status==='tested'&&step.action==='test')finishTesting(p);
    }else{perform({action:'build',projectId:p.id});plan.remaining=(plan.remaining||step.quantity)-1;if(plan.remaining<=0)advance();}
    return null;
  }
  if(step.action==='assist'){
    const target=state.agents.find(b=>b.alive&&(b.id===step.target||b.name===step.target));
    if(!target){block('My collaborator is unavailable.');return null;}
    if(!a.inventory[step.material]){gather(step.material);if(blocked)block(blocked);return null;}
    if(Math.abs(a.x-target.x)+Math.abs(a.y-target.y)>4){moveTo(target);return null;}
  }
  let choice=step;
  if(step.action==='assist')choice={...step,quantity:Math.min(10,plan.remaining||step.quantity)};
  if(['talk','care','reproduce'].includes(step.action)){
    const target=state.agents.find(b=>b.alive&&(b.id===step.target||b.name===step.target));
    if(!target){block('The person I wanted to approach is unavailable.');return null;}
    if(Math.abs(a.x-target.x)+Math.abs(a.y-target.y)>4){moveTo(target);return null;}
  }
  if(step.action==='experiment'){
    const inputs=Array.isArray(step.materials)?step.materials:[];
    if(inputs.length<2||inputs.some(m=>!RAW_RESOURCES.includes(m))){block('I need at least two known raw materials for this experiment.');return null;}
    const materials={};for(const m of inputs)materials[m]=(materials[m]||0)+1;
    if(!ensureMaterials(materials)){if(blocked)block(blocked);return null;}
  }
  if(step.action==='use_shelter'){
    const p=matchingProject(state,a,step);
    const building=state.buildings.find(b=>b.purpose==='shelter'&&(step.buildingId?b.id===step.buildingId:b.owner===a.id||b.projectId===p?.id));
    if(!building){block('I need an available shelter first.');return null;}
    if(Math.abs(a.x-building.x)+Math.abs(a.y-building.y)>4){moveTo(building);return null;}
    choice={...step,buildingId:building.id};
  }
  const stockBefore=step.action==='assist'?(a.inventory[step.material]||0):0;
  const speech=perform(choice);
  if(step.action==='invent'&&!state.inventions.some(p=>a.knowledge.includes(p.id)&&p.name.toLowerCase()===String(step.name||'').toLowerCase())){block('I need a viable design using known materials.');return speech;}
  if(step.action==='use_shelter'&&!a.homeId){block('The shelter is unavailable or full.');return speech;}
  plan.remaining=(plan.remaining||step.quantity)-(step.action==='assist'?stockBefore-(a.inventory[step.material]||0):1);
  if(step.action==='assist'&&stockBefore===(a.inventory[step.material]||0)){block('I could not transfer these supplies.');return speech;}
  if(plan.remaining<=0)advance();
  return speech;
}

export const PLANNING_PROMPT=`
Choose a useful goal of your own and a concrete short work plan rather than an unrelated action every turn.
Prefer affordable early prototypes with roughly 3-6 total raw material units. Large batches can stall progress.
Consider food, water, shelter, cooperation and tools before elaborate ambitions. A settlement marker is not a house.
If you want shelter, propose your own structure design with purpose:"shelter", actual local materials, then test and build it.
There is no predetermined building recipe, profession or technology tree. Other designs and goals are welcome.
Return action:"plan", goal:string, steps:[up to 12 ordinary actions]. Each step may have quantity:1..30.
Gather steps accumulate that many units. The work loop finds nearby terrain and gathers one real unit per step.
Use material:"wood" (or another resource) on gather steps; do not omit the resource field.
Invent steps use the invention fields below. Later test/build steps may use projectName to refer to your design by name.
Testing/building automatically gathers missing raw materials and makes known tested components; materials are consumed normally.
Do not add unnecessary large gather steps when test/build already obtains what it needs.
Trials can fail. A plan cannot make an unproven design succeed by assertion. Revise blocked or infeasible designs.
assist:target,material,quantity shares actual supplies with a nearby person. use_shelter:buildingId moves into an available nearby shelter.
Plan progress and other people's intentions are in your context. Coordinate instead of endlessly repeating vague exploration.
Check existing homes and completed projects. Once housed, improve useful tools, cooperate, investigate something new or help others instead of duplicating the same house forever.
You may choose a single ordinary action if a plan is not useful right now. Supply a concrete reason.
`;

// Physical choices remain available when language generation is paused. People
// learn through the same gathering, experiment, trial and construction rules.
// This is a small survival policy, not a technology tree or a simulated AI reply.
export function chooseLocalPlan(state,a,now) {
  const localPlan=(...args)=>{const chosen=adoptPlan(...args);if(chosen)a.workPlan.origin='local';return chosen;};
  if(!a.alive||a.age<18||a.divineOrder||a.workPlan?.status==='working')return false;
  if(a.workPlan?.status==='blocked'){
    if(now-(a.workPlan.blockedSince||a.workPlan.blockedAt||now)<60000)return false;
    a.suspendedWorkPlans ||= [];a.suspendedWorkPlans.push(a.workPlan);a.suspendedWorkPlans=a.suspendedWorkPlans.slice(-10);a.workPlan=null;
  }
  if(now<(a.localChoiceAt||0))return false;
  a.localChoiceAt=now+30000;
  const feasible=p=>Object.values(p.materials).reduce((n,q)=>n+q,0)>=(p.category==='structure'?3:p.category==='vehicle'?(p.medium==='air'?8:p.medium==='water'?4:3):1)&&
    (p.medium!=='air'||Object.keys(p.materials).filter(m=>!RAW_RESOURCES.includes(m)).length>=2);
  const unbuilt=state.inventions.find(p=>feasible(p)&&a.knowledge.includes(p.id)&&p.source!=='observer'&&
    !state.buildings.some(b=>b.projectId===p.id)&&!state.vehicles.some(v=>v.projectId===p.id)&&!(a.inventory[p.id]>0)&&p.trials.length<16);
  if(unbuilt)return localPlan(a,[{action:'test',projectId:unbuilt.id},{action:'build',projectId:unbuilt.id}],`finish ${unbuilt.name}`,now);
  const home=state.buildings.find(b=>b.purpose==='shelter'&&
    state.agents.filter(p=>p.alive&&p.homeId===b.id).length<(b.capacity||1)&&
    (!a.factionId||state.agents.find(p=>p.id===b.owner)?.factionId===a.factionId));
  if(!a.homeId&&home)return localPlan(a,[{action:'move',dx:Math.sign(home.x-a.x),dy:Math.sign(home.y-a.y)},
    {action:'use_shelter',buildingId:home.id}],`find a place in ${home.name}`,now);
  const collaborator=state.agents.find(b=>b.id!==a.id&&b.alive&&b.workPlan?.status==='working'&&
    b.workPlan.steps.some(s=>['test','build'].includes(s.action))&&
    Object.entries(a.inventory).some(([m,n])=>n>2&&RAW_RESOURCES.includes(m)));
  if(collaborator&&a.traits.cooperation>60){
    const material=Object.keys(a.inventory).find(m=>RAW_RESOURCES.includes(m)&&a.inventory[m]>2);
    return localPlan(a,[{action:'assist',target:collaborator.id,material,quantity:1}],'share surplus with a collaborator',now);
  }
  if(!a.homeId && a.discoveries.includes('a rough binding')){
    const amount=2+Math.floor((a.traits.caution||50)/40);
    return localPlan(a,[{action:'invent',name:`${a.name}'s bound-frame shelter`,category:'structure',purpose:'shelter',
      principle:'Use the binding I observed to hold a supporting frame together; test whether it shelters me.',
      materials:[{item:'wood',quantity:amount},{item:'fiber',quantity:1}]},
      {action:'test',projectName:`${a.name}'s bound-frame shelter`},{action:'build',projectName:`${a.name}'s bound-frame shelter`}],
    'try a shelter based on my experiments',now);
  }
  const available=RAW_RESOURCES.filter(m=>!['water','berries'].includes(m)&&nearestResource(state,a,m,12,now));
  if(available.length<2)return localPlan(a,[{action:'explore'}],'look for useful materials',now);
  const neighbour=state.agents.find(b=>b.alive&&b.id!==a.id&&Math.abs(a.x-b.x)+Math.abs(a.y-b.y)<=4);
  const finding=a.discoveries.find(f=>neighbour&&!neighbour.discoveries.includes(f));
  if(finding&&a.traits.sociability>=40)return localPlan(a,[{action:'talk',target:neighbour.id,message:`I observed ${finding}. What have you learned?`}],'share an observation with someone nearby',now);
  const pair=!a.homeId&&available.includes('wood')&&available.includes('fiber')?['wood','fiber']:
    [...available].sort(()=>Math.random()-.5).slice(0,2);
  return localPlan(a,[...pair.map(material=>({action:'gather',material,quantity:2})),
    {action:'experiment',materials:pair},{action:'explore'}],'collect, compare and experiment with local materials',now);
}
