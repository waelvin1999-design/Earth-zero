import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCipheriv, createDecipheriv, publicEncrypt, privateDecrypt, randomBytes, constants } from 'node:crypto';
import { parseWorld } from './storage.js';

export function worldFromCheckpoint(checkpoint) {
  if (checkpoint.format !== 'earth-zero-public-checkpoint-v1') throw Error('Unrecognized public checkpoint.');
  const source = checkpoint.world;
  if (!source || !Number.isFinite(source.started) || !Number.isFinite(source.now) || !Number.isFinite(source.worldNow)) throw Error('Checkpoint clock data is incomplete.');
  const world = structuredClone(source);
  world.clockAnchorReal = source.now;
  world.clockAnchorWorld = source.worldNow;
  world.lastTick = source.now;
  world.clockSpeed = 1440;
  world.conversations = structuredClone(checkpoint.conversations);
  world.groupConversations = structuredClone(checkpoint.groupConversations);
  world.nextAgent ||= 0;
  for (const key of ['now','worldNow','timeScale','modelReady','model','ai','storage','simulation','tiles','exploredCount']) delete world[key];
  for (const a of world.agents || []) delete a.memoryCount;
  return parseWorld(JSON.stringify(world));
}

export async function captureCheckpoint(base, { fetchImpl = fetch, sleep = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  const origin = new URL(base);
  if (!['https:', 'http:'].includes(origin.protocol) || origin.username || origin.password || origin.search || origin.hash) throw Error('Use a plain HTTP(S) site URL.');
  async function get(route) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await fetchImpl(new URL(route, origin), { cache: 'no-store', signal: AbortSignal.timeout(90000) });
        if (!response.ok) throw Error();
        return await response.json();
      } catch {
        if (attempt === 2) throw Error('The public world API could not be backed up. No deployment should proceed from this result.');
        await sleep(2000 * (attempt + 1));
      }
    }
  }
  const world = await get('/api/state');
  if (!Array.isArray(world.agents) || world.agents.some(a => !a || typeof a.id !== 'string' || typeof a.name !== 'string')) throw Error('World API returned invalid agent data.');
  const conversations = {};
  for (const agent of world.agents) {
    const history = await get('/api/history?agentId=' + encodeURIComponent(agent.id));
    if (!Array.isArray(history.messages)) throw Error('An individual history was incomplete.');
    conversations[agent.id] = history.messages;
  }
  const group = await get('/api/history?agentId=all');
  if (!Array.isArray(group.messages)) throw Error('Group history was incomplete.');
  return {
    format: 'earth-zero-public-checkpoint-v1', source: origin.origin, capturedAt: Date.now(),
    limitations: ['This is a public API checkpoint, not a full disk backup.',
      'The old API exposes only the most recent 20 memories per person; older memories cannot be recovered through this API.',
      'Only conversation messages still retained by the running server can be captured.'],
    world, conversations, groupConversations: group.messages
  };
}

// Only encrypted bytes leave CI. The private recovery key stays outside the repo.
export function encryptCheckpoint(checkpoint, publicKey) {
  const key = randomBytes(32), iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(checkpoint), 'utf8'), cipher.final()]);
  return {
    format: 'earth-zero-encrypted-checkpoint-v1',
    key: publicEncrypt({ key: publicKey, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, key).toString('base64'),
    iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), data: encrypted.toString('base64')
  };
}

export function decryptCheckpoint(envelope, privateKey) {
  if (envelope.format !== 'earth-zero-encrypted-checkpoint-v1') throw Error('Unrecognized checkpoint format.');
  const key = privateDecrypt({ key: privateKey, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, Buffer.from(envelope.key, 'base64'));
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(envelope.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(envelope.tag, 'base64'));
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(envelope.data, 'base64')), decipher.final()]).toString('utf8'));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [command, input, keyPath, output] = process.argv.slice(2);
    if (!input || !keyPath || !output) throw Error('Usage: node backup-world.mjs capture SITE PUBLIC_KEY OUTPUT, or decrypt INPUT PRIVATE_KEY OUTPUT');
    if (!['capture', 'decrypt'].includes(command)) throw Error('Unknown backup command.');
    const result = command === 'capture'
      ? encryptCheckpoint(await captureCheckpoint(input), fs.readFileSync(keyPath, 'utf8'))
      : decryptCheckpoint(JSON.parse(fs.readFileSync(input, 'utf8')), fs.readFileSync(keyPath, 'utf8'));
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, JSON.stringify(result), { mode: 0o600 });
    if (command === 'capture' && process.argv.includes('--log-encrypted')) {
      const encoded = Buffer.from(JSON.stringify(result)).toString('base64');
      console.log('EARTH_ZERO_ENCRYPTED_CHECKPOINT_BEGIN');
      for (let i = 0; i < encoded.length; i += 4000) console.log('EARTH_ZERO_ENCRYPTED_CHECKPOINT_PART ' + encoded.slice(i, i + 4000));
      console.log('EARTH_ZERO_ENCRYPTED_CHECKPOINT_END');
    }
    console.log(command === 'capture' ? 'Encrypted public API checkpoint saved. This is not a full disk backup.' : 'Checkpoint decrypted into the requested local file.');
  } catch (e) {
    console.error('Checkpoint operation failed:', e.message);
    process.exitCode = 1;
  }
}
