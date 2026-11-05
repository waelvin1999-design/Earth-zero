import { RAW_RESOURCES, TERRAIN_RESOURCES, terrainAt } from './world.js';

export const CIVILIZATION_ACTIONS = ['invent','test','build','offer_trade','accept_trade','found_institution','join_institution','issue_currency','travel'];
const clean = (v, n = 200) => String(v || '').trim().slice(0, n);
const count = n => Number.isFinite(n) ? Math.max(1, Math.min(100, Math.floor(n))) : 1;
const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const has = (a, items) => Object.entries(items).every(([k, n]) => (a.inventory[k] || 0) >= n);
const consume = (a, items) => { for (const [k, n] of Object.entries(items)) a.inventory[k] -= n; };
const sameMaterials = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
export function initializeCivilization(state) {
  for (const key of ['inventions','buildings','vehicles','tradeOffers','trades','institutions']) state[key] ||= [];
  for (const a of state.agents) { a.knowledge ||= []; a.wallet ||= {}; }
}

export function civilizationContext(state, agent) {
  return {
    knowledge: state.inventions.filter(p => agent.knowledge.includes(p.id)).slice(-12).map(p => ({ ...p, trials: p.trials.slice(-4) })),
    nearbyBuildings: state.buildings.filter(b => distance(agent, b) <= 8),
    vehicles: state.vehicles.filter(v => v.owner === agent.id),
    offers: state.tradeOffers.filter(o => o.status === 'open' && (o.to === agent.id || o.from === agent.id)).slice(-12),
    institutions: state.institutions.slice(-15).map(i => ({ ...i, members: i.members.map(id => state.agents.find(a => a.id === id)?.name) })),
    wallet: agent.wallet,
    items: (state.giftCatalog || []).filter(g => agent.inventory[g.id] > 0 ||
      [...state.buildings, ...state.vehicles].some(b => b.projectId === g.id && b.owner === agent.id)).slice(-25)
      .map(g=>({id:g.id,name:g.name,category:g.category,medium:g.medium,power:g.power}))
  };
}

