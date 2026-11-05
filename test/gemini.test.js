import test from 'node:test';
import assert from 'node:assert/strict';
import { createGemini } from '../gemini.js';
import { response, deferred } from './helpers.js';

test('a key alone is unverified; successful generation verifies the configured model and header auth', async () => {
  let time = 1000000;
  let request;
  const ai = createGemini({ key: ' test-secret ', model: ' models/gemini-3.8-flash ', now: () => time,
    fetchImpl: async (url, options) => { request = { url, options }; return response({ reply: 'Hello' }); } });
  assert.equal(ai.status().ready, false);
  assert.equal(ai.status().state, 'unverified');
  assert.equal((await ai.generate('Hi')).reply, 'Hello');
  assert.equal(ai.status().ready, true);
  assert.match(request.url, /models\/gemini-3\.8-flash:generateContent$/);
  assert.equal(request.url.includes('test-secret'), false);
  assert.equal(request.options.headers['x-goog-api-key'], 'test-secret');
  assert.equal(JSON.parse(request.options.body).generationConfig.responseMimeType, 'application/json');
  time += 120001;
  assert.equal(ai.status().ready, false);
});

test('probe is shared, verifies actual JSON generation, and missing keys never call Gemini', async () => {
  let calls = 0;
  const gate = deferred();
  const ai = createGemini({ key: 'secret', fetchImpl: async () => { calls++; await gate.promise; return response({ ok: true }); } });
  const p = ai.verify();
  const p2 = ai.verify();
  assert.equal(ai.status().state, 'checking');
  assert.equal(calls, 1);
  gate.resolve();
  await Promise.all([p, p2]);
  assert.equal(ai.status().ready, true);
  const missing = createGemini({ fetchImpl: () => { throw Error('must not call'); } });
  await missing.verify();
  await assert.rejects(missing.generate('Hi'), { code: 'missing_key' });
  assert.equal(missing.status().state, 'unconfigured');
});

for (const [status, code] of [[400, 'configuration'], [401, 'credentials'], [403, 'credentials'], [404, 'model'], [429, 'rate_limit'], [503, 'provider']]) {
  test(`HTTP ${status} produces a safe ${code} error and clears connected status`, async () => {
    let healthy = true;
    const ai = createGemini({ key: 'sensitive-key', sleep: async () => {}, fetchImpl: async () => healthy
      ? response({ reply: 'OK' }) : new Response('sensitive-key provider body', { status }) });
    await ai.generate('hello');
    healthy = false;
    await assert.rejects(ai.generate('hello'), error => {
      assert.equal(error.code, code);
      assert.equal(error.message.includes('sensitive-key'), false);
      return true;
    });
    assert.equal(ai.status().ready, false);
    assert.equal(JSON.stringify(ai.status()).includes('sensitive-key'), false);
  });
}

test('429 cooldown prevents chat/background retry storms and recovers later', async () => {
  let time = 1000000;
  let calls = 0;
  const ai = createGemini({ key: 'secret', now: () => time, fetchImpl: async () => {
    calls++;
    return calls === 1 ? new Response('', { status: 429, headers: { 'Retry-After': '60' } }) : response({ reply: 'Recovered' });
  } });
  await assert.rejects(ai.generate('hello'), { code: 'rate_limit' });
  await assert.rejects(ai.generate('again'), { code: 'rate_limit' });
  assert.equal(calls, 1);
  time += 60001;
  assert.equal((await ai.generate('again')).reply, 'Recovered');
  assert.equal(ai.status().ready, true);
});

test('transient provider and network errors retry once', async () => {
  for (const network of [false, true]) {
    let calls = 0;
    const ai = createGemini({ key: 'secret', sleep: async () => {}, fetchImpl: async () => {
      if (++calls === 1) {
        if (network) throw Error('sensitive transport error');
        return new Response('', { status: 503 });
      }
      return response({ reply: 'Recovered' });
    } });
    assert.equal((await ai.generate('hello')).reply, 'Recovered');
    assert.equal(calls, 2);
  }
});

