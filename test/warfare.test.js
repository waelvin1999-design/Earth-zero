import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,response} from './helpers.js';
import {assignFaction,declareWar,makePeace,killAgent} from '../warfare.js';

test('warfare requires hostile adults in range, consumes energy, applies armor and enforces real-time cooldowns',async t=>{
  let time=1000000;
  const {app}=await fixture(t,{now:()=>time,env:{GEMINI_API_KEY:''}});
  const [a,b]=app.state.agents;b.x=a.x;b.y=a.y;
  const context={id:()=>String(Math.random()),now:()=>time,memory:()=>{},event:()=>{}};
  app.act(a,{action:'attack',target:b.id});assert.equal(b.health,100);
  declareWar(app.state,a,b,'Resource dispute',context);
  app.act(a,{action:'attack',target:b.id});assert.equal(b.health,94);
  app.act(a,{action:'attack',target:b.id});assert.equal(b.health,94);
  time+=30001;
  app.state.giftCatalog.push({id:'blade',name:'Blade',category:'weapon',power:20},{id:'shield',name:'Shield',category:'armor',power:10});
  a.inventory.blade=1;b.inventory.shield=1;
  app.act(a,{action:'attack',target:b.id});assert.equal(b.health,78);
  assert.equal(app.state.battles.length,2);assert.equal(a.relationships[b.id],0);
  time+=30001;b.invulnerable=true;
  app.act(a,{action:'attack',target:b.id});assert.equal(b.health,78);assert.equal(app.state.battles.at(-1).damage,0);
  b.invulnerable=false;b.x=400;time+=30001;
  app.act(a,{action:'attack',target:b.id});assert.equal(b.health,78);
});

test('combat death applies inheritance once and ends the war when a side has no adults',async t=>{
  const {app}=await fixture(t,{env:{GEMINI_API_KEY:''}});
  const [a,b,child]=app.state.agents;b.x=a.x;b.y=a.y;child.parents=[b.id];child.age=3;
  b.inventory.wood=20;b.health=5;
  app.act(a,{action:'declare_war',target:b.id,reason:'Dispute'});
  app.act(a,{action:'attack',target:b.id});
  assert.equal(b.alive,false);assert.equal(b.health,0);assert.equal(child.inventory.wood,20);assert.equal(b.inventory.wood,0);
  assert.equal(app.state.wars[0].status,'victory');assert.equal(app.state.wars[0].casualties.length,1);
  app.act(a,{action:'attack',target:b.id});assert.equal(child.inventory.wood,20);
});

test('peace needs both factions unless divinely enforced; agents cannot break divine peace',async t=>{
  const {app,post}=await fixture(t,{env:{GEMINI_API_KEY:''}});
  const [a,b]=app.state.agents;
  app.act(a,{action:'declare_war',target:b.id});const war=app.state.wars[0];
  app.act(a,{action:'offer_peace',warId:war.id});assert.equal(war.status,'active');
  app.act(b,{action:'accept_peace',warId:war.id});assert.equal(war.status,'peace');
  assert.equal((await post('/api/intervene',{requestId:'divine-peace-001',target:'all',operation:{type:'peace'}})).status,200);
  app.act(a,{action:'declare_war',target:b.id});assert.equal(app.state.wars.filter(w=>w.status==='active').length,0);
  assert.equal(app.state.divinePeace,true);
});

test('capture requires an undefended enemy building within range',async t=>{
  const {app}=await fixture(t,{env:{GEMINI_API_KEY:''}});
  const [a,b]=app.state.agents;b.x=a.x;b.y=a.y;
  app.act(a,{action:'declare_war',target:b.id});
  const building={id:'outpost',name:'Outpost',x:a.x,y:a.y,owner:b.id};app.state.buildings.push(building);
  app.act(a,{action:'claim',buildingId:building.id});assert.equal(building.owner,b.id);
  b.x=400;b.y=400;
  app.act(a,{action:'claim',buildingId:building.id});assert.equal(building.owner,a.id);
});

test('survival damage and recovery use real minutes, while divine protection prevents damage',async t=>{
  let time=1000000;
  const {app}=await fixture(t,{now:()=>time,env:{GEMINI_API_KEY:''}});
  const [a,b]=app.state.agents;
  for(const p of [a,b])p.needs={hunger:100,thirst:100,energy:80};b.invulnerable=true;
  time+=60000;app.advance();assert.equal(a.health,90);assert.equal(b.health,100);assert.equal(a.alive,true);
  a.needs={hunger:0,thirst:0,energy:80};app.act(a,{action:'rest'});assert.equal(a.health,93);
});

test('AI decisions accept warfare actions and include health, faction and battle context',async t=>{
  let prompt;
  const {app}=await fixture(t,{fetchImpl:async(_,options)=>{prompt=JSON.parse(options.body).contents[0].parts[0].text;return response({action:'defend'});}});
  await app.decide();assert.match(prompt,/Warfare is a simulated game system/);assert.match(prompt,/"health":100/);
  assert.ok(app.state.agents[0].defendingUntil>Date.now());
});

test('a war resolves when its last adult member leaves the faction',async t=>{
  const {app}=await fixture(t,{env:{GEMINI_API_KEY:''}});const [a,b]=app.state.agents;
  app.act(a,{action:'declare_war',target:b.id});
  app.act(b,{action:'join_faction',factionId:a.factionId});app.advance();
  assert.equal(app.state.wars[0].status,'victory');assert.equal(app.state.wars[0].winner,a.factionId);
});
