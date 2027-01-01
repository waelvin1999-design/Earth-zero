'use strict';
const TAU=Math.PI*2,W=1000,H=600,PW=27,TR=25,rnd=(a=1,b=0)=>b+Math.random()*(a-b),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),hyp=Math.hypot;
let G=null,mapI=0,diff='Normal',cond=[],geo=null,sel=null,placing=null,ghost=null,speed=1,auto=false,paused=true,mute=false,tunes=true,SRC=null;
const store={get(k){try{return JSON.parse(localStorage.getItem('bott_'+k))}catch(e){return null}},set(k,v){try{localStorage.setItem('bott_'+k,JSON.stringify(v))}catch(e){}}};
auto=store.get('auto5')!==false;mute=!!store.get('mute');tunes=store.get('tunes')!==false;
/* ---------- the firm ---------- */
const firm=Object.assign({xp:0,gold:0,up:{},aw:{},won:{},best:{},seen:{},jobs:0},store.get('firm'));
const saveFirm=()=>store.set('firm',firm),fu=k=>firm.up[k]||0,lvXp=l=>90*l+45*l*(l-1);// total xp needed to finish level l
function firmLv(){let l=1;while(firm.xp>=lvXp(l))l++;return l}
function addXp(n){const a=firmLv();firm.xp+=Math.round(n);const b=firmLv();saveFirm();if(b>a){const u=[...Object.values(TRADES),...MAPS].filter(t=>t.lock>a&&t.lock<=b).map(t=>t.name);toast(`Firm level ${b}! ${u.length?'Unlocked: '+u.join(', '):'+2 gold nails'}`,4500);firm.gold+=2*(b-a);saveFirm();sfx('win')}}
function award(k){if(firm.aw[k]||!AWARDS[k])return;firm.aw[k]=1;firm.gold+=AWARDS[k][2];saveFirm();toast(`Award: ${AWARDS[k][0]}! +${AWARDS[k][2]} gold nails`,4000);sfx('win')}
const jobMult=()=>DIFF[diff].g*(1+G.cond.reduce((a,k)=>a+CONDS[k][2],0));
function gold(n){const v=Math.max(1,Math.round(n*jobMult()));firm.gold+=v;G.gold+=v;saveFirm()}
/* ---------- route geometry ---------- */
function buildLane(p){const raw=[p[0]];
 for(let i=1;i<p.length-1;i++){const a=p[i-1],b=p[i],c=p[i+1],R=46,la=hyp(a[0]-b[0],a[1]-b[1]),lc=hyp(c[0]-b[0],c[1]-b[1]);
  if(Math.abs((a[0]-b[0])*(c[1]-b[1])-(a[1]-b[1])*(c[0]-b[0]))<1){raw.push(b);continue}
  const s=[b[0]+(a[0]-b[0])*R/la,b[1]+(a[1]-b[1])*R/la],e=[b[0]+(c[0]-b[0])*R/lc,b[1]+(c[1]-b[1])*R/lc];for(let k=0;k<=12;k++){const t=k/12,u=1-t;raw.push([u*u*s[0]+2*u*t*b[0]+t*t*e[0],u*u*s[1]+2*u*t*b[1]+t*t*e[1]])}}
 raw.push(p[p.length-1]);const out=[];let carry=0;for(let i=1;i<raw.length;i++){const a=raw[i-1],b=raw[i],l=hyp(b[0]-a[0],b[1]-a[1]);if(!l)continue;for(;carry<l;carry+=4)out.push([a[0]+(b[0]-a[0])*carry/l,a[1]+(b[1]-a[1])*carry/l]);carry-=l}
 out.push(raw[raw.length-1]);return{s:out,len:(out.length-1)*4}}
const buildGeo=m=>({lanes:m.lanes.map(buildLane)});
function at(d,l=0){const s=geo.lanes[l].s,f=clamp(d/4,0,s.length-1.001),i=f|0,t=f-i;return[s[i][0]+(s[i+1][0]-s[i][0])*t,s[i][1]+(s[i+1][1]-s[i][1])*t]}
const len=e=>geo.lanes[e.l||0].len;
function canPlace(x,y){if(x<TR||y<TR||x>W-TR||y>H-TR)return false;
 for(const l of MAPS[mapI].lanes){const z=l[l.length-1];if(x>W-85&&Math.abs(y-z[1])<100)return false}
 for(const l of geo.lanes)for(const p of l.s)if(hyp(p[0]-x,p[1]-y)<PW+TR-5)return false;
 for(const[k,a,b]of MAPS[mapI].props)if(PROP[k]&&hyp(a-x,b-y)<PROP[k]+TR-14)return false;
 return!G.tw.some(t=>hyp(t.x-x,t.y-y)<TR*2-3)}
/* ---------- starting, saving ---------- */
const pk=k=>G.pk[k]||0;
function newGame(save){
 if(save){mapI=save.map;diff=save.diff}const C=save?save.cond:cond.slice(),has=k=>C.includes(k);geo=buildGeo(MAPS[mapI]);
 const L=has('star')?10:DIFF[diff].lives+fu('name')*3;
 G={cash:Math.round((340+fu('van')*30)*(has('tight')?.5:1)),lives:L,maxL:L,wave:0,pk:{},cond:C,next:null,deals:1,rolls:fu('deal'),gold:0,won:false,kills:0,vips:0,lost:0,dmg:{},...(save?save.g:{}),
  on:false,wx:null,foes:[],tw:[],shots:[],fx:[],drops:[],splats:[],mix:0,ot:0,coats:[],queue:[],t:0,wt:0,autoT:0,auraT:0,over:false,shake:0};
 if(save)for(const t of save.tw)addTower(t.k,t.x,t.y,t);else{firm.jobs++;saveFirm();rollNext()}
 refresh();sel=placing=ghost=null;paused=false;bgKey='';$('menu').style.display='none';mode='';ui();if(!save)toast(TIPS[1],4500)}
function saveGame(){if(!G||G.over)return;const g={};for(const k of['lives','maxL','wave','pk','next','deals','rolls','offer','gold','won','kills','vips','lost','dmg'])g[k]=G[k];g.cash=G.cash+G.drops.reduce((a,d)=>a+d.v,0);
 store.set('job',{map:mapI,diff,cond:G.cond,g,tw:G.tw.map(t=>({k:t.k,x:t.x,y:t.y,lv:t.lv,sp:t.sp,tgt:t.tgt,spent:t.spent,dmg:t.dmg}))})}
