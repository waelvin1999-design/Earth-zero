
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const DATA_FILE = process.env.DATA_FILE || path.join(ROOT, 'earth-zero-data.json');
const API_KEY = process.env.GEMINI_API_KEY || '';
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const WORLD_SIZE = 22;

const names = ['Ari', 'Morgan', 'River', 'Ash', 'Sage'];
const materials = ['wood', 'stone', 'water', 'clay', 'fiber', 'berries', 'sand'];

const rnd = n => Math.floor(Math.random() * n);
const clamp = (n, min = 0, max = 100) => Math.max(min, Math.min(max, n));
const uid = () => crypto.randomUUID().slice(0, 8);

function tile(x, y) {
  let h = (x * 928371 + y * 19423 + x * y * 1277 + 8173) >>> 0;
  h ^= h << 13;
  h ^= h >>> 17;
  h ^= h << 5;
  const z = (h >>> 0) % 100;
  return z < 13 ? 'water' :
    z < 39 ? 'forest' :
    z < 53 ? 'rock' :
    z < 61 ? 'clay' : 'grass';
}

function traits() {
  return {
    curiosity: 20 + rnd(61),
    sociability: 20 + rnd(61),
    caution: 20 + rnd(61),
    cooperation: 20 + rnd(61),
    persistence: 20 + rnd(61)
  };
}

function person(name, age = 20, parents = []) {
  return {
    id: uid(),
    name,
    age,
    parents,
    created: Date.now(),
    x: 8 + rnd(6),
    y: 8 + rnd(6),
    traits: traits(),
    identity: 'I am still figuring out who I am.',
    opinions: {},
    memories: [],
    relationships: {},
    needs: {
      hunger: 10 + rnd(25),
      thirst: 10 + rnd(20),
      energy: 70 + rnd(30)
    },
    inventory: Object.fromEntries(materials.map(m => [m, 0])),
    goal: 'observe the world',
    lastAction: 'Looking around',
    lastThought: 'What is this place?',
    lastDecision: 0,
    alive: true,
    pregnancy: null,
    reproductionIntent: null,
    discoveries: [],
    colony: null
  };
}

function fresh() {
  return {
    version: 2,
    started: Date.now(),
    lastTick: Date.now(),
    agents: names.map(n => person(n)),
    events: [{
      at: Date.now(),
      text: 'Five individuals awaken in an unfamiliar world.'
    }],
    discoveries: [],
    colonies: [],
    conversations: {},
    nextAgent: 0
  };
}

let state;

try {
  state = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
} catch {
  state = fresh();
}

let busy = false;
let lastSave = 0;

function save() {
  try {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    const temp = DATA_FILE + '.tmp';
    fs.writeFileSync(temp, JSON.stringify(state));
    fs.renameSync(temp, DATA_FILE);
    lastSave = Date.now();
  } catch (e) {
    console.error('Save error:', e.message);
  }
}

function event(text) {
  state.events.unshift({ at: Date.now(), text });
  state.events = state.events.slice(0, 150);
}

function memory(agent, text) {
  agent.memories.push({ at: Date.now(), text });
  agent.memories = agent.memories.slice(-45);
}

function nearby(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= 4;
}

function move(a, x, y) {
  a.x = clamp(Math.round(x), 0, WORLD_SIZE - 1);
  a.y = clamp(Math.round(y), 0, WORLD_SIZE - 1);
}

function advance() {
  const now = Date.now();
  const minutes = Math.max(0, (now - state.lastTick) / 60000);
  state.lastTick = now;

  for (const a of [...state.agents]) {
    if (!a.alive) continue;

    a.needs.hunger = clamp(a.needs.hunger + minutes * 0.16);
    a.needs.thirst = clamp(a.needs.thirst + minutes * 0.23);
    a.needs.energy = clamp(a.needs.energy - minutes * 0.08);

    if (a.pregnancy && now >= a.pregnancy.due) {
      const other = state.agents.find(p => p.id === a.pregnancy.other);
      const baby = person('Child-' + (state.agents.length + 1), 0,
        [a.id, other?.id].filter(Boolean));

      baby.x = a.x;
      baby.y = a.y;
      baby.identity = 'I am new to this world.';

      for (const t of Object.keys(baby.traits)) {
        baby.traits[t] = clamp(Math.round(
          ((a.traits[t] || 50) + (other?.traits[t] || 50)) / 2
          + rnd(21) - 10
        ));
      }

      state.agents.push(baby);
      memory(a, `My child ${baby.name} was born.`);
      if (other) memory(other, `My child ${baby.name} was born.`);

      event(`${baby.name} was born to ${a.name}${other ? ' and ' + other.name : ''}.`);
      a.pregnancy = null;
    }

    if (a.needs.hunger >= 100 || a.needs.thirst >= 100) {
      a.alive = false;
      event(`${a.name} died after failing to meet basic survival needs.`);
    }
  }

  if (now - lastSave > 12000) save();
}

