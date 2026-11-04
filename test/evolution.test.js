import test from 'node:test';
import assert from 'node:assert/strict';
import { founderGenome, inheritGenome, inheritEstate } from '../genetics.js';
import { terrainAt, elevationAt, WORLD_SIZE } from '../world.js';
import { civilizationAction, initializeCivilization } from '../civilization.js';
import { fixture } from './helpers.js';

test('inherited alleles come from each parent without copying acquired memories', () => {
  const a = { traits: { curiosity: 20, sociability: 30, caution: 40, cooperation: 50, persistence: 60 } };
  const b = { traits: { curiosity: 80, sociability: 70, caution: 60, cooperation: 50, persistence: 40 } };
  a.genome = founderGenome(a.traits); b.genome = founderGenome(b.traits);
  a.memories = ['A lifetime of experience'];
  const inherited = inheritGenome(a, b, () => 0.7);
  assert.deepEqual(inherited.genome.curiosity, [20,80]);
  assert.equal(inherited.traits.curiosity, 50);
  assert.equal(inherited.memories, undefined);
  assert.deepEqual(inherited.mutations, []);
});

test('mutations remain bounded and record affected traits', () => {
  const a = { traits: { curiosity: 100 }, genome: founderGenome({ curiosity: 100 }) };
  const sequence = [0.9, 0.01, 1]; let i = 0;
  const result = inheritGenome(a, a, () => sequence[i++ % 3]);
  assert.equal(result.genome.curiosity[0], 100);
  assert.equal(result.mutations.length, 10);
  assert.ok(Object.values(result.traits).every(v => v >= 0 && v <= 100));
});

test('death transfers estate to living descendants without creating or duplicating wealth', () => {
  const parent = { id: 'parent', name: 'Ari', inventory: { wood: 5 }, wallet: { tokens: 7 } };
  const children = [{ id: 'c1', alive: true, parents: ['parent'], inventory: {}, wallet: {} }, { id: 'c2', alive: true, parents: ['parent'], inventory: {}, wallet: {} }];
  const state = { agents: [parent,...children], buildings: [{ owner: 'parent' }], vehicles: [{ owner: 'parent' }] };
  inheritEstate(state, parent, () => {});
  assert.equal(children.reduce((s,a)=>s+a.inventory.wood,0), 5);
  assert.equal(children.reduce((s,a)=>s+a.wallet.tokens,0), 7);
  assert.equal(parent.inventory.wood, 0);
  assert.equal(state.buildings[0].owner, 'c1');
  assert.equal(state.vehicles[0].owner, 'c1');
});

test('birth preserves genealogy, adds genetics, and aging uses world time while needs stay real time', async t => {
  let time = 1000000;
  const { app } = await fixture(t, { now: () => time });
  const [a,b] = app.state.agents;
  a.pregnancy = { other: b.id, due: time };
  app.advance();
  const child = app.state.agents.at(-1);
  assert.deepEqual(child.parents, [a.id,b.id]);
  assert.equal(child.generation, 1);
  assert.equal(child.age, 0);
  assert.equal(Object.keys(child.genome).length, 5);
  time += 60000;
  app.advance();
  assert.ok(Math.abs(child.age - 1/365.25) < 1e-9);
  assert.ok(child.needs.hunger < 40);
});

test('larger deterministic terrain preserves every original tile and exposes multiple biomes', () => {
  const legacy = (x,y) => {
    let h=(x*928371+y*19423+x*y*1277+8173)>>>0;h^=h<<13;h^=h>>>17;h^=h<<5;
    const z=(h>>>0)%100;return z<13?'water':z<39?'forest':z<53?'rock':z<61?'clay':'grass';
  };
  for (let y=0;y<22;y++) for(let x=0;x<22;x++) assert.equal(terrainAt(x,y),legacy(x,y));
  assert.equal(WORLD_SIZE, 512);
  const biomes=new Set();
  for(let y=0;y<WORLD_SIZE;y+=8) for(let x=0;x<WORLD_SIZE;x+=8) {
    biomes.add(terrainAt(x,y)); assert.equal(terrainAt(x,y),terrainAt(x,y));
    assert.ok(elevationAt(x,y)>=0 && elevationAt(x,y)<=1);
  }
  assert.ok(biomes.size>=6);
});

function civilization() {
  const state = { agents: [
    {id:'a',name:'Ari',alive:true,age:20,x:10,y:10,traits:{persistence:100},inventory:{wood:100,fiber:100,stone:100}},
    {id:'b',name:'Morgan',alive:true,age:20,x:10,y:10,traits:{persistence:50},inventory:{wood:0,fiber:50,stone:0}}
  ], discoveries: [], worldSize:512 };
  initializeCivilization(state);
  let serial=0;
  const services={id:()=>`id${++serial}`,now:()=>1000,memory:()=>{},event:()=>{}};
  const act=(agent,choice)=>civilizationAction(state,agent,choice,services);
  return {state,a:state.agents[0],b:state.agents[1],act};
}

