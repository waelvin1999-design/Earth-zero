import test from 'node:test';
import assert from 'node:assert/strict';
import { createMap } from '../map.js';
import { until } from './helpers.js';

test('map paints bounded terrain and supports zoom, full-world overview, pan and touch gestures at 320px', async t => {
  const globals={window:globalThis.window,ResizeObserver:globalThis.ResizeObserver,requestAnimationFrame:globalThis.requestAnimationFrame};
  t.after(()=>Object.assign(globalThis,globals));
  globalThis.window={devicePixelRatio:2};
  globalThis.ResizeObserver=class{constructor(callback){this.callback=callback;}observe(){this.callback([{contentRect:{width:320,height:350}}]);}};
  globalThis.requestAnimationFrame=callback=>setTimeout(callback,0);
  let polygons=0,zoom=0;
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}}),measureText:t=>({width:t.length*6}),fill:()=>{polygons++;}},{get:(target,key)=>key in target?target[key]:()=>{}});
  const listeners={};
  const canvas={width:0,height:0,getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0}),
    addEventListener:(name,callback)=>{listeners[name]=callback;},setPointerCapture(){}};
  const map=createMap(canvas,{onZoom:value=>{zoom=value;}});
  map.update({worldSize:512,agents:[{name:'Ari',alive:true,x:10,y:10}],buildings:[],vehicles:[]});
  await until(()=>polygons>0);
  assert.equal(canvas.width,640);
  assert.equal(canvas.height,700);
  map.zoomIn();assert.ok(zoom>100);
  map.overview();assert.ok(zoom<3,'whole world fits a narrow screen');
  const before=polygons;await until(()=>polygons>before);
  assert.ok(polygons-before<15000,'overview does not draw 262144 full-detail tiles');
  map.focus();assert.equal(zoom,100);
  listeners.pointerdown({pointerId:1,clientX:100,clientY:150});
  listeners.pointerdown({pointerId:2,clientX:200,clientY:150});
  listeners.pointermove({pointerId:2,clientX:250,clientY:150});
  assert.ok(zoom>100,'two pointers pinch to zoom');
  listeners.pointercancel({pointerId:1,type:'pointercancel'});
  listeners.pointercancel({pointerId:2,type:'pointercancel'});
  listeners.keydown({key:'Home',preventDefault(){}});assert.equal(zoom,100);
  const finalDraw=polygons;await until(()=>polygons>finalDraw);
});

test('movement animates actual positions, labels real activity, and stops drawing while idle',t=>{
  const globals={window:globalThis.window,ResizeObserver:globalThis.ResizeObserver,requestAnimationFrame:globalThis.requestAnimationFrame};
  t.after(()=>Object.assign(globalThis,globals));
  globalThis.window={devicePixelRatio:1,matchMedia:()=>({matches:false})};
  globalThis.ResizeObserver=class{constructor(callback){this.callback=callback;}observe(){this.callback([{contentRect:{width:320,height:350}}]);}};
  let time=0,queue=[],x,labels=[];
  globalThis.requestAnimationFrame=callback=>{queue.push(callback);return queue.length;};
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}}),measureText:t=>({width:t.length*6}),
    ellipse:(cx)=>{x=cx;},fillText:text=>labels.push(text)},{get:(target,key)=>key in target?target[key]:()=>{}});
  const canvas={getContext:()=>ctx,addEventListener(){},getBoundingClientRect:()=>({left:0,top:0})};
  const map=createMap(canvas,{now:()=>time});
  const w={started:1,worldSize:512,agents:[{id:'ari',name:'Ari',alive:true,x:10,y:10,lastAction:'gathered wood'}]};
  const render=()=>{const callbacks=queue;queue=[];for(const fn of callbacks)fn();};
  map.update(w);render();const start=x;
  assert.ok(labels.includes('gathered wood'));assert.equal(queue.length,0);
  map.update({...w,agents:[{...w.agents[0],x:14,lastAction:'explored (14, 10)'}]});render();
  assert.equal(x,start);time=350;render();const middle=x;
  assert.ok(middle>start);time=700;render();assert.ok(x>middle);assert.equal(queue.length,0);
  assert.equal(w.agents[0].x,10,'animation never changes simulation coordinates');
});

test('zooming in adds terrain detail instead of replacing it with larger regions',t=>{
  const globals={window:globalThis.window,ResizeObserver:globalThis.ResizeObserver,requestAnimationFrame:globalThis.requestAnimationFrame};
  t.after(()=>Object.assign(globalThis,globals));globalThis.window={devicePixelRatio:1};
  globalThis.ResizeObserver=class{constructor(fn){this.fn=fn;}observe(){this.fn([{contentRect:{width:320,height:350}}]);}};
  let queue=[],labels=[];globalThis.requestAnimationFrame=fn=>{queue.push(fn);return queue.length;};
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}}),measureText:t=>({width:t.length*6}),fillText:text=>labels.push(text)}, {get:(t,k)=>k in t?t[k]:()=>{}});
  const map=createMap({getContext:()=>ctx,addEventListener(){}});
  const render=()=>{const jobs=queue;queue=[];for(const fn of jobs)fn();};
  map.update({worldSize:512,agents:[{name:'Ari',alive:true,x:10,y:10}]});render();
  map.overview();render();assert.ok(labels.at(-1).includes('Regional view'));
  map.focus();for(let i=0;i<5;i++)map.zoomIn();render();assert.ok(labels.at(-1).includes('Terrain view'));
});

test('crowded activity labels remain inside the phone viewport and select the correct person',t=>{
  const globals={window:globalThis.window,ResizeObserver:globalThis.ResizeObserver,requestAnimationFrame:globalThis.requestAnimationFrame};
  t.after(()=>Object.assign(globalThis,globals));globalThis.window={devicePixelRatio:1};
  globalThis.ResizeObserver=class{constructor(fn){this.fn=fn;}observe(){this.fn([{contentRect:{width:320,height:350}}]);}};
  let queue=[],rects=[],selected;const events={};
  globalThis.requestAnimationFrame=fn=>{queue.push(fn);return queue.length;};
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}}),measureText:t=>({width:t.length*6}),
    fillRect:(x,y,w,h)=>{if(ctx.fillStyle==='#081c2dee')rects.push({x,y,w,h});}}, {get:(o,k)=>k in o?o[k]:()=>{}});
  const canvas={getContext:()=>ctx,addEventListener:(n,fn)=>{events[n]=fn;},setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0})};
  const agents=['Ari','Morgan','River','Ash','Sage'].map((name,i)=>({id:String(i),name,alive:true,x:10,y:10,lastAction:'gathered wood'}));
  const map=createMap(canvas,{onSelect:a=>{selected=a.id;}});map.update({worldSize:512,agents});
  const jobs=queue;queue=[];jobs.forEach(fn=>fn());assert.equal(rects.length,5);
  for(let i=0;i<rects.length;i++){
    const r=rects[i];assert.ok(r.x>=0&&r.y>=0&&r.x+r.w<=320&&r.y+r.h<=350);
    for(const q of rects.slice(0,i))assert.ok(r.x>=q.x+q.w||q.x>=r.x+r.w||r.y>=q.y+q.h||q.y>=r.y+r.h,'label rectangles do not overlap');
    const event={pointerId:1,clientX:r.x+r.w/2,clientY:r.y+5,type:'pointerup'};
    events.pointerdown(event);events.pointerup(event);assert.equal(selected,String(i));
  }
});
