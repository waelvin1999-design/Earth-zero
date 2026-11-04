// Verify production behavior without moving credentials out of Render.
const base='https://earth-zero.onrender.com';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function api(route,options={}) {
  const r=await fetch(base+route,{cache:'no-store',signal:AbortSignal.timeout(150000),...options});
  const data=await r.json();
  return {ok:r.ok,status:r.status,data};
}
async function post(route,payload) {
  for(let i=0;i<3;i++) {
    const r=await api(route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
    if(r.ok)return r.data;
    if([429,503].includes(r.status)&&i<2){await pause(31000);continue;}
    throw Error('Request failed: HTTP '+r.status+'; code '+(/^[a-z_]+$/.test(r.data.code||'')?r.data.code:'unknown'));
  }
}
async function main() {
  let world,ready=false;
  const deadline=Date.now()+8*60000;
  while(Date.now()<deadline) {
    try {
      const h=await api('/api/health');
      if(h.ok&&h.data.apiVersion>=4&&h.data.ai.ready){world=(await api('/api/state')).data;ready=true;break;}
    }catch{}
    await pause(5000);
  }
  if(!ready)throw Error('Updated app and Gemini did not become ready.');
  console.log('INFLUENCE_LIVE_API_VERSION=4');
  const ari=world.agents.find(a=>a.name==='Ari'&&a.alive),morgan=world.agents.find(a=>a.name==='Morgan'&&a.alive);
  if(!ari||!morgan)throw Error('Founders unavailable.');
  const giftName='Observer test token '+crypto.randomUUID().slice(0,8);
  const gift={requestId:crypto.randomUUID(),target:ari.id,gift:{name:giftName,category:'item',quantity:1}};
  const receipt=await post('/api/intervene',gift);
  await post('/api/intervene',gift);
  let state=(await api('/api/state')).data;
  const token=state.giftCatalog.find(g=>g.name===giftName);
  if(!receipt.receipt?.changes?.length||!token||state.agents.find(a=>a.id===ari.id).inventory[token.id]!==1)throw Error('Quick gift/idempotency verification failed.');
  console.log('INFLUENCE_LIVE_QUICK_GIFT_AND_RETRY=true');
  await post('/api/intervene',{requestId:crypto.randomUUID(),target:'all',command:'Move only Ari and Morgan to world coordinates x=12, y=12. Give Ari exactly 2 berries. Do not change anyone else.'});
  state=(await api('/api/state')).data;
  if(![ari,morgan].every(a=>{const p=state.agents.find(b=>a.id===b.id);return p.x===12&&p.y===12;}))throw Error('Natural language movement did not apply.');
  console.log('INFLUENCE_LIVE_NATURAL_COMMAND=true');
  const requestId=crypto.randomUUID();
  await post('/api/agent-conversations',{requestId,from:ari.id,to:morgan.id,topic:'Say hello and briefly discuss one next step for exploring together.'});
  const replyDeadline=Date.now()+150000;
  while(Date.now()<replyDeadline){
    const history=await api('/api/agent-conversations');
    const messages=history.data.messages.filter(m=>m.threadId===requestId);
    if(messages.some(m=>m.from===ari.id)&&messages.some(m=>m.from===morgan.id)){
      console.log('INFLUENCE_LIVE_TWO_AGENT_CONVERSATION=true');
      console.log('INFLUENCE_LIVE_SAVED_PEER_MESSAGES='+messages.length);
      return;
    }
    if(messages[0]&&['failed','busy','unavailable','interrupted'].includes(messages[0].replyStatus))throw Error('Peer reply status: '+messages[0].replyStatus);
    await pause(5000);
  }
  throw Error('Peer reply did not complete in time.');
}
main().catch(e=>{console.error('Influence verification:',e.message);process.exitCode=1;});