function addTower(k,x,y,o={}){const t={k,x,y,lv:(o.lv||[0,0,0]).slice(),sp:!!o.sp,tgt:o.tgt??(k=='roof'?2:0),spent:o.spent??price(k),dmg:o.dmg||0,spCd:0,act:0,actT:0,cd:0,ax:1,ay:0,kick:0,off:0,jet:0,born:G.t,rank:0,crew:[],mD:1,mR:1};G.tw.push(t);refresh();return t}
const price=k=>Math.round(TRADES[k].cost*(1-.02*fu('bulk'))*Math.pow(.82,pk('acct'))/5)*5;
const upCost=(t,i)=>{const u=TRADES[t.k].paths[i].ups[t.lv[i]];return u?Math.round(u[2]*Math.pow(.88,pk('mates'))/5)*5:0};
const mastered=t=>t.lv.includes(MASTER);
const upLocked=(t,i)=>t.lv[i]==3&&mastered(t);
/* ---------- stats: base numbers by level, then everything that modifies them ---------- */
function stat(t){const[a,b,q]=t.lv,s=t.s={range:TRADES[t.k].range};
 if(t.k=='carp'){s.rate=[.5,.35,.23,.11,.06][a];s.pierce=[1,3,5,10,30][b];s.dmg=[1,1.3,2.6,5,13][b]*(q==4?1.4:1);s.ap=b>2;s.range+=b*8+[0,22,46,85,900][q]}
 if(t.k=='plas'){s.rate=[1.5,1.35,1.2,.9,.85][a];s.set=[2.1,1.3,1,.3,.2][a];s.hold=[1.3,1.6,2,2.5,3][a];s.mul=[1,1,1.6,2.2,3][a];s.sh=a>3?2.5:1;s.splash=[46,62,70,80,95][b];s.coat=[0,45,90,180,420][b];s.coatT=[0,3.5,6,8,12][b];s.range+=b*8;s.n=q>3?3:1}
 if(t.k=='plum'){s.rate=1.5;s.push=[38,60,80,120,190][a];s.dmg=[.8,1.6,4,10,28][a];s.arc=[.26,.5,.85,4,4][b];s.soak=[3,3.4,5,6,14][b];s.range+=a*9+(b>3?45:0);s.scald=q>3?[2,4,8,14,30][a]:0}
 if(t.k=='elec'){s.rate=1.15;s.jumps=[3,5,8,14,30][a];s.hop=[85,95,115,140,210][a];s.dmg=[1.5,3,6,15,44][b];s.stun=[0,0,.5,1,1.4][b];s.range+=b*6}
 if(t.k=='brick'){s.rate=1.15;s.dmg=[2.6,4.6,9,20,62][a];s.bounce=[0,2,4,8,14][b];s.kb=[0,4,14,20,40][a];s.splash=[0,0,0,52,95][a];s.range+=b*6;s.n=q>3?3:1}
 if(t.k=='paint'){s.rate=1.3;s.splash=[46,52,58,66,76][a];s.mark=[.2,.3,.42,.6,1][a];s.dot=[.4,1.4,3.4,8,24][b];s.time=5+b*.5;s.spread=b>3;s.range+=a*6}
 if(t.k=='roof'){s.rate=2.1;s.dmg=[9,19,40,90,280][a];s.tar=[0,60,90,130,300][b];s.tarD=[0,2,5,12,36][b];s.tarT=[0,4,5,6,9][b]}
 if(t.k=='fore'){s.rate=3;s.dmg=1;s.aR=[.12,.2,.3,.45,.8][a];s.aD=[0,.1,.2,.35,.7][b];s.inc=[0,40,90,190,480][q];s.cash=q>3?.4:0;s.range+=(a+b)*6}
 else if(t.k!='carp')s.rate/=[1,1.2,1.45,1.8,2.7][q]}
function spotAt(x,y){return MAPS[mapI].spots.find(s=>hyp(s[1]-x,s[2]-y)<32)}
function refresh(){if(!G)return;let crews=new Set();for(const t of G.tw)stat(t);
 const U=1+pk('union'),gD=1+.1*pk('toes')+.03*fu('train')+(G.tw.length<=10?.45*pk('skel'):0)+(G.lives<G.maxL/2?.4*pk('danger'):0),gR=1+.08*pk('brew')+.02*fu('brew'),gG=(1+.1*pk('tape')+.02*fu('ladder'))*(G.wx=='wind'?.88:1);
 for(const t of G.tw){let D=gD+.35*pk('m_'+t.k),R=gR,K=gG;t.rank=RANKAT.filter(v=>t.dmg*(1+pk('learn'))>=v).length;D+=t.rank*.07;R+=t.rank*.03;t.crew=[];t.fore=null;
  for(const c of CREWS){const o=c[1]==t.k?c[2]:c[2]==t.k?c[1]:0;if(!o)continue;const m=G.tw.find(q=>q.k==o&&hyp(q.x-t.x,q.y-t.y)<CREWD);if(m){t.crew.push([c[0],c[3],m]);crews.add(c[0]);D+=(c[4].D||0)*U;R+=(c[4].R||0)*U;K+=(c[4].G||0)*U}}
  const sp=spotAt(t.x,t.y);if(sp){const q=SPOT[sp[0]];t.spot=sp[0];D+=q.D||0;R+=q.R||0;K+=q.G||0}
  if(t.k!='fore'){let fr=0,fd=0;for(const f of G.tw)if(f.k=='fore'&&hyp(f.x-t.x,f.y-t.y)<f.s.range*gG){fr=Math.max(fr,f.s.aR);fd=Math.max(fd,f.s.aD);t.fore=f}R+=fr;D+=fd}
  if(t.k=='elec'&&G.wx=='dark')R*=.65;t.mD=D;t.mR=R;t.s.range*=K}
 if(crews.size>=5)award('crew')}
