// Production verification keeps credentials on Render and never logs replies.
const base = 'https://earth-zero.onrender.com';
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
async function api(route, options = {}) {
  return fetch(base + route, { cache: 'no-store', signal: AbortSignal.timeout(150000), ...options });
}
async function main() {
  let health, world;
  const deadline = Date.now() + 8 * 60000;
  while (Date.now() < deadline) {
    try {
      const h = await api('/api/health');
      const w = await api('/api/state');
      if (h.ok && w.ok) {
        health = await h.json(); world = await w.json();
        if (health.running && world.worldSize === 512 && health.apiVersion >= 3 && health.ai?.state !== 'checking') break;
      }
    } catch { /* A deploy or cold start may temporarily interrupt HTTP. */ }
    await pause(5000);
  }
  if (!health?.running || !(health.apiVersion >= 3) || world?.worldSize !== 512) throw Error('Updated application did not become live within the verification window.');
  console.log('LIVE_APPLICATION_READY=true');
  console.log('LIVE_WORLD_SIZE=' + world.worldSize);
  console.log('LIVE_AI_STATE=' + health.ai.state);
  if (!health.ai.ready) {
    console.log('LIVE_AI_ERROR_CODE=' + (health.ai.error?.code || 'not_verified'));
    throw Error('Application is live, but Gemini has not been verified. Review server-side quota/configuration.');
  }
  const adults = world.agents.filter(a => a.alive && a.age >= 18);
  const one = await api('/api/chat', { method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({agentId:adults[0].id,message:'Deployment check: please introduce yourself in one short sentence.'}) });
  if (!one.ok || typeof (await one.json()).reply !== 'string') throw Error('Live individual conversation failed (HTTP ' + one.status + ').');
  console.log('LIVE_INDIVIDUAL_CHAT_OK=true');
  const group = await api('/api/chat-all', { method:'POST',headers:{'Content-Type':'application/json',Accept:'application/x-ndjson'},
    body:JSON.stringify({message:'Deployment check: hello everyone, please reply in one short sentence.'}) });
  if (!group.ok) throw Error('Live group conversation failed (HTTP ' + group.status + ').');
  const reader=group.body.getReader(),decoder=new TextDecoder();let buffer='',replies=0,failed=0,done=false;
  const consume=line=>{
    if(!line.trim())return;
    const item=JSON.parse(line);
    if(item.type==='reply'){replies++;if(item.error)failed++;}
    if(item.type==='done')done=true;
  };
  while(true){const part=await reader.read();buffer+=decoder.decode(part.value,{stream:!part.done});const lines=buffer.split('\n');buffer=lines.pop();lines.forEach(consume);if(part.done)break;}
  consume(buffer);
  console.log('LIVE_GROUP_REPLIES=' + replies);
  console.log('LIVE_GROUP_FAILURES=' + failed);
  if(!done||failed||replies!==adults.length)throw Error('Not every living adult completed a live group reply.');
  console.log('LIVE_GROUP_CHAT_OK=true');
}
main().catch(e=>{console.error('Live verification:',e.message);process.exitCode=1;});