// Open-ended designs have no prewritten technology tree. Tests establish only
// repeatable results in this game's abstract engineering model, not real physics.
export function civilizationAction(state, a, c, { id, now, memory, event }) {
  const known = projectId => state.inventions.find(p => p.id === projectId && a.knowledge.includes(p.id));
  const materialList = raw => {
    const items = {};
    if (!Array.isArray(raw)) return items;
    for (const entry of raw.slice(0, 8)) {
      const name = clean(typeof entry === 'string' ? entry : entry?.item, 80);
      if (RAW_RESOURCES.includes(name) || state.inventions.some(p => p.id === name && p.status === 'tested') ||
          state.giftCatalog?.some(g => g.id === name && !['structure','vehicle'].includes(g.category))) {
        items[name] = (items[name] || 0) + count(typeof entry === 'object' ? entry.quantity : 1);
      }
    }
    return items;
  };
  const fail = text => text;
  switch (c.action) {
    case 'invent': {
      const name = clean(c.name, 80), principle = clean(c.principle, 500);
      const materials = materialList(c.materials);
      if (!name || !principle || !Object.keys(materials).length) return fail('needed a name, a principle and known materials for a design');
      const duplicate = state.inventions.find(p => p.creator === a.id && p.name.toLowerCase() === name.toLowerCase() && sameMaterials(p.materials, materials));
      if (duplicate) return `reconsidered the design of ${duplicate.name}`;
      if (state.inventions.filter(p => p.creator === a.id && p.status === 'proposed').length >= 10) return 'needed to test existing ideas before proposing more';
      const category = ['tool','material','structure','vehicle','idea','weapon','armor'].includes(c.category) ? c.category : 'tool';
      const project = { id: id(), creator: a.id, name, principle, description: clean(c.description, 500), category,
        medium: category === 'vehicle' && ['land','water','air'].includes(c.medium) ? c.medium : 'land',
        materials, purpose:clean(c.purpose,60).toLowerCase()||'other', status: 'proposed', trials: [], created: now() };
      state.inventions.push(project);
      a.knowledge.push(project.id);
      memory(a, `I designed ${name}. It is an untested idea: ${principle}`);
      event(`${a.name} proposed ${name}. It still needs testing.`);
      return `designed an untested ${name}`;
    }
    case 'test': {
      const project = known(c.projectId);
      if (!project) return 'did not know that design';
      if (!has(a, project.materials)) return `lacked materials to test ${project.name}`;
      consume(a, project.materials);
      // Inputs and labor, not the model's claimed success, determine test results.
      const composites = Object.keys(project.materials).filter(k => !RAW_RESOURCES.includes(k)).length;
      const units = Object.values(project.materials).reduce((s, n) => s + n, 0);
      const complexity = project.category === 'vehicle' ? (project.medium === 'air' ? 8 : project.medium === 'water' ? 4 : 3) : project.category === 'structure' ? 3 : 1;
      const craftsmanship = Math.min(0.9, 0.35 + project.trials.length * 0.12 + (a.traits.persistence || 50) / 500);
      const feasible = units >= complexity && (project.medium !== 'air' || composites >= 2);
      const success = feasible && Math.random() < craftsmanship;
      const observation = !feasible ? 'The prototype lacked sufficient components for this level of complexity.'
        : success ? 'The assembly held together during an abstract functional trial.' : 'The prototype failed under trial; the design needs another iteration.';
      project.trials.push({ at: now(), tester: a.id, success, observation, method: clean(c.method, 300) });
      if (project.trials.filter(t => t.success).length >= 2 && project.status !== 'tested') {
        project.status = 'tested';
        state.discoveries.push({ agent: a.name, finding: `${project.name}: repeatable prototype trials (abstract simulation)`, at: now(), projectId: project.id });
        event(`${a.name} demonstrated a repeatable prototype: ${project.name}.`);
      }
      memory(a, `${project.name} trial: ${observation}`);
      return `tested ${project.name}: ${observation}`;
    }
    case 'build': {
      const project = known(c.projectId);
      if (!project || project.status !== 'tested') return 'needed a tested design before building';
      if (!has(a, project.materials)) return `lacked materials to build ${project.name}`;
      consume(a, project.materials);
      if (project.category === 'structure') {
        const building = { id: id(), projectId: project.id, name: project.name, x: a.x, y: a.y, owner: a.id, created: now(),
          purpose:project.purpose||'other',capacity:Math.max(1,Math.min(8,Math.floor(Object.values(project.materials).reduce((s,n)=>s+n,0)/2))) };
        state.buildings.push(building);
        if(building.purpose==='shelter')a.homeId=building.id;
      } else if (project.category === 'vehicle') {
        state.vehicles.push({ id: id(), projectId: project.id, name: project.name, medium: project.medium, x: a.x, y: a.y, owner: a.id });
      } else a.inventory[project.id] = (a.inventory[project.id] || 0) + 1;
      event(`${a.name} built ${project.name}.`);
      return `built ${project.name}`;
    }
    case 'offer_trade': {
      const target = state.agents.find(b => b.alive && b.age >= 18 && b.id !== a.id && (b.id === c.target || b.name === c.target));
      const give = materialList(c.give), receive = materialList(c.receive);
      if (!target || !Object.keys(give).length || !Object.keys(receive).length || !has(a, give)) return 'could not offer that trade';
      if (state.tradeOffers.filter(o => o.status === 'open' && o.from === a.id).length >= 5) return 'waited for responses to existing trade offers';
      const currency = state.institutions.find(i => i.id === c.currency && i.kind === 'currency');
      const payment = currency ? Math.max(0, Math.min(1000, Math.floor(Number(c.price) || 0))) : 0;
      const offer = { id: id(), from: a.id, to: target.id, give, receive, currency: currency?.id || null, price: payment, status: 'open', created: now() };
      state.tradeOffers.push(offer);
      memory(target, `${a.name} offered trade ${offer.id}: ${JSON.stringify(give)} for ${JSON.stringify(receive)}${payment ? ` plus ${payment} ${currency.name}` : ''}.`);
      return `offered a voluntary trade to ${target.name}`;
    }
    case 'accept_trade': {
      const offer = state.tradeOffers.find(o => o.id === c.offerId && o.to === a.id && o.status === 'open');
      const seller = state.agents.find(b => b.id === offer?.from && b.alive);
      if (!offer || !seller || distance(a, seller) > 4) return 'needed a nearby living partner and an open trade offer';
      if (!has(seller, offer.give) || !has(a, offer.receive) || (offer.price && (a.wallet[offer.currency] || 0) < offer.price)) return 'could not afford that trade';
      consume(seller, offer.give); consume(a, offer.receive);
      for (const [k, n] of Object.entries(offer.give)) a.inventory[k] = (a.inventory[k] || 0) + n;
      for (const [k, n] of Object.entries(offer.receive)) seller.inventory[k] = (seller.inventory[k] || 0) + n;
      if (offer.price) { a.wallet[offer.currency] -= offer.price; seller.wallet[offer.currency] = (seller.wallet[offer.currency] || 0) + offer.price; }
      offer.status = 'accepted';
      state.trades.push({ ...offer, at: now() });
      memory(a, `I accepted trade ${offer.id} with ${seller.name}.`);
      memory(seller, `${a.name} accepted my trade ${offer.id}.`);
      event(`${a.name} and ${seller.name} completed a voluntary trade.`);
      return `traded with ${seller.name}`;
    }
    case 'found_institution': {
      const name = clean(c.name, 80), rules = clean(c.rules, 600);
      if (!name || !rules) return 'needed a name and rules for an institution';
      if (state.institutions.filter(i => i.founder === a.id).length >= 3) return 'focused on existing institutions';
      const institution = { id: id(), name, rules, kind: c.kind === 'currency' ? 'currency' : 'association', founder: a.id, members: [a.id], issued: 0, created: now() };
      state.institutions.push(institution);
      event(`${a.name} proposed ${name}, a voluntary ${institution.kind}.`);
      return `founded ${name}; others must independently choose to join`;
    }
    case 'join_institution': {
      const institution = state.institutions.find(i => i.id === c.institutionId);
      if (!institution) return 'could not find that institution';
      if (!institution.members.includes(a.id)) institution.members.push(a.id);
      return `voluntarily joined ${institution.name}`;
    }
    case 'issue_currency': {
      const institution = state.institutions.find(i => i.id === c.institutionId && i.kind === 'currency' && i.founder === a.id);
      const recipient = state.agents.find(b => b.alive && b.id === c.target);
      if (!institution || !recipient || !institution.members.includes(recipient.id)) return 'could not issue currency without a consenting member';
      const amount = Math.min(count(c.amount), Math.max(0, 10000 - institution.issued));
      recipient.wallet[institution.id] = (recipient.wallet[institution.id] || 0) + amount;
      institution.issued += amount;
      memory(recipient, `${institution.name} issued ${amount} accounting units to me. These are social tokens, not physical resources.`);
      return `issued ${amount} ${institution.name} accounting units`;
    }
    case 'travel': {
      const vehicle = state.vehicles.find(v => v.id === c.vehicleId && v.owner === a.id && distance(a, v) <= 1);
      if (!vehicle) return 'needed an owned nearby vehicle';
      const dx = Math.max(-1, Math.min(1, Math.round(Number(c.dx) || 0)));
      const dy = Math.max(-1, Math.min(1, Math.round(Number(c.dy) || 0)));
      const speed = vehicle.medium === 'air' ? 6 : vehicle.medium === 'water' ? 3 : 2;
      for (let i = 0; i < speed; i++) {
        const x = Math.max(0, Math.min(state.worldSize - 1, a.x + dx)), y = Math.max(0, Math.min(state.worldSize - 1, a.y + dy));
        const water = terrainAt(x, y) === 'water';
        if ((vehicle.medium === 'water' && !water) || (vehicle.medium === 'land' && water)) break;
        a.x = x; a.y = y;
      }
      vehicle.x = a.x; vehicle.y = a.y;
      return `traveled in ${vehicle.name} to (${a.x}, ${a.y})`;
    }
    default: return null;
  }
}

