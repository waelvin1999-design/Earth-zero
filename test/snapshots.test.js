import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createApp} from '../server.js';
import {fixture,response,deferred,until,createRequest} from './helpers.js';

test('manual save, full export and restore preserve complete memories, history, health, war and IDs without secrets',async t=>{
  const {app,get,post,file}=await fixture(t,{now:()=>1000000});
  const [a,b]=app.state.agents;
  a.memories=Array.from({length:80},(_,i)=>({at:Date.now(),text:'Long memory '+i+' '+'.'.repeat(300)}));
  app.state.conversations[a.id]=[{role:'user',content:'remember me'}];app.state.groupConversations=[{who:'You',text:'group history'}];
  a.health=62;app.act(a,{action:'declare_war',target:b.id});
  assert.equal((await post('/api/save',{})).status,200);
  const backup=await (await get('/api/save/export')).json();
  assert.equal(backup.format,'earth-zero-save-v1');assert.ok(backup.world.agents[0].memories.length>=80);
  assert.equal(JSON.stringify(backup).includes('test-key-never-expose'),false);
  const originalIds=app.state.agents.map(p=>p.id);
  a.memories=[];a.health=10;a.inventory.wood=300;await app.save();
  assert.equal((await post('/api/save/import',backup)).status,200);
  assert.equal(app.state.agents[0].health,62);assert.equal(app.state.agents[0].inventory.wood,0);assert.ok(app.state.agents[0].memories.length>=80);
  assert.equal(app.state.conversations[a.id][0].content,'remember me');assert.equal(app.state.wars[0].status,'active');
  assert.deepEqual(app.state.agents.map(p=>p.id),originalIds);
  const reload=createApp({env:{DATA_FILE:file}});t.after(()=>reload.stop());assert.equal(reload.state.agents[0].health,62);
});

test('invalid snapshots and failed restore writes leave the current world intact',async t=>{
  const {app,get,post,file}=await fixture(t);const id=app.state.agents[0].id;
  const backup=await (await get('/api/save/export')).json();
  for(const broken of [
    {...backup,format:'not-earth-zero'},
    {...backup,world:{...backup.world,agents:'bad'}},
    {...backup,world:{...backup.world,wars:[{id:'broken'}]}}
  ])assert.equal((await post('/api/save/import',broken)).status,400);
  const bad=structuredClone(backup);bad.world.agents[0].health=-5;
  assert.equal((await post('/api/save/import',bad)).status,400);
  fs.mkdirSync(file+'.tmp');
  assert.equal((await post('/api/save/import',backup)).status,503);
  assert.equal(app.state.agents[0].id,id);
  assert.equal((await post('/api/save',{})).status,503);
  assert.equal((await get('/api/save/export')).status,200,'backup can be rescued even when server storage is failing');
  fs.rmdirSync(file+'.tmp');
});

test('restore rejects a pending human conversation instead of letting an old reply corrupt the imported world',async t=>{
  const gate=deferred();let started=false;
  const {app,get,post}=await fixture(t,{fetchImpl:async()=>{started=true;await gate.promise;return response({reply:'Done'});}});
  const backup=await (await get('/api/save/export')).json();
  const chat=post('/api/chat',{agentId:app.state.agents[0].id,message:'Hello'});await until(()=>started);
  assert.equal((await post('/api/save/import',backup)).status,409);
  gate.resolve();await chat;
  assert.equal((await post('/api/save/import',backup)).status,200);
  assert.equal(Object.keys(app.state.conversations).length,0);
});

test('malformed backup inventory and prototype keys cannot poison a world',async t=>{
  const {get,post}=await fixture(t);const backup=await (await get('/api/save/export')).json();
  backup.world.agents[0].inventory.wood=-1;
  assert.equal((await post('/api/save/import',backup)).status,400);
  backup.world.agents[0].inventory.wood=0;
  backup.world.explored=JSON.parse('{"__proto__":{"polluted":true}}');
  assert.equal((await post('/api/save/import',backup)).status,400);assert.equal({}.polluted,undefined);
});

test('incomplete genetics cannot enter the running world through a backup',async t=>{
  const {get,post}=await fixture(t);const backup=await (await get('/api/save/export')).json();
  backup.world.agents[0].genome={};
  assert.equal((await post('/api/save/import',backup)).status,400);
});

test('backup restoration preserves Unicode even when network chunks split every UTF-8 character',async t=>{
  const {app,get}=await fixture(t);const backup=await (await get('/api/save/export')).json();
  const memory='A river 🌊, a world 🌍, العربية and 日本語';
  backup.world.agents[0].memories.push({text:memory,at:Date.now()});
  const bytes=Buffer.from(JSON.stringify(backup));
  const request=createRequest(app);
  const result=await request(new URL('http://earth-zero.test/api/save/import'),{method:'POST',
    headers:{'Content-Type':'application/json'},bodyChunks:Array.from(bytes,b=>Buffer.from([b]))});
  assert.equal(result.status,200);assert.equal(app.state.agents[0].memories.at(-1).text,memory);
});
