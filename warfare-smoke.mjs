// Production checks use server-side Gemini credentials only. Never print world data.
const base='https://earth-zero.onrender.com';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function api(path,body){
  const response=await fetch(base+path,{cache:'no-store',signal:AbortSignal.timeout(150000),...(body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});
  const data=await response.json();if(!response.ok)throw Error('HTTP '+response.status+' at '+path+' ('+(/^[a-z_]+$/.test(data.code||'')?data.code:'request')+')');return data;
}
async function main(){
  let ready=false;
  const deadline=Date.now()+9*60000;
  while(Date.now()<deadline){try{if((await api('/api/health')).apiVersion>=5){ready=true;break;}}catch{}await pause(5000);}
  if(!ready)throw Error('Updated server did not become live.');
  const world=await api('/api/state'),a=world.agents.find(a=>a.name==='Ari'&&a.alive),b=world.agents.find(a=>a.name==='Morgan'&&a.alive);
  if(!a||!b)throw Error('Founders unavailable.');
  const power=(target,operation)=>api('/api/intervene',{target,operation,requestId:crypto.randomUUID()});
  await power(a.id,{type:'protect',value:true});await power(b.id,{type:'protect',value:true});
  const gift={requestId:crypto.randomUUID(),target:a.id,gift:{name:'wood',category:'resource',quantity:3}};
  await api('/api/intervene',gift);
  const remove={requestId:crypto.randomUUID(),target:a.id,operation:{type:'remove',name:'wood',category:'resource',quantity:2}};
  await api('/api/intervene',remove);await api('/api/intervene',remove);
  let state=await api('/api/state');
  if(state.agents.find(p=>p.id===a.id).inventory.wood!==a.inventory.wood+1)throw Error('Removal/idempotency failed.');
  console.log('WAR_LIVE_REMOVAL_AND_RETRY=true');
  await power(a.id,{type:'move',x:12,y:12});await power(b.id,{type:'move',x:12,y:12});
  await power(a.id,{type:'health',value:85});
  if((await api('/api/state')).agents.find(p=>p.id===a.id).health<84.9)throw Error('Health update failed.');
  await power(a.id,{type:'war',enemy:b.id,enforce:true,reason:'Protected deployment verification'});
  await pause(6000);state=await api('/api/state');
  if(!state.wars.some(w=>w.status==='active')||!state.battles.some(v=>v.attacker===a.id&&v.defender===b.id&&v.damage===0))throw Error('Protected enforced warfare failed.');
  console.log('WAR_LIVE_FACTIONS_ORDERS_AND_PROTECTION=true');
  await power('all',{type:'peace'});await power(a.id,{type:'health',value:100});await power(b.id,{type:'health',value:100});
  await power(a.id,{type:'protect',value:a.invulnerable});await power(b.id,{type:'protect',value:b.invulnerable});
  await power(a.id,{type:'remove',name:'wood',category:'resource',quantity:1});
  state=await api('/api/state');if(state.wars.some(w=>w.status==='active')||!state.divinePeace)throw Error('Divine peace failed.');
  console.log('WAR_LIVE_PEACE_AND_HEALING=true');
  await api('/api/save',{});
  const backup=await api('/api/save/export');
  if(backup.format!=='earth-zero-save-v1'||!backup.world.agents.every(p=>Number.isFinite(p.health)))throw Error('Full backup failed.');
  const ids=backup.world.agents.map(p=>p.id).join(',');
  await api('/api/save/import',backup);
  state=await api('/api/state');if(state.agents.map(p=>p.id).join(',')!==ids)throw Error('Restore IDs changed.');
  console.log('WAR_LIVE_SAVE_EXPORT_RESTORE=true');
  // One genuine natural-language power check; quick powers above do not need AI.
  const command={requestId:crypto.randomUUID(),target:a.id,command:'Set Ari health to exactly 100. Do not give anything or change anyone else.'};
  for(let i=0;;i++){try{await api('/api/intervene',command);break;}catch(e){if(i>=2)throw e;await pause(31000);}}
  console.log('WAR_LIVE_NATURAL_DIVINE_COMMAND=true');
}
main().catch(e=>{console.error('Warfare verification:',e.message);process.exitCode=1;});
