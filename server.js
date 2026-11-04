
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const DATA = process.env.DATA_FILE || path.join(ROOT, 'earth-zero-data.json');
const KEY = process.env.GEMINI_API_KEY || '';
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const SPEED = 1440;
const SIZE = 22;
const names = ['Ari', 'Morgan', 'River', 'Ash', 'Sage'];
const resources = ['wood', 'stone', 'water', 'clay', 'fiber', 'berries', 'sand'];
const rand = n => Math.floor(Math.random() * n);
const limit = (n, a = 0, b = 100) => Math.max(a, Math.min(b, n));
const id = () => crypto.randomUUID().slice(0, 8);

function terrain(x, y) {
  let h = (x * 928371 + y * 19423 + x * y * 1277 + 8173) >>> 0;
  h ^= h << 13;
  h ^= h >>> 17;
  h ^= h << 5;
  const z = (h >>> 0) % 100;
  return z < 13 ? 'water' : z < 39 ? 'forest' :
    z < 53 ? 'rock' : z < 61 ? 'clay' : 'grass';
}

function createPerson(name, age = 20, parents = []) {
  return {
    id: id(), name, age, parents, created: Date.now(),
    x: 8 + rand(6), y: 8 + rand(6),
    traits: {
      curiosity: 20 + rand(61),
      sociability: 20 + rand(61),
      caution: 20 + rand(61),
      cooperation: 20 + rand(61),
      persistence: 20 + rand(61)
    },
    identity: 'I am discovering who I am.',
    opinions: {}, memories: [], relationships: {},
    needs: { hunger: 10 + rand(25), thirst: 10 + rand(20), energy: 85 },
    inventory: Object.fromEntries(resources.map(r => [r, 0])),
    goal: 'explore the world',
    lastAction: 'Looking around',
    lastThought: 'What is this place?',
    lastDecision: 0, alive: true,
    pregnancy: null, reproductionIntent: null,
    discoveries: [], colony: null
  };
}

function fresh() {
  const now = Date.now();
  return {
    version: 4, started: now, lastTick: now,
    clockAnchorReal: now, clockAnchorWorld: now,
    clockSpeed: SPEED,
    agents: names.map(n => createPerson(n)),
    events: [{ at: now, text: 'Five people awaken in a new world.' }],
    discoveries: [], colonies: [], conversations: {}, nextAgent: 0
  };
}

let state;
try {
  state = JSON.parse(fs.readFileSync(DATA, 'utf8'));
} catch {
  state = fresh();
}
if (!Array.isArray(state.agents)) state = fresh();
state.events ||= [];
state.discoveries ||= [];
state.colonies ||= [];
state.conversations ||= {};
state.nextAgent ||= 0;

if (!Number.isFinite(state.clockAnchorReal)) {
  state.clockAnchorReal = Date.now();
  state.clockAnchorWorld = Date.now();
}
state.clockSpeed = SPEED;

// Start a new generation only when everybody has died.
if (state.agents.length && state.agents.every(a => !a.alive)) {
  state = fresh();
  state.events.unshift({
    at: Date.now(),
    text: 'A new generation begins after the previous population died.'
  });
}

let busy = false;
let lastSave = 0;

function save() {
  try {
    fs.mkdirSync(path.dirname(DATA), { recursive: true });
    fs.writeFileSync(DATA + '.tmp', JSON.stringify(state));
    fs.renameSync(DATA + '.tmp', DATA);
    lastSave = Date.now();
  } catch (e) {
    console.error('Save error:', e.message);
  }
}

function event(text) {
  state.events.unshift({ at: Date.now(), text });
  state.events = state.events.slice(0, 150);
}

function memory(a, text) {
  a.memories ||= [];
  a.memories.push({ at: Date.now(), text });
  a.memories = a.memories.slice(-45);
}

function near(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= 4;
}

function worldNow() {
  return state.clockAnchorWorld +
    (Date.now() - state.clockAnchorReal) * SPEED;
}

