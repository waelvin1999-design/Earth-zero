import { createMap } from './map.js';

const $ = id => document.getElementById(id);

let world = null;
let selected = '';
let mode = 'one';
let sending = false;
let localGroupMessages = [];
let receivedAt = 0;
let historyRequest = 0;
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
