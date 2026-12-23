// orgnames.js — every new career gets its own organisation names (kept in the save). Older saves keep the originals.
(function () {
  const DEF = Object.fromEntries(PROMOS.map(p => [p.id, p.n]));
  const P = {
    jr: [['Junior', 'Youth', 'Future Stars', 'Next Gen', 'Young Guns', 'Rising Stars'], ['Grappling Open', 'Grappling Cup', 'Wrestling Classic', 'Submission Series', 'Mat Masters']],
    jk: [['Schools', 'County', 'Inter-School', 'Coastal', 'City'], ['Kickboxing Cup', 'Kickboxing League', 'Points Open', 'Light Contact Cup']],
    jm: [['Cadet', 'Rookie', 'Under-16', 'Junior', 'First Bell'], ['MMA League', 'MMA Cup', 'Mixed Rules Cup', 'Cage League']],
    bkb: [['Underground', 'Backstreet', 'Dockside', 'Warehouse', 'Back Alley', 'Basement'], ['Bare Knuckle', 'Knuckle League', 'Fist Club', 'Brawl Circuit', 'Bareknuckle Series']],
    smk: [['Backyard', 'Friday Night', 'Town Hall', 'Old Mill', 'Lock-Up', 'Railway Arches'], ['Smoker Series', 'Scrap Series', 'Fight Nights', 'Smokers', 'Throwdown']],
    ccc: [['City Cage', 'Metro', 'Downtown', 'Harbour City', 'Riverside', 'Eastside'], ['Amateur Cup', 'Amateur Open', 'Cage Cup', 'Combat Cup', 'Amateur Series']],
    ram: [['Regional', 'County', 'Northern', 'Southern', 'Western', 'Central'], ['Amateur League', 'Amateur Circuit', 'Amateur Combat League', 'Amateur MMA League']],
    nam: [['National', 'United', 'Unified', 'Federal', 'Grand National', 'All-Nations'], ['Amateur MMA Federation', 'Amateur Combat Association', 'Amateur MMA Union', 'Amateur Fight Federation']],
    icc: [['Iron Cage', 'Granite', 'Copper Ring', 'Blackstone', 'Forge', 'Anvil'], ['Semi-Pro', 'Semi-Pro Series', 'Combat Series', 'Fight Series', 'Semi-Pro League']],
    scs: [['Steel Coast', 'Cobalt', 'Coastal', 'Midland', 'Highland', 'Redrock'], ['Semi-Pro', 'Warrior Cup', 'Combat Circuit', 'Semi-Pro Championship', 'Fight League']],
    ckr: [['Cage Kings', 'Frontier', 'Rampart', 'Ironside', 'Crossroads', 'Blackwater', 'Bulldog'], ['Regional', 'Fight Night', 'Combat Series', 'Fighting', 'Cage Series']],
    vcl: [['Vanguard', 'Sentinel', 'Spartan', 'Valiant', 'Outlaw', 'Renegade', 'Stormfront'], ['Combat League', 'Fight League', 'Combat Series', 'Fighting Championship', 'MMA']],
    tfa: [['Titan', 'Colossus', 'Dominion', 'Juggernaut', 'Goliath', 'Behemoth'], ['Fighting Alliance', 'Combat Alliance', 'Fight Federation', 'Fighting League', 'Championships']],
    gws: [['Global', 'World', 'Worldwide', 'International', 'Continental', 'Meridian'], ['Warrior Series', 'Combat Series', 'Fight Series', 'Fighting Tour', 'Gladiator Series']],
    afc: [['Apex', 'Summit', 'Zenith', 'Pinnacle', 'Olympus', 'Paramount', 'Sovereign'], ['Fighting Championship', 'Combat Championship', 'Fighting Championships', 'Elite Fighting', 'World Championship']],
  };
  const pk = a => a[Math.floor(Math.random() * a.length)];
  function roll() { const used = new Set(), out = {}; for (const p of PROMOS) { const pr = P[p.id]; if (!pr) { out[p.id] = DEF[p.id]; continue; }
    let n = DEF[p.id]; for (let k = 0; k < 30; k++) { n = pk(pr[0]) + ' ' + pk(pr[1]); const w0 = n.split(' ')[0]; if (!used.has(n) && ![...used].some(u => u.split(' ')[0] === w0)) break; } used.add(n); out[p.id] = n; } return out; }
  function apply() { const m = (typeof G !== 'undefined' && G && G.pnames) || DEF; for (const p of PROMOS) p.n = m[p.id] || DEF[p.id]; }
  window.orgNamesApply = apply;
  const _ng = newGame; newGame = function () { const r = _ng.apply(this, arguments); try { G.pnames = roll(); apply(); } catch (e) { console.error(e); } return r; };
  const _ld = load; load = function () { const r = _ld.apply(this, arguments); try { if (r && G && !G.pnames) G.pnames = { ...DEF }; apply(); } catch (e) { console.error(e); } return r; };
  if (typeof importSave === 'function') { const _im = importSave; importSave = function () { const r = _im.apply(this, arguments); try { if (G && !G.pnames) G.pnames = { ...DEF }; apply(); } catch (e) { } return r; }; }
})();
