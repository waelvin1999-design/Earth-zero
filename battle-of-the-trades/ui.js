'use strict';
/* ---------- touch ---------- */
function toWorld(ev){const r=cv.getBoundingClientRect(),a=((ev.clientX-r.left)*dpr-ox)/sc,b=((ev.clientY-r.top)*dpr-oy)/sc;return port?{x:b,y:a}:{x:a,y:b}}
const snap=p=>{const s=spotAt(p.x,p.y);return s&&hyp(s[1]-p.x,s[2]-p.y)<22?{x:s[1],y:s[2]}:p};
let down=null;
cv.addEventListener('pointerdown',ev=>{if(!G||down!==null)return;down=ev.pointerId;try{cv.setPointerCapture(down)}catch(e){}if(placing)ghost=snap(toWorld(ev))});
cv.addEventListener('pointermove',ev=>{if(placing&&(ev.pointerId===down||ev.pointerType=='mouse'))ghost=snap(toWorld(ev))});
cv.addEventListener('pointercancel',ev=>{if(ev.pointerId===down)down=null});
cv.addEventListener('pointerup',ev=>{if(ev.pointerId!==down)return;down=null;if(!G||G.over)return;const p=toWorld(ev);
 if(placing){const q=ghost=snap(p),c=price(placing);if(!canPlace(q.x,q.y))return toast("Can't build there");if(G.cash<c)return toast('Not enough cash');
  G.cash-=c;const t=addTower(placing,q.x,q.y,{spent:c});placing=ghost=null;sfx('place');if(t.crew.length)toast('Crew: '+t.crew.map(c=>c[0]+' '+c[1]).join(', '));else if(t.spot)toast(SPOT[t.spot].n+': '+SPOT[t.spot].d);if(!G.on)saveGame();return ui()}
 let b=null,bd=40;for(const t of G.tw){const q=hyp(t.x-p.x,t.y-p.y);if(q<bd){bd=q;b=t}}sel=b===sel?null:b;ui()});
/* ---------- shop and trade panel ---------- */
const shopB={};
for(const k in TRADES){const b=document.createElement('button'),i=document.createElement('canvas');i.width=i.height=200;const s=document.createElement('span');s.textContent=TRADES[k].name;const p=document.createElement('b');b.append(i,s,p);b.pic=i;b.price=p;
 b.onclick=()=>{if(!G)return;if(TRADES[k].lock>firmLv())return toast(TRADES[k].name+' unlocks at firm level '+TRADES[k].lock);if(placing==k){placing=ghost=null}else if(G.cash<price(k))return toast('Not enough cash for a '+TRADES[k].name);else{placing=k;ghost=null}ui()};$('shop').append(b);shopB[k]=b}
const TG=['First','Last','Strong','Close'],fmt=n=>n>=1e6?(n/1e6).toFixed(1)+'m':n>=1e4?(n/1e3|0)+'k':''+Math.round(n);
function ui(){if(!G)return;$('shop').style.display=sel?'none':'grid';$('info').style.display=sel?'flex':'none';const lv=firmLv();
 for(const k in shopB){const b=shopB[k],lock=TRADES[k].lock>lv;b.classList.toggle('on',placing==k);b.classList.toggle('lock',lock);b.price.textContent=lock?'Level '+TRADES[k].lock:'£'+price(k)}
 if(sel){$('itgt').textContent=sel.k=='fore'?'Support':TG[sel.tgt];$('isell').textContent=G.cond.includes('keep')?'No sale':'Sell £'+Math.floor(sel.spent*.7);
  for(const i of[0,1,2]){const p=TRADES[sel.k].paths[i],l=sel.lv[i],u=p.ups[l],lk=upLocked(sel,i),top=l==3;$('u'+i).classList.toggle('master',!!u&&top&&!lk);$('u'+i).innerHTML=`<span class="pips">${'●'.repeat(Math.min(3,l))+'○'.repeat(Math.max(0,3-l))}${l>3?'♛':'♕'}</span> ${u&&!lk?u[0]:p.name}<small>${lk?'Only one Master per trade':u?u[1]:'Master reached'}</small>${u&&!lk?`<span class="cost">£${upCost(sel,i)}</span>`:l>3?'<span class="cost">MAX</span>':''}`}}
 $('bgo').textContent=G.on||auto&&G.wave?'Round '+G.wave:'▶ Go';$('bgo').style.opacity=G.on?.55:1;
 $('bspd').textContent=speed+'x';$('bspd').classList.toggle('on',speed>1);$('bauto').classList.toggle('on',auto);$('bpause').textContent=paused?'▶':'❚❚';lc='';live()}
