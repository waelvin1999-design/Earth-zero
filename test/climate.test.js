import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './helpers.js';
import {climateAt,SEASONS,WORLD_DAY_MS,SEASON_DAYS,TILE_CAPACITY,REGROW_MS,terrainAt,TERRAIN_RESOURCES} from '../world.js';

test('climate cycles through seasons deterministically from the world clock',()=>{
  const origin=0;
  for(let i=0;i<8;i++){
    const c=climateAt(origin+i*SEASON_DAYS*WORLD_DAY_MS,origin);
    assert.equal(c.season,SEASONS[i%4]);
    assert.deepEqual(c,climateAt(origin+i*SEASON_DAYS*WORLD_DAY_MS,origin));
  }
  const kinds=new Set(Array.from({length:200},(_,d)=>climateAt(d*WORLD_DAY_MS,origin).weather));
  assert.ok(kinds.size>=5,'several kinds of weather occur over a long run');
  assert.ok(!Array.from({length:56},(_,d)=>climateAt(d*WORLD_DAY_MS,origin)).some(c=>c.weather==='snow'&&c.season!=='winter'));
});

test('gathering exhausts a tile, the work loop moves on, and the tile regrows',async t=>{
  let time=1000000;
  const {app,get}=await fixture(t,{now:()=>time,env:{GEMINI_API_KEY:''}});
  const a=app.state.agents[0];
  let spot=null;
  for(let y=30;y<200&&!spot;y++)for(let x=30;x<200&&!spot;x++)if(terrainAt(x,y)==='forest')spot={x,y};
  Object.assign(a,{x:spot.x,y:spot.y});
  for(let i=0;i<TILE_CAPACITY;i++)app.act(a,{action:'gather',material:'wood'});
  assert.equal(a.inventory.wood,TILE_CAPACITY);
  app.act(a,{action:'gather',material:'wood'});
  assert.equal(a.inventory.wood,TILE_CAPACITY,'an exhausted tile yields nothing');
  assert.match(a.lastAction,/exhausted/);
  assert.equal(a.activity.kind,'gather');assert.equal(a.activity.material,'wood');
  const live=await (await get('/api/live')).json();
  assert.equal(live.depleted[`${spot.x},${spot.y}`],1);
  assert.ok(live.agents[0].activity,'live view carries the current activity for animation');
  time+=REGROW_MS*TILE_CAPACITY;
  app.act(a,{action:'gather',material:'wood'});
  assert.equal(a.inventory.wood,TILE_CAPACITY+1,'the tile regrew');
  assert.ok(TERRAIN_RESOURCES.forest.includes('wood'));
});

test('harsh weather drains people outside shelter faster when climate is enabled',async t=>{
  let time=1000000;
  const {app}=await fixture(t,{now:()=>time,env:{GEMINI_API_KEY:'',CLIMATE:'true'}});
  // Find a stormy or snowy period from the deterministic forecast.
  let offset=0;
  while(!climateAt(app.state.clockAnchorWorld+offset*WORLD_DAY_MS,app.state.started).exposed)offset++;
  time+=offset*60000;app.advance();
  const exposed=app.state.agents[0],before=exposed.needs.energy;
  time+=30000;app.advance();
  assert.ok(before-exposed.needs.energy>0.04*1.4,'exposed energy loss is faster than calm weather');
  assert.equal(app.publicState().climate.exposed,true);
});