function advance() {
  const now = Date.now();
  // Survival stays at real-time speed.
  const minutes = limit((now - (state.lastTick || now)) / 60000, 0, 10);
  state.lastTick = now;

  for (const a of [...state.agents]) {
    if (!a.alive) continue;

    a.needs ||= { hunger: 20, thirst: 20, energy: 85 };
    a.needs.hunger = limit(a.needs.hunger + minutes * 0.16);
    a.needs.thirst = limit(a.needs.thirst + minutes * 0.23);
    a.needs.energy = limit(a.needs.energy - minutes * 0.08);

    if (a.pregnancy && now >= a.pregnancy.due) {
      const other = state.agents.find(p => p.id === a.pregnancy.other);
      const baby = createPerson(
        'Child-' + (state.agents.length + 1),
        0,
        [a.id, other?.id].filter(Boolean)
      );
      baby.x = a.x;
      baby.y = a.y;
      baby.identity = 'I am new to this world.';

      for (const t of Object.keys(baby.traits)) {
        baby.traits[t] = limit(Math.round(
          ((a.traits[t] || 50) + (other?.traits[t] || 50)) / 2
          + rand(21) - 10
        ));
      }

      state.agents.push(baby);
      memory(a, `My child ${baby.name} was born.`);
      if (other) memory(other, `My child ${baby.name} was born.`);
      event(`${baby.name} was born.`);
      a.pregnancy = null;
    }

    if (a.needs.hunger >= 100 || a.needs.thirst >= 100) {
      a.alive = false;
      event(`${a.name} died from unmet survival needs.`);
    }
  }
  if (now - lastSave > 12000) save();
}

