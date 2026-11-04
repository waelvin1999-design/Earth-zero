import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createApp } from '../server.js';
import { fixture, response, deferred, until } from './helpers.js';

test('individual conversation uses personality, memories, relationships and maintains more than 16 turns', async t => {
  const prompts = [];
  const { app, post, get } = await fixture(t, { fetchImpl: async (_, options) => {
    prompts.push(JSON.parse(options.body).contents[0].parts[0].text);
    return response({ reply: 'I remember you.', reflection: 'A new friend' });
  } });
  const a = app.state.agents[0];
  a.identity = 'A cautious explorer';
  a.memories.push({ text: 'Found a river' });
  a.relationships.friend = 17;
  for (let i = 0; i < 12; i++) {
    const res = await post('/api/chat', { agentId: a.id, message: 'Hello ' + i });
    assert.equal(res.status, 200);
  }
  assert.match(prompts[0], /A cautious explorer/);
  assert.match(prompts[0], /Found a river/);
  assert.match(prompts[0], /"friend":17/);
  const history = await (await get('/api/history?agentId=' + a.id)).json();
  assert.equal(history.messages.length, 24);
  assert.equal(a.memories.length, 13);
  assert.equal(app.publicState().modelReady, true);
});

test('overlapping chats with one person serialize and do not lose messages', async t => {
  const gates = [deferred(), deferred()];
  const prompts = [];
  const { app, post } = await fixture(t, { fetchImpl: async (_, options) => {
    const i = prompts.length;
    prompts.push(JSON.parse(options.body).contents[0].parts[0].text);
    await gates[i].promise;
    return response({ reply: 'reply ' + i });
  } });
  const agentId = app.state.agents[0].id;
  const one = post('/api/chat', { agentId, message: 'first' });
  await until(() => prompts.length === 1);
  const two = post('/api/chat', { agentId, message: 'second' });
  await new Promise(r => setTimeout(r, 20));
  assert.equal(prompts.length, 1);
  gates[0].resolve();
  await one;
  await until(() => prompts.length === 2);
  assert.match(prompts[1], /reply 0/);
  gates[1].resolve();
  await two;
  assert.equal(app.state.conversations[agentId].length, 4);
});

test('group requests start every living adult concurrently and stream completion order with partial failures', async t => {
  const gates = new Map();
  const { app, post, get } = await fixture(t, { fetchImpl: async (_, options) => {
    const name = JSON.parse(options.body).contents[0].parts[0].text.match(/You are (\w+),/)[1];
    const gate = deferred();
    gates.set(name, gate);
    await gate.promise;
    return name === 'River' ? response('{}') : response({ reply: name + ' says hello 🌍' });
  } });
  app.state.agents.push({ ...app.state.agents[0], id: 'child', name: 'Child', age: 2 });
  app.state.agents.push({ ...app.state.agents[0], id: 'dead', name: 'Dead', alive: false });
  const res = await post('/api/chat-all', { message: 'Hello everyone' }, { Accept: 'application/x-ndjson' });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /ndjson/);
  await until(() => gates.size === 5);
  assert.deepEqual([...gates.keys()], ['Ari','Morgan','River','Ash','Sage']);
  const reader = res.body.getReader();
  let text = new TextDecoder().decode((await reader.read()).value);
  gates.get('Sage').resolve();
  while (!text.includes('Sage')) text += new TextDecoder().decode((await reader.read()).value);
  assert.equal(text.includes('Ari says hello'), false, 'Sage arrives before Ari is released');
  for (const gate of gates.values()) gate.resolve();
  while (true) { const chunk = await reader.read(); if (chunk.done) break; text += new TextDecoder().decode(chunk.value); }
  const lines = text.trim().split('\n').map(JSON.parse);
  assert.equal(lines.filter(r => r.type === 'reply').length, 5);
  assert.equal(lines.find(r => r.name === 'River').error.includes('incomplete answer'), true);
  assert.equal(lines.at(-1).type, 'done');
  assert.equal(app.state.groupConversations.length, 6);
  const history = await (await get('/api/history?agentId=all')).json();
  assert.equal(history.messages.length, 6);
  assert.equal(app.state.conversations[app.state.agents[4].id].length, 2);
});

test('group JSON API remains compatible and excludes children and deceased agents', async t => {
  const { app, post } = await fixture(t, { fetchImpl: async () => response({ reply: 'Hello' }) });
  app.state.agents[0].alive = false;
  app.state.agents[1].age = 5;
  const data = await (await post('/api/chat-all', { message: 'Hello' })).json();
  assert.deepEqual(new Set(data.replies.map(r => r.name)), new Set(['River','Ash','Sage']));
});

test('clock advances 24h per real minute but hunger/thirst/energy only advance 1x', async t => {
  let time = 1000000;
  const { app } = await fixture(t, { now: () => time, env: { GEMINI_API_KEY: '' } });
  const start = app.publicState();
  const before = { ...app.state.agents[0].needs };
  time += 60000;
  app.advance();
  assert.equal(app.publicState().worldNow - start.worldNow, 86400000);
  const needs = app.state.agents[0].needs;
  assert.ok(Math.abs(needs.hunger - before.hunger - 0.16) < 1e-8);
  assert.ok(Math.abs(needs.thirst - before.thirst - 0.23) < 1e-8);
  assert.ok(Math.abs(needs.energy - before.energy + 0.08) < 1e-8);
  time += 86400000;
  app.advance();
  assert.ok(needs.hunger - before.hunger < 2, 'offline survival reconciliation is capped at 10 real minutes');
});

