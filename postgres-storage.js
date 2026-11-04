import { randomUUID } from 'node:crypto';
import { parseWorld } from './storage.js';

// The database is authoritative when DATABASE_URL is set. Never silently create
// a local replacement world if the database is unavailable or contains bad data.
export async function createPostgresStorage(connectionString, { worldId = 'earth-zero', query } = {}) {
  if (!query) {
    try {
      const url = new URL(connectionString);
      if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname.endsWith('.neon.tech')) throw Error();
      const { neon } = await import('@neondatabase/serverless');
      const sql = neon(connectionString);
      query = (text, values = []) => sql.query(text, values, { fetchOptions: { signal: AbortSignal.timeout(20000) } });
    } catch { throw Error('Could not configure the Neon database. Check DATABASE_URL without sharing its value.'); }
  }
  let rows;
  try {
    await query(`CREATE TABLE IF NOT EXISTS earth_zero_worlds (
      id text PRIMARY KEY, state jsonb NOT NULL, previous_state jsonb,
      revision bigint NOT NULL DEFAULT 1, write_id text NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`);
    rows = await query('SELECT state, revision FROM earth_zero_worlds WHERE id = $1', [worldId]);
  } catch { throw Error('Could not load the world database. Existing world data was left untouched.'); }
  let world = null;
  let revision = null;
  if (rows.length) {
    try { world = parseWorld(JSON.stringify(rows[0].state)); revision = Number(rows[0].revision); }
    catch { throw Error('Stored database world is invalid. It was left untouched.'); }
    if (!Number.isSafeInteger(revision) || revision < 1) throw Error('Stored database revision is invalid. It was left untouched.');
  }
  let queue = Promise.resolve(), lastSavedAt = null, error = null;
  let conflict = false;
  async function persist(text) {
    if (conflict) return false;
    const writeId = randomUUID();
    let result;
    try {
      if (revision === null) {
        result = await query(`INSERT INTO earth_zero_worlds (id, state, write_id)
          VALUES ($1, $2::jsonb, $3) ON CONFLICT (id) DO NOTHING RETURNING revision`, [worldId, text, writeId]);
      } else {
        result = await query(`UPDATE earth_zero_worlds
          SET previous_state = state, state = $2::jsonb, revision = revision + 1, write_id = $3, updated_at = now()
          WHERE id = $1 AND revision = $4 RETURNING revision`, [worldId, text, writeId, revision]);
      }
    } catch {
      // A request can fail after PostgreSQL committed. Recognize this operation
      // before retrying anything so an ambiguous response cannot duplicate a write.
      try {
        const check = await query('SELECT revision, write_id FROM earth_zero_worlds WHERE id = $1', [worldId]);
        if (check[0]?.write_id === writeId) result = check;
      } catch { /* The fixed error below contains no credentials/provider bodies. */ }
      if (!result) { error = 'World could not be saved to the database. Check database availability and free-plan limits.'; return false; }
    }
    if (!result.length) {
      conflict = true;
      error = 'Another process changed this world. Writes stopped to protect newer data; restart the service to reload it.';
      return false;
    }
    revision = Number(result[0].revision);
    lastSavedAt = Date.now(); error = null;
    return true;
  }
  function save(state) {
    let text;
    try { text = JSON.stringify(state); parseWorld(text); }
    catch { error = 'Invalid world state was not written to the database.'; return Promise.resolve(false); }
    const pending = queue.then(() => persist(text));
    queue = pending.catch(() => {});
    return pending;
  }
  return { world, save, status: () => ({ backend: 'postgres', lastSavedAt, error, recovery: null, revision }) };
}
