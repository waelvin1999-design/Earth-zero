import { createMap } from './map.js';
import { createWorldClock } from './clock.js';

const $ = id => document.getElementById(id);

let world = null;
let selected = '';
let mode = 'one';
let sending = false;
let localGroupMessages = [];
const worldClock=createWorldClock();
let refreshSequence=0;
let historyRequest = 0;
let influencing = false;
let interventionRetry = null;
let fullPeerHistory = null;
let startingPeer = false;
let peerRetry = null;
const requestId = () => globalThis.crypto?.randomUUID?.() || 'command-' + Date.now() + '-' + Math.random().toString(36).slice(2);
let focusId = null;
let liveSequence = 0;
let seenEventAt = null;
let lastEra = null;
const SHIRT = ['#e0b44c','#5fb5a4','#9b86d6','#e2795f','#6aa2dc','#d36d9a','#8cbf5a','#e59a3a','#4f7fc4','#c45d4f'];
function strHash(s) { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
const personColor = id => SHIRT[(strHash(id) >>> 8) % SHIRT.length];
const WEATHER_ICON = {clear:'☀️',cloudy:'☁️',rain:'🌧️',storm:'⛈️',fog:'🌫️',heatwave:'🔥',snow:'❄️'};
const SEASON_ICON = {spring:'🌱',summer:'🌻',autumn:'🍂',winter:'⛄'};
const MILESTONES = [
  ['🔍','First discovery',w=>(w.discoveries||[]).length>0],
  ['💡','First invention',w=>(w.inventions||[]).length>0],
  ['🧪','A design proven',w=>(w.inventions||[]).some(p=>p.status==='tested')],
  ['🛖','First shelter',w=>(w.buildings||[]).some(b=>b.purpose==='shelter')],
  ['🏠','Someone has a home',w=>(w.agents||[]).some(a=>a.alive&&a.homeId)],
  ['⚑','First settlement',w=>(w.colonies||[]).length>0],
  ['👶','First child born',w=>(w.agents||[]).some(a=>(a.generation||0)>0)],
  ['🤝','First trade',w=>(w.trades||[]).length>0],
  ['🏛️','First institution',w=>(w.institutions||[]).length>0],
  ['⛵','First vehicle',w=>(w.vehicles||[]).length>0],
  ['🏘️','Three buildings',w=>(w.buildings||[]).length>=3],
  ['👪','Population of 10',w=>(w.agents||[]).filter(a=>a.alive).length>=10]
];
const ERAS = [[0,'🔥','Age of Wanderers'],[2,'🔍','Age of Discovery'],[4,'🛠️','Age of Makers'],[6,'🛖','Age of Settlers'],[9,'🏛️','Age of Societies'],[12,'🌍','Age of Civilization']];
const mapView = createMap($('mapCanvas'), {
  onSelect: agent => selectPerson(agent.id, false),
  onDeselect: () => closeFocus(),
  onZoom: percent => { $('zoomLevel').textContent = percent + '%'; }
});
mapView.setClock?.(() => worldClock.read()?.time);
$('zoomIn').onclick = mapView.zoomIn;
$('zoomOut').onclick = mapView.zoomOut;
$('focusAgents').onclick = mapView.focus;
$('overview').onclick = mapView.overview;

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({
    '&':'&amp;',
    '<':'&lt;',
    '>':'&gt;',
    '"':'&quot;',
    "'":'&#39;'
  }[c]));
}

async function api(url, options) {
  const response = await fetch(url, {
    cache: 'no-store',
    signal:AbortSignal.timeout(url==='/api/state'||url==='/api/live'?15000:120000),
    ...options
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'Server error');
  }
  return data;
}

function formatTime(value) {
  return new Date(value).toLocaleString('en-GB', {
    day:'numeric',
    month:'short',
    year:'numeric',
    hour:'2-digit',
    minute:'2-digit',
    timeZone:'UTC'
  });
}

function renderMap() { if (world) mapView.update(world); }