/* ---------- waves ---------- */
function hpScale(w){const n=w-1;return(1+.09*n+.0045*n*n+.0013*n*n*n)*(1+Math.max(0,n-14)*.035)*(w>WIN?Math.pow(1.09,w-WIN):1)*DIFF[diff].hp}
function waveDef(w){if(w<=WAVES.length)return WAVES[w-1];const n=w-WIN,c=k=>Math.min(80,k+n*3);return[`U${c(40)}/.2 W${c(40)}/.18 I${c(8)}/.4`,`R${c(70)}/.08 m${c(24)}/.35 F10/.4`,`G${c(40)}/.18 N${c(10)}/.4 m${c(20)}/.35`,`U${c(50)}/.18 I${c(10)}/.3 R${c(50)}/.1`,`${'BSDT'[n%4]}2/4 U${c(30)}/.25 m${c(20)}/.35`][(n-1)%5]}
const groups=w=>waveDef(w).split(' ').map(g=>{const m=g.match(/^(.)(\d+)\/(.+)$/);return{k:LET[m[1]],n:+m[2],gap:+m[3],tier:m[1]=='m'?2:1}});
function rollNext(){const w=G.wave+1,p=G.cond.includes('storm')?1:w<4||w%10==0?0:.34,K=Object.keys(WX);G.next=Math.random()<p?K[Math.random()*K.length|0]:null}
function startWave(){if(!G||G.on||G.over)return;G.wave++;G.on=true;G.autoT=0;G.wx=G.next;refresh();let t=.2,i=0;const vp=G.wave<8?0:.05*(G.cond.includes('vip')?3:1)+.0008*G.wave;
 for(const g of groups(G.wave)){for(let j=0;j<g.n;j++){G.queue.push({t,k:g.k,tier:g.tier,l:i++%geo.lanes.length,vip:!FOES[g.k].boss&&Math.random()<vp?Object.keys(VIP)[Math.random()*4|0]:null});t+=g.gap}t+=1.2;firm.seen[g.k]=1}
 G.wt=0;sfx('whistle');if(TIPS[G.wave]&&G.wave>1)toast(TIPS[G.wave],4200);else if(G.wx)toast(WX[G.wx].i+' '+WX[G.wx].n+': '+WX[G.wx].d,4000);ui()}
function spawn(k,d,tier=1,l=0,vip=null){const f=FOES[k],s=hpScale(G.wave),V=vip,hp=f.hp*s*(k=='mold'?[.5,1,2.2][tier]:1)*(V=='gold'?2:V=='tough'?1.5:1)*(G.wx=='pay'?1.15:1),p=at(d,l);
 const e={k,f,d,l,tier,vip,hp,max:hp,arm:f.arm||0,r:f.r*(k=='mold'?[.75,1,1.45][tier]:1),x:p[0],y:p[1],sp:f.sp*(k=='mold'?[1.3,1,.85][tier]:1)*(V=='fast'?1.4:1)*(G.cond.includes('rush')?1.15:1)*(.95+Math.random()*.1),
  soak:0,plas:0,coatT:0,set:0,setCd:0,mul:1,sh:1,stun:0,stunCd:0,fat:0,kb:0,flash:0,ph:rnd(9),inv:f.boss?4:0,call:2,paid:0,look:f.art[Math.random()*f.art.length|0],side:rnd(1,-1),paint:0,mark:0,pc:0,tar:0,tarD:0,guard:0,hype:0,seen:0,shield:0,dash:0,loot:0,dot:{},dt:rnd(.25)};
 G.foes.push(e);return e}
/* ---------- damage ---------- */
const hidden=e=>e.k=='ghost'&&!(e.soak>0||e.paint>0||e.coatT>0||e.set>0||e.seen>0||(G.t+e.ph)%4<1.3);
const txt=(e,s,c)=>{if(G.fx.length<190)G.fx.push({t:.6,T:.6,k:'txt',x:e.x,y:e.y-22,s,c})};
function foeHit(e,d,kind){ // returns false when immune
 if(e.dead)return false;const S=SRC;
 if(e.shield>0){if(G.t-(e.sT||0)>.5){e.sT=G.t;txt(e,'OBJECTION!','#ffe76a')}return false}
 if(kind=='elec'){if(e.k=='wire'){if(G.t-(e.sT||0)>.6){e.sT=G.t;txt(e,'RUBBER BOOTS','#ffe76a')}return false}
  if(e.soak>0){d*=3+pk('pud');if(e.tx!==G.wt)txt(e,'x'+(3+pk('pud'))+'!','#8fe9ff')}
  if(e.tar>0){addDot(e,'burn',3.5,e.tarD*3,S);txt(e,'FIRE!','#ff8a3a')}}
 if(S&&kind!='dot')d*=S.mD;
 if(e.arm&&(kind=='nail'||kind=='water'))d=Math.max(d*.3,d-e.arm*Math.sqrt(hpScale(G.wave)));
 if(e.set>0)d*=e.mul;if(e.paint>0)d*=1+e.mark+.15*pk('paint');if(e.guard>0&&e.k!='insp')d*=.65;if(e.f.boss)d*=1+.3*pk('crowd');
 if(kind!='dot'&&pk('multi')&&Math.random()<.1*pk('multi'))d*=3;
 const real=Math.min(d,Math.max(0,e.hp));if(S){S.dmg+=real/Math.sqrt(hpScale(G.wave));G.dmg[S.k]=(G.dmg[S.k]||0)+real;if(S.rank<5&&S.dmg*(1+pk('learn'))>=RANKAT[S.rank])S.up=1}
 e.hp-=d;if(kind!='dot')e.flash=.08;pay(e,e.hp<=0?1:.6*(1-e.hp/e.max));if(e.hp<=0)kill(e);return true}
function addDot(e,k,t,d,o){const q=e.dot[k];if(k=='burn')d*=1+pk('tar');if(!q||q.t<=0||d>=q.d)e.dot[k]={t,d,o};else q.t=Math.max(q.t,t)}
function pay(e,f){const all=Math.round(e.f.pay*(G.wave>20?.6:1)*(G.wave>30?.75:1)*(e.k=='mold'&&e.tier==0?.5:1)*(1+.18*pk('tips')+.04*fu('books'))*({gold:4,tough:2,regen:2,fast:1.5}[e.vip]||1)*({pay:1.5,dark:1.3}[G.wx]||1)*(SRC&&SRC.fore&&SRC.fore.s.cash?1.4:1)),v=Math.floor(all*f+1e-6)-e.paid;if(v<=0)return;e.paid+=v;dropCash(e,v,e.f.boss?12:3)}
function dropCash(e,v,max){const n=Math.min(max,Math.ceil(v/4));let left=v;for(let i=0;i<n;i++){const q=i==n-1?left:Math.floor(v/n);left-=q;if(q<=0)continue;if(G.drops.length>90){G.cash+=q;continue}
  const a=rnd(TAU),s=rnd(75,25);G.drops.push({v:q,x:e.x,y:e.y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,z:26,vz:rnd(210,120),t:0,u:0,w:rnd(.35),k:q>=4?'note':'coin',ph:rnd(8)})}}
