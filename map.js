import { terrainAt, elevationAt } from './world.js';
import {describeAction} from './presentation.js';
const COLORS = {
  grass: ['#6c9b63','#416d48','#304e39'], forest: ['#477a50','#294e38','#203d31'],
  water: ['#3588a3','#235e7c','#194764'], rock: ['#a7a99d','#747d77','#5b6663'],
  clay: ['#b48a65','#8d624b','#6b493e'], sand: ['#d3c290','#a29064','#827451'],
  snow: ['#e0e9de','#a7beb7','#859f9a']
};
export function createMap(canvas, { onSelect = () => {}, onZoom = () => {}, now = () => performance.now() } = {}) {
  const ctx = canvas.getContext('2d');
  let world, width = 800, height = 460, initialized = false;
  const camera = { x: 11, y: 11, zoom: 1 };
  const pointers = new Map();
  const positions=new Map(),chunkCache=new Map();
  const reducedMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||false;
  const key=a=>a.id||a.name;
  function position(a,time=now()){
    const m=positions.get(key(a));if(!m)return {x:a.x,y:a.y,z:relief(a.x,a.y),moving:false};
    const t=m.duration?Math.min(1,Math.max(0,(time-m.at)/m.duration)):1,e=t*t*(3-2*t);
    return {x:m.fromX+(m.x-m.fromX)*e,y:m.fromY+(m.y-m.fromY)*e,z:m.fromZ+(m.z-m.fromZ)*e,moving:t<1};
  }
  function chunk(cx,cy,step,span){
    const k=`${cx},${cy}:${step}`,cached=chunkCache.get(k);
    if(cached){chunkCache.delete(k);chunkCache.set(k,cached);return cached;}
    const tiles=[];
    for(let y=cy*span;y<Math.min(world.worldSize,(cy+1)*span);y+=step)
      for(let x=cx*span;x<Math.min(world.worldSize,(cx+1)*span);x+=step)
        tiles.push({x,y,tile:terrainAt(x,y),z:relief(x,y)});
    chunkCache.set(k,tiles);
    if(chunkCache.size>128)chunkCache.delete(chunkCache.keys().next().value);
    return tiles;
  }
  let previous, moved = 0, frame, hitLabels=[];
  const iso = (x, y, z = 0) => ({ x: width / 2 + (x - camera.x - y + camera.y) * 18 * camera.zoom,
    y: height / 2 + (x - camera.x + y - camera.y) * 9 * camera.zoom - z * camera.zoom });
  const unproject = (x, y) => ({ x: camera.x + (x - width / 2) / (36 * camera.zoom) + (y - height / 2) / (18 * camera.zoom),
    y: camera.y - (x - width / 2) / (36 * camera.zoom) + (y - height / 2) / (18 * camera.zoom) });
  const relief = (x, y) => terrainAt(x, y) === 'water' ? 0 : Math.max(2, (elevationAt(x, y) - 0.32) * 95);
  function polygon(points, color) {
    ctx.beginPath(); points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  }
  function diamond(x, y, step, z, colors) {
    const a = iso(x, y, z), b = iso(x + step, y, z), c = iso(x + step, y + step, z), d = iso(x, y + step, z);
    if (camera.zoom > 0.4 && z > 2) {
      polygon([d,c,iso(x+step,y+step,0),iso(x,y+step,0)], colors[2]);
      polygon([b,c,iso(x+step,y+step,0),iso(x+step,y,0)], colors[1]);
    }
    polygon([a,b,c,d], colors[0]);
    if (camera.zoom > 0.7) { ctx.strokeStyle = '#ffffff08'; ctx.lineWidth = 0.5; ctx.stroke(); }
    return iso(x + step/2, y + step/2, z);
  }
  function render() {
    frame = null;
    if (!world) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);
    const gradient = ctx.createLinearGradient(0,0,0,height);
    gradient.addColorStop(0,'#0b2331'); gradient.addColorStop(1,'#152f39');
    ctx.fillStyle = gradient; ctx.fillRect(0,0,width,height);
    const corners = [[-50,-80],[width+50,-80],[-50,height+160],[width+50,height+160]].map(([x,y]) => unproject(x,y));
    const x0 = Math.max(0, Math.floor(Math.min(...corners.map(p=>p.x))));
    const x1 = Math.min(world.worldSize, Math.ceil(Math.max(...corners.map(p=>p.x))));
    const y0 = Math.max(0, Math.floor(Math.min(...corners.map(p=>p.y))));
    const y1 = Math.min(world.worldSize, Math.ceil(Math.max(...corners.map(p=>p.y))));
    const step=2**Math.max(0,Math.ceil(Math.log2(Math.sqrt(Math.max(1,(x1-x0)*(y1-y0))/4500))));
    const span=Math.max(16,step),tiles=[];
    for(let cy=Math.floor(y0/span);cy<Math.ceil(y1/span);cy++)
      for(let cx=Math.floor(x0/span);cx<Math.ceil(x1/span);cx++)tiles.push(...chunk(cx,cy,step,span));
    tiles.sort((a,b)=>a.x+a.y-b.x-b.y);
    for(const {x,y,tile,z} of tiles){
      const p = diamond(x,y,step,z,COLORS[tile]);
      if (step === 1 && camera.zoom > 0.65) {
        const scale = camera.zoom;
        if (tile === 'forest' && (x*11+y*7)%3 !== 0) {
          ctx.fillStyle = '#534a37'; ctx.fillRect(p.x-1*scale,p.y-8*scale,2*scale,9*scale);
          polygon([{x:p.x-8*scale,y:p.y-4*scale},{x:p.x,y:p.y-23*scale},{x:p.x+8*scale,y:p.y-4*scale}], '#183e31');
          polygon([{x:p.x-6*scale,y:p.y-10*scale},{x:p.x,y:p.y-28*scale},{x:p.x+6*scale,y:p.y-10*scale}], '#296047');
        } else if (tile === 'water' && (x+y)%4 === 0) {
          ctx.strokeStyle = '#83d6dc55'; ctx.beginPath(); ctx.moveTo(p.x-5*scale,p.y); ctx.lineTo(p.x+5*scale,p.y); ctx.stroke();
        } else if (tile === 'rock' && (x+y)%3 === 0) {
          polygon([{x:p.x-6*scale,y:p.y},{x:p.x-2*scale,y:p.y-9*scale},{x:p.x+6*scale,y:p.y-2*scale}], '#d0d3c3');
        }
      }
      if(step===1&&camera.zoom>1.1){
        const seed=((x*73856093)^(y*19349663))>>>0,scale=camera.zoom;
        if(seed%3===0){
          if(tile==='grass'){
            ctx.strokeStyle='#b9cf79';ctx.lineWidth=scale;ctx.beginPath();ctx.moveTo(p.x,p.y+2*scale);ctx.lineTo(p.x-2*scale,p.y-3*scale);ctx.moveTo(p.x,p.y+2*scale);ctx.lineTo(p.x+3*scale,p.y-2*scale);ctx.stroke();
            ctx.fillStyle=['#efca80','#dfb5c5','#d9e5aa'][(seed>>>3)%3];ctx.beginPath();ctx.arc(p.x+3*scale,p.y-3*scale,1.3*scale,0,Math.PI*2);ctx.fill();
          }else if(['sand','clay','snow'].includes(tile)){
            ctx.fillStyle=tile==='snow'?'#f5fff2':tile==='clay'?'#d2a07c':'#f1e0b2';
            ctx.beginPath();ctx.ellipse(p.x+3*scale,p.y,2*scale,scale,0,0,Math.PI*2);ctx.fill();
            ctx.fillRect(p.x-5*scale,p.y+2*scale,2*scale,scale);
          }else if(tile==='water'){
            ctx.strokeStyle='#b6ebeb88';ctx.lineWidth=scale;ctx.beginPath();ctx.moveTo(p.x-5*scale,p.y);ctx.quadraticCurveTo(p.x,p.y+2*scale,p.x+5*scale,p.y);ctx.stroke();
          }
        }
      }
    }
    for (const b of world.buildings || []) {
      const p = iso(b.x+0.5,b.y+0.5,relief(b.x,b.y));
      const s = Math.max(0.6,camera.zoom);
      ctx.fillStyle = '#dfc99b'; ctx.fillRect(p.x-7*s,p.y-13*s,14*s,14*s);
      polygon([{x:p.x-10*s,y:p.y-12*s},{x:p.x,y:p.y-24*s},{x:p.x+10*s,y:p.y-12*s}], '#a65f48');
    }
    for (const v of world.vehicles || []) {
      const p = iso(v.x+0.5,v.y+0.5,relief(v.x,v.y));
      ctx.font = '18px sans-serif'; ctx.fillText(v.medium === 'air' ? '✈' : v.medium === 'water' ? '⛵' : '⚙',p.x,p.y);
    }
    const time=now(),labels=[];let animating=false;
    const agents = world.agents.filter(a=>a.alive).sort((a,b)=>{const p=position(a,time),q=position(b,time);return p.x+p.y-q.x-q.y;});
    for (let i=0;i<agents.length;i++) {
      const a=agents[i],point=position(a,time),p=iso(point.x+0.5,point.y+0.5,point.z);
      animating ||= point.moving&&p.x>-100&&p.x<width+100&&p.y>-100&&p.y<height+100;
      const founder=['Ari','Morgan','River','Ash','Sage'].indexOf(a.name);
      const color=['#f1c76c','#9ce0cb','#c3b3ed','#f49d87','#9dc8f0'][founder>=0?founder:[...a.name].reduce((n,c)=>n+c.charCodeAt(0),0)%5];
      const r = Math.max(4,Math.min(7,6*camera.zoom));
      ctx.fillStyle = '#0006'; ctx.beginPath(); ctx.ellipse(p.x,p.y+2,r*1.6,r*0.65,0,0,Math.PI*2); ctx.fill();
      const gait=point.moving?Math.sin(time/90)*2:0;
      ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(p.x-2,p.y-3);ctx.lineTo(p.x-3-gait,p.y+2);ctx.moveTo(p.x+2,p.y-3);ctx.lineTo(p.x+3+gait,p.y+2);ctx.stroke();
      ctx.fillStyle=color;ctx.fillRect(p.x-r*.65,p.y-6,r*1.3,5);
      ctx.fillStyle=color; ctx.beginPath(); ctx.arc(p.x,p.y-8,r,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle=a.invulnerable?'#a9eaff':(world.wars || []).some(w=>w.status==='active'&&[w.sideA,w.sideB].includes(a.factionId))?'#ff735f':'#fff'; ctx.lineWidth=a.invulnerable?3:1.3; ctx.stroke();
      if(camera.zoom>0.2){ctx.fillStyle='#16262b';ctx.fillRect(p.x-9,p.y+5,18,3);ctx.fillStyle=(a.health ?? 100)<40?'#ef907a':'#85dca5';ctx.fillRect(p.x-9,p.y+5,18*Math.max(0,Math.min(100,a.health ?? 100))/100,3);}
      if(camera.zoom>0.25&&p.x>=0&&p.x<=width&&p.y>=0&&p.y<=height)labels.push({a,p,color});
    }
    hitLabels=[];
    for(const {a,p,color} of labels){
      const activity=describeAction(a.lastAction),caption=activity.length>25?activity.slice(0,24)+'…':activity;
      const detailed=camera.zoom>0.65,h=detailed?30:16;
      ctx.font='600 11px system-ui';const w=Math.min(width-8,180,Math.max(ctx.measureText(a.name).width,detailed?ctx.measureText(caption).width:0)+12);
      const left=Math.max(4,Math.min(width-w-4,p.x-w/2)),preferred=p.y-(detailed?45:32);
      let top;
      for(let i=0;i<16;i++){
        const offset=i===0?0:Math.ceil(i/2)*(h+4)*(i%2?-1:1),candidate=preferred+offset;
        if(candidate<4||candidate+h>height-28)continue;
        if(!hitLabels.some(r=>left<r.left+r.w+3&&left+w+3>r.left&&candidate<r.top+r.h+3&&candidate+h+3>r.top)){top=candidate;break;}
      }
      if(top===undefined)continue;
      const center=left+w/2;
      ctx.strokeStyle='#a1c4b977';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(p.x,p.y-10);ctx.lineTo(center,top+h);ctx.stroke();
      ctx.fillStyle='#081c2dee';ctx.fillRect(left,top,w,h);
      ctx.textAlign='center';ctx.fillStyle=color;ctx.fillText(a.name,center,top+12,w-10);
      if(detailed){ctx.font='10px system-ui';ctx.fillStyle='#b8dbc7';ctx.fillText(caption,center,top+25,w-10);}ctx.textAlign='left';
      hitLabels.push({a,left,top,w,h});
    }
    if(animating)draw();
    ctx.fillStyle='#d4e3dfbb';ctx.font='11px system-ui';ctx.fillText(`${world.worldSize} × ${world.worldSize} · ${step > 1 ? 'Regional view' : 'Terrain view'}`,14,height-16);
  }
  const draw = () => { if (!frame) frame = requestAnimationFrame(render); };
  function zoomTo(value, x=width/2, y=height/2) {
    const before=unproject(x,y); camera.zoom=Math.max(0.008,Math.min(3.5,value));
    const after=unproject(x,y);camera.x+=before.x-after.x;camera.y+=before.y-after.y;
    onZoom(Math.round(camera.zoom*100));draw();
  }
  function focus() {
    const agents=world?.agents.filter(a=>a.alive) || [];
    if(agents.length) {camera.x=agents.reduce((s,a)=>s+a.x,0)/agents.length;camera.y=agents.reduce((s,a)=>s+a.y,0)/agents.length;}
    zoomTo(1);
  }
  function overview() {camera.x=world.worldSize/2;camera.y=world.worldSize/2;zoomTo(Math.min(width/(world.worldSize*36),height/(world.worldSize*18))*0.9);}
  const point = e => { const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}; };
  function gesture() {
    const p=[...pointers.values()];
    return p.length>1 ? {x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2,d:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)} : p[0];
  }
  canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,point(e));previous=gesture();moved=0;});
  canvas.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId))return;
    pointers.set(e.pointerId,point(e));const current=gesture();
    const dx=current.x-previous.x,dy=current.y-previous.y;moved+=Math.abs(dx)+Math.abs(dy);
    camera.x-=dx/(36*camera.zoom)+dy/(18*camera.zoom);camera.y+=dx/(36*camera.zoom)-dy/(18*camera.zoom);
    if(current.d && previous.d)zoomTo(camera.zoom*current.d/previous.d,current.x,current.y);
    previous=current;draw();
  });
  function release(e) {
    if(pointers.size===1&&moved<6&&e.type==='pointerup') {
      const p=point(e),label=[...hitLabels].reverse().find(r=>p.x>=r.left&&p.x<=r.left+r.w&&p.y>=r.top&&p.y<=r.top+r.h);
      if(label){onSelect(label.a);pointers.delete(e.pointerId);previous=gesture();return;}
      const candidates=(world?.agents||[]).filter(a=>a.alive).map(a=>{const q=position(a);return {a,p:iso(q.x+0.5,q.y+0.5,q.z)};});
      candidates.sort((a,b)=>Math.hypot(a.p.x-p.x,a.p.y-p.y)-Math.hypot(b.p.x-p.x,b.p.y-p.y));
      if(candidates[0]&&Math.hypot(candidates[0].p.x-p.x,candidates[0].p.y-8-p.y)<30)onSelect(candidates[0].a);
    }
    pointers.delete(e.pointerId);previous=gesture();
  }
  canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);
  canvas.addEventListener('wheel',e=>{e.preventDefault();const p=point(e);zoomTo(camera.zoom*Math.exp(-e.deltaY*0.0015),p.x,p.y);},{passive:false});
  canvas.addEventListener('keydown',e=>{
    if(e.key==='+'||e.key==='=')zoomTo(camera.zoom*1.3);
    else if(e.key==='-')zoomTo(camera.zoom/1.3);
    else if(e.key==='Home')focus();
    else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
      camera.x+=({ArrowRight:1,ArrowLeft:-1,ArrowDown:1,ArrowUp:-1}[e.key])*3/camera.zoom;
      camera.y+=({ArrowRight:-1,ArrowLeft:1,ArrowDown:1,ArrowUp:-1}[e.key])*3/camera.zoom;draw();
    }else return;e.preventDefault();
  });
  new ResizeObserver(entries=>{width=entries[0].contentRect.width;height=entries[0].contentRect.height;draw();}).observe(canvas);
  return {update(value){
    if(world?.started!==value.started||world?.worldSize!==value.worldSize){positions.clear();chunkCache.clear();}
    const time=now(),living=new Set();
    for(const a of value.agents){
      living.add(key(a));const old=positions.get(key(a));
      if(!old||old.x!==a.x||old.y!==a.y){
        const from=old?position(a,time):a;
        positions.set(key(a),{fromX:from.x,fromY:from.y,fromZ:from.z??relief(from.x,from.y),x:a.x,y:a.y,z:relief(a.x,a.y),at:time,duration:old&&!reducedMotion?700:0});
      }
    }
    for(const k of positions.keys())if(!living.has(k))positions.delete(k);
    world=value;if(!initialized){initialized=true;focus();}draw();}, zoomIn:()=>zoomTo(camera.zoom*1.35),zoomOut:()=>zoomTo(camera.zoom/1.35),focus,overview};
}
