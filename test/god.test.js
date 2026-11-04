import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './helpers.js';

let powerNumber=0;
function powers(post,target='all'){
  return operation=>post('/api/intervene',{requestId:'god-test-power-'+String(++powerNumber).padStart(6,'0'),target,operation});
}
test('divine removal handles stock, custom items, buildings, vehicles and currency without negative balances',async t=>{
  const {app,post}=await fixture(t,{env:{GEMINI_API_KEY:''}});const [a,b]=app.state.agents;
  const power=powers(post,a.id);
  a.inventory.wood=10;a.inventory['metal']=5;
  app.state.giftCatalog.push({id:'metal',name:'Mystery metal',category:'material'});
  for(const key of ['buildings','vehicles'])app.state[key].push({id:key+'-a',name:'Tower',owner:a.id,x:a.x,y:a.y},{id:key+'-b',name:'Tower',owner:b.id,x:b.x,y:b.y});
  app.state.institutions.push({id:'coin',name:'Sun coin',kind:'currency',members:[a.id]});a.wallet.coin=55;
  assert.equal((await power({type:'remove',name:'wood',category:'resource',quantity:20})).status,200);assert.equal(a.inventory.wood,0);
  assert.equal((await power({type:'remove',name:'Mystery metal',category:'item',quantity:'all'})).status,200);assert.equal(a.inventory.metal,0);
  for(const category of ['structure','vehicle'])assert.equal((await power({type:'remove',name:'Tower',category,quantity:'all'})).status,200);
  assert.equal(app.state.buildings.length,1);assert.equal(app.state.buildings[0].owner,b.id);assert.equal(app.state.vehicles.length,1);
  assert.equal((await power({type:'remove',name:'*',category:'currency',quantity:'all'})).status,200);assert.equal(a.wallet.coin,0);
});

test('removal retries happen once and a malformed plan cannot grant then harm partially',async t=>{
  const {app,post}=await fixture(t,{env:{GEMINI_API_KEY:''}});const a=app.state.agents[0];a.inventory.wood=20;
  const body={requestId:'god-remove-retry-01',target:a.id,operation:{type:'remove',name:'wood',quantity:5,category:'resource'}};
  await post('/api/intervene',body);await post('/api/intervene',body);assert.equal(a.inventory.wood,15);
  assert.equal((await post('/api/intervene',{requestId:'bad-health-00001',target:a.id,operation:{type:'health',value:101}})).status,400);assert.equal(a.health,100);
});

test('divine war creates real factions and enforced attacks run without Gemini, then peace stops them',async t=>{
  let time=1000000;
  const {app,post}=await fixture(t,{now:()=>time,env:{GEMINI_API_KEY:''},fetchImpl:()=>{throw Error('AI must not be used');}});
  const [a,b]=app.state.agents;b.x=a.x;b.y=a.y;const power=powers(post,a.id);
  assert.equal((await power({type:'war',enemy:b.id,enforce:true})).status,200);
  assert.equal(app.state.wars[0].status,'active');assert.equal(a.divineOrder.action,'attack');assert.equal(b.divineOrder.action,'attack');
  time+=1001;app.advance();assert.equal(a.health,94);assert.equal(b.health,94);assert.equal(app.state.battles.length,2);
  time+=5000;app.advance();assert.equal(app.state.battles.length,2,'attack cooldown is not bypassed by five-second ticks');
  const peace=powers(post,'all');await peace({type:'peace'});assert.equal(a.divineOrder,null);assert.equal(b.divineOrder,null);
  time+=60000;app.advance();assert.equal(app.state.battles.length,2);
});

test('forced attack orders approach their targets and release restores autonomous choices',async t=>{
  let time=1000000;const {app,post}=await fixture(t,{now:()=>time,env:{GEMINI_API_KEY:''}});
  const [a,b]=app.state.agents;a.x=10;a.y=10;b.x=16;b.y=10;
  const power=powers(post,a.id);await power({type:'order',action:'attack',target:b.id,repeat:true});
  for(let i=0;i<4;i++){time+=5001;app.advance();}
  assert.equal(a.x,14);assert.equal(b.health,100);
  time+=5001;app.advance();assert.equal(b.health,94);
  await power({type:'release'});assert.equal(a.divineOrder,null);
});

test('health, protection and revival are direct powers; revival never duplicates an inherited estate',async t=>{
  const {app,post}=await fixture(t,{env:{GEMINI_API_KEY:''}});
  const [a,child]=app.state.agents;child.parents=[a.id];a.inventory.wood=9;
  const power=powers(post,a.id);await power({type:'protect',value:true});assert.equal(a.invulnerable,true);
  await power({type:'health',value:0});assert.equal(a.alive,false);assert.equal(child.inventory.wood,9);
  assert.equal((await power({type:'revive'})).status,200);assert.equal(a.alive,true);assert.equal(a.health,100);assert.equal(a.inventory.wood,0);assert.equal(child.inventory.wood,9);
  a.health=40;await power({type:'health',value:100});assert.equal(a.health,100);
});

test('a divine family starts a real pregnancy without mutual AI choices, preserves genes and rejects children',async t=>{
  let time=1000000;const {app,post}=await fixture(t,{now:()=>time,env:{GEMINI_API_KEY:''}});
  const [a,b,c]=app.state.agents;const power=powers(post,a.id);b.x=400;b.y=400;
  assert.equal((await power({type:'family',partner:b.id})).status,200);
  const carrier=[a,b].find(p=>p.pregnancy);assert.equal(carrier.pregnancy.source,'observer');
  time+=60001;app.advance();const baby=app.state.agents.at(-1);assert.equal(app.state.agents.length,6);assert.deepEqual(new Set(baby.parents),new Set([a.id,b.id]));assert.equal(baby.health,100);
  c.age=3;assert.equal((await power({type:'family',partner:c.id})).status,400);
});
