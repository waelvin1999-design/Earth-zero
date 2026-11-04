import fs from 'node:fs';
import path from 'node:path';

export function parseWorld(text) {
  const world = JSON.parse(text);
  if (!world || !Array.isArray(world.agents) || world.agents.some(a =>
    !a || typeof a.id !== 'string' || typeof a.name !== 'string')) {
    throw Error('Invalid world data');
  }
  for (const key of ['events','discoveries','colonies','groupConversations','agentConversations','interventions','giftCatalog','inventions','buildings','vehicles','tradeOffers','trades','institutions','factions','wars','battles']) {
    if (world[key] !== undefined && !Array.isArray(world[key])) throw Error('Invalid world collection');
  }
  for (const key of ['conversations','explored']) {
    if (world[key] !== undefined && (!world[key] || typeof world[key] !== 'object' || Array.isArray(world[key]))) throw Error('Invalid world index');
  }
  return world;
}

function atomicWrite(file, text) {
  const fd = fs.openSync(file + '.tmp', 'w', 0o600);
  try { fs.writeFileSync(fd, text); fs.fsyncSync(fd); }
  finally { fs.closeSync(fd); }
  fs.renameSync(file + '.tmp', file);
}

export function createStorage(file, fresh) {
  let previous;
  let world;
  let recovery = null;
  try {
    previous = fs.readFileSync(file, 'utf8');
    world = parseWorld(previous);
  } catch (cause) {
    // Never silently replace corrupt, unreadable or extinct worlds with new people.
    if (cause.code && cause.code !== 'ENOENT') throw Error('World storage is unreadable; existing data was left untouched.');
    try {
      previous = fs.readFileSync(file + '.bak', 'utf8');
      world = parseWorld(previous);
      if (fs.existsSync(file)) {
        fs.copyFileSync(file, file + '.corrupt-' + Date.now());
      }
      recovery = 'World recovered from its previous backup.';
    } catch {
      if (cause.code !== 'ENOENT' || fs.existsSync(file + '.bak')) {
        throw Error('World data and backup could not be loaded; files were left untouched. Restore a valid backup before restarting.');
      }
      world = fresh();
      previous = JSON.stringify(world);
    }
  }
  let lastSavedAt = null;
  let error = null;
  function save(state) {
    try {
      const text = JSON.stringify(state);
      parseWorld(text);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      atomicWrite(file + '.bak', previous);
      atomicWrite(file, text);
      previous = text;
      lastSavedAt = Date.now();
      error = null;
      return true;
    } catch {
      error = 'World could not be saved. Check DATA_FILE storage permissions and free disk space.';
      return false;
    }
  }
  return { world, save, status: () => ({ lastSavedAt, error, recovery }) };
}
