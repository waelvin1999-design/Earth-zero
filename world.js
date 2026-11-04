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