test('arbitrary inventions require supplies, repeatable trials and fabrication without a fixed technology tree', () => {
  const {state,a,act}=civilization();
  act(a,{action:'invent',name:'Resonant moss loom',principle:'An unfamiliar arrangement of tensioned fibers',materials:['wood','fiber'],category:'tool'});
  const p=state.inventions[0];
  assert.equal(p.status,'proposed');
  assert.equal(a.inventory[p.id],undefined);
  assert.match(act(a,{action:'build',projectId:p.id}),/tested design/);
  // Probability increases with each attempt; a test fixture supplies deterministic luck.
  const random=Math.random;
  try {
    Math.random=()=>0;
    act(a,{action:'test',projectId:p.id,method:'Repeated loading'});
    assert.equal(p.status,'proposed');
    act(a,{action:'test',projectId:p.id});
  } finally { Math.random=random; }
  assert.equal(p.status,'tested');
  assert.equal(a.inventory.wood,98);
  assert.match(state.discoveries[0].finding,/abstract simulation/);
  act(a,{action:'build',projectId:p.id});
  assert.equal(a.inventory[p.id],1);
  assert.equal(a.inventory.wood,97);
  a.inventory.wood=0;
  assert.match(act(a,{action:'build',projectId:p.id}),/lacked materials/);
  assert.equal(a.inventory[p.id],1);
});

test('aircraft proposals cannot skip component discovery or claim success themselves', () => {
  const {state,a,act}=civilization();
  act(a,{action:'invent',name:'Impossible airplane',principle:'Fly with a single rock',materials:['stone'],category:'vehicle',medium:'air',success:true});
  const p=state.inventions[0];
  const random=Math.random;try{Math.random=()=>0;for(let i=0;i<3;i++)act(a,{action:'test',projectId:p.id,success:true});}finally{Math.random=random;}
  assert.equal(p.status,'proposed');
  assert.ok(p.trials.every(t=>!t.success));
  assert.equal(state.vehicles.length,0);
});

test('boats and aircraft can emerge from tested resource-backed designs and support travel', () => {
  const {state,a,act}=civilization();
  const random=Math.random;
  try {
    Math.random=()=>0;
    const design=(name,materials,category='tool',medium='land')=>{
      act(a,{action:'invent',name,principle:'A reproducible assembly',materials,category,medium});
      const p=state.inventions.at(-1);
      for(let i=0;i<2;i++)act(a,{action:'test',projectId:p.id});
      assert.equal(p.status,'tested');
      return p;
    };
    const boat=design('A river craft',[{item:'wood',quantity:4}],'vehicle','water');
    act(a,{action:'build',projectId:boat.id});
    assert.equal(state.vehicles[0].medium,'water');
    const p1=design('Shaped lifting surface',['wood','fiber']);
    const p2=design('Rotating drive',['stone','fiber']);
    a.inventory[p1.id]=20;a.inventory[p2.id]=20;
    const plane=design('Experimental flying machine',[{item:p1.id,quantity:4},{item:p2.id,quantity:4}],'vehicle','air');
    act(a,{action:'build',projectId:plane.id});
    const v=state.vehicles.at(-1);
    assert.equal(v.medium,'air');
    const before=a.x;act(a,{action:'travel',vehicleId:v.id,dx:1,dy:0});
    assert.equal(a.x,before+6);
  } finally {Math.random=random;}
});

test('trade is voluntary, requires stock and proximity, and conserves materials', () => {
  const {state,a,b,act}=civilization();
  act(a,{action:'offer_trade',target:b.id,give:[{item:'wood',quantity:3}],receive:[{item:'fiber',quantity:2}]});
  const offer=state.tradeOffers[0];
  assert.equal(a.inventory.wood,100,'offer does not force exchange');
  assert.match(act(a,{action:'accept_trade',offerId:offer.id}),/needed/);
  b.x=100;assert.match(act(b,{action:'accept_trade',offerId:offer.id}),/nearby/);b.x=10;
  act(b,{action:'accept_trade',offerId:offer.id});
  assert.equal(a.inventory.wood,97);assert.equal(b.inventory.wood,3);
  assert.equal(a.inventory.fiber,102);assert.equal(b.inventory.fiber,48);
  act(b,{action:'accept_trade',offerId:offer.id});
  assert.equal(a.inventory.wood,97,'an offer cannot be accepted twice');
  assert.equal(state.trades.length,1);
});

test('institutions require independent membership; accounting tokens do not create resources', () => {
  const {state,a,b,act}=civilization();
  act(a,{action:'found_institution',name:'River notes',kind:'currency',rules:'Voluntary exchange'});
  const i=state.institutions[0];
  const stock=JSON.stringify(a.inventory);
  assert.deepEqual(i.members,['a']);
  assert.match(act(a,{action:'issue_currency',institutionId:i.id,target:'b',amount:5}),/consenting member/);
  act(b,{action:'join_institution',institutionId:i.id});
  act(a,{action:'issue_currency',institutionId:i.id,target:'b',amount:5});
  assert.equal(b.wallet[i.id],5);
  assert.equal(JSON.stringify(a.inventory),stock);
  act(a,{action:'offer_trade',target:b.id,give:['wood'],receive:['fiber'],currency:i.id,price:2});
  act(b,{action:'accept_trade',offerId:state.tradeOffers[0].id});
  assert.equal(b.wallet[i.id],3);assert.equal(a.wallet[i.id],2);
});
