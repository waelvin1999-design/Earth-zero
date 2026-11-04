import { RAW_RESOURCES } from './world.js';

export class InterventionError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; this.code = 'intervention'; }
}
const fail = message => { throw new InterventionError(message); };
const text = (value, max) => typeof value === 'string' && value.trim() && value.trim().length <= max
  ? value.trim() : fail(`Use nonempty text of at most ${max} characters.`);
const integer = (value, min, max) => Number.isSafeInteger(value) && value >= min && value <= max
  ? value : fail(`Use a whole number between ${min} and ${max}.`);

export function interventionTargets(state, selection) {
  const living = state.agents.filter(a => a.alive);
  const targets = selection === 'all' ? living : living.filter(a => a.id === selection);
  if (!targets.length) fail('Choose a living person or everyone.');
  if (targets.length > 100) fail('Choose one person when the population exceeds 100.');
  return targets;
}

// Validate the complete plan before any mutation. Model prose is never executed.
export function validateIntervention(state, raw, selection) {
  const allowed = interventionTargets(state, selection);
  if (!Array.isArray(raw) || !raw.length || raw.length > 12) fail('A command must contain between 1 and 12 supported changes.');
  let objects = 0;
  return raw.map(op => {
    if (!op || typeof op !== 'object') fail('Invalid world change.');
    const requested = op.targets ?? ['all'];
    if (!Array.isArray(requested) || !requested.length || requested.length > 100) fail('Invalid recipients.');
    const targets = requested.includes('all') ? allowed : requested.map(value => {
      const a = allowed.find(a => a.id === value || a.name.toLowerCase() === String(value).toLowerCase());
      if (!a) fail('A named recipient is outside your selected living people.');
      return a;
    });
    const agentIds = [...new Set(targets.map(a => a.id))];
    const result = { type: op.type, agentIds };
    switch (op.type) {
      case 'gift': {
        result.name = text(op.name, 80);
        result.quantity = integer(op.quantity, 1, 1000000);
        result.category = op.category || 'item';
        if (!['resource','item','food','drink','tool','material','structure','vehicle'].includes(result.category)) fail('Unsupported gift category.');
        if (result.category === 'resource') {
          result.name = result.name.toLowerCase();
          if (!RAW_RESOURCES.includes(result.name)) fail('Choose a known resource or give it as a custom item.');
        }
        result.description = op.description ? text(op.description, 500) : '';
        if (result.category === 'vehicle') {
          if (!['land','water','air'].includes(op.medium)) fail('Choose land, water or air for a vehicle.');
          result.medium = op.medium;
        }
        if (['structure','vehicle'].includes(result.category)) {
          objects += result.quantity * agentIds.length;
          if (objects > 100) fail('Give at most 100 buildings or vehicles per command.');
        }
        break;
      }
      case 'knowledge': case 'goal':
        result.text = text(op.text, op.type === 'goal' ? 120 : 1500);
        break;
      case 'needs': {
        result.values = {};
        if (!op.values || typeof op.values !== 'object') fail('Provide hunger, thirst or energy.');
        for (const [key, value] of Object.entries(op.values)) {
          if (!['hunger','thirst','energy'].includes(key)) fail('Unknown survival need.');
          result.values[key] = integer(value, 0, 100);
        }
        if (!Object.keys(result.values).length) fail('Provide at least one survival need.');
        break;
      }
      case 'move':
        result.x = integer(op.x, 0, state.worldSize - 1);
        result.y = integer(op.y, 0, state.worldSize - 1);
        break;
      default: fail('That change is not supported. Try gifts, knowledge, goals, needs or moving people.');
    }
    return result;
  });
}

