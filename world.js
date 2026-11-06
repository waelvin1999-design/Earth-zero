export const WORLD_SIZE = 512;
export const RAW_RESOURCES = ['wood','stone','water','clay','fiber','berries','sand','iron_ore','copper_ore','coal','salt'];
function hash(x, y) {
  let h = (x * 928371 + y * 19423 + x * y * 1277 + 8173) >>> 0;
  h ^= h << 13; h ^= h >>> 17; h ^= h << 5;
  return (h >>> 0) / 4294967295;
}
function noise(x, y, scale) {
  const ix = Math.floor(x / scale), iy = Math.floor(y / scale);
  let fx = x / scale - ix, fy = y / scale - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}
export function elevationAt(x, y) {
  return noise(x + 125, y + 317, 48) * 0.7 + noise(x + 881, y + 73, 14) * 0.3;
}
export function terrainAt(x, y) {
  // Preserve every tile of the original 22x22 world so saved agents keep their surroundings.
  if (x < 22 && y < 22 && x >= 0 && y >= 0) {
    const z = Math.round(hash(x, y) * 4294967295) % 100;
    return z < 13 ? 'water' : z < 39 ? 'forest' : z < 53 ? 'rock' : z < 61 ? 'clay' : 'grass';
  }
  const elevation = elevationAt(x, y);
  if (elevation < 0.34) return 'water';
  if (elevation < 0.38) return 'sand';
  if (elevation > 0.72) return 'snow';
  if (elevation > 0.61) return 'rock';
  const moisture = noise(x + 811, y + 461, 18);
  return moisture > 0.56 ? 'forest' : moisture < 0.27 ? 'clay' : 'grass';
}
export const TERRAIN_RESOURCES = {
  forest: ['wood','fiber','berries'], grass: ['fiber','berries','stone'],
  rock: ['stone','sand','iron_ore','copper_ore','coal'], clay: ['clay','water'],
  water: ['water','sand','salt'], sand: ['sand','salt','stone'], snow: ['water','stone']
};

// Climate is derived from the world clock, so every client and server agrees
// without storing a weather history. One season lasts seven world days.
export const WORLD_DAY_MS = 86400000;
export const SEASONS = ['spring','summer','autumn','winter'];
export const SEASON_DAYS = 7;
const WEATHER_TABLE = {
  spring: [['clear',4],['cloudy',3],['rain',3],['storm',1],['fog',1]],
  summer: [['clear',6],['cloudy',2],['rain',1],['storm',1],['heatwave',2]],
  autumn: [['clear',3],['cloudy',3],['rain',3],['storm',2],['fog',2]],
  winter: [['clear',3],['cloudy',2],['snow',4],['storm',1],['fog',1]]
};
export const WEATHER_EFFECTS = {
  clear:    { hunger:1,    thirst:1,   energy:1,   label:'Clear skies' },
  cloudy:   { hunger:1,    thirst:0.9, energy:1,   label:'Overcast' },
  rain:     { hunger:1,    thirst:0.5, energy:1.1, label:'Rain', rainwater:true },
  storm:    { hunger:1.1,  thirst:0.8, energy:1.8, label:'Storm', exposed:true },
  fog:      { hunger:1,    thirst:1,   energy:1.1, label:'Fog' },
  heatwave: { hunger:0.9,  thirst:1.6, energy:1.25,label:'Heatwave', exposed:true },
  snow:     { hunger:1.3,  thirst:0.9, energy:1.5, label:'Snowfall', exposed:true }
};
export function climateAt(worldMs, originMs) {
  const elapsed = Math.max(0, (Number(worldMs) || 0) - (Number(originMs) || 0));
  const day = Math.floor(elapsed / WORLD_DAY_MS);
  const season = SEASONS[Math.floor(day / SEASON_DAYS) % SEASONS.length];
  const period = Math.floor(day / 2);
  const table = WEATHER_TABLE[season];
  let roll = hash(period * 31 + 7, 911) * table.reduce((sum, [, w]) => sum + w, 0);
  let weather = table[0][0];
  for (const [kind, weight] of table) { if ((roll -= weight) < 0) { weather = kind; break; } }
  return { day: day + 1, year: Math.floor(day / (SEASON_DAYS * 4)) + 1, season,
    seasonDay: day % SEASON_DAYS + 1, weather, ...WEATHER_EFFECTS[weather],
    hour: Math.floor((elapsed % WORLD_DAY_MS) / 3600000) };
}

// Gathering depletes a tile; it regrows one unit every REGROW_MS of real time.
export const TILE_CAPACITY = 10;
export const REGROW_MS = 20000;
export function tileUsed(state, x, y, material, now) {
  const entry = state.depleted?.[`${x},${y}`];
  const used = entry?.[material];
  if (!used) return 0;
  return Math.max(0, used - Math.floor(Math.max(0, now - entry.at) / REGROW_MS));
}
export function tileAvailable(state, x, y, material, now) {
  if (material === 'water' && terrainAt(x, y) === 'water') return true;
  return tileUsed(state, x, y, material, now) < TILE_CAPACITY;
}
export function depleteTile(state, x, y, material, now) {
  if (material === 'water' && terrainAt(x, y) === 'water') return;
  state.depleted ||= {};
  const key = `${x},${y}`;
  const entry = state.depleted[key] ||= { at: now };
  for (const m of Object.keys(entry)) if (m !== 'at') entry[m] = tileUsed(state, x, y, m, now);
  entry[material] = (entry[material] || 0) + 1;
  entry.at = now;
}
export function pruneDepleted(state, now) {
  for (const key of Object.keys(state.depleted || {})) {
    const [x, y] = key.split(',').map(Number);
    const entry = state.depleted[key];
    if (Object.keys(entry).every(m => m === 'at' || tileUsed(state, x, y, m, now) === 0)) delete state.depleted[key];
  }
}
