// decide.js: the Decisions page. One thing at a time, what runs out first on top. Answer it and the next one comes up.
(() => {
  const E = s => UIH.esc(s), fo = id => G.fighters.find(f => f.id === id);
  let sel = null, at = 0, top = 0, since = 0, lead = 0;
  const KIND = { renew: 'New contract', contract: 'League contract', spons: 'Sponsor', gymsp: 'Gym sponsor', surgery: 'Surgery', tourney: 'Tournament' };
  const offer = o => { const f = fo(o.fid); if (!f && o.type !== 'gymsp') return null; const op = o.opp && getF(o.opp), pro = promoById(o.pid);
    return { k: 'o' + o.id, o, left: o.exp - 1, pri: o.sf || o.title || o.defense ? 87 : o.type === 'renew' ? 88 : 65, head: f ? f.last : o.b, txt: KIND[o.type] || (o.sf ? 'Superfight' : o.defense ? 'Title defence' : o.title ? 'Title fight' : 'Fight') + (op ? ` v ${op.last}` : pro ? `, ${pro.n}` : '') }; };
  // what needs an answer first, then what is only worth a look
  function rows() {
    if (!G || G.over || G.picks) return []; const D = G.offers.map(offer).filter(Boolean), N = [];
    for (const u of HQ.urgent()) {
      if (u.act === 'data-sheet="offers"' && (u.lab === 'Renew' || u.lab === 'Open')) continue; // every offer has its own row here
      const id = (/data-msg="([^"]+)"/.exec(u.act) || [])[1], m = id && INBOX.get(id);
      if (id || /data-promote/.test(u.act)) D.push({ k: id || u.act, u, m, left: m ? INBOX.left(m) : u.sev === 'warn' ? 0 : 99, pri: u.pri, head: u.head, txt: m && m.e.type === 'story' ? (m.e.fid != null && fo(m.e.fid) && !u.head.includes(fo(m.e.fid).last) ? E(fo(m.e.fid).last) : '') : u.txt.replace(/\. (Last week|\d+ weeks?) to answer$/, '') });
      else N.push({ k: u.act + u.head, u, note: 1, left: 99, pri: u.pri, head: u.head, txt: u.txt });
    }
    return D.sort((a, b) => Math.max(0, a.left) - Math.max(0, b.left) || b.pri - a.pri).concat(N);
  }
  const need = () => { try { return rows().filter(r => !r.note); } catch (e) { console.error('decide', e); return []; } };
  const n = () => need().length, late = L => L.filter(r => r.left <= 0).length;
  const when = r => r.left <= 0 ? 'this week' : r.left < 50 ? `${r.left + 1} weeks` : '';
  const sub = () => { const L = need(), l = late(L); return L.length ? `${L.length} waiting${l ? `, ${l} run${l > 1 ? '' : 's'} out this week` : ''}` : 'Nothing needs an answer'; };
  const face = f => f ? UIH.fig(f, 112) : '';
  function detail(r) {
    if (r.o) return UIH.offer(r.o);
    const e = r.m && r.m.e, d = e && e.type === 'story' && storyModalData(e);
    if (d) return `<div class="dcx"><div class="dct">${d.S.pic ? d.S.pic(e) : face(d.f)}<div><h2>${E(d.title)}</h2><p>${E(d.text)}</p>${r.left <= 0 ? '<p class="r">Last week to answer.</p>' : ''}</div></div><div class="dcb n${d.choices.length}">${d.choices.map((c, i) => `<button data-dans="${r.m.id}|${i}"><b>${E(c.t)}</b><small>${E(c.d || '')}</small></button>`).join('')}</div></div>`;
    const f = e && e.type === 'member' ? e.f : fo((/="(?:bt)?([^"]+)"/.exec(r.u.act) || [])[1]) || (e && fo(e.fid));
    return `<div class="dcx"><div class="dct">${f ? face(f) : `<span class="dci">${HQ.icon(r.u.em, r.u.ic)[0]}</span>`}<div><h2>${E(r.head)}</h2><p>${r.u.txt}</p></div></div><div class="dcb n1"><button class="ne" ${r.u.act}>${r.u.lab}</button></div></div>`;
  }
  function view() {
    const L = rows(); let i = L.findIndex(r => r.k === sel); const old = document.querySelector('#sbody .dcl'); top = old ? old.scrollTop : 0;
    if (i < 0) { if (sel) lead = Date.now(); i = old && sel ? Math.min(at, L.length - 1) : 0; if (L[i] && L[i].note) i = 0; } // the next one takes its place
    if (!L.length) { sel = null; return UIH.emptyB('news', 'Nothing to decide', 'Advance the week and something will come up.'); }
    sel = L[i].k; at = i; since = Date.now(); let notes = 0;
    Promise.resolve().then(() => { const l = document.querySelector('#sbody .dcl'), b = l && l.querySelector('.on'); if (!l) return; l.scrollTop = top; if (b && (b.offsetTop < l.scrollTop || b.offsetTop + b.offsetHeight > l.scrollTop + l.clientHeight)) l.scrollTop = b.offsetTop - 30; });
    return `<div class="dc"><div class="dcl">${L.map(r => { const w = when(r), t = [r.txt && (r.u ? r.txt : E(r.txt)), w].filter(Boolean).join(' · '); return `${r.note && !notes++ ? '<h4>Worth a look</h4>' : ''}<button class="${r.k === sel ? 'on' : ''} ${r.left <= 0 ? 'u' : ''}" data-dsel="${E(r.k)}"><b>${E(r.head)}</b><small>${t}</small></button>`; }).join('')}</div><div class="dcr">${detail(L[i])}</div></div>`;
  }
  document.addEventListener('click', e => {
    const c = e.target.closest && e.target.closest('#sbody .dc button'); if (!c) return; const d = c.dataset;
    if (d.dsel) { e.stopPropagation(); sel = d.dsel; return UIH.render(); }
    if (Date.now() - lead < 350) { e.stopPropagation(); e.preventDefault(); return; } // a double tap must not answer the next one too
    if (d.dans) { e.stopPropagation(); const [id, i] = d.dans.split('|'), t = INBOX.answer(id, +i); if (t) UIH.toast(t); UIH.render(); }
  }, true);
  window.DEC = { rows, n, view, sub, late: () => late(need()), reset: () => { sel = null; at = 0; } };
})();
