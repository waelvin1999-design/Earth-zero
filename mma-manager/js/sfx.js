// ===== Sound effects: fight impacts, venue crowd, gym ambience (Web Audio, synthesised, no samples) =====
// Shares one AudioContext with Music (extra.js) by making the context constructor hand back a single instance.
(() => {
  const N = window.AudioContext || window.webkitAudioContext; if (!N) return;
  let one = null;
  function Shared(o) { if (o) return new N(o); if (!one || one.state === 'closed') one = new N(); return one; }
  Shared.prototype = N.prototype;
  try { window.AudioContext = Shared; if (window.webkitAudioContext) window.webkitAudioContext = Shared; } catch (e) { }
})();

const SFX = (() => {
  let ac = null, master = null, verbIn = null, gest = false, live = 0;
  const MAXV = 36, rf = (a, b) => a + Math.random() * (b - a);
  const on = () => localStorage.getItem('mmaSfx') !== '0';
  const B = {};
  function init() {
    if (ac) return ac; if (!gest) return null;
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -10; comp.knee.value = 4; comp.ratio.value = 8; comp.attack.value = .002; comp.release.value = .2;
      const lim = ac.createGain(); lim.gain.value = .55; // compressor adds makeup gain: trim after it
      master = ac.createGain(); master.gain.value = 1; master.connect(comp).connect(lim).connect(ac.destination);
      const cv = ac.createConvolver(), n = Math.floor(ac.sampleRate * .9), ir = ac.createBuffer(2, n, ac.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
      cv.buffer = ir; verbIn = ac.createGain(); verbIn.gain.value = .15; verbIn.connect(cv).connect(master);
    } catch (e) { ac = null; }
    return ac;
  }
  function ctx() { if (!on() || !init()) return null; if (ac.state === 'suspended') try { const r = ac.resume(); r && r.catch && r.catch(() => { }); } catch (e) { } return ac; }
  // shared buffers, made once
  function buf(k) {
    if (B[k]) return B[k];
    const sr = ac.sampleRate, len = sr * (k === 'clap' ? 2.5 : 2), b = ac.createBuffer(1, len, sr), d = b.getChannelData(0);
    if (k === 'white') for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    else if (k === 'pink') { let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b0 = .997 * b0 + w * .029591; b1 = .985 * b1 + w * .032534; b2 = .95 * b2 + w * .048056; d[i] = (b0 + b1 + b2 + w * .05) * 2.2; } }
    else if (k === 'brown') { let l = 0; for (let i = 0; i < len; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; } }
    else if (k === 'clap') for (let c = 0; c < 1100; c++) { const s = Math.floor(Math.random() * (len - 900)), a = rf(.2, 1); for (let j = 0; j < 800; j++) d[s + j] += (Math.random() * 2 - 1) * a * Math.exp(-j / 90) * .45; } // dense applause texture
    // smooth the loop seam
    for (let i = 0; i < 400; i++) { const k2 = i / 400; d[i] *= k2; d[len - 1 - i] *= k2; }
    return B[k] = b;
  }
  const track = n => { live++; n.onended = () => { live--; }; return n; };
  const full = (lim = MAXV) => live >= lim;
  function env(t, g, a, d, dest) { const e = ac.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(.0001, t + a + d); e.connect(dest); return e; }
  function noise(t, dur, type, f, q, g, a, d, dest = master, k = 'white', send = 0) {
    const s = track(ac.createBufferSource()); s.buffer = buf(k); const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const e = env(t, g, a, d, dest); s.connect(fl).connect(e); if (send && verbIn) { const sg = ac.createGain(); sg.gain.value = send; e.connect(sg).connect(verbIn); }
    s.start(t, Math.random() * 1.5); s.stop(t + dur); return fl;
  }
  function tone(t, f0, f1, sl, g, d, dest = master, type = 'sine') {
    const o = track(ac.createOscillator()); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + sl);
    o.connect(env(t, g, .002, d, dest)); o.start(t); o.stop(t + d + .05); return o;
  }
  let venue = { kind: 'hall', tier: 0 };
  const room = () => venue.kind === 'arena' ? .22 : venue.kind === 'hall' ? .08 : .14;
  const PUNCH = ['cross', 'hook', 'upper', 'sbf'], KICK = ['leg', 'head', 'shk'], BODY = ['body', 'sbk', 'knee'];
  let lastHit = 0;
  function hit(type = 'cross', p = .7) {
    if (!ctx() || full()) return; const t = ac.currentTime; if (t - lastHit < .025) return; lastHit = t;
    p = Math.max(.2, Math.min(1.5, p)); const r = room(), q = Math.min(1, p);
    if (type === 'block') { tone(t, 210, 120, .05, .3, .07); noise(t, .1, 'bandpass', 900, 1, .25, .001, .04); return; }
    if (type === 'jab') { tone(t, 190, 75, .06, .45 * q, .08); noise(t, .1, 'bandpass', 1900, .9, .5 * q, .001, .035, master, 'white', r); noise(t, .05, 'highpass', 3200, .7, .25 * q, .001, .015); return; }
    if (PUNCH.includes(type)) {
      tone(t, 150, 44, .12, .8 * q, .16); noise(t, .2, 'lowpass', 1500, .7, .6 * q, .001, .09, master, 'white', r); noise(t, .08, 'bandpass', 2600, 1.2, .45 * q, .001, .025);
      if (p > 1) tone(t + .005, 70, 35, .2, .45, .28);
      return;
    }
    if (KICK.includes(type)) { // skin slap + shin thud
      noise(t, .12, 'highpass', 900, .6, .8 * q, .001, .035, master, 'white', r); noise(t, .06, 'bandpass', 3600, 1.5, .35 * q, .001, .02);
      tone(t, 125, 50, .1, .55 * q, .13); if (type !== 'leg') noise(t, .1, 'bandpass', 2200, 1, .35 * q, .001, .03);
      if (p > 1) tone(t + .005, 70, 35, .2, .45, .28);
      return;
    }
    if (BODY.includes(type) || type === 'body') { tone(t, 110, 38, .15, .9 * q, .2); noise(t, .2, 'lowpass', 520, .7, .85 * q, .001, .12, master, 'white', r * .6); noise(t, .04, 'highpass', 1500, .7, .2 * q, .001, .01); return; }
    // ground and pound / elbows / unknown
    tone(t, 95, 40, .1, .7 * q, .14); noise(t, .15, 'lowpass', 750, .7, .6 * q, .001, .08, master, 'white', r * .5);
  }
  function whoosh(blocked, kick) {
    if (!ctx() || full()) return; const t = ac.currentTime, d = kick ? .3 : .18;
    const fl = noise(t, d + .05, 'bandpass', 500, 1.3, .32, d * .55, d * .45, master, 'pink'); fl.frequency.setValueAtTime(kick ? 400 : 600, t); fl.frequency.exponentialRampToValueAtTime(kick ? 1600 : 2400, t + d * .55); fl.frequency.exponentialRampToValueAtTime(800, t + d);
    if (blocked) setT(d * .6, () => hit('block', .6));
  }
  const setT = (s, fn) => setTimeout(fn, s * 1000);
  function rattle(t, p = .7) { // chain-link cage: random metallic spikes + a little ring
    if (full()) return; const s = track(ac.createBufferSource()); s.buffer = buf('white'); const g = ac.createGain(); g.gain.setValueAtTime(0, t);
    const f1 = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(); f1.type = f2.type = 'bandpass'; f1.frequency.value = 4300; f1.Q.value = 5; f2.frequency.value = 2500; f2.Q.value = 7;
    s.connect(f1).connect(g); s.connect(f2).connect(g); g.connect(master); if (verbIn) g.connect(verbIn);
    let tk = t; for (let k = 0; k < 16; k++) { tk += rf(.012, .04) * (1 + k * .08); g.gain.setValueAtTime(p * rf(.4, 1) * (1 - k / 18), tk); g.gain.exponentialRampToValueAtTime(.002, tk + .025); }
    s.start(t); s.stop(tk + .1);
    for (const f of [1870, 2930, 4410]) tone(t, f, 0, 0, .025 * p, .45);
  }
  function slam(p = 1, cage) {
    if (!ctx()) return; const t = ac.currentTime;
    tone(t, 78, 33, .35, .9 * Math.min(1, p), .4); noise(t, .45, 'lowpass', 340, .7, .8 * Math.min(1, p), .003, .3, master, 'brown', room());
    noise(t, .1, 'bandpass', 1200, .8, .35 * p, .001, .06);
    if (cage) rattle(t + .03, .6 * p);
  }
  function strikeBell(t, g = .3) { // boxing bell: inharmonic partials
    [[820, 1, 1.9], [1903, .55, 1.2], [3485, .3, .6], [5437, .15, .3]].forEach(([f, a, d]) => tone(t, f, 0, 0, g * a, d));
    noise(t, .03, 'highpass', 4000, .7, g * .6, .001, .01);
  }
  function bell(kind = 'start') {
    if (!ctx()) return; const t = ac.currentTime;
    if (kind === 'horn') { const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800; const e = ac.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(.12, t + .04); e.gain.setValueAtTime(.12, t + 1); e.gain.exponentialRampToValueAtTime(.0001, t + 1.3); lp.connect(e).connect(master);
      for (const f of [233, 277.2, 349.2]) { const o = track(ac.createOscillator()); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(t); o.stop(t + 1.35); } return; }
    const n = { start: 1, end: 2, final: 4 }[kind] || 1;
    for (let k = 0; k < n; k++) strikeBell(t + k * (n > 2 ? .22 : .35), .3 - k * .02);
  }
  function clap(t, g = .4) { noise(t, .05, 'bandpass', 1100, 1.2, g, .001, .03); noise(t + .008, .05, 'bandpass', 1400, 1.2, g * .7, .001, .03, master, 'white', room()); }
  function knock(t, g = .35) { noise(t, .04, 'bandpass', 2100, 3, g, .001, .02); tone(t, 1150, 900, .03, g * .4, .05, master, 'triangle'); }

  // ---- crowd bed: two decorrelated pink-noise loops, swells via gain + brightness ----
  let bed = null, base = 0, roarT = 0, booT = 0;
  function bedStart(level, v) {
    if (!ctx()) return; bedStop(0);
    venue = typeof v === 'string' ? { kind: v, tier: 0 } : v || venue;
    const K = venue.kind; base = (K === 'arena' ? .2 + (venue.tier || 0) * .02 : K === 'club' ? .15 : K === 'bk' ? .16 : .09) * level;
    const t = ac.currentTime, g = ac.createGain(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(base, t + 1.5);
    g.connect(lp).connect(master); const vs = ac.createGain(); vs.gain.value = K === 'arena' ? 1 : .4; lp.connect(vs); verbIn && vs.connect(verbIn);
    const src = [];
    for (const pan of [-.6, .6]) { const s = ac.createBufferSource(); s.buffer = buf('pink'); s.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = K === 'arena' ? 600 : 750; f.Q.value = .6;
      const p = ac.createStereoPanner ? ac.createStereoPanner() : null; if (p) { p.pan.value = pan; s.connect(f).connect(p).connect(g); } else s.connect(f).connect(g); s.start(t, pan < 0 ? 0 : 1); src.push(s); }
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = .23; lg.gain.value = base * .25; lfo.connect(lg).connect(g.gain); lfo.start(t); src.push(lfo); // crowd breathes
    const as = ac.createBufferSource(); as.buffer = buf('clap'); as.loop = true; const ag = ac.createGain(); ag.gain.value = 0; const ah = ac.createBiquadFilter(); ah.type = 'highpass'; ah.frequency.value = 700;
    as.connect(ah).connect(ag).connect(master); verbIn && ag.connect(verbIn); as.start(t); src.push(as);
    bed = { g, lp, src, ag };
  }
  function bedStop(fade = .5) { if (!bed) return; const b = bed; bed = null; const t = ac.currentTime; b.g.gain.cancelScheduledValues(t); b.g.gain.setValueAtTime(b.g.gain.value, t); b.g.gain.linearRampToValueAtTime(0, t + fade); b.ag.gain.cancelScheduledValues(t); b.ag.gain.setValueAtTime(b.ag.gain.value, t); b.ag.gain.linearRampToValueAtTime(0, t + fade); b.src.forEach(s => { try { s.stop(t + fade + .05); } catch (e) { } }); }
  function swell(mul, up, hold, down, bright) {
    if (!bed) return; const t = ac.currentTime, g = bed.g.gain, f = bed.lp.frequency;
    const tgt = Math.max(g.value, base * mul); g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(tgt, t + up); g.setValueAtTime(tgt, t + up + hold); g.linearRampToValueAtTime(base, t + up + hold + down);
    f.cancelScheduledValues(t); f.setValueAtTime(f.value, t); f.linearRampToValueAtTime(bright, t + up); f.setValueAtTime(bright, t + up + hold); f.linearRampToValueAtTime(1100, t + up + hold + down);
  }
  function applause(g, up, hold, down) {
    if (bed) { const a = bed.ag.gain, t = ac.currentTime; a.cancelScheduledValues(t); a.setValueAtTime(a.value, t); a.linearRampToValueAtTime(g, t + up); a.setValueAtTime(g, t + up + hold); a.linearRampToValueAtTime(0, t + up + hold + down); return; }
    const t = ac.currentTime, s = track(ac.createBufferSource()); s.buffer = buf('clap'); s.loop = true; const h = ac.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 700; const e = ac.createGain();
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + up); e.gain.setValueAtTime(g, t + up + hold); e.gain.linearRampToValueAtTime(0, t + up + hold + down); s.connect(h).connect(e).connect(master); verbIn && e.connect(verbIn); s.start(t); s.stop(t + up + hold + down + .1);
  }
  function vowel(f, lo, hi, n, g, up, hold, down, rise = 1.06) { // massed voices: "ooh" (f≈400) / "boo" (f≈320) / "ahh" (f≈800)
    if (full(MAXV - n)) return; const t = ac.currentTime, bp = ac.createBiquadFilter(), lp = ac.createBiquadFilter(), e = ac.createGain();
    bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 1.6; lp.type = 'lowpass'; lp.frequency.value = f * 2.2;
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + up); e.gain.setValueAtTime(g, t + up + hold); e.gain.linearRampToValueAtTime(0, t + up + hold + down);
    bp.connect(lp).connect(e).connect(master); verbIn && e.connect(verbIn); const end = t + up + hold + down + .05;
    for (let k = 0; k < n; k++) { const o = track(ac.createOscillator()), fr = rf(lo, hi); o.type = 'sawtooth'; o.frequency.setValueAtTime(fr, t); o.frequency.linearRampToValueAtTime(fr * rise, t + up + hold * .5); o.frequency.linearRampToValueAtTime(fr * .92, end); o.detune.value = rf(-30, 30); o.connect(bp); o.start(t + rf(0, .08)); o.stop(end); }
  }
  function whistle() { if (full()) return; const t = ac.currentTime + rf(0, .6), o = track(ac.createOscillator()), e = env(t, .025, .05, .7, master); const f = rf(2200, 3000); o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.25, t + .25); o.frequency.linearRampToValueAtTime(f * .9, t + .75); o.connect(e); verbIn && e.connect(verbIn); o.start(t); o.stop(t + .8); }
  const big = () => venue.kind === 'arena' ? 1 : venue.kind === 'hall' ? .5 : .75;
  function react(kind, x = 1) {
    if (!ctx()) return; const t = ac.currentTime, b = big();
    switch (kind) {
      case 'ooh': swell(1 + 1.6 * x, .12, .3, 1.6, 1900); vowel(420, 170, 300, 5, .035 * Math.min(1.5, x) * (.6 + b * .4), .18, .25, .9); break;
      case 'swell': swell(1 + x, .2, .3, 1.8, 1500); break;
      case 'murmur': swell(1.5, 1.2, .4, 1.5, 1500); break;
      case 'cheer': swell(1 + x, .3, 1, 2.2, 2400); applause(.18 * b + .05, .3, 1.2, 1.5); vowel(800, 180, 340, 4, .025, .3, .8, 1.2); if (venue.kind === 'arena') whistle(); break;
      case 'walkout': swell(3.5, 1.2, 3, 3, 3200); applause(.25 * b + .05, 1, 3, 2.5); vowel(780, 170, 340, 6, .035, 1, 2.5, 2.5, 1.03); whistle(); if (b > .7) whistle(); break;
      case 'roar': if (t - roarT < 2) { swell(4.5, .3, 2, 3.5, 3800); break; } roarT = t; swell(4.5, .25, 2.5, 4, 3800); applause(.28 * b + .06, .4, 3, 3); vowel(820, 180, 360, 6, .045, .2, 1.8, 2.5, 1.08); whistle(); whistle(); break;
      case 'boo': if (t - booT < 8) break; booT = t; vowel(320, 105, 190, 6, .05 * (.6 + b * .4), .6, 1.4, 1.2, 1.01); break;
      case 'applause': applause(.15 * b + .05, .2, 1.2 * x, 1.5); break;
      case 'ref': clap(t, .4); clap(t + .22, .4); break;
      case 'clap10': for (let k = 0; k < 3; k++) knock(t + k * .16); break;
      case 'tap': for (let k = 0; k < 3; k++) { noise(t + k * .14, .06, 'bandpass', 900, 1, .35, .001, .04); tone(t + k * .14, 140, 70, .05, .2, .06); } break;
      case 'rattle': rattle(t, x * .7); break;
    }
  }
  function crowd(level = 1, v) { if (!level) return bedStop(); bedStart(level, v); }
  function cash() { if (!ctx()) return; const t = ac.currentTime; [1568, 2093].forEach((f, k) => tone(t + k * .09, f, 0, 0, .12, .4, master, 'triangle')); }

  // ---- gym ambience: room tone, heavy bag, speed bag, skipping rope ----
  let gym = null;
  function gymSched() {
    if (!gym || !ac) return; const t = ac.currentTime; if (gym.next < t) gym.next = t + .1;
    while (gym.next < t + 1) {
      const s = gym.next, r = Math.random(), G = gym.g;
      if (r < .45) { const n = 2 + Math.floor(Math.random() * 3); for (let k = 0; k < n; k++) { const tt = s + k * rf(.2, .32), p = rf(.5, 1); tone(tt, 80, 42, .12, .45 * p, .2, G); noise(tt, .2, 'lowpass', 420, .7, .4 * p, .002, .12, G, 'white', .1); } if (Math.random() < .4) rattle(s + .05, .18); gym.next = s + n * .3 + rf(.6, 2.4); }
      else if (r < .7) { const n = 12 + Math.floor(Math.random() * 14); for (let k = 0; k < n; k++) noise(s + k * .135, .05, 'bandpass', 1500, 2, (k % 3 ? .15 : .25), .001, .018, G); gym.next = s + n * .135 + rf(.8, 2.5); }
      else if (r < .85) { for (let k = 0; k < 8; k++) noise(s + k * .42, .04, 'highpass', 3000, .7, .12, .001, .012, G); gym.next = s + 3.4 + rf(.5, 2); }
      else { hit(Math.random() < .5 ? 'jab' : 'cross', .3); gym.next = s + rf(1, 3); } // pad work
    }
  }
  function gymAmb(want) {
    if (!want) { if (gym) { const g = gym; gym = null; clearInterval(g.iv); const t = ac.currentTime; g.g.gain.setValueAtTime(g.g.gain.value, t); g.g.gain.linearRampToValueAtTime(0, t + .6); try { g.rt.stop(t + .7); } catch (e) { } } return; }
    if (gym || !ctx()) return; const t = ac.currentTime, g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.5, t + 1.5); g.connect(master);
    const rt = ac.createBufferSource(); rt.buffer = buf('brown'); rt.loop = true; const rl = ac.createBiquadFilter(); rl.type = 'lowpass'; rl.frequency.value = 260; const rg = ac.createGain(); rg.gain.value = .05; rt.connect(rl).connect(rg).connect(g); rt.start(t);
    gym = { g, rt, next: t + .5, iv: setInterval(gymSched, 300) }; gymSched();
  }
  function stop() { if (!ac) return; bedStop(.4); gymAmb(false); }
  function unlock() { gest = true; if (ac && ac.state === 'suspended') try { const r = ac.resume(); r && r.catch && r.catch(() => { }); } catch (e) { } }
  if (typeof addEventListener === 'function') { addEventListener('pointerdown', unlock, true); addEventListener('touchend', unlock, true); }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!ac || !master) return; const t = ac.currentTime; master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(document.hidden ? 0 : 1, t + .2); });
  return { hit, whoosh, slam, bell, crowd, react, stop, cash, gym: gymAmb, on, get active() { return !!bed; }, get venue() { return venue.kind; }, _unlock: unlock };
})();