const pct = n => Math.max(0, Math.min(100, Math.round(n ?? 0)));
const cap = text => { const t = String(text || ''); return t.charAt(0).toUpperCase() + t.slice(1); };
function needBars(a) {
  const bar = (label, value, color) => `<span class="bar">${label}<i><b style="width:${pct(value)}%;background:${color}"></b></i></span>`;
  return `<div class="bars">${bar('Health', a.health ?? (a.alive ? 100 : 0), (a.health ?? 100) < 40 ? 'var(--bad)' : 'var(--good)')}${bar('Food', 100 - (a.needs?.hunger || 0), 'var(--warn)')}${bar('Water', 100 - (a.needs?.thirst || 0), 'var(--water)')}${bar('Energy', a.needs?.energy ?? 0, 'var(--accent)')}</div>`;
}
function planLine(a) {
  const p = a.workPlan;
  if (!p) return '';
  return `<p class="plan">📋 ${escapeHTML(p.goal)}<br><small>${escapeHTML(p.status)} · step ${Math.min(p.index+1,p.steps.length)}/${p.steps.length}${p.completedActions!==undefined?` · ${p.completedActions} actions`:''}${p.blocked?' · '+escapeHTML(p.blocked):''}</small></p>`;
}
function itemName(key) { return world.giftCatalog?.find(g => g.id === key)?.name || world.inventions?.find(p => p.id === key)?.name || key.replace(/_/g,' '); }
function inventoryText(a, limitItems = 0) {
  const items = Object.entries(a.inventory || {}).filter(([,n]) => n > 0).sort((x,y) => y[1]-x[1]);
  const shown = limitItems ? items.slice(0, limitItems) : items;
  return shown.map(([key,n]) => `${escapeHTML(itemName(key))} × ${n}`).join(' · ') + (limitItems && items.length > limitItems ? ` · +${items.length-limitItems} more` : '') || 'Empty';
}

function renderAgents() {
  if (!world) return;
  const open = new Set([...($('agents').querySelectorAll?.('details[open]') || [])].map(d => d.closest?.('[data-agent]')?.dataset.agent));
  $('agents').innerHTML = world.agents.map(a => `
    <div class="agent ${a.alive ? '' : 'dead'} ${a.id === focusId ? 'selected' : ''}" data-agent="${escapeHTML(a.id)}">
      <div class="agent-head"><span class="avatar" style="background:${personColor(a.id)}">${escapeHTML((a.name||'?').charAt(0))}</span>
        <div><h3>${escapeHTML(a.name)} ${a.alive ? '' : '✝'}${a.pregnancy ? ' 👶' : ''}${a.homeId ? ' 🏠' : ''}</h3>
        <small class="agent-meta">Age ${Math.floor(a.age)} · Generation ${a.generation || 0} · (${a.x}, ${a.y})${a.factionId ? ' · ' + escapeHTML(world.factions?.find(f => f.id === a.factionId)?.name || 'Faction') : ''}</small></div></div>
      ${a.alive ? `<p class="doing">${escapeHTML(cap(a.lastAction || 'Looking around'))}</p>${needBars(a)}${planLine(a)}` : `<p class="doing">${escapeHTML(a.causeOfDeath || 'Deceased')}</p>`}
      ${a.divineOrder ? `<p class="god-badge">Hidden order: ${escapeHTML(a.divineOrder.action)} ${escapeHTML(world.agents.find(b => b.id === a.divineOrder.target)?.name || '')}</p>` : ''}
      <details ${open.has(a.id) ? 'open' : ''}><summary>More about ${escapeHTML(a.name)}</summary>
        <p>${escapeHTML(a.identity || '')}</p>
        <p><b>Goal:</b> ${escapeHTML(a.goal || '')}</p>
        <p><b>Thought:</b> ${escapeHTML(a.lastThought || '')}</p>
        <p><b>Health:</b> ${Math.round(a.health ?? (a.alive ? 100 : 0))}/100 ${a.invulnerable ? ' · Divine protection' : ''}</p>
        ${a.homeId ? `<p><b>Home:</b> ${escapeHTML(world.buildings?.find(b=>b.id===a.homeId)?.name || 'Shelter')}</p>` : ''}
        <p class="inventory"><b>Inventory:</b> ${inventoryText(a)}</p>
        <p><b>Hunger:</b> ${Math.round(a.needs?.hunger || 0)} · <b>Thirst:</b> ${Math.round(a.needs?.thirst || 0)} · <b>Energy:</b> ${Math.round(a.needs?.energy || 0)}</p>
        <p><b>Memories:</b> ${a.memoryCount ?? (a.memories || []).length} · <b>Known designs:</b> ${(a.knowledge || []).length}</p>
        <p>${Object.entries(a.traits || {}).map(([trait,value]) => `${escapeHTML(trait)} ${Math.round(value)}`).join(' · ')}</p>
        <p><b>Parents:</b> ${(a.parents || []).map(id => escapeHTML(world.agents.find(p => p.id === id)?.name || id)).join(', ') || 'Founding generation'}</p>
        <p><b>Relationships:</b> ${Object.entries(a.relationships || {}).map(([id,value]) => `${escapeHTML(world.agents.find(p => p.id === id)?.name || id)}: ${Math.round(value)}`).join(' · ') || 'Still getting to know others'}</p>
        ${(a.memories || []).slice(-3).map(m => `<p>“${escapeHTML(m.text)}”</p>`).join('')}
      </details>
    </div>
  `).join('');
}

