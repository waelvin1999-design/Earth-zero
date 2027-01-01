// calledoff.js: a man gets hurt before a booked fight. The fight does not just vanish into the news: you hear about it, and you decide.
// Event { key: 'fightOff', fid, opp, fi: the old booking }. It waits in Decisions for two weeks. No answer: the fight stays off.
(() => {
  const pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, wks = f => (f.inj ? f.inj.wk : 0) + 3, foe = e => getF(e.opp), r25 = v => Math.round((v || 0) / 25) * 25;
  const wait = (f, e) => { const w = wks(f); return clamp(Math.round((w <= 6 ? 72 : w <= 10 ? 48 : 22) + (e.fi.title ? 14 : 0) + (f.rival === e.opp ? 14 : 0) + Math.min(10, (f.hype || 0) / 8)), 10, 92); }; // a belt or a grudge is worth waiting for
  const mate = (f, e) => { const o = foe(e), p = promoById(e.fi.pid); if (!o || !p || e.fi.sf || e.fi.up) return null; return G.fighters.filter(x => x !== f && x.wc === f.wc && x.level === f.level && available(x) && x.id !== e.opp && (!x.promo || x.promo.id === e.fi.pid)).sort((a, b) => ovr(b) - ovr(a))[0] || null; };
  const book = (f, e, wk, x) => { f.fight = { ...e.fi, ...x, wk, bk: G.t }; delete f.fight.mod; G.offers = G.offers.filter(o => !(o.fid === f.id && o.type === 'fight')); };
  function off(f, fi) {
    const o = getF(fi.opp); if (!o || fi.pid === 'own') return; // your own league finds its own replacement
    if (!(fi.title || fi.defense || fi.sf || fi.ppv || f.rival === fi.opp) && G.t - (G._foT || -99) < 10) return; G._foT = G.t; // big fights always, the others now and then: the news tells the rest
    G.events = G.events || []; const e = { type: 'story', key: 'fightOff', fid: f.id, opp: fi.opp, fi, x: G.t + 2 }; if (window.INBOX) INBOX.put(e); else G.events.push(e);
  }
  STORY.fightOff = {
    icon: '🚑', when: () => false, title: (f, e) => `${f.last} v ${foe(e) ? foe(e).last : 'his opponent'} is off`,
    text: (f, e) => { const p = promoById(e.fi.pid); return `${f.last} is hurt${f.inj ? `: ${f.inj.n.toLowerCase()}, ${pl(f.inj.wk, 'week')}` : ''}. The fight in ${p ? p.n : 'the league'}${e.fi.title ? ', for the belt,' : ''} cannot go ahead like this, and they want to know what you will do.`; },
    choices: (f, e) => { const m = mate(f, e), o = foe(e); return [{ t: 'Ask them to wait', d: `${wait(f, e)}% say yes. New date in ${pl(wks(f), 'week')}` }, ...(m ? [{ t: `Send ${m.last}`, d: `Rated ${ovr(m)} against ${o ? ovr(o) : '?'}. He gets 80% of the money${e.fi.title ? ', and no belt' : ''}` }] : []), { t: 'Call it off', d: `${f.last} looks for a new fight when he is healthy` }]; },
    pick(f, i, e) {
      const m = mate(f, e), o = foe(e); if (!o) return 'The other side has already found somebody else.';
      if (!i) { if (f.fight) return `${f.last} already has another date.`; if (R() * 100 < wait(f, e)) { book(f, e, G.t + wks(f)); return `They will wait. New date: in ${pl(wks(f), 'week')}.`; } return `They will not wait. ${o.last} fights somebody else.`; }
      if (i === 1 && m) { book(m, e, Math.max(G.t + 1, e.fi.wk), { show: r25(e.fi.show * .8), win: r25(e.fi.win * .8), title: false, defense: false, ppv: 0, camp: { int: 'normal', media: '' }, short: 1 }); BELT.mark(m); return `${m.last} is already looking for his mouthguard. ${pl(m.fight.wk - G.t, 'week')} to go.`; }
      return 'You make the phone call nobody likes to make.';
    },
  };
  { const _in = injure; injure = function (f) { const fi = f && f.fight && f.fight.type !== 'tourney' ? { ...f.fight } : null, out = _in.apply(this, arguments); try { if (fi && f.inj && !f.fight && G.fighters.includes(f)) off(f, fi); } catch (e) { console.error('called off', e); } return out; }; }
})();
