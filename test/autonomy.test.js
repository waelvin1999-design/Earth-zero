import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,response} from './helpers.js';
import {createApp} from '../server.js';
import {adoptPlan,nearestResource} from '../autonomy.js';
import {TERRAIN_RESOURCES,terrainAt} from '../world.js';

test('a chosen shelter plan gathers real materials, completes trials and builds a house without more Gemini calls',async t=>{
  let time=1000000,calls=0;
  const {app}=await fixture(t,{now:()=>time,fetchImpl:async()=>{calls++;return response({action:'plan',goal:'make a shelter',steps:[
    {action:'invent',name:'Woven roof home',principle:'Bind wood with fiber into a roof',category:'structure',purpose:'shelter',materials:[{item:'wood',quantity:2},{item:'fiber',quantity:1}]},
    {action:'test',projectName:'Woven roof home'},{action:'build',projectName:'Woven roof home'}
  ]});}});
  await app.decide();const a=app.state.agents[0];
  assert.equal(app.state.buildings.length,0);
  const random=Math.random;Math.random=()=>0;
  try{for(let i=0;i<150 && a.workPlan.status!=='completed';i++){time+=5001;app.advance();}}finally{Math.random=random;}
  assert.equal(calls,1);assert.equal(a.workPlan.status,'completed');
  const project=app.state.inventions[0],home=app.state.buildings[0];
  assert.equal(project.status,'tested');assert.equal(project.trials.filter(t=>t.success).length,2);
  assert.equal(home.name,'Woven roof home');assert.equal(home.purpose,'shelter');assert.equal(a.homeId,home.id);
  assert.equal(a.inventory.wood,0);assert.equal(a.inventory.fiber,0);
  assert.equal(a.memories.filter(m=>m.text==='gathered wood').length,6);
  assert.equal(a.memories.filter(m=>m.text==='gathered fiber').length,3);
});

test('gathering navigates to a real source and never creates resources on the wrong terrain',async t=>{
  let time=1000000;const {app}=await fixture(t,{now:()=>time,env:{GEMINI_API_KEY:''}});const a=app.state.agents[0];
  const source=nearestResource(app.state,a,'wood');assert.ok(source);
  adoptPlan(a,[{action:'gather',material:'wood',quantity:3}],'collect wood',time);
  for(let i=0;i<60 && a.workPlan.status!=='completed';i++){time+=5001;app.runAutonomousWork();}
  assert.equal(a.inventory.wood,3);assert.ok(TERRAIN_RESOURCES[terrainAt(a.x,a.y)].includes('wood'));
});

test('infeasible plans stop visibly instead of fabricating structures or aircraft',async t=>{
  let time=1000000;const {app}=await fixture(t,{now:()=>time,env:{GEMINI_API_KEY:''}});const a=app.state.agents[0];
  app.act(a,{action:'invent',name:'Stone flyer',category:'vehicle',medium:'air',principle:'Fly with one stone',materials:['stone']});
  a.inventory.stone=20;
  for(let i=0;i<20&&a.workPlan.status==='working';i++){time+=5001;app.runAutonomousWork();}
  assert.equal(a.workPlan.status,'blocked');assert.equal(app.state.vehicles.length,0);assert.notEqual(app.state.inventions[0].status,'tested');
});

test('work plans survive save/reload and preserve individual identity and relationships',async t=>{
  const {app,file}=await fixture(t,{env:{GEMINI_API_KEY:''}});const a=app.state.agents[0];
  adoptPlan(a,[{action:'gather',material:'wood',quantity:6}],'make something useful',Date.now());
  await app.save();const reload=createApp({env:{DATA_FILE:file}});t.after(()=>reload.stop());
  assert.deepEqual(reload.state.agents[0].workPlan,a.workPlan);
  assert.deepEqual(reload.state.agents[0].traits,a.traits);assert.deepEqual(reload.state.agents[0].relationships,a.relationships);
});

test('basic survival, assistance and available shelter are functional work actions',async t=>{
  let time=1000000;const {app}=await fixture(t,{now:()=>time,env:{GEMINI_API_KEY:''}});const [a,b]=app.state.agents;b.x=a.x;b.y=a.y;
  a.inventory.wood=8;app.act(a,{action:'assist',target:b.id,material:'wood',quantity:3});
  assert.equal(a.inventory.wood,5);assert.equal(b.inventory.wood,3);
  app.state.buildings.push({id:'home',name:'Shared home',purpose:'shelter',capacity:2,owner:a.id,x:a.x,y:a.y});
  app.act(b,{action:'use_shelter',buildingId:'home'});assert.equal(b.homeId,'home');
  a.needs.thirst=80;a.inventory.water=1;time+=5001;app.runAutonomousWork();assert.equal(a.inventory.water,0);assert.equal(a.needs.thirst,25);
});

test('actual provider item/resource aliases produce real gathering instead of blocked plans',async t=>{
  let time=1000000;const {app}=await fixture(t,{now:()=>time,env:{GEMINI_API_KEY:''}});const a=app.state.agents[0];
  adoptPlan(a,[{action:'gather',item:'stone',quantity:2},{action:'gather',resource:'fiber',quantity:2}],'collect materials',time);
  for(let i=0;i<80&&a.workPlan.status!=='completed';i++){time+=5001;app.runAutonomousWork();}
  assert.equal(a.workPlan.status,'completed');assert.equal(a.inventory.stone,2);assert.equal(a.inventory.fiber,2);
});

test('saved plans blocked by the old item/material mismatch recover without erasing progress',async t=>{
  let time=1000000;const {app}=await fixture(t,{now:()=>time,env:{GEMINI_API_KEY:''}});const a=app.state.agents[0];
  a.workPlan={goal:'gather',steps:[{action:'gather',item:'wood',quantity:2}],index:0,remaining:0,completedActions:0,status:'blocked',blocked:'I need a known raw material to gather.',blockedAt:time};
  for(let i=0;i<80&&a.workPlan.status!=='completed';i++){time+=5001;app.runAutonomousWork();}
  assert.equal(a.workPlan.status,'completed');assert.equal(a.inventory.wood,2);
});
