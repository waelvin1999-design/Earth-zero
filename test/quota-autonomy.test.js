import test from 'node:test';
import assert from 'node:assert/strict';
import {createGemini} from '../gemini.js';
import {fixture,response} from './helpers.js';

test('daily quota failures survive restart and do not repeatedly hit the exhausted model',async()=>{
  let time=Date.UTC(2026,10,5,12),calls=0;const usage={};
  const options={key:'secret',usage,now:()=>time,fetchImpl:async()=>{calls++;return new Response(JSON.stringify({error:{message:'secret',details:[{violations:[{quotaId:'GenerateRequestsPerDayPerProjectPerModel-FreeTier'}]},{retryDelay:'20s'}]}}),{status:429});}};
  const a=createGemini(options);await assert.rejects(a.generate('hi'),{code:'rate_limit'});
  time+=3600000;
  const b=createGemini(options);await assert.rejects(b.generate('hi'),{code:'rate_limit'});
  assert.equal(calls,1);assert.ok(b.status().retryAt>time);assert.ok(!JSON.stringify(b.status()).includes('secret'));
});

test('429s honor RetryInfo and repeated minute limits increase the backoff',async()=>{
  let time=1000000,calls=0;
  const ai=createGemini({key:'secret',now:()=>time,fetchImpl:async()=>{calls++;return new Response(JSON.stringify({error:{details:[{retryDelay:'90s'}]}}),{status:429});}});
  await assert.rejects(ai.generate('hi'));assert.equal(ai.status().retryAt,time+90000);
  time+=90001;await assert.rejects(ai.generate('hi'));assert.equal(calls,2);
  assert.equal(ai.status().retryAt,time+90000);
});

test('exhausted primary uses only configured fallback and reports its verified model',async()=>{
  const urls=[];
  const ai=createGemini({key:'secret',model:'primary',fallbackModels:['fallback'],fetchImpl:async url=>{
    urls.push(url);return url.includes('/primary:')?new Response('',{status:429}):response({reply:'Here'});
  }});
  assert.equal((await ai.generate('hi')).reply,'Here');
  assert.equal(ai.status().model,'fallback');assert.equal(ai.status().ready,true);
  await ai.generate('hi');assert.equal(urls.filter(u=>u.includes('/primary:')).length,1);
});

test('background allowance preserves concurrent human chats and resets on a new day',async()=>{
  let time=Date.UTC(2026,10,5),calls=0;const usage={};
  const ai=createGemini({key:'secret',backgroundDailyLimit:1,usage,now:()=>time,fetchImpl:async(_,o)=>{
    calls++;return response(JSON.parse(o.body).contents[0].parts[0].text==='decide'?{action:'observe'}:{reply:'Hi'});
  }});
  await ai.generate('decide','decision');
  await assert.rejects(ai.generate('peer','chat',{priority:'background'}),{code:'background_budget'});
  const replies=await Promise.all(Array.from({length:5},()=>ai.generate('hi')));
  assert.equal(replies.length,5);assert.equal(calls,6);assert.equal(ai.status().ready,true);
  time+=86400000;await ai.generate('decide','decision');assert.equal(calls,7);
});

test('during Gemini outage founders independently gather, discover binding, test and build actual homes',async t=>{
  let time=1000000;
  const {app}=await fixture(t,{now:()=>time,env:{GEMINI_API_KEY:'',LOCAL_AUTONOMY:'true'}});
  const traits=app.state.agents.map(a=>structuredClone(a.traits));
  const random=Math.random;Math.random=()=>0;
  try{for(let i=0;i<350&&!app.state.buildings.length;i++){time+=5001;app.advance();}}finally{Math.random=random;}
  assert.ok(app.state.buildings.length>0);
  const home=app.state.buildings[0],p=app.state.inventions.find(p=>p.id===home.projectId),a=app.state.agents.find(a=>a.id===p.creator);
  assert.ok(a.discoveries.includes('a rough binding'));
  assert.equal(p.status,'tested');assert.equal(p.trials.filter(t=>t.success).length,2);
  assert.ok(a.memories.some(m=>m.text==='gathered wood'));
  assert.deepEqual(app.state.agents.map(a=>a.traits),traits);
  assert.deepEqual(app.state.agents.map(a=>a.name),['Ari','Morgan','River','Ash','Sage']);
});

