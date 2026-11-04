import test from 'node:test';
import assert from 'node:assert/strict';
import { createPostgresStorage } from '../postgres-storage.js';
import { fixture, response, deferred, until } from './helpers.js';

const sample = text => ({ agents: [{ id:'ari',name:'Ari',memories:[{text}] }],conversations:{ari:[{role:'user',content:text}]} });
function database() {
  const rows=new Map(),calls=[];
  const db={rows,calls,outage:false,lostResponse:false};
  db.query=async(text,values=[])=>{
    calls.push({text,values});
    if(db.outage)throw Error('sensitive-db-connection-string');
    const [id,json,writeId,revision]=values;
    if(text.startsWith('CREATE'))return [];
    if(text.startsWith('SELECT state'))return rows.has(id)?[{state:structuredClone(rows.get(id).state),revision:rows.get(id).revision}]:[];
    if(text.startsWith('SELECT revision'))return rows.has(id)?[{revision:rows.get(id).revision,write_id:rows.get(id).write_id}]:[];
    if(text.startsWith('INSERT')){
      if(rows.has(id))return [];
      rows.set(id,{state:JSON.parse(json),previous_state:null,revision:1,write_id:writeId});
    }else if(text.startsWith('UPDATE')){
      const old=rows.get(id);
      if(!old||old.revision!==revision)return [];
      rows.set(id,{state:JSON.parse(json),previous_state:old.state,revision:old.revision+1,write_id:writeId});
    }else throw Error('Unexpected SQL');
    if(db.lostResponse){db.lostResponse=false;throw Error('Response lost after commit');}
    return [{revision:rows.get(id).revision}];
  };
  return db;
}

test('database saves serialize immutable snapshots and survive application restarts',async()=>{
  const db=database();
  const store=await createPostgresStorage('',{query:db.query});
  assert.equal(store.world,null);
  const a=sample('first');const first=store.save(a);
  a.agents[0].memories[0].text='second';const second=store.save(a);
  assert.deepEqual(await Promise.all([first,second]),[true,true]);
  assert.equal(db.rows.get('earth-zero').previous_state.agents[0].memories[0].text,'first');
  const restored=await createPostgresStorage('',{query:db.query});
  assert.equal(restored.world.agents[0].memories[0].text,'second');
  assert.equal(restored.status().backend,'postgres');
});

test('stale database writers cannot overwrite a newer world',async()=>{
  const db=database();
  const first=await createPostgresStorage('',{query:db.query});
  const stale=await createPostgresStorage('',{query:db.query});
  assert.equal(await first.save(sample('newer')),true);
  assert.equal(await stale.save(sample('stale')),false);
  assert.equal(db.rows.get('earth-zero').state.agents[0].memories[0].text,'newer');
  assert.match(stale.status().error,/Another process/);
});

test('an ambiguous committed write is recognized without duplicating a revision',async()=>{
  const db=database(),store=await createPostgresStorage('',{query:db.query});
  db.lostResponse=true;
  assert.equal(await store.save(sample('saved once')),true);
  assert.equal(store.status().revision,1);
  assert.equal(db.rows.get('earth-zero').revision,1);
});

test('database failures are safe, report no credentials, and never create a fallback world',async()=>{
  const db=database(),store=await createPostgresStorage('',{query:db.query});
  await store.save(sample('original'));db.outage=true;
  assert.equal(await store.save(sample('not saved')),false);
  assert.equal(JSON.stringify(store.status()).includes('sensitive-db'),false);
  await assert.rejects(createPostgresStorage('',{query:db.query}),/left untouched/);
  assert.equal(db.rows.get('earth-zero').state.agents[0].memories[0].text,'original');
  db.outage=false;
  assert.equal(await store.save(sample('recovered')),true);
});

test('malformed stored state is never replaced and world IDs remain SQL parameters',async()=>{
  const db=database();db.rows.set('earth-zero',{state:{agents:'broken'},revision:1});
  await assert.rejects(createPostgresStorage('',{query:db.query}),/invalid/);
  assert.deepEqual(db.rows.get('earth-zero').state,{agents:'broken'});
  const worldId="world'; DROP TABLE accounts; --";
  const store=await createPostgresStorage('',{query:db.query,worldId});
  await store.save(sample('safe'));
  assert.ok(db.calls.every(c=>!c.text.includes(worldId)));
});

test('chat waits for durable database saves before reporting success',async t=>{
  const gate=deferred();let calls=0,finished=false;
  const storageProvider={world:null,save:()=>++calls===1?gate.promise:Promise.resolve(true),status:()=>({backend:'postgres'})};
  const {app,post}=await fixture(t,{storageProvider,fetchImpl:async()=>response({reply:'Remembered'})});
  const pending=post('/api/chat',{agentId:app.state.agents[0].id,message:'Hello'}).then(r=>{finished=true;return r;});
  await until(()=>calls===1);
  assert.equal(finished,false);
  gate.resolve(true);
  assert.equal((await pending).status,200);
});

test('chat does not claim success when a database save failed',async t=>{
  const storageProvider={world:null,save:()=>Promise.resolve(false),status:()=>({backend:'postgres',error:'Storage unavailable'})};
  const {app,post}=await fixture(t,{storageProvider,fetchImpl:async()=>response({reply:'Pending save'})});
  const result=await post('/api/chat',{agentId:app.state.agents[0].id,message:'Hello'});
  assert.equal(result.status,503);
  assert.equal((await result.json()).code,'storage');
});
