// ===== Small saves. About 890 opponents fill 85% of a save, nearly all of it field names and default values, so each is stored as one short row. =====
// put() writes a key and, if the phone has no room left for the app, drops old backups first. save() says so when a career could not be saved.
const PK_ST = ['str', 'pow', 'grp', 'wre', 'car', 'chn', 'spd', 'iq', 'def'], PK_LV = ['youth', 'amateur', 'semipro', 'pro'], PK_RC = ['am', 'semi', 'pro', 'bk'], PK_LK = ['skin', 'hair', 'shorts', 'bald', 'beard'];
const PK_DEF = { fatigue: 0, morale: 70, inj: null, wear: 0, streak: 0, focus: 'balanced', diet: 'basic', plan: 'balanced', contract: null, promo: null, fight: null, lastFight: -99, susp: 0, wcLocked: true, nick: '', hype: 0 }, PK_NIL = { hist: 1, belts: 1, promoWins: 0, traits: 1, tt: 1 };
const PK_ROW = new Set(['id', 'first', 'last', 'c', 'born', 'adultH', 'ape', 'adultW', 'wc', 'stance', 'talent', 'pot', 'a', 'level', 'rec', 'look', 'body', 'h', 'reach', 'wt']);
const pkR = (x, d) => typeof x === 'number' && isFinite(x) ? Math.round(x * d) / d : x;
const pkKeys = (o, ks) => { if (!o || typeof o !== 'object') return false; let n = 0; for (const k in o) { if (!ks.includes(k)) return false; n++; } return n === ks.length; };
const pkNil = (v, arr) => arr ? Array.isArray(v) && !v.length : !!v && typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length;
function packN(f) {
  const x = {}, no = []; for (const k in f) { if (PK_ROW.has(k)) continue; const v = f[k]; if (v === undefined) continue; if (k in PK_DEF ? v !== PK_DEF[k] : !(k in PK_NIL && pkNil(v, PK_NIL[k]))) x[k] = v; }
  for (const k in PK_DEF) if (f[k] === undefined) no.push(k); for (const k in PK_NIL) if (f[k] === undefined) no.push(k);
  const st = (k, o) => pkKeys(o, PK_ST) ? PK_ST.map(s => pkR(o[s], 100)) : (x[k] = o, 0);
  const a = st('a', f.a), pot = st('pot', f.pot), l = f.look, okL = (pkKeys(l, PK_LK) || pkKeys(l, PK_LK.concat('fv', 'face'))) && [l.skin, l.hair, l.shorts].every(c => /^#[0-9a-f]+$/i.test(c)) && typeof l.bald === 'boolean' && typeof l.beard === 'boolean';
  let rec = 0, body = 0; const rk = pkKeys(f.rec, PK_RC) ? PK_RC : pkKeys(f.rec, PK_RC.slice(0, 3)) ? PK_RC.slice(0, 3) : null; if (rk && rk.every(k => pkKeys(f.rec[k], ['w', 'l', 'd']))) { rec = [rk.length]; for (const k of rk) rec.push(f.rec[k].w, f.rec[k].l, f.rec[k].d); while (!rec[rec.length - 1]) rec.pop(); } else x.rec = f.rec;
  if (x.tt && x.tt.every(q => pkKeys(q, ['id', 't']) && q.t >= 0 && q.t < 10)) x.tt = x.tt.map(q => q.t + q.id).join();
  if (pkKeys(f.body, ['mus', 'fat'])) body = [pkR(f.body.mus, 1000), pkR(f.body.fat, 1000)]; else x.body = f.body; if (!okL) x.look = l;
  const lv = PK_LV.indexOf(f.level); if (lv < 0) x.level = f.level;
  const r = [f.id, f.first, f.last, f.c, f.born, f.adultH, f.ape, f.adultW, f.wc, f.stance === 'Orthodox' ? 0 : f.stance === 'Southpaw' ? 1 : f.stance, pkR(f.talent, 10000), pot, a, lv, rec, okL ? [(l.skin + l.hair + l.shorts).slice(1), (l.bald ? 1 : 0) + (l.beard ? 2 : 0), ...('face' in l ? [l.fv, l.face] : [])] : 0, body, f.h === f.adultH ? 0 : f.h, f.reach === f.h + f.ape ? 0 : f.reach, f.wt, x];
  if (no.length) r.push(no); return r;
}
function unpackN(r) {
  const [id, first, last, c, born, adultH, ape, adultW, wc, st, talent, pot, a, lv, rec, look, body, h, reach, wt, x, no] = r, f = { id, first, last, c, nick: '', born, adultH, ape, adultW, wc, stance: st === 0 ? 'Orthodox' : st === 1 ? 'Southpaw' : st, talent };
  const un = v => { const o = {}; PK_ST.forEach((k, i) => o[k] = v[i]); return o; }; if (pot) f.pot = un(pot); if (a) f.a = un(a); if (lv >= 0) f.level = PK_LV[lv];
  if (rec) { f.rec = {}; for (let i = 0; i < rec[0]; i++) f.rec[PK_RC[i]] = { w: rec[i * 3 + 1] || 0, l: rec[i * 3 + 2] || 0, d: rec[i * 3 + 3] || 0 }; }
  if (look) { const [skin, hair, shorts] = look[0].split('#').map(z => '#' + z); f.look = { skin, hair, shorts, bald: !!(look[1] & 1), beard: !!(look[1] & 2) }; if (look.length > 2) { f.look.fv = look[2]; f.look.face = look[3]; } }
  if (body) f.body = { mus: body[0], fat: body[1] }; f.h = h || adultH; f.reach = reach || f.h + ape; f.wt = wt;
  for (const k in PK_DEF) f[k] = PK_DEF[k]; for (const k in PK_NIL) f[k] = PK_NIL[k] ? [] : {}; Object.assign(f, x); if (typeof f.tt === 'string') f.tt = f.tt.split(',').map(q => ({ id: q.slice(1), t: +q[0] })); if (no) for (const k of no) delete f[k]; return f;
}
function packG(g) {
  if (!g.npc) return JSON.stringify(g); const o = {}, odd = {}; for (const k in g) if (k !== 'npc') o[k] = g[k];
  o.npk = []; for (const k in g.npc) { const f = g.npc[k]; if (f && f.id === k) o.npk.push(packN(f)); else odd[k] = f; } if (Object.keys(odd).length) o.npx = odd; return JSON.stringify(o);
}
function unpackG(s) { const g = JSON.parse(s); if (g && g.npk) { g.npc = {}; for (const r of g.npk) { const f = unpackN(r); g.npc[f.id] = f; } if (g.npx) Object.assign(g.npc, g.npx); delete g.npk; delete g.npx; } return g; }

function put(k, v) {
  const go = () => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }; if (go()) return true;
  const me = (typeof G !== 'undefined' && G && G.slot) || 1, sl = [1, 2, 3].filter(n => n !== me).concat(me); // the other careers' older backups go first, this career's newest one last
  for (const i of [2, 1]) for (const n of sl) { const b = `iwBak_${n}_${i}`; if (b === k || localStorage.getItem(b) == null) continue; localStorage.removeItem(b); if (go()) return true; } return false;
}
