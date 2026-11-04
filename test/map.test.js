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
