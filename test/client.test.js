import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createWorldClock} from '../clock.js';
import {lifeStage,describeAction} from '../presentation.js';
import { fixture, createRequest, response, until } from './helpers.js';

function client(fetchImpl) {
  const elements = new Map();
  const element = id => {
    if (!elements.has(id)) elements.set(id, { value:'',innerHTML:'',textContent:'',className:'',style:{},disabled:false,
      scrollTop:0,scrollHeight:100,scrollIntoView(){} });
    return elements.get(id);
  };
  const context = vm.createContext({
    document:{getElementById:element,addEventListener(){}}, navigator:{},
    fetch:fetchImpl, TextDecoder, Date, AbortSignal, performance,createWorldClock,lifeStage,describeAction, setInterval(){}, console,
    createMap:()=>({update(){},zoomIn(){},zoomOut(){},focus(){},overview(){}})
  });
  const source = fs.readFileSync(new URL('../app.js',import.meta.url),'utf8').replace(/^import[^\n]+\n/gm,'');
  vm.runInContext(source,context);
  return {context,element};
}

test('client completes individual and streamed group chats, escapes output, and reloads group history', async t => {
  const {app} = await fixture(t, {fetchImpl:async(_,options)=>{
    const name=JSON.parse(options.body).contents[0].parts[0].text.match(/You are (\w+),/)[1];
    return response({reply:name+' says 🌊 <script>bad</script>'});
  }});
  const request=createRequest(app);
  const {context,element}=client((url,options)=>request(new URL(url,'http://earth-zero.test'),options));
  await until(()=>element('agents').innerHTML.includes('Ari'));
  element('message').value='Hello';
  await context.sendMessage();
  assert.match(element('chatHistory').innerHTML,/Ari says/);
  assert.doesNotMatch(element('chatHistory').innerHTML,/<script>/);
  assert.match(element('chatHistory').innerHTML,/&lt;script&gt;/);
  context.setMode('all');
  element('message').value='Hello everyone';
  await context.sendMessage();
  assert.equal(element('chatStatus').textContent,'5 people replied.');
  assert.equal(element('sendBtn').disabled,false);
  assert.equal(element('agentSelect').disabled,false);
  element('chatHistory').innerHTML='';
  await context.loadHistory();
  for(const name of ['Ari','Morgan','River','Ash','Sage'])assert.match(element('chatHistory').innerHTML,new RegExp(name+' says'));
});

test('incremental parser handles JSON/UTF-8 split across arbitrary byte chunks', async () => {
  const bytes=new TextEncoder().encode('{"type":"reply","name":"Sage","reply":"Hello 🌍"}\n{"type":"done","total":1}\n');
  const {context}=client(async(url)=>url==='/api/chat-all'?new Response(new ReadableStream({start(controller){
    for(let i=0;i<bytes.length;i+=2)controller.enqueue(bytes.slice(i,i+2));controller.close();
  }})):new Response(JSON.stringify({agents:[],tiles:[],events:[],worldSize:512,colonies:[],discoveries:[]})));
  const replies=[];
  await context.groupChat('Hi',reply=>replies.push(reply));
  assert.equal(replies.length,1);
  assert.equal(replies[0].reply,'Hello 🌍');
});

test('interrupted stream reports an error while preserving already received replies', async () => {
  const {context}=client(async(url)=>url==='/api/chat-all'
    ?new Response('{"type":"reply","name":"Sage","reply":"Hello"}\n')
    :new Response(JSON.stringify({agents:[],tiles:[],events:[],worldSize:512,colonies:[],discoveries:[]})));
  const replies=[];
  await assert.rejects(context.groupChat('Hi',r=>replies.push(r)),/Connection interrupted/);
  assert.equal(replies[0].reply,'Hello');
});

test('offline refresh clears a previously connected display', async t => {
  const {app}=await fixture(t,{fetchImpl:async()=>response({reply:'Hello'})});
  await app.ai.generate('Hello');
  const request=createRequest(app);let offline=false;
  const {context,element}=client((url,options)=>{
    if(offline)throw Error('Network offline');
    return request(new URL(url,'http://earth-zero.test'),options);
  });
  await until(()=>element('aiStatus').textContent==='Connected');
  offline=true;await context.refresh();
  assert.equal(element('aiStatus').textContent,'Unknown (offline)');
});

test('imported activity, life stages and prototype progress display real data safely',async t=>{
  const {app}=await fixture(t);const a=app.state.agents[0];
  a.ageAtEpoch=61;a.lastAction={type:'gather',resource:'wood <script>unsafe</script>'};
  app.act(a,{action:'invent',name:'Roof <img src=x>',principle:'Bind wood',category:'structure',purpose:'shelter',materials:['wood','wood','fiber']});
  a.workPlan=null;a.lastAction={type:'gather',resource:'wood <script>unsafe</script>'};
  app.state.inventions[0].trials.push({success:true,observation:'Held <script>unsafe</script>'},{success:false,observation:'Failed'});
  const request=createRequest(app);const {element}=client((url,o)=>request(new URL(url,'http://earth-zero.test'),o));
  await until(()=>element('inventions').innerHTML.includes('1/2 successful trials'));
  assert.match(element('agents').innerHTML,/Elder/);
  assert.match(element('agents').innerHTML,/Gathering wood &lt;script&gt;/);
  assert.match(element('inventions').innerHTML,/width:50%/);
  assert.match(element('inventions').innerHTML,/aria-valuenow="1"/);
  assert.doesNotMatch(element('inventions').innerHTML,/<script>|<img/);
});