function stepDrops(dt){for(const d of G.drops){d.t+=dt;if(d.t<.95+d.w){if(d.z>0||d.vz>0){d.x+=d.vx*dt;d.y+=d.vy*dt;d.vz-=620*dt;d.z+=d.vz*dt;if(d.z<0){d.z=0;d.vz=d.vz<-90?-d.vz*.42:0;d.vx*=.5;d.vy*=.5}}}else if((d.u+=dt*2.4)>=1){G.cash+=d.v;d.dead=true;sfx('coin')}}G.drops=G.drops.filter(d=>!d.dead);if(G.cash>=5000)award('rich')}
function kill(e){if(e.dead)return;e.dead=true;G.kills++;if(e.vip&&++G.vips>=25)award('vip');
 puff(e.x,e.y,'#efe2c8',e.f.boss?34:6);sfx(e.f.boss?'boom':'pop');
 if(e.dot.fume&&e.dot.fume.t>0&&e.dot.fume.o&&e.dot.fume.o.s.spread)for(const o of G.foes)if(!o.dead&&hyp(o.x-e.x,o.y-e.y)<75)addDot(o,'fume',3,e.dot.fume.d*.7,e.dot.fume.o);
 if(e.k=='mold'&&e.tier>0)for(const o of[-12,12]){const c=spawn('mold',Math.max(0,e.d+o),e.tier-1,e.l);c.soak=e.soak;c.paint=e.paint;c.mark=e.mark;c.pc=e.pc}
 if(e.f.boss){if(e.loot)dropCash(e,e.loot,14);G.shake=.6;G.bossDown=(G.bossDown||0)+1;award(e.k);toast(e.f.n+' finally paid up!')}}
function puff(x,y,c,n){if(G.fx.length>220)return;for(let i=0;i<n;i++){const a=rnd(TAU),v=rnd(130,30);G.fx.push({k:'dot',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,r:rnd(17,8),c,t:.55,T:.55})}}
function plaster(e,s){if(e.set>0||e.setCd>0||e.dead)return;if(e.coatT<=0)e.plas=0;e.coatT=2.6;e.need=Math.min(s.set*({rain:1.5,heat:.5}[G.wx]||1),e.plas>0?e.need:9);e.hold=s.hold;e.sh=Math.max(e.sh,s.sh||1);e.mul=Math.max(e.coatMul||1,s.mul);e.coatMul=e.mul;if(e.plas<=0)e.plas=.001}
function wash(e){if(e.coatT>0||e.set>0){e.coatT=e.plas=0;if(e.set>0){e.set=0;e.setCd=.8}e.coatMul=1;puff(e.x,e.y,'#eee',3)}e.paint=0}
function shatter(e){const q=pk('shat'),R=82*(1+.4*q),dmg=(3+Math.min(e.max*.16,20*hpScale(G.wave)))*e.mul*e.sh*(1+.5*q);e.set=0;e.setCd=1.6;e.coatT=e.plas=0;e.coatMul=e.sh=1;
 G.fx.push({k:'ring',x:e.x,y:e.y,r:R,c:'#fff',t:.3,T:.3});puff(e.x,e.y,'#f4efe6',8);for(let i=0;i<14;i++){const a=rnd(TAU),v=rnd(210,70);G.fx.push({k:'chip',x:e.x,y:e.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,r:rnd(7,3),a,t:.6,T:.6})}sfx('crack');
 let n=0;const D=SRC?SRC.mD:1;for(const o of G.foes.slice())if(!o.dead&&hyp(o.x-e.x,o.y-e.y)<R+o.r){n++;foeHit(o,dmg/Math.sqrt(D),'shatter')}if(n>6)award('shat')}
/* ---------- targeting and attacks ---------- */
function pick(t,ok){let best=null,bv=-1e9;for(const e of G.foes){if(e.dead||e.d<8||hidden(e))continue;const q=hyp(e.x-t.x,e.y-t.y);if(q>t.s.range+e.r)continue;
 let v=t.tgt==0?e.d-len(e):t.tgt==1?-e.d:t.tgt==2?e.max*1e4+e.d:-q;if(ok&&!ok(e))v-=1e12;if(v>bv||!best){bv=v;best=e}}return best}
function aim(t,e){const q=hyp(e.x-t.x,e.y-t.y)||1;t.ax=(e.x-t.x)/q;t.ay=(e.y-t.y)/q}
const PAINTS=['#ff4f8b','#35c6ff','#ffd23a','#8a5cff','#3fd97a','#ff8a2a'];
function paintIt(e,t,s){if(e.dead)return;e.paint=Math.max(e.paint,s.time);e.mark=Math.max(e.paint>0?e.mark:0,s.mark);e.pc=t.pc||0;if(s.dot)addDot(e,'fume',s.time,s.dot*t.mD,t)}
function fire(t){const s=t.s;let e;SRC=t;
 if(t.k=='carp'){e=pick(t);if(!e)return;aim(t,e);const twin=t.lv[0]>2?[-7,7]:[0];for(const o of twin)G.shots.push({k:'nail',o:t,x:t.x+t.ax*26-t.ay*o,y:t.y+t.ay*26+t.ax*o,vx:t.ax*640,vy:t.ay*640,p:s.pierce,dmg:s.dmg*(twin.length>1?.8:1),ap:s.ap,big:Math.min(3,t.lv[1]),hit:new Set(),life:(Math.min(900,s.range)+60)/640});sfx('nail')}
 else if(t.k=='fore'){let any=0;for(const o of G.foes)if(!o.dead&&hyp(o.x-t.x,o.y-t.y)<s.range+o.r){any=1;o.seen=3.4;o.kb+=7/o.f.mass;aim(t,o);foeHit(o,s.dmg,'shout')}if(!any)return;G.fx.push({k:'shout',x:t.x,y:t.y,r:s.range,t:.45,T:.45});sfx('shout')}
 else if(t.k=='brick'||t.k=='roof'){const used=new Set();for(let i=0;i<(s.n||1);i++){e=pick(t,o=>!used.has(o));if(!e||used.has(e)&&i)break;used.add(e);if(!i)aim(t,e);G.shots.push({k:t.k=='roof'?'slate':'brick',o:t,sx:t.x+t.ax*24,sy:t.y+t.ay*24,x:t.x,y:t.y,to:e,tx:e.x,ty:e.y,u:0,T:t.k=='roof'?.42:.3,s,lv:Math.min(3,t.lv[0]),n:s.bounce||0,hit:new Set()})}if(!used.size)return;sfx('throw')}
 else if(t.k=='plas'||t.k=='paint'){const P=t.k=='plas',ok=P?o=>o.set<=0&&o.setCd<=0&&o.coatT<=0&&o.k!='insp':o=>o.paint<=0,used=new Set();if(!P)t.pc=(t.pc||0)+1;for(let i=0;i<(s.n||1);i++){e=pick(t,o=>ok(o)&&!used.has(o));if(!e||used.has(e))break;used.add(e);if(!i)aim(t,e);const l=at(e.d+e.sp*.2*(e.set>0||e.stun>0?0:1),e.l);
   G.shots.push({k:P?'blob':'paint',o:t,pc:t.pc,sx:t.x,sy:t.y,x:t.x,y:t.y,tx:l[0],ty:l[1],d:e.d,l:e.l,u:0,T:.28,s})}if(!used.size)return;sfx('splat')}
 else if(t.k=='plum'){e=pick(t);if(!e)return;aim(t,e);t.jet=.45;const A=Math.atan2(t.ay,t.ax),push=s.push*(1+.45*pk('hose'))*(G.wx=='wind'?1.6:1);sfx('spray');
  for(const o of G.foes.slice()){if(o.dead)continue;const q=hyp(o.x-t.x,o.y-t.y);if(q>s.range+o.r)continue;let da=Math.abs(Math.atan2(o.y-t.y,o.x-t.x)-A);if(da>Math.PI)da=TAU-da;if(da>s.arc+Math.atan2(o.r,q))continue;
   wash(o);o.soak=s.soak;if(o.vip!='tough'){o.kb+=push/o.f.mass/(1+o.fat);o.fat+=.55}if(s.scald)addDot(o,'scald',3,s.scald*t.mD,t);foeHit(o,s.dmg,'water')}}
 else if(t.k=='elec'){e=pick(t,e=>e.k!='wire');if(!e||e.k=='wire')return;aim(t,e);const pts=[[t.x+t.ax*22,t.y+t.ay*22]],seen=new Set();let c=e;
  for(let i=0;i<s.jumps&&c;i++){seen.add(c);pts.push([c.x,c.y]);const cx=c.x,cy=c.y;foeHit(c,s.dmg,'elec');if(s.stun&&c.stunCd<=0&&!c.dead&&c.vip!='tough'){c.stun=c.f.boss?s.stun*(t.lv[1]>3?.7:.25):s.stun;c.stunCd=s.stun+1.4}
   let b=null,bd=s.hop;for(const o of G.foes){if(o.dead||seen.has(o)||o.k=='wire'||o.d<8||hidden(o))continue;const q=hyp(o.x-cx,o.y-cy)-(o.soak>0?15:0);if(q<bd){bd=q;b=o}}c=b}
  G.fx.push({k:'bolt',pts,t:.2,T:.2,w:3+Math.min(3,t.lv[1])*1.5,x:0,y:0});sfx('zap')}
 t.cd=s.rate/t.mR/(G.ot>0?2:1);t.kick=1}
