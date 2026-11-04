import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { captureCheckpoint, encryptCheckpoint, decryptCheckpoint, worldFromCheckpoint } from '../backup-world.mjs';
import { fixture, createRequest } from './helpers.js';

test('checkpoint captures retained histories and world identity with explicit memory limitations', async t => {
  const { app } = await fixture(t);
  const a = app.state.agents[0];
  a.memories = Array.from({ length: 30 }, (_, i) => ({ text: 'Memory ' + i }));
  app.state.conversations[a.id] = [{ role: 'user', content: 'A private message' }];
  app.state.groupConversations = [{ who: 'Ari', text: 'A group message' }];
  const checkpoint = await captureCheckpoint('https://earth-zero.test', { fetchImpl: createRequest(app) });
  assert.equal(checkpoint.world.agents[0].id, a.id);
  assert.equal(checkpoint.world.agents[0].memories.length, 20);
  assert.match(checkpoint.limitations.join(' '), /older memories cannot be recovered/);
  assert.equal(checkpoint.conversations[a.id][0].content, 'A private message');
  assert.equal(checkpoint.groupConversations[0].text, 'A group message');
  const imported = worldFromCheckpoint(checkpoint);
  assert.equal(imported.agents[0].id, a.id);
  assert.deepEqual(imported.agents[0].traits, a.traits);
  assert.equal(imported.conversations[a.id][0].content, 'A private message');
  assert.equal(imported.clockAnchorWorld, checkpoint.world.worldNow);
  assert.equal(imported.model, undefined);
});

test('encrypted checkpoint keeps conversations private, round trips, and detects tampering', () => {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const original = { message: 'Private world conversation' };
  const envelope = encryptCheckpoint(original, publicKey);
  assert.equal(JSON.stringify(envelope).includes(original.message), false);
  assert.deepEqual(decryptCheckpoint(envelope, privateKey), original);
  const ciphertext = Buffer.from(envelope.data, 'base64'); ciphertext[0] ^= 1;
  assert.throws(() => decryptCheckpoint({ ...envelope, data: ciphertext.toString('base64') }, privateKey));
});

test('failed captures do not produce a successful backup or expose response bodies', async () => {
  await assert.rejects(captureCheckpoint('https://earth-zero.test', {
    fetchImpl: async () => new Response('secret provider body', { status: 503 }), sleep: async () => {}
  }), /could not be backed up/);
  await assert.rejects(captureCheckpoint('https://earth-zero.test', {
    fetchImpl: async () => Response.json({ agents: 'invalid' })
  }), /invalid agent data/);
});

test('capture refuses credential-bearing source URLs', async () => {
  await assert.rejects(captureCheckpoint('https://user:secret@earth-zero.test'), /plain HTTP/);
  await assert.rejects(captureCheckpoint('https://earth-zero.test/?key=secret'), /plain HTTP/);
});