function renderFocus() {
  const card = $('focusCard');
  const a = world?.agents.find(x => x.id === focusId);
  if (!a) { card.hidden = true; return; }
  card.hidden = false;
  card.innerHTML = `<button class="close secondary" data-act="close" aria-label="Close">✕</button>
    <div class="agent-head"><span class="avatar" style="background:${personColor(a.id)}">${escapeHTML(a.name.charAt(0))}</span>
      <div><h3>${escapeHTML(a.name)}${a.alive ? '' : ' ✝'}</h3><small>Age ${Math.floor(a.age)} · Gen ${a.generation || 0} · (${a.x}, ${a.y})${a.homeId ? ' · 🏠 housed' : ''}</small></div></div>
    <p class="doing">${escapeHTML(cap(a.alive ? a.lastAction || 'Looking around' : a.causeOfDeath || 'Deceased'))}</p>
    ${a.alive ? needBars(a) : ''}${planLine(a)}
    ${a.lastThought ? `<p class="muted" style="font-size:12px">💭 ${escapeHTML(a.lastThought)}</p>` : ''}
    ${a.inventory ? `<p class="inventory muted">🎒 ${inventoryText(a, 5)}</p>` : ''}
    <div class="row">${a.alive && a.age >= 18 ? '<button data-act="talk" type="button">💬 Talk</button>' : ''}<button class="secondary" data-act="follow" type="button">🎯 Follow</button><button class="secondary" data-act="more" type="button">ℹ Details</button></div>`;
}
function selectPerson(id, moveCamera = true) {
  focusId = id;
  if (moveCamera) {
    mapView.select?.(id, { follow: true });
    // On narrow screens the list sits below the map; bring the map back into view.
    if (typeof innerWidth === 'number' && innerWidth <= 900) $('worldMap').scrollIntoView?.({behavior:'smooth', block:'start'});
  }
  renderFocus(); renderAgents();
}
function closeFocus() { focusId = null; mapView.deselect?.(); renderFocus(); renderAgents(); }
function talkTo(id) {
  const a = world?.agents.find(x => x.id === id);
  if (sending || !a || !a.alive || a.age < 18) return;
  selected = id; setMode('one');
  $('agentSelect').value = selected;
  showTab('talk');
  $('conversationPanel').scrollIntoView({behavior:'smooth'});
}
function showTab(name) {
  document.querySelectorAll?.('.tabs [data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
  document.querySelectorAll?.('.tab-panel').forEach(p => { p.hidden = p.dataset.panel !== name; });
}

function eraOf(w) {
  const done = MILESTONES.filter(([, , test]) => { try { return test(w); } catch { return false; } }).length;
  let index = 0; ERAS.forEach(([need], i) => { if (done >= need) index = i; });
  return { done, index, era: ERAS[index], next: ERAS[index + 1] };
}
function renderChronicle() {
  const {done, index, era, next} = eraOf(world);
  $('eraName').textContent = era[2];
  $('eraTitle').textContent = era[2];
  $('eraIcon').textContent = era[1];
  $('eraNext').textContent = next ? `${done} of ${MILESTONES.length} milestones · ${next[0] - done} more to reach the ${next[2]}` : `All ${MILESTONES.length} milestones reached`;
  $('eraProgress').style.width = (next ? Math.round((done - era[0]) / (next[0] - era[0]) * 100) : 100) + '%';
  if (lastEra !== null && index > lastEra) toast(`A new era begins: ${era[2]}`);
  lastEra = index;
  $('milestones').innerHTML = MILESTONES.map(([icon, label, test]) => { let ok = false; try { ok = test(world); } catch {} return `<div class="milestone ${ok ? 'done' : ''}"><span>${icon}</span>${escapeHTML(label)}</div>`; }).join('');
  const living = world.agents.filter(a => a.alive).length;
  const stats = [[living,'Living'],[world.agents.filter(a => (a.generation||0) > 0).length,'Born'],[world.agents.filter(a => !a.alive).length,'Died'],
    [(world.buildings||[]).length,'Buildings'],[(world.inventions||[]).length,'Designs'],[world.exploredCount ?? '—','Tiles explored']];
  $('worldStats').innerHTML = stats.map(([n,label]) => `<div class="stat"><strong>${escapeHTML(n)}</strong><small>${label}</small></div>`).join('');
}
function renderClimate() {
  const c = world?.climate;
  if (!c) return;
  const season = c.season ? c.season.charAt(0).toUpperCase() + c.season.slice(1) : '';
  $('climateChip').textContent = `${SEASON_ICON[c.season] || ''} ${season} · ${WEATHER_ICON[c.weather] || ''} ${c.label || c.weather}`;
  $('climateChip').title = `Day ${c.seasonDay} of 7 this season · Year ${c.year}${c.exposed ? ' · Harsh weather: shelter protects people' : ''}${c.rainwater ? ' · People can drink rainwater' : ''}`;
}
function toast(text) {
  const box = $('toasts');
  if (typeof box.insertAdjacentHTML !== 'function') return;
  box.insertAdjacentHTML('beforeend', `<div class="toast">${escapeHTML(text)}</div>`);
  const el = box.lastElementChild; el?.addEventListener?.('animationend', () => el.remove());
  while (box.children.length > 4) box.firstElementChild.remove();
}
function announceEvents(events) {
  const latest = (events || [])[0]?.at;
  if (seenEventAt === null) { seenEventAt = latest || 0; return; }
  const fresh = (events || []).filter(e => e.at > seenEventAt).slice(0, 3).reverse();
  for (const e of fresh) toast(e.text);
  if (latest > seenEventAt) seenEventAt = latest;
}

function renderEvents() {
  $('events').innerHTML = (world.events || []).map(e => `
    <div class="event">
      <small>${escapeHTML(new Date(e.at).toLocaleTimeString())}</small>
      <div>${escapeHTML(e.text)}</div>
    </div>
  `).join('') || '<p class="muted">No events yet.</p>';

  $('discoveries').innerHTML =
    '<b>Discoveries</b>' +
    ((world.discoveries || []).length
      ? world.discoveries.slice(-10).reverse()
          .map(d => `<p>${escapeHTML(d.agent)}: ${escapeHTML(d.finding)}</p>`)
          .join('')
      : '<p class="muted">None yet.</p>');

  $('inventions').innerHTML = (world.inventions || []).slice(-12).reverse().map(p => `<div class="invention"><b>${escapeHTML(p.name)}</b><span class="badge">${p.status === 'tested' ? 'Tested prototype' : 'Untested design'}</span><p>${escapeHTML(p.description || p.principle)}</p><small>${escapeHTML(p.category)} · ${p.trials.length} trials · ${(world.buildings || []).filter(b=>b.projectId===p.id).length+(world.vehicles || []).filter(b=>b.projectId===p.id).length+world.agents.reduce((n,a)=>n+(a.inventory[p.id]||0),0)} built</small></div>`).join('') || '<p class="muted">Ideas will appear here as people propose and test them.</p>';
  $('economy').innerHTML = `<p><b>${(world.trades || []).length}</b> recent completed trades · <b>${(world.buildings || []).length}</b> buildings · <b>${(world.vehicles || []).length}</b> vehicles</p>` + (world.institutions || []).map(i => `<p><b>${escapeHTML(i.name)}</b> · ${i.members.length} members<br><small>${escapeHTML(i.rules)}</small></p>`).join('');
  const factionName=id=>world.factions?.find(f=>f.id===id)?.name || 'Unknown faction';
  $('factions').innerHTML=(world.factions || []).map(f=>`<p><b>${escapeHTML(f.name)}</b> · ${world.agents.filter(a=>a.alive&&a.factionId===f.id).map(a=>escapeHTML(a.name)).join(', ') || 'No living members'}</p>`).join('') || '<p class="muted">No factions yet.</p>';
  $('wars').innerHTML=(world.divinePeace?'<p class="god-badge">Divine peace is enforced. Agents cannot declare new wars.</p>':'')+(world.wars || []).slice(-10).reverse().map(w=>`<div class="war-card"><b>${escapeHTML(factionName(w.sideA))} vs ${escapeHTML(factionName(w.sideB))}</b><p>${escapeHTML(w.status)} · ${(w.casualties || []).length} casualties${w.divinePeace?' · Divine peace':''}</p><small>${escapeHTML(w.reason || '')}</small></div>`).join('');
  $('battles').innerHTML=(world.battles || []).slice(-15).reverse().map(b=>`<p>${escapeHTML(world.agents.find(a=>a.id===b.attacker)?.name || 'Unknown')} → ${escapeHTML(world.agents.find(a=>a.id===b.defender)?.name || 'Unknown')}: ${Math.round(b.damage)} damage · ${Math.round(b.health)} health remaining</p>`).join('') || '<p class="muted">No combat yet.</p>';

  $('colonies').innerHTML =
    '<b>Settlements</b>' +
    ((world.colonies || []).length
      ? world.colonies.map(c =>
          `<p>🏘️ ${escapeHTML(c.name)}</p>`).join('')
      : '<p class="muted">None yet.</p>');
}

function updatePicker() {
  const options = world.agents.map(a => `<option value="${escapeHTML(a.id)}">${escapeHTML(a.name)}${a.alive?'':' (deceased)'}</option>`).join('');
  for (const id of ['influenceTarget','peerFilter']) {
    const previous = $(id).value || 'all';
    $(id).innerHTML = '<option value="all">Everyone</option>' + options;
    $(id).value = previous === 'all' || world.agents.some(a => a.id === previous) ? previous : 'all';
  }
  const adults = world.agents.filter(a => a.alive && a.age >= 18);
  const adultOptions = adults.map(a => `<option value="${escapeHTML(a.id)}">${escapeHTML(a.name)}</option>`).join('');
  for (const id of ['peerFrom','peerTo','godOther']) {
    const old = $(id).value;
    $(id).innerHTML = adultOptions;
    const first = adults.find(a => a.id === $('peerFrom').value) || adults[0];
    const fallback = id === 'peerFrom' ? adults[0] : adults.filter(a => a !== first).sort((a,b) =>
      Math.abs(a.x-first.x)+Math.abs(a.y-first.y)-Math.abs(b.x-first.x)-Math.abs(b.y-first.y))[0];
    $(id).value = adults.some(a => a.id === old) ? old : fallback?.id || '';
  }
  if (sending) return;
  const living = world.agents.filter(a => a.alive && a.age >= 18);
  const old = selected;
  if (!living.some(a => a.id === selected)) {
    selected = living[0]?.id || '';
  }

  $('agentSelect').innerHTML = living.map(a =>
    `<option value="${escapeHTML(a.id)}">${escapeHTML(a.name)}</option>`
  ).join('');

  $('agentSelect').value = selected;

  if (old !== selected && mode === 'one') {
    loadHistory();
  }
}

function renderInfluence() {
  $('interventionLog').innerHTML = (world.interventions || []).slice(-8).reverse().map(r =>
    `<details><summary>${escapeHTML(r.command)} · ${r.changes.length} changes</summary>${r.changes.map(c => `<p>${escapeHTML(c)}</p>`).join('')}</details>`).join('');
  const recent = world.agentConversations || [];
  if (fullPeerHistory) {
    const byId = new Map([...fullPeerHistory,...recent].map(m => [m.id,m]));
    fullPeerHistory = [...byId.values()].sort((a,b) => a.at - b.at);
  }
  const filter = $('peerFilter').value || 'all';
  const messages = (fullPeerHistory || recent).filter(m => filter === 'all' || m.from === filter || m.to === filter);
  const box = $('peerHistory');
  const atBottom = box.scrollTop + box.clientHeight >= box.scrollHeight - 60;
  const oldTop = box.scrollTop;
  const status = {pending:'Waiting for a reply…',busy:'Recipient was busy',unavailable:'Recipient unavailable',failed:'Reply unavailable — AI error',interrupted:'Reply interrupted by an observer command or chat'};
  box.innerHTML = messages.map(m => `<div class="message"><strong>${escapeHTML(m.speaker)} → ${escapeHTML(m.recipient)}</strong>${escapeHTML(m.text)}<small>${escapeHTML(new Date(m.at).toLocaleTimeString())}${m.initiatedBy === 'observer' ? ' · Topic from you' : ''}${status[m.replyStatus] ? ' · ' + status[m.replyStatus] : ''}</small></div>`).join('') || '<p class="muted">No conversations yet. People will speak when they choose to talk to someone nearby.</p>';
  box.scrollTop = atBottom ? box.scrollHeight : oldTop;
}

async function changeWorld(quickGift = false, operation = null) {
  if (influencing) return;
  const payload = { target:$('influenceTarget').value || 'all' };
  if(operation)payload.operation=operation;
  else if (quickGift) {
    const item={ name:$('giftName').value.trim(), quantity:Number($('giftQuantity').value),
      category:$('giftCategory').value, medium:$('giftMedium').value, description:$('giftDescription').value.trim() };
    if($('giftAction').value==='take')payload.operation={...item,type:'remove',quantity:$('takeAll').checked?'all':item.quantity};
    else payload.gift=item;
  }
  else {
    payload.command = $('worldCommand').value.trim();
    if (!payload.command) { $('influenceStatus').textContent = 'Write what you want to change.'; return; }
  }
  const serialized = JSON.stringify(payload);
  if (!interventionRetry || interventionRetry.serialized !== serialized) interventionRetry = {
    serialized, requestId:requestId()
  };
  payload.requestId = interventionRetry.requestId;
  influencing = true;
  $('commandBtn').disabled = true; $('giftBtn').disabled = true;$('godBtn').disabled=true;
  $('influenceStatus').textContent = quickGift || operation ? 'Applying your divine change…' : 'Gemini is interpreting your command…';
  try {
    const result = await api('/api/intervene', { method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload) });
    $('influenceStatus').textContent = result.receipt.changes.join('\n');
    interventionRetry = null;
    await refresh();
  } catch (e) { $('influenceStatus').textContent = e.message; }
  finally { influencing = false; $('commandBtn').disabled = false; $('giftBtn').disabled = false;$('godBtn').disabled=false; }
}