test('all concurrent adult chats complete through the available fallback after primary 429s',async t=>{
  let time=1000000;
  const {post,app}=await fixture(t,{now:()=>time,env:{GEMINI_MODEL:'primary',GEMINI_FALLBACK_MODELS:'fallback,unused'},fetchImpl:async(url,o)=>{
    await new Promise(resolve=>setTimeout(resolve,url.includes('/primary:')?3:1));
    if(url.includes('/primary:'))return new Response('',{status:429});
    return response({reply:'I am here.'});
  }});
  const r=await post('/api/chat-all',{message:'Hello everyone'});const data=await r.json();
  assert.equal(r.status,200);assert.equal(data.replies.length,5);
  assert.ok(data.replies.every(r=>r.reply==='I am here.'&&!r.error));
  assert.equal(app.ai.status().ready,true);
});

test('an impossible blocked design is retained while local outage work chooses a feasible task',async t=>{
  let time=1000000;const {app}=await fixture(t,{now:()=>time,env:{GEMINI_API_KEY:'',LOCAL_AUTONOMY:'true'}});
  const a=app.state.agents[0];app.act(a,{action:'invent',name:'Impossible flyer',category:'vehicle',medium:'air',principle:'one stone flies',materials:['stone']});
  const random=Math.random;Math.random=()=>0;
  try{for(let i=0;i<500&&(!app.state.buildings.length||!a.suspendedWorkPlans?.length);i++){time+=5001;app.advance();}}finally{Math.random=random;}
  assert.ok(app.state.inventions.some(p=>p.name==='Impossible flyer'));
  assert.equal(app.state.vehicles.length,0);assert.ok(app.state.buildings.length>0);
  assert.ok(a.suspendedWorkPlans.length>0);
});

test('an overall deadline is a real provider timeout, while human cancellations preserve verification',async()=>{
  let calls=0;
  const ai=createGemini({key:'secret',requestTimeoutMs:20,timeoutMs:200,fetchImpl:async(_,o)=>{
    if(++calls===1)return response({reply:'Verified'});
    return new Promise((_,reject)=>o.signal.addEventListener('abort',()=>reject(o.signal.reason),{once:true}));
  }});
  await ai.generate('hi');assert.equal(ai.status().ready,true);
  const keepAlive=setTimeout(()=>{},300);
  try{await assert.rejects(ai.generate('wait'),{code:'timeout'});}finally{clearTimeout(keepAlive);}
  assert.equal(ai.status().ready,false);assert.equal(ai.status().error.code,'timeout');
  assert.ok(ai.status().retryAt>Date.now());
});

test('healthy Gemini does not leave agents idle between model turns, and can replace local plans',async t=>{
  let time=1000000,calls=0;
  const {app}=await fixture(t,{now:()=>time,env:{LOCAL_AUTONOMY:'true'},fetchImpl:async(_,o)=>{
    calls++;return response(JSON.parse(o.body).contents[0].parts[0].text==='hi'?{reply:'Verified'}:{action:'plan',goal:'a new idea',steps:[{action:'observe'}]});
  }});
  await app.ai.generate('hi');assert.equal(app.ai.status().ready,true);
  app.runAutonomousWork();const a=app.state.agents[0];
  assert.equal(a.workPlan.status,'working');assert.equal(a.workPlan.origin,'local');
  const before=a.workPlan.completedActions;
  for(let i=0;i<5;i++){time+=5001;app.runAutonomousWork();}
  assert.ok(a.workPlan.completedActions>before);
  await app.decide();assert.equal(calls,2);assert.equal(a.workPlan.goal,'a new idea');
  assert.notEqual(a.workPlan.origin,'local');
});
