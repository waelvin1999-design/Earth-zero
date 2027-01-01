// ===== Save backup / transfer: export code, import code, rolling auto-backups =====
const bakKey = (s, i) => `iwBak_${s}_${i}`;
function autoBackup() {
  if (typeof G === 'undefined' || !G || G.t % 4) return;
  if (NOSAVE) return; const s = G.slot || 1, t = G.t, cur = localStorage.getItem(slotKey(s)); if (!cur || (bakInfo(s, 1) || {}).t === t) return;
  bakPack(cur, t).then(v => { const b1 = localStorage.getItem(bakKey(s, 1)); if (b1) bakPut(bakKey(s, 2), b1); bakPut(bakKey(s, 1), v); }).catch(() => { });
}
// a backup is "week|squeezed save", about an eighth of the size; the ones older versions wrote are plain saves and get squeezed at the next start
const bakPack = async (json, t) => window.CompressionStream ? `${t}|${await gz(json)}` : json;
const bakPut = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }; // a backup never pushes another backup out
function bakInfo(s, i) { try { const v = localStorage.getItem(bakKey(s, i)); if (!v) return null; const t = v[0] === '{' ? JSON.parse(v).t : +v.slice(0, v.indexOf('|')); return t ? { t } : null; } catch (e) { return null; } }
const bakRead = async (s, i) => { const v = localStorage.getItem(bakKey(s, i)); return v[0] === '{' ? v : ungz(v.slice(v.indexOf('|') + 1)); };
// one job at a time after the app has started: old backups and old full-size saves of the other careers are made small
async function saveTidy() {
  for (const n of [1, 2, 3]) {
    for (const i of [1, 2]) try { const k = bakKey(n, i), v = localStorage.getItem(k); if (v && v[0] === '{' && window.CompressionStream) { const g = unpackG(v), z = await bakPack(packG(g), g.t); if (localStorage.getItem(k) === v) bakPut(k, z); await new Promise(r => setTimeout(r, 60)); } } catch (e) { }
    try { const k = slotKey(n), v = localStorage.getItem(k); if (v && v.includes('"npc":{') && !(typeof G !== 'undefined' && G && !NOSAVE && (G.slot || 1) === n)) { bakPut(k, packG(unpackG(v))); await new Promise(r => setTimeout(r, 60)); } } catch (e) { }
  }
}
setTimeout(() => saveTidy().catch(() => { }), 3000);
// the phone has no room left even without the backups: say it, once each start and then every eight weeks
let saveTold = 0;
function saveWarn() {
  if (typeof document === 'undefined' || (saveTold && G.t < saveTold)) return; saveTold = G.t + 8;
  setTimeout(() => { const el = bkBox(`<h3>This career is not being saved</h3><p>The phone has no room left for Iron Will. If you close the app now, you lose everything since the last save.</p><p class="mut">Free some space on the phone, delete a career you no longer play (Menu, then Load career), or copy a save code and keep it somewhere safe.</p><div class="row"><button class="sm" data-bkx="close">Close</button><button class="sm pri" data-bkw="1">Copy a save code</button></div>`);
    el.querySelector('[data-bkw]').onclick = e => { e.stopPropagation(); bkMenu(); setTimeout(() => { const x = document.querySelector('#negm [data-bkx="exp"]'); if (x) x.click(); }, 60); }; el.querySelector('[data-bkx]').onclick = e => { e.stopPropagation(); el.className = ''; el.innerHTML = ''; }; }, 400);
}
if (!advanceWeek._bk) { const _aw = advanceWeek; advanceWeek = function () { const o = _aw.apply(this, arguments); try { autoBackup(); } catch (e) { } return o; }; advanceWeek._bk = 1; }
async function gz(str) { if (!window.CompressionStream) return 'J' + btoa(unescape(encodeURIComponent(str))); const b = await new Response(new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer(); let s = ''; const u = new Uint8Array(b); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return 'Z' + btoa(s); }
async function ungz(code) {
  code = code.trim().replace(/^IW1:/, '').replace(/\s+/g, '');
  if (code[0] === 'J') return decodeURIComponent(escape(atob(code.slice(1))));
  const bin = atob(code.slice(1)), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}
function bkBox(html) { let el = document.getElementById('negm'); if (!el) { negDraw(); el = document.getElementById('negm'); } el.className = 'on'; el.innerHTML = `<div class="ngb">${html}</div>`; el.onclick = e => { if (e.target === el || e.target.dataset.bkx === 'close') { el.className = ''; el.innerHTML = ''; } }; return el; }
function bkLoad(json) {
  const g = JSON.parse(json); if (!g || !Array.isArray(g.fighters) || g.t == null) throw new Error('bad');
  g.slot = (typeof G !== 'undefined' && G && G.slot) || 1; if (!put(slotKey(g.slot), g.npc ? packG(g) : JSON.stringify(g))) return toastG('There is no room left on the phone for this career.'); put('mmaLastSlot', g.slot); NOSAVE = true; location.reload();
}
function bkMenu() {
  const s = G.slot || 1, info = i => { const g = bakInfo(s, i); return g ? `Week ${((g.t - 1) % 52) + 1}, year ${Math.floor((g.t - 1) / 52) + 1}` : null; };
  const b1 = info(1), b2 = info(2), iron = G.iron;
  const el = bkBox(`<h3>Backup & transfer</h3><p class="mut">Auto-backups are taken every 4 weeks. Export a code to keep your career safe or move it to another phone.</p>
    <div class="row" style="justify-content:flex-start;flex-wrap:wrap"><button class="sm pri" data-bkx="exp">Export save code</button>${iron ? '' : `<button class="sm" data-bkx="imp">Import save code</button>`}</div>
    ${iron ? '<p class="mut">Ironman careers cannot be restored or imported.</p>' : `<p style="margin-top:10px">Restore auto-backup:</p><div class="row" style="justify-content:flex-start;flex-wrap:wrap">${b1 ? `<button class="sm" data-bkx="r1">${b1}</button>` : '<span class="mut">none yet</span>'}${b2 ? `<button class="sm" data-bkx="r2">${b2}</button>` : ''}</div>`}
    <div id="bkarea"></div><div class="row"><button class="sm" data-bkx="close">Close</button></div>`);
  el.querySelectorAll('[data-bkx]').forEach(b => b.addEventListener('click', async ev => {
    ev.stopPropagation(); const a = b.dataset.bkx, area = el.querySelector('#bkarea');
    if (a === 'close') { el.className = ''; el.innerHTML = ''; return; }
    if (a === 'exp') { save(); const code = 'IW1:' + await gz(packG(G)); area.innerHTML = `<p class="mut">Copy this whole code and keep it somewhere safe (notes app, email to yourself). ${Math.round(code.length / 1024)} KB.</p><textarea readonly style="width:100%;height:90px;font-size:10px">${code}</textarea><div class="row"><button class="sm pri" id="bkcp">Copy</button></div>`;
      const ta = area.querySelector('textarea'); area.querySelector('#bkcp').onclick = async e => { e.stopPropagation(); ta.select(); let ok = false; try { await navigator.clipboard.writeText(code); ok = true; } catch (er) { try { ok = document.execCommand('copy'); } catch (e2) { } } toastG(ok ? 'Copied!' : 'Select the text and copy it manually'); }; return; }
    if (a === 'imp') { area.innerHTML = `<p class="mut">Paste a save code. This REPLACES the career in slot ${s}.</p><textarea style="width:100%;height:90px;font-size:10px" placeholder="IW1:..."></textarea><div class="row"><button class="sm pri" id="bkgo">Import</button></div>`;
      area.querySelector('#bkgo').onclick = async e => { e.stopPropagation(); try { bkLoad(await ungz(area.querySelector('textarea').value)); } catch (er) { toastG('That code is not a valid Iron Will save.'); } }; return; }
    if (a === 'r1' || a === 'r2') { area.innerHTML = `<p>Restore this backup? Progress since then is lost.</p><div class="row"><button class="sm pri" id="bkok">Yes, restore</button></div>`; area.querySelector('#bkok').onclick = e => { e.stopPropagation(); bakRead(s, a === 'r1' ? 1 : 2).then(bkLoad).catch(() => toastG('That backup cannot be read.')); }; }
  }));
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-bkup]'); if (!b) return; e.stopPropagation(); bkMenu(); }, true);