test('timeout signals cancel each bounded attempt', async () => {
  let calls = 0;
  const ai = createGemini({ key: 'secret', timeoutMs: 10, sleep: async () => {}, fetchImpl: async (_, { signal }) => {
    calls++;
    return new Promise((_, reject) => {
      const timer = setTimeout(() => reject(Error('test timer')), 200);
      signal.addEventListener('abort', () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
    });
  } });
  await assert.rejects(ai.generate('hello'), { code: 'timeout' });
  assert.equal(calls, 2);
  assert.equal(ai.status().ready, false);
});

for (const value of ['not JSON', '{}', '[]', '{"reply":""}', 'null']) {
  test(`reject malformed or incomplete output: ${value}`, async () => {
    const ai = createGemini({ key: 'secret', fetchImpl: async () => response(value) });
    await assert.rejects(ai.generate('hello'), { code: 'invalid_response' });
    assert.equal(ai.status().ready, false);
  });
}

test('ignore thought parts, accept fenced JSON, and reject truncated/blocked outputs', async () => {
  const ai = createGemini({ key: 'secret', fetchImpl: async () => new Response(JSON.stringify({
    candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'thinking', thought: true }, { text: '```json\n{"reply":"Hello"}\n```' }] } }]
  })) });
  assert.equal((await ai.generate('Hi')).reply, 'Hello');
  for (const [data, code] of [
    [{ promptFeedback: { blockReason: 'SAFETY' } }, 'blocked'],
    [{ candidates: [{ finishReason: 'MAX_TOKENS' }] }, 'incomplete']
  ]) {
    const bad = createGemini({ key: 'secret', fetchImpl: async () => new Response(JSON.stringify(data)) });
    await assert.rejects(bad.generate('hello'), { code });
  }
});

test('intentional cancellation yields without retries or damaging verified Gemini health', async () => {
  let calls=0,abortSignal;
  const ai=createGemini({key:'secret',fetchImpl:async(_,options)=>{
    calls++;
    if(calls===1)return response({reply:'Verified'});
    abortSignal=options.signal;
    return new Promise((_,reject)=>options.signal.addEventListener('abort',()=>reject(options.signal.reason),{once:true}));
  }});
  await ai.generate('Hi');
  const controller=new AbortController();
  const work=ai.generate('Decide','decision',{signal:controller.signal});
  assert.ok(abortSignal);
  controller.abort();
  await assert.rejects(work,{code:'cancelled'});
  assert.equal(calls,2);
  assert.equal(ai.status().ready,true);
  assert.equal(ai.status().retryAt,null);
});

for(const model of ['gemini-3.5-flash-lite','gemini-3.1-flash-lite'])test(`${model} requests explicitly use its supported minimal thinking level`, async () => {
  let config;
  const ai=createGemini({key:'secret',model,fetchImpl:async(_,options)=>{
    config=JSON.parse(options.body).generationConfig;return response({reply:'Hello'});
  }});
  await ai.generate('Hi');
  assert.equal(config.thinkingConfig.thinkingLevel,'minimal');
});

test('cancelling while the provider body is being read discards a stale decision', async () => {
  const gate=deferred();let reading=false;
  const controller=new AbortController();
  const ai=createGemini({key:'secret',fetchImpl:async()=>({ok:true,json:async()=>{
    reading=true;await gate.promise;
    return {candidates:[{finishReason:'STOP',content:{parts:[{text:'{"action":"move","dx":1,"dy":0}'}]}}]};
  }})});
  const request=ai.generate('Decide','decision',{signal:controller.signal});
  while(!reading)await Promise.resolve();
  controller.abort();gate.resolve();
  await assert.rejects(request,{code:'cancelled'});
  assert.equal(ai.status().error,null);
});
