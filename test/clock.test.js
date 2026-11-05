import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldClock} from '../clock.js';
import {fixture} from './helpers.js';

test('server and interpolated browser clock advance exactly one day per real minute',async t=>{
  let real=1000000,mono=500;
  const {app}=await fixture(t,{now:()=>real});
  const clock=createWorldClock(()=>mono),before=app.publicState();
  assert.equal(clock.sync(before,1,mono),true);
  const first=clock.read();assert.equal(first.day,1);assert.equal(first.secondsToDay,60);
  real+=60000;mono+=60000;
  assert.equal(clock.read().time-first.time,86400000);
  assert.equal(app.publicState().worldNow-before.worldNow,86400000);
  assert.equal(clock.read().day,2);assert.equal(clock.read().secondsToDay,60);
});

test('delayed or overlapping polls never rewind the display and a new world resets it',()=>{
  let time=0;const c=createWorldClock(()=>time);
  const w={started:100,now:1000,worldNow:10000,timeScale:1440,clock:{anchorWorld:100}};
  c.sync(w,1,0);time=10000;const before=c.read().time;
  assert.equal(c.sync({...w,now:1001,worldNow:11000},3,9000),true);
  assert.ok(c.read().time>=before);
  assert.equal(c.sync({...w,now:1002},2,0),false);
  assert.equal(c.sync({...w,now:999},4,0),false);
  c.sync({...w,started:200,now:1003,worldNow:200,clock:{anchorWorld:200}},5,time);
  assert.equal(c.read().time,200);
});

test('clock uses elapsed monotonic time even if the device calendar jumps',()=>{
  let time=5;const c=createWorldClock(()=>time);
  c.sync({started:0,now:0,worldNow:0,timeScale:1440},1,time);
  const original=Date.now;Date.now=()=>-999999999;
  try{time+=60000;assert.equal(c.read().time,86400000);}finally{Date.now=original;}
});