function useGodPower() {
  const power=$('godPower').value,other=$('godOther').value;
  const operations={
    health:{type:'health',value:Number($('godValue').value)},needs:{type:'needs',values:{hunger:0,thirst:0,energy:100}},
    protect:{type:'protect',value:true},unprotect:{type:'protect',value:false},revive:{type:'revive'},release:{type:'release'},
    war:{type:'war',enemy:other,enforce:true},peace:{type:'peace'},attack:{type:'order',action:'attack',target:other,repeat:true},
    family:{type:'family',partner:other},faction:{type:'faction',name:$('godFaction').value.trim()}
  };
  return changeWorld(false,operations[power]);
}

async function saveWorld() {
  $('saveBtn').disabled=true;
  try {
    const result=await api('/api/save',{method:'POST'});
    $('saveStatus').textContent='Saved '+new Date(result.savedAt).toLocaleTimeString()+(result.backend==='file'?' to server storage. Download a backup to protect progress from free-host restarts.':' to the database.');
  }catch(e){$('saveStatus').textContent=e.message;}
  finally{$('saveBtn').disabled=false;}
}
async function downloadWorld() {
  $('exportBtn').disabled=true;
  try {
    const backup=await api('/api/save/export');
    const blob=new Blob([JSON.stringify(backup)],{type:'application/json'});
    const url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download='earth-zero-'+new Date().toISOString().slice(0,19).replace(/:/g,'-')+'.json';
    document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
    $('saveStatus').textContent='Backup downloaded with the complete world, memories, conversations and discoveries. Keep it to restore after a restart.';
  }catch(e){$('saveStatus').textContent=e.message;}
  finally{$('exportBtn').disabled=false;}
}
async function restoreWorld(file) {
  if(!file)return;
  if(file.size>10*1024*1024){$('saveStatus').textContent='Choose an Earth Zero backup smaller than 10 MB.';return;}
  if(!confirm('Replace the current world with this backup? Download the current world first if you want to keep it.'))return;
  $('importBtn').disabled=true;
  try {
    const envelope=JSON.parse(await file.text());
    await api('/api/save/import',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(envelope)});
    historyRequest++;fullPeerHistory=null;localGroupMessages=[];interventionRetry=null;peerRetry=null;selected='';
    await refresh();await loadHistory();mapView.focus();
    $('saveStatus').textContent='Backup restored and saved. People, memories and histories are back.';
  }catch(e){$('saveStatus').textContent=e.message;}
  finally{$('importBtn').disabled=false;$('importFile').value='';}
}

