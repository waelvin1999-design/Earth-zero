// ===== Save backup / transfer: export code, import code, rolling auto-backups =====
const bakKey = (s, i) => `iwBak_${s}_${i}`;
function autoBackup() {
  if (typeof G === 'undefined' || !G || G.t % 4) return;
  try { const s = G.slot || 1, cur = localStorage.getItem(slotKey(s)); if (!cur) return; const b1 = localStorage.getItem(bakKey(s, 1)); if (b1) localStorage.setItem(bakKey(s, 2), b1); localStorage.setItem(bakKey(s, 1), cur); } catch (e) { }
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
  g.slot = (typeof G !== 'undefined' && G && G.slot) || 1; localStorage.setItem(slotKey(g.slot), JSON.stringify(g)); localStorage.setItem('mmaLastSlot', g.slot); location.reload();
}
function bkMenu() {
  const s = G.slot || 1, info = i => { try { const g = JSON.parse(localStorage.getItem(bakKey(s, i)) || 'null'); return g ? `Week ${((g.t - 1) % 52) + 1}, year ${Math.floor((g.t - 1) / 52) + 1}` : null; } catch (e) { return null; } };
  const b1 = info(1), b2 = info(2), iron = G.iron;
  const el = bkBox(`<h3>Backup & transfer</h3><p class="mut">Auto-backups are taken every 4 weeks. Export a code to keep your career safe or move it to another phone.</p>
    <div class="row" style="justify-content:flex-start;flex-wrap:wrap"><button class="sm pri" data-bkx="exp">Export save code</button>${iron ? '' : `<button class="sm" data-bkx="imp">Import save code</button>`}</div>
    ${iron ? '<p class="mut">Ironman careers cannot be restored or imported.</p>' : `<p style="margin-top:10px">Restore auto-backup:</p><div class="row" style="justify-content:flex-start;flex-wrap:wrap">${b1 ? `<button class="sm" data-bkx="r1">${b1}</button>` : '<span class="mut">none yet</span>'}${b2 ? `<button class="sm" data-bkx="r2">${b2}</button>` : ''}</div>`}
    <div id="bkarea"></div><div class="row"><button class="sm" data-bkx="close">Close</button></div>`);
  el.querySelectorAll('[data-bkx]').forEach(b => b.addEventListener('click', async ev => {
    ev.stopPropagation(); const a = b.dataset.bkx, area = el.querySelector('#bkarea');
    if (a === 'close') { el.className = ''; el.innerHTML = ''; return; }
    if (a === 'exp') { save(); const code = 'IW1:' + await gz(localStorage.getItem(slotKey(s)) || JSON.stringify(G)); area.innerHTML = `<p class="mut">Copy this whole code and keep it somewhere safe (notes app, email to yourself). ${Math.round(code.length / 1024)} KB.</p><textarea readonly style="width:100%;height:90px;font-size:10px">${code}</textarea><div class="row"><button class="sm pri" id="bkcp">Copy</button></div>`;
      const ta = area.querySelector('textarea'); area.querySelector('#bkcp').onclick = async e => { e.stopPropagation(); ta.select(); let ok = false; try { await navigator.clipboard.writeText(code); ok = true; } catch (er) { try { ok = document.execCommand('copy'); } catch (e2) { } } toastG(ok ? 'Copied!' : 'Select the text and copy it manually'); }; return; }
    if (a === 'imp') { area.innerHTML = `<p class="mut">Paste a save code. This REPLACES the career in slot ${s}.</p><textarea style="width:100%;height:90px;font-size:10px" placeholder="IW1:..."></textarea><div class="row"><button class="sm pri" id="bkgo">Import</button></div>`;
      area.querySelector('#bkgo').onclick = async e => { e.stopPropagation(); try { bkLoad(await ungz(area.querySelector('textarea').value)); } catch (er) { toastG('That code is not a valid Iron Will save.'); } }; return; }
    if (a === 'r1' || a === 'r2') { area.innerHTML = `<p>Restore this backup? Progress since then is lost.</p><div class="row"><button class="sm pri" id="bkok">Yes, restore</button></div>`; area.querySelector('#bkok').onclick = e => { e.stopPropagation(); bkLoad(localStorage.getItem(bakKey(s, a === 'r1' ? 1 : 2))); }; }
  }));
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-bkup]'); if (!b) return; e.stopPropagation(); bkMenu(); }, true);