function brickHit(e,s){const was=e.set>0;if(e.vip!='tough')e.kb+=s.kb/Math.sqrt(e.f.mass);foeHit(e,s.dmg,'brick');if(was)shatter(e)}
const later=[];
function brickLand(s){s.dead=true;sfx('thud');const x=s.tx,y=s.ty;puff(x,y,'#d9805c',3);for(let i=0;i<4;i++){const a=rnd(TAU),v=rnd(120,40);G.fx.push({k:'chip',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,r:rnd(4,2),a,t:.4,T:.4,c:s.lv>1?'#9aa4ac':'#c4502f'})}
 const sp=s.area||s.s.splash;if(sp){for(const o of G.foes.slice())if(!o.dead&&hyp(o.x-x,o.y-y)<sp+o.r)brickHit(o,s.s)}else if(s.to&&!s.to.dead)brickHit(s.to,s.s);
 if(s.to)s.hit.add(s.to);if(s.n>0){let b=null,bd=120;for(const o of G.foes){if(o.dead||s.hit.has(o)||o.d<8)continue;const q=hyp(o.x-x,o.y-y);if(q<bd){bd=q;b=o}}if(b)later.push({...s,dead:false,sx:x,sy:y,to:b,tx:b.x,ty:b.y,u:0,T:.16,n:s.n-1})}}
function slateLand(s){s.dead=true;sfx('crack');const e=s.to;puff(s.tx,s.ty,'#8fa0b5',2);for(let i=0;i<6;i++){const a=rnd(TAU),v=rnd(150,50);G.fx.push({k:'chip',x:s.tx,y:s.ty,vx:Math.cos(a)*v,vy:Math.sin(a)*v,r:rnd(5,2),a,t:.45,T:.45,c:'#5f7187'})}
 if(e&&!e.dead){if(e.arm&&!e.f.boss){e.arm=0;txt(e,'ARMOUR OFF!','#cfe0f5')}const was=e.set>0;foeHit(e,s.s.dmg,'slate');if(was)shatter(e);if(s.s.tar&&!s.rain)G.coats.push({tar:1,o:s.o,l:e.l,a:e.d-s.s.tar/2,b:e.d+s.s.tar/2,t:s.s.tarT,s:s.s})}}