export function applyIntervention(state, operations, { requestId, command, id, now, memory, event }) {
  state.giftCatalog ||= [];
  state.interventions ||= [];
  const changes = [];
  for (const op of operations) {
    let item;
    if (op.type === 'gift' && op.category !== 'resource') {
      item = state.giftCatalog.find(g => g.name.toLowerCase() === op.name.toLowerCase() &&
        g.category === op.category && g.medium === op.medium && g.description === op.description);
      if (!item) {
        item = { id: 'gift-' + id(), name: op.name, category: op.category,
          description: op.description, ...(op.medium ? { medium: op.medium } : {}), source: 'observer' };
        state.giftCatalog.push(item);
      }
    }
    for (const agentId of op.agentIds) {
      const a = state.agents.find(a => a.id === agentId);
      let change;
      if (op.type === 'gift') {
        if (['structure','vehicle'].includes(op.category)) {
          const collection = op.category === 'structure' ? state.buildings : state.vehicles;
          for (let i = 0; i < op.quantity; i++) collection.push({ id: id(), projectId: item.id,
            name: item.name, x: a.x, y: a.y, owner: a.id, created: now(), source: 'observer',
            ...(op.medium ? { medium: op.medium } : {}) });
        } else {
          const key = item?.id || op.name;
          a.inventory[key] = Math.min(Number.MAX_SAFE_INTEGER, (a.inventory[key] || 0) + op.quantity);
        }
        change = `${a.name} received ${op.quantity.toLocaleString('en-US')} ${op.name} from the observer`;
      } else if (op.type === 'knowledge') {
        a.observerKnowledge ||= [];
        a.observerKnowledge.push({ at: now(), text: op.text });
        change = `${a.name} received knowledge from the observer: ${op.text}`;
      } else if (op.type === 'goal') {
        a.goal = op.text;
        a.observerGoal = op.text;
        change = `${a.name}'s goal was set by the observer: ${op.text}`;
      } else if (op.type === 'needs') {
        Object.assign(a.needs, op.values);
        change = `${a.name}'s needs were changed by the observer: ${Object.entries(op.values).map(([k,v]) => `${k} ${v}`).join(', ')}`;
      } else if (op.type === 'move') {
        a.x = op.x; a.y = op.y;
        state.explored[`${a.x},${a.y}`] ||= { by: a.id, at: now() };
        change = `${a.name} was moved by the observer to (${a.x}, ${a.y})`;
      }
      memory(a, change);
      changes.push(change);
    }
  }
  const receipt = { requestId, command, at: now(), changes };
  state.interventions.push(receipt);
  event(`Observer changed the world: ${changes.slice(0, 3).join('; ')}${changes.length > 3 ? `; and ${changes.length - 3} more changes` : ''}.`);
  return receipt;
}

export function interventionPrompt(state, command, selection) {
  const people = interventionTargets(state, selection).map(a => ({ id: a.id, name: a.name }));
  return `Translate an observer's direct Earth Zero command into supported world changes.
These changes are applied directly; agents do not need to accept. Return ONLY JSON.
Allowed recipients: ${JSON.stringify(people)}. targets:["all"] means all selected people.
Use exact IDs or names for individual recipients within this selection. Never silently change named recipients.
Known resources: ${RAW_RESOURCES.join(', ')}. Food can be berries or a custom food gift.
World coordinates: integers 0 through ${state.worldSize - 1}.
Return {"operations":[...]} or {"operations":[],"unsupported":"short explanation"} if the command cannot be represented faithfully.
Supported operation shapes:
{"type":"gift","targets":["all"],"name":"wood","quantity":100,"category":"resource"}
Gift category: resource|item|food|drink|tool|material|structure|vehicle. Custom names are allowed.
Optional description explains the gift. Vehicles require medium:land|water|air. At most 100 structures/vehicles total.
For gifts, quantity must be an integer 1..1000000. Default quantity 1 when unspecified.
{"type":"knowledge","targets":["Ari"],"text":"concrete useful knowledge to teach"}
Knowledge is supplied by the observer, never presented as an independently proven discovery.
{"type":"goal","targets":["all"],"text":"goal of at most 120 characters"}
{"type":"needs","targets":["all"],"values":{"hunger":0,"thirst":0,"energy":100}}
Need values are integers 0..100; low hunger/thirst is good, high energy is good.
{"type":"move","targets":["all"],"x":10,"y":10}
At most 12 operations. Do not invent unsupported mechanics, code execution, new people, money systems, immortality or secret access.
Objects use this game's abstract rules; descriptions cannot create new physical capabilities.
Observer command: ${JSON.stringify(command)}`;
}