async function startTheirConversation() {
  if(startingPeer)return;
  const payload={from:$('peerFrom').value,to:$('peerTo').value,topic:$('peerTopic').value.trim()};
  const serialized=JSON.stringify(payload);
  if(!peerRetry || peerRetry.serialized!==serialized)peerRetry={serialized,requestId:requestId()};
  payload.requestId=peerRetry.requestId;
  startingPeer=true;$('peerStartBtn').disabled=true;
  $('peerStartStatus').textContent='Starting their conversation…';
  try {
    await api('/api/agent-conversations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
    $('peerStartStatus').textContent='Conversation started. Their lines appear below as they arrive.';
    peerRetry=null;
    await refresh();
  } catch(e){$('peerStartStatus').textContent=e.message;}
  finally{startingPeer=false;$('peerStartBtn').disabled=false;}
}

function showMessages(messages) {
  $('chatHistory').innerHTML = messages.map(m => `
    <div class="message ${m.who === 'You' ? 'you' : ''} ${m.error ? 'error' : ''}">
      <strong>${escapeHTML(m.who)}</strong>
      ${escapeHTML(m.text)}
    </div>
  `).join('');

  $('chatHistory').scrollTop = $('chatHistory').scrollHeight;
}

async function loadHistory() {
  const current = selected;
  const currentMode = mode;
  const request = ++historyRequest;
  if (mode === 'one' && !selected) { showMessages([]); return; }
  try {
    const data = await api('/api/history?agentId=' + encodeURIComponent(mode === 'all' ? 'all' : current));
    if (sending || request !== historyRequest || mode !== currentMode || (currentMode === 'one' && selected !== current)) return;
    if (mode === 'all') {
      localGroupMessages = data.messages || [];
      showMessages(localGroupMessages);
    } else {
      const agent = world?.agents.find(a => a.id === current);
      showMessages((data.messages || []).map(m => ({
        who: m.role === 'user' ? 'You' : (agent?.name || 'Agent'), text: m.content
      })));
    }
  } catch (e) { $('chatStatus').textContent = e.message; }
}

// Read NDJSON incrementally; network chunks may split JSON and UTF-8 characters.
async function groupChat(message, onReply) {
  const response = await fetch('/api/chat-all', {
    method: 'POST', cache: 'no-store',
    headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' },
    body: JSON.stringify({ message })
  });
  if (!response.ok) {
    const data = await response.json();
    throw new Error(data.error || 'Group conversation unavailable');
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let done = false;
  const consume = line => {
    if (!line.trim()) return;
    const item = JSON.parse(line);
    if (item.type === 'reply') onReply(item);
    if (item.type === 'done') done = true;
  };
  try {
    while (true) {
      const part = await reader.read();
      buffer += decoder.decode(part.value, { stream: !part.done });
      const lines = buffer.split('\n');
      buffer = lines.pop();
      lines.forEach(consume);
      if (part.done) break;
    }
    consume(buffer);
    if (!done) throw new Error('Connection interrupted. Finished replies are saved; reload the conversation to check.');
  } finally { reader.releaseLock(); }
}

function setMode(next) {
  if (sending) return;

  mode = next;

  $('individualBtn').className =
    next === 'one' ? 'active' : 'secondary';
  $('everyoneBtn').className =
    next === 'all' ? 'active' : 'secondary';

  $('singlePicker').style.display =
    next === 'one' ? 'block' : 'none';

  $('conversationTitle').textContent =
    next === 'one' ? 'Individual conversation' : 'Group conversation';

  $('sendBtn').textContent =
    next === 'one' ? 'Speak' : 'Speak to Everyone';

  $('chatStatus').textContent = '';

  if (next === 'all') showMessages(localGroupMessages);
  loadHistory();
}

async function sendMessage() {
  if (sending) return;

  const message = $('message').value.trim();
  if (!message) return;

  sending = true;
  historyRequest++;
  $('agentSelect').disabled = true;
  $('individualBtn').disabled = true;
  $('everyoneBtn').disabled = true;
  $('clearBtn').disabled = true;
  $('sendBtn').disabled = true;
  $('chatStatus').textContent = 'Waiting for Gemini...';

  try {
    if (mode === 'all') {
      localGroupMessages.push({ who: 'You', text: message });
      showMessages(localGroupMessages);

      let replies = 0;
      let failed = 0;
      await groupChat(message, r => {
        replies++;
        if (r.error) failed++;
        localGroupMessages.push({ who: r.name, text: r.reply || r.error, error: !!r.error });
        showMessages(localGroupMessages);
        $('chatStatus').textContent = `${replies} replies received${failed ? ` (${failed} unavailable)` : ''}…`;
      });
      $('chatStatus').textContent = `${replies - failed} people replied${failed ? `; ${failed} could not respond` : ''}.`;
    } else {
      if (!selected) throw new Error('No living adult selected');

      const data = await api('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentId: selected,
          message
        })
      });

      sending = false;
      await loadHistory();
      $('chatStatus').textContent = 'Reply received.';
    }

    $('message').value = '';
    refresh();
  } catch (e) {
    $('chatStatus').textContent = 'Connection error: ' + e.message;

    if (mode === 'all') {
      localGroupMessages.push({
        who: 'System',
        text: e.message,
        error: true
      });
      showMessages(localGroupMessages);
    }
  } finally {
    sending = false;
    $('sendBtn').disabled = false;
    $('agentSelect').disabled = false;
    $('individualBtn').disabled = false;
    $('everyoneBtn').disabled = false;
    $('clearBtn').disabled = false;
  }
}