/* ---------- specials ---------- */
function useSpecial(t){if(!t||!t.sp||t.spCd>0||t.act>0||t.off>0||paused)return false;if(!G.on){toast('Save it for when customers turn up');return false}t.len=t.act=TRADES[t.k].sp[3]*(1+.4*pk('shift'));t.actT=0;t.spCd=SPCD*Math.pow(.7,pk('quick'))*(1-.04*fu('charge'));toast(TRADES[t.k].sp[0]+'!');sfx('up');return true}
function splash(t,c,dt){while(t.actT<=0){t.actT+=.09;if(G.splats.length<70)G.splats.push({c,x:rnd(W),y:rnd(H),r:rnd(40,13),a:rnd(TAU),t:0,T:rnd(2.4,1.5),sx:t.x,sy:t.y,d:rnd(40,8),n:5+rnd(5)|0});if(c=='paint')G.splats.at(-1).pc=Math.random()*6|0;sfx('splat');return true}return false}
function runSpecial(t,dt){SRC=t;t.act-=dt;t.actT-=dt;const s=t.s,live=G.foes.filter(e=>!e.dead&&e.d>8),A=(t.len-t.act)*7;
 if(t.k=='plas'){G.mix=Math.max(G.mix,Math.min(.3,t.act+.1));t.kick=0;if(splash(t,'plas',dt))for(const e of live)if(Math.random()<.14)foeHit(e,.5*e.mul,'plaster')}
 if(t.k=='paint'){t.ax=Math.cos(A*.5);t.ay=Math.sin(A*.5);t.kick=Math.abs(Math.sin(A));if(splash(t,'paint',dt)){t.pc=(t.pc||0)+1;for(const e of live)if(Math.random()<.3)paintIt(e,t,{...s,dot:Math.max(1.5,s.dot*1.5)})}}
 if(t.k=='fore'){G.ot=Math.max(G.ot,.3);t.kick=Math.abs(Math.sin(A));if(t.actT<=0){t.actT+=.7;G.fx.push({k:'shout',x:t.x,y:t.y,r:420,t:.7,T:.7});sfx('shout')}}
 if(t.k=='carp'){t.ax=Math.cos(A);t.ay=Math.sin(A);t.kick=1;while(t.actT<=0){t.actT+=.045;for(const o of[0,Math.PI]){const a=A+o,x=Math.cos(a),y=Math.sin(a);G.shots.push({k:'nail',o:t,x:t.x+x*26,y:t.y+y*26,vx:x*640,vy:y*640,p:s.pierce+2,dmg:s.dmg*1.6,ap:s.ap,big:clamp(t.lv[1],1,3),hit:new Set(),life:.85})}sfx('nail')}}
 if(t.k=='plum'){t.ax=Math.cos(A*.6);t.ay=Math.sin(A*.6);t.jet=.3;for(const e of live){e.soak=Math.max(e.soak,4);wash(e);if(e.vip!='tough')e.d=Math.max(9,e.d-(e.sp+75)*dt/Math.sqrt(e.f.mass))}while(t.actT<=0){t.actT+=.3;G.fx.push({k:'wave',x:t.x,y:t.y,t:1.1,T:1.1});for(const e of live)foeHit(e,s.dmg*.5,'water');sfx('spray')}}
 if(t.k=='elec'){t.kick=1;while(t.actT<=0){t.actT+=.3;const L=live.filter(e=>!e.dead&&e.k!='wire').sort(()=>Math.random()-.5).slice(0,14);for(const e of L){aim(t,e);G.fx.push({k:'bolt',pts:[[t.x+t.ax*22,t.y+t.ay*22],[e.x,e.y]],t:.22,T:.22,w:3+Math.min(3,t.lv[1]),x:0,y:0});foeHit(e,s.dmg*1.5,'elec');if(!e.f.boss)e.stun=Math.max(e.stun,.3)}if(L.length)sfx('zap')}}
 if(t.k=='brick'||t.k=='roof'){const R=t.k=='roof';t.kick=Math.abs(Math.sin(A*1.3));while(t.actT<=0){t.actT+=R?.13:.075;const e=R?live.filter(o=>!o.dead).sort((a,b)=>b.hp-a.hp)[Math.random()*4|0]:live[Math.random()*live.length|0];if(R&&!e)continue;const p=e?[e.x+rnd(16,-16),e.y+rnd(16,-16)]:at(rnd(900));G.shots.push({k:R?'slate':'brick',o:t,rain:1,to:R?e:null,sx:p[0]-50,sy:p[1]-30,x:0,y:0,tx:p[0],ty:p[1],u:0,T:.45,area:34,s:{...s,dmg:s.dmg*(R?.7:.9)},lv:Math.min(3,t.lv[0]),n:0,hit:new Set()})}}
 SRC=null}
/* ---------- customers each tick ---------- */
function bossTick(e,dt){e.inv-=dt;const nr=pk('nerve')+1,send=(b,k)=>G.shots.push({k:'inv',what:k,sx:e.x,sy:e.y,x:e.x,y:e.y,tx:b.x,ty:b.y,u:0,T:.7,to:b,off:(k=='buy'?6:3)/nr}),near=r=>G.tw.filter(t=>t.off<=0&&hyp(t.x-e.x,t.y-e.y)<r).sort((a,b)=>hyp(a.x-e.x,a.y-e.y)-hyp(b.x-e.x,b.y-e.y));
 if(e.inv<=0){if(e.k=='boss'){e.inv=5.5;const b=near(290)[0];if(b)send(b,'rev')}
  if(e.k=='soli'){e.inv=6.5;e.shield=1.9;const b=near(290)[0];if(b)send(b,'sue')}
  if(e.k=='dev'){e.inv=7;e.dash=1.1;G.shake=.3;sfx('boss')}
  if(e.k=='tax'){e.inv=3;const v=Math.min(G.cash,Math.round(10+G.cash*.035));if(v>0){G.cash-=v;e.loot+=v;txt(e,'-£'+v,'#ff8a7a');sfx('ouch')}}}
 if(e.hp<e.max*e.call/3){e.call--;toast(e.f.cry);if(e.k=='dev'){const b=G.tw.filter(t=>t.off<=0).sort((a,b)=>b.spent-a.spent)[0];if(b)send(b,'buy')}
  const K={boss:['leak','rat'],soli:['insp','leak'],dev:['rust','rust'],tax:['rust','insp']}[e.k];for(let i=0;i<5;i++)spawn(K[i%2],Math.max(0,e.d-20-i*16),1,e.l)}}
function auras(){const S=G.foes.filter(e=>e.k=='insp'||e.k=='influ'||e.k=='nan');for(const a of S)for(const o of G.foes){if(o===a||o.dead||hyp(o.x-a.x,o.y-a.y)>95)continue;if(a.k=='insp')o.guard=.4;else if(a.k=='influ')o.hype=.4;else if(!o.f.boss&&o.hp<o.max&&!(o.age>45)){o.hp=Math.min(o.max,o.hp+o.max*.012);o.heal=.4}}
 for(const t of G.tw)if(t.k=='fore')for(const o of G.foes)if(o.k=='ghost'&&hyp(o.x-t.x,o.y-t.y)<t.s.range)o.seen=.5}