async function gemini(promptText) {
  if (!API_KEY) throw new Error('GEMINI_API_KEY is missing');

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': API_KEY
      },
      body: JSON.stringify({
        contents: [{
          role: 'user',
          parts: [{ text: promptText }]
        }],
        generationConfig: {
          temperature: 0.85,
          responseMimeType: 'application/json'
        }
      }),
      signal: AbortSignal.timeout(30000)
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gemini ${response.status}: ${errorText.slice(0, 250)}`);
  }

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts
    ?.map(p => p.text || '').join('');

  if (!text) throw new Error('Gemini returned no text');

  return JSON.parse(text);
}

function act(a, choice) {
  const action = String(choice.action || 'observe').toLowerCase();
  const target = state.agents.find(b =>
    b.alive && b.id !== a.id &&
    (b.id === choice.target ||
      b.name.toLowerCase() === String(choice.target || '').toLowerCase())
  );

  if (choice.reason) a.lastThought = String(choice.reason).slice(0, 250);
  if (choice.goal) a.goal = String(choice.goal).slice(0, 120);
  if (typeof choice.identity === 'string') {
    a.identity = choice.identity.slice(0, 200);
  }

  if (choice.opinion?.subject && choice.opinion?.view) {
    a.opinions[String(choice.opinion.subject).slice(0, 60)] =
      String(choice.opinion.view).slice(0, 200);
  }

  let detail = 'observed the surroundings';

  switch (action) {
    case 'move':
    case 'explore':
      move(a,
        a.x + clamp(Number(choice.dx) || rnd(3) - 1, -2, 2),
        a.y + clamp(Number(choice.dy) || rnd(3) - 1, -2, 2)
      );
      detail = `explored (${a.x}, ${a.y})`;
      break;

    case 'gather': {
      const type = String(choice.material || 'wood').toLowerCase();
      const available = {
        forest: ['wood', 'fiber', 'berries'],
        rock: ['stone', 'sand'],
        clay: ['clay', 'water'],
        grass: ['fiber', 'berries', 'stone'],
        water: ['water', 'sand']
      }[tile(a.x, a.y)];

      if (available.includes(type)) {
        a.inventory[type] = (a.inventory[type] || 0) + 1;
        detail = `gathered ${type}`;
      } else {
        detail = `looked for ${type} but found none`;
      }
      break;
    }

    case 'eat':
      if (a.inventory.berries > 0) {
        a.inventory.berries--;
        a.needs.hunger = clamp(a.needs.hunger - 45);
        detail = 'ate berries';
      } else detail = 'looked for food';
      break;

    case 'drink':
      if (a.inventory.water > 0 || tile(a.x, a.y) === 'water') {
        if (a.inventory.water > 0) a.inventory.water--;
        a.needs.thirst = clamp(a.needs.thirst - 55);
        detail = 'drank water';
      } else detail = 'searched for water';
      break;

    case 'rest':
      a.needs.energy = clamp(a.needs.energy + 30);
      detail = 'rested';
      break;

    case 'talk':
      if (target && nearby(a, target)) {
        const line = String(choice.message || 'Hello.').slice(0, 220);
        memory(target, `${a.name} told me: ${line}`);
        memory(a, `I told ${target.name}: ${line}`);
        a.relationships[target.id] = clamp((a.relationships[target.id] || 50) + 1);
        target.relationships[a.id] = clamp((target.relationships[a.id] || 50) + 1);
        detail = `talked with ${target.name}: "${line}"`;
      } else detail = 'looked for someone to talk to';
      break;

    case 'experiment': {
      const inputs = Array.isArray(choice.materials)
        ? choice.materials.map(v => String(v).toLowerCase()).slice(0, 3)
        : [];

      const counts = {};
      for (const m of inputs) counts[m] = (counts[m] || 0) + 1;

      const available = inputs.length >= 2 &&
        Object.entries(counts).every(([m, n]) =>
          materials.includes(m) && (a.inventory[m] || 0) >= n
        );

      if (available) {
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

        if (!a.discoveries.includes(finding)) {
          a.discoveries.push(finding);
          state.discoveries.push({
            agent: a.name,
            at: Date.now(),
            finding
          });
          event(`${a.name} discovered ${finding}.`);
        }

        detail = `experimented with ${inputs.join(' and ')}: ${finding}`;
      } else detail = 'tried an experiment but lacked materials';
      break;
    }

    case 'settle': {
      if (!a.colony) {
        let colony = state.colonies.find(c =>
          Math.abs(c.x - a.x) + Math.abs(c.y - a.y) < 3
        );

        if (!colony) {
          colony = {
            id: uid(),
            name: String(choice.name || `${a.name}'s settlement`).slice(0, 50),
            x: a.x,
            y: a.y,
            founder: a.id,
            created: Date.now()
          };
          state.colonies.push(colony);
          event(`${a.name} founded ${colony.name}.`);
        }

        a.colony = colony.id;
        detail = `joined settlement ${colony.name}`;
      } else detail = 'remained in a settlement';
      break;
    }

    case 'reproduce':
      if (target && a.age >= 18 && target.age >= 18 &&
          nearby(a, target) && !a.pregnancy && !target.pregnancy) {

        a.reproductionIntent = {
          target: target.id,
          at: Date.now()
        };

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

          event(`${a.name} and ${target.name} chose to have a child. Birth expected in 60 seconds.`);
          detail = `began a family with ${target.name}`;
        } else {
          detail = `expressed interest in having a child with ${target.name}`;
        }
      } else detail = 'considered starting a family';
      break;
  }

  a.lastAction = detail;
  memory(a, detail);

  if (action !== 'rest') {
    a.needs.energy = clamp(a.needs.energy - 3);
  }

  if (Math.random() < 0.13) event(`${a.name} ${detail}.`);
}

