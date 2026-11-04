import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createStorage } from '../storage.js';
const world = { agents: [{ id: 'ari', name: 'Ari' }], memories: ['existing data'] };
function location(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'earth-storage-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return path.join(dir, 'world.json');
}
test('first save creates directories, valid main file and previous backup', t => {
  const file = path.join(location(t), 'nested.json');
  const store = createStorage(file, () => structuredClone(world));
  assert.equal(store.save(store.world), true);
  assert.deepEqual(JSON.parse(fs.readFileSync(file)), world);
  assert.deepEqual(JSON.parse(fs.readFileSync(file + '.bak')), world);
  assert.ok(store.status().lastSavedAt);
});
test('corrupt main recovers backup while preserving the corrupt file for repair', t => {
  const file = location(t);
  fs.writeFileSync(file, 'CORRUPTED');
  fs.writeFileSync(file + '.bak', JSON.stringify(world));
  const store = createStorage(file, () => { throw Error('must not reset'); });
  assert.deepEqual(store.world, world);
  assert.match(store.status().recovery, /recovered/);
  const corrupt = fs.readdirSync(path.dirname(file)).find(n => n.includes('.corrupt-'));
  assert.equal(fs.readFileSync(path.join(path.dirname(file), corrupt), 'utf8'), 'CORRUPTED');
  assert.equal(store.save(store.world), true);
  assert.deepEqual(JSON.parse(fs.readFileSync(file)), world);
});
test('corrupt main without a good backup refuses to start and never overwrites data', t => {
  const file = location(t);
  fs.writeFileSync(file, 'CORRUPTED');
  assert.throws(() => createStorage(file, () => world), /left untouched/);
  assert.equal(fs.readFileSync(file, 'utf8'), 'CORRUPTED');
});
test('missing main recovers backup; a corrupt orphan backup never starts a new world', t => {
  const file = location(t);
  fs.writeFileSync(file + '.bak', JSON.stringify(world));
  assert.deepEqual(createStorage(file, () => { throw Error('must not reset'); }).world, world);
  fs.writeFileSync(file + '.bak', 'CORRUPTED');
  assert.throws(() => createStorage(file, () => world), /left untouched/);
});
test('failed saves are reported and leave the last persisted world intact', t => {
  const file = location(t);
  const store = createStorage(file, () => structuredClone(world));
  store.save(store.world);
  fs.mkdirSync(file + '.tmp');
  assert.equal(store.save(store.world), false);
  assert.match(store.status().error, /could not be saved/);
  assert.deepEqual(JSON.parse(fs.readFileSync(file)), world);
});