async function refresh() {
  const sequence=++refreshSequence,sentAt=performance.now();
  try {
    const next = await api('/api/state');
    if(!worldClock.sync(next,sequence,sentAt))return;
    world=next;

    $('population').textContent =
      world.agents.filter(a => a.alive).length;

    $('aiStatus').textContent =
      world.modelReady ? 'Connected' : world.ai?.error?.code==='rate_limit' ? 'Quota paused' : ({ checking: 'Verifying…', error: 'Unavailable', unverified: 'Not verified', unconfigured: 'Not configured' }[world.ai?.state] || 'Not verified');
    $('aiStatus').title = (world.ai?.error?.message || '')+(world.ai?.retryAt?` Retry after ${new Date(world.ai.retryAt).toLocaleTimeString()}.`:'');

    $('clock').textContent =
      formatTime(worldClock.read().time);

    $('status').textContent =
      `World running · ${world.agents.length} total people · Local work continues during AI outages` + (world.ai?.error ? ` · ${world.ai.error.message}` : '') + (world.storage?.error ? ` · ${world.storage.error}` : '');

    renderMap();
    renderAgents();
    renderEvents();
    updatePicker();
    renderInfluence();
    renderFocus();
    renderChronicle();
    renderClimate();
    announceEvents(world.events);
  } catch (e) {
    if(sequence!==refreshSequence)return;
    $('status').textContent = 'Connection error: ' + e.message;
    $('aiStatus').textContent = 'Unknown (offline)';
  }
}