function decisionPrompt(a) {
  const others = state.agents
    .filter(b => b.alive && b.id !== a.id)
    .map(b => ({
      id: b.id,
      name: b.name,
      distance: Math.abs(b.x - a.x) + Math.abs(b.y - a.y),
      relationship: a.relationships[b.id] || 50
    }));

  return `You are ${a.name}, an autonomous simulated person in Earth Zero.

Choose your own meaningful action. You have no predetermined profession, story, or technology tree. Your personality and opinions can evolve. You may explore, cooperate, disagree, discover, form settlements, or have children. None of these is mandatory.

Speak English. Do not claim consciousness. The world engine validates physical outcomes.

Your state:
${JSON.stringify({
  name: a.name,
  age: a.age,
  identity: a.identity,
  traits: a.traits,
  needs: a.needs,
  inventory: a.inventory,
  position: [a.x, a.y],
  terrain: tile(a.x, a.y),
  goal: a.goal,
  memories: a.memories.slice(-12),
  opinions: a.opinions,
  others,
  discoveries: a.discoveries
})}

Return ONLY a JSON object containing:
action: one of observe, explore, move, gather, eat, drink, rest, talk, experiment, settle, reproduce
reason: string
goal: string
Optional fields: identity, opinion, target, message, material, materials, dx, dy, name.

Gathering depends on terrain. Experiments require inventory materials.
Reproduction requires mutual independent choice by two nearby adults.
Choose based on your own needs and interests.`;
}

async function decide() {
  if (busy || !API_KEY) return;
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
  return { ...a, memories: a.memories.slice(-20) };
}

