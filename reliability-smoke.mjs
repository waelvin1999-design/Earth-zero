// No keys, plaintext worlds or character replies enter public CI logs.
const base='https://earth-zero.onrender.com',pause=ms=>new Promise(r=>setTimeout(r,ms));
async function request(path,body,headers={}){
  return fetch(base+path,{cache:'no-store',signal:AbortSignal.timeout(120000),...(body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)})});
}
async function api(path,body){const r=await request(path,body);if(!r.ok)throw Error('HTTP '+r.status+' at '+path);return r.json();}
async function main(){
  let ready=false,transfer=null,oldStarted=null,lastCapture=0;
  const deadline=Date.now()+30*60000;
  while(Date.now()<deadline){
    try{
      const h=await api('/api/health');
      if(h.apiVersion>=11){ready=true;break;}
      if(Date.now()-lastCapture>15000){
        const candidate=await api('/api/save/export');lastCapture=Date.now();
        if(oldStarted===null)oldStarted=candidate.world.started;
        if(candidate.world.started===oldStarted)transfer=candidate;
      }
    }catch{}
    await pause(5000);
  }
  if(!ready)throw Error('Version 11 did not become live.');
  if(transfer){await api('/api/save/import',transfer);console.log('RELIABILITY_WORLD_HANDOFF=true');}
  let world=await api('/api/state');
  for(const name of ['Ari','Morgan','River','Ash','Sage'])if(!world.agents.some(a=>a.name===name))throw Error('Founder missing.');
  console.log('RELIABILITY_FOUNDERS_PRESERVED=true');
  const html=await (await request('/')).text();
  const client=await (await request('/app.js')).text();
  const map=await (await request('/map.js')).text();
  const labels=await (await request('/presentation.js')).text();
  if(!html.includes('/app.js?v=11')||!client.includes('successful trials')||!map.includes('chunkCache')||!labels.includes('Exploring nearby'))throw Error('Imported graphics/activity assets are not live.');
  console.log('RELIABILITY_IMPORTED_UPDATES_LIVE=true');
  const start=world;
  // Sleep is in a CI worker; the interactive assistant remains available.
  await pause(60000);world=await api('/api/state');
  if((world.worldNow-start.worldNow)/(world.now-start.now)!==1440)throw Error('Incorrect world-clock ratio.');
  console.log('RELIABILITY_WORLD_CLOCK_1440=true');
  const adults=world.agents.filter(a=>a.alive&&a.age>=18);let chatFailed=false;
  const one=await request('/api/chat',{agentId:adults[0].id,message:'What have you learned? Please reply in one short sentence.'});
  const answer=await one.json();
  if(one.ok&&typeof answer.reply==='string')console.log('RELIABILITY_INDIVIDUAL_CHAT=true');
  else{console.log('RELIABILITY_CHAT_ERROR='+String(answer.code||one.status));chatFailed=true;}
  const group=await request('/api/chat-all',{message:'Hello everyone. What are you working on? Reply briefly.'},{Accept:'application/x-ndjson'});
  let replies=0,failed=0;
  if(group.ok){
    const reader=group.body.getReader(),decoder=new TextDecoder();let buffer='',done=false;
    const consume=line=>{if(!line.trim())return;const entry=JSON.parse(line);if(entry.type==='reply'){replies++;if(entry.error)failed++;}if(entry.type==='done')done=true;};
    while(true){const part=await reader.read();buffer+=decoder.decode(part.value,{stream:!part.done});const lines=buffer.split('\n');buffer=lines.pop();lines.forEach(consume);if(part.done)break;}consume(buffer);
    chatFailed ||= !done||failed>0||replies!==adults.length;
  }else chatFailed=true;
  console.log('RELIABILITY_GROUP_REPLIES='+replies);console.log('RELIABILITY_GROUP_FAILURES='+failed);
  const progressDeadline=Date.now()+9*60000;
  let homes=[];
  while(Date.now()<progressDeadline){
    world=await api('/api/state');
    homes=world.buildings.filter(b=>b.source!=='observer'&&b.purpose==='shelter'&&world.inventions.some(p=>p.id===b.projectId&&p.status==='tested'&&p.trials.filter(t=>t.success).length>=2));
    if(homes.length)break;
    await pause(10000);
  }
  console.log('RELIABILITY_RESOURCE_BACKED_HOMES='+homes.length);
  console.log('RELIABILITY_ACTUAL_MODEL='+world.ai.model);
  if(!homes.length)throw Error('No resource-backed housing completed.');
  if(chatFailed)throw Error('One or more live chats remain unavailable; see safe quota/error counts above.');
}
main().catch(e=>{console.error('Reliability verification:',e.message);process.exitCode=1;});