async function liveTick() {
  if (!world || document.hidden) return;
  const sequence=++refreshSequence,sentAt=performance.now(),mine=++liveSequence;
  try {
    const live = await api('/api/live');
    if (mine !== liveSequence || !worldClock.sync(live,sequence,sentAt)) return;
    const byId = new Map(live.agents.map(a => [a.id, a]));
    if (live.agents.some(a => !world.agents.some(b => b.id === a.id))) refresh();
    world.agents = world.agents.map(a => byId.has(a.id) ? { ...a, ...byId.get(a.id) } : a);
    Object.assign(world, { buildings:live.buildings, vehicles:live.vehicles, colonies:live.colonies, climate:live.climate, depleted:live.depleted, modelReady:live.modelReady });
    const seen = new Set();
    world.events = [...live.events, ...(world.events || [])].filter(e => { const k = e.at + e.text; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 40);
    const talk = new Map([...(world.agentConversations || []), ...live.agentConversations].map(m => [m.id, m]));
    world.agentConversations = [...talk.values()].sort((a,b) => a.at - b.at).slice(-100);
    mapView.live?.(live);
    $('population').textContent = world.agents.filter(a => a.alive).length;
    renderAgents(); renderFocus(); renderClimate(); renderChronicle(); renderInfluence();
    announceEvents(world.events);
  } catch {}
}

$('agents').onclick = e => {
  if (e.target.closest?.('details')) return;
  const id = e.target.closest?.('[data-agent]')?.dataset.agent;
  if (id) selectPerson(id);
};
$('focusCard').onclick = e => {
  const act = e.target.closest?.('[data-act]')?.dataset.act;
  if (act === 'close') closeFocus();
  else if (act === 'talk') talkTo(focusId);
  else if (act === 'follow') mapView.select?.(focusId, { follow: true, zoom: 1.6 });
  else if (act === 'more') { showTab('people'); document.querySelector?.(`[data-agent="${CSS.escape(focusId)}"] details`)?.setAttribute('open',''); document.querySelector?.(`[data-agent="${CSS.escape(focusId)}"]`)?.scrollIntoView({behavior:'smooth',block:'nearest'}); }
};
for (const [id, tab] of [['tabPeople','people'],['tabTalk','talk'],['tabChronicle','chronicle'],['tabPowers','powers'],['tabWorld','world']]) $(id).onclick = () => showTab(tab);

$('individualBtn').onclick = () => setMode('one');
$('everyoneBtn').onclick = () => setMode('all');

$('agentSelect').onchange = () => {
  selected = $('agentSelect').value;
  loadHistory();
};

$('sendBtn').onclick = sendMessage;
$('commandBtn').onclick = () => changeWorld(false);
$('giftBtn').onclick = () => changeWorld(true);
$('godBtn').onclick=useGodPower;
$('giftAction').onchange=()=>{$('giftBtn').textContent=$('giftAction').value==='take'?'Take away now':'Give now';};
$('saveBtn').onclick=saveWorld;
$('exportBtn').onclick=downloadWorld;
$('importBtn').onclick=()=>$('importFile').click();
$('importFile').onchange=()=>{const file=$('importFile').files[0];$('importFile').value='';restoreWorld(file);};
$('divineSpeakBtn').onclick=()=>{
  $('worldCommand').value=$('message').value;
  $('influenceTarget').value=mode==='all'?'all':selected;
  $('influencePanel').scrollIntoView({behavior:'smooth'});changeWorld(false);
};
$('supplyExample').onclick = () => { $('worldCommand').value = 'Give every selected person 100 berries and 100 water'; };
$('goalExample').onclick = () => { $('worldCommand').value = 'Set their goal to talk to nearby people and work together to build a settlement'; };
$('shipExample').onclick = () => { $('worldCommand').value = 'Give each selected person one wooden sailing ship for water travel'; };
$('warExample').onclick=()=>{$('worldCommand').value='Start a war between Ari and Morgan and enforce battle orders on both sides';};
$('peaceExample').onclick=()=>{$('worldCommand').value='End all wars, enforce peace, and release everyone from attack orders';};
$('peerFilter').onchange = renderInfluence;
$('peerStartBtn').onclick = startTheirConversation;
$('peerHistoryBtn').onclick = async () => {
  try {
    fullPeerHistory = (await api('/api/agent-conversations')).messages;
    renderInfluence();
    $('peerHistoryBtn').textContent = 'Full history loaded';
  } catch (e) { $('peerHistoryBtn').textContent = e.message; }
};

$('clearBtn').onclick = () => {
  if (mode === 'all') {
    localGroupMessages = [];
    showMessages([]);
  } else {
    // Individual chat history is stored on the server.
    showMessages([]);
  }
};

refresh().then(() => {
  if (mode === 'one') loadHistory();
});

setInterval(refresh, 10000);
setInterval(liveTick, 1500);

setInterval(() => {
  const clock=worldClock.read();
  if(clock){
    $('clock').textContent=formatTime(clock.time);$('dayProgress').textContent=`Day ${clock.day} · next day in ${clock.secondsToDay}s`;
    const hour=new Date(clock.time).getUTCHours();$('dayIcon').textContent=hour>=7&&hour<18?'☀️':hour>=5&&hour<20?'🌅':'🌙';
  }
}, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { refresh(); if (!sending) loadHistory(); } });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