function step(dt){
 G.t+=dt;stepDrops(dt);G.shake=Math.max(0,G.shake-dt);G.mix=Math.max(0,G.mix-dt);G.ot=Math.max(0,G.ot-dt);SRC=null;
 if(G.on){G.wt+=dt;while(G.queue.length&&G.queue[0].t<=G.wt){const q=G.queue.shift();spawn(q.k,0,q.tier,q.l,q.vip);if(FOES[q.k].boss)sfx('boss')}}
 if((G.auraT-=dt)<=0){G.auraT=.2;auras()}
 for(const o of G.coats)o.t-=dt;G.coats=G.coats.filter(o=>o.t>0);
 for(const e of G.foes){if(e.dead)continue;
  for(const k of['soak','stun','stunCd','setCd','flash','paint','tar','guard','hype','seen','shield','dash','heal'])if(e[k]>0)e[k]-=dt;
  if(G.wx=='rain')e.soak=Math.max(e.soak,.2);if(e.vip=='regen')e.hp=Math.min(e.max,e.hp+e.max*.03*dt);
  e.age=(e.age||0)+dt;const cross=clamp((e.age-(e.f.boss?75:45))/35,0,1);e.fat=Math.max(0,e.fat-dt*.22*(1-cross));let v=e.sp*(G.wx=='heat'?.9:1)*(1+cross*.5);if(cross)e.kb*=1-cross*.85;const B=e.f.boss,fixed=e.k=='insp'||e.vip=='tough';
  for(const o of G.coats)if(o.l==e.l&&e.d>o.a&&e.d<o.b){if(o.tar){e.tar=.3;e.tarD=Math.max(1,o.s.tarD*o.o.mD);addDot(e,'burn',.6,e.tarD,o.o)}else if(!fixed)plaster(e,o.s)}
  if(e.set>0){v=0;e.set-=dt;if(e.set<=0){e.setCd=1.6;e.coatT=e.plas=0;e.coatMul=e.sh=1;puff(e.x,e.y,'#f4efe6',4)}}
  else if(e.coatT>0){v*=B?.75:Math.max(.2,.5-.13*pk('grip'));e.coatT-=dt;if(!fixed)e.plas+=dt*(B?.35:1);if(e.plas>=e.need){e.set=B?.6:e.hold;e.coatT=0}if(e.coatT<=0&&e.set<=0)e.coatMul=1}
  if(e.tar>0)v*=B?.85:.65;if(e.hype>0)v*=1.35;if(e.dash>0)v*=4.5;if(G.mix>0)v*=B?.6:.3;if(e.stun>0)v=0;
  e.dt-=dt;if(e.dt<=0){e.dt+=.25;for(const k in e.dot){const q=e.dot[k];if(q.t<=0||e.dead)continue;q.t-=.25;SRC=q.o;foeHit(e,q.d*.25,'dot');SRC=null}if(e.dead)continue}
  e.d+=v*dt;if(e.kb>.1){const k=Math.min(e.kb,e.kb*9*dt+.3);e.kb-=k;e.d=Math.max(0,e.d-k)}
  const p=at(e.d,e.l);e.x=p[0];e.y=p[1];if(B)bossTick(e,dt);
  if(e.d>=len(e)-2){e.dead=true;G.lives-=e.f.dmg;G.lost+=e.f.dmg;G.shake=.25;sfx('ouch');if(G.lives<=0){if(pk('second')&&!G.used){G.used=1;G.lives=10;toast('Second Chance! Back in business',3500)}else{G.lives=0;return gameOver()}}if(pk('danger'))refresh()}}
 let up=false;
 for(const t of G.tw){if(t.up){t.up=0;up=true}t.cd-=dt;t.kick=Math.max(0,t.kick-dt*7);t.jet=Math.max(0,t.jet-dt);if(t.spCd>0&&G.on&&t.act<=0)t.spCd-=dt;if(t.off>0){t.off-=dt;continue}if(t.act>0){if(G.on)runSpecial(t,dt);else t.act=0;continue}if(t.cd<=0&&G.foes.length)fire(t)}
 if(up){const old=G.tw.map(t=>t.rank);refresh();G.tw.forEach((t,i)=>{if(t.rank>old[i])G.fx.push({k:'txt',x:t.x,y:t.y-14,s:RANKS[t.rank]+'!',c:'#ffe27a',t:1.3,T:1.3})})}
 for(const s of G.shots){SRC=s.o||null;
  if(s.k=='nail'){s.x+=s.vx*dt;s.y+=s.vy*dt;s.life-=dt;if(s.life<=0)s.dead=true;
   for(const e of G.foes){if(s.dead)break;if(e.dead||s.hit.has(e)||hyp(e.x-s.x,e.y-s.y)>e.r+6)continue;s.hit.add(e);const was=e.set>0;foeHit(e,s.dmg,s.ap?'spike':'nail');if(was)shatter(e);if(--s.p<=0)s.dead=true}}
  else{if((s.k=='brick'||s.k=='slate')&&s.to&&!s.to.dead){s.tx=s.to.x;s.ty=s.to.y}s.u+=dt/s.T;const u=Math.min(1,s.u);s.x=s.sx+(s.tx-s.sx)*u;s.y=s.sy+(s.ty-s.sy)*u;if(u>=1){s.dead=true;
   if(s.k=='brick')brickLand(s);else if(s.k=='slate')slateLand(s);else if(s.k=='inv'){s.to.off=s.off;s.to.why=s.what;puff(s.x,s.y,'#fff',5);sfx('ouch')}
   else if(s.k=='paint'){const c=PAINTS[s.pc%6];puff(s.x,s.y,c,5);G.fx.push({k:'splat',x:s.x,y:s.y,r:s.s.splash,t:.45,T:.45,c});for(const e of G.foes)if(!e.dead&&hyp(e.x-s.x,e.y-s.y)<s.s.splash+e.r*.5){s.o.pc=s.pc;paintIt(e,s.o,s.s);foeHit(e,.6,'paint')}}
   else{puff(s.x,s.y,'#f4efe6',4);for(const e of G.foes)if(!e.dead&&hyp(e.x-s.x,e.y-s.y)<s.s.splash+e.r*.5){if(e.k!='insp'&&e.vip!='tough')plaster(e,s.s);foeHit(e,.4,'plaster')}
    G.fx.push({k:'splat',x:s.x,y:s.y,r:s.s.splash,t:.35,T:.35});if(s.s.coat&&!G.coats.some(o=>o.o===s.o&&!o.tar&&o.t>s.s.coatT*.55))G.coats.push({o:s.o,l:s.l,a:s.d-s.s.coat/2,b:s.d+s.s.coat/2,t:s.s.coatT,s:s.s})}}}}
 SRC=null;for(const q of G.splats)q.t+=dt;G.splats=G.splats.filter(q=>q.t<q.T);
 for(const f of G.fx){f.t-=dt;if(f.vx!==undefined){f.x+=f.vx*dt;f.y+=f.vy*dt}}
 G.fx=G.fx.filter(f=>f.t>0);G.shots=G.shots.filter(s=>!s.dead);if(later.length)G.shots.push(...later.splice(0));G.foes=G.foes.filter(e=>!e.dead);
 if(G.on&&!G.queue.length&&!G.foes.length)endWave();
 if(!G.on&&auto&&G.wave>0&&(G.autoT-=dt)<=0)startWave()}