let lc='',stripT='';
function strip(){let h='';if(placing){const s=ghost&&spotAt(ghost.x,ghost.y);h=`<b>${TRADES[placing].name}</b> ${s?SPOT[s[0]].n+': '+SPOT[s[0]].d:TRADES[placing].job}`}
 else if(sel){const B=[`${RANKS[sel.rank]}`];if(sel.k!='fore')B.push(`${fmt(G&&sel.dmg)} work done`);if(sel.mD>1.001||sel.mR>1.001)B.push(`+${Math.round((sel.mD-1)*100)}% dmg, +${Math.round((sel.mR-1)*100)}% rate`);h=`<b>${TRADES[sel.k].name}</b> ${B.join(' · ')}${sel.crew.length?'<br><i>'+sel.crew.map(c=>c[0]+' '+c[1]).join(' · ')+'</i>':''}`}
 else if(!G.on){const n={};for(const g of groups(G.wave+1))n[g.k]=(n[g.k]||0)+g.n;h=`<b>Next:</b> ${Object.entries(n).map(([k,v])=>FOES[k].boss?'<i>'+FOES[k].n+'</i>':v+' '+FOES[k].n+(v>1?k=='mold'?'':'s':'')).join(', ').replace('Familys','Families')}${G.next?`<br>${WX[G.next].i} <i>${WX[G.next].n}:</i> ${WX[G.next].d}`:''}`}
 else if(G.wx)h=`${WX[G.wx].i} <b>${WX[G.wx].n}</b>`;
 if(h!==stripT){$('strip').innerHTML=stripT=h;$('strip').style.display=h?'block':'none'}}
function live(){specBar();strip();const q=G.deals>0?'block':'none';if($('dealb').style.display!=q)$('dealb').style.display=q;if(G.deals>0)$('dealn').textContent=G.deals>1?G.deals:'';if(sel&&sel.sp)specBtn();const s=G.cash+'|'+G.lives+'|'+G.wave;if(s==lc)return;lc=s;$('sc').textContent='£'+(G.cash>99999?fmt(G.cash):G.cash);$('sl').textContent='★ '+G.lives;$('sw').textContent=G.wave>WIN?'∞ '+G.wave:G.wave+'/'+WIN;
 for(const k in shopB)shopB[k].classList.toggle('poor',G.cash<price(k));
 if(sel){specBtn();for(const i of[0,1,2]){const c=upCost(sel,i);$('u'+i).classList.toggle('poor',!c||upLocked(sel,i)||G.cash<c)}}}
let sb='',sk='';
function specBtn(){const z=TRADES[sel.k].sp,st=!sel.sp?`<span class="pips">★</span> ${z[0]}<small>${z[1]}</small><span class="cost">£${z[2]}</span>`:`<span class="pips">★</span> ${z[0]}<small>${sel.act>0?'Go go go!':sel.spCd>0?'Ready in '+Math.ceil(sel.spCd)+'s':'Tap to set it off'}</small>`;if(st!==sb||$('u3').innerHTML=='')$('u3').innerHTML=sb=st;$('u3').classList.toggle('poor',sel.sp?sel.spCd>0:G.cash<z[2])}
const ready1=k=>G.tw.filter(t=>t.sp&&t.k==k).sort((a,b)=>(a.act>0?99:a.spCd)-(b.act>0?99:b.spCd))[0];
function specBar(){const K=Object.keys(TRADES).filter(k=>G.tw.some(t=>t.k==k&&t.sp)),key=K.join();if(key!==sk){sk=key;$('spec').innerHTML='';for(const k of K){const b=document.createElement('button'),i=document.createElement('canvas');i.width=i.height=100;i.getContext('2d').drawImage(shopB[k].pic,25,0,150,150,0,0,100,100);b.append(i,document.createElement('i'));b.dataset.k=k;b.setAttribute('aria-label',TRADES[k].sp[0]);b.onclick=()=>useSpecial(ready1(k));$('spec').append(b)}}
 for(const b of $('spec').children){const t=ready1(b.dataset.k),v=t.act>0?'★':t.spCd>0?''+Math.ceil(t.spCd):'';if(b.lastChild.textContent!==v)b.lastChild.textContent=v}}