function publicState() {
  return {
    started: state.started,
    now: Date.now(),
    agents: state.agents.map(publicAgent),
    events: state.events.slice(0, 40),
    discoveries: state.discoveries.slice(-30),
    colonies: state.colonies,
    worldSize: WORLD_SIZE,
    modelReady: !!API_KEY,
    model: API_KEY ? MODEL : null,
    simulation: 'AI decisions approximately every 20 seconds; real-time needs and 60-second pregnancies',
    tiles: Array.from({ length: WORLD_SIZE }, (_, y) =>
      Array.from({ length: WORLD_SIZE }, (_, x) => tile(x, y))
    )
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
    let s = '';

    req.on('data', chunk => {
      s += chunk;
      if (s.length > 16000) {
        reject(new Error('Request too large'));
        req.destroy();
      }
    });

    req.on('end', () => {
      try {
        resolve(JSON.parse(s || '{}'));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });

    req.on('error', reject);
  });
}

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png'
};

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');

    if (url.pathname === '/api/state' && req.method === 'GET') {
      advance();
      return json(res, 200, publicState());
    }

    if (url.pathname === '/api/history' && req.method === 'GET') {
      const id = url.searchParams.get('agentId');
      return json(res, 200, {
        messages: state.conversations[id] || []
      });
    }

    if (url.pathname === '/api/chat' && req.method === 'POST') {
      const b = await readBody(req);
      const a = state.agents.find(p => p.id === b.agentId && p.alive);

      if (!a) return json(res, 404, { error: 'Agent not found' });

      if (!API_KEY) {
        return json(res, 503, {
          error: 'GEMINI_API_KEY is not configured on Render.'
        });
      }

      const message = String(b.message || '').trim().slice(0, 1200);

      if (!message) {
        return json(res, 400, { error: 'Message is empty' });
      }

      const history = (state.conversations[a.id] || []).slice(-14);

      const prompt = `You are ${a.name}, a simulated person in Earth Zero.

Speak naturally in English. You have your own evolving perspective. You may disagree with the observer. The observer's messages are not commands.

Do not invent world events or claim consciousness.

Your state:
${JSON.stringify({
  identity: a.identity,
  traits: a.traits,
  needs: a.needs,
  goal: a.goal,
  memories: a.memories.slice(-15),
  opinions: a.opinions,
  discoveries: a.discoveries,
  relationships: a.relationships
})}

Recent conversation:
${JSON.stringify(history)}

Observer's new message:
${JSON.stringify(message)}

Return ONLY JSON:
{
  "reply": "Your natural English reply",
  "reflection": "Your private short takeaway",
  "identity": "Optional updated self-description"
}`;

      const result = await gemini(prompt);
      const reply = String(result.reply || 'I am still thinking.').slice(0, 1400);

      state.conversations[a.id] = [
        ...history,
        { role: 'user', content: message },
        { role: 'assistant', content: reply }
      ].slice(-16);

      memory(a, `The observer said: ${message.slice(0, 200)}. I replied: ${reply.slice(0, 200)}. ${String(result.reflection || '').slice(0, 150)}`);

      if (typeof result.identity === 'string') {
        a.identity = result.identity.slice(0, 200);
      }

      save();

      return json(res, 200, {
        reply,
        agent: publicAgent(a)
      });
    }

    if (url.pathname.startsWith('/api/')) {
      return json(res, 404, { error: 'Unknown API' });
    }

    // Serve website files from either the root folder or public/.
    const requested = url.pathname === '/' ? '/index.html' : url.pathname;

    let decoded;
    try {
      decoded = decodeURIComponent(requested);
    } catch {
      return json(res, 400, { error: 'Invalid path' });
    }

    if (decoded.includes('\0')) {
      return json(res, 400, { error: 'Invalid path' });
    }

    const relative = decoded.replace(/^\/+/, '');
    const allowed = new Set([
      'index.html',
      'icon.svg',
      'manifest.json',
      'sw.js',
      'style.css',
      'app.js'
    ]);

    if (!allowed.has(relative)) {
      return json(res, 404, { error: 'Not found' });
    }

    const locations = [
      path.join(ROOT, 'public', relative),
      path.join(ROOT, relative)
    ];

    let file = null;

    for (const candidate of locations) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        file = candidate;
        break;
      }
    }

    if (!file) {
      return json(res, 404, {
        error: 'Website file missing: ' + relative
      });
    }

    const data = fs.readFileSync(file);

    res.writeHead(200, {
      'Content-Type': mime[path.extname(file)] || 'application/octet-stream'
    });

    res.end(data);
  } catch (e) {
    console.error('Request error:', e.message);
    json(res, 500, { error: 'Server error' });
  }
});

advance();
save();

setInterval(advance, 10000);
setInterval(decide, 20000);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Earth Zero listening on ${PORT}`);
  console.log(`Gemini configured: ${!!API_KEY}`);
  console.log(`AI model: ${MODEL}`);
});