function endWave(){const w=G.wave;G.on=false;G.autoT=.9;let b=50+w*6+60*pk('ret');for(const t of G.tw)if(t.k=='fore')b+=t.s.inc;if(pk('int'))b+=Math.min(250*pk('int'),Math.round(G.cash*.06*pk('int')));G.cash+=b;sfx('cash');
 const key=MAPS[mapI].name;if((firm.best[key]||0)<w)firm.best[key]=w;addXp((8+w*2.2)*jobMult());
 if(G.bossDown){gold(3*G.bossDown+3*pk('fever'));G.bossDown=0}else if(w%5==0)gold(1);
 if(w==10)award('w10');if(w==20&&!G.lost)award('clean');G.wx=null;refresh();rollNext();
 if(w==WIN&&!G.won){G.won=true;gold(12);addXp(250*jobMult());firm.won[key]=Math.max(firm.won[key]||0,Object.keys(DIFF).indexOf(diff)+1);if(diff=='Hard')award('hard');if(G.cond.length>2)award('cond');if(MAPS.every(m=>firm.won[m.name]))award('maps');saveFirm();G.fx.push({k:'banner',x:0,y:0,s:'JOB DONE!',s2:'Overtime: they keep coming, and they get tougher',t:5,T:5});sfx('win')}
 if(w%5==0)G.deals++;saveGame();ui();toast('Round '+w+' cleared! +£'+b+(w%5==0?'. New deal waiting':''),1500)}
/* ---------- deals ---------- */
function offer(){const K=Object.keys(DEALS).filter(k=>!(DEALS[k].r&&pk(k))),own=[...new Set(G.tw.map(t=>t.k))].filter(k=>k!='fore').map(k=>'m_'+k),out=[];while(out.length<3){const r=Math.random();let k;if(own.length&&r<.24)k=own[Math.random()*own.length|0];else{const rare=r>.84,P=K.filter(q=>!!DEALS[q].r==rare);k=P[Math.random()*P.length|0]}if(k&&!out.includes(k))out.push(k)}return out}
const dealInfo=k=>k.startsWith('m_')?{n:TRADES[k.slice(2)].name+' Course',d:TRADES[k.slice(2)].name+'s do +35% damage'}:k=='lump'?{...DEALS.lump,d:'+£'+lump()+' right now'}:DEALS[k];
const lump=()=>220+G.wave*28;
function takeDeal(k){G.pk[k]=pk(k)+1;if(k=='rep'){G.lives+=12;G.maxL+=12}if(k=='lump')G.cash+=lump();G.deals--;G.offer=null;refresh();if(!G.on)saveGame();sfx('up');if(G.deals>0){ui();return menu('deal')}paused=false;$('menu').style.display='none';mode='';ui();toast(dealInfo(k).n+'!')}
function gameOver(){G.over=true;store.set('job',null);saveFirm();sfx('boom');menu('over')}
/* ---------- sound and a little original backing tune ---------- */
let AC=null,MG=null;const last={};
function tone(f,g,d,ty='square',v=.05,o=0,out){const n=AC.currentTime,a=AC.createOscillator(),b=AC.createGain();a.type=ty;a.frequency.setValueAtTime(f,n+o);a.frequency.exponentialRampToValueAtTime(g,n+o+d);b.gain.setValueAtTime(v,n+o);b.gain.exponentialRampToValueAtTime(.0008,n+o+d);a.connect(b).connect(out||AC.destination);a.start(n+o);a.stop(n+o+d)}
const SFX={nail:()=>tone(520,140,.05,'square',.025),pop:()=>tone(300,760,.08,'triangle',.07),zap:()=>tone(1500,180,.13,'sawtooth',.03),throw:()=>tone(260,520,.09,'sine',.05),thud:()=>tone(150,55,.1,'square',.045),splat:()=>tone(210,70,.12,'sine',.1),spray:()=>tone(900,420,.25,'triangle',.02),shout:()=>{tone(330,250,.12,'sawtooth',.03);tone(390,300,.16,'sawtooth',.03,.1)},crack:()=>{tone(1100,120,.1,'square',.045);tone(190,50,.18,'triangle',.09)},
 whistle:()=>{tone(1500,1750,.12,'sine',.05);tone(1750,1500,.2,'sine',.05,.14)},coin:()=>tone(1500,2100,.06,'triangle',.035),cash:()=>{tone(880,880,.08,'triangle',.07);tone(1320,1320,.16,'triangle',.07,.08)},ouch:()=>tone(240,80,.25,'sawtooth',.06),boom:()=>tone(130,30,.6,'sawtooth',.11),boss:()=>{tone(98,92,.3,'sawtooth',.09);tone(82,70,.6,'sawtooth',.09,.32)},place:()=>tone(160,320,.1,'triangle',.1),up:()=>{tone(440,660,.09,'triangle',.08);tone(660,990,.12,'triangle',.08,.09)},win:()=>[523,659,784,1047].forEach((f,i)=>tone(f,f,.2,'triangle',.07,i*.1))};
function sfx(k){if(mute||!AC||AC.state!='running')return;const n=AC.currentTime;if(n-(last[k]||0)<(k=='nail'?.09:.07))return;last[k]=n;SFX[k]()}
let beat=0,nextB=0;const BASS=[0,0,7,5,3,3,5,7,0,0,10,7,8,5,3,2],TUNE=[12,0,15,17,0,19,17,0,15,0,12,10,0,7,10,0];
function music(){if(!AC||AC.state!='running'||mute||!tunes||!G||paused)return;if(!MG){MG=AC.createGain();MG.gain.value=.5;MG.connect(AC.destination)}const n=AC.currentTime;if(nextB<n)nextB=n+.05;const boss=G.foes.some(e=>e.f.boss),T=G.on?boss?.15:.18:.24,root=55*Math.pow(2,[0,3,-2,5,1,-4][mapI]/12),hz=s=>root*Math.pow(2,s/12);
 while(nextB<n+.12){const o=nextB-n,i=beat%16,bar=(beat/16|0)%8,sh=[0,0,5,0,7,5,0,-2][bar];if(i%2==0)tone(hz(BASS[i]+sh),hz(BASS[i]+sh),T*1.7,'triangle',.06,o,MG);if(i%4==0&&G.on)tone(120,40,.1,'sine',.09,o,MG);if(i%4==2)tone(2600,2000,.03,'square',.007,o,MG);if(TUNE[i]&&bar%4!=3)tone(hz(TUNE[i]+24+sh),hz(TUNE[i]+24+sh),T*1.3,boss?'sawtooth':'square',boss?.011:.012,o,MG);nextB+=T;beat++}}
addEventListener('pointerdown',()=>{try{AC=AC||new(window.AudioContext||webkitAudioContext)();if(AC.state!='running')AC.resume()}catch(e){}},true);
