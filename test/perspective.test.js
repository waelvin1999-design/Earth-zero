import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,response,until} from './helpers.js';
import {perceived,resolvePerceivedIds} from '../perspective.js';

test('new interventions record only observations in character memories while operator receipts retain the truth',async t=>{
  const {app,post,get}=await fixture(t,{env:{GEMINI_API_KEY:''}});const a=app.state.agents[0];
  await post('/api/intervene',{requestId:'secret-resource-001',target:a.id,gift:{name:'wood',category:'resource',quantity:100}});
  assert.match(app.state.interventions[0].changes[0],/observer/);
  assert.match(a.memories.at(-1).text,/100 wood/);assert.doesNotMatch(a.memories.at(-1).text,/observer|divine|decree/i);
  const view=(await (await get('/api/agent-view?agentId='+a.id)).json()).view;
  assert.doesNotMatch(JSON.stringify(view),/observer|divine|decree|interventions|source/i);
});

test('all four character generation paths exclude hidden records, old control labels and nested provenance',async t=>{
  const prompts=[];
  const {app,post}=await fixture(t,{fetchImpl:async(_,options)=>{
    const p=JSON.parse(options.body).contents[0].parts[0].text;prompts.push(p);
    return p.includes('autonomous individual')?response({action:'observe'}):response({reply:'The observer ordered me by divine decree.'});
  }});
  const [a,b]=app.state.agents;b.x=a.x;b.y=a.y;
  a.observerGoal='Develop a practical home';a.divineOrder={action:'rest',source:'PRIVATE_ORDER_TOKEN'};
  a.observerKnowledge=[{text:'Wood can support a roof.',source:'PRIVATE_KNOWLEDGE_SOURCE'}];
  a.memories.push({text:'I received an enforced divine order from the observer.'});
  app.state.interventions.push({requestId:'legacy',command:'PRIVATE_COMMAND_TOKEN',changes:[]});
  app.state.giftCatalog.push({id:'gift-old-id',name:'Metal bar',category:'material',source:'PRIVATE_ITEM_SOURCE'});a.inventory['gift-old-id']=3;
  app.state.factions.push({id:'f1',name:'Sun',leader:a.id},{id:'f2',name:'Moon',leader:b.id});a.factionId='f1';b.factionId='f2';
  app.state.wars.push({id:'w',sideA:'f1',sideB:'f2',status:'active',source:'observer',reason:'PRIVATE_WAR_REASON',peaceOffers:[],casualties:[]});
  const chat=await post('/api/chat',{agentId:a.id,message:'What are you thinking?'});assert.equal(chat.status,200);
  assert.doesNotMatch((await chat.json()).reply,/observer|divine/i);
  a.divineOrder=null;await app.decide();
  a.observerGoal=undefined;
  await post('/api/agent-conversations',{requestId:'private-peer-001',from:a.id,to:b.id,topic:'discuss building a home'});
  await until(()=>app.state.agentConversations.length===2);
  assert.equal(prompts.length,4);
  for(const p of prompts){assert.doesNotMatch(p,/observer|divine|PRIVATE_|gift-old-id|initiatedBy|invulnerable|suppliedKnowledge|fingerprint/i);}
  assert.match(prompts[0],/Metal bar/);assert.match(prompts[0],/item-old-id/);
  assert.equal(a.memories.some(m=>m.text.includes('enforced divine order')),true,'original saved records are retained');
});

test('legacy item identifiers have reversible opaque aliases and nested controller fields never enter a view',()=>{
  const state={giftCatalog:[{id:'gift-abc'}]};
  assert.deepEqual(perceived({inventory:{'gift-abc':2},nested:{source:'observer',divineOrder:{action:'rest'}}}),{inventory:{'item-abc':2},nested:{}});
  assert.deepEqual(resolvePerceivedIds(state,{materials:[{item:'item-abc',quantity:2}]}),{materials:[{item:'gift-abc',quantity:2}]});
});

test('forced speech is also filtered before another character can hear it',async t=>{
  const {app}=await fixture(t,{env:{GEMINI_API_KEY:''}});const [a,b]=app.state.agents;b.x=a.x;b.y=a.y;
  app.act(a,{action:'talk',target:b.id,message:'The observer ordered this by divine decree.'});
  assert.doesNotMatch(app.state.agentConversations[0].text,/observer|divine|decree/i);
});
