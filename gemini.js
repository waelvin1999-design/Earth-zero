import { CIVILIZATION_ACTIONS } from './civilization.js';
import { WAR_ACTIONS } from './warfare.js';

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/';

export class AIError extends Error {
  constructor(code, message, status = 503) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

// Only fixed, actionable messages leave this module. Provider bodies and keys
// must never reach public responses or logs (providers may echo credentials).
export function createGemini({ key = '', model = 'gemini-3.8-flash',
  fetchImpl = fetch, now = Date.now, timeoutMs = 45000,
  sleep = ms => new Promise(resolve => setTimeout(resolve, ms)) } = {}) {
  key = key.trim();
  model = model.trim().replace(/^models\//, '') || 'gemini-3.8-flash';
  let lastSuccess = null;
  let error = null;
  let cooldownUntil = 0;
  let checking = false;
  let probe;

  function status() {
    const ready = !!key && !error && lastSuccess !== null && now() - lastSuccess < 120000;
    return { configured: !!key, ready, model, lastVerifiedAt: lastSuccess,
      state: !key ? 'unconfigured' : checking ? 'checking' : ready ? 'connected' : error ? 'error' : 'unverified',
      error: error ? { code: error.code, message: error.message } : null,
      retryAt: cooldownUntil > now() ? cooldownUntil : null };
  }

  async function generate(prompt, kind = 'chat', { signal } = {}) {
    const cancelled = () => new AIError('cancelled', 'Autonomous work yielded to a conversation.', 499);
    if (signal?.aborted) throw cancelled();
    if (!key) throw new AIError('missing_key', 'Set GEMINI_API_KEY in the server environment.');
    if (now() < cooldownUntil) throw error || new AIError('cooldown', 'Gemini is recovering from a recent error. Please retry shortly.');
    try {
      for (let attempt = 0; attempt < 2; attempt++) {
        if (signal?.aborted) throw cancelled();
        let response;
        try {
          response = await fetchImpl(ENDPOINT + encodeURIComponent(model) + ':generateContent', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: prompt }] }],
              generationConfig: { temperature: kind === 'probe' ? 0 : kind === 'intervention' ? 0.1 : 0.85, maxOutputTokens: 4096,
                responseMimeType: 'application/json',
                ...(model === 'gemini-3.8-flash' ? { thinkingConfig: { thinkingLevel: 'low' } }
                  : ['gemini-3.5-flash-lite','gemini-3.1-flash-lite'].includes(model) ? { thinkingConfig: { thinkingLevel: 'minimal' } } : {}) }
            }),
            signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]) : AbortSignal.timeout(timeoutMs)
          });
        } catch (cause) {
          if (signal?.aborted) throw cancelled();
          if (attempt === 0) { await sleep(500); continue; }
          throw new AIError(cause?.name === 'TimeoutError' || cause?.name === 'AbortError' ? 'timeout' : 'network',
            'Gemini could not be reached in time. Please try again.');
        }
        if (!response.ok) {
          // Consume the body without logging it, even if it is not JSON.
          await response.text();
          const code = response.status;
          if (code === 429) {
            const retry = Number(response.headers.get('retry-after'));
            cooldownUntil = now() + Math.max(30000, Math.min(300000, (retry || 30) * 1000));
            throw new AIError('rate_limit', 'Gemini quota or rate limit reached. Check Google AI Studio quota/billing and retry later.', 429);
          }
          if ([500, 502, 503, 504].includes(code) && attempt === 0) { await sleep(1000); continue; }
          if ([401, 403].includes(code)) throw new AIError('credentials', 'Gemini rejected access. Check GEMINI_API_KEY and its API restrictions in Render.');
          if (code === 404) throw new AIError('model', 'Gemini model unavailable. Set GEMINI_MODEL to a generateContent model available to your Google project.');
          if (code === 400) throw new AIError('configuration', 'Gemini rejected the request. Check the API key, model and JSON output support.');
          throw new AIError('provider', 'Gemini is temporarily unavailable. Please try again.');
        }
        let data;
        try { data = await response.json(); }
        catch { throw new AIError('invalid_response', 'Gemini returned an unreadable response. Please try again.'); }
        if (signal?.aborted) throw cancelled();
        const candidate = data.candidates?.[0];
        if (data.promptFeedback?.blockReason || candidate?.finishReason === 'SAFETY') {
          throw new AIError('blocked', 'Gemini could not answer this message. Please rephrase it.');
        }
        if (candidate?.finishReason && candidate.finishReason !== 'STOP') {
          throw new AIError('incomplete', 'Gemini did not complete its answer. Please try again.');
        }
        const text = candidate?.content?.parts?.filter(p => !p.thought).map(p => p.text || '').join('') || '';
        let result;
        try { result = JSON.parse(text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')); }
        catch { throw new AIError('invalid_response', 'Gemini returned invalid JSON. Please try again.'); }
        const valid = result && typeof result === 'object' && !Array.isArray(result) &&
          (kind === 'probe' ? result.ok === true : kind === 'intervention' ? Array.isArray(result.operations) && result.operations.length <= 12 : kind === 'decision'
            ? ['plan','assist','use_shelter','observe','explore','move','gather','eat','drink','rest','care','talk','experiment','settle','reproduce',...CIVILIZATION_ACTIONS,...WAR_ACTIONS].includes(result.action)
            : typeof result.reply === 'string' && !!result.reply.trim());
        if (!valid) throw new AIError('invalid_response', 'Gemini returned an incomplete answer. Please try again.');
        lastSuccess = now();
        error = null;
        cooldownUntil = 0;
        return result;
      }
    } catch (cause) {
      if (signal?.aborted || cause?.code === 'cancelled') throw cancelled();
      error = cause instanceof AIError ? cause : new AIError('provider', 'Gemini is temporarily unavailable. Please try again.');
      // Back off background work as well as chats, rather than hammering a bad key/model.
      if (error.code !== 'blocked') cooldownUntil = Math.max(cooldownUntil, now() + 30000);
      throw error;
    }
  }

  function verify() {
    if (!key || probe) return probe || Promise.resolve();
    checking = true;
    probe = generate('Return only JSON: {"ok":true}', 'probe')
      .catch(() => {})
      .finally(() => { checking = false; probe = null; });
    return probe;
  }
  return { generate, verify, status };
}
