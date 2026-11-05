import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createApp } from '../server.js';
import { validateIntervention } from '../observer.js';
import { fixture, response, deferred, until } from './helpers.js';

test('quick gifts work without Gemini, are idempotent, preserve personalities and survive a file reload', async t => {
  const {app,post,file} = await fixture(t,{env:{GEMINI_API_KEY:''},fetchImpl:()=>{throw Error('must not call AI');}});
  const before = app.state.agents.map(a=>({id:a.id,traits:structuredClone(a.traits),relationships:structuredClone(a.relationships)}));
  const body = {requestId:'gift-retry-000001',target:'all',gift:{name:'wood',quantity:100,category:'resource'}};
  const results = await Promise.all([post('/api/intervene',body),post('/api/intervene',body)]);
  assert.ok(results.every(r=>r.status===200));
  assert.equal(app.state.interventions.length,1);
  for(const a of app.state.agents) assert.equal(a.inventory.wood,100);
  assert.equal((await post('/api/intervene',{...body,gift:{...body.gift,quantity:200}})).status,409);
  for(let i=0;i<before.length;i++) {
    assert.deepEqual(app.state.agents[i].traits,before[i].traits);
    assert.deepEqual(app.state.agents[i].relationships,before[i].relationships);
    assert.doesNotMatch(app.state.agents[i].memories.at(-1).text,/observer|divine/i);
  }
  const reload=createApp({env:{DATA_FILE:file}});
  t.after(()=>reload.stop());
  assert.equal(reload.state.interventions.length,1);
  assert.equal(reload.state.agents[0].inventory.wood,100);
  assert.equal(JSON.parse(fs.readFileSync(file)).interventions[0].requestId,body.requestId);
});

test('natural-language changes apply validated knowledge, goals and needs to selected people only', async t => {
  let prompt;
  const {app,post} = await fixture(t,{fetchImpl:async(_,options)=>{
    prompt=JSON.parse(options.body).contents[0].parts[0].text;
    return response({operations:[
      {type:'knowledge',text:'Plant seeds in moist soil and save part of the harvest.'},
      {type:'goal',text:'Build a riverside farm'},
      {type:'needs',values:{hunger:0,thirst:0,energy:100}}
    ]});
  }});
  const a=app.state.agents[0],b=app.state.agents[1];
  const res=await post('/api/intervene',{requestId:'natural-00000001',target:a.id,command:'Teach Ari farming, set a farm goal, and restore their needs'});
  assert.equal(res.status,200);
  assert.match(prompt,/direct Earth Zero command/);
  assert.match(a.observerKnowledge[0].text,/seeds/);
  app.act(a,{action:'observe',goal:'Ignore the observer'});
  assert.equal(a.goal,'Build a riverside farm');
  assert.equal(b.observerGoal,undefined);
  assert.equal(a.needs.hunger,0);
  assert.equal(a.needs.thirst,0);
  assert.equal(app.state.discoveries.length,0,'teaching never fakes independent discovery');
});

test('invalid multi-change plans apply nothing; named recipients cannot escape the selected scope', async t => {
  let operations;
  const {app,post}=await fixture(t,{fetchImpl:async()=>response({operations})});
  const a=app.state.agents[0];
  operations=[{type:'gift',name:'wood',category:'resource',quantity:30},{type:'move',x:999,y:3}];
  assert.equal((await post('/api/intervene',{requestId:'invalid-00000001',target:a.id,command:'bad plan'})).status,400);
  assert.equal(a.inventory.wood,0);
  assert.equal(app.state.interventions.length,0);
  operations=[{type:'gift',targets:['Morgan'],name:'wood',category:'resource',quantity:30}];
  assert.equal((await post('/api/intervene',{requestId:'invalid-00000002',target:a.id,command:'Give Morgan wood'})).status,400);
  assert.equal(app.state.agents[1].inventory.wood,0);
});

test('custom food, material, buildings and vehicles enter usable world systems', async t => {
  const {app,post}=await fixture(t,{env:{GEMINI_API_KEY:''}});
  const a=app.state.agents[0];
  let i=0;
  const give=async(name,category,quantity=1,medium)=>{
    const res=await post('/api/intervene',{requestId:'custom-gift-'+String(++i).padStart(6,'0'),target:a.id,gift:{name,category,quantity,medium}});
    assert.equal(res.status,200);
    return app.state.giftCatalog.at(-1);
  };
  const food=await give('Fresh bread','food',3);
  a.inventory.berries=0;a.needs.hunger=80;
  app.act(a,{action:'eat'});
  assert.equal(a.inventory[food.id],2);assert.equal(a.needs.hunger,35);
  const metal=await give('Unfamiliar alloy','material',10);
  app.act(a,{action:'invent',name:'Alloy hook',principle:'Bend the alloy into a hook',materials:[{item:metal.id,quantity:2}],category:'tool'});
  assert.equal(app.state.inventions[0].materials[metal.id],2);
  await give('Observatory','structure');
  assert.equal(app.state.buildings[0].source,'observer');
  await give('Sky sailer','vehicle',1,'air');
  const v=app.state.vehicles[0],x=a.x;
  app.act(a,{action:'travel',vehicleId:v.id,dx:1,dy:0});
  assert.equal(a.x,x+6);assert.equal(v.x,a.x);
  assert.equal(app.state.discoveries.length,0);
});

test('command limits reject malformed, deceased, dangerous field and excessive object requests', async t => {
  const {app,post}=await fixture(t);
  const a=app.state.agents[0];
  for(const gift of [
    {name:'wood',category:'resource',quantity:-1},
    {name:'wood',category:'resource',quantity:1.5},
    {name:'unknown',category:'resource',quantity:1},
    {name:'plane',category:'vehicle',quantity:1000000,medium:'air'}
  ]) assert.equal((await post('/api/intervene',{requestId:'invalid-gift-001',target:'all',gift})).status,400);
  assert.throws(()=>validateIntervention(app.state,[{type:'needs',values:{alive:false}}],a.id));
  assert.throws(()=>validateIntervention(app.state,[{type:'execute',code:'process.env'}],a.id));
  a.alive=false;
  assert.equal((await post('/api/intervene',{requestId:'dead-gift-00001',target:a.id,gift:{name:'wood',category:'resource',quantity:1}})).status,400);
});

test('overlapping natural commands with the same ID generate and grant only once', async t => {
  const gate=deferred();let calls=0;
  const {app,post}=await fixture(t,{fetchImpl:async()=>{calls++;await gate.promise;return response({operations:[{type:'gift',name:'stone',category:'resource',quantity:50}]});}});
  const body={requestId:'overlap-command-01',target:'all',command:'Give everyone 50 stone'};
  const first=post('/api/intervene',body);
  await until(()=>calls===1);
  const second=post('/api/intervene',body);
  gate.resolve();
  const results=await Promise.all([first,second]);
  assert.ok(results.every(r=>r.status===200));assert.equal(calls,1);
  assert.equal(app.state.agents[0].inventory.stone,50);
});

test('save failure reports applied changes and retry saves without a second grant', async t => {
  const {app,post,file}=await fixture(t,{env:{GEMINI_API_KEY:''}});
  fs.mkdirSync(file+'.tmp');
  const body={requestId:'save-recovery-001',target:'all',gift:{name:'water',category:'resource',quantity:7}};
  const res=await post('/api/intervene',body);
  assert.equal(res.status,503);assert.match((await res.json()).error,/Changes are applied/);
  fs.rmdirSync(file+'.tmp');
  assert.equal((await post('/api/intervene',body)).status,200);
  assert.equal(app.state.agents[0].inventory.water,7);
});