export const INVENTION_PROMPT = `
You can propose any invention, including unfamiliar ideas; there is no assigned technology tree.
An idea is not a proven discovery. Iterate through resource-backed tests and fabrication.
Additional actions (all IDs refer to your context):
invent: name, principle, description, category:tool|material|structure|vehicle|idea|weapon|armor,
  optional purpose:shelter|storage|workshop|other for structures,
  medium:land|water|air for vehicles, materials:[{item:resource-or-tested-project-id,quantity:integer}].
test: projectId, method. Each test consumes the design's materials; two successful trials verify it.
build: projectId. Consumes materials; creates an item, building, or vehicle only from a tested design.
Aircraft need at least two tested component types and eight input units; boats four units.
The engineering model is abstract. Do not claim real scientific proof or impossible capabilities.
offer_trade: target, give:[{item,quantity}], receive:[{item,quantity}], optional currency:id, price:number.
accept_trade: offerId. The recipient must choose independently; partners must be nearby and able to afford it.
found_institution: name, rules, kind:association|currency. No one else joins automatically.
join_institution: institutionId. issue_currency: institutionId, target:member-id, amount (max100).
Currency is voluntary accounting, never a source of physical materials.
travel: vehicleId, dx, dy. Owned tested vehicles move faster over their supported terrain.
You can pass design knowledge to someone nearby by talking to them.
`;
