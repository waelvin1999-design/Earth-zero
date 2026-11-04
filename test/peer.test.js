import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createApp} from '../server.js';
import {fixture,response,until,deferred} from './helpers.js';

test('autonomous talk produces a genuine reply, both memories, filterable history and durable records', async t=>{
  let peerPrompt;
  const {app,get,file}=await fixture(t,{fetchImpl:async(_,options)=>{
    const p=JSON.parse(options.body).contents[0].parts[0].text;
    if(p.includes('autonomous simulated individual')) return response({action:'talk',target:'Morgan',message:'Where should we find water?'});
    peerPrompt=p;
    return response({reply:'Let us check the low ground near the trees.'});
  }});
  const [a,b]=app.state.agents;b.x=a.x;b.y=a.y;
  a.observerKnowledge=[{text:'Water flows downhill.',at:1}];
  await app.decide();
  await until(()=>app.state.agentConversations.length===2);
  await until(()=>app.state.agentConversations[0].replyStatus==='replied');
  const [first,reply]=app.state.agentConversations;
  assert.equal(first.from,a.id);assert.equal(reply.from,b.id);assert.equal(first.threadId,reply.threadId);
  assert.match(peerPrompt,/another person in Earth Zero/);
  assert.match(peerPrompt,/Water flows downhill/);
  assert.match(a.memories.at(-1).text,/Morgan replied/);
  assert.match(b.memories.at(-1).text,/I replied to Ari/);
  assert.equal((await (await get('/api/agent-conversations?agentId='+a.id)).json()).messages.length,2);
  assert.equal((await (await get('/api/agent-conversations?agentId='+app.state.agents[2].id)).json()).messages.length,0);
  await app.save();
  const reload=createApp({env:{DATA_FILE:file}});t.after(()=>reload.stop());
  assert.equal(reload.state.agentConversations.length,2);
  assert.equal(app.state.conversations[a.id],undefined,'peer speech stays separate from human chats');
});

test('distant speech does not create a fictional conversation',async t=>{
  const {app}=await fixture(t,{env:{GEMINI_API_KEY:''}});
  const [a,b]=app.state.agents;b.x=400;b.y=400;
  app.act(a,{action:'talk',target:b.id,message:'Hello'});
  assert.equal(app.state.agentConversations.length,0);
});

test('peer provider errors keep the first message and mark the missing reply explicitly',async t=>{
  const {app}=await fixture(t,{fetchImpl:async(_,options)=>{
    const p=JSON.parse(options.body).contents[0].parts[0].text;
    return p.includes('autonomous simulated individual') ? response({action:'talk',target:'Morgan',message:'Hello Morgan'}) : response('{}');
  }});
  const [a,b]=app.state.agents;b.x=a.x;b.y=a.y;
  await app.decide();
  await until(()=>app.state.agentConversations[0]?.replyStatus==='failed');
  assert.equal(app.state.agentConversations.length,1);
});

test('human chat cancels a pending peer reply without losing the opening speech',async t=>{
  let started=false,aborted=false;
  const {app,post}=await fixture(t,{fetchImpl:async(_,options)=>{
    const p=JSON.parse(options.body).contents[0].parts[0].text;
    if(p.includes('autonomous simulated individual'))return response({action:'talk',target:'Morgan',message:'Can you help?'});
    if(p.includes('another person in Earth Zero')){
      started=true;
      return new Promise((_,reject)=>options.signal.addEventListener('abort',()=>{aborted=true;reject(options.signal.reason);},{once:true}));
    }
    return response({reply:'Yes observer, I can talk.'});
  }});
  const [a,b]=app.state.agents;b.x=a.x;b.y=a.y;
  await app.decide();await until(()=>started);
  assert.equal((await post('/api/chat',{agentId:b.id,message:'Hello'})).status,200);
  assert.equal(aborted,true);assert.equal(app.state.agentConversations[0].replyStatus,'interrupted');
  assert.equal(app.state.agentConversations.length,1);
});

test('observer can start a real two-person exchange once, and retries cannot reuse an ID for other people',async t=>{
  let calls=0;
  const {app,post}=await fixture(t,{fetchImpl:async()=>{calls++;return response({reply:'Let us explore together.'});}});
  const [a,b,c]=app.state.agents;b.x=a.x;b.y=a.y;c.x=a.x;c.y=a.y;
  const body={requestId:'peer-start-000001',from:a.id,to:b.id,topic:'Explore together'};
  assert.equal((await post('/api/agent-conversations',body)).status,200);
  await until(()=>app.state.agentConversations.length===2);
  assert.equal((await post('/api/agent-conversations',body)).status,200);
  assert.equal(calls,2);
  assert.equal(app.state.agentConversations[0].initiatedBy,'observer');
  assert.equal((await post('/api/agent-conversations',{...body,to:c.id})).status,409);
  b.x=400;
  assert.equal((await post('/api/agent-conversations',{...body,requestId:'peer-start-000002'})).status,400);
});

test('retrying a peer conversation after a save failure preserves the first line and generates one reply',async t=>{
  let calls=0;
  const {app,post,file}=await fixture(t,{fetchImpl:async()=>{calls++;return response({reply:'Let us find water.'});}});
  const [a,b]=app.state.agents;b.x=a.x;b.y=a.y;
  const body={requestId:'peer-save-retry-001',from:a.id,to:b.id,topic:'Find water'};
  fs.mkdirSync(file+'.tmp');
  assert.equal((await post('/api/agent-conversations',body)).status,503);
  assert.equal(app.state.agentConversations.length,1);
  fs.rmdirSync(file+'.tmp');
  assert.equal((await post('/api/agent-conversations',body)).status,200);
  await until(()=>app.state.agentConversations.length===2);
  assert.equal(calls,2);
});

test('a requested conversation reserves both participants while its first line is generated',async t=>{
  const gate=deferred();let opening=false,decisionName;
  const {app,post}=await fixture(t,{fetchImpl:async(_,options)=>{
    const prompt=JSON.parse(options.body).contents[0].parts[0].text;
    if(prompt.includes('starting a conversation')){opening=true;await gate.promise;return response({reply:'Let us explore.'});}
    if(prompt.includes('autonomous simulated individual')){decisionName=prompt.match(/You are (\w+)/)[1];return response({action:'observe'});}
    return response({reply:'Agreed, let us explore.'});
  }});
  const [a,b]=app.state.agents;b.x=a.x;b.y=a.y;
  const start=post('/api/agent-conversations',{requestId:'peer-reservation-01',from:a.id,to:b.id,topic:'Exploration'});
  await until(()=>opening);
  await app.decide();
  assert.equal(decisionName,'River');
  gate.resolve();assert.equal((await start).status,200);
  await until(()=>app.state.agentConversations.length===2);
});