async function gemini(prompt) {
  if (!KEY) throw Error('GEMINI_API_KEY is missing');

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`;

  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': KEY
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.85,
          responseMimeType: 'application/json'
        }
      }),
      signal: AbortSignal.timeout(30000)
    });

    if (response.ok) {
      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts
        ?.map(p => p.text || '').join('');
      if (!text) throw Error('Gemini returned no response');
      return JSON.parse(text);
    }

    const detail = (await response.text()).slice(0, 300);
    if ([429, 503].includes(response.status) && attempt === 0) {
      await new Promise(resolve => setTimeout(resolve, 2000));
      continue;
    }
    throw Error(`Gemini ${response.status}: ${detail}`);
  }
}

function act(a, c) {
  const action = String(c.action || 'observe').toLowerCase();
  const target = state.agents.find(b =>
    b.alive && b.id !== a.id &&
    (b.id === c.target ||
      b.name.toLowerCase() === String(c.target || '').toLowerCase())
  );

  if (c.reason) a.lastThought = String(c.reason).slice(0, 250);
  if (c.goal) a.goal = String(c.goal).slice(0, 120);
  if (typeof c.identity === 'string') a.identity = c.identity.slice(0, 200);
  if (c.opinion?.subject && c.opinion?.view) {
    a.opinions ||= {};
    a.opinions[String(c.opinion.subject).slice(0, 60)] =
      String(c.opinion.view).slice(0, 200);
  }

  let detail = 'observed the surroundings';

  switch (action) {
    case 'move':
    case 'explore':
      a.x = limit(a.x + (Number(c.dx) || rand(3) - 1), 0, SIZE - 1);
      a.y = limit(a.y + (Number(c.dy) || rand(3) - 1), 0, SIZE - 1);
      a.x = Math.round(a.x);
      a.y = Math.round(a.y);
      detail = `explored (${a.x}, ${a.y})`;
      break;

    case 'gather': {
      const type = String(c.material || 'wood').toLowerCase();
      const available = {
        forest: ['wood', 'fiber', 'berries'],
        rock: ['stone', 'sand'],
        clay: ['clay', 'water'],
        grass: ['fiber', 'berries', 'stone'],
        water: ['water', 'sand']
      }[terrain(a.x, a.y)];

      if (available.includes(type)) {
        a.inventory[type] = (a.inventory[type] || 0) + 1;
        detail = `gathered ${type}`;
      } else detail = `could not find ${type}`;
      break;
    }

    case 'eat':
      if (a.inventory.berries > 0) {
        a.inventory.berries--;
        a.needs.hunger = limit(a.needs.hunger - 45);
        detail = 'ate berries';
      } else detail = 'searched for food';
      break;

    case 'drink':
      if (a.inventory.water > 0 || terrain(a.x, a.y) === 'water') {
        if (a.inventory.water > 0) a.inventory.water--;
        a.needs.thirst = limit(a.needs.thirst - 55);
        detail = 'drank water';
      } else detail = 'searched for water';
      break;

    case 'rest':
      a.needs.energy = limit(a.needs.energy + 30);
      detail = 'rested';
      break;

    case 'talk':
      if (target && near(a, target)) {
        const message = String(c.message || 'Hello').slice(0, 220);
        memory(a, `I told ${target.name}: ${message}`);
        memory(target, `${a.name} told me: ${message}`);
        a.relationships ||= {};
        target.relationships ||= {};
        a.relationships[target.id] =
          limit((a.relationships[target.id] || 50) + 1);
        target.relationships[a.id] =
          limit((target.relationships[a.id] || 50) + 1);
        detail = `talked to ${target.name}: "${message}"`;
      } else detail = 'looked for someone to talk to';
      break;

    case 'experiment': {
      const inputs = Array.isArray(c.materials)
        ? c.materials.map(v => String(v).toLowerCase()).slice(0, 3)
        : [];
      const counts = {};
      for (const m of inputs) counts[m] = (counts[m] || 0) + 1;
      const valid = inputs.length >= 2 &&
        Object.entries(counts).every(([m, n]) =>
          resources.includes(m) && (a.inventory[m] || 0) >= n
        );

      if (valid) {
        const pair = [...inputs].sort().join('+');
        const known = {
          'clay+water': 'moldable wet clay',
          'fiber+wood': 'a rough binding',
          'stone+wood': 'a weighted wooden implement',
          'sand+water': 'wet sand',
          'fiber+fiber': 'twisted fibers',
          'stone+stone': 'stone edges'
        };
        const finding = known[pair] ||
          `an unremarkable mixture of ${inputs.join(' and ')}`;

        a.discoveries ||= [];
        if (!a.discoveries.includes(finding)) {
          a.discoveries.push(finding);
          state.discoveries.push({
            agent: a.name, finding, at: Date.now()
          });
          event(`${a.name} discovered ${finding}.`);
        }
        detail = `experimented with ${inputs.join(' and ')}`;
      } else detail = 'lacked materials for an experiment';
      break;
    }

    case 'settle': {
      if (!a.colony) {
        let colony = state.colonies.find(p =>
          Math.abs(p.x - a.x) + Math.abs(p.y - a.y) < 3
        );
        if (!colony) {
          colony = {
            id: id(),
            name: String(c.name || `${a.name}'s settlement`).slice(0, 50),
            x: a.x, y: a.y, founder: a.id, created: Date.now()
          };
          state.colonies.push(colony);
          event(`${a.name} founded ${colony.name}.`);
        }
        a.colony = colony.id;
        detail = `joined ${colony.name}`;
      }
      break;
    }

    case 'reproduce':
      if (target && a.age >= 18 && target.age >= 18 &&
          near(a, target) && !a.pregnancy && !target.pregnancy) {
        a.reproductionIntent = { target: target.id, at: Date.now() };

        if (target.reproductionIntent?.target === a.id &&
            Date.now() - target.reproductionIntent.at < 3600000) {
          const carrier = [a, target].sort((x, y) =>
            x.id.localeCompare(y.id))[0];
          carrier.pregnancy = {
            other: carrier.id === a.id ? target.id : a.id,
            due: Date.now() + 60000
          };
          a.reproductionIntent = null;
          target.reproductionIntent = null;
          event(`${a.name} and ${target.name} chose to have a child.`);
          detail = `started a family with ${target.name}`;
        } else detail = `expressed interest in ${target.name}`;
      }
      break;
  }

  a.lastAction = detail;
  memory(a, detail);
  if (action !== 'rest') a.needs.energy = limit(a.needs.energy - 3);
  if (Math.random() < 0.13) event(`${a.name} ${detail}.`);
}

