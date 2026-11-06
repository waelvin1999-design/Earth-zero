import { terrainAt, elevationAt, WORLD_SIZE } from './world.js';

// ---------------------------------------------------------------------------
// Earth Zero isometric renderer.
// Terrain is painted into an off-screen buffer that is only repainted when the
// camera moves far, the zoom settles, or the world visibly changes. People,
// weather, light and effects are animated on top of it every frame.
// ---------------------------------------------------------------------------

const TYPES = ['grass','forest','water','rock','clay','sand','snow'];
const BASE = {
  grass:[104,158,82], forest:[58,104,62], rock:[136,138,128], clay:[178,122,86],
  sand:[224,203,150], snow:[236,242,246], water:[40,110,150]
};
const SIDE = { grass:[116,88,60], forest:[96,74,52], rock:[104,104,98], clay:[140,92,64], sand:[186,160,110], snow:[160,172,182], water:[30,80,110] };
const SKIN = ['#f3cfae','#e2b08a','#c68d62','#9c6643','#71472c','#f0c08f'];
const HAIR = ['#2a1c13','#5b3a21','#a1702e','#d8b66a','#7a7a7a','#141414','#8a2f1c'];
const SHIRT = ['#e0b44c','#5fb5a4','#9b86d6','#e2795f','#6aa2dc','#d36d9a','#8cbf5a','#e59a3a','#4f7fc4','#c45d4f'];
const tau = Math.PI * 2;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const lerp = (a, b, t) => a + (b - a) * t;
function hash(x, y, seed = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function strHash(s) { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
const rgb = (c, f = 1, a = 1) => `rgba(${clamp(c[0] * f, 0, 255) | 0},${clamp(c[1] * f, 0, 255) | 0},${clamp(c[2] * f, 0, 255) | 0},${a})`;
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// Cached terrain lookups shared by every frame.
const SIZE = WORLD_SIZE;
const typeCache = new Uint8Array(SIZE * SIZE).fill(255);
const elevCache = new Float32Array(SIZE * SIZE).fill(-1);
const inside = (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;
function tileType(x, y) {
  if (!inside(x, y)) return 'water';
  const i = y * SIZE + x;
  if (typeCache[i] === 255) typeCache[i] = TYPES.indexOf(terrainAt(x, y));
  return TYPES[typeCache[i]];
}
function elev(x, y) {
  if (!inside(x, y)) return 0.2;
  const i = y * SIZE + x;
  if (elevCache[i] < 0) elevCache[i] = elevationAt(x, y);
  return elevCache[i];
}
function relief(x, y) {
  x = Math.floor(x); y = Math.floor(y);
  return tileType(x, y) === 'water' ? 0 : Math.max(2, (elev(x, y) - 0.32) * 95);
}

function activityKind(agent, fresh) {
  const a = agent.activity;
  if (!a || !fresh) return null;
  const m = a.material || '';
  switch (a.kind) {
    case 'gather':
      if (/^could not|exhausted|no berries/.test(agent.lastAction || '')) return 'search';
      if (m === 'wood') return 'chop';
      if (['berries', 'fiber'].includes(m)) return 'pick';
      if (m === 'water') return 'fetch';
      return 'mine';
    case 'drink': return 'drink';
    case 'eat': return 'eat';
    case 'rest': return 'sleep';
    case 'talk': return 'talk';
    case 'experiment': return 'tinker';
    case 'invent': return 'think';
    case 'test': case 'build': return 'build';
    case 'attack': return 'fight';
    case 'defend': return 'defend';
    case 'offer_trade': case 'accept_trade': case 'issue_currency': return 'trade';
    case 'care': return 'care';
    case 'reproduce': return 'love';
    case 'assist': return 'give';
    case 'settle': case 'claim': case 'found_institution': case 'join_institution': case 'form_faction': case 'join_faction': return 'flag';
    default: return null;
  }
}

export function createMap(canvas, { onSelect = () => {}, onZoom = () => {}, onDeselect = () => {} } = {}) {
  const ctx = canvas.getContext('2d');
  const hasDOM = typeof document !== 'undefined' && typeof document.createElement === 'function';
  let world = null, width = 800, height = 460, initialized = false;
  const camera = { x: 11, y: 11, zoom: 1 };
  const pointers = new Map();
  let previous, moved = 0, frame = null, looping = false, lastFrame = 0;
  let lastInteraction = 0, selectedId = null, hoverId = null, follow = false;
  let clock = () => null;
  let serverOffset = 0, workMs = 2000, lastLiveNow = 0;
  const people = new Map();      // id -> tween/render state
  let hits = [];                 // screen hit boxes for the last frame
  let water = [];                // sampled water tiles for sparkles
  let particles = [];            // short-lived effect particles
  let weather = { kind: 'clear', drops: [], flash: 0, nextFlash: 0 };
  let birds = [], nextBirds = 0;
  let buffer = null, bufferSig = '', bufferRenderedAt = 0;
  let minimap = null;
  const MARGIN = 0.22;

  const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const serverNow = () => Date.now() + serverOffset;
  const proj = (x, y) => ({ x: (x - y) * 18, y: (x + y) * 9 });
  const isoWith = (cam, cx, cy) => (x, y, z = 0) => ({
    x: cx + (x - cam.x - y + cam.y) * 18 * cam.zoom,
    y: cy + (x - cam.x + y - cam.y) * 9 * cam.zoom - z * cam.zoom
  });
  const iso = (x, y, z = 0) => isoWith(camera, width / 2, height / 2)(x, y, z);
  const unproject = (x, y) => ({
    x: camera.x + (x - width / 2) / (36 * camera.zoom) + (y - height / 2) / (18 * camera.zoom),
    y: camera.y - (x - width / 2) / (36 * camera.zoom) + (y - height / 2) / (18 * camera.zoom)
  });

  // ---------------------------------------------------------------- terrain
  function polygon(c, points, color) {
    c.beginPath(); points.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.closePath();
    c.fillStyle = color; c.fill();
  }
  function season() { return world?.climate?.season || 'summer'; }
  function tileColor(t, x, y) {
    const e = elev(x, y), h = hash(x, y, 3);
    let c;
    if (t === 'water') {
      const depth = clamp((0.34 - e) / 0.13, 0, 1);
      c = mix([92, 186, 196], [22, 66, 112], depth);
      if (x < 22 && y < 22) c = [62, 140, 170];
    } else {
      c = BASE[t];
      if (t === 'grass') c = mix(c, [158, 168, 92], clamp((e - 0.45) * 3, 0, 0.6));
      const s = season();
      if (s === 'winter' && ['grass', 'forest', 'clay', 'sand'].includes(t)) c = mix(c, [214, 224, 222], t === 'sand' ? 0.25 : 0.5);
      else if (s === 'autumn' && ['grass', 'forest'].includes(t)) c = mix(c, [168, 148, 78], 0.28);
      else if (s === 'spring' && t === 'grass') c = mix(c, [112, 178, 88], 0.3);
      c = c.map(v => v * (0.94 + h * 0.12 + (e - 0.5) * 0.18));
    }
    return c;
  }
  function light(x, y) {
    const dzx = relief(x + 1, y) - relief(x - 1, y), dzy = relief(x, y + 1) - relief(x, y - 1);
    return clamp(1 + dzx * 0.014 + dzy * 0.008, 0.72, 1.28);
  }
  function tree(c, px, py, s, kind, h, autumnTint) {
    const size = (14 + h * 9) * s, ss = season();
    c.fillStyle = 'rgba(0,0,0,0.18)';
    c.beginPath(); c.ellipse(px + 2 * s, py + 1 * s, size * 0.42, size * 0.17, 0, 0, tau); c.fill();
    c.fillStyle = '#5a412c'; c.fillRect(px - 1.2 * s, py - size * 0.35, 2.4 * s, size * 0.38);
    if (kind === 'pine') {
      const greens = [[28, 74, 52], [36, 92, 62], [48, 112, 72]];
      for (let i = 0; i < 3; i++) {
        const w = size * (0.42 - i * 0.1), top = py - size * (0.5 + i * 0.28), base = py - size * (0.2 + i * 0.26);
        polygon(c, [{ x: px - w, y: base }, { x: px, y: top - size * 0.22 }, { x: px + w, y: base }], rgb(greens[i], 0.92 + h * 0.15));
      }
      if (ss === 'winter') polygon(c, [{ x: px - size * 0.14, y: py - size * 1.0 }, { x: px, y: py - size * 1.3 }, { x: px + size * 0.14, y: py - size * 1.0 }], '#f4f8fa');
    } else {
      let leaf = [[50, 112, 58], [70, 138, 70], [96, 160, 84]];
      if (ss === 'autumn') leaf = autumnTint > 0.66 ? [[176, 74, 38], [212, 104, 44], [234, 150, 70]] : autumnTint > 0.33 ? [[190, 128, 40], [222, 168, 52], [240, 200, 96]] : [[118, 110, 46], [150, 140, 60], [176, 168, 80]];
      if (ss === 'winter') leaf = [[110, 100, 88], [140, 128, 112], [226, 232, 236]];
      if (ss === 'spring' && autumnTint > 0.8) leaf = [[190, 120, 150], [226, 160, 184], [246, 204, 220]];
      const r = size * 0.3;
      c.fillStyle = rgb(leaf[0]); c.beginPath(); c.arc(px - r * 0.55, py - size * 0.6, r, 0, tau); c.arc(px + r * 0.6, py - size * 0.62, r * 0.95, 0, tau); c.fill();
      c.fillStyle = rgb(leaf[1]); c.beginPath(); c.arc(px, py - size * 0.86, r * 1.05, 0, tau); c.fill();
      c.fillStyle = rgb(leaf[2], 1, 0.85); c.beginPath(); c.arc(px - r * 0.3, py - size * 0.98, r * 0.45, 0, tau); c.fill();
    }
  }
  function decorate(c, t, x, y, p, s, depleted) {
    const h = hash(x, y, 11), h2 = hash(x, y, 29), h3 = hash(x, y, 47);
    const used = depleted[`${x},${y}`] || 0;
    const off = (u, v) => ({ x: p.x + (u - v) * 18 * s, y: p.y + (u + v) * 9 * s });
    if (t === 'forest') {
      if (used >= 0.6) {
        for (const [u, v] of [[-0.18, -0.1], [0.16, 0.12]]) {
          const q = off(u, v); c.fillStyle = '#6b4c31'; c.beginPath(); c.ellipse(q.x, q.y - 2 * s, 3 * s, 1.6 * s, 0, 0, tau); c.fill();
          c.fillStyle = '#c9a074'; c.beginPath(); c.ellipse(q.x, q.y - 3 * s, 2.4 * s, 1.1 * s, 0, 0, tau); c.fill();
        }
        return;
      }
      const pine = elev(x, y) > 0.52 || h2 < 0.35;
      const count = s > 1.1 ? 3 : 2;
      const spots = [[-0.2, -0.18], [0.2, 0.05], [-0.05, 0.24]].slice(0, count - (h < 0.3 ? 1 : 0));
      for (const [u, v] of spots) { const q = off(u + (h3 - 0.5) * 0.1, v); tree(c, q.x, q.y, s, pine ? 'pine' : 'leaf', hash(x + u * 10, y + v * 10, 5), h3); }
    } else if (t === 'grass') {
      if (h < 0.07) {
        const q = off(0.1, -0.05);
        c.fillStyle = season() === 'winter' ? '#7d8b78' : '#3f7a3e';
        c.beginPath(); c.arc(q.x - 3 * s, q.y - 3 * s, 4 * s, 0, tau); c.arc(q.x + 3 * s, q.y - 3 * s, 3.6 * s, 0, tau); c.arc(q.x, q.y - 6 * s, 4 * s, 0, tau); c.fill();
        if (used < 0.6 && season() !== 'winter') { c.fillStyle = '#d23a4a'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(q.x + (hash(x, i, 3) - 0.5) * 9 * s, q.y - (2 + hash(y, i, 4) * 6) * s, 1.1 * s, 0, tau); c.fill(); } }
      } else if (h < 0.3 && s > 0.6) {
        c.strokeStyle = season() === 'winter' ? 'rgba(200,210,200,0.7)' : 'rgba(54,104,48,0.7)'; c.lineWidth = Math.max(0.6, 0.9 * s);
        const q = off((h2 - 0.5) * 0.5, (h3 - 0.5) * 0.5);
        c.beginPath(); for (let i = -1; i <= 1; i++) { c.moveTo(q.x + i * 2 * s, q.y); c.lineTo(q.x + i * 3 * s, q.y - 5 * s); } c.stroke();
      } else if (h < 0.36 && s > 0.6 && ['spring', 'summer'].includes(season())) {
        const colors = ['#f5e05a', '#f08ab0', '#ffffff', '#b38cf0'];
        for (let i = 0; i < 4; i++) { const q = off((hash(x, y, i) - 0.5) * 0.7, (hash(x, y, i + 9) - 0.5) * 0.7); c.fillStyle = colors[(i + (h2 * 4 | 0)) % 4]; c.beginPath(); c.arc(q.x, q.y - 1, 1.3 * s, 0, tau); c.fill(); }
      }
    } else if (t === 'rock') {
      if (h < 0.5) {
        const q = off((h2 - 0.5) * 0.4, (h3 - 0.5) * 0.4), r = (4 + h * 8) * s;
        polygon(c, [{ x: q.x - r, y: q.y }, { x: q.x - r * 0.6, y: q.y - r * 0.9 }, { x: q.x + r * 0.2, y: q.y - r * 1.15 }, { x: q.x + r, y: q.y - r * 0.3 }, { x: q.x + r * 0.7, y: q.y + r * 0.2 }], '#8e8f86');
        polygon(c, [{ x: q.x - r * 0.6, y: q.y - r * 0.9 }, { x: q.x + r * 0.2, y: q.y - r * 1.15 }, { x: q.x + r * 0.1, y: q.y - r * 0.4 }], '#c3c4b8');
      }
      if (h2 < 0.3 && used < 0.6) {
        const ore = h3 < 0.4 ? '#b5653a' : h3 < 0.7 ? '#4fb2a0' : '#26272b';
        for (let i = 0; i < 3; i++) { const q = off((hash(x, i, 7) - 0.5) * 0.6, (hash(y, i, 8) - 0.5) * 0.6); c.fillStyle = ore; c.fillRect(q.x, q.y - 1, 2.2 * s, 1.6 * s); }
      }
      if (used >= 0.6) { c.fillStyle = 'rgba(60,54,46,0.45)'; c.beginPath(); c.ellipse(p.x, p.y, 8 * s, 4 * s, 0, 0, tau); c.fill(); }
    } else if (t === 'sand') {
      if (h < 0.35 && s > 0.6) { c.strokeStyle = 'rgba(150,120,70,0.35)'; c.lineWidth = 0.8 * s; c.beginPath(); c.moveTo(p.x - 7 * s, p.y - 1 * s); c.quadraticCurveTo(p.x, p.y - 4 * s, p.x + 7 * s, p.y - 1 * s); c.stroke(); }
      if (h > 0.96) { c.fillStyle = '#8a6a48'; c.fillRect(p.x - 5 * s, p.y - 1 * s, 10 * s, 1.6 * s); }
    } else if (t === 'clay') {
      if (h < 0.25) { c.fillStyle = 'rgba(96,120,140,0.55)'; c.beginPath(); c.ellipse(p.x + (h2 - 0.5) * 8 * s, p.y, 5 * s, 2.2 * s, 0, 0, tau); c.fill(); }
      else if (h < 0.5 && s > 0.6) { c.strokeStyle = 'rgba(110,70,46,0.5)'; c.lineWidth = 0.7 * s; c.beginPath(); c.moveTo(p.x - 6 * s, p.y); c.lineTo(p.x - 1 * s, p.y - 1.5 * s); c.lineTo(p.x + 5 * s, p.y + 1 * s); c.stroke(); }
      if (used >= 0.6) { c.fillStyle = 'rgba(90,56,36,0.5)'; c.beginPath(); c.ellipse(p.x, p.y, 7 * s, 3.4 * s, 0, 0, tau); c.fill(); }
    } else if (t === 'snow') {
      if (elev(x, y) > 0.79 && h < 0.4) {
        const r = (7 + h * 10) * s;
        polygon(c, [{ x: p.x - r, y: p.y }, { x: p.x, y: p.y - r * 1.4 }, { x: p.x + r, y: p.y }], '#c9d6dc');
        polygon(c, [{ x: p.x - r * 0.15, y: p.y - r * 0.4 }, { x: p.x, y: p.y - r * 1.4 }, { x: p.x + r, y: p.y }], '#ffffff');
      } else if (h < 0.12) tree(c, p.x, p.y, s * 0.8, 'pine', h2, 0);
    } else if (t === 'water' && s > 0.55) {
      const edges = [[0, -1, 0, 1], [1, 0, 1, 2], [0, 1, 2, 3], [-1, 0, 3, 0]];
      c.strokeStyle = 'rgba(232,250,255,0.55)'; c.lineWidth = 1.2 * s;
      const corners = [off(-0.5, -0.5), off(0.5, -0.5), off(0.5, 0.5), off(-0.5, 0.5)];
      for (const [dx, dy, i, j] of edges) if (tileType(x + dx, y + dy) !== 'water') {
        c.beginPath(); c.moveTo(lerp(corners[i].x, corners[j].x, 0.08), lerp(corners[i].y, corners[j].y, 0.08) + 1.5 * s);
        c.lineTo(lerp(corners[i].x, corners[j].x, 0.92), lerp(corners[i].y, corners[j].y, 0.92) + 1.5 * s); c.stroke();
      }
      if (h < 0.03 && elev(x, y) > 0.3 && season() !== 'winter') { c.fillStyle = '#4c8f4a'; c.beginPath(); c.ellipse(p.x, p.y, 3 * s, 1.5 * s, 0, 0.3, tau); c.fill(); }
    }
  }
  function house(c, p, s, b) {
    const seed = strHash(b.id || b.name), purpose = b.purpose || 'other';
    const hw = purpose === 'shelter' ? 0.28 : 0.32, H = (purpose === 'shelter' ? 9 : 11) * s, R = (purpose === 'shelter' ? 11 : 8) * s;
    const o = (u, v) => ({ x: p.x + (u - v) * 18 * s, y: p.y + (u + v) * 9 * s });
    const top = o(-hw, -hw), right = o(hw, -hw), bottom = o(hw, hw), left = o(-hw, hw);
    const up = (q, d) => ({ x: q.x, y: q.y - d });
    const wall = purpose === 'workshop' ? [150, 146, 136] : purpose === 'storage' ? [146, 104, 70] : [196, 160, 112];
    const roof = purpose === 'shelter' ? [196, 156, 82] : purpose === 'storage' ? [120, 74, 50] : purpose === 'workshop' ? [92, 96, 104] : [70, 130, 128];
    c.fillStyle = 'rgba(0,0,0,0.22)'; c.beginPath(); c.ellipse(p.x + 3 * s, p.y + 3 * s, 16 * s, 7 * s, 0, 0, tau); c.fill();
    polygon(c, [left, bottom, up(bottom, H), up(left, H)], rgb(wall, 0.92));
    polygon(c, [bottom, right, up(right, H), up(bottom, H)], rgb(wall, 0.72));
    // door and window
    const dm = { x: lerp(left.x, bottom.x, 0.5), y: lerp(left.y, bottom.y, 0.5) };
    polygon(c, [{ x: dm.x - 2.4 * s, y: dm.y - 1.2 * s }, { x: dm.x + 2.4 * s, y: dm.y + 1.2 * s }, { x: dm.x + 2.4 * s, y: dm.y - 6 * s }, { x: dm.x - 2.4 * s, y: dm.y - 8.4 * s }], '#3d2a1c');
    const wm = { x: lerp(bottom.x, right.x, 0.5), y: lerp(bottom.y, right.y, 0.5) - H * 0.55 };
    polygon(c, [{ x: wm.x - 2.4 * s, y: wm.y + 1.2 * s }, { x: wm.x + 2.4 * s, y: wm.y - 1.2 * s }, { x: wm.x + 2.4 * s, y: wm.y - 4.2 * s }, { x: wm.x - 2.4 * s, y: wm.y - 1.8 * s }], '#2c3640');
    const apex = { x: p.x, y: p.y - H - R };
    const ext = 1.18, eo = q => ({ x: p.x + (q.x - p.x) * ext, y: p.y - H + (q.y - p.y) * ext });
    polygon(c, [eo(top), eo(left), apex], rgb(roof, 1.08));
    polygon(c, [eo(top), eo(right), apex], rgb(roof, 0.85));
    polygon(c, [eo(left), eo(bottom), apex], rgb(roof, 1));
    polygon(c, [eo(bottom), eo(right), apex], rgb(roof, 0.78));
    if (purpose === 'shelter' && s > 0.7) {
      c.strokeStyle = 'rgba(120,90,40,0.45)'; c.lineWidth = 0.7 * s;
      for (let i = 1; i < 4; i++) { const t = i / 4; c.beginPath(); c.moveTo(lerp(apex.x, eo(left).x, t), lerp(apex.y, eo(left).y, t)); c.lineTo(lerp(apex.x, eo(bottom).x, t), lerp(apex.y, eo(bottom).y, t)); c.lineTo(lerp(apex.x, eo(right).x, t), lerp(apex.y, eo(right).y, t)); c.stroke(); }
    }
    if (purpose === 'workshop' || seed % 3 === 0) { c.fillStyle = '#5b5550'; c.fillRect(p.x + 5 * s, p.y - H - R * 0.9, 3 * s, R * 0.7); }
  }
  function settlementMarker(c, p, s) {
    c.strokeStyle = 'rgba(240,220,150,0.55)'; c.lineWidth = 1.2 * s; c.setLineDash?.([4 * s, 3 * s]);
    c.beginPath(); c.ellipse(p.x, p.y, 54 * s, 27 * s, 0, 0, tau); c.stroke(); c.setLineDash?.([]);
    c.fillStyle = '#5a412c'; c.fillRect(p.x - 0.8 * s, p.y - 22 * s, 1.6 * s, 22 * s);
    polygon(c, [{ x: p.x + 0.8 * s, y: p.y - 22 * s }, { x: p.x + 12 * s, y: p.y - 18 * s }, { x: p.x + 0.8 * s, y: p.y - 14 * s }], '#e2b84c');
  }

  function paintTerrain(c, cam, w, h, budget) {
    const project = isoWith(cam, w / 2, h / 2);
    const un = (sx, sy) => ({
      x: cam.x + (sx - w / 2) / (36 * cam.zoom) + (sy - h / 2) / (18 * cam.zoom),
      y: cam.y - (sx - w / 2) / (36 * cam.zoom) + (sy - h / 2) / (18 * cam.zoom)
    });
    const corners = [[-60, -120], [w + 60, -120], [-60, h + 160], [w + 60, h + 160]].map(([x, y]) => un(x, y));
    const x0 = Math.max(0, Math.floor(Math.min(...corners.map(p => p.x))));
    const x1 = Math.min(SIZE, Math.ceil(Math.max(...corners.map(p => p.x))));
    const y0 = Math.max(0, Math.floor(Math.min(...corners.map(p => p.y))));
    const y1 = Math.min(SIZE, Math.ceil(Math.max(...corners.map(p => p.y))));
    // The bounding box of a rotated view is about twice the tiles actually on screen.
    const step = Math.max(1, Math.ceil(Math.sqrt(Math.max(1, (x1 - x0) * (y1 - y0)) / (budget * 2))));
    const s = cam.zoom, detail = step === 1 && s >= 0.42;
    const depleted = world?.depleted || {};
    const sampled = [];
    // back-to-front by diagonal so near tiles overlap far ones
    const sx = Math.floor(x0 / step) * step, sy = Math.floor(y0 / step) * step;
    for (let d = sx + sy; d <= x1 + y1; d += step) {
      for (let x = sx; x < x1; x += step) {
        const y = d - x;
        if (y < sy || y >= y1 || (y - sy) % step) continue;
        const t = tileType(x, y), z = relief(x, y);
        const centre = project(x + step / 2, y + step / 2, z);
        if (centre.x < -40 - 18 * step * s || centre.x > w + 40 + 18 * step * s || centre.y < -60 - 9 * step * s || centre.y > h + 90 * s + 9 * step * s) continue;
        const col = tileColor(t, x, y), lit = t === 'water' ? 1 : light(x, y);
        const a = project(x, y, z), b = project(x + step, y, z), cc = project(x + step, y + step, z), dd = project(x, y + step, z);
        if (t !== 'water' && step <= 2 && s > 0.15) {
          const zl = relief(x, y + step), zr = relief(x + step, y);
          // Low steps blend into the ground colour; only real cliffs show earth.
          if (z - zl > 0.3) polygon(c, [dd, cc, project(x + step, y + step, zl), project(x, y + step, zl)], rgb(mix(col, SIDE[t], clamp((z - zl) / 7, 0.15, 1)), 0.86 * lit));
          if (z - zr > 0.3) polygon(c, [b, cc, project(x + step, y + step, zr), project(x + step, y, zr)], rgb(mix(col, SIDE[t], clamp((z - zr) / 7, 0.15, 1)), 0.7 * lit));
        }
        const fill = rgb(col, lit);
        polygon(c, [a, b, cc, dd], fill);
        // Stroke in the same colour to hide anti-aliasing seams between tiles.
        c.strokeStyle = fill; c.lineWidth = 0.9; c.stroke();
        if (detail) {
          const p = project(x + 0.5, y + 0.5, z);
          decorate(c, t, x, y, p, s, depleted);
          if (t === 'water' && sampled.length < 400 && hash(x, y, 77) < 0.12) sampled.push({ x, y, seed: hash(x, y, 78) });
        }
      }
    }
    // structures sit on top of the ground pass
    const builds = [...(world?.buildings || [])].sort((p, q) => p.x + p.y - q.x - q.y);
    for (const col of world?.colonies || []) if (s > 0.3) settlementMarker(c, project(col.x + 0.5, col.y + 0.5, relief(col.x, col.y)), Math.max(0.5, s));
    const counts = new Map();
    for (const b of builds) {
      const k = `${b.x},${b.y}`, n = counts.get(k) || 0; counts.set(k, n + 1);
      const offsets = [[0, 0], [0.45, -0.3], [-0.35, 0.4], [0.5, 0.45], [-0.5, -0.4]];
      const [u, v] = offsets[n % offsets.length];
      house(c, project(b.x + 0.5 + u, b.y + 0.5 + v, relief(b.x, b.y)), Math.max(0.45, s), b);
    }
    return { step, sampled };
  }

  function signature() {
    const dep = Object.entries(world?.depleted || {}).filter(([, v]) => v >= 0.6).map(([k]) => k).sort().join(';');
    return [season(), (world?.buildings || []).map(b => b.id + b.x + ',' + b.y).join('|'), (world?.colonies || []).map(c => c.id).join('|'), dep].join('#');
  }
  function renderBuffer(ratio) {
    const w = Math.ceil(width * (1 + MARGIN * 2)), h = Math.ceil(height * (1 + MARGIN * 2));
    if (!buffer) { const el = document.createElement('canvas'); buffer = { canvas: el, ctx: el.getContext('2d') }; }
    if (buffer.canvas.width !== Math.round(w * ratio) || buffer.canvas.height !== Math.round(h * ratio)) { buffer.canvas.width = Math.round(w * ratio); buffer.canvas.height = Math.round(h * ratio); }
    const c = buffer.ctx;
    c.setTransform(ratio, 0, 0, ratio, 0, 0); c.clearRect(0, 0, w, h);
    const result = paintTerrain(c, { ...camera }, w, h, 9000);
    Object.assign(buffer, { cam: { ...camera }, w, h, ratio, step: result.step });
    water = result.sampled; bufferSig = signature(); bufferRenderedAt = nowMs();
  }
  function blitBuffer() {
    const k = camera.zoom / buffer.cam.zoom;
    const pb = proj(buffer.cam.x, buffer.cam.y), pc = proj(camera.x, camera.y);
    const dx = width / 2 - k * buffer.w / 2 + camera.zoom * (pb.x - pc.x);
    const dy = height / 2 - k * buffer.h / 2 + camera.zoom * (pb.y - pc.y);
    ctx.drawImage(buffer.canvas, dx, dy, buffer.w * k, buffer.h * k);
    return { dx, dy, k };
  }
  function bufferStale() {
    if (!buffer?.cam) return 'missing';
    const k = camera.zoom / buffer.cam.zoom;
    const settled = nowMs() - lastInteraction > 220;
    if (k < 0.55 || k > 1.8) return 'zoom';
    if (Math.abs(k - 1) > 0.001 && settled) return 'zoom';
    const pb = proj(buffer.cam.x, buffer.cam.y), pc = proj(camera.x, camera.y);
    const ox = Math.abs(camera.zoom * (pb.x - pc.x));
    const oy = Math.abs(camera.zoom * (pb.y - pc.y));
    if (ox > width * MARGIN * 0.9 || oy > height * MARGIN * 0.9) return 'pan';
    if (signature() !== bufferSig && nowMs() - bufferRenderedAt > 500) return 'world';
    return null;
  }

  // ---------------------------------------------------------------- people
  function looks(id) {
    const h = strHash(id);
    return { skin: SKIN[h % SKIN.length], hair: HAIR[(h >>> 4) % HAIR.length], shirt: SHIRT[(h >>> 8) % SHIRT.length], long: (h >>> 12) % 3 === 0 };
  }
  function syncPeople(agents) {
    const t = nowMs(), seen = new Set();
    for (const a of agents || []) {
      seen.add(a.id);
      let p = people.get(a.id);
      if (!p) {
        const h = strHash(a.id);
        p = { id: a.id, from: { x: a.x, y: a.y }, to: { x: a.x, y: a.y }, t0: t, dur: 1, dir: 1, trail: [], look: looks(a.id), data: a, bubble: null,
          jx: ((h & 255) / 255 - 0.5) * 0.6, jy: (((h >>> 8) & 255) / 255 - 0.5) * 0.6 };
        people.set(a.id, p);
      }
      if (p.to.x !== a.x || p.to.y !== a.y) {
        const cur = position(p, t);
        const dist = Math.hypot(a.x - cur.x, a.y - cur.y);
        p.trail.push({ x: p.to.x, y: p.to.y }); if (p.trail.length > 28) p.trail.shift();
        p.from = cur; p.to = { x: a.x, y: a.y }; p.t0 = t;
        p.dur = dist > 6 ? 700 : clamp(dist * workMs * 0.92, 350, 4500);
        const sdx = (a.x - a.y) - (cur.x - cur.y); if (Math.abs(sdx) > 0.01) p.dir = Math.sign(sdx);
      }
      const said = String(a.lastAction || '').match(/^talked to [^:]+: "(.*)"$/s)?.[1];
      if (a.activity?.kind === 'talk' && said && p.bubbleAt !== a.activity.at) { p.bubble = { text: said, until: t + 7000 }; p.bubbleAt = a.activity.at; }
      p.data = a;
    }
    for (const id of [...people.keys()]) if (!seen.has(id)) people.delete(id);
  }
  function position(p, t) {
    const k = clamp((t - p.t0) / p.dur, 0, 1), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    return { x: lerp(p.from.x, p.to.x, e), y: lerp(p.from.y, p.to.y, e), moving: k < 1 && (p.from.x !== p.to.x || p.from.y !== p.to.y), k };
  }
  function line(x1, y1, x2, y2, color, w) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  function icon(x, y, text, s, bg = 'rgba(12,24,30,0.78)') {
    const r = 8 * clamp(s, 0.8, 1.4);
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(x, y, r, 0, tau); ctx.fill();
    ctx.font = `${Math.round(r * 1.15)}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  }
  function emit(x, y, color, n = 3, spread = 1) {
    if (particles.length > 260) return;
    for (let i = 0; i < n; i++) particles.push({ x, y, vx: (Math.random() - 0.5) * 40 * spread, vy: -20 - Math.random() * 40 * spread, life: 0.6 + Math.random() * 0.4, age: 0, color });
  }
  function drawPerson(p, t, sel, atWar) {
    const a = p.data, pos = position(p, t);
    const z = lerp(relief(Math.round(p.from.x), Math.round(p.from.y)), relief(p.to.x, p.to.y), pos.k);
    const g = iso(pos.x + 0.5 + p.jx, pos.y + 0.5 + p.jy, z);
    const child = (a.age ?? 20) < 18;
    const s = clamp(camera.zoom, 0.3, 3.2) * (child ? 0.62 + (a.age || 0) / 48 : 1);
    if (g.x < -80 || g.y < -80 || g.x > width + 80 || g.y > height + 80) return;
    const fresh = a.activity && serverNow() - a.activity.at < workMs * 1.6 + 1200;
    let kind = pos.moving ? 'walk' : activityKind(a, fresh);
    if (!pos.moving && a.activity?.kind === 'rest' && serverNow() - a.activity.at < workMs * 2.5 + 1500) kind = 'sleep';
    const L = p.look, time = t / 1000;
    hits.push({ id: a.id, x: g.x, y: g.y - 14 * s, r: Math.max(16, 16 * s) });
    if (camera.zoom < 0.28) {
      const r = 4.5 + (sel ? 2 : 0);
      ctx.fillStyle = 'rgba(255,240,200,0.25)'; ctx.beginPath(); ctx.arc(g.x, g.y - 4, r + 4 + Math.sin(time * 3) * 1.5, 0, tau); ctx.fill();
      ctx.fillStyle = L.shirt; ctx.beginPath(); ctx.arc(g.x, g.y - 4, r, 0, tau); ctx.fill();
      ctx.strokeStyle = atWar ? '#ff6b57' : '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
      return;
    }
    // ground marks
    if (sel) {
      ctx.strokeStyle = `rgba(255,232,150,${0.65 + Math.sin(time * 4) * 0.25})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(g.x, g.y, 13 * s, 6 * s, 0, 0, tau); ctx.stroke();
    }
    if (atWar) { ctx.fillStyle = 'rgba(255,80,60,0.25)'; ctx.beginPath(); ctx.ellipse(g.x, g.y, 11 * s, 5 * s, 0, 0, tau); ctx.fill(); }
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(g.x, g.y, 7 * s, 3 * s, 0, 0, tau); ctx.fill();

    const pants = '#3d4250';
    if (kind === 'sleep') {
      // lying on a bedroll
      ctx.fillStyle = '#7c5b3c'; ctx.beginPath(); ctx.ellipse(g.x, g.y - 1 * s, 12 * s, 4 * s, 0, 0, tau); ctx.fill();
      ctx.fillStyle = L.shirt; ctx.beginPath(); ctx.ellipse(g.x + 1 * s, g.y - 3 * s, 8 * s, 3.4 * s, 0, 0, tau); ctx.fill();
      ctx.fillStyle = L.skin; ctx.beginPath(); ctx.arc(g.x - 8 * s, g.y - 3.5 * s, 3.4 * s, 0, tau); ctx.fill();
      ctx.fillStyle = L.hair; ctx.beginPath(); ctx.arc(g.x - 9.4 * s, g.y - 3.8 * s, 3 * s, Math.PI * 0.6, Math.PI * 1.6); ctx.fill();
      ctx.fillStyle = 'rgba(240,248,255,0.9)'; ctx.font = `600 ${Math.round(8 * s + 3)}px system-ui`;
      for (let i = 0; i < 3; i++) { const k = (time * 0.6 + i / 3) % 1; ctx.globalAlpha = 1 - k; ctx.fillText('z', g.x - 6 * s + k * 10 * s, g.y - 10 * s - k * 18 * s); }
      ctx.globalAlpha = 1;
      return drawLabel(a, g, s, sel, 10);
    }
    ctx.save(); ctx.translate(g.x, g.y); ctx.scale(p.dir, 1);
    const walk = kind === 'walk' ? Math.sin(time * 11) : 0;
    const crouch = kind === 'pick' || kind === 'care' ? 4 * s : 0;
    const bob = kind === 'walk' ? Math.abs(Math.cos(time * 11)) * 1.2 * s : 0;
    // legs
    line(-1.8 * s, -9 * s + crouch, -1.8 * s + walk * 3 * s, crouch ? -1 * s : 0, pants, 2.6 * s);
    line(1.8 * s, -9 * s + crouch, 1.8 * s - walk * 3 * s, crouch ? -1 * s : 0, pants, 2.6 * s);
    const by = -bob + crouch;
    // body
    ctx.fillStyle = L.shirt; ctx.beginPath();
    ctx.moveTo(-4.2 * s, -9 * s + by); ctx.lineTo(-3.6 * s, -18.5 * s + by); ctx.quadraticCurveTo(0, -20.5 * s + by, 3.6 * s, -18.5 * s + by); ctx.lineTo(4.2 * s, -9 * s + by); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(-4.2 * s, -10.5 * s + by, 8.4 * s, 1.5 * s);
    // back arm
    const shoulder = { x: -3 * s, y: -17 * s + by };
    line(shoulder.x, shoulder.y, shoulder.x - walk * 2.5 * s, shoulder.y + 7 * s, L.skin, 2 * s);
    // front arm + tools
    const fs = { x: 3 * s, y: -17 * s + by };
    let hand = { x: fs.x + walk * 2.5 * s, y: fs.y + 7 * s };
    const swing = Math.sin(time * 7.5);
    if (kind === 'chop' || kind === 'mine' || kind === 'build' || kind === 'fight' || kind === 'defend') {
      const speed = kind === 'build' ? 11 : kind === 'fight' ? 9 : 7;
      const ang = -2.1 + (Math.sin(time * speed) * 0.5 + 0.5) * 2.0;
      hand = { x: fs.x + Math.cos(ang) * 7 * s, y: fs.y + Math.sin(ang) * 7 * s };
      line(fs.x, fs.y, hand.x, hand.y, L.skin, 2 * s);
      const tipAng = ang - 0.25, len = (kind === 'build' ? 7 : 10) * s;
      const tip = { x: hand.x + Math.cos(tipAng) * len, y: hand.y + Math.sin(tipAng) * len };
      if (kind === 'fight' || kind === 'defend') {
        line(hand.x, hand.y, tip.x + Math.cos(tipAng) * 3 * s, tip.y + Math.sin(tipAng) * 3 * s, '#d8dde3', 1.6 * s);
        if (kind === 'defend') { ctx.fillStyle = '#8c6239'; ctx.beginPath(); ctx.arc(-5 * s, -13 * s + by, 4.5 * s, 0, tau); ctx.fill(); }
      } else {
        line(hand.x, hand.y, tip.x, tip.y, '#7a5532', 1.5 * s);
        ctx.fillStyle = kind === 'chop' ? '#c9ced4' : kind === 'mine' ? '#9aa1a8' : '#6d7178';
        ctx.save(); ctx.translate(tip.x, tip.y); ctx.rotate(tipAng);
        if (kind === 'mine') { ctx.beginPath(); ctx.moveTo(-1, -5 * s); ctx.quadraticCurveTo(2 * s, 0, -1, 5 * s); ctx.lineTo(0.5 * s, 0); ctx.closePath(); ctx.fill(); }
        else ctx.fillRect(-1.5 * s, -2.6 * s, 3 * s, 5.2 * s);
        ctx.restore();
      }
      const impact = Math.sin(time * speed) > 0.93;
      if (impact && Math.random() < 0.5) emit(g.x + p.dir * 10 * s, g.y - 3 * s, kind === 'chop' ? '#c9a074' : kind === 'mine' ? '#d6d8d0' : kind === 'fight' ? '#ff6b57' : '#cdb894', 2);
    } else if (kind === 'pick' || kind === 'care') {
      hand = { x: fs.x + 4 * s, y: fs.y + 9 * s + Math.sin(time * 5) * 1 * s };
      line(fs.x, fs.y, hand.x, hand.y, L.skin, 2 * s);
      if (Math.random() < 0.03) emit(g.x + p.dir * 8 * s, g.y - 2 * s, a.activity?.material === 'fiber' ? '#b5c97a' : '#d23a4a', 1, 0.5);
    } else if (kind === 'drink' || kind === 'eat') {
      hand = { x: 1.5 * s, y: -21 * s + by };
      line(fs.x, fs.y, hand.x, hand.y, L.skin, 2 * s);
      ctx.fillStyle = kind === 'drink' ? '#8a6a48' : '#d23a4a'; ctx.beginPath(); ctx.arc(hand.x + 1 * s, hand.y, 1.8 * s, 0, tau); ctx.fill();
    } else if (kind === 'fetch') {
      hand = { x: fs.x + 3 * s, y: fs.y + 8 * s }; line(fs.x, fs.y, hand.x, hand.y, L.skin, 2 * s);
      ctx.fillStyle = '#8a6a48'; ctx.fillRect(hand.x - 2 * s, hand.y, 4 * s, 4 * s); ctx.fillStyle = '#7fd0f0'; ctx.fillRect(hand.x - 1.6 * s, hand.y + 0.4 * s, 3.2 * s, 1.2 * s);
    } else if (kind === 'talk' || kind === 'trade' || kind === 'give' || kind === 'think') {
      hand = { x: fs.x + 5 * s, y: fs.y + 2 * s + Math.sin(time * 6) * 2 * s }; line(fs.x, fs.y, hand.x, hand.y, L.skin, 2 * s);
      if (kind === 'give') { ctx.fillStyle = '#b08850'; ctx.fillRect(hand.x, hand.y - 2 * s, 4 * s, 3.5 * s); }
    } else if (kind === 'tinker') {
      hand = { x: fs.x + 4 * s, y: fs.y + 3 * s }; line(fs.x, fs.y, hand.x, hand.y, L.skin, 2 * s);
      ctx.fillStyle = '#9ee6d6'; ctx.beginPath(); ctx.moveTo(hand.x, hand.y - 4 * s); ctx.lineTo(hand.x + 3 * s, hand.y + 1 * s); ctx.lineTo(hand.x - 3 * s, hand.y + 1 * s); ctx.closePath(); ctx.fill();
      if (Math.random() < 0.15) emit(g.x + p.dir * 7 * s, g.y - 20 * s, ['#9ee6d6', '#f3e37c', '#d9a4f0'][Math.random() * 3 | 0], 1, 0.4);
    } else if (kind === 'flag') {
      hand = { x: fs.x + 3 * s, y: fs.y + 1 * s }; line(fs.x, fs.y, hand.x, hand.y, L.skin, 2 * s);
      line(hand.x, hand.y + 6 * s, hand.x, hand.y - 12 * s, '#5a412c', 1.2 * s);
      polygon(ctx, [{ x: hand.x, y: hand.y - 12 * s }, { x: hand.x + 8 * s, y: hand.y - 10 * s + swing * s }, { x: hand.x, y: hand.y - 7 * s }], '#e2b84c');
    } else {
      line(fs.x, fs.y, hand.x, hand.y, L.skin, 2 * s);
    }
    // head
    const hy = -23 * s + by;
    ctx.fillStyle = L.skin; ctx.beginPath(); ctx.arc(0, hy, 4 * s, 0, tau); ctx.fill();
    ctx.fillStyle = L.hair; ctx.beginPath(); ctx.arc(-0.4 * s, hy - 0.8 * s, 4.2 * s, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    if (L.long) ctx.fillRect(-4.4 * s, hy - 1 * s, 2.6 * s, 6 * s);
    if (s > 0.9) { ctx.fillStyle = '#1d1d1d'; ctx.fillRect(1.6 * s, hy - 0.4 * s, 1 * s, 1.2 * s); }
    ctx.restore();

    // status above the head
    const headTop = g.y - 30 * s;
    const showsLabel = sel || a.id === hoverId || camera.zoom >= 0.55;
    if (kind === 'talk' || p.bubble?.until > t) drawBubble(g.x, headTop - (showsLabel ? 18 : 2), p.bubble?.until > t ? p.bubble.text : '…', s);
    else if (kind === 'think') icon(g.x, headTop - 6, '💡', s);
    else if (kind === 'trade') icon(g.x, headTop - 6, '🪙', s);
    else if (kind === 'love' || kind === 'care') icon(g.x, headTop - 6 - Math.sin(time * 3) * 2, '❤️', s);
    else if (kind === 'drink' || kind === 'fetch') icon(g.x, headTop - 6, '💧', s);
    else if ((a.health ?? 100) < 35) icon(g.x, headTop - 6, '🩹', s, 'rgba(120,20,20,0.75)');
    else if ((a.needs?.thirst || 0) > 75) icon(g.x, headTop - 6, '💧', s, 'rgba(120,60,20,0.75)');
    else if ((a.needs?.hunger || 0) > 75) icon(g.x, headTop - 6, '🍖', s, 'rgba(120,60,20,0.75)');
    else if ((a.needs?.energy ?? 100) < 18) icon(g.x, headTop - 6, '😴', s);
    else if (a.pregnancy) icon(g.x, headTop - 6, '👶', s);
    drawLabel(a, g, s, sel, 31);
  }
  function drawBubble(x, y, text, s) {
    const max = camera.zoom > 0.9 ? 44 : 18;
    const t = text.length > max ? text.slice(0, max - 1) + '…' : text;
    ctx.font = `500 ${camera.zoom > 1.4 ? 12 : 11}px system-ui, sans-serif`;
    const w = Math.min(260, ctx.measureText(t).width + 14), h = 20;
    const bx = x - w / 2, by = y - h - 6;
    ctx.fillStyle = 'rgba(255,253,245,0.96)'; ctx.strokeStyle = 'rgba(30,40,40,0.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, w, h, 9) : ctx.rect(bx, by, w, h); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 4, by + h - 0.5); ctx.lineTo(x, by + h + 6); ctx.lineTo(x + 4, by + h - 0.5); ctx.fill();
    ctx.fillStyle = '#1f2a2c'; ctx.textAlign = 'center'; ctx.fillText(t, x, by + 14); ctx.textAlign = 'left';
  }
  function drawLabel(a, g, s, sel, lift) {
    const show = sel || a.id === hoverId || camera.zoom >= 0.55;
    if (!show) return;
    const y = g.y - lift * s - 14;
    ctx.font = `600 ${sel ? 12 : 11}px system-ui, sans-serif`;
    const w = ctx.measureText(a.name).width + 12;
    ctx.fillStyle = sel ? 'rgba(255,226,140,0.95)' : 'rgba(10,22,28,0.78)';
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(g.x - w / 2, y - 12, w, 16, 8) : ctx.rect(g.x - w / 2, y - 12, w, 16); ctx.fill();
    ctx.fillStyle = sel ? '#1b2422' : '#fff6e2'; ctx.textAlign = 'center'; ctx.fillText(a.name, g.x, y); ctx.textAlign = 'left';
    const hp = clamp(a.health ?? 100, 0, 100);
    if (hp < 100 || sel) {
      ctx.fillStyle = 'rgba(10,20,24,0.8)'; ctx.fillRect(g.x - 12, y + 6, 24, 3);
      ctx.fillStyle = hp < 40 ? '#ef907a' : '#7fdca2'; ctx.fillRect(g.x - 12, y + 6, 24 * hp / 100, 3);
    }
  }
  function drawGrave(a) {
    const g = iso(a.x + 0.5, a.y + 0.5, relief(a.x, a.y)), s = clamp(camera.zoom, 0.4, 2.5);
    if (camera.zoom < 0.3 || g.x < -40 || g.x > width + 40 || g.y < -40 || g.y > height + 40) return;
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(g.x, g.y, 6 * s, 2.5 * s, 0, 0, tau); ctx.fill();
    ctx.fillStyle = '#a9aaa2'; ctx.fillRect(g.x - 1.2 * s, g.y - 11 * s, 2.4 * s, 11 * s); ctx.fillRect(g.x - 4 * s, g.y - 8.5 * s, 8 * s, 2.2 * s);
    if (camera.zoom > 1 || a.id === hoverId) { ctx.font = '10px system-ui'; ctx.fillStyle = 'rgba(230,230,220,0.8)'; ctx.textAlign = 'center'; ctx.fillText(a.name, g.x, g.y - 14 * s); ctx.textAlign = 'left'; }
  }
  function drawVehicle(v, t) {
    const z = relief(v.x, v.y), g = iso(v.x + 0.5, v.y + 0.5, z), s = clamp(camera.zoom, 0.4, 2.5), time = t / 1000;
    if (g.x < -40 || g.x > width + 40 || g.y < -60 || g.y > height + 40) return;
    if (v.medium === 'water') {
      const bob = Math.sin(time * 2 + strHash(v.id) % 7) * 1.2 * s;
      polygon(ctx, [{ x: g.x - 11 * s, y: g.y - 3 * s + bob }, { x: g.x + 11 * s, y: g.y - 3 * s + bob }, { x: g.x + 7 * s, y: g.y + 2 * s + bob }, { x: g.x - 7 * s, y: g.y + 2 * s + bob }], '#7a5532');
      line(g.x, g.y - 3 * s + bob, g.x, g.y - 20 * s + bob, '#5a412c', 1.2 * s);
      polygon(ctx, [{ x: g.x + 0.5 * s, y: g.y - 19 * s + bob }, { x: g.x + 9 * s, y: g.y - 6 * s + bob }, { x: g.x + 0.5 * s, y: g.y - 5 * s + bob }], '#f2ead6');
    } else if (v.medium === 'air') {
      const fl = Math.sin(time * 1.4) * 3 * s;
      ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.beginPath(); ctx.ellipse(g.x, g.y, 7 * s, 3 * s, 0, 0, tau); ctx.fill();
      ctx.fillStyle = '#d9643f'; ctx.beginPath(); ctx.arc(g.x, g.y - 34 * s + fl, 9 * s, 0, tau); ctx.fill();
      ctx.fillStyle = '#f2c04c'; ctx.beginPath(); ctx.ellipse(g.x, g.y - 34 * s + fl, 3.5 * s, 9 * s, 0, 0, tau); ctx.fill();
      ctx.fillStyle = '#7a5532'; ctx.fillRect(g.x - 3 * s, g.y - 22 * s + fl, 6 * s, 4 * s);
    } else {
      ctx.fillStyle = '#8b6440'; ctx.fillRect(g.x - 8 * s, g.y - 9 * s, 16 * s, 6 * s);
      ctx.fillStyle = '#3a2a1e'; for (const dx of [-5, 5]) { ctx.beginPath(); ctx.arc(g.x + dx * s, g.y - 2 * s, 3 * s, 0, tau); ctx.fill(); }
    }
  }

  // ---------------------------------------------------------------- sky
  function worldHour() {
    const t = clock();
    if (!Number.isFinite(t)) return 12;
    return (((t % 86400000) + 86400000) % 86400000) / 3600000;
  }
  function darkness(h) {
    if (h >= 7 && h <= 17.5) return 0;
    if (h > 17.5 && h < 20) return (h - 17.5) / 2.5;
    if (h >= 5 && h < 7) return 1 - (h - 5) / 2;
    return 1;
  }
  function drawSky(t, dt) {
    const kind = world?.climate?.weather || 'clear', h = worldHour(), dark = darkness(h);
    if (weather.kind !== kind) { weather.kind = kind; weather.drops = []; }
    const wet = kind === 'rain' || kind === 'storm', snowy = kind === 'snow';
    // overcast tint
    const grey = { cloudy: 0.12, rain: 0.18, storm: 0.3, fog: 0.08, snow: 0.1 }[kind] || 0;
    if (grey) { ctx.fillStyle = `rgba(40,52,64,${grey})`; ctx.fillRect(0, 0, width, height); }
    if (kind === 'heatwave') { ctx.fillStyle = 'rgba(255,170,60,0.08)'; ctx.fillRect(0, 0, width, height); }
    // drifting cloud shadows
    if (['cloudy', 'rain', 'storm', 'clear'].includes(kind) && camera.zoom > 0.3) {
      const n = kind === 'clear' ? 2 : 4;
      ctx.fillStyle = `rgba(0,0,0,${kind === 'clear' ? 0.05 : 0.08})`;
      for (let i = 0; i < n; i++) {
        const x = ((t / 1000 * 14 + i * 397) % (width + 500)) - 250, y = (i * 173) % Math.max(1, height);
        ctx.beginPath(); ctx.ellipse(x, y, 160, 60, 0, 0, tau); ctx.ellipse(x + 90, y + 25, 120, 50, 0, 0, tau); ctx.fill();
      }
    }
    // precipitation
    if (wet || snowy) {
      const target = Math.round((kind === 'storm' ? 260 : wet ? 160 : 140) * Math.min(1.6, width * height / 600000));
      while (weather.drops.length < target) weather.drops.push({ x: Math.random() * width, y: Math.random() * height, v: 0.6 + Math.random() * 0.6, ph: Math.random() * tau });
      if (wet) {
        ctx.strokeStyle = 'rgba(190,215,235,0.45)'; ctx.lineWidth = 1; ctx.beginPath();
        for (const d of weather.drops) {
          d.y += dt * 620 * d.v; d.x -= dt * 120 * d.v; if (d.y > height) { d.y = -10; d.x = Math.random() * (width + 100); }
          ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + 3, d.y - 12);
        }
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        for (const d of weather.drops) {
          d.y += dt * 40 * d.v; d.x += Math.sin(t / 900 + d.ph) * dt * 18; if (d.y > height) { d.y = -5; d.x = Math.random() * width; }
          ctx.beginPath(); ctx.arc(d.x, d.y, 1.4 * d.v + 0.5, 0, tau); ctx.fill();
        }
      }
    }
    if (kind === 'fog') {
      const gr = ctx.createLinearGradient(0, 0, 0, height); gr.addColorStop(0, 'rgba(220,226,230,0.42)'); gr.addColorStop(1, 'rgba(220,226,230,0.18)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, width, height);
    }
    if (kind === 'storm') {
      if (t > weather.nextFlash) { weather.flash = t; weather.nextFlash = t + 5000 + Math.random() * 9000; }
      const f = (t - weather.flash) / 160;
      if (f < 1) { ctx.fillStyle = `rgba(235,240,255,${0.35 * (1 - f)})`; ctx.fillRect(0, 0, width, height); }
    }
    // day and night
    const dusk = h > 16.5 && h < 20 ? Math.sin((h - 16.5) / 3.5 * Math.PI) : h > 4.5 && h < 7.5 ? Math.sin((h - 4.5) / 3 * Math.PI) : 0;
    if (dusk > 0) { ctx.fillStyle = `rgba(255,130,60,${0.12 * dusk})`; ctx.fillRect(0, 0, width, height); }
    if (dark > 0) {
      ctx.fillStyle = `rgba(8,16,44,${0.46 * dark})`; ctx.fillRect(0, 0, width, height);
      drawLights(dark, t);
    }
  }
  function drawLights(dark, t) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const glow = (x, y, r, a, color = '255,180,90') => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${color},${a})`); g.addColorStop(1, `rgba(${color},0)`);
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    const s = clamp(camera.zoom, 0.4, 3);
    const homes = new Set((world?.agents || []).filter(a => a.alive && a.homeId).map(a => a.homeId));
    for (const b of world?.buildings || []) {
      const p = iso(b.x + 0.5, b.y + 0.5, relief(b.x, b.y));
      if (p.x < -60 || p.x > width + 60 || p.y < -60 || p.y > height + 60) continue;
      glow(p.x + 4 * s, p.y - 8 * s, Math.min(70, (homes.has(b.id) ? 30 : 16) * s), 0.34 * dark * (0.85 + Math.sin(t / 300 + b.x) * 0.08));
    }
    for (const p of people.values()) {
      if (!p.data.alive) continue;
      const pos = position(p, t), g = iso(pos.x + 0.5, pos.y + 0.5, relief(pos.x, pos.y));
      glow(g.x, g.y - 10 * s, Math.min(50, 22 * s), 0.22 * dark, '255,210,140');
    }
    ctx.restore();
  }
  function drawBirds(t, dt) {
    if (darkness(worldHour()) > 0.5 || camera.zoom < 0.35 || ['storm', 'snow'].includes(world?.climate?.weather)) return;
    if (t > nextBirds) {
      nextBirds = t + 12000 + Math.random() * 16000;
      const y = height * (0.1 + Math.random() * 0.5), n = 3 + (Math.random() * 4 | 0);
      for (let i = 0; i < n; i++) birds.push({ x: -30 - i * 18, y: y + (i % 2 ? 10 : -10) * (i / 2), v: 60 + Math.random() * 20, ph: Math.random() * tau });
    }
    ctx.strokeStyle = 'rgba(30,30,30,0.65)'; ctx.lineWidth = 1.3;
    for (const b of birds) {
      b.x += b.v * dt; b.y += Math.sin(t / 700 + b.ph) * 0.2;
      const f = Math.sin(t / 110 + b.ph) * 3;
      ctx.beginPath(); ctx.moveTo(b.x - 5, b.y - f); ctx.lineTo(b.x, b.y); ctx.lineTo(b.x + 5, b.y - f); ctx.stroke();
    }
    birds = birds.filter(b => b.x < width + 50);
  }
  function drawWater(t) {
    if (!water.length || camera.zoom < 0.5) return;
    ctx.strokeStyle = 'rgba(235,252,255,0.55)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (const w of water) {
      const k = (t / 2600 + w.seed) % 1;
      if (k > 0.5) continue;
      const p = iso(w.x + 0.5, w.y + 0.5, 0), s = camera.zoom, a = Math.sin(k * 2 * Math.PI);
      ctx.moveTo(p.x - 5 * s * a, p.y); ctx.lineTo(p.x + 5 * s * a, p.y);
    }
    ctx.stroke();
  }
  function drawSmoke(t) {
    if (camera.zoom < 0.5) return;
    const homes = new Set((world?.agents || []).filter(a => a.alive && a.homeId).map(a => a.homeId));
    const s = camera.zoom;
    for (const b of world?.buildings || []) {
      if (!homes.has(b.id) && b.purpose !== 'workshop') continue;
      const p = iso(b.x + 0.5, b.y + 0.5, relief(b.x, b.y));
      if (p.x < -40 || p.x > width + 40 || p.y < -80 || p.y > height + 40) continue;
      for (let i = 0; i < 4; i++) {
        const k = (t / 3200 + i / 4) % 1;
        ctx.fillStyle = `rgba(220,220,220,${0.32 * (1 - k)})`;
        ctx.beginPath(); ctx.arc(p.x + 6.5 * s + Math.sin(k * 5 + i) * 4 * s, p.y - 22 * s - k * 26 * s, (2 + k * 5) * s, 0, tau); ctx.fill();
      }
    }
  }
  function drawParticles(dt) {
    for (const p of particles) {
      p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt;
      ctx.globalAlpha = clamp(1 - p.age / p.life, 0, 1); ctx.fillStyle = p.color; ctx.fillRect(p.x - 1, p.y - 1, 2.2, 2.2);
    }
    ctx.globalAlpha = 1; particles = particles.filter(p => p.age < p.life);
  }
  function drawTrails(t) {
    if (camera.zoom < 0.5) return;
    for (const p of people.values()) {
      if (!p.data.alive || !p.trail.length) continue;
      const n = p.trail.length;
      p.trail.forEach((q, i) => {
        const g = iso(q.x + 0.5, q.y + 0.5, relief(q.x, q.y));
        ctx.fillStyle = `rgba(250,236,200,${0.06 + 0.22 * i / n})`;
        ctx.beginPath(); ctx.ellipse(g.x, g.y, 2 * camera.zoom, 1 * camera.zoom, 0, 0, tau); ctx.fill();
      });
    }
  }
  function drawCampfires(t) {
    if (camera.zoom < 0.45) return;
    for (const p of people.values()) {
      const a = p.data;
      if (!a.alive || a.activity?.kind !== 'rest' || serverNow() - a.activity.at > workMs * 2.5 + 1500) continue;
      if (a.homeId && (world?.buildings || []).some(b => b.id === a.homeId && Math.abs(b.x - a.x) + Math.abs(b.y - a.y) <= 4)) continue;
      const g = iso(p.to.x + 0.5, p.to.y + 0.5, relief(p.to.x, p.to.y)), s = camera.zoom;
      const fx = g.x + 12 * s, fy = g.y + 2 * s;
      line(fx - 4 * s, fy, fx + 4 * s, fy - 1 * s, '#5a412c', 1.6 * s); line(fx - 4 * s, fy - 1 * s, fx + 4 * s, fy, '#5a412c', 1.6 * s);
      const fl = Math.sin(t / 90) * 1 * s;
      polygon(ctx, [{ x: fx - 3 * s, y: fy - 1 * s }, { x: fx + fl, y: fy - 9 * s }, { x: fx + 3 * s, y: fy - 1 * s }], '#f39a32');
      polygon(ctx, [{ x: fx - 1.5 * s, y: fy - 1 * s }, { x: fx - fl * 0.5, y: fy - 5.5 * s }, { x: fx + 1.5 * s, y: fy - 1 * s }], '#ffe08a');
      if (Math.random() < 0.08) particles.push({ x: fx, y: fy - 8 * s, vx: (Math.random() - 0.5) * 10, vy: -30, life: 0.8, age: 0, color: '#ffb347' });
    }
  }

  // ---------------------------------------------------------------- minimap
  function miniLayout() {
    const M = width < 420 ? 104 : width < 800 ? 132 : 168;
    return { M, cx: width - M / 2 - 12, cy: height - M / 4 - 14 };
  }
  function buildMinimap() {
    const el = document.createElement('canvas'); el.width = SIZE / 2; el.height = SIZE / 2;
    const c = el.getContext('2d'), img = c.createImageData(SIZE / 2, SIZE / 2);
    for (let v = 0; v < SIZE / 2; v++) for (let u = 0; u < SIZE / 2; u++) {
      const x = u * 2, y = v * 2, t = tileType(x, y), col = tileColor(t, x, y), lit = t === 'water' ? 1 : light(x, y), i = (v * SIZE / 2 + u) * 4;
      img.data[i] = clamp(col[0] * lit, 0, 255); img.data[i + 1] = clamp(col[1] * lit, 0, 255); img.data[i + 2] = clamp(col[2] * lit, 0, 255); img.data[i + 3] = 255;
    }
    c.putImageData(img, 0, 0); minimap = { canvas: el, season: season() };
  }
  function toMini(x, y, L) { return { x: L.cx + (x - y) * (L.M / 2) / SIZE, y: L.cy - L.M / 4 + (x + y) * (L.M / 4) / SIZE }; }
  function fromMini(px, py, L) {
    const a = (px - L.cx) / (L.M / 2) * SIZE, b = (py - (L.cy - L.M / 4)) / (L.M / 4) * SIZE;
    return { x: (a + b) / 2, y: (b - a) / 2 };
  }
  function drawMinimap(ratio, t) {
    if (!hasDOM || width < 300 || height < 220) return;
    if (!minimap || minimap.season !== season()) buildMinimap();
    const L = miniLayout(), { M, cx, cy } = L;
    ctx.save();
    ctx.fillStyle = 'rgba(8,20,26,0.72)'; ctx.strokeStyle = 'rgba(255,240,200,0.35)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cx, cy - M / 4 - 6); ctx.lineTo(cx + M / 2 + 8, cy); ctx.lineTo(cx, cy + M / 4 + 6); ctx.lineTo(cx - M / 2 - 8, cy); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.setTransform(ratio * M / SIZE, ratio * M / (2 * SIZE), ratio * -M / SIZE, ratio * M / (2 * SIZE), ratio * cx, ratio * (cy - M / 4));
    ctx.imageSmoothingEnabled = true; ctx.drawImage(minimap.canvas, 0, 0);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    for (const b of world?.buildings || []) { const q = toMini(b.x, b.y, L); ctx.fillStyle = '#ffd877'; ctx.fillRect(q.x - 1.5, q.y - 1.5, 3, 3); }
    for (const p of people.values()) {
      if (!p.data.alive) continue;
      const q = toMini(p.to.x, p.to.y, L);
      ctx.fillStyle = p.id === selectedId ? '#fff1b0' : p.look.shirt; ctx.beginPath(); ctx.arc(q.x, q.y, p.id === selectedId ? 3.2 : 2.3, 0, tau); ctx.fill();
      ctx.strokeStyle = '#0b1a1f'; ctx.lineWidth = 0.8; ctx.stroke();
    }
    const view = [[0, 0], [width, 0], [width, height], [0, height]].map(([x, y]) => unproject(x, y)).map(p => toMini(clamp(p.x, -40, SIZE + 40), clamp(p.y, -40, SIZE + 40), L));
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.2; ctx.beginPath(); view.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.stroke();
    ctx.restore();
  }
  function inMinimap(px, py) {
    if (!hasDOM || width < 300 || height < 220) return null;
    const L = miniLayout();
    const inside = Math.abs(px - L.cx) / (L.M / 2 + 8) + Math.abs(py - L.cy) / (L.M / 4 + 6) <= 1;
    return inside ? fromMini(px, py, L) : null;
  }

  // ---------------------------------------------------------------- frame
  function render() {
    frame = null;
    if (!world) return;
    const t = nowMs(), dt = Math.min(0.1, (t - (lastFrame || t)) / 1000); lastFrame = t;
    const ratio = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2);
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    }
    // smooth follow
    if (follow && selectedId && people.has(selectedId)) {
      const p = position(people.get(selectedId), t);
      camera.x = lerp(camera.x, p.x + 0.5, Math.min(1, dt * 3)); camera.y = lerp(camera.y, p.y + 0.5, Math.min(1, dt * 3));
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, '#0d2a38'); gradient.addColorStop(1, '#173a44');
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, width, height);
    let step;
    if (hasDOM) {
      const stale = bufferStale();
      if (stale) renderBuffer(ratio);
      blitBuffer(); step = buffer.step;
    } else {
      const result = paintTerrain(ctx, { ...camera }, width, height, 4500);
      step = result.step; water = result.sampled;
    }
    drawWater(t);
    drawTrails(t);
    drawSmoke(t);
    drawCampfires(t);
    for (const v of world.vehicles || []) drawVehicle(v, t);
    for (const a of world.agents || []) if (!a.alive) drawGrave(a);
    hits = [];
    const atWar = new Set((world.wars || []).filter(w => w.status === 'active').flatMap(w => [w.sideA, w.sideB]));
    const living = [...people.values()].filter(p => p.data.alive).sort((p, q) => (p.to.x + p.to.y) - (q.to.x + q.to.y));
    for (const p of living) if (p.id !== selectedId) drawPerson(p, t, false, p.data.factionId && atWar.has(p.data.factionId));
    const sel = people.get(selectedId); if (sel?.data.alive) drawPerson(sel, t, true, sel.data.factionId && atWar.has(sel.data.factionId));
    drawParticles(dt);
    drawBirds(t, dt);
    drawSky(t, dt);
    if (camera.zoom > 1.2) {
      ctx.font = '600 11px system-ui, sans-serif'; ctx.textAlign = 'center';
      const placed = [];
      for (const b of world.buildings || []) {
        const p = iso(b.x + 0.5, b.y + 0.5, relief(b.x, b.y)); if (p.x < -60 || p.x > width + 60 || p.y < -40 || p.y > height + 40) continue;
        const w = ctx.measureText(b.name).width + 10;
        // skip labels that would collide with one already drawn
        if (placed.some(q => Math.abs(q.x - p.x) < (q.w + w) / 2 && Math.abs(q.y - p.y) < 17)) continue;
        placed.push({ x: p.x, y: p.y, w });
        ctx.fillStyle = 'rgba(10,22,28,0.6)'; ctx.fillRect(p.x - w / 2, p.y + 8, w, 15);
        ctx.fillStyle = '#f6e7c1'; ctx.fillText(b.name, p.x, p.y + 19);
      }
      ctx.textAlign = 'left';
    }
    if (camera.zoom > 0.3) for (const c of world.colonies || []) {
      const p = iso(c.x + 0.5, c.y + 0.5, relief(c.x, c.y)); if (p.x < -60 || p.x > width + 60 || p.y < -60 || p.y > height + 60) continue;
      ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,226,140,0.95)';
      ctx.fillText('⚑ ' + c.name, p.x, p.y - 30 * Math.max(0.5, camera.zoom)); ctx.textAlign = 'left';
    }
    drawMinimap(ratio, t);
    ctx.fillStyle = 'rgba(230,240,235,0.75)'; ctx.font = '11px system-ui, sans-serif';
    const centre = unproject(width / 2, height / 2);
    ctx.fillText(`${Math.round(clamp(centre.x, 0, SIZE))}, ${Math.round(clamp(centre.y, 0, SIZE))} · ${step > 1 ? 'Regional view' : camera.zoom < 0.42 ? 'Landscape view' : 'Close view'}`, 12, height - 12);
    if (looping) schedule();
  }
  function schedule() {
    if (frame || typeof requestAnimationFrame !== 'function') return;
    frame = requestAnimationFrame(() => {
      frame = null;
      // ~40 fps cap keeps phones cool; the browser pauses hidden tabs anyway.
      if (looping && nowMs() - lastFrame < 22) return schedule();
      render();
    });
  }
  const draw = () => schedule();
  if (hasDOM && typeof requestAnimationFrame === 'function') {
    looping = true;
    document.addEventListener?.('visibilitychange', () => { looping = !document.hidden; if (looping) { lastFrame = nowMs(); schedule(); } });
  }

  // ---------------------------------------------------------------- input
  function zoomTo(value, x = width / 2, y = height / 2) {
    const before = unproject(x, y); camera.zoom = Math.max(0.008, Math.min(4, value));
    const after = unproject(x, y); camera.x += before.x - after.x; camera.y += before.y - after.y;
    lastInteraction = nowMs();
    onZoom(Math.round(camera.zoom * 100)); draw();
  }
  function center(x, y) { camera.x = x; camera.y = y; draw(); }
  function focus() {
    follow = false;
    const agents = world?.agents.filter(a => a.alive) || [];
    if (agents.length) { camera.x = agents.reduce((s, a) => s + a.x, 0) / agents.length + 0.5; camera.y = agents.reduce((s, a) => s + a.y, 0) / agents.length + 0.5; }
    zoomTo(1);
  }
  function overview() { follow = false; camera.x = SIZE / 2; camera.y = SIZE / 2; zoomTo(Math.min(width / (SIZE * 36), height / (SIZE * 18)) * 0.9); }
  const point = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function gesture() {
    const p = [...pointers.values()];
    return p.length > 1 ? { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2, d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) } : p[0];
  }
  function hitTest(p) {
    let best = null, bestD = Infinity;
    for (const h of hits) { const d = Math.hypot(h.x - p.x, h.y - p.y); if (d < h.r && d < bestD) { best = h; bestD = d; } }
    if (!best && world) {
      // fall back to a geometric test (used before the first animated frame)
      for (const a of world.agents.filter(a => a.alive)) {
        const g = iso(a.x + 0.5, a.y + 0.5, relief(a.x, a.y)), d = Math.hypot(g.x - p.x, g.y - 8 - p.y);
        if (d < 25 && d < bestD) { best = { id: a.id }; bestD = d; }
      }
    }
    return best && world.agents.find(a => a.id === best.id);
  }
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture?.(e.pointerId); pointers.set(e.pointerId, point(e)); previous = gesture(); moved = 0; lastInteraction = nowMs();
  });
  canvas.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) {
      if (e.clientX === undefined || !world) return;
      const hit = hitTest(point(e)), id = hit?.id || null;
      if (id !== hoverId) { hoverId = id; if (canvas.style) canvas.style.cursor = id ? 'pointer' : ''; draw(); }
      return;
    }
    pointers.set(e.pointerId, point(e)); const current = gesture();
    const dx = current.x - previous.x, dy = current.y - previous.y; moved += Math.abs(dx) + Math.abs(dy);
    if (moved > 6) follow = false;
    camera.x -= dx / (36 * camera.zoom) + dy / (18 * camera.zoom); camera.y += dx / (36 * camera.zoom) - dy / (18 * camera.zoom);
    if (current.d && previous.d) zoomTo(camera.zoom * current.d / previous.d, current.x, current.y);
    lastInteraction = nowMs();
    previous = current; draw();
  });
  function release(e) {
    if (pointers.size === 1 && moved < 6 && e.type === 'pointerup') {
      const p = point(e), mini = inMinimap(p.x, p.y);
      if (mini) { follow = false; center(clamp(mini.x, 0, SIZE), clamp(mini.y, 0, SIZE)); }
      else {
        const agent = hitTest(p);
        if (agent) { selectedId = agent.id; follow = true; onSelect(agent); }
        else if (selectedId) { selectedId = null; follow = false; onDeselect(); }
        draw();
      }
    }
    pointers.delete(e.pointerId); previous = gesture();
  }
  canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', () => { if (hoverId) { hoverId = null; draw(); } });
  canvas.addEventListener('wheel', e => { e.preventDefault(); const p = point(e); zoomTo(camera.zoom * Math.exp(-e.deltaY * 0.0015), p.x, p.y); }, { passive: false });
  canvas.addEventListener('keydown', e => {
    if (e.key === '+' || e.key === '=') zoomTo(camera.zoom * 1.3);
    else if (e.key === '-') zoomTo(camera.zoom / 1.3);
    else if (e.key === 'Home') focus();
    else if (e.key === 'Escape' && selectedId) { selectedId = null; follow = false; onDeselect(); draw(); }
    else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
      follow = false;
      camera.x += ({ ArrowRight: 1, ArrowLeft: -1, ArrowDown: 1, ArrowUp: -1 }[e.key]) * 3 / camera.zoom;
      camera.y += ({ ArrowRight: -1, ArrowLeft: 1, ArrowDown: 1, ArrowUp: -1 }[e.key]) * 3 / camera.zoom; draw();
    } else return; e.preventDefault();
  });
  new ResizeObserver(entries => { width = entries[0].contentRect.width; height = entries[0].contentRect.height; buffer && (buffer.cam = null); draw(); }).observe(canvas);

  function applyLive(data) {
    if (Number.isFinite(data.now)) serverOffset = data.now - Date.now();
    if (Number.isFinite(data.workIntervalMs)) workMs = data.workIntervalMs;
  }
  return {
    update(value) {
      // A slow full snapshot must not move people back behind a newer live update.
      if (world && Number.isFinite(value.now) && value.now < lastLiveNow) {
        const recent = new Map((world.agents || []).map(a => [a.id, a]));
        value = { ...value, agents: (value.agents || []).map(a => { const r = recent.get(a.id); return r ? { ...a, x: r.x, y: r.y, activity: r.activity, lastAction: r.lastAction, needs: r.needs, health: r.health, alive: r.alive } : a; }) };
      }
      world = { ...(world || {}), ...value };
      applyLive(value); syncPeople(world.agents);
      if (!initialized) { initialized = true; focus(); }
      draw();
    },
    // Frequent, lightweight updates: positions, actions, weather and structures.
    live(value) {
      if (!world || !Array.isArray(value.agents)) return;
      if (Number.isFinite(value.now)) { if (value.now < lastLiveNow) return; lastLiveNow = value.now; }
      applyLive(value);
      const full = new Map((world.agents || []).map(a => [a.id, a]));
      world = { ...world, ...value, agents: value.agents.map(a => ({ ...(full.get(a.id) || {}), ...a })) };
      syncPeople(world.agents); draw();
    },
    zoomIn: () => zoomTo(camera.zoom * 1.35), zoomOut: () => zoomTo(camera.zoom / 1.35), focus, overview,
    select(id, { follow: f = true, zoom } = {}) {
      selectedId = id; follow = !!id && f;
      const a = world?.agents.find(a => a.id === id);
      if (a && f) { camera.x = a.x + 0.5; camera.y = a.y + 0.5; if (zoom) zoomTo(zoom); }
      draw();
    },
    deselect() { selectedId = null; follow = false; draw(); },
    centerOn(x, y) { follow = false; center(x + 0.5, y + 0.5); },
    setClock(fn) { clock = fn; },
    get selected() { return selectedId; }
  };
}