function special(){if(!sel)return;if(sel.sp){if(sel.spCd<=0)useSpecial(sel);return}const z=TRADES[sel.k].sp;if(G.cash<z[2])return toast('Not enough cash');G.cash-=z[2];sel.spent+=z[2];sel.sp=true;puff(sel.x,sel.y,'#c9a2ff',14);sfx('up');if(!G.on)saveGame();ui()}
function upg(i){if(!sel)return;const c=upCost(sel,i);if(!c)return;if(upLocked(sel,i))return toast('This trade already has its Master');if(G.cash<c)return toast('Not enough cash');G.cash-=c;sel.spent+=c;sel.lv[i]++;refresh();puff(sel.x,sel.y,'#ffe76a',12);if(sel.lv[i]==MASTER){award('master');G.fx.push({k:'ring',x:sel.x,y:sel.y,r:120,t:.5,T:.5});sfx('win')}else sfx('up');if(!G.on)saveGame();ui()}
$('u0').onclick=()=>upg(0);$('u1').onclick=()=>upg(1);$('u2').onclick=()=>upg(2);$('u3').onclick=special;
$('iclose').onclick=()=>{sel=null;ui()};
$('itgt').onclick=()=>{if(sel.k=='fore')return;sel.tgt=(sel.tgt+1)%4;ui()};
$('isell').onclick=()=>{if(G.cond.includes('keep'))return toast('No Refunds is switched on');G.cash+=Math.floor(sel.spent*.7);G.tw.splice(G.tw.indexOf(sel),1);sel=null;refresh();sfx('cash');if(!G.on)saveGame();ui()};
$('bgo').onclick=()=>{if(!paused)startWave()};$('bspd').onclick=()=>{speed=speed%3+1;ui()};
$('bauto').onclick=()=>{auto=!auto;store.set('auto5',auto);toast('Auto-start '+(auto?'on':'off'));ui()};
$('bpause').onclick=()=>{if(G&&!G.over)menu('pause')};$('dealb').onclick=()=>{if(G&&!G.over&&G.deals>0)menu('deal')};
let tt;function toast(s,ms=2400){const e=$('toast');e.textContent=s;e.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('show'),ms)}
/* ---------- menus ---------- */
let mode='',tab='job';
const btn=(id,t,cl='')=>`<button id="${id}" class="${cl}">${t}</button>`;
function thumb(cn,m){const x=cn.getContext('2d'),s=cn.width/1000;x.fillStyle=m.th.grass>0?'#6cbf3a':m.th.d1;x.fillRect(0,0,cn.width,cn.height);x.lineCap=x.lineJoin='round';for(const[w,c]of[[86,INK],[62,m.th.pe]])for(const l of m.lanes){x.beginPath();l.forEach((p,i)=>x[i?'lineTo':'moveTo'](p[0]*s,p[1]*s));x.lineWidth=w*s;x.strokeStyle=c;x.stroke()}for(const[k,a,b]of m.spots){x.fillStyle=SPOT[k].c;x.beginPath();x.arc(a*s,b*s,34*s,0,7);x.fill();x.lineWidth=2;x.strokeStyle=INK;x.stroke()}}
const face1=(cn,k)=>{const s=Art.need(k),z=s.cell;cn.getContext('2d').drawImage(s.img,0,z*2,z,z,0,0,cn.width,cn.height)};
function menu(m){mode=m;paused=true;placing=ghost=null;if(G)ui();const T=m=='title';$('menu').className=T?'title':m;$('menu').style.backgroundImage=T&&poster?`url(${poster})`:'none';$('menu').style.display='flex';const C=$('card'),lv=firmLv();C.scrollTop=0;
 const close=()=>{$('menu').style.display='none';paused=false;mode='';ui()};
 if(T){const sv=store.get('job');if(MAPS[mapI].lock>lv)mapI=0;
  const a=lv>1?lvXp(lv-1):0,pc=(firm.xp-a)/(lvXp(lv)-a)*100;
  let h=`<h1>Battle of the Trades</h1><div id="lvl"><b>Firm level ${lv}</b><div id="bar"><i style="width:${pc}%"></i></div><b class="gold">⬥ ${firm.gold}</b></div><div class="row tabs">${[['job','Job'],['firm','Firm'],['awards','Awards'],['book','Handbook']].map(([k,n])=>`<button data-tab="${k}" class="${k==tab?'on':''}">${n}</button>`).join('')}</div>`;
  if(tab=='job'){const g=cond.reduce((s,k)=>s+CONDS[k][2],0);h+=(sv?btn('mcont',`Continue: ${MAPS[sv.map].name}, round ${sv.g.wave+1}`,'big go'):'')+`<div class="maps">${MAPS.map((x,i)=>`<button data-m="${i}" class="${i==mapI?'on':''} ${x.lock>lv?'lock':''}"><canvas width="200" height="120"></canvas>${x.name}<small>${x.lock>lv?'Firm level '+x.lock:x.note}${firm.won[x.name]?' '+'★'.repeat(firm.won[x.name]):firm.best[x.name]?' · best '+firm.best[x.name]:''}</small></button>`).join('')}</div>
   <div class="row">${Object.keys(DIFF).map(x=>`<button data-d="${x}" class="${x==diff?'on':''}">${x}<small>⬥ x${DIFF[x].g}</small></button>`).join('')}</div>${btn('mnew','Start new job','big '+(sv?'':'go'))}
   <p class="sub">Awkward conditions${g?`: gold nails and XP +${Math.round(g*100)}%`:' pay extra'}</p><div class="cards">${Object.entries(CONDS).map(([k,c])=>`<button data-c="${k}" class="${cond.includes(k)?'on':''}">${c[0]}<small>${c[1]} · +${Math.round(c[2]*100)}%</small></button>`).join('')}</div>`}
  if(tab=='firm')h+=`<p class="sub">Spend gold nails on upgrades that last forever. Earn them from bosses, awards and finished jobs.</p><div class="cards">${Object.entries(FIRM).map(([k,f])=>{const r=fu(k),c=FIRMC[r],mx=r>=(k=='deal'?3:5);return`<button data-f="${k}" class="${!mx&&firm.gold<c?'poor':''}">${f[0]}<small>${f[1]}</small><span class="pips">${'●'.repeat(r)+'○'.repeat((k=='deal'?3:5)-r)}</span> <span class="cost">${mx?'MAX':'⬥ '+c}</span></button>`}).join('')}</div><p class="sub">Coming up: ${[...Object.values(TRADES),...MAPS].filter(t=>t.lock>lv).sort((a,b)=>a.lock-b.lock).map(t=>t.name+' (level '+t.lock+')').join(', ')||'everything is unlocked'}</p>`;
  if(tab=='awards')h+=`<p class="sub">${Object.keys(firm.aw).length} of ${Object.keys(AWARDS).length} won</p><div class="cards">${Object.entries(AWARDS).map(([k,a])=>`<div class="tile ${firm.aw[k]?'won':''}"><b>${firm.aw[k]?'🏆 ':''}${a[0]}</b><small>${a[1]}</small><span class="cost">⬥ ${a[2]}</span></div>`).join('')}</div>`;
  if(tab=='book')h+=`<p class="sub">Combos</p><div class="help"><div><b>Soaked + electric</b><br>Triple damage.</div><div><b>Set + nails, bricks or slates</b><br>Shatters, hurting everyone nearby.</div><div><b>Tar + electric</b><br>Sets customers on fire.</div><div><b>Water washes off</b><br>Plaster and paint, so keep plumbers apart.</div></div>
   <p class="sub">Crews: stand these together</p><div class="help">${CREWS.map(c=>`<div><b>${c[0]}</b><br>${TRADES[c[1]].name} + ${TRADES[c[2]].name}: ${c[3]}</div>`).join('')}</div>
   <p class="sub">Hot spots and weather</p><div class="help">${Object.values(SPOT).map(s=>`<div><b>${s.i} ${s.n}</b><br>${s.d}</div>`).join('')}${Object.values(WX).map(s=>`<div><b>${s.i} ${s.n}</b><br>${s.d}</div>`).join('')}</div>
   <p class="sub">Customer files</p><div class="help">${Object.entries(FOES).map(([k,f])=>firm.seen[k]?`<div class="file"><canvas data-p="${f.art[0]}" width="110" height="110"></canvas><span><b>${f.n}</b><br>${f.d}</span></div>`:`<div><b>???</b><br>Not met yet</div>`).join('')}</div><p class="sub">VIPs</p><div class="help">${Object.values(VIP).map(v=>`<div><b style="color:${v.c}">${v.i} ${v.n}</b><br>${v.d}</div>`).join('')}</div>`;
  C.innerHTML=h;const on=(q,f)=>C.querySelectorAll(q).forEach(f);
  on('[data-tab]',b=>b.onclick=()=>{tab=b.dataset.tab;menu('title')});
  on('[data-m]',b=>{thumb(b.firstChild,MAPS[b.dataset.m]);b.onclick=()=>{const t=C.scrollTop;if(MAPS[b.dataset.m].lock>lv)return toast2('Reach firm level '+MAPS[b.dataset.m].lock);mapI=+b.dataset.m;menu('title');C.scrollTop=t}});
  on('[data-d]',b=>b.onclick=()=>{const t=C.scrollTop;diff=b.dataset.d;menu('title');C.scrollTop=t});
  on('[data-c]',b=>b.onclick=()=>{const t=C.scrollTop,k=b.dataset.c;cond=cond.includes(k)?cond.filter(x=>x!=k):[...cond,k];menu('title');C.scrollTop=t});
  on('[data-f]',b=>b.onclick=()=>{const t=C.scrollTop,k=b.dataset.f,r=fu(k);if(r>=(k=='deal'?3:5)||firm.gold<FIRMC[r])return;firm.gold-=FIRMC[r];firm.up[k]=r+1;saveFirm();sfx('up');menu('title');C.scrollTop=t});
  on('[data-p]',b=>face1(b,b.dataset.p));
  if($('mnew'))$('mnew').onclick=()=>{store.set('job',null);newGame()};if($('mcont'))$('mcont').onclick=()=>newGame(sv);return}
 if(m=='deal'){G.offer=G.offer||offer();C.innerHTML=`<h1>Make a Deal</h1><p>Pick one. It lasts the whole job.</p><div class="deals">${G.offer.map((k,i)=>{const d=dealInfo(k);return`<button data-o="${i}" class="${d.r?'rare':''}"><span class="pips">${d.r?'RARE':pk(k)?'OWNED x'+pk(k):'DEAL'}</span><b>${d.n}</b><small>${d.d}</small></button>`}).join('')}</div><div class="row">${G.rolls>0?btn('mroll',`Re-roll (${G.rolls} left)`):''}${btn('mres','Later')}</div>`;$('mres').onclick=close;
  C.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>takeDeal(G.offer[b.dataset.o]));if($('mroll'))$('mroll').onclick=()=>{G.rolls--;G.offer=offer();menu('deal')};return}
 const deals=Object.entries(G.pk).map(([k,n])=>dealInfo(k).n+(n>1?' x'+n:'')).join(', '),mx=Math.max(1,...Object.values(G.dmg)),report=`<div class="rep">${Object.entries(G.dmg).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div><span>${TRADES[k].name}</span><i style="width:${v/mx*60}%"></i>${fmt(v)}</div>`).join('')}</div>`;
 if(m=='pause')C.innerHTML=`<h1>Tea Break</h1><div class="row">${btn('mres','Resume','go')}</div><div class="row">${btn('msnd','Sound: '+(mute?'off':'on'))}${btn('mtun','Music: '+(tunes?'on':'off'))}${btn('mre','Restart')}${btn('mq','Quit','bad')}</div>${deals?`<p class="sub">Deals: ${deals}</p>`:''}<p class="sub">Work done so far</p>${report}`;
 if(m=='over')C.innerHTML=`<h1>Out of Business</h1><p>${G.won?'Job finished, then overtime. ':''}You reached round ${G.wave} on ${MAPS[mapI].name}, seeing off ${G.kills} customers. Gold nails earned: <b class="gold">⬥ ${G.gold}</b></p><div class="row">${btn('mre','Try again','go')}${btn('mq','Spend gold nails')}</div>${report}`;
 if($('mres'))$('mres').onclick=close;if($('msnd'))$('msnd').onclick=()=>{mute=!mute;store.set('mute',mute);menu('pause')};if($('mtun'))$('mtun').onclick=()=>{tunes=!tunes;store.set('tunes',tunes);menu('pause')};
 if($('mre'))$('mre').onclick=()=>{cond=G.cond.slice();store.set('job',null);newGame()};
 $('mq').onclick=()=>{if(m=='over')tab='firm';G=null;geo=null;sel=null;menu('title')}}
const toast2=s=>{const e=$('lvl');if(e)e.firstChild.textContent=s};
window.onBack=()=>{if(!ready)return false;if(mode=='title'&&!G){if(tab!='job'){tab='job';menu('title');return true}return false}if(placing||sel){placing=ghost=sel=null;ui();return true}if($('menu').style.display=='none')menu('pause');else if(mode=='pause'||mode=='deal')$('mres').click();else $('mq').click();return true};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&G&&!G.over&&$('menu').style.display=='none')menu('pause')});
/* ---------- loop and loading ---------- */
let lt=0,acc=0;
function frame(t){requestAnimationFrame(frame);const dt=Math.min(.05,(t-lt)/1000||0);lt=t;if(G&&!paused){acc+=dt*speed;while(acc>=1/60&&G&&!paused){acc-=1/60;step(1/60)}if(G)live()}music();draw()}
let poster='',posterPort=null,ready=false;
function makePoster(){const q=Math.min(devicePixelRatio||1,2);posterPort=port;poster=Art.poster(innerWidth*q|0,innerHeight*q|0,port).toDataURL('image/jpeg',.9)}
const tick=()=>new Promise(r=>setTimeout(r,0));
async function load(){$('menu').className='';$('card').innerHTML='<h1>Battle of the Trades</h1><p id="lmsg">Opening the site</p><div id="bar"><i></i></div>';
 const jobs=[()=>Art.init(),()=>Art.coins()];for(const k in shopB)jobs.push(()=>shopB[k].pic.getContext('2d').drawImage(Art.icon(k),0,0));jobs.push(makePoster);for(const n of['haggler','shopper','rusher','jogger'])jobs.push(()=>Art.need(n));
 try{for(let i=0;i<jobs.length;i++){jobs[i]();$('bar').firstChild.style.width=(i+1)/jobs.length*100+'%';await tick()}ready=true;menu('title');
  for(const n of Art.names){Art.need(n);await new Promise(r=>setTimeout(r,120))}for(const k in TRADES){Art.tower(k,0,0);await new Promise(r=>setTimeout(r,120))}}
 catch(e){console.error(e);if($('lmsg'))$('lmsg').textContent='This device could not start 3D graphics (WebGL). Update Android System WebView in the Play Store, then try again.'}}
addEventListener('resize',()=>{resize();if(ready&&mode=='title'&&!G&&posterPort!==port){makePoster();menu('title')}});new ResizeObserver(resize).observe($('stage'));resize();requestAnimationFrame(frame);load();
