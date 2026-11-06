import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PassThrough, Readable } from 'node:stream';
import { createApp } from '../server.js';
export const response = value => new Response(JSON.stringify({
  candidates: [{ finishReason: 'STOP', content: { parts: [{ text: typeof value === 'string' ? value : JSON.stringify(value) }] } }]
}), { status: 200, headers: { 'Content-Type': 'application/json' } });
export const deferred = () => {
  let resolve;
  const promise = new Promise(r => { resolve = r; });
  return { promise, resolve };
};
export const until = async predicate => {
  const deadline = Date.now() + 3000;
  while (!predicate()) {
    if (Date.now() > deadline) throw Error('Condition timed out');
    await new Promise(resolve => setTimeout(resolve, 5));
  }
};
export async function fixture(t, options = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'earth-test-'));
  const file = path.join(dir, 'world.json');
  const app = createApp({ ...options, env: { DATA_FILE: file, GEMINI_API_KEY: 'test-key-never-expose', LOCAL_AUTONOMY:'false', CLIMATE:'false', ...options.env } });
  const base = 'http://earth-zero.test';
  const request = createRequest(app);
  const get = route => request(new URL(route, base));
  const post = (route, body, headers = {}) => request(new URL(route, base), {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body)
  });
  t.after(async () => {
    await app.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return { app, base, get, post, dir, file };
}

// Run the actual HTTP request handler and byte streams without opening sockets.
// This also works in sandboxes that forbid loopback listening ports.
export function createRequest(app) {
  return async (input, options = {}) => {
    const url = new URL(input);
    const req = Readable.from(options.bodyChunks || (options.body ? [Buffer.from(options.body)] : []));
    req.url = url.pathname + url.search;
    req.method = options.method || 'GET';
    req.headers = Object.fromEntries(new Headers(options.headers).entries());
    const res = new PassThrough();
    const ready = deferred();
    let status = 200;
    let headers = {};
    res.headersSent = false;
    res.writeHead = (code, values) => {
      status = code; headers = values; res.headersSent = true; ready.resolve();
    };
    res.flushHeaders = () => ready.resolve();
    app.server.emit('request', req, res);
    await ready.promise;
    return new Response(Readable.toWeb(res), { status, headers });
  };
}
