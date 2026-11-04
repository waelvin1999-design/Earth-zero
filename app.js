import { createMap } from './map.js';

const $ = id => document.getElementById(id);

let world = null;
let selected = '';
let mode = 'one';
let sending = false;
let localGroupMessages = [];
let receivedAt = 0;
let historyRequest = 0;
let influencing = false;
let interventionRetry = null;
let fullPeerHistory = null;
let startingPeer = false;
let peerRetry = null;
const requestId = () => globalThis.crypto?.randomUUID?.() || 'command-' + Date.now() + '-' + Math.random().toString(36).slice(2);
const mapView = createMap($('mapCanvas'), { onSelect: agent => {
  if (sending || agent.age < 18) return;
  selected = agent.id; setMode('one');
  $('agentSelect').value = selected;
  $('conversationPanel').scrollIntoView({behavior:'smooth'});
}, onZoom: percent => { $('zoomLevel').textContent = percent + '%'; } });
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
    second:'2-digit',
    timeZone:'UTC'
  }) + ' UTC';
}

function renderMap() { if (world) mapView.update(world); }

function renderAgents() {
  if (!world) return;
  $('agents').innerHTML = world.agents.map(a => `
    <div class="agent ${a.alive ? '' : 'dead'}">
      <h3>${escapeHTML(a.name)} ${a.alive ? '🟢' : '⚫'}</h3>
      <p class="agent-meta">Age ${Math.floor(a.age)} · Generation ${a.generation || 0} · (${a.x}, ${a.y})</p>
      <p>${escapeHTML(a.identity || '')}</p>
      <p><b>Goal:</b> ${escapeHTML(a.goal || '')}</p>
      <p><b>Last action:</b> ${escapeHTML(a.lastAction || '')}</p>
      <p><b>Thought:</b> ${escapeHTML(a.lastThought || '')}</p>
      <p><b>Memories:</b> ${a.memoryCount ?? (a.memories || []).length} · <b>Known designs:</b> ${(a.knowledge || []).length}</p>
      <p class="inventory"><b>Inventory:</b> ${Object.entries(a.inventory || {}).filter(([,n]) => n > 0).map(([key,n]) => `${escapeHTML(world.giftCatalog?.find(g => g.id === key)?.name || key)} × ${n}`).join(' · ') || 'Empty'}</p>
      <p><b>Hunger:</b> ${Math.round(a.needs?.hunger || 0)}
      · <b>Thirst:</b> ${Math.round(a.needs?.thirst || 0)}
      · <b>Energy:</b> ${Math.round(a.needs?.energy || 0)}</p>
      ${a.pregnancy ? '<p>👶 Expecting a child</p>' : ''}
      <details><summary>Personality, memories & family</summary>
        <p>${Object.entries(a.traits || {}).map(([trait,value]) => `${escapeHTML(trait)} ${Math.round(value)}`).join(' · ')}</p>
        <p><b>Parents:</b> ${(a.parents || []).map(id => escapeHTML(world.agents.find(p => p.id === id)?.name || id)).join(', ') || 'Founding generation'}</p>
        <p><b>Relationships:</b> ${Object.entries(a.relationships || {}).map(([id,value]) => `${escapeHTML(world.agents.find(p => p.id === id)?.name || id)}: ${Math.round(value)}`).join(' · ') || 'Still getting to know others'}</p>
        ${(a.memories || []).slice(-3).map(m => `<p>“${escapeHTML(m.text)}”</p>`).join('')}
      </details>
    </div>
  `).join('');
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

  $('inventions').innerHTML = (world.inventions || []).slice(-12).reverse().map(p => `<div class="invention"><b>${escapeHTML(p.name)}</b><span class="badge">${p.status === 'tested' ? 'Tested prototype' : 'Untested design'}</span><p>${escapeHTML(p.description || p.principle)}</p><small>${escapeHTML(p.category)} · ${p.trials.length} trials</small></div>`).join('') || '<p class="muted">Ideas will appear here as people propose and test them.</p>';
  $('economy').innerHTML = `<p><b>${(world.trades || []).length}</b> recent completed trades · <b>${(world.buildings || []).length}</b> buildings · <b>${(world.vehicles || []).length}</b> vehicles</p>` + (world.institutions || []).map(i => `<p><b>${escapeHTML(i.name)}</b> · ${i.members.length} members<br><small>${escapeHTML(i.rules)}</small></p>`).join('');

  $('colonies').innerHTML =
    '<b>Settlements</b>' +
    ((world.colonies || []).length
      ? world.colonies.map(c =>
          `<p>🏘️ ${escapeHTML(c.name)}</p>`).join('')
      : '<p class="muted">None yet.</p>');
}

