// lifemode_look.js: Legacy mode, the frame around everything. A real place behind you, you on the left, the stage on the right, and the cage.
// Nothing is ever drawn on top of something else: the year, a card, a result and a menu take turns on the stage. Styles: css/legacy.css, drawn for a screen 412 high.
window.LIFE_LOOK = X => {
  const { R, cl, cash, esc, btn, SK } = X, L_ = () => X.L, DP = () => X.DP, $ = s => document.querySelector(s);
  const ME = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c.6-4.6 3.8-7 8-7s7.4 2.4 8 7"/></svg>', hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }, ic = e => { if (e === 'me') return ME; try { const z = HQ.icon(e); return z[1] ? '' : z[0]; } catch (x) { return ''; } };

  // ---------- where you are ---------- img/life/*.jpg, real places
  const RX = [
    [/funeral|wedding|church|vicar|priest|choir/i, 'church'], [/\bgrave|cemetery/i, 'grave'], [/hospital|doctor|nurse|surge(ry|on)|stitches|x-ray|ambulance|clinic|dentist|physio/i, 'ward'], [/prison|\bcell\b|guards?\b/i, 'cell'], [/\bcourt\b|\bjudge\b|lawyer|solicitor|\bbank\b/i, 'court'],
    [/airport|flight|\bplane\b|passport/i, 'air'], [/\bbeach|\bsea\b|holiday|\bisland/i, 'beach'], [/canteen|lunch|dinner lady/i, 'canteen'], [/playground|\bbreak\b time|at break|in the yard/i, 'yard'], [/car park|\bgarage\b|\bvan\b|underground/i, 'garage'],
    [/\bcage\b|title fight|weigh-?in|arena|the crowd|press conference/i, 'arena'], [/\bbag\b|\bring\b|\bpads\b|sparring/i, 'ring'], [/\{?coach\}?|\bgym\b|\bspar|\bmats?\b|training|wrestl/i, 'mat'], [/school|teacher|\bclass\b|classroom|exam|homework|headmaster|lesson/i, 'school'],
    [/\bpub\b|\bbar\b|\bbeer|night out|karaoke|\bdarts\b|nightclub/i, 'pub'], [/restaurant|\bdate\b|coffee|caf[eé]|waiter/i, 'cafe'], [/\bboss\b|\bshift\b|factory|warehouse|workshop|\boffice\b|colleague|\bat work\b/i, 'shop'], [/builder|scaffold|building site/i, 'site'], [/camera|interview|journalist|\bTV\b|podcast|documentary/i, 'show'],
    [/garden|barbecue|\blawn\b|\bfence\b|\bshed\b|neighbour/i, 'garden'], [/\bpark\b|\bdog\b|\bpuppy\b|\bducks?\b|\bbench\b|\bfootball\b|\btree\b|\bhill\b/i, 'park'], [/\bnight\b.*(street|road|alley|walk)|(street|road|alley|walk).*\bnight\b|midnight|police|alley/i, 'night'], [/street|\bbus\b|\broad\b|\bcorner\b|\btrain\b|\bcar\b|\bshop\b|\bbike\b/i, 'street'],
    [/\bbaby\b|\bcot\b|newborn/i, 'cot'], [/\bhome\b|\bhouse\b|kitchen|\bsofa\b|bedroom|\{?(mum|dad|nan|partner)\}?|front door|living room/i, 'home'],
  ];
  const homeP = () => { const L = L_(), own = L.assets.map(a => a.id); return own.includes('villa') ? 'posh' : own.includes('house') ? 'nice' : own.includes('flat') ? 'flat' : L.age < 20 ? ['home', 'flat', 'nice'][hash(L.id) % 3] : L.married || L.kids.length ? 'home' : 'flat'; };
  function life() { // the place of this year: what you chose, or what fits your age
    const L = L_(), h = hash(L.id + L.age); if (L.jail) return 'cell'; if (L.yp && L.yp !== 'cell') return L.yp === 'home' ? homeP() : L.yp; if (L.age < 1) return 'cot'; if (L.age < 5) return homeP(); if (L.age < 12) return ['yard', 'park', 'school', 'garden'][h % 4];
    if (L.gym && !L.ret) return ['mat', 'ring', 'iron'][h % 3]; if (L.age < 18) return ['school', 'canteen', 'street'][h % 3]; if (L.age > 62) return ['garden', 'park', 'beach'][h % 3]; return L.job ? ['shop', 'street', 'cafe'][h % 3] : homeP();
  }
  const TABP = { fight: 'ring', train: 'iron', world: 'arena', work: 'shop', own: 'court', life: 'park' }, SUBP = { baby: 'cot', kid: 'garden', mind: 'park', doc: 'ward', look: 'cafe', style: 'cafe', love: 'cafe', out: 'pub', hol: 'beach', pets: 'garden', soc: 'roof', lic: 'street', schx: 'school', hust: 'garage', job: 'shop', find: 'site', uni: 'canteen', school: 'school', home: 'street', home2: 'nice', bank: 'court', bills: 'flat', loan: 'court', gymb: 'mat', shop: 'street', will: 'court', hab: 'flat', cv: 'home', hob: 'roof', co: 'court', pol: 'show', crime: 'garage', nick: 'arena', hl: 'nice', cds: 'roof', tree: 'garden', goals: 'roof' };
  const CARDP = { camp: () => L_().lvl === 'pro' ? 'arena' : 'show', wgh: () => L_().lvl === 'pro' ? 'arena' : 'show', prs: () => 'show', intv: () => 'court', exam: () => 'school', quiz: () => 'school', drive: () => 'street', date: () => 'cafe', move: () => 'air', pet: () => 'garden', boat: () => 'beach', tour: () => 'show', pol: () => 'show', cjob: () => 'garage', cmid: () => 'night', court: () => 'court', bk: () => 'ware', bust: () => 'night', will: () => 'court', let: () => 'street', name: () => 'cot', fun: () => 'church', book: () => homeP(), tree: () => 'garden', team: () => 'mat', per: () => homeP(), cbf: () => 'mat', star: () => 'ring', bout: B => B && B.bk ? B.bk === 'yard' ? 'cell' : 'ware' : L_().lvl === 'pro' || B && B.tour ? 'arena' : 'show' };
  const said = c => [c.text, c.txt, c.h, c.c && !Array.isArray(c.c) && c.c.text].filter(z => typeof z === 'string').join(' ');
  const find = t => { const z = RX.find(r => r[0].test(t)); return z ? z[1] === 'home' ? homeP() : z[1] : ''; };
  let shown = '', side = 0;
  function where(card, tab, sub, B) { const L = L_(); if (!L) return 'ring'; if (L.dead && !card) return 'grave'; if (card) { if (card.pl0) return card.pl0; const f = CARDP[card.t]; const p = f ? f(B) : card.t === 'res' ? shown : L.jail ? 'cell' : find(said(card)); return card.pl0 = p || life(); } if (tab) return L.jail ? 'cell' : tab === 'ppl' || tab === 'story' ? SUBP[sub] || homeP() : tab === 'work' && !sub ? L.age < 18 ? 'school' : 'shop' : SUBP[sub] || TABP[tab] || life(); return life(); }
  function place(p) { if (!p || p === shown) return; const o = $('#lfp'); if (!o) return; const a = o.children[side ^= 1], b = o.children[side ^ 1]; a.style.backgroundImage = `url(img/${p === 'arena' ? 'arena' : 'life/' + p}.jpg)`; a.className = 'on'; b.className = ''; shown = p; }
  const forget = () => { shown = ''; };
  const thumb = p => `background-image:url(img/${p === 'arena' ? 'life/t/show' : 'life/t/' + p}.jpg)`;

  // ---------- you ----------
  const hue = v => v >= 65 ? '#2fe07f' : v >= 35 ? '#ffb61f' : '#ff4a62';
  const STAT = L => [['hap', 'Happiness', L.hap, hue(L.hap)], ['hea', 'Health', L.hea, hue(L.hea)], ['sma', 'Smarts', L.sma, '#5fa4ff'], ['loo', 'Looks', L.loo, '#e58bff'], L.age > 11 || L.fam >= 1 ? ['fam', 'Fame', L.fam, '#ffd21f'] : ['dis', 'Discipline', L.dis, '#ffd21f'], L.gym ? ['ovr', 'Fighter rating', X.ovr(L), '#ff5a3c'] : ['dis2', 'Discipline', L.dis, '#ff9a4d']].filter((z, i, a) => !(z[0] === 'dis2' && a[4][0] === 'dis'));
  let was = null; // the numbers of the last picture, so that a change can be shown
  function hero() {
    const L = L_(), a = L.age, tg = [L.champ && ['g', 'Champion'], L.jail && ['r', `${L.jail} year${L.jail > 1 ? 's' : ''} left`], L.inj && ['r', L.injT ? L.injT.n : 'Injured'], L.ban && ['r', 'Banned'], (L.ill || []).length && ['r', 'Ill'], L.money < 0 && ['r', 'In debt'], L.nick && ['b', `“${L.nick}”`], L.gen > 1 && ['b', `Generation ${L.gen}`]].filter(Boolean).slice(0, 2);
    return `<aside class="lh"><div class="lag"><b>${a}</b><span>age</span></div><div class="lpt${a < 16 ? ' cart' : ''}">${X.portrait()}</div><div class="lhb">${tg.length ? `<div class="ltg">${tg.map(t => `<i class="${t[0]}">${esc(t[1])}</i>`).join('')}</div>` : ''}<h2 style="--n:${X.stage().length}">${esc(X.stage())}</h2><div class="lbs">${STAT(L).map(([k, n, v, c]) => `<div class="lb" data-b="${k}"><span>${n}</span><b>${Math.round(v)}</b><i><u style="width:${cl(v)}%;background:${c}"></u></i></div>`).join('')}</div></div></aside>`;
  }
  function moved() { // bars grow from the old number to the new one, with the difference next to them
    const L = L_(); if (!L) { was = null; return; } const now = { id: L.id }; for (const z of STAT(L)) now[z[0]] = z[2]; const old = was; was = now; if (!old || old.id !== L.id) return;
    document.querySelectorAll('#lfw .lb').forEach(b => { const k = b.dataset.b, d = Math.round(now[k]) - Math.round(old[k]); if (!d || old[k] == null) return; const u = b.querySelector('u'), w = u.style.width; u.style.transition = 'none'; u.style.width = cl(old[k]) + '%'; void u.offsetWidth; u.style.transition = ''; u.style.width = w; const e = document.createElement('em'); e.className = d > 0 ? 'up' : 'dn'; e.textContent = (d > 0 ? '+' : '') + d; b.appendChild(e); });
  }

  // ---------- top bar ----------
  function top() {
    const L = L_(), rc = L.lvl === 'pro' ? L.rec.pro : L.rec.am, r = X.ERA.road(), n = `${L.first} ${L.last}`, seg = []; for (let y = r.a; y < Math.min(r.b, r.a + 14); y++) seg.push(`<i class="${y < L.age ? 'on' : y === L.age ? 'cur' : ''}${r.up && y === L.age + 1 ? ' hot' : ''}"${y < L.age && r.col(y) ? ` style="background:${r.col(y)}"` : ''}></i>`);
    const st = (a, b, c = '') => `<div><span>${a}</span><b class="${c}">${b}</b></div>`;
    return `<header class="lt"><button data-lf="exit" class="lx" aria-label="Main menu"></button><h1 style="--n:${n.length}">${esc(L.first)} <span>${esc(L.last)}</span></h1><button class="lrd" data-lf="cdsgo"><span><b>${r.name}</b><em>${r.st}</em></span><div class="segs">${seg.join('')}</div></button><div class="lst">${st('Money', cash(L.money), L.money < 0 ? 'neg' : 'pos')}${L.lvl ? st(L.lvl === 'pro' ? 'Pro' : 'Amateur', `${rc.w}-${rc.l}`) : ''}${L.lvl === 'pro' && !L.ret ? st('World', L.champ ? 'Champion' : '#' + L.rank, L.champ ? 'gold' : '') : ''}${L.belts.length ? st('Titles', L.belts.length, 'gold') : ''}${L.yr ? st('Year', L.yr) : ''}</div></header>`;
  }

  // ---------- the stage: the story, the menus and the year ahead ----------
  const NAV = L => [['fight', '🥊', L.gym ? 'Fight' : 'Gym'], ['work', L.age < 18 && !L.job ? '🎓' : '💼', L.age < 18 && !L.job ? 'School' : 'Career'], ['own', '💷', 'Money'], ['ppl', '👥', 'People'], ['life', L.jail ? '🔒' : '🎯', L.jail ? 'Prison' : 'Activities'], ['story', 'me', 'Me']];
  const nav = (tab, side) => { const L = L_(); return `<nav class="${side ? 'lsn' : 'ln'}">${NAV(L).map(([k, i, n]) => `<button data-lf="tab" data-k="${k}" class="${X.offTab(k) ? 'off' : ''}${tab === k || k === 'fight' && ['train', 'world'].includes(tab) ? ' on' : ''}">${ic(i)}<span>${n}</span>${k === 'fight' && X.canFight() ? '<u></u>' : k === 'life' && L.ill.length ? '<u></u>' : ''}</button>`).join('')}</nav>`; };
  const PT = window.LIFE_CARDS.P;
  function year() {
    const L = L_(), Y = X.YR, o = Y.opts(), t = (X.HK.tease() || '').split(/(?<=\.) /).reduce((s, z) => !s || (s + ' ' + z).length < 56 ? (s ? s + ' ' : '') + z : s, ''); return `<div class="lyh"><b>${L.jail ? 'Another year inside' : L.age < 5 ? 'Your next year' : `How do you spend it?`}</b>${t ? `<span>${esc(t)}</span>` : L.age < 4 ? '<span>Pick one. It takes a year.</span>' : ''}</div><div class="ly n${o.length}">${o.map(id => { const c = Y.price(id); return `<button data-lf="yr" data-k="${id}" class="yt${Y.gold(id) ? ' gold' : ''}" style="--p:${PT[Y.path(id)][2]}"><u>${PT[Y.path(id)][1]}</u><i style="${thumb(Y.place(id) === 'home' ? homeP() : Y.place(id))}"></i>${Y.gold(id) ? '<s>Once in a lifetime</s>' : c ? `<s>${cash(c)}</s>` : ''}<b${Y.title(id).length > 19 ? ' class="sm"' : ''}>${esc(Y.title(id))}</b><span>${((t, u, d) => d && u ? [u, d] : t.slice(0, 2))(...(t => [t, t.find(z => z[1] > 0), t.find(z => z[1] < 0)])(Y.tips(id))).map(z => `<em class="${z[1] > 0 ? 'u' : 'd'}">${z[0]}</em>`).join('')}</span></button>`; }).join('')}</div>`;
  }
  const stage = feed => `<main class="lm">${X.HK.strip()}<section class="lf-log">${feed}</section>${nav('', 0)}${year()}</main>`;
  const panel = (tab, title, head, body, key) => `<section class="lf-s">${nav(tab, 1)}<div><header>${head[0]}<h3>${title}</h3>${head[1]}<button data-lf="close" class="x" aria-label="Close"></button></header><div class="lf-sb" data-p="${key}">${body}</div></div></section>`;
  // a photo in front of a menu entry, instead of a small symbol
  const PIC = { '🥋': 'mat', '🩺': 'ward', '💘': 'marry', '✈️': 'beach', '🎤': 'pub', '🍻': 'pub', '🐶': 'garden', '🐕': 'garden', '📱': 'roof', '🪪': 'flat', '💇': 'read', '🧠': 'park', '🏫': 'school', '🎓': 'canteen', '💼': 'shop', '🔎': 'bench', '🕶️': 'ruin', '🥊': 'ring', '🧾': 'flat', '🏠': 'lounge', '💳': 'court', '🏦': 'posh', '🏘️': 'street', '🛍️': 'cafe', '🏟️': 'mat', '📜': 'hall', '🥗': 'canteen', '🎨': 'stage', '🏢': 'ware', '🗳️': 'show', '🪙': 'garage', '🗓️': 'pool', '🎒': 'yard', '🪁': 'garden', '🍼': 'cot', '💍': 'nice', '🃏': 'night', '🌳': 'park', '🏷️': 'arena', '📖': 'home', '⚙️': 'flat', '🤝': 'church', '🌟': 'show', '🧭': 'air', '🧑‍🤝‍🧑': 'mat' };
  const pic = e => PIC[e] ? `<i class="ph" style="${thumb(PIC[e])}"></i>` : '';

  // ---------- the cage ----------
  const KIND = [[/jab/i, 'jab'], [/upper/i, 'upper'], [/hook|power|overhand|combination|dirty/i, 'hook'], [/body|rib/i, 'body'], [/calf|low kick|leg kick/i, 'leg'], [/head kick|flying/i, 'head'], [/knee/i, 'knee'], [/spinning/i, 'sbk']];
  const posOf = b => b.pos === 'stand' ? { pos: 'stand', top: -1 } : b.pos === 'clinch' ? { pos: 'clinch', top: -1 } : { pos: 'ground', top: b.pos === 'bottom' ? 1 : 0, gp: b.pos === 'back' ? 'back' : 'guard' };
  const bname = b => b.bk ? b.bk === 'yard' ? 'Behind the laundry' : b.bk === 'ug' ? 'Underground' : b.o.title ? 'Bare-knuckle title' : 'Bare knuckle' : b.o.title ? 'World title' : L_().lvl === 'pro' ? DP().oname(L_().org.t) : b.tour ? 'Tournament' : b.jr ? 'Junior bout' : 'Amateur bout';
  const hp = (b, i, n, r) => `<div class="lfhp ${i ? 'b' : 'a'}"><b>${esc(n)}</b><small>${esc(r)}</small><i><u style="width:${b.H[i]}%"></u></i><i class="w"><u style="width:${b.W[i]}%"></u></i></div>`;
  const line = (b, z, last) => { if (b.done && b.done.how === 'Decision' && last) return '<p class="cn">The final bell goes. It is up to the judges now.</p>'; const [r, t, k, cn] = z; return `<p class="${cn ? 'cn' : k > 0 ? 'good' : k < 0 ? 'bad' : ''}">${esc(t)}</p>`; };
  const said2 = b => b.log.length ? b.log.slice(-2).map((z, i, a) => line(b, z, i === a.length - 1)).join('') : `<p>${b.bk === 'yard' ? 'The others form a circle.' : b.bk === 'ug' ? 'Car headlights. Forty strangers. No bell.' : b.bk ? 'You both touch bare fists.' : 'The cage door shuts.'} What do you do?</p>`;
  function acts(b) {
    const L = L_(), D = DP(); if (b.done) return `<div class="cdn">${btn('endbout', b.done.how === 'Decision' ? 'Hear the scores' : 'See the result', '', 'pri')}</div>`; if (auto) return `<div class="cdn">${btn('skip', 'Skip to the end')}</div>`; const op = D.options(b), avg = op.reduce((t, a) => t + D.est(b, a), 0) / (op.length || 1), top = Math.max(...op.map(a => D.est(b, a)));
    return `<div class="ctl">${b.tl ? `<p><b>You notice</b>${esc(b.tl[0])}</p>` : `<p class="pz">${esc(D.POS[b.pos])}</p>`}${btn('auto', 'Let it play out')}</div><div class="cac n${op.length}">${op.map(a => { const v = D.est(b, a) - avg, st = L.star === a.id && !b.su; return btn('tac', `<b${(st ? L.starN : a.n).length > 14 ? ' class="sm"' : ''}>${st ? esc(L.starN) : a.n}</b><em class="${v > 3 ? 'e' : v < -3 ? 'h' : ''}">${v > 3 ? 'Good' : v < -3 ? 'Risky' : 'Even'}</em>`, `data-k="${a.id}"`, `${st ? 'star' : a.req ? 'sp' : ''}${v > 3 ? ' xg' : v < -3 ? ' xb' : ''}`); }).join('')}</div>`;
  }
  let auto = 0; const rounds = b => Array.from({ length: b.n }, (_, i) => `<i class="${i + 1 < b.r || b.done && i + 1 <= b.r ? 'on' : i + 1 === b.r ? 'cur' : ''}"></i>`).join('');
  function bout(b) {
    const L = L_(), o = b.o; return `<section class="lf-c cage" id="lfb"><div><header>${hp(b, 0, L.last, L.lvl ? `${L.rec[L.lvl].w}-${L.rec[L.lvl].l}` : '')}<div class="crd"><small>${esc(bname(b))}</small><b>Round <em>${b.r}</em></b><span>${rounds(b)}</span></div>${hp(b, 1, o.last, o.rec || '')}</header><div id="arena" data-p="stand"><div class="ax a" style="--x:-620px">${X.big(L, 300)}<b></b></div><div class="ax b" style="--x:620px">${X.big(o, 300)}<b></b></div><i class="ah"></i><span class="ap"></span></div><div class="ctx">${said2(b)}</div><footer>${acts(b)}</footer></div></section>`;
  }
  const enter = b => setTimeout(() => { if ($('#lfb') && window.ARENA) ARENA.on({ k: 'round', hp: b.H, st: b.W, ...posOf(b) }); }, 90); // they walk in from both sides
  function boutNow(b, from, id) { // after a move: only what changed. Returns false if the cage is not on the screen
    const o = $('#lfb'); if (!o) return false; o.querySelector('.crd em').textContent = b.r; o.querySelector('.crd span').innerHTML = rounds(b); for (const i of [0, 1]) { const u = o.querySelectorAll(`.lfhp.${i ? 'b' : 'a'} u`); u[0].style.width = b.H[i] + '%'; u[1].style.width = b.W[i] + '%'; o.querySelector(`.lfhp.${i ? 'b' : 'a'}`).classList.toggle('low', b.H[i] < 30); }
    o.querySelector('.ctx').innerHTML = said2(b); o.querySelector('footer').innerHTML = acts(b); if (from != null) act(b, from, id); return true;
  }
  function act(b, from, id) { // tell the arena what the last move was
    if (!window.ARENA) return; const z = b.log.slice(from).find(x => !x[3]), a = DP().M[id], p = posOf(b), base = { ...p, hp: b.H, st: b.W }; if (!z) return ARENA.on({ k: 'move', ...base }); const k = z[2], who = k < 0 ? 1 : 0, kd = (KIND.find(q => a && q[0].test(a.n)) || [0, ''])[1], fin = b.done && b.done.how !== 'Decision';
    const e = fin ? { k: b.done.how === 'Submission' ? 'sub' : 'ko', ok: 1, a: b.done.w, ...base } : { k: a && a.to === 'top' && k > 0 ? 'td' : b.pos === 'top' && k > 0 ? 'gnp' : 'strike', ok: k > 0, land: k !== 0, a: who, kind: k > 0 ? kd || 'gnp' : 'cross', cl: 0, ...base }; ARENA.on(e);
    const h = $('#lfb .ah'), ap = $('#lfb .ap'); if (h && !fin && h.classList.contains('ahS')) h.textContent = k > 0 ? a && !/breathe|hold|wait|cover/i.test(a.n) ? a.n : 'Nice' : k < 0 ? 'He lands' : 'Blocked'; if (ap) ap.textContent = b.done || b.pos === 'stand' ? '' : DP().POS[b.pos]; if (b.done) setTimeout(() => { if ($('#lfb')) ARENA.on({ k: 'end', winner: b.done.how === 'Decision' ? -1 : b.done.w, ...base }); }, fin ? 900 : 60);
  }
  const setAuto = v => { auto = v; };
  // the verdict: both men, the scores one by one, then who won
  function verdict(c, wrap, chips) {
    const L = L_(), f = c.fr, rc = L.lvl ? L.rec[L.lvl] : null, man = (p, n, won, side, r) => `<div class="vm ${side}${won ? ' won' : ' lost'}"><i>${X.big(p, 300)}</i><b>${esc(n)}</b><small>${r}</small>${won ? '<em>Winner</em>' : ''}</div>`;
    return wrap(`${man(L, L.last, f.w, 'a', rc && !f.bk ? `${rc.w}-${rc.l}` : '')}<div class="vt"><small>${esc(f.bn)}${c.sc ? '' : `, ${esc(f.how.replace(/^[SD]/, z => z.toLowerCase()))}`}</small>${c.sc ? `<div class="lf-jd">${c.sc.map((x, i) => `<b class="${+x.split('-')[0] > +x.split('-')[1] ? 'u' : 'd'}" style="animation-delay:${.35 + i * .75}s">${esc(x)}</b>`).join('')}</div>` : ''}<h3>${esc(c.h)}</h3><p>${esc(c.txt)}</p>${chips(c.chips)}${btn('ok', 'Continue', '', 'pri')}</div>${man(f.o, f.o.last, !f.w, 'b', '')}`, 'wide vd rs ' + (c.k || '') + (c.sc ? ' jd' : ''));
  }

  // ---------- the start ----------
  function births(l, i) { // three real beginnings, pick one
    return l.map((b, k) => `<button data-lf="birth" data-k="${k}" class="lbr${i === k ? ' on' : ''}"><i>${b.pic}</i><b>${esc(b.first)} <span>${esc(b.last)}</span></b><small>${esc(b.place)}</small><p>${esc(b.line)}</p><em>${esc(b.gift)}</em></button>`).join('');
  }
  return { bname, verdict, enter, where, place, forget, life, homeP, find, hero, moved, top, nav, stage, panel, pic, thumb, bout, boutNow, setAuto, births, hue, hash, ic };
};
