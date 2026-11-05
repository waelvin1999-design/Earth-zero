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
function createModelGemini({ key = '', model = 'gemini-3.8-flash',
  quota = {}, fetchImpl = fetch, now = Date.now, timeoutMs = 45000,
  sleep = ms => new Promise(resolve => setTimeout(resolve, ms)) } = {}) {
  key = key.trim();
  model = model.trim().replace(/^models\//, '') || 'gemini-3.8-flash';
  let lastSuccess = null;
  let error = Number(quota.until)>now()?new AIError('rate_limit','Gemini quota is paused. Local work continues; retry after the quota resets.',429):null;
  let cooldownUntil = Number(quota.until) || 0;
  let rateFailures = Number(quota.failures) || 0;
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
          const body = await response.text();
          const code = response.status;
          if (code === 429) {
            // Inspect only quota classes and retry durations; never expose provider text.
            let details=[];try{const value=JSON.parse(body).error?.details;if(Array.isArray(value))details=value.filter(d=>d&&typeof d==='object');}catch{}
            const daily=details.some(d=>Array.isArray(d.violations)&&d.violations.some(v=>/perday|per_day|daily/i.test(String(v.quotaId)+' '+String(v.quotaMetric))));
            const delay=details.map(d=>Number(String(d.retryDelay||'').replace(/s$/,''))).find(n=>n>0)||0;
            const header=response.headers.get('retry-after');
            const retry=Number(header)||(header?Math.max(0,(Date.parse(header)-now())/1000):0)||delay;
            rateFailures++;
            // RPD resets at midnight Pacific. Find the next date boundary, including DST.
            const date=t=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).format(t);
            let reset=now()+60000;
            if(daily){const today=date(now());while(date(reset)===today)reset+=60000;}
            const backoff=Math.min(3600000,30000*2**Math.min(rateFailures-1,7));
            cooldownUntil=daily?reset:now()+Math.max(backoff,Math.min(86400000,retry*1000));
            Object.assign(quota,{until:cooldownUntil,failures:rateFailures});
            throw new AIError('rate_limit', 'Gemini quota or rate limit reached. Local work continues; try chatting after the quota resets.', 429);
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
        rateFailures = 0;
        Object.assign(quota,{until:0,failures:0});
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
  function timedOut(){
    error=new AIError('timeout','Gemini did not answer in time. Local work continues; please try again.');
    cooldownUntil=Math.max(cooldownUntil,now()+60000);
    return error;
  }
  return { generate, verify, status, timedOut };
}

// Background planning has a separate allowance so idle worlds cannot consume
// every free request. Interactive chats still fan out concurrently across adults.
export function createGemini(options={}) {
  const {now=Date.now,model='gemini-3.8-flash',fallbackModels=[],backgroundDailyLimit=20,requestTimeoutMs=90000,usage={}}=options;
  const models=[...new Set([model,...(Array.isArray(fallbackModels)?fallbackModels:String(fallbackModels).split(','))]
    .map(m=>m.trim().replace(/^models\//,'')).filter(Boolean))].slice(0,4);
  if(!models.length)models.push('gemini-3.8-flash');
  usage.models ||= {};
  const clients=models.map(m=>createModelGemini({...options,model:m,quota:usage.models[m] ||= {}}));
  let active=0,checking=false,probe;
  const budget=()=>{
    const day=new Date(now()).toISOString().slice(0,10);
    if(usage.day!==day){usage.day=day;usage.background=0;}
    return Math.max(0,backgroundDailyLimit-(usage.background||0));
  };
  function status(){
    const result=clients[active].status(),available=clients.some(c=>!c.status().retryAt);
    const retries=clients.map(c=>c.status().retryAt).filter(Boolean);
    return {...result,checking,state:checking?'checking':result.state,
      retryAt:available?null:Math.min(...retries),backgroundRemaining:budget(),backgroundDailyLimit};
  }
  async function generate(prompt,kind='chat',options={}){
    if(options.signal?.aborted)throw new AIError('cancelled','Autonomous work yielded to a conversation.',499);
    const background=kind==='decision'||options.priority==='background';
    if(background){
      if(!budget())throw new AIError('background_budget','Background planning paused to reserve free Gemini quota for conversations. Local work continues.',429);
      usage.background=(usage.background||0)+1;
    }
    const deadline=AbortSignal.timeout(Math.min(requestTimeoutMs,options.priority==='background'||kind==='decision'?45000:90000));
    const signal=options.signal?AbortSignal.any([options.signal,deadline]):deadline;
    let failure;
    const order=[active,...clients.map((_,index)=>index).filter(index=>index!==active)];
    for(const index of order){
      const client=clients[index],health=client.status();
      if(health.retryAt){const code=health.error?.code||'cooldown';failure ||= new AIError(code,health.error?.message||'Gemini is recovering. Please retry shortly.',code==='rate_limit'?429:503);continue;}
      try{const result=await client.generate(prompt,kind,{...options,signal});active=index;return result;}
      catch(e){if(deadline.aborted&&!options.signal?.aborted)throw client.timedOut();failure=e;if(!['rate_limit','model','provider','timeout','network'].includes(e.code))throw e;}
    }
    throw failure;
  }
  function verify(){
    if(probe||!status().configured)return probe||Promise.resolve();
    checking=true;
    probe=generate('Return only JSON: {"ok":true}','probe').catch(()=>{}).finally(()=>{checking=false;probe=null;});
    return probe;
  }
  return {generate,verify,status};
}