function decisionPrompt(a) {
  const others = state.agents.filter(b => b.alive && b.id !== a.id)
    .map(b => ({
      id: b.id, name: b.name,
      distance: Math.abs(b.x - a.x) + Math.abs(b.y - a.y),
      relationship: a.relationships?.[b.id] || 50
    }));

  return `You are ${a.name}, an autonomous simulated individual in Earth Zero.
Speak English. Choose your own actions based on your personality, needs,
memories, and relationships. No assigned profession or predetermined story.
You may explore, gather, experiment, talk, settle, or reproduce.
You cannot invent physical outcomes. Do not claim consciousness.
World clock: one real minute equals 24 simulated hours.
Survival needs are balanced to real time.
Your state:
${JSON.stringify({
  name: a.name, age: a.age, identity: a.identity,
  traits: a.traits, needs: a.needs, inventory: a.inventory,
  position: [a.x, a.y], terrain: terrain(a.x, a.y),
  goal: a.goal, memories: (a.memories || []).slice(-12),
  opinions: a.opinions, discoveries: a.discoveries, others
})}
Return ONLY JSON with:
action: observe|explore|move|gather|eat|drink|rest|talk|experiment|settle|reproduce
reason: string
goal: string
Optional: identity, opinion:{subject,view}, target, message,
material, materials, dx, dy, name.
Experiments require two available materials.
Reproduction requires mutual independent choices by nearby adults.`;
}

async function decide() {
  if (busy || !KEY) return;
  busy = true;
  try {
    const adults = state.agents.filter(a => a.alive && a.age >= 18);
    if (!adults.length) return;

    const a = adults[state.nextAgent++ % adults.length];
    if (Date.now() - a.lastDecision < 15000) return;

    a.lastDecision = Date.now();
    const choice = await gemini(decisionPrompt(a));
    act(a, choice);
    save();
  } catch (e) {
    console.error('Decision error:', e.message);
  } finally {
    busy = false;
  }
}

function publicAgent(a) {
  return { ...a, memories: (a.memories || []).slice(-20) };
}

function publicState() {
  return {
    started: state.started,
    now: Date.now(),
    worldNow: worldNow(),
    timeScale: SPEED,
    agents: state.agents.map(publicAgent),
    events: state.events.slice(0, 40),
    discoveries: state.discoveries.slice(-30),
    colonies: state.colonies,
    worldSize: SIZE,
    modelReady: !!KEY,
    model: KEY ? MODEL : null,
    simulation: '24 simulated hours per real minute. Survival is real-time. Pregnancy is 60 real seconds.',
    tiles: Array.from({ length: SIZE }, (_, y) =>
      Array.from({ length: SIZE }, (_, x) => terrain(x, y)))
  };
}