function updatePicker() {
  const options = world.agents.filter(a => a.alive).map(a => `<option value="${escapeHTML(a.id)}">${escapeHTML(a.name)}</option>`).join('');
  for (const id of ['influenceTarget','peerFilter']) {
    const previous = $(id).value || 'all';
    $(id).innerHTML = `<option value="all">${id === 'influenceTarget' ? 'Everyone living' : 'Everyone'}</option>` + options;
    $(id).value = previous === 'all' || world.agents.some(a => a.alive && a.id === previous) ? previous : 'all';
  }
  const adults = world.agents.filter(a => a.alive && a.age >= 18);
  const adultOptions = adults.map(a => `<option value="${escapeHTML(a.id)}">${escapeHTML(a.name)}</option>`).join('');
  for (const id of ['peerFrom','peerTo']) {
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

async function changeWorld(quickGift = false) {
  if (influencing) return;
  const payload = { target:$('influenceTarget').value || 'all' };
  if (quickGift) payload.gift = { name:$('giftName').value.trim(), quantity:Number($('giftQuantity').value),
    category:$('giftCategory').value, medium:$('giftMedium').value, description:$('giftDescription').value.trim() };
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
  $('commandBtn').disabled = true; $('giftBtn').disabled = true;
  $('influenceStatus').textContent = quickGift ? 'Giving your gift…' : 'Gemini is interpreting your command…';
  try {
    const result = await api('/api/intervene', { method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload) });
    $('influenceStatus').textContent = result.receipt.changes.join('\n');
    interventionRetry = null;
    await refresh();
  } catch (e) { $('influenceStatus').textContent = e.message; }
  finally { influencing = false; $('commandBtn').disabled = false; $('giftBtn').disabled = false; }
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
  try {
    world = await api('/api/state');
    receivedAt = Date.now();

    $('population').textContent =
      world.agents.filter(a => a.alive).length;

    $('aiStatus').textContent =
      world.modelReady ? 'Connected' : ({ checking: 'Verifying…', error: 'Unavailable', unverified: 'Not verified', unconfigured: 'Not configured' }[world.ai?.state] || 'Not verified');
    $('aiStatus').title = world.ai?.error?.message || '';

    $('clock').textContent =
      formatTime(world.worldNow || world.now);

    $('status').textContent =
      `World running · ${world.agents.length} total people` + (world.ai?.error ? ` · ${world.ai.error.message}` : '') + (world.storage?.error ? ` · ${world.storage.error}` : '');

    renderMap();
    renderAgents();
    renderEvents();
    updatePicker();
    renderInfluence();
  } catch (e) {
    $('status').textContent = 'Connection error: ' + e.message;
    $('aiStatus').textContent = 'Unknown (offline)';
  }
}

$('individualBtn').onclick = () => setMode('one');
$('everyoneBtn').onclick = () => setMode('all');

$('agentSelect').onchange = () => {
  selected = $('agentSelect').value;
  loadHistory();
};

$('sendBtn').onclick = sendMessage;
$('commandBtn').onclick = () => changeWorld(false);
$('giftBtn').onclick = () => changeWorld(true);
$('supplyExample').onclick = () => { $('worldCommand').value = 'Give every selected person 100 berries and 100 water'; };
$('goalExample').onclick = () => { $('worldCommand').value = 'Set their goal to talk to nearby people and work together to build a settlement'; };
$('shipExample').onclick = () => { $('worldCommand').value = 'Give each selected person one wooden sailing ship for water travel'; };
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

setInterval(() => {
  if (world && receivedAt) $('clock').textContent = formatTime(world.worldNow + (Date.now() - receivedAt) * world.timeScale);
}, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { refresh(); if (!sending) loadHistory(); } });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