test('scheduler gives each adult an independent turn and a slow agent never blocks the rest', async t => {
  const gates = [];
  const prompts = [];
  const { app } = await fixture(t, { fetchImpl: async (_, options) => {
    prompts.push(JSON.parse(options.body).contents[0].parts[0].text);
    const gate = deferred(); gates.push(gate);
    await gate.promise;
    return response({ action: 'explore', dx: 1, dy: 0, reason: 'Curious about the nearby land', goal: 'Find wood' });
  } });
  const before = app.state.agents.map(a => [a.x, a.y]);
  const work = Array.from({ length: 5 }, () => app.decide());
  await until(() => gates.length === 5);
  for (const name of ['Ari','Morgan','River','Ash','Sage']) assert.ok(prompts.some(p => p.includes('You are ' + name)));
  assert.match(prompts[0], /surroundings/);
  for (const gate of gates) gate.resolve();
  await Promise.all(work);
  app.state.agents.forEach((a, i) => {
    assert.equal(a.x, before[i][0] + 1);
    assert.equal(a.y, before[i][1], 'dy=0 must not become a random move');
    assert.equal(a.goal, 'Find wood');
    assert.ok(a.memories.length > 0);
  });
  await app.decide();
  assert.equal(gates.length, 5, 'per-agent decision interval enforced');
});

test('world actions gather real resources, meet needs, communicate, and validate experiments', async t => {
  const { app } = await fixture(t);
  const [a, b] = app.state.agents;
  const tiles = app.publicState().tiles;
  const place = type => {
    for (let y = 0; y < 22; y++) for (let x = 0; x < 22; x++) if (tiles[y][x] === type) { a.x = x; a.y = y; return; }
  };
  place('forest');
  for (const material of ['berries','wood','fiber']) app.act(a, { action: 'gather', material });
  assert.equal(a.inventory.wood, 1);
  app.act(a, { action: 'eat' });
  assert.equal(a.inventory.berries, 0);
  assert.equal(a.needs.hunger, 0);
  app.act(a, { action: 'experiment', materials: ['fiber','wood'] });
  assert.equal(app.state.discoveries[0].finding, 'a rough binding');
  const n = app.state.discoveries.length;
  app.act(a, { action: 'experiment', materials: ['gold','gold'] });
  assert.equal(app.state.discoveries.length, n);
  place('water');
  app.act(a, { action: 'drink' });
  assert.equal(a.needs.thirst, 0);
  b.x = a.x; b.y = a.y;
  a.relationships[b.id] = 0;
  app.act(a, { action: 'talk', target: b.id, message: 'I found water' });
  assert.equal(a.relationships[b.id], 1, 'relationship zero is retained');
  assert.match(b.memories.at(-1).text, /I found water/);
  for (let i = 0; i < 50; i++) app.act(a, { action: 'observe' });
  assert.ok(a.memories.length > 45, 'old memories remain durable');
});

test('restart preserves IDs, personality, memories, relationships, history and discoveries, including extinct worlds', async t => {
  const { app, file } = await fixture(t, { fetchImpl: async () => response({ reply: 'Hello' }) });
  app.state.agents[0].identity = 'My original identity';
  app.state.agents[0].memories.push({ text: 'Old memory' });
  app.state.agents[0].relationships[app.state.agents[1].id] = 5;
  app.state.conversations[app.state.agents[0].id] = [{ role: 'user', content: 'Old conversation' }];
  app.state.groupConversations.push({ who: 'You', text: 'Old group conversation' });
  app.state.discoveries.push({ finding: 'Old discovery' });
  app.state.agents.forEach(a => { a.alive = false; });
  assert.equal(app.save(), true);
  const restored = createApp({ env: { DATA_FILE: file } });
  assert.deepEqual(restored.state, app.state);
  assert.deepEqual(restored.state.agents.map(a => a.name), ['Ari','Morgan','River','Ash','Sage']);
  assert.equal(restored.state.agents.every(a => !a.alive), true);
  assert.equal(restored.publicState().modelReady, false);
  assert.equal(fs.existsSync(file + '.bak'), true);
});

test('API validation, safe errors, and private data files cannot be downloaded', async t => {
  const { app, get, post } = await fixture(t, { env: { GEMINI_API_KEY: '' } });
  assert.equal((await post('/api/chat', { agentId: app.state.agents[0].id, message: 'hi' })).status, 503);
  assert.equal((await post('/api/chat', { agentId: 'missing', message: 'hi' })).status, 404);
  for (const route of ['/server.js','/gemini.js','/storage.js','/earth-zero-data.json','/.env','/../server.js']) {
    assert.equal((await get(route)).status, 404);
  }
  assert.equal((await post('/api/chat', null)).status, 400);
  assert.equal((await post('/api/chat', { message: 'x'.repeat(17000) })).status, 413);
  assert.equal(JSON.stringify(await (await get('/api/health')).json()).includes('test-key-never-expose'), false);
});

test('an individual chat preempts a slow autonomous decision for that person', async t => {
  let decisionStarted=false,decisionAborted=false;
  const {app,post}=await fixture(t,{fetchImpl:async(_,options)=>{
    const prompt=JSON.parse(options.body).contents[0].parts[0].text;
    if(prompt.includes('autonomous simulated individual')){
      decisionStarted=true;
      return new Promise((_,reject)=>options.signal.addEventListener('abort',()=>{
        decisionAborted=true;reject(options.signal.reason);
      },{once:true}));
    }
    return response({reply:'I can talk right away.'});
  }});
  const work=app.decide();
  await until(()=>decisionStarted);
  const res=await post('/api/chat',{agentId:app.state.agents[0].id,message:'Hello'});
  assert.equal(res.status,200);
  assert.equal((await res.json()).reply,'I can talk right away.');
  assert.equal(decisionAborted,true);
  await work;
  assert.equal(app.ai.status().ready,true);
});
