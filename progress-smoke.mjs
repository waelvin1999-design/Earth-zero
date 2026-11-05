// Keep world data and credentials out of CI logs. Observe actual self-built housing.
const base='https://earth-zero.onrender.com',pause=ms=>new Promise(r=>setTimeout(r,ms));
async function api(path,body){
  const r=await fetch(base+path,{cache:'no-store',signal:AbortSignal.timeout(150000),...(body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});
  const data=await r.json();if(!r.ok)throw Error('HTTP '+r.status+' at '+path);return data;
}
async function main(){
  let ready=false,transfer=null,oldStarted=null,lastCapture=0;
  const deadline=Date.now()+9*60000;
  while(Date.now()<deadline){
    try{
      const health=await api('/api/health');
      if(health.apiVersion>=8){ready=true;break;}
      // Hold a native backup in this private process during the free-host handoff.
      // Never log or upload plaintext world data. Refresh until traffic switches.
      if(health.apiVersion>=7&&Date.now()-lastCapture>15000){
        const candidate=await api('/api/save/export');lastCapture=Date.now();
        if(oldStarted===null)oldStarted=candidate.world.started;
        if(candidate.world.started===oldStarted)transfer=candidate;
      }
    }catch{}
    await pause(5000);
  }
  if(!ready)throw Error('New application did not become live.');
  if(transfer){
    await api('/api/save/import',transfer);
    console.log('PROGRESS_LIVE_WORLD_HANDOFF=true');
  }
  let state=await api('/api/state');const a=state.agents.find(a=>a.alive&&a.name==='Ari');if(!a)throw Error('Founder unavailable.');
  const marker='PRIVATE-CONTROL-'+crypto.randomUUID();
  await api('/api/intervene',{requestId:crypto.randomUUID(),target:a.id,gift:{name:'Smooth red pebble',category:'item',quantity:1,description:marker}});
  const view=(await api('/api/agent-view?agentId='+a.id)).view;
  if(JSON.stringify(view).includes(marker)||/observer|divine|fingerprint|requestId|invulnerable|initiatedBy/i.test(JSON.stringify(view)))throw Error('Control metadata entered a character view.');
  console.log('PROGRESS_LIVE_HIDDEN_INTERVENTIONS=true');
  // Secretly set a useful intention; the person still chooses the design and does the work.
  await api('/api/intervene',{requestId:crypto.randomUUID(),target:a.id,operation:{type:'goal',text:'Develop a modest shelter with local materials, test the design and build a home.'}});
  const progressDeadline=Date.now()+9*60000;
  while(Date.now()<progressDeadline){
    state=await api('/api/state');
    const homes=state.buildings.filter(b=>b.source!=='observer'&&b.purpose==='shelter'&&state.inventions.some(p=>p.id===b.projectId&&p.status==='tested'&&p.trials.filter(t=>t.success).length>=2));
    if(homes.length){
      console.log('PROGRESS_LIVE_SELF_BUILT_HOMES='+homes.length);
      console.log('PROGRESS_LIVE_MODEL_CHOSEN_DESIGNS='+state.inventions.length);
      console.log('PROGRESS_LIVE_REAL_WORK_ACTIONS='+state.agents.reduce((n,a)=>n+(a.workPlan?.completedActions||0),0));
      const chat=await api('/api/chat',{agentId:a.id,message:'What are you working on, and what have you learned?'});
      if(typeof chat.reply!=='string'||/observer|divine decree|god mode|outside controller/i.test(chat.reply))throw Error('Character reply exposed control attribution.');
      console.log('PROGRESS_LIVE_CHARACTER_CHAT=true');
      return;
    }
    await pause(10000);
  }
  console.log('PROGRESS_LIVE_DESIGNS='+state.inventions.length);
  console.log('PROGRESS_LIVE_WORKING_PLANS='+state.agents.filter(a=>a.workPlan?.status==='working').length);
  console.log('PROGRESS_LIVE_BLOCKED_PLANS='+state.agents.filter(a=>a.workPlan?.status==='blocked').length);
  throw Error('No resource-backed shelter completed within the live observation window.');
}
main().catch(e=>{console.error('Progress verification:',e.message);process.exitCode=1;});