// ---- wiring: hook the existing renderer / fight view without editing their files ----
addEventListener('DOMContentLoaded', () => {
  let R = null; try { R = R3D; } catch (e) { }
  const is3D = () => !!(R && R.ok);
  let stash = null; // last landed strike from the 2D view layer (kind, power), consumed by the 3D hit callback
  const powOf = (kind, big, ko, dmg) => ko ? 1.4 : big ? 1.1 : Math.max(.35, Math.min(.9, .3 + (dmg || 5) / 14 + (kind === 'jab' ? -.1 : 0)));
  const zoneKind = (z, pw) => z === 'leg' ? 'leg' : z === 'body' ? 'body' : z === 'ground' ? 'gnp' : pw < .7 ? 'jab' : 'cross';
  const A = {
    start(kind, tier) { SFX.crowd(1, { kind, tier: tier || 0 }); },
    stop() { SFX.crowd(0); },
    crowd(x = 1) { if (x < 1) SFX.react('ooh', x); else if (x >= 2) SFX.react('walkout'); else SFX.react('cheer', x); },
    bell(n = 1) { SFX.bell(n >= 3 ? 'final' : n === 2 ? 'end' : 'start'); },
    roar() { SFX.react('roar'); },
    cash() { SFX.cash(); },
    hit(zone, pw) { const s = stash; stash = null; if (s && s.zone === zone && performance.now() - s.at < 600) SFX.hit(s.kind, s.pow); else SFX.hit(zoneKind(zone, pw), pw); },
  };
  if (R) { if (R.sfx) Object.assign(R.sfx, A); else try { R.sfx = A; } catch (e) { } }
  let curDmg = 0;
  if (typeof spark === 'function') {
    const _sp = spark;
    spark = function (v, i, zone, big, a, kind, ko) {
      const out = _sp.apply(this, arguments);
      try { const pow = powOf(kind, big, ko, curDmg); if (is3D()) stash = { zone, kind: kind || zoneKind(zone, pow), pow, at: performance.now() }; else { SFX.hit(kind || zoneKind(zone, pow), pow); if (big && !ko) SFX.react('ooh', .9); } } catch (e) { }
      return out;
    };
  }
  if (typeof makeFightView === 'function') {
    const _mv = makeFightView;
    makeFightView = function () { const v = _mv.apply(this, arguments); setTimeout(() => { try { if (!is3D() && !SFX.active) SFX.crowd(1, v.bk ? 'bk' : 'club'); } catch (e) { } }, 0); return v; };
  }
  let stall = 0, clapR = 0;
  if (typeof animEvent === 'function') {
    const _ae = animEvent;
    animEvent = function (v, e) {
      const out = _ae.apply(this, arguments);
      try {
        const T = (ms, fn) => out.push([ms, fn]), cage = !v.bk;
        curDmg = e.dmg || 0;
        if (e.tm && e.k !== 'round' && e.k !== 'bell' && e.k !== 'end') { const [m, s] = e.tm.split(':').map(Number); if (m * 60 + s <= 10 && clapR !== e.r) { clapR = e.r; SFX.react('clap10'); } }
        if ((e.k === 'ctrl' || e.k === 'move') && ++stall >= 5) { stall = 0; SFX.react('boo'); }
        if (e.k === 'strike' && e.land || e.k === 'td' && e.ok || e.k === 'gnp' && e.land || e.k === 'sub') stall = 0;
        switch (e.k) {
          case 'strike': if (!e.land) T(90, () => SFX.whoosh(/block/.test(e.txt), ['leg', 'body', 'head', 'sbk', 'shk'].includes(e.kind))); else if (e.kd) T(450, () => SFX.slam(.6, false)); break;
          case 'td': if (e.ok) T(330, () => SFX.slam(/slam/.test(e.txt) ? 1.2 : .9, cage && Math.random() < .35)); else T(220, () => { SFX.slam(.4, false); if (cage && /fence/.test(e.txt)) SFX.react('rattle', 1); }); break;
          case 'sub': if (e.ok) T(300, () => SFX.react('tap')); else SFX.react('murmur'); break;
          case 'up': if (/referee/.test(e.txt)) SFX.react('ref'); break;
          case 'ko': T(650, () => SFX.slam(.8, cage && Math.random() < .5)); T(1000, () => SFX.react('ref')); break;
          case 'bell': SFX.bell('end'); SFX.react('applause'); break;
          case 'round': clapR = 0; stall = 0; break;
          case 'end': if (e.winner < 0 || /Split/.test(e.txt)) SFX.react('boo'); else if (/Decision/.test(e.txt)) SFX.react('cheer', 2); break;
        }
      } catch (x) { }
      return out;
    };
  }
  // watchdog: end the crowd bed once the fight view is gone, run gym ambience on the home screen
  setInterval(() => {
    try {
      if (SFX.active && !document.getElementById('fightc')) SFX.crowd(0);
      const md = document.getElementById('modal'), home = typeof mode !== 'undefined' && mode === 'home' && !(typeof sheet !== 'undefined' && sheet) && !(typeof titleOn !== 'undefined' && titleOn) && !(md && md.classList.contains('on')) && !document.hidden;
      SFX.gym(home && SFX.on());
    } catch (e) { }
  }, 600);
});