function json(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let text = '';
    req.on('data', chunk => {
      text += chunk;
      if (text.length > 16000) {
        reject(Error('Request too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try { resolve(JSON.parse(text || '{}')); }
      catch { reject(Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

async function chatWithAgent(agent, message) {
  const history = (state.conversations[agent.id] || []).slice(-14);
  const prompt = `You are ${agent.name}, a simulated individual in Earth Zero.
Speak naturally in English with your own evolving perspective.
You may disagree with the observer. Do not fabricate world events.
Do not claim consciousness.
Your state:
${JSON.stringify({
  identity: agent.identity, traits: agent.traits,
  needs: agent.needs, goal: agent.goal,
  memories: (agent.memories || []).slice(-15),
  opinions: agent.opinions, discoveries: agent.discoveries,
  relationships: agent.relationships
})}
Recent conversation: ${JSON.stringify(history)}
Observer says: ${JSON.stringify(message)}
Return ONLY JSON with reply:string, reflection:string,
optional identity:string, optional opinion:{subject:string,view:string}.`;

  const result = await gemini(prompt);
  const reply = String(result.reply || 'I am thinking.').slice(0, 1400);

  state.conversations[agent.id] = [
    ...history,
    { role: 'user', content: message },
    { role: 'assistant', content: reply }
  ].slice(-16);

  memory(agent, `Observer: ${message.slice(0, 200)}. I replied: ${reply.slice(0, 200)}. ${String(result.reflection || '').slice(0, 150)}`);

  if (typeof result.identity === 'string') {
    agent.identity = result.identity.slice(0, 200);
  }
  if (result.opinion?.subject && result.opinion?.view) {
    agent.opinions ||= {};
    agent.opinions[String(result.opinion.subject).slice(0, 60)] =
      String(result.opinion.view).slice(0, 200);
  }

  save();
  return { reply, agent: publicAgent(agent) };
}

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png'
};
const allowed = new Set([
  'index.html', 'icon.svg', 'manifest.json',
  'sw.js', 'style.css', 'app.js'
]);

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');

    if (url.pathname === '/api/state' && req.method === 'GET') {
      advance();
      return json(res, 200, publicState());
    }

    if (url.pathname === '/api/history' && req.method === 'GET') {
      const agentId = url.searchParams.get('agentId');
      return json(res, 200, {
        messages: state.conversations[agentId] || []
      });
    }

    if (url.pathname === '/api/chat' && req.method === 'POST') {
      const body = await readBody(req);
      const agent = state.agents.find(a =>
        a.id === body.agentId && a.alive
      );
      if (!agent) return json(res, 404, { error: 'Agent not found' });
      if (!KEY) return json(res, 503, { error: 'Gemini key missing' });

      const message = String(body.message || '').trim().slice(0, 1200);
      if (!message) return json(res, 400, { error: 'Empty message' });

      try {
        return json(res, 200, await chatWithAgent(agent, message));
      } catch (e) {
        console.error('Chat error:', e.message);
        return json(res, 503, { error: 'Gemini unavailable. Try again.' });
      }
    }

    // Send one message to every living adult, with separate replies.
    if (url.pathname === '/api/chat-all' && req.method === 'POST') {
      const body = await readBody(req);
      const message = String(body.message || '').trim().slice(0, 1200);
      if (!message) return json(res, 400, { error: 'Empty message' });
      if (!KEY) return json(res, 503, { error: 'Gemini key missing' });

      const agents = state.agents.filter(a => a.alive && a.age >= 18);
      const replies = [];

      for (const agent of agents) {
        try {
          const result = await chatWithAgent(agent, message);
          replies.push({
            id: agent.id,
            name: agent.name,
            reply: result.reply
          });
        } catch (e) {
          console.error('Group chat error:', agent.name, e.message);
          replies.push({
            id: agent.id,
            name: agent.name,
            error: 'Could not respond right now.'
          });
        }
      }

      return json(res, 200, { replies });
    }

    if (url.pathname.startsWith('/api/')) {
      return json(res, 404, { error: 'Unknown API' });
    }

    let requested;
    try {
      requested = decodeURIComponent(
        url.pathname === '/' ? '/index.html' : url.pathname
      );
    } catch {
      return json(res, 400, { error: 'Invalid path' });
    }

    const relative = requested.replace(/^\/+/, '');
    if (!allowed.has(relative)) {
      return json(res, 404, { error: 'Not found' });
    }

    const candidates = [
      path.join(ROOT, 'public', relative),
      path.join(ROOT, relative)
    ];
    const file = candidates.find(p =>
      fs.existsSync(p) && fs.statSync(p).isFile()
    );

    if (!file) {
      return json(res, 404, { error: 'Missing file: ' + relative });
    }

    res.writeHead(200, {
      'Content-Type': mime[path.extname(file)] ||
        'application/octet-stream'
    });
    res.end(fs.readFileSync(file));
  } catch (e) {
    console.error('Server error:', e.message);
    if (!res.headersSent) {
      json(res, 500, { error: 'Server error' });
    } else res.end();
  }
});

advance();
save();
setInterval(advance, 10000);
setInterval(decide, 30000);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Earth Zero listening on ${PORT}`);
  console.log(`Gemini configured: ${!!KEY}`);
  console.log(`AI model: ${MODEL}`);
  console.log('World clock: 1440x; survival: 1x');
});
