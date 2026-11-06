import { terrainAt, elevationAt } from './world.js';
const COLORS = {
  grass: ['#6c9b63','#416d48','#304e39'], forest: ['#477a50','#294e38','#203d31'],
  water: ['#3588a3','#235e7c','#194764'], rock: ['#a7a99d','#747d77','#5b6663'],
  clay: ['#b48a65','#8d624b','#6b493e'], sand: ['#d3c290','#a29064','#827451'],
  snow: ['#e0e9de','#a7beb7','#859f9a']
};

// ---- Detail helpers (visual only; terrain logic in world.js is untouched) ----
const tintCache = new Map();
function tintColor(hex, level) {
  const n = parseInt(hex.slice(1), 16), k = level * 0.045;
  const f = c => Math.max(0, Math.min(255, Math.round(k >= 0 ? c + (255 - c) * k : c * (1 + k))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
function palette(tile, level) {
  const key = tile + level;
  let p = tintCache.get(key);
  if (!p) { p = COLORS[tile].map(c => tintColor(c, level)); tintCache.set(key, p); }
  return p;
}
function rnd(x, y) {
  let h = (x * 374761393 + y * 668265263) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
// Shade level: higher ground is lighter, deep water is darker, plus a little per-tile variation.
function levelAt(tile, x, y) {
  const e = elevationAt(x, y);
  const base = tile === 'water' ? Math.round((e - 0.34) * 30) : Math.round((e - 0.5) * 14);
  return Math.max(-4, Math.min(4, base + Math.floor(rnd(x, y) * 3) - 1));
}

export function createMap(canvas, { onSelect = () => {}, onZoom = () => {} } = {}) {
  const ctx = canvas.getContext('2d');
  let world, width = 800, height = 460, initialized = false;
  const camera = { x: 11, y: 11, zoom: 1 };
  const pointers = new Map();
  let previous, moved = 0, frame;
  let mini = null, miniFor = 0, miniPointer = null;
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
  function outline(x, y, step, color) {
    const a = iso(x, y, 0), b = iso(x + step, y, 0), c = iso(x + step, y + step, 0), d = iso(x, y + step, 0);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath();
    ctx.strokeStyle = color; ctx.lineWidth = 1.2; ctx.stroke();
  }
  const isShore = (x, y) => terrainAt(x + 1, y) !== 'water' || terrainAt(x - 1, y) !== 'water' ||
    terrainAt(x, y + 1) !== 'water' || terrainAt(x, y - 1) !== 'water';

  // Small per-biome details drawn on top of each tile when zoomed in.
  function decorate(tile, x, y, p) {
    const s = camera.zoom, r = rnd(x, y);
    if (tile === 'forest' && r > 0.33) {
      ctx.fillStyle = '#534a37'; ctx.fillRect(p.x-1*s, p.y-8*s, 2*s, 9*s);
      if (r > 0.75) { // round leafy tree
        ctx.fillStyle = '#2a6a46'; ctx.beginPath(); ctx.arc(p.x, p.y-15*s, 8*s, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = '#3f8a5c'; ctx.beginPath(); ctx.arc(p.x-2*s, p.y-17*s, 4.5*s, 0, Math.PI*2); ctx.fill();
      } else { // pine
        polygon([{x:p.x-8*s,y:p.y-4*s},{x:p.x,y:p.y-23*s},{x:p.x+8*s,y:p.y-4*s}], '#183e31');
        polygon([{x:p.x-6*s,y:p.y-10*s},{x:p.x,y:p.y-28*s},{x:p.x+6*s,y:p.y-10*s}], '#296047');
      }
    } else if (tile === 'grass') {
      if (r < 0.35) { // grass tufts
        ctx.strokeStyle = '#8fc27c'; ctx.lineWidth = 1; ctx.beginPath();
        for (const o of [-4, 0, 4]) { ctx.moveTo(p.x+o*s, p.y); ctx.lineTo(p.x+(o-1)*s, p.y-5*s); }
        ctx.stroke();
      } else if (r > 0.94) { // wildflowers
        ctx.fillStyle = ['#f2d96b','#f08fb0','#c3b3ed'][Math.floor(rnd(y, x) * 3) % 3];
        ctx.beginPath(); ctx.arc(p.x, p.y-1*s, 1.8*s, 0, Math.PI*2); ctx.fill();
      }
    } else if (tile === 'water' && (x+y)%4 === 0) {
      ctx.strokeStyle = '#83d6dc55'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x-5*s,p.y); ctx.lineTo(p.x+5*s,p.y); ctx.stroke();
    } else if (tile === 'rock' && (x+y)%3 === 0) {
      polygon([{x:p.x-6*s,y:p.y},{x:p.x-2*s,y:p.y-9*s},{x:p.x+6*s,y:p.y-2*s}], '#d0d3c3');
    } else if (tile === 'sand' && r < 0.2) { // dune ripples
      ctx.strokeStyle = '#8a7a4f99'; ctx.lineWidth = 1; ctx.beginPath();
      ctx.moveTo(p.x-6*s, p.y); ctx.quadraticCurveTo(p.x, p.y-4*s, p.x+6*s, p.y); ctx.stroke();
    } else if (tile === 'snow' && r < 0.3) { // snowy peaks
      polygon([{x:p.x-9*s,y:p.y},{x:p.x,y:p.y-16*s},{x:p.x+9*s,y:p.y}], '#c9d8d6');
      polygon([{x:p.x,y:p.y-16*s},{x:p.x+9*s,y:p.y},{x:p.x+2*s,y:p.y}], '#9fb6b3');
    } else if (tile === 'clay' && r < 0.25) { // dry cracks
      ctx.strokeStyle = '#5a3b2f88'; ctx.lineWidth = 1; ctx.beginPath();
      ctx.moveTo(p.x-5*s, p.y-1*s); ctx.lineTo(p.x-1*s, p.y+1*s); ctx.lineTo(p.x+2*s, p.y-2*s); ctx.lineTo(p.x+6*s, p.y);
      ctx.stroke();
    }
  }

  // ---- Minimap ----
  const miniSize = () => width < 500 ? 88 : 120;
  const miniRect = () => { const s = miniSize(); return { x: width - s - 12, y: height - s - 12, s }; };
  const inMini = p => { if (width < 260) return false; const r = miniRect(); return p.x >= r.x && p.x <= r.x + r.s && p.y >= r.y && p.y <= r.y + r.s; };
  function buildMini() {
    miniFor = world.worldSize;
    mini = null;
    if (typeof document === 'undefined') return; // no DOM (e.g. tests): skip the minimap
    const n = 128, k = world.worldSize / n;
    const layer = document.createElement('canvas'); layer.width = layer.height = n;
    const m = layer.getContext && layer.getContext('2d');
    if (!m) return;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = Math.floor(i * k), y = Math.floor(j * k), t = terrainAt(x, y);
      m.fillStyle = palette(t, levelAt(t, x, y))[0]; m.fillRect(i, j, 1, 1);
    }
    mini = layer;
  }
  function miniJump(p) {
    const r = miniRect(), size = world.worldSize;
    camera.x = Math.max(0, Math.min(size, (p.x - r.x) / r.s * size));
    camera.y = Math.max(0, Math.min(size, (p.y - r.y) / r.s * size));
    draw();
  }
  function drawMini() {
    if (!mini || width < 260) return;
    const r = miniRect(), sc = r.s / world.worldSize;
    ctx.globalAlpha = 0.92; ctx.drawImage(mini, r.x, r.y, r.s, r.s); ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffffff99'; ctx.lineWidth = 1; ctx.strokeRect(r.x - 0.5, r.y - 0.5, r.s + 1, r.s + 1);
    ctx.fillStyle = '#f1c76c';
    for (const b of world.buildings || []) ctx.fillRect(r.x + b.x * sc - 1, r.y + b.y * sc - 1, 2, 2);
    ctx.fillStyle = '#ffffff';
    for (const a of world.agents.filter(a => a.alive)) { ctx.beginPath(); ctx.arc(r.x + a.x * sc, r.y + a.y * sc, 1.8, 0, Math.PI * 2); ctx.fill(); }
    const view = [[0,0],[width,0],[width,height],[0,height]].map(([x, y]) => unproject(x, y));
    ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.s, r.s); ctx.clip(); // keep the view box inside the minimap
    ctx.beginPath();
    view.forEach((c, i) => { const px = r.x + c.x * sc, py = r.y + c.y * sc; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.closePath(); ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore();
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
    const step = Math.max(1, Math.ceil(Math.sqrt(Math.max(1, (x1-x0)*(y1-y0)) / 4500)));
    const tiles = [];
    for (let y = Math.floor(y0/step)*step; y < y1; y += step) {
      for (let x = Math.floor(x0/step)*step; x < x1; x += step) tiles.push({x,y});
    }
    tiles.sort((a,b) => a.x+a.y-b.x-b.y);
    for (const {x,y} of tiles) {
      const tile = terrainAt(x,y), z = relief(x,y);
      const p = diamond(x,y,step,z,palette(tile, levelAt(tile,x,y)));
      if (step === 1 && camera.zoom > 0.5 && tile === 'water' && isShore(x,y)) outline(x,y,step,'#e4fbf577');
      if (step === 1 && camera.zoom > 0.65) decorate(tile,x,y,p);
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
    const agents = world.agents.filter(a=>a.alive).sort((a,b)=>a.x+a.y-b.x-b.y);
    for (let i=0;i<agents.length;i++) {
      const a = agents[i], p = iso(a.x+0.5,a.y+0.5,relief(a.x,a.y));
      const color = ['#f1c76c','#9ce0cb','#c3b3ed','#f49d87','#9dc8f0'][i%5];
      const r = Math.max(4,Math.min(7,6*camera.zoom));
      ctx.fillStyle = '#0006'; ctx.beginPath(); ctx.ellipse(p.x,p.y+2,r*1.6,r*0.65,0,0,Math.PI*2); ctx.fill();
      ctx.fillStyle=color; ctx.beginPath(); ctx.arc(p.x,p.y-8,r,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle=a.invulnerable?'#a9eaff':(world.wars || []).some(w=>w.status==='active'&&[w.sideA,w.sideB].includes(a.factionId))?'#ff735f':'#fff'; ctx.lineWidth=a.invulnerable?3:1.3; ctx.stroke();
      if(camera.zoom>0.2){ctx.fillStyle='#16262b';ctx.fillRect(p.x-9,p.y+5,18,3);ctx.fillStyle=(a.health ?? 100)<40?'#ef907a':'#85dca5';ctx.fillRect(p.x-9,p.y+5,18*Math.max(0,Math.min(100,a.health ?? 100))/100,3);}
      if (camera.zoom > 0.25) {
        ctx.font='600 11px system-ui'; const w=ctx.measureText(a.name).width+12;
        ctx.fillStyle='#081c2ddd'; ctx.fillRect(p.x-w/2,p.y-32,w,16);
        ctx.fillStyle='#fff5df'; ctx.textAlign='center'; ctx.fillText(a.name,p.x,p.y-20); ctx.textAlign='left';
      }
    }
    // Soft vignette for depth
    const vg = ctx.createRadialGradient(width/2,height/2,Math.min(width,height)*0.45,width/2,height/2,Math.max(width,height)*0.75);
    if (vg && vg.addColorStop) {
      vg.addColorStop(0,'#00000000'); vg.addColorStop(1,'#0000004d');
      ctx.fillStyle = vg; ctx.fillRect(0,0,width,height);
    }
    drawMini();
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
  canvas.addEventListener('pointerdown',e=>{
    if(miniPointer!==null)return; // a finger is already steering the minimap
    canvas.setPointerCapture(e.pointerId);const p=point(e);pointers.set(e.pointerId,p);
    if(world&&mini&&pointers.size===1&&inMini(p)){miniPointer=e.pointerId;miniJump(p);return;}
    previous=gesture();moved=0;
  });
  canvas.addEventListener('pointermove',e=>{
    if(miniPointer!==null){if(e.pointerId===miniPointer)miniJump(point(e));return;}
    if(!pointers.has(e.pointerId))return;
    pointers.set(e.pointerId,point(e));const current=gesture();
    const dx=current.x-previous.x,dy=current.y-previous.y;moved+=Math.abs(dx)+Math.abs(dy);
    camera.x-=dx/(36*camera.zoom)+dy/(18*camera.zoom);camera.y+=dx/(36*camera.zoom)-dy/(18*camera.zoom);
    if(current.d && previous.d)zoomTo(camera.zoom*current.d/previous.d,current.x,current.y);
    previous=current;draw();
  });
  function release(e) {
    if(miniPointer!==null){if(e.pointerId===miniPointer){miniPointer=null;pointers.delete(e.pointerId);previous=gesture();}return;}
    if(pointers.size===1&&moved<6&&e.type==='pointerup') {
      const p=point(e);const candidates=(world?.agents||[]).filter(a=>a.alive).map(a=>({a,p:iso(a.x+0.5,a.y+0.5,relief(a.x,a.y))}));
      candidates.sort((a,b)=>Math.hypot(a.p.x-p.x,a.p.y-p.y)-Math.hypot(b.p.x-p.x,b.p.y-p.y));
      if(candidates[0]&&Math.hypot(candidates[0].p.x-p.x,candidates[0].p.y-8-p.y)<25)onSelect(candidates[0].a);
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
  return {update(value){world=value;if(world&&(!mini||miniFor!==world.worldSize))buildMini();if(!initialized){initialized=true;focus();}draw();}, zoomIn:()=>zoomTo(camera.zoom*1.35),zoomOut:()=>zoomTo(camera.zoom/1.35),focus,overview};
}
