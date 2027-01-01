# MMA Manager — DEVELOPMENT_PLAN

## Working rules (user, 2026-12-15)
- One primary agent + max 2 specialist subagents; never spawn more without explicit user permission.
- One milestone at a time; read only relevant files; use local scripts for repetitive work; minimal reports/testing repeats.
- Update this file at each milestone so work resumes across usage resets.

Read this first in any new session instead of re-auditing the whole project.

## Identity
MMA *management* simulator (Football Manager depth + broadcast-style presentation). Player never controls punches. Landscape Android WebView APK.

## Architecture (vanilla JS, Three.js r149 UMD, no bundler)
Script order (index.html): three.min → data → engine → fight → depth → career → moves → story → legacy → world → extra → render → vendor/human.js → hk → r3d → ui (+ newer modules: hk2, phys, ik, fx, sfx, assets/meshopt).
- `data.js` names/countries/attrs/traits; `engine.js` core state G, weeks, offers, rankings, save; `fight.js` fight sim; `depth.js` sponsors/camps/goals/title defences; `career.js` coaches/scouts; `story.js` personalities & events; `legacy.js` rival gyms/HoF/awards; `world.js` living world (debuts/retirements/call-ups); `extra.js` camps abroad, difficulty, achievements, challenges, creator, Music; `moves.js` move stars.
- `render.js` 2D poses; `hk.js` MakeHuman-derived skinned humans (vendor/human.js, CC0); `r3d.js` all 3D scenes (title, gym, venues, walks, fights, POST bloom); `ui.js` all screens (block-wrapped: consts not global; TITLES evaluated at load, G is null there!).
- Globals are wrapped by reassignment to extend (applyResult, advanceWeek, setCamp, trainNow, acceptOffer, addFighter, churnRankings...).

## Hard rules
- Always run page-load check (scratchpad t39.js → must print `[]`) before any APK build. v2.2 shipped a black screen because this was skipped.
- Build: `cd android && ANDROID_HOME=/opt/android-sdk gradle assembleRelease --no-daemon -q`; copy app-release.apk → mma-manager/MMA-Manager.apk. Version in android/app/build.gradle + index.html `.tver`.
- Preserve save compatibility (add fields with defaults; never rename existing G fields).
- No real fighters/brands/logos. Never execute MPFB plugin code (CC0 data files only).
- Work on the project working branch (see `git branch`).

## Test harness (Playwright, swiftshader; scripts in session scratchpad — recreate if lost)
t39 load-errors · t21/t36 screen sheets · t25/t34 fight renders · t31 new career/creator · t33 80-week monkey · t38 walkouts · node vm sims: sim.js, fd.js/fd2.js (fight distributions), big.js (60-fighter stress).

## Baseline scores (pre-v3, evidence: v2.3 screenshots, sims, code audit) /100
Visual 55 · Menu 50 · Fighter models 48 · Animation 42 · Management depth 64 · Fight realism 58 · UX 55 · Performance 60 · Replayability 62

## v2.4 / v3 workstreams (status)
| # | Stream | Owner files | Status |
|---|---|---|---|
| 1 | Venue detail | r3d.js | PAUSED (usage limit) |
| 2 | Fighter skin/hair/tattoo polish | hk.js | PAUSED (usage limit) |
| 3 | Gear (walkout wear, corner, ref) | hk2.js | PAUSED (usage limit) |
| 4 | Jolt ragdoll KOs | phys.js, js/vendor/jolt | PAUSED (usage limit) |
| 5 | IK feet/strike reach | ik.js | PAUSED (usage limit) |
| 6 | Compression (meshopt) | assets.js, vendor | PAUSED (usage limit) |
| 7 | SFX | sfx.js | PAUSED (usage limit) |
| 8 | Impact FX/decals/slow-mo | fx.js | PAUSED (usage limit) |
| 9 | UI polish/design system | ui.js, css/polish.css | PAUSED (usage limit) |
| 10 | Hero fighter (Blender model/rig, skin maps, gear, engine) | art_src/hero, assets/hero, hero.js | PAUSED (usage limit) — needs user approval before roster rollout |
| 11 | Fight sim realism + judging | fight.js, moves.js | PAUSED early (usage limit) |
| 12 | Fighter life (ambitions, relationships, nutrition, weight cut, recovery, history) | story.js, depth.js, fighterlife.js | PAUSED early (usage limit) |
| 13 | Organisation depth (coaches, scouting, contracts, finances, rival gyms, decades balance) | engine.js, career.js, legacy.js, world.js, data.js, org.js | PAUSED early (usage limit) |
| 14 | HQ dashboard, calendar, week-advance, main menu + save cards | hq.js, css/hq.css | PAUSED early (usage limit) |
| 15 | Fighter profile screen (3D preview, graphs) | profile.js, css/profile.css | PAUSED early (usage limit) |
| 16 | Living gym + cinematic menu scene | gym3d.js, menu3d.js | PAUSED early (usage limit) |
| 17 | Fight night broadcast (tale of tape, commentary, stats, replays, scorecards) | broadcast.js, css/broadcast.css | PAUSED early (usage limit) |
| 18 | Performance (adaptive quality, leak tests) | perf.js | PAUSED early (usage limit) |

New modules are built standalone with documented wiring snippets; the lead integrates into r3d.js/ui.js/index.html after owners finish, then runs full regression (t39, monkey, sims, decade sim) before building.

## Integration checklist (lead)
1. node --check all js · 2. wire modules (script tags + r3d/ui hooks) · 3. t39 [] · 4. t33 monkey + decade sim 0 errors · 5. fight distribution sims · 6. screenshots of all screens · 7. version bump, build, commit, push, send.

## Log
- v2.3 0c6f11c: ring walks, music, crash fix.
- WIP 1855750: partial detail passes (agents hit usage limit, resumed).

## State at pause (16:52 UTC 2026-12-15, all 21 agents stopped by usage limit; WIP committed)
All js parse (node --check). Nothing integrated/tested together. On disk: hk.js/hk2.js/r3d.js/ui.js edits, new phys.js (+js/vendor/jolt), ik.js, sfx.js, fx.js(?), assets.js + vendor/meshopt_decoder.js + human.js recompressed, vendor/gltf.js (hero loader port), css/polish.css, art_src/hero (Blender/texture sources; *.npz/*.exr ignored), assets/hero (empty-ish).
Not yet created/unknown: hq.js, profile.js, broadcast.js, gym3d.js, menu3d.js, perf.js, fighterlife.js, org.js, PERF_AUDIT.md.

## Milestone order (resume here)
1. [DONE v2.4] M1 Stabilise v2.4: finish/verify venue (r3d), fighter polish (hk), gear (hk2), fx, sfx, compression; wire fx/sfx/gear into r3d; t39 + t33 + t34; build & ship v2.4.
2. [DONE v2.5] M2 Fight sim realism (fight.js) + broadcast overlay/commentary/scorecards.
2b. MG Graphics (user priority, before M3): lead fixes arena mat exposure + venue check; specialist 1 fighter visuals (hk.js leftovers/perf/hairstyles/body variety); specialist 2 living gym + menu scene (gym3d.js/menu3d.js, lead wires into r3d).
2c. [DONE] MG graphics: canvas tone, venues verified, hk.js visuals/perf/body types, gym3d/menu3d wired.
3. M3 HQ dashboard + main menu save cards + design system (polish.css) + fighter profile.
4. M4 Management depth: fighter life (fighterlife.js) then organisation (org.js); decade sims.
5. M5 Living gym + menu scene (gym3d/menu3d); IK + Jolt ragdoll wiring.
6. M6 Hero fighter pipeline (Blender) → user approval → roster rollout.
7. M7 Performance (perf.js, leak audit), final scoring.

- v2.4: wired FX (impacts/blood/decals/footprints/timeScale), hk2 gear (fight/walk/ref/corner), IK post-pass, Jolt ragdoll KO (+replay via PHYS.show), SFX (auto-wired via R3D.sfx). Modules expose window.FX/IK/PHYS. APK copy task now includes css/**. Tests: t39 [], w_fight.js 0 errors, t33 80 weeks 0 errors. Known: canvas mat looks overexposed in arena; partial UI polish (ui.js/polish.css) shipped as-is; venue/fighter-polish agents stopped mid-pass (code parses and renders).
- NEXT: M2 fight sim realism (fight.js) + broadcast.
- M2a fight sim DONE (fight.js): clinch phase, ground positions (guard/half/side/mount/back) with pos-based GnP/sub/escape, sweeps, background strike volume (sig strike stats), TD attempts/accuracy, night form, experience, weight-class diff, attribute-gap compression (.8), referee variance, judges with striking/grappling bias, AI corner tactical plan changes. render.js 'clinch' case. Sim (sr.js, 600 fights): 60v60 KO/TKO 28 SUB 16 DEC 57, split 8-11% of decisions, 47 sig landed/15m, 1.7 TD/15m, 70v60 fav 78%, 75v55 96%, striker v wrestler 60/40. Known: R1 finishes not dominant. t33 0 errors.
- M2b DONE v2.5: broadcast.js/css ('CAGESIDE LIVE'): tale of tape, live bug+stats+momentum, analyst commentary, round cards, scorecards, stoppage graphic, post-fight analysis (wraps makeFight/makeFightView/animEvent + DOM observers; disable via localStorage mmaBC='0'). Result time now ELAPSED (fight.js ftm, legacy secs). Known: clock bug shows 0:00 after stoppage; analyst line can go stale after end; perf rating tuned by eye.
- NEXT: M3 HQ dashboard + main menu save cards + design system + fighter profile.
- NEXT after M3 (user order): MF fight feel + models — specialist 1: strike contact (glove-target distance at impact frame, IK steering, partial Jolt ragdoll hit reactions, face squash, contact sweat, hit-stop/camera punch, power-scaled SFX; kicks too); specialist 2: resume Blender hero pipeline (art_src/hero partial) → user approval → roster. User mocap videos (MediaPipe) when supplied. Then graphics tools: AO (N8AO/GTAO)+SMAA, CC0 textures/HDRI, spring bones, baked lighting.
- PARKED (user will ask): Instagram Reel ad, 1080x1920 ~20-25s, in-engine headless frame render + ffmpeg. Storyboard: tunnel walkout → strike montage → white flash → corner stool with cut + cornerman (needs stool prop + sit pose) → head-kick KO slow-mo/ragdoll → winner raised with belt + confetti → end card "MAKE IT HAPPEN" / MMA Manager / Download (link in bio; "Coming soon to Google Play" until published). Make only after fighter models milestone.
- v2.6: HQ dashboard, save cards, weekly wrap-up, tabbed fighter profile, design-system pass. Next: strike contact, then hero model approval.
- v2.7: strikes land on target (strike timing, spacing, hit reactions, blocks and slips), knockdown ragdoll, toned-down flash. Next: user approval of hero model, then load the GLB in-game.
- v2.8: hero sculpt normal map (js/vendor/hero_n.js) blended into every fighter's skin normals in hk.js nrmGen (HNW/HNP). Hero GLB body and gear GLBs not yet swapped in (gear needs refit to hero_lod0).
- v2.9: fitted fight shorts (js/vendor/gear.js, hk.js gearGeo/gearMat): gear vertices tied to in-game body triangles via UV match (art_src/hero/gear/fit_game.py + pack_game.py), follow body morphs. Fitted gloves rejected (crumple in a closed fist: modelled on open hand) - remodel around a fist before retrying. Wraps/mouthguard not used.
- v3.0 (M4 part 1): fighterlife.js (ambitions, gym bond, training partners, rival-gym poach event, bond-adjusted renewals; profile Overview life card). Name pools expanded (data.js) + no duplicate surnames in gym (engine genName). 10-yr sim (scratchpad sim_dec.js): weekly running costs ~break even at start, bankruptcy only when the bot fills the roster to cap; bond spread 50-99. NEXT M4 part 2 (org.js): finances/coaches/scouting depth.
- v3.1 (M4 part 2): org.js - coaches gain xp from fight results (ceiling q+25), star-ups trigger pay review, rival gyms try to poach 4-5 star coaches (STORY.coachRaise); merch (fans) + seminar (belt holders) income, shown as 'Merch & seminars' in Finances. 10-yr sim: coaches spread 2-5 stars. M4 DONE. NEXT: M5 IK/Jolt extras or remodel gloves; M7 perf.
- v3.2: fight memory leak mostly fixed (r3d trackR strips renderer 'dispose' listeners from shared objects; POST.release) ~36MB->~11MB/fight, remaining growth TBD; tale-of-tape portraits framed on head bone; opponent OVR spread when a fighter outgrows a circuit (engine), offer cards show specific OVR with scouting fog (ui oppOvrTxt). User feedback: game feels repetitive/shallow -> ENGAGEMENT PASS is top priority.

### v3.3 — Engagement/depth pass (saga.js)
- Scouting reports + game plans (exploit weaknesses, ★/⚠ hints in pre-fight), plan outcome logged.
- Fight-week drama choices: pullout replacement, weigh-in trouble, injury scare, trash talk.
- Press conferences only for big fights (title/rival/pro) or 30%.
- Career chapters (Garage Gym → Dynasty) with objectives, rewards, intro/complete cards, HQ chip.
- Opponent OVR spread varied; portrait framed on head.
- Next: more event variety, leak remainder (~11MB/fight), gloves, graphics.

### v3.4 — tales.js
- 11 new weekly story events (injury flare, sponsorship, family, gym brawl, legend camp, investor, school class, film room, burnout, music video, roof leak) + multi-week arcs with payoffs (G.arcs).

### v3.5 — memory leak
- Fight view reuses one WebGLRenderer (canvas swapped in) instead of a new one per fight.
- tatCache (≈2.5MB/entry, grew per unique fighter) now LRU-capped at 8. Renderer _dl list pruned.
- leak6 (10 fights): heap plateaus ~300MB from fight 6 (was +9-11MB/fight unbounded).

### v3.6 — graphics: cinematic grade
- POST comp: edge chromatic aberration, split-tone (cool shadows/warm highlights), saturation +8%, soft S-curve.
- Next graphics: contact shadows / SSAO-lite, mat exposure, HQ hero lighting.

### v3.7 — graphics: contact shadows, mat, HQ light
- Blob contact shadows under fighters (alphaMap, follows J.body). Mat tint darker (#7a766f).
- HQ hero: hemisphere fill, stronger key + warm/cool rims.
- Next: gloves remodel (fist), then fight depth (corner advice between rounds), awards/HoF.

### v3.8 — user bug fixes
- Fight view stretched/black strip after renderer reuse: force fit() resize on swap.
- Coach cards: stars/role on own row (overlapped name).
- Rankings OVR: exact for own fighters, scout-fog ±1/±3 for others (was rounded to 5).

### v3.9 — corner between rounds
- Corner panel: judge scorecards per round, HP/gas bars, sig/TD/KD comparison, coach read + recommended plan.
- New pace "Go for broke" (+pow −def −gas); Recover scales with coaching staff (cq).
- Next: awards/Hall of Fame (year-end), gloves remodel.

### v4.0 — loop.js (anti-repetition)
- Weekly agenda: pick up to 2 of 4 rotating actions (media day, rival sparring, sponsor meeting, recovery, film study, tryouts, community event, coaches clinic, team night).
- "Skip to next event": auto-trains and fast-forwards up to 12 quiet weeks; stops on events, fights, fight next week, money drop, chapter.
- Next: character lookdev (eyes → skin → hair → faces), fight-night cards.

## v4.1 — mocap strike animation (done)
- User mocap (MediaPipe, scratchpad/mocap): rear head kick = hips open ~80deg before contact and keep turning, chest lags hips, knee chambers at ~50% of rise then snaps, kicking-side arm swings down/back.
- r3d.js CLIP: keyframed strike clips (load → chamber → contact → hold/miss follow-through → recovery) for jab/cross/hook/upper/body/head/leg/knee, critically damped spring blending (applyPoseS), combos start from the current pose, clips finish recovery when the sim drops to guard.
- Fixed kicks turning the hips the wrong way (foot went sideways); kick GAP3 so the shin lands; lunge capped at .45 m and IK re-steps faster (no leg splits).
- Next: ground animations (GnP posting/hip shifts, sub transitions), then character lookdev.

## v4.2 — ground animation (done)
- GnP alternates hands, 30% elbows, posting hand down on the opponent; top posture shifts; bottom frames/shifts hips/bridges, covers up under GnP; subTop squeeze pulses.
- User wants MORE fluid: next = replace sparse keyframes with dense mocap curves (user offered 240fps video).

## v4.3 — scanned realistic fighters (done)
- js/vendor/mtf_data.js: "Muay Thai" scan by 3dUVpro (Sketchfab, CC BY 4.0; credited on title screen) — spike flattened, rescaled, skinned to the Rocketbox (MIT) skeleton by scratchpad mtfit.py (posed-arm fit, normal-filtered weight transfer, geodesic arm/leg masks, rigid gloves shrunk 26%).
- js/rbf.js: follows the hidden HK rig; trunks recoloured per fighter, skin tinted toward look.skin. Rocketbox body path kept (o.rbClassic).
- Next: hairstyles/beards (scan has a baked headband: need scalp retexture), face variety, more scans.

## v4.4 — fluid fights + hair/beards (done)
- r3d.js livePose(): rhythmic bounce (knees/hips), weight shift, head movement, pumping hands, random feints (jab, level change, shoulder dip, knee); per-strike speed (0.86–1.18×) and shape jitter; pair circles (fx.th angle wanders, frozen on ground/clinch).
- Scan: mongkol cap + neck cord repainted as scalp, band ridge smoothed; per-vertex scalp/beard/moustache masks (hb attribute) -> shader hair (look.hs 0-11) and beards (look.bs 0-5) in look.hair colour.
- Next idea: dense mocap curves from the user's 240 fps video for footwork/strikes.

## v4.5 — footwork fixes (done)
- ik.js: feet step to where the body is going (smoothed root velocity, up to 32 cm lead) so step-in jabs move the lead foot and the rear drags after; faster steps while moving; re-step on 0.32 rad body turn (circling no longer crosses legs); knee pole follows the toe direction (no knee caving).
- Next: real footwork mocap from user video (240 fps shadowboxing/footwork) to replace procedural stance.

## v4.6
- Credits link (tiny, bottom of title screen) holds CC-BY/MIT attributions.
- Fights default to scrolling commentary view (3D render skipped = faster); "Watch 3D" toggle in fight controls, choice remembered (localStorage mmaView).

## v4.7
- Scanned model + credits removed. window.NO3D=true: R3D.ok false (gym/fight/portraits 2D), R3D.menu keeps title backdrop = empty octagon, orbiting camera.
- js/bust.js: illustrated head-and-shoulders portraits (hair/beard/eyes from look, photo finish pass).
- Fight = commentary feed + live stats panel (#cst) + analyst lines; corner: choose plan/pace then "Next round".
- Realistic portraits: 3D render route rejected (tiny, broken heads). Photoreal needs user-supplied generated face pack.

## v4.8
- Photo portraits: 360 user-supplied AI faces cut into img/faces.jpg (20x18 @112px); js/faces_meta.js tone (L/M/D) + hair (b/r) labels; bust.js faceOf() matches skin tone + hair, avoids dupes in own gym, stores look.face. Drawn bust = fallback.
- gradle copyGame now includes img/**.

## v4.9
- Home hero: cartoon figure removed; #hcard = photo portrait + record/age + 9 attribute bars (click opens profile).
- v4.10: hcard adds form chips, morale/fatigue/injury, next-opponent row, rank/belt badges, monthly stat deltas (f.aH snapshots), swipe to switch fighter.
- v4.10.1: hcard auto-scales (fitHC) to space between top and name plate; OVR moved onto portrait; name one line; slimmer arrows. Checked 800/915/1000/1280 widths.

## v4.11
- Commentary: ~60 more analyst lines; history-aware facts (streaks, debut, KO/sub record, rematch, rivalry, nickname, nations, age gap) via histLines(); stall boos; final-minute urgency (late/lateF); towel lines.
- Corner: scouting weakness hint, Focus head/body/legs (fight.js tgt[] weights), Sprawl & brawl (tdd[]: -35% opp TD, fewer own TD), cutman quick/full (cutw), throw in the towel (m.towel, double-tap). Corner dlg scrolls with sticky nav.
- Home backdrop: drawBackdrop() arena atmosphere replaces blurred 2D gym (gym view unchanged).
- v4.12: +420 faces (img/faces2.jpg), 780 total (L282 M311 D187, blond 43, red 35); FACES_META.files multi-atlas.
- v4.13: FACES_META.eth (W282 B187 A171 X140) hand-tagged; bust.js ethOf(country, tone) -> faceOf passes eth+hair, eth, tone+hair, tone. look.fv=2 forces one-time reassignment of old faces.

## v4.14 — balance pass + exit fixes
- Training +30% and less tied to gym room; wins under 32 can raise potential.
- Faster promotion (am→semi 2 wins; semi→pro 1 semi win or 5 am wins); amateur opponents scale with win streak.
- Ranking climb scales with streak/finish; title shots from #2 (2-streak) or #3–4 (4-streak).
- Sponsor payouts nerfed; cash-runway and gym-full warnings.
- Tourney place guard + NaN sanitizer on advanceWeek (repairs old saves).
- Fight result panel above commentary (z 12); modal last buttons sticky; compact awards grid.
- Sim (10 yrs, 2 runs): no NaN, 1 belt each, first pro wk 98–135, no bankruptcy; late-game cash still high (£370–500k) — next tuning target.

## v4.15 — rivalries + money sinks + belt image slots
- js/rivals.js (loaded after ui.js; ui.js is block-scoped, so hooks: rivalsCard() in vLegacy, data-host in click handler).
- Gym head-to-head + heat; highest heat ≥5 becomes NEMESIS (story event); nemesis wins/losses swing rep/hype/morale; trash-talk events.
- Ranked rival-gym fighters call out yours (sets f.rival → existing grudge-fight offers).
- Money sinks: host a Fight Night every 12 wks (cost scales with tier + cash); champions take weekly belt bonuses (tier×90/belt).
- Belt images: img/belts/<promo id>.png (ram, icc, ckr, tfa, afc), 🏆 fallback. Awaiting user art.

## v4.16 — weekly agenda harder
- "Plan the week" popup only every 3 advanced weeks (G._agL); Media day only when a semi-pro/pro fighter exists.

## v4.17 — agenda 1 pick, level-scaled
- Plan the week: 1 pick. Rewards scale by best squad level (amateur x0.6, semi x1, pro x1.5): media, sponsor cash, tryout members; sparring hits half the squad for amateurs, pros +2 with 20% injury.

## v4.18 — fame levels, sponsors gated
- depth.js: FAME (Unknown/Local/Regional/National/Star/Superstar) from hype, fans, wins, belts; fame-up log; fameTag on home card, stars on profile.
- sponsorable(f): fame>=3, or streak>=3 + fame>=1 + (semi/pro or amateur with 2+ wins). Gates fighter sponsor offers, energy-drink tale, and week-plan Sponsor meeting. Pay +12% per fame level.

## v4.19 — public image, fight stats, profile layout
- f.pop -100..100 (Hated/Disliked/Neutral/Liked/Loved). Finishes/media +, trash-talk replies/press war/bare knuckle −. Hated: +hype per fight, sponsors avoid unless fame 4+. Loved: +6% fans per fight, sponsor pay bonus.
- Profile career tab: Fight stats (fastest win/KO/sub, KOs, subs, decs, best streak, KO losses). Bottom contract row wraps (no overlap).

## v4.20 — equipment upgrades + coach perks
- engine.js: G.eq per facility (mats,bags,cage,weights,cardio,ice,sauna,medical,kitchen) 0..15, +1% each (training aff / recovery / injury / diet). Cap = ceil(15*facLvl/max). Cost 0.4*cost[1]*1.22^n.
- Coach perks by stars: head +1%/star all training; striking +1%/star dmg; bjj +3%/star sub; wrestling +2%/star TD; S&C +2%/star recovery, +1.5 stamina/star between rounds (fight.js s.ck).
- UI: equipment row + bar on Gym cards; perk line on Staff + coach market.

## v4.21 — quick training focus
- Home card "🎯 Focus ▾" chip opens focus picker (data-qtf); optional apply to whole squad (non-youth).

## v4.22 — economy check + champion poaching (scheduled run)
- Sim with bot buying equipment/shows: cash stays ~£60-80k late game (was £300-500k). No NaN.
- rivals.js: 2%/wk a rival gym (nemesis first) offers 2.2x fair pay to one of your belt holders (poach story event).

## v4.23 — pacing fixes (js/pacing.js)
- Guaranteed amateur/semi offer every week for first 12 weeks + day-one offer; amateur/semi offer chance .3→.42.
- Story popup cooldowns (default 16w, bid 26, trouble 20) + max 1 optional story/week; KEEP press/nemesis/poach/callout/coachRaise. Year-1 popups ~50→~30.
- Post-win "edge" log (coach perks, equipment) + monthly report log.
- memberTarget x0.8–1.15 by club wins in last 12 weeks. Investor tale only from wk 40 & rep 10.
- Founding fighter (G.founder): +6 pot, +talent, milestone logs/hype, Founder chip.
- Nemesis needs week 52+ and 4+ fights vs that gym. Sound already wired in commentary mode (sfx.js animEvent).

## v4.24 — store mockup + fame chip fix
- store_listing/: listing.html + listing_preview.png + 7 screenshots (scratchpad store.js regenerates).
- Home card fame/image/founder chips stack and shrink (no overlap with stat labels).

## v4.25 — rename: Iron Will: MMA Gym Tycoon
- App label "Iron Will", title logo, octagon/LED textures, user icon (mipmap 192 + store_listing/icon_512.png). APK now IronWill-MMA-Gym-Tycoon.apk.

## Ad
- store_listing/iron_will_ad.mp4: 24s 1080x1920 vertical ad (scratchpad ad/adcap.js captures, ad/make2.py composes + synth beat).

## v4.26 — Division rankings, visible promotion, soft potential cap
- js/ranks.js: full ladders per level/weight ("#298 of 420 · Amateur Lightweight"); amateur 420, semi-pro 260, pro uses promotion rosters. UR = youth/unranked. Points: +10 win, +5 finish, +40 title, −6 loss, weekly decay, reset on level-up.
- Rankings screen shows amateur/semi-pro ladders with your fighters inserted.
- Promotion: glowing TURN SEMI-PRO/PRO button + progress line on home card, Decisions item, one-time popup (promoReady).
- Potential is now a soft cap: past it training gives ~0.01/wk per stat (up to 99). Wider talent/potential/current rating spread for all generated fighters.

## v4.27 — Economy + pacing
- Founding fighter normalised to amateur-field level (~40-46 OVR, potential ≥ stats+14).
- Week-plan agenda every 6 weeks (was 3).
- New costs: Utilities & bills (members×£2.2 + facility levels×£15/wk), Business tax 35% of weekly profit over £150 (+20% over £1.5k). Sims: yr1 ~£15k→£21k, late game ~£17–40k instead of £60–80k.
- Rankings screen opens on your fighter's division/weight class.

## v4.28 — Contracts & negotiation (js/contracts.js)
- Amateurs/youth: no contract, no wage, never expire; gym keeps 15% of bare-knuckle purses only.
- Turning semi-pro/pro opens a first-contract negotiation (6 weeks to agree or he leaves).
- Negotiation table: sliders for stipend, gym cut (5-40%), length (1-3 yrs); live sign chance from demands, morale, bond, personality; patience (3, volatile 2); lowballing costs morale.
- Used for renewals (Offers → Negotiate), signing semi-pro/pro recruits, and Renegotiate on profile (every 26 wks).

## v4.29 — PPV for champions
- Any belt holder's fights are PPV headliners (contracts.js applyResult wrapper); gym takes contract cut. Est: amateur ~£500-2k buys, semi ~£2-10k, pro ~£9-36k (×2.5 tier 4, ×6 tier 5); loss pays 60%. Tier 4/5 title fights keep the original PPV points system.
- Amateurs: only income is bare knuckle or PPV as champion (15% gym cut). Offer cards show "📺 PPV ~£x"; Finances row "PPV share".

## v4.30 — Selective PPV + more organisations
- PPV only on marked offers (ppvMark after each week): title/defense with champ/top-10 90%, champion 45%, top-10 20%; tier 1+ only. Offer shows "📺 PPV ~£x"; flag copied to f.fight in acceptOffer wrapper.
- New orgs: City Cage Amateur Cup (am, no belt), National Amateur MMA Federation (am belt, 4+ wins), Steel Coast Semi-Pro (belt, 2+ semi wins), Vanguard Combat League (pro tier 3 roster, 2+ pro wins), Global Warrior Series (pro tier 4 roster, 7+ wins hype 30). ensureRanks() builds rosters for old saves.
- Division champion check now covers any belt at the fighter's level.
- Note: simrun.js 520-week sim intermittently crashes/hangs the headless page in old builds too (harness issue, not game).

## v4.31 — Positional rankings
- Every fighter (yours + NPC opponents) holds a numbered spot (f.drk, per level). New level = start at bottom (#420 am / #260 semi / #600 pro off-roster).
- Win vs higher-ranked: take their spot (they drop 1). Win vs lower: +1. Loss to lower-ranked: swap spots. Loss to higher: −2. Draws/bare knuckle: no change. Pro roster promotions keep their own list.
- Opponents seeded near you by OVR gap when offered; offer card shows "Opp #x · you #y".

## v4.32 — Gentler losses
- Loss drops 1-8 places: to higher-ranked 1-2; to lower-ranked 3 + gap/8 (max 8). Winner from below climbs the same amount.

## v4.33 — Commentary variety (scheduled run)
- ~55 new analyst lines across open/round/KD/strikes/legs/body/clinch/takedowns/GnP/subs/control/scrambles/fill/bell/finish.
- Pre-fight intro lines: rankings matchup, PPV, belt holders, glass jaw / gas tank traits.
- Economy check: late game now ~£17-75k (taxes v4.27), no further tuning needed this run.

## v4.34 — Unique ladder + promote confirm
- G.occ[level|wc] maps rank->fighter id: one fighter per number. placeAt finds nearest free slot; moveTo shifts everyone between (proper ladder). Rankings table shows real occupants in top 15.
- "Are you sure?" dialog on every Turn Semi-Pro/Pro button (capture listener in contracts.js).

## v4.35 — Tale of the tape fix
- Portrait canvases absolutely positioned inside the circle (were overflowing at 165px in a 95px circle).
- Tape rank badge uses the division ladder (#420 etc) when not on a pro roster.

## v4.36 — Gym-vs-gym cards (scheduled run)
- rivals.js gymCardWeek: from week 20, every 10+ wks (35%/wk) a rival (nemesis 60%) challenges 1-3 unbooked adult non-roster fighters; opponents tagged gymI (gymOf respects it). Win bonus £150/£600/£2500 by level (x2 vs nemesis), +rep/hype/heat; loss −rep. Offer tag "⚔️ vs Gym".

## v4.37 — Money display
- short()/SM(): £1.5m / £12.5m above £1m (was 1500k).

## v4.38 — Play Store prep
- Package com.oelvo.ironwill (developer oelvo). compileSdk/targetSdk 36, build-tools 36. Predictive back via OnBackInvokedCallback (API 33+).
- Old committed keystore removed. Upload key: android/upload/ironwill-upload.jks + android/keystore.properties (gitignored, given to user — must be backed up; container is ephemeral). Without keystore.properties, release builds are unsigned.
- Build: gradle assembleRelease bundleRelease -> IronWill-MMA-Gym-Tycoon.apk / .aab

## v4.39 — Backup & transfer (js/savexfer.js)
- Menu tile "Backup & transfer": export save code (gzip+base64, IW1: prefix, ~100KB), import code (replaces current slot), 2 rolling auto-backups every 4 weeks (iwBak_<slot>_1/2). Ironman: export only.

## v4.40 — Guided start (js/guide.js)
- 7 tips (train, advance, accept fight, fight night, rankings, semi-pro, gym/coach) in a bar under the header; auto-advance on completion, ✕ hides. G.tut (99 = done; saves past week 4 skip it).

## v4.41 — Playtest fixes
- Ranking bug: opponents were seeded relative to your rank, so a 3-1 amateur stayed ~#420. Now seeded by their own skill (65%) pulled toward you (35%): 5 wins ≈ #420 → #60.
- Commentary: "is slipped"/"gets blocked" grammar, double punctuation, "Ten seconds... no wait, sixty" line.

## v4.42
- Accepting a fight now explains why it can't go ahead (injured / booked / suspended / resting) instead of doing nothing.
- Tale of the tape: rounded-rectangle portraits, redrawn once face images load (fixes blank/half-head circles).
- How to play: 7-slide walkthrough on new games (after the chapter card), replayable from More → How to play.

## v4.43
- Ranking climb: every win moves you up ~12% of your rank (min 3), +4% for finishes, + streak bonus; beating a higher-ranked opponent still takes their spot. Test: #420 → top 15 in ~12 wins.

## v4.44
- Tale of the tape portraits: frame class renamed .pf → .bcpf (profile.css .pf grid was leaking in on phones, zooming/shifting faces).

## Next: Fighter Career mode (v5.0)
- Design in FIGHTER_CAREER_DESIGN.md. Build after closed testing / launch. 4 milestones.

## v4.45
- css/popups.css: unified sleek pop-up style matching HQ (flat dark panel, 3px red left edge, 4-6px radius, condensed caps). Covers #modal, negotiation, how-to-play, chapter cards, toasts, tips bar.
- Tips bar hides behind chapter cards; how-to-play waits until chapter intro seen. Poach text bond NaN guard.

## v4.46 (10-year playtest fixes)
- Press conferences only for title/rival/PPV fights + small random chance, max 1 per 8 weeks (321 → 108 per 10 yrs). Drama odds: pull-out 7%→1.5%/wk, injury scare 6%→2.5%, trash talk 8%→3%, weigh-in 60%→30%.
- Pro roster: new contracts seed by skill (never top 3) instead of bottom (fixed champion #2→#140 crash). Wins climb max(3+streak+finish, 15% of rank). Title shots: #2 with 1-win streak, #3-5 with 3-win streak.
- js/prestige.js: 20 weeks at rep 99+ = Prestige level (cash, members, hype; rep resets to 80). Shown as P# next to Rep.
- 10-yr sim: 0 errors, 666 fights, 21 titles, prestige 10, cash £10k-£82k.

## v4.47 (slower, harder progression)
- Promotion: 3 amateur wins (18+) for semi-pro; 3 semi-pro wins (19+) for pro. Semi-pros no longer get amateur fights.
- Pro roster: new pros seeded in bottom ~45% (top-5 floor only after 8 pro wins); wins climb max(2+streak+finish, 8%); title shots: #1 streak 2, #2 streak 3, #3-4 streak 5.
- Recruits: current OVR capped at 52 + rep*0.33 + scout*2 (no ready-made stars at a tiny gym).
- PPV: tier-5 multiplier 6 -> 3.5, tier-4 2.5 -> 2, fan draw cap 4 -> 3 (fixed £490k/yr late spike).
- 4-yr sim: best OVR 73 at yr4, #1 pro at yr4, first major title ~yr5.

## v4.48
- Plan the week: selected tile visible again (popups.css had hidden .ag.on). Agenda toast joins with · instead of <br>.

## v4.49 Fatigue rework
- Training adds focus fatigue x (1 - cut); cut = ice 10%/lvl + sauna 5%/lvl + equipment 1% + S&C coach 3%/star + recovery trait, max 55%. Weekly bounce-back 5 + ice + sauna*.5 + diet. Hard +7, light -5.
- 8 weeks balanced: no ice 19->82, ice1 ->63, ice3 ->24. Sparring no ice hits 100 by week 6.

## v4.50
- Home: training focus picker moved from hero panel to a bar above the TRAIN button (up to 3 fighters, +N more opens Training).

## v4.51
- Home bar: View replaced by cyan REST button next to TRAIN (rests all untrained fighters now: rest + extra -8 fatigue, +2 morale; counts as this week's session).
- Fame capped by level: amateur max Regional, semi-pro max National, pro Star; Superstar needs a pro belt or 10+ pro wins.

## v4.52
- Plan the week: skipped when every fighter is injured; options only use fit fighters (sparring, media, night out, sponsor meeting).

## v4.53
- Plan the week by gym level: amateur-only every 12 wks / 2 options, semi-pro every 9 / 3, pro every 6 / 4.

## v4.54
- Rank-rating correlation: RCURVE amateur #1 66 -> #420 34, semi #1 76 -> #260 46, pro #1 90 -> #600 55 (log scale). Offer opponents placed near your rank, OVR fitted to their rank (fitOvr shifts all attrs); already-ranked NPCs refit if >4 off.

## v4.55
- Created fighters: every stat potential random 70-95 (+half style bonus), min 70. Founder pot bonus no longer lowers pots above 92.

## v4.56
- New fight call "Look for the KO" (ko): +30 aggression, power shots x2.2, crit x3.2, KO chance +0.16; stamina drain +1.15/tick; opponent crit x1.7, KO chance +0.17, accuracy +6%. AI power punchers use it sometimes. 700-fight test: KO 13%->19%, KOd 22%->25-28%, end stamina 58->35.

## v4.57
- Title fights (non-roster belts) are vs the reigning champion: crownOpp() sets op.champ / G.champs[lvl|wc], places at #1, OVR = top of curve +2. Champion shown as gold C in offer chips and tape (C · CHAMPION). Beating him clears the flag.
- ranksSeed() runs right after genOffers/titleShots so opponents are seeded before you see them.
- PPV: offer chip just says PPV (no estimate). Payout = base x win(1/.6) x opp hype x grudge 1.5 x title 1.35 x gym-card 1.2 x finish 1.15 x luck .6-1.45.

## v4.58
- PPV offer chip: gold background, black text (.chip.ppvc).

## v4.59 (vc93)
- js/exfighters.js: released/poached/walked fighters (not retirees) join a rival gym, keep a ladder spot, keep developing, and after 10+ weeks may call out a same-level/weight fighter: grudge offer tagged "Former fighter", rivalry set both ways.
- Win streaks (2+): purse +10%/win (max +50%, "Streak bonus" tag) and higher-ranked opponents (seedOpp).

## v4.60 (vc94)
- Titles: champions only face top-5 contenders; every fight in the belt promotion is a 5-round title defense; losing it removes the belt and the winner becomes champion (C); challengers always face the reigning champion (roster promos too).

## v4.61 (vc95)
- Roster pro orgs: opponents show their organisation rank (not the general pro ladder); the roster champion shows C. Verified belt win/defend/lose in all 5 roster orgs.

## v4.62 (vc96)
- Champions face top-10 contenders. Purses vary every offer (luck x fame x hype).
- FIX: birthdays never fired (age compared within same week) -> scouted youths stayed youth forever; now become amateur at 16.
- js/callout.js: Call out button on profile (roster orgs): anyone within 40 ranks; champion if ranked <=15; higher ranks may decline; 4-week cooldown.
- Events: each kind max once per 40-70 weeks, picked by kind not per fighter; family/leak rarer; js/tales2.js adds 10 new events.
- Press conference before every fight (not junior tourneys) with Skip option = fine, -3 hype, -1 rep.

## v4.63 (vc97)
- Call-outs renamed "Negotiate a fight"; button at top of Offers screen -> choose fighter -> roster. Removed from profile.
- NEXT: home screen redesign to match user mockup (fighter card w/ stat bars, next-fight card, bank chart, decisions, squad, focus dropdowns, tab bar, week timeline).

## v4.64 (vc98)
- css/home2.css: home polish to match mockup (card panels, gradient stat bars blue/orange, boxed tab bar, glowing Advance Week, orange trait/fame pills, orange sm buttons). Skip-to-next-event now compact button left of Advance (loop.js).
- js/pools.js: persistent opponent pools per level/weight (24); offers reuse familiar names; ~12%/yr turnover. NOTE: ui.js is a block — globals inside it (fig, vOffers) are not reassignable; use window.UIH.

## v4.65 (vc99)
- Rank<->record: recFit() gives placed opponents records matching rank (randomised). Unranked label for bottom of ladder.
- Polish from 10y playtest: Losing money warning from 26 weeks runway; Gym full decision when members capped; not-ready confirm when promoting below OVR 62 pro / 48 semi; press conf only semi/pro (or amateur title/grudge); weigh-in drama 0.3->0.1; duplicate How to play tile removed.

## v4.66 (vc100)
- Tax: 25% of profit with loss carry-forward (was 35-55% weekly, no offset).
- js/balance.js: repCap() from titles/pro wins/top-10/awards/prestige; member cap x(1+rep/160); Back-to-semi-pro button for losing pros; pros leaving an org placed on ladder by OVR; losing streak -> easier opponents.
- Press conferences only for main events; routine fights reuse last answer.
- titleShots() now runs before genOffers() so title shots are not crowded out.
- Bankruptcy still game over (bailout removed) - planned rewarded-ad rescue.

## v4.67 (vc101)
- Home matches user mockup more closely: navy/slate theme on home, slanted left panel, smooth season bar with gold shield, compact skip button.

## v4.68 (vc102)
- Navy/slate theme applied game-wide (vars, sheets, modals, cards) in css/home2.css. Fight broadcast keeps its TV style.

## v4.69 (versionCode 103)
- Negotiate a fight works without an organisation: unsigned amateurs/semi-pros/pro free agents call out fighters within 40 ranks on the open division ladder (champion at top 15); empty ladder slots fill with rank-matched pool fighters.
- All pro fights are 5 rounds (offers, rival offers, existing bookings).
- "Meet his demands" now submits the offer (previously only moved sliders — felt like a frozen pop-up).
- UI watchdog clears empty pop-ups / orphaned fight lock. 4-year real-tap bot (freeze2.js) runs clean.

## v4.70 (versionCode 104)
- Agents (js/agents.js): hire per fighter from the profile (🤵). 4 tiers (Kole / Voss / Laine / Moreau) with requirements; weekly retainer + % cut of fight money; boosts purses and org contracts, finds extra fight offers, improves Negotiate-a-fight acceptance. Offers show "🤵 Agent deal".

## v4.71 (versionCode 105)
- Extra gyms (js/branches.js): Finance → "Your gyms". 5 branches at £1m/£3m/£6m/£10m/£15m (Northside 600 cap ×1 fee, City Centre 1200 ×1.5, Riverside 2000 ×2, Downtown 3000 ×2.5, Flagship 4000 ×3). Members ramp toward cap × rep factor; running costs cap×feeMul×3.5/wk. Income/rent added to weekly books.

## v4.72 (versionCode 106)
- Negotiate a fight: pending offers no longer disable every "Offer fight" button; the exact reason (resting N weeks, injured, booked, suspended, cooldown) is shown. Dialog opens without the entrance animation (user saw a blank blurred screen), compact on short screens, tap outside closes.

## v4.73 (versionCode 107)
- Extra gyms moved to Gym Upgrades as "Expand franchise — purchase more gyms"; locked state shows the price needed.

## v4.74 (versionCode 108)
- Buy gym button always bright orange (shows how much more cash is needed; tap explains). Negotiate a fight never greyed out; explains if nobody can negotiate. Roster fighters missing from org list fall back to division ladder.

## v4.75 (versionCode 109)
- Per-save organisation names (js/orgnames.js): rolled on New Career, stored in G.pnames; old saves keep originals; goals use dynamic names.
- Main-menu Tutorial (js/tour.js): 23-step guided tour in a never-saved practice gym, spotlights every screen; restores your career on exit.

## v4.76 (versionCode 110)
- Full playtest pass. Fixes: weekly wrap no longer blocks on quiet weeks (taps pass through, 3.5s) + Settings toggle; "No fight booked" no longer truncated; roster losses drop further on losing streaks/stoppages, tier-3 orgs cut after 4 straight losses; fighters with no bouts at their level show Unranked.
- Findings: economy squeeze yrs 3-5 (staff + pro stipends vs member cap), bankruptcy wipes career; progression depends on scouting high-potential prospects (not signposted).

## v4.77 (versionCode 111)
- Removed all 3D fighter figures and their pipeline (character models, body data, gear, physics, IK, gym/menu figure builders, hero textures, art sources). 3D title octagon kept (empty ring). HK replaced by a no-op stub. copyGame is now a Sync so deleted files leave the APK. Load ~2x faster, memory 72MB -> 11MB.
- **v4.78 (versionCode 112):** pro pay rebalance. Wage base 330 + skill x7 + hype x3 (was 60 / x7 / x8); famous pros earn superlinear merch (`fanMerch` in js/org.js, also shown on the profile). Old saves: wages drop to the new level once, never rise mid-contract (`G.pay78`). Sim, 10-year careers: careful bot bankrupt 20/64 (was 18/64), never-cuts-costs bot 27/32 (was 31/32). Net per pro-year: regional about -20k, big-organisation about +23k, champion about +18k. Planned later: rewarded-ad rescue at bankruptcy.
- **v4.79 (versionCode 113):** new **Legacy** mode on the main menu: a year-by-year life sim of one fighter. `js/lifemode.js` (model, fights, UI, headless `LEGACY_MODE.sim`), `js/lifemode_events.js` (89 story events, data only), `css/lifemode.css`. Own saves: `mmaLife`, `mmaLives`, `mmaLifeRib`; never touches `G` unless the player opens a gym from the death screen (empty slot only). Heirs continue the family line. Sim: careful player wins a world title in about 10% of lives, casual about 4%. Women are not playable yet (portraits are all men).

## v4.80 (114) Legacy mode, deep version
- New files: lifemode_data.js (tables), lifemode_events2.js (95+ events, 13 long story arcs), lifemode_deep.js (living rankings, organisations, positional fights, moves, school, careers, people, your gym, goals, injuries), lifemode_home.js (rentals, children, will), lifemode_street.js (crime, court, prison, bare knuckle, star moves, star traits).
- Body work drains stamina and cuts recovery between rounds. Difficulty is one number: `window.LF_HARD || 7` in startBout.
- v4.79 saves load (DP.patch fills missing fields).
- Tests: lifesim (balance), lifeui2 (random taps), lifeheir2 (inheritance).
- Next: rewarded-ad rescue, visual direction (show first), women fighters.

## v4.81 (115): Legacy rebuilt around a life feed and nested menus
- Layout: portrait and stats left, feed centre, one bottom bar with a round Age button. Training and Rankings are tabs inside Fight. `sub` in lifemode.js = open sub-page.
- New js/lifemode_menu.js (`LIFE_MENU`, reached as `DP.MN`): activities, illnesses, pets, social media, licences, moving abroad, dating picks, classmates/colleagues/boss, Looks stat. Add activities to table `M`.
- People: about 25 more interactions, 4 per person a year. New things to buy, some need a licence.
- No casino or betting on purpose (age rating).

## v4.82 (116): Legacy realism layer
- js/lifemode_real.js (`LIFE_REAL`, reached as `DP.RL`): housing, itemised yearly bill with tax, benefits, credit, loans, mortgages, school exams at 16 with retakes, job interviews and work experience, part-time hours, economy cycle and redundancy, relationship stages (dating, living together, engaged, wedding), divorce settlement and child support, daily habits, weight cut and weigh-in, medical suspension, three judges, purse talks.
- js/lifemode_events3.js: 40 plain-toned events tied to the player's real state. A 7th field on an event row is a check made when a scheduled follow-up comes due.
- Tests: scratch scripts for fight week, events, random taps and simulated lives.

## v4.83 (117) Legacy: honest odds and much more to do
- Real win chance shown on every fight (simulated in private, `DP.chance`), coach explains why; hidden handicap now scales with the opponent (`edge`)
- Amateur fights from 12 (junior rules, `b.jr`), tournaments with medals, underground fights; unknown fighters below #100 are weaker so a bad run can be recovered
- Crime has no level gate: 25 crimes (`ST.CR`), approach choice, mid-job choices, run / blame / bribe when caught, lighter for under-18s
- New file `lifemode_more.js`: fighter life, side hustles, days out, family, school days, hobbies, companies, politics, ring names, health and happiness warnings
- New file `lifemode_events4.js`: about 48 events. Events from your last two lives are made rare (`mmaLifePast`)
- Fixed: duplicate names, "Mum" by first name, events that ignore your history, easy exams, no suspension after bare-knuckle knockouts, standing submissions, repeated commentary

## v4.84 (118) Legacy: realistic crime
- 22 real-world crimes with realistic money, risk and sentences; crown jewels, casino, train, forged art removed. Grounded mid-job choices. Bribes rarely work. National leader removed from politics
- User rule: Legacy crime must be realistic, no film-style heists

## v4.85 (119) Legacy: reasons to keep playing
- New file `lifemode_hook.js` (`HK`): three short goals always on screen with rewards, 22 milestones with a banner, a rival with his own career and ranking, hints about next year
- Between lives (`mmaLifeMeta`): legacy points, 11 family perks, 14 challenges, Today's life (same for everybody, no streaks or penalties for missing a day)
- Death screen shows near misses and points earned. Judges' scores are revealed one by one. Hits shake the portrait
- User rule: compelling through goals and stories; no guilt timers or gambling mechanics
- Realism: space trip and pet tiger no longer available (tiger entry kept for old saves)

## v4.86 (120) Main game: reasons to play one more week
- New `js/hook.js` (`HOOK`) + `css/hook.css`: 26-week season race against the 4 rival gyms (points, prize, `G.sea`), three running goals (`G.gl`) replacing the old weekly challenges, gym winning run and bad-run bonus (`G.mo`)
- Before a fight: what is at stake. After it: season place, rank, run, goals. Weekly wrap and a welcome-back card say what is coming next
- Between careers (`mmaFounder` in localStorage): founder points, 8 perks, 8 challenge careers. Game over screen shows near misses and leads into a new career
- Rival pace is fixed at the start of each season; perks only help a new career's start, apart from the patient bank, team spirit and fourth goal

## v4.87 (121) Pop-up and home screen fixes
- Weekly wrap can always be closed: tap Skip or anywhere. On quiet weeks a tap outside the card also reaches the button behind it
- Pop-ups no longer fade in from invisible and no longer blur the 3D canvas; toasts never take taps. Rule: a layer that takes taps must be visible from its first frame
- Home fighter card refits itself when fonts load late (overlapped the name plate on phones). First-career tips sit over the calendar strip

## v4.88 (122) Legacy: every life different
- `js/lifemode_random.js`, `js/lifemode_random2.js`: 17 family backgrounds with their own events, 20 birth details, 181 new events (childhood, teens, each job, ordinary adult life, later life), more quiet-year and milestone lines
- Event format additions: a choice can hold several weighted outcomes `[label, [[w, text, fx], ...]]`; `<x:a|b|c>` picks a detail and `<x>` repeats it. `LIFE_RND.deal()` makes a fresh copy: details, outcome, odds, size of effects and answer order all vary
- The last 6 lives are remembered (was 2); an event from a recent life is rare, and usually becomes a quiet year instead
- Measured (`lrep3.js`, 14 lives in a row): same wording as the life before 49-63% -> 6-11%; seen in the last three lives 80-84% -> 23-32%

## v4.89 (123) Legacy: depth
- `js/lifemode_stories.js`: 27 long stories (98 linked events). `z_` events start one, `y_` events are scheduled years later by the choice made. `z_` events are drawn 2.6x as often
- `js/lifemode_depth.js` (`DP.DE`): extra answers by who you are (`WHO`, `EX`), fight team (`TM`, `L.team`, `$mgr+10` effects), weekly evenings (`L.wk`), people remember choices (`p.mem`, `recall()`), friends, brothers and sisters have their own lives (`p.lf`), story of your life (`L.turn`), funeral
- Scheduled events now keep the same brother or sister; events never use a dead friend, rival or coach
- Checks: every new story and team event played by `dep1.js`; titles for a keen player 12% without a team, 15% with one (68 lives each)

## v4.90 (124) Legacy: things you play through
- `js/lifemode_play.js` (`DP.PL`): big moments (`SC`, 12 scenes of 3 steps, card `scn`), press conference before title, rival and some top fights (`prs`, sets `o.pm` pay and `c.psy` form), other people's secrets (`p.sec`), your own past coming back (`L.own`), someone with a plan against you (`PLAN`, `L.foe`), wider family (`L.kin`, keys `g0`), family treasures (`L.hl`, passed on by `heir()`), lives that start in the middle (`START`, 8, ids `s_`, listed under Challenges)
- `js/lifemode_stories2.js`: 20 new long stories, 13 wider-family events, `window.LIFE_EXTRA` answers. New effects: `nan+5 gdad+5 uncle+5 cousin+5`, `heirloom:id`, `retire`
- Checks: `pl1.js` plays every event, `pl2.js` all 8 starts, `pl3b.js` scenes and press conference by real taps, `hl.js` treasures to an heir
- Titles for a keen player, same test, 200 lives each: v4.89 9.0%, v4.90 9.5% (the 12-15% noted under v4.89 was a small sample)

## v4.91 (125): manager depth
- New `js/manage.js` (`window.GROW`) + `css/manage.css`, loaded after hook.js.
- Breakthroughs: `f.xp2` experience, `f.bt` cards taken, `f.btd` current deal. Pick 1 of 3 (34 cards, 4 colours); sets of 2/4 add stats in `fightStats`. Shown from `runQueue` when the week's fights end, max 2 a week. One redraw for cash (future rewarded-ad spot).
- Season plan: `G.pln` {id,g,n}, 12 plans, event `{type:'grow',kind:'plan'}` at the start of each season.
- Gym night: week 13 of each season, `G.sea.night`, shields in `G.shd`, event `{type:'grow',kind:'night'}`.
- Storylines: `SL` (14 stories, 43 steps), waiting steps in `G.sl`, shown through `STORY.line`.
- Balance: other gyms' fighters +2 on fight night, rival season pace 4 -> 4.6, so win rate and titles match v4.90.
- Fixes: investor price, tape card after the intro, one set of strike stats, sticky fight/offer buttons, one fair offer for new pros, scouting advice, 10-8 rounds, small text and layout faults.

## v5.32 (166): new menu, Decisions page
Menu = `GROUPS` in `js/ui.js`: seven groups (Packs has its own button, its tabs come from `PACKS.bar`), the pages of a group are tabs in `#stabs`. Home screen unchanged. `js/decide.js` (`window.DEC`): every offer, story and choice, one at a time, what runs out first on top; stories are answered on the page (`INBOX.answer`), offers use the same poster (`UIH.offer`), the rest opens its own window. Things that are only worth a look come last and do not count in the badge. News holds only what happened. Styles at the end of `css/neat.css`.

## v5.31 (165): two-division champions
`js/twobelt.js` (`window.TWO`): a league champion with 2 defences can go for the belt one class up or down in the same league (button on his page, or the league offers it). `f.wc` is always the class of his next fight, the other belt waits in `f.tb`. Lose the try: back to his own class. Win: both belts, each to be defended within 60 weeks (warning at 42). Offers and fights in the other class carry `up`. `belts.js` knows the second belt (`second`). Toast on the result screen no longer stretches over the whole height.

## v5.30 (164): bug hunt
Fixed: ranked men deleted by the clean-up left empty places (even champions) in league lists (`onLadder` in world.js, `holes()` in tidy.js repairs old saves); offers from an old weight class stay no longer, pool and stand-in opponents are always in the right class; no offers against a team-mate who used to be a rival; long stories need a grown man, and cannot break when the story is already over; the talent from a good story waits 8 weeks in Scouting.
Exploits found, NOT changed (wait for a yes): membership price 8/40 flip every week (+80% membership money), close the app during a fight and fight it again (also in Ironman), phone date forward = a free pack and founder points per day, double wage for a smaller cut, pack price before a payday, save code before opening packs, backups.

## v5.29 (163): 4 in 10 fights go to the judges, every career is different
- `js/fight.js` `FTS`: how hard fights are to finish, for 5 and for 3 rounds (d damage, c knockouts, s submissions, h stoppages). Measured 40.6% decisions over 13,551 pro fights (was 7%), amateur and semi-pro about 40 to 45%. Watched fights: each big moment calms the rest of the fight by 6%, so they end up at 30 to 45% depending on how boldly you play. Win rate 71% (was 76%).
- `js/fate.js` + `js/fate_data.js`: `G.fate` is rolled for every new gym and again at prestige: 1 of 12 beginnings (not one of the last 7), 4 rival gyms with a coach, chapters 1 to 6 with their own names and 3 goals out of 8 or 9, later chapters in another order, events that come late or never, "times" (13 kinds, 2.5 to 7 years: pay, members, talent, a dominant champion, a rival gym on the rise) and 10 long stories (2 openings, 2 or 3 of 4 middle parts, 1 of 3 turns, 2 or 3 good and 2 bad endings, new people each time).
- Old saves keep their gyms and chapters and get the times and the long stories.
- Chapter card has "Your story so far" (`FATE.book`). The same event takes longer to come back each time (`story.js`), story lines return after 1000 weeks at the earliest.
- Endings depend on the answers (`h` in the data) plus some luck: sensible answers end well about 60% of the time, random ones about 12%.
- Legacy was not changed: 65 to 75% of its fights go to the judges.

## v5.28 (162): every menu tidied (2026-12-31)
- `css/neat.css` loads last and holds the layout fixes. Walk every menu with `menu.js` (manager) and `lmenu.js` (Legacy) at 640x360, 780x360 and 915x412.
- Found on the way: How to play was off the bottom of the start menu on small phones; pack 6 was cut off on the right.

## v5.27 (161): superfights pay millions (2026-12-31)
- Superfights only come for a man with 1M followers or more, and always pay 1M or more to show and to win (up to 15M each, grows with followers, hype and rivalry). Mega fights keep their own rules.

## v5.26 (160): mega fights (2026-12-31)
- `js/mega.js`: once per fighter each. 10/15/20/25/30 wins in a row in the top league = about 15/50/70/90/100M to show and the same to win (a fifth of that in gws, 8% in tfa); top league only: 5 and 10 title defences, a decider at one win each, two champions of the same league, 50M followers.
- A superfight with `mega: 1`; no knock-out bonus; the other man is about as good as yours. The gym gets its normal cut. 30-year careers: 2 to 6 of them, 0.3M to 7M each for the gym, final money unchanged in size.

## v5.25 (159): one fighter at the start, the record survives a prestige (2026-12-31)
- A new gym (and a gym after a prestige) starts with exactly one fighter. A junior used to bring a second one, an adult, with him.
- Prestige keeps the club record and titles (`atRec()` in data.js = this gym + `G.past`), the record book (`G.recs`), the Hall of Fame (`G.hof0`) and, as before, achievements. Goals, story and tiers still count from the last prestige (`G.clubRec`, `G.titles`, `G.hof`).

## v5.24 (158): a free pack every day (2026-12-31)
- packs.js `day()`: one free level 1 pack per calendar day the game is opened (perk, trait, gym in turn), for the career played first that day. Toast and news line, no pop-up. `mmaDayPack` in localStorage holds the last day; a clock turned back gives nothing. Does not raise pack prices.

## v5.23 (157): 1000 years played, fixes (2026-12-31)
- 1000 simulated years (400 + 200 + 200 + 200): 0 page errors, 0 bankruptcies, save about 600k characters after 200 years.
- Fixed: body fat could climb to 55% on the free diet (now fades out near 40%) and fighters could grow too heavy for heavyweight and miss weight for years (capped at the class limit + 11%).
- Reported, NOT changed (waiting for the user): membership price at 40 every second week doubles that income, and 40 all the time is best with extra gyms; offering 2x pay buys a gym cut of 33-41%; "Look for the KO"/strike plan wins most; without packs a career reaches about 1bn in 35-40 years; with packs the money is spent on them and prestige is hardly ever affordable; today's bout follows the phone's date.

## v5.22 (156): gym perks, rarity, fewer repeats (2026-12-31)
- Third kind of card: 40 gym perks in js/gymcards.js (`GYMP`). They hang in the gym (`G.cd.g`, five places, on the Gym page and under the packs) and work for everybody. Read with `gc('g_id')` (data.js). `G.cd.p` has nine places now; an old save gets one level 1 gym pack, a new gym starts with one.
- Rarity for every card (`RAR` in js/packs.js): common 55%, rare 28%, epic 13%, legendary 4% per pack, the same for all three levels. Stronger cards are rarer. Shown on the card, in the opening and on the new Rarity page.
- Repeats: `draw` takes the rarity first, then a card you have had least often at that level, so none comes twice before you have had them all. `G.cd.s` counts how often a card was found, `G.cd.r` the last five. First repeat now after about 25 to 60 packs of one kind and level (v5.21: about 10).
- 6 careers of 30 years: win rate 61/74/75%, money as before, no gym went bust.

## v5.21 (155): weaker cards, 40 more perks and 40 more traits (2026-12-31)
- All old cards toned down (table `CV` in js/data.js, `TT`/`TTR` in js/career.js). Nothing is above 35% at level 3 any more: Submission Hunter 100 → 25%, Dangerous Guard and Leg Kicker 160 → 30%, Ground & Pound 80 → 25%, Heart of a Champion +6 → +3.
- New file js/cards.js: 40 perks and 40 traits as one table (name, three numbers, text, effects, condition). `cardFx` turns the effects into numbers the fight reads (`CFX0` lists them), `cardTrain` is the training part. Gym effects are read with `cv(f, 't_…')` in engine.js, career.js, depth.js, contracts.js, social.js. `own: 1` = opponents never have it.
- 64 perks and 69 traits now, 399 cards in the album; icons in js/packart.js.
- Measured with equal fighters at level 3: most cards are worth 0 to 6 points of win chance; the ones that need a special night (title fight, rival, southpaw, after a loss) 8 to 11. "+1 to everything" is worth about 3.5 points, so keep those numbers small.
- 6 careers of 30 years: win rate 62/75/75% (v5.20: 62/72/74%).

## v5.20 (154): packs are bought with gym money (2026-12-31)
- User: "Packs must be brought with ingame money, eventually real money option later what do you think".
- Then: "Make the prices of packs in correlation with how much your highest earning fighter is making". Price = base (£1,500 / £7,500 / £30,000) + 0.2% / 1% / 4% of what the top earner's fights paid him in the last 52 weeks (purses and PPV, `f.mk`, `PACKS.made(f)`). When a star leaves, prices come down 2% a week (`G.cd.e`). Every pack of a level bought in the last 52 weeks adds 10% (`G.cd.b`), otherwise a rich gym could buy 200 a year.
- A pack that costs more than 40% of the cash asks first. Spending is in Finances and the year report as "Card packs".
- Packs for winning (v5.19 list below) are gone. Still free: two level 1 packs for a new gym, two level 3 after a prestige, a mentor's gift, the belt-wall bonus.
- Balance (6 careers of 30 years, buying every week what they can): 25 to 35 packs a year, 1 to 8 of them level 3, level 3 costs about £30k early and £1M to £2M by year 30, pro win rate 62/72/74% (v5.18: 60/66/67%), no gym broke, £3M to £22M in year 30 (v5.18: £215M to £350M).
- Real money: not built. Advice given: no random packs for real money. PEGI 16 since June 2026 for paid random items, Google Play wants the odds shown, Belgium treats them as gambling, and selling game money counts too. Better: ad-free pack, a card you choose yourself, one free pack for watching an ad.

## v5.19 (153): card packs (2026-12-31)
- User: "Add packs, and remove traits from fighters, traits and perks are only found in packs", then "Only one trait and perk comes out, have a perk pack and a trait pack, and 3 different types guaranteed level 1 level 2 level 3".
- New `js/packs.js`, `js/packart.js` (icons, game-icons.net, CC BY 3.0, credit at the bottom of the Album), `css/packs.css`. Six packs: perk or trait, level 1, 2 or 3. One card each, level guaranteed, every card of that kind has the same chance. Never sold.
- 24 perks + 29 traits, all with three levels. The worth of a level is in `CV` (data.js), read with `cv(f, key)`; the card text uses the same numbers. Traits in the engine have keys `t_...`. The older 16 traits (`TT`, career.js) keep `f.tt`.
- `f.cards` (max 3) is the truth, `PACKS.sync(f)` builds `f.cl`, `f.perks`, `f.traits`, `f.tt`. A higher level of the same card takes its place. Cards from age 16. Good opponents get 0 to 3 cards by rating (`PACKS.npc`); a man who leaves keeps his cards.
- Gone: random traits at birth, bad traits, the perk shop (points now only lift limits), trait rewards in breakthroughs.
- Earned: pro title 3, semi-pro 2, amateur 1; superfight 3; World Gym Cup 3 (both kinds); season 1st 3, 2nd-3rd 2, else 1; goals 1-3 by size; rival 2 (every 26 weeks at most); 3 title defences 1; 25 gym wins 1; prestige 3 (both). New gym: two level 1 packs. About 8 to 18 a year.
- Old saves: perks and good traits become level 2 cards, best three stay on the man, the rest go to My cards, plus two level 3 packs. Prestige resets cards and packs, the album stays.
- Balance (3 careers of 30 years each): pro win rate 63/73/71% (years 4-10, 11-20, 21-30) against 60/66/67% in v5.18, same money; a gym that uses no cards 54/67/69%.
- Ideas not built: trade three equal cards for the next level, keep one card at prestige.

## v5.18 (152): bugs from the 200-year play test (2026-12-31)
Played without the screen: about 1,270 years in 13 careers (two of them 200 years long, 414 years after the fixes). On the real screens: saves of year 1, 18, 20, 50 and 200 at 640, 780 and 915 wide, and three Legacy lives. No JavaScript errors.
Fixed:
- `js/tidy.js` (new, loaded last): champions who gave up a belt never left (`champWeek` in ranks.js forgot to mark them), so by year 200 the semi-pro number one was 222 years old and rated 15. They go now, old saves are cleaned on load and every 13 weeks. Hype ends at 100, skills at 99, members at the capacity.
- League fighters ranked in the wrong weight class: `growUpdate` moved strangers who were two classes too heavy. They stay in their class and get a weight that fits (`fitClass`). Old saves are put right on load.
- Own league: rivals grew for ever (10 billion followers) while yours stopped at 300 million, so number 1 could never be won back and the last story chapters were locked. Yours ends at 500 million (`TOP`), a rival above 260 million (`FADE`) sinks back after a craze. In tests number 1 comes back about every 5 to 10 years and the story ends (chapter 16) around year 65 to 80.
- Watchdog: fights waiting with nothing on the screen start again by themselves after 4.5 seconds.
- Text: "1 weeks", "a Elite Academy", two spaces in milestones, billions as "bn", the player's own currency in the year report and contract talks, the Offers title next to three buttons, only the 40 newest in the Hall of Fame list, no real company name among league names.
Left as they are (balance, ask first): free diet lets body fat pass 45%, a star who stays in a small league meets men 25+ points weaker.
Tests: `y200.js` + `yrep.py`, `uiw.js <save> <out> <w> <h> <seconds>` (every screen, then random taps), `occ.js`, `loose.js`, `late200.js`.

## v5.17 (151): other leagues must match a signed fighter's pay (2026-12-30)
- User rule: a league that wants a man who is under contract with another league has to offer about what he is on now, or more.
- `js/deals.js`: `cur(f, p)` (his deal, if signed elsewhere), `floor` (95%), `poor(f, p)` (more than six times that league's basic purse: it cannot pay him). `contractOffer` is wrapped: 95% to 130% of his pay, or the league's own price if that is higher. `fair()` lifts old low offers when a save is loaded.
- `js/findleague.js`: same floor in the price; leagues that cannot reach it show "Cannot pay him". Free agents have no floor. Offer card says what he is on now, and only mentions the belt if he holds one.

## v5.16 (150): diet in plain sight (2026-12-30)
- Player could not find the diet (it was only in Fighters > fighter > Plan) and lost four in a row with a heavyweight at 333 lb.
- `js/diet.js` (`DIET.btn/warn/open/heavy`): Diet button on every Training card and on the profile Overview; pick screen shows price, what each diet does and how fight night would go; red line when `cutInfo(f).pen > 0`. Juniors (`level === 'youth'`) have no diet button or warning. CSS in `css/worldcup.css` (`.dim`, `.dib`, `.diw`).
- Balance not touched. Offered, not built: realistic limit on body fat; opponents' real strength on offers.

## v5.15 (149): rare and legendary permanent bonuses (2026-12-30)

- keep.js `BP`: 17 new bonuses next to the 14 usual ones. `RK` 1 = rare (13), 2 = legendary (4), `PGO` = only offered after a prestige (head, cheap). `deal()`: each card is rare 15% and legendary 3% after a prestige, 6% and 1% for a belt (44% and 20% of the choices show at least one).
- Effects: injure, trainNow, negChance, fightStats and the weekly part in keep.js, `ageing` and wear in engine.js, viral odds in social.js, PPV cut in contracts.js (and `SF.gym`), `gap()` in superfight.js, `PRESTIGE_COST` in branches.js. `KEEP.start(k)` = what is handed over at once, also after every prestige.
- BUG fixed: in the big leagues a contender was booked for a title fight against his own team-mate when the team-mate was champion (2 to 41 bookings and offers in a career of 70 years); if that man retired first, the opponent was gone. `titleShots` now keeps the shot until the belt changes hands, bookings like that in old saves are called off. `dropTemp()` (world.js) is the only way a stand-in opponent is removed, and never while another of your men has him booked or offered.

## v5.14 (148): prestige gives up everything (2026-12-30)

- branches.js `PREST`: at 100 million (doubles every time) the whole gym starts again from week 1 like a new career. Kept: 25% faster training and limits +5 for each prestige (`prestPct`, `prestLift`), the bonuses picked with a prestige (`G.pgk`), achievements, league names, all-time points (`G.pp`, `G.kid`), `G.past` (card "Gyms you gave up" on Legacy). `G.pgo` = prestiges bought before v5.14, they stay at 5% and +2.
- Old fighters under 36 live on in the new world (`moveOn`), pros in the biggest league that suits them, `x.ex.pg`. They only call out men within 10 points of them.
- late.js: story chapters 12 and 15 ask for 100 and 250 million in the bank instead of a prestige (that would restart the story). Goals pg1 and pg3 pay nothing. Goals already met after a reset are ticked without pay.
- Measured: with the old bonus (5%, +2) a second run was no faster than the first (24.5 v 23.3 years to 100 million). Now 3 careers prestiged 3 times each, 23 to 26 years a run although the price doubles.
- engine.js: BUG fixed, an opponent two of your men had booked was deleted after the first fight, training then crashed when the second man got hurt.
- Not done yet, waiting for a yes: random rival gym, random goals, own league that cannot stay number one, PPV top end (see the review below).

## Review of v5.13 after 115 years (2026-12-30): findings, nothing changed yet (waiting for the user)

Played: 3 gym careers of 115 years and 3 of 100 years without the screen, 54 weeks on the real screens (years 20 and 115), 5 careless careers of 15 years, 2 Legacy lives to the end (57 and 63). Tools: `stat115.js`, `stat116.js` (plays the World Gym Cup too), `an115.py`, `cu.py`, `cup115.js`.
1. BUG: a booked opponent can disappear (3 times in 15,600 weeks, all pro). If the fighter gets hurt in training that week, `injure` (engine.js:269, `fname(getF(f.fight.opp))`) throws and the week stops halfway. Seen once.
2. BUG: own league is #1 for about 100-130 weeks around year 30 and never again (top rival stays 1.3 to 1.5 times as big, both pass 1 billion followers). Story chapter 12 "Nobody Left" needs #1, so a gym that gets there late is stuck for good (1 career of 3 with the cup played).
3. Content ends: last chapter at year 37-44, 57 of 64 goals by year 30, 63 by about year 70, no new events after year 30.
4. Money: 1.1 to 1.9 billion at year 115 with only prestige to buy (6th at 6.4 billion).
5. Whole team rated 96-99 from about year 40, opponents 86, 73% wins, World Gym Cup won about 96% at year 115 when fresh (33% at year 20).
6. PPV: about 1.5 nights a year above 10M buys, highest 77M (real record is under 5M). Followers: 5 or 6 men of 100M+ per career, about 2% of fighter-years above 90M.
7. 82% of the pop-ups are the tape and the result of a fight, 2.7 pop-ups a week.
8. Legacy: 53 taps a year at 20-42, 14 to 19 after 43. Two lives shared 4 of about 58 events. Best rank #62 and #87.
9. Good: 0 errors in the first three careers, 3 ms a week, save size steady at 1.3 MB (0.65 MB packed), 2 of 5 careless careers went broke (years 3 and 5).

## v5.13 (147): titles never end a contract, wilder PPV, 101 million followers (2026-12-30)

- belts.js: a champion rated far above his league keeps belt and contract. Bigger leagues send offers instead (`goBig`, at most twice a year). A title won in the last fight of a deal adds two fights.
- engine.js `growUpdate`: a fighter with a belt or a contract no longer changes weight class by himself (that also took the belt away), unless he is two classes too heavy. News tells you when he has outgrown it.
- contracts.js: `ppvEst` uses real followers, league only x1 / 1.15 / 1.3 (was 1 / 1.6 / 2.2). Famous pros get on pay-per-view in any league. `ppvLuck`: 5% of nights below 0.2x, 5% above 2.9x, 1.5% at 3.5 to 6x, average 1.
- belts.js `stake()`: every fight a champion takes is on pay-per-view, in every league, bare knuckle and your own league too. Amateurs and semi-pros who fight every week sell fewer each time (`BUSY.part`).
- pools.js: semi-pro and amateur champions only meet the top 10 too (known opponents could be ranked anywhere).
- depth.js: `FANMAX` 101 million, then 0.6 to 2% lost a week until below 90 million (`f.fpk`). Below that no more weekly loss if he posts; `fanReach` now slows growth (`fanK`) instead of taking followers away.

## v5.12 (146): best until 35, stops at 45 (2026-12-30)

- engine.js `PRIME = 35`, `MAXAGE = 45`, `toStop(f)` = weeks left. `ageing()` starts at 36: speed, cardio, chin and power fall fastest, striking, wrestling, BJJ and defence at about a third of that, fight IQ stays. A man rated 85 at 35 is about 81 at 40 and 67 at 45.
- No more random retirement from 37. He stops at 45, or when his body is worn out (wear above 95, unchanged: about 50 fights with 9 knockout losses). Decisions warns from 44 with the weeks left.
- Released at 36 or older = he retires (Hall of Fame, may coach). An ex-fighter's level as a trainer is halfway between what he is now and his best years.
- Opponents, your own league, old rivals and Legacy follow the same ages.
- Open question for the user: should bodies recover so that more men reach 45?

## v5.11 (145): every fight a champion takes is a title defence (2026-12-29)

- belts.js: `held(f, p)` = the league whose belt is at stake, `stake()` sets title / defense / db on an offer or a booked fight (`db`: the belt comes from another league than the one that puts the fight on), `lose()` gives the belt to the man who won, `lg()` = the league whose belt is shown.
- Covers fights in other leagues, superfights, gym against gym, bare knuckle, late changes and your own league. Two champions of different leagues: "Champion v champion", both belts on the line.
- A superfight keeps its own purse (no doubling, no extra PPV for the title). Other defences pay double, as before.
- busy.js: the ten week rest between title fights is only for shots at somebody else's belt now.
- A man who beats a champion from outside the league joins it as the new champion.

## v5.10 (144): 13 new perks, balanced styles, loyal ex-fighter trainers (2026-12-29)

- Perks (depth.js `PERKS`, groups in `PERK_G`): 24 instead of 11. New: jab, liver, legs, brawl, chain, hips, guard, cage, skin, wind, fresh, late, crowd (effects in fight.js by `pk.<id>`; `own: 1` = never given to opponents). Old weak ones made stronger (Heavy Hands +10, Iron Lungs +14, Granite Chin +14, Killer Instinct, Counter Striker, Scrambler, Submission Hunter +80%, Ground & Pound). Each is worth roughly 1-5 points of win rate, Heart of a Champion 12 in title fights.
- Styles (fight.js): takedowns land more and cost less gas, control scores more, ground shots and submissions a little stronger, brawl plan costs less gas. Win rate per plan between equal men 44-51% (was 42-57%), per build 45-53% (was 41-60%).
- Trainers who fought for the gym (`isExF`, name ends in "(ex-fighter)") are never poached and never walk out over pay, and wait in the staff room (best three per job) until hired. "Step back" is free and he stays available.
- Offer cards: Negotiate fits its button (look.css).
- Meta measured on this version (equal men, 50% = even): full camp 63%, plus suggested plan 70%, plus Recover between rounds 74% (78% over five rounds). Balanced training gives most: +4.8 OVR in 40 weeks, single focuses +1 to +3.

## v5.09 (143): superfights always say PPV, rematches sell more (2026-12-29)

- Every superfight pays out as pay-per-view whatever happens to the booking (`fi.sf` in contracts.js), and its offer card shows the PPV tag.
- Rematches: `metN(f, o)` counts earlier fights from his history, `metMul` gives 1.4x buys for the second fight, 1.6x for the third, 1.2x after that. Rematches get on pay-per-view 30 points more often and always carry the Rematch label (before: only against a marked rival).

## v5.08 (142): bigger superfights, 50 million followers (2026-12-29)

- Superfights (superfight.js): purse about 3-4x as big (now 2-6x a title fight, was less than one), more with followers, and 1.75x the usual pay-per-view share (`SF.PPV`). The card says what the gym gets if he wins (`SF.gym`). Average for the gym in years 21-30: 2.1M (was 0.6M).
- Followers (depth.js, social.js): the brake at 1M is gone. `fanReach(f)` sets how big an account can get from pro wins, belts, defences and superfight wins (he can reach about twice that), half for fighters who do not post. From 100,000 followers posts and viral posts grow with the account. 50M+ in 4 of 8 thirty-year careers that posted every week, usually after 8-13 pro years; best account was 3-5M before.
- `fanV(n)`: followers above 2M are worth less and less in merch, wages, pay-per-view, sponsors and events. Gym money at year 30: 110M (was 104M).
- Meta measured (scratch script, equal fighters, 50% = no edge): hard camp + sparring + scouting + US camp 64%, with the suggested plan 71%, and resting between rounds 76% (80% over five rounds). Standing plan 57%, wrestling/submission plans 42%, brawl 44%, "go for broke" 35%. Wrestling and pressure are weak: asked the user whether to balance it.

## v5.07 (141): the prestige training bonus can be felt (2026-12-29)

- The 5% was applied, but fighters near their limit hardly gain anything, so it was lost: +0.02 to +0.19 rating points in two years. `prestLift()` in engine.js now also lets every fighter grow 2 points past his limit per prestige (`canReach`, max 99): +0.10 to +0.89 at Prestige 1, about double growth for veterans at Prestige 3. Counts for prestiges bought earlier too. Card, question and banner say so. Wins in years 31-50: 76-79% (was 72-78%).
- The user wants only what he asks for here: no extra prestige rewards.

## v5.06 (140): find a league, social on the main screen, nobody leaves without a word (2026-12-29)

- **`js/findleague.js`** (new, after deals.js): "Find a league" on Offers, Rankings and the fighter page. Lists every league with belt, rating range, pay, champion and the chance they say yes. Pros choose 2-6 fights and their price / +15 / +30 / +50% (yes, halfway or no; ask again after 4 weeks, `f._lgn`). Amateurs and semi-pros ask for a place on the next show. Other leagues talk to a contracted man from his last fight; his own league when 2 fights or less are left. Attributes are `data-fl*` (`data-lg*` belongs to league.js).
- **Social:** pink Post button under the fighter's name on the main screen (`SOC.btn`, `SOC.quick`), Social in the bottom bar and the side menu (red number: fights within 3 weeks and not posted), Social tab on the fighter page (`SOC.pane`). A post no longer lowers hype that is above 100.
- **`js/farewell.js`** (new): every fighter who leaves on his own gets a pop-up (`G.events` type `bye`, one a week, shared), and is listed under "Left the gym" on Fighters (`G.bye`, 24). `f._bye` = reason, set before `releaseFighter`. Decisions warns at 37 or body 12% and below. With a fight booked he has it first and retires afterwards (`f.lastOne`).
- Bottom bar: 8 buttons, icons only on very wide screens. Offers screen is called "Offers".

## Review of v5.05 after 50 years (2026-12-29): findings, nothing changed yet (waiting for the user)

Played: 7 gym careers of 50 years without the screen (0 errors, none went broke), 137 weeks on the real screens (years 1, 10, 20, 50), 3 Legacy lives by tapping to age 55-63 plus 3 to 45. Tools: `stat50.js`, `an.py`, `play12.js` (weeks = absolute target), `life50.js`.
1. Gym mode runs out: 40-44 of 64 goals by year 20, only 57-58 at year 50; own league #2 by year 25; cash 150-740M at year 50 with only prestige to spend it on. No career ends, not even the careless ones.
2. Fight tape + result are half of all pop-ups; about 30 taps a week, the same in year 50 as in year 10.
3. From year 11 own pros are about 6 points better than their opponents and win 70-78%.
4. Legacy: after retiring at about 43 a year drops from about 50 taps to about 15. One story event a year.
5. Legacy: "You can turn professional" at 18 is only a log line and a row in Fight; the first test bot stayed amateur to 45.
6. Legacy ranks: a player who always takes the easiest man needs 76% wins just to stand still (loss x1.6, win x.86): 36-11 was #224.
7. Good: 45-59 events per life, only 2-10 shared between two lives.

## v5.05 (139): contracts end, change weight class

- **Bug (gym mode):** a champion's league deal renewed itself for three more fights every time, and deals had no end date. `js/deals.js` now: `promo.end` (weeks), a champion gets an offer (`keep:1`, 7 weeks, plus up to two from bigger leagues); no signature = belt and contract gone. No fight offers on a deal that is up.
- **Weight class (gym):** button on the profile Overview, `DEALS.move()`; also used by the Plan tab select. Not with a fight booked, a champion gives up the belt, `BELT.sync` moves him to the new list.
- **Legacy:** contracts also end after 3 years (`L.org.a`); weight class page (`wcl`, one below to three above `L.wcb`, once a year, ranking drops, title given up).

## v5.04 (138): Legacy, completely new (user 2026-12-27: "Hugely revamp legacy")

What was weak (played at 780x360): flat web look with emojis, none of the Fight Night look; the depth sat in lists behind lists; a life was tapping "Age +1"; fights were a card with two thumbnails and eleven small buttons.

What it is now (same idea as the gym mode home, which the user drew himself):
1. **You are always on the left** (cut-out portrait with rim light, yellow age tile, stats), **the right side is the stage**: year, event and result all happen there, one thing at a time. Nothing is stacked on top of anything.
2. **Real places behind everything**: `img/life/*.jpg` (30) and `img/life/t/*.jpg` (thumbs), cut from Poly Haven panoramas (CC0). `LK.where()` picks the place from age, tab, card and words in the text.
3. **No more "Age +1"**: about 100 ways to spend a year in `js/lifemode_year.js`, four are offered (`YR.opts()`, saved, so a reload does not reroll), some rare gold ones. Tapping one plays a short "year moment" (`card yr`) that goes on by itself.
4. **Every year has a colour**: the seven paths of the cards (`LIFE_CARDS.P`), `YR.path(id)`, stored in `L.yh[age]`. The mark bar on top, the chapter end, the cards page and the life summary show it. `ERA.deal()` offers cards that fit how you lived.
5. **Fights in the cage** (`js/arena.js`): both men walk in, big tactic buttons with Good/Even/Risky, "Let it play out". Then the **verdict**: judge scores one by one, winner in colour, loser grey (`LK.verdict`).
6. **Start**: continue, or pick 1 of 3 births. **End**: the road of the whole life, records, one card for the family.
Rules that stay: realistic, hard, no gambling, no guilt timers, few pop-ups, no portrait behind text, nothing sexual, children are cartoons, mild.
Files: `js/lifemode_look.js` (hero, stage, tiles, cage, verdict, births), `js/lifemode_year.js`, `css/legacy.css` (replaces lifemode.css and lifemode2.css; all sizes for a screen 412 high, `#lfw` is scaled). Class names must not be shared with gym mode (`.lgo` and `.cb` were, now `.lcont` and `.lfhp`).
`js/bust.js`: aged and marked faces now work on the cut-out portrait (`lived()`).
Balance (500 lives, keen player): title in 10 to 12% of lives when he always picks gym years, 9 to 10% with random years.
Test tools (scratchpad): `lgall.js` random taps and one picture per kind of card, `pro.js` a pro fight from contract to verdict, `walk.js` a life with sensible taps, `rarec.js` forces rare cards, `lifesim2.js` balance, `lifeheir3.js` heirs.

## v5.03 (137): watch mode, cleaned up after filming real fights

Asked for: "Show me watch mode". Filmed real fights in the real game, sent the film, fixed what it showed.

- **Decisions:** both men stay in the cage above the card (`#fs.wf.asking #arena`); before, the cage went dark.
- **One clock, honest numbers:** every fight event carries its own copy of the totals (`tt`, only with `opt.snap`) and the method (`mt`); the top bar follows the event at once (`bcSync`). The clock stops at the finish instead of jumping to 0:00.
- **Words that were wrong:** "You lose the round" for a decision that only costs points; KNOCKOUT! over a TKO; hooks in a full mount; "edges" for a 10-8; lines without a verb. Odds on the tape are a chance in % now.
- **Analyst lines** only live in his bar, so the newest fight line is always the big one. Long lines get two rows. Position label sits top right, the KO stamp below the faces.
- **Champions who outgrow their league** leave the week after the win (`f.gb`, `BELT` week), not in the middle of the result: the defence count was reset to 1 and the result said "Champion → #10".
- **Beaten champions** drop to #3 or #4 (before: below the man who beat him, #6 to #13). The ranking line on the result only compares inside one league; if the deal is over it says so.
- Checked: 8 staged screens at 780x360, 640x360, 740x340, 915x412; about 2,000 random taps on five saves; `t39.js` prints `[]`; package files identical.

## v5.02 (136): the 30-year review fixed
User: "Fix all of them" (2026-12-27), after "Play 30 years and review". All ten points of the review below are done.
- **Harder late game**: champions who outgrow a league move up (`belts.js` `goBig`), rivals can score several times a week and more is expected of a big gym (`hook.js`), famous fighters want real wages once the gym is rich (`contracts.js` `demand`), fines grow with the bank (`story.js`).
- **Merch** (`org.js`): `n * .0012 + min(old, k ^ .84 * 420)`, k = followers / 10,000. Year 30: 16% of income, was 75%.
- **World Gym Cup** (`worldcup.js`, `worldcup.css`, state `G.wc`): every year in week 40, eight gyms, three rounds, three fights each. From reputation 90 with three pros. `BASE` 84, `TOP` 11, +.42 a year, +1.2 for every cup won. Won about 1 time in 3 late, 1 in 8 early.
- **All-time table** (`alltime.js`, `G.atg`): career points against 12 invented gyms. Chapters 13 to 16 and seven more goals (`late.js`). A 30-year career ends around place 6.
- **Own league with risk** (`league.js`): two dearer venues, purses x1.45, TV deals end, rivals grow back. About 1 show in 8 loses money.
- **Less repetition** (`variety.js`): 23 free days, 22 press questions with memory, corner lines never twice in a fight, more junior stories with choices (`youth.js`).
- **Called-off fights** (`calledoff.js`): a Decision with three answers. Big fights always, others at most every 10 weeks. No answer: the fight stays off.
- **Ranks fit records** (`ranks.js`): `rkOnce()` repairs old saves once (`G.rkv` 2). Fit between rank and record in new careers .87 to .94 (`rkfit.js`).
- **Watch mode** (`arena.js`): both portraits in the cage. Distance, clinch, who is on top, hits, knockdowns, hurt and tired. `ARENA.on(e, m)` gets every fight event. The panel no longer repeats health and gas.
- **Weekly number** (`weekly.js`): steady money plus the 8-week average of purses, one-off money left out. Reputation never above 100.
- **First screen**: the six hopefuls show the rating they really start with (`liftPicks` in `pacing.js`); the old card said 23 and the fighter was 42 a moment later.
- **Fewer offers late**: famous fighters get a sponsor call at most every 16 weeks, for longer and better deals (`depth.js`).
- **Speed**: `oneSave(fn)` in `engine.js` turns all saves inside `fn` into one. Advance on a slowed-down phone 970 ms before, 200 ms now.
- Look: junior result screen was squashed by a class name clash (`.ye`), toasts no longer cover the title of any window (`toastAt()`), long names and records fit, icons match the mood of the text.
- Measured: careful play 0 of 4 broke in 30 years, first million in year 8 to 12, about half the seasons won, year 30 with 50M to 140M (v5.01: 318M). Careless play goes broke as often as before (12 of 24 against 11 of 24 in four years).
- Tools (scratchpad): `cupx.js` (cup by assistant, cross, restart), `mk38.js` and `mknew.js` (make saves), `ofr.js` (what waits in Offers), `prof.js` and `prw.js` (where the time of a week goes).

## Review of v5.01 after 30 years (2026-12-27): findings, all fixed in v5.02

Played: 20 careers of 30 years without the screen (4 went broke in years 2-5; 15 more careers for single questions), about 900 weeks on the real screens (years 1-7, 12-13, 18-19, 24-25, 30), a few weeks by hand. No game errors. Tested on a copy only.

1. **Years 12-30 too easy.** Own pros average 90, their opponents 81; title fights 93 v 80. 80-86% of fights won, 80-100% of seasons won from year 14. Cause: challengers come from the whole top 10 and the world ladder tops out at 90 (`RCURVE` in `ranks.js`). Tested: lifting the top 6 of every ladder to the level of the player's best four brings seasons won down to about half; years 1-8 stay the same.
2. **Merch runs away.** `fanMerch` in `org.js` grows with followers to the power 1.5: 2% of income in year 3, 54% in year 11, 75% in year 30 (about 155M a year). Wages are under 1% from year 17. Tested: `min(old, (n / 10000) ^ .8 * 420)` cuts the cash of year 30 from 318M to 131M (together with point 1).
3. **Nothing new after about year 22:** league number 1 in years 21-25, goals 48 of 53, reputation stuck at 100 from years 4-7. The goal "2,500 club wins" needs about 45 years.
4. **League without risk:** the screen picks the best venue and price itself. 5 of about 400 shows lost money.
5. **Repeats:** gym night, free day, press conference and junior bouts are a third of all pop-ups. The corner has one line per situation (`keep.js` `txt:`), so the same words come back in the next round.
6. **Called-off fights are only in the news list** (5 a year at first, 11-13 a year from year 3). Needs a row in Decisions.
7. **Amateur and semi-pro ranks do not fit the records:** half of the higher-ranked opponents have a losing record and a worse one than the player's man (13-7 is #122, 2-5 is #94). Pros are fine.
8. New look: messages cover the title of the next pop-up; a record with a draw (58-2-1) wraps over the stats on home; three tags run under the stats panel; "CHAMPIONSHIP/S" breaks in the contract offer.
9. Small: 20% of free agents show a potential below today's rating (`scoutPot`); the gym size card does not say how many members and how much rent; home shows a one-off prize as "a week"; "suffered a bruised ribs"; "+6 experience. . Season plan"; sad face next to good news; reputation can read 100.8; sponsor meeting pays 3,600 in year 12.
10. Watch mode shows an empty cage, only text tells the fight.

## v5.01 (135): the gym mode in the Fight Night look
User picked sample B (2026-12-27): "Can make it like this". Samples stay in `design/looks/`. Rejected before: dark cards with silhouettes (v4.66), flat broadcast and light poster looks (v4.78). What works for this user: real places, real faces, bold colour, the layout of their own mock-up, no text on portraits, no 3D figures.
- **`css/look.css` is loaded last and holds the look** (red against blue, yellow main buttons, navy panels, slanted buttons, fonts Kanit and Roboto Condensed in `css/fonts/`). `js/look.js` sets `--z`: home, top bar, side menu, panel and Advance are drawn for a screen 412 px high and scaled; pop-ups and fights are not. The old colours and emboss effects in the other style sheets were removed once, do not run that again.
- **Portraits**: all 780 sharpened (Real-ESRGAN) and cut out (BiRefNet), `img/f/<n>.webp`, 384 px, 10.5 MB. `bust.js` draws them with `o.cut` and `o.rim`, keeps the last hundred in memory and falls back to `img/faces.jpg`. `img/faces_old.jpg` is for Legacy only.
- **Icons**: `HQ.icon(emoji)` and `deco()` in `hq.js` turn every emoji in the gym mode into one of our own line icons. New emoji: add it to `EMI`, otherwise it is dropped.
- **Redrawn**: home, offers as posters, signing and scouting cards, "Negotiate a fight" list with faces, tale of the tape, key moments, watch mode with corner and scorecards, result page, week and year reports, junior events, gym night, own league, tutorial, start menu, all pop-ups. Belts are pictures (`beltImg(p)`, `img/belt1..5.webp`).
- **Legacy (`#lfm`) keeps its old look on purpose.** `lcss.js` compares the styles of every Legacy element with an older version. Rules without a parent in `look.css` must not hit `[data-lf]`.
- Still to do in this look: Legacy mode, store pictures.
- Still waiting for a yes from the user: "One Loss" mode, Google review box, report button, faster first fight, new store pictures and text.

## v5.00 (134): both reviews fixed, and a late game
User: "Fix all of them" (2026-12-27), after the 25-year review of v4.99 and the "rate it" review.
- **Saves**: compact format (`savepack.js`), squeezed backups, warning box when a career cannot be stored (`savexfer.js` saveWarn).
- **Belts** (`belts.js`): one rule for every league, a champion always holds his belt, old belts stay as former titles (`f.oldB`, profile > Career), no third title shot in a row at the same champion, stars ask for a fifth of what they earn (`starpay.js`).
- **Juniors**: grow with their body, high ceilings harder to raise. Beginners improve faster in the first months.
- **Legacy**: no dead relatives in stories (`here()`), more decisions at 12 to 17, a coach who finds a fight, one win chance everywhere.
- **Late game**: own fight league (`league.js`, `league.css`, state `G.lg`, opens with 90 reputation and 750k, number 1 about year 19 to 23), chapters 7 to 12, 27 more goals with progress bars, training rooms to level 8 (1M, 5M, 20M; `fc.top`, `facEf`), a permanent bonus with every prestige (`late.js`, `G.bq` 'pg'). "Host a fight night" has a fixed price and asks first.
- **Small phones**: contract window fits and its sliders follow the finger, plan tab and records no longer cut, show report in three columns.
- Checks: `late5.js` (13 more years on three careers), `lgsim.js` (league money), `lgown.js` (own fighter as headliner), `skp.js`, `mk5.js` (random taps, finds windows whose buttons are out of view), `drg.js` (slider drag), `prs.js` (how often each story asks).

## v4.99 (133): social media, bigger pay-per-views, gym prestige
- **Social** (`social.js`, `SOC`, sheet `social`, opened from Fighters, the profile and a Home row): one post a week per fighter of 16 or over. Clip, photo or fight talk. Hype x3 in fight week down to x.25 with nothing booked, at most 20 from posts per camp (`f.smh`), 70% of it gone after the fight. Viral 1% / 4% / 8% (under 10k / under 50k / from 50k).
- Followers are `f.fans`. `f.smr` is the share won by posting: it hardly counts for merch and sponsors, otherwise posting makes the gym rich by year 6. Above 1M followers a growing part drifts off each week.
- **PPV:** `ppvEst()` now returns buys (from followers, league, hype), times `PPV_PRICE`, times the fighter's `PPV_SHARE`, times the gym's cut. Big title fights use the same sum. A viral post in the last 8 weeks sells 25% more.
- **Prestige** (`branches.js`, `G.pg`): £100M, doubling each time, +5% training each (`prestMul()`). `G.prest` is the older automatic bonus, now called Elite.
- Measured: first 10 years the same as v4.98 (10-year survival 62 to 75% against 70%), first £100M around year 20 to 22.

## v4.98 (132): "and still champion"
- Title defences no longer say NEW CHAMPION. `setDef(f)` (ranks.js) settles whether a title fight is a defence before the fight and keeps it in `f.wasDef`; `beltTxt(f, w)` gives AND NEW / AND STILL for every result screen.

## v4.97 (131): pop-ups that stayed invisible, weekly circuit fights, fight IQ, superfights
- **Invisible pop-ups:** entry animations started at opacity 0 and could get stuck there on a phone. No entry keyframe starts invisible any more (only `cfl`, the floating cash, does). Rule for new animations: the first frame must be readable. Test: freeze animations over CDP and take screenshots.
- **Key moments:** the feed, stats and skip button hide while a question is open (`#fs.asking`).
- **Offers:** tags sit in `.otags` on their own line, "4w left" is top right, one column below 880 px.
- **Circuit** (`busy.js`, `circuit(f)` = amateur or semi-pro): fights in 1 to 3 weeks, rest 1 week, shorter suspensions, cheaper entry, "Fight again next week" on the result. Rewards count per week of waiting (`part(f)`), a belt is on the line at most once in 10 weeks, promotion needs 6 wins (`w3`: 3 for careers already under way).
- **Fight IQ:** every fight teaches, a loss a bit more, shown on the result.
- **PPV** (`ppvLuck()`): usually near the estimate, 9% flops, 9% hits, real buy numbers. Average about 1.
- **Superfights** (`superfight.js`): professionals, no belt at stake, always PPV, one in 22 weeks at most. Rivals first, then champions of other leagues or the next division. Button in Offers when he has a rival.
- Measured (10-year bot): gyms alive after 10 years 48% -> 65%, belts per career 7 -> 11, first pro at about the same week. Slightly easier than v4.96.

## v4.96 (130): far fewer pop-ups in both modes
Setting `mmaPop` has three levels: `''` a few (default), `'1'` all (as before v4.93), `'2'` only fights. Settings > Pop-ups, or "Stop these opening by themselves" on a story that opened by itself. An older value is reset once (`mmaPopV` = 2).
- **Manager** (`inbox.js`): a story opens by itself at most once in `GAP` = 5 weeks and never next to a fight; the rest waits in Decisions. A press day before a title or PPV fight always opens; an ordinary one answers itself and is logged in News. Small banners, achievement and "Skipped" messages no longer appear (News / Trophies).
- **Legacy** (`lifemode.js`): a plain result is shown in place (`last`, `nowH()`, `.lf-now`) in the story, in the open panel or on the person's card; only big news gets its own pop-up (`LOUD`). `ageUp()` fills a year up to `room` 0/1/2 (24/58/18%); a big moment is the whole year. The weigh-in only opens when somebody misses weight or for a title. Fewer interviews, press days and suspicious clues.
- Measured: Legacy 5.4 -> 1.8 cards a year without fights; manager stories 0.33 -> 0.19 a week, small messages 0.6 -> 0.08 a week. World title rate about the same (average 9% -> 10%, skilled 12% -> 14%, within noise).
- New career: "Start career" is always in sight (first empty slot). Decline no longer looks like Accept.

## v4.95 (129): Legacy chapters and album, raising juniors, year report
User: "make legacy better, more addictive, more depth", "if you create a fighter from the age of 12 they have a better chance of being a better fighter, higher potential, more loyal, learn like 2% quicker", "add a end of year report for manager mode". Good design only: no guilt timers, no gambling.

Legacy (new files, loaded before lifemode.js)
- `js/lifemode_era.js` (`LIFE_CARDS`, `LIFE_ERA`): ten chapters (end at 12, 18, 25, 32, 39, 48, 58, 68, 78), stars for goals done, pick 1 of 3 life cards (42, with sets), three stars = one epic. Album (`mmaLifeAlb`, 156 entries, 8 pages), answers tried (`mmaLifeAns`, "new" label on choices not taken yet), family records (`mmaLifeRec`), family tree page, sign on the Age button (`!` something is due next year, a star when a chapter ends). At death one card goes to the family (`L.pass`).
- `js/lifemode_hands.js`: moments played by hand in fights (finish, submission, escape, survive), always with "Do it for me"; pad work; daily habits. `LF_HARD` 4.2: an average player wins a world title in about 10% of lives, a skilled one in about 20%.
- `js/lifemode_rare.js`: 36 rare moments and 28 later-life stories. `js/folkart.js` + `js/lifemode_pics.js`: drawn portraits for family, friends and strangers, a face or icon on every event card. `img/faces_old.jpg` + `js/bust.js`: fighters' faces age and carry marks.
- Any new card type must be added to `LEGACY_MODE.sim` and to the skip loop in `begin`.
- Fixed: with a life in progress, "Today's life", "Challenges" and "Family perks" opened that life (`menu()` now uses `peek()`).

Raising juniors: `js/juniors.js` (`window.JUN`), after youth.js
- Start at 12/13/14/15: learns 2/1.5/1/0.5% faster for life (`f.lrn`), bond 85/78/71/64, better ceilings, better odds of a special talent and of a Loyal personality, `f.home` = starting age. Measured, first fighter: five-star talent 29/22/15/8% against 1% for an 18-year-old.
- Every birthday puts `jplan` in the box: five plans (craft, play, hard, comp, book). School (`f.jr.sch`, under 20 = kept at home), mentor (`f.jr.men`), a rival from the finals (`f.jr.rv`) who comes back as an adult (story `y_back`), potential shown as a range that closes in (`JUN.stars`), one of three gifts at 16 (`sixteen`), bonus when a home-grown fighter wins a belt.

Year report: `js/yearbook.js` (`window.YEAR`) + `css/yearbook.css`, after keep.js
- `G.yb` collects money by kind, fights and starting ratings. When week 52 is over it gives out the awards, closes the year and opens one page: profit, money in and out, wins and losses, growth per fighter, awards, advice, a mark out of 10 (about 5 = ordinary, never above 6.9 with a loss). The last ten stay readable in Finances. It replaces the "Year awards" row.

Difficulty checked with hum.js, gyms still open after 5 years: with a junior from week 1 47% (v4.94: 47%, 262 and 210 careers), without one 51% (v4.94: 53 to 57%).

## v4.94 (128): press days and one story a week open again
User missed press conferences and random events. `INBOX.take` leaves at most one story a week in `G.events` (flag `pop`, `G.popT`): press first, a random event only in a week without a fight. `INBOX.auto` opens it with the Later cross. Everything else as in v4.93.

## v4.93 (127): few pop-ups, juniors with cartoon portraits
User: "there was alot of pop ups and it was just annoying", "create a youth fighter from the age of 12", "cartoon versions for the youths, then switch profiles to adults when 16".

Pop-ups: `js/inbox.js` (`window.INBOX`) + `css/inbox.css`, loaded after keep.js
- Only these open by themselves: a fight and its result, the belt perk pick, the last stand, game over.
- `showEvents` calls `INBOX.take()`: everything else moves from `G.events` to `G.box` (`{id, e, t, x}`, x = last week to answer) and shows as rows in Decisions (`HQ.urgent`, full list on the News screen via `HQ.listH`). `INBOX.open` puts the event back in `G.events[0]` and calls `UIH.event`. Every one has a Later button; Android back does the same.
- New code that pushes to `G.events` must check `evHas(fn)` (story.js), not `G.events.some`, or it repeats every week.
- No answer: `DEF` in inbox.js holds the plain answer for problems; offers lapse. Runs at the start of `advanceWeek`.
- Weekly report is off by default (`mmaHQwk`), "Stories open by themselves" (`mmaPop`) brings the old way back. Both in Settings.
- Training is automatic: `autoTrain()` in career.js (rests at fatigue 70, or 40 in fight week). TRAIN and REST still do it by hand.
- Several fights in a week: "All N" on the fight card gives every result on one screen (`quickAll`).

Juniors: `js/youth.js` (`window.YOUTH`, loaded BEFORE ui.js, the title screen can already draw a junior) and `js/kidart.js` (`window.KID`)
- Creator from 12. At the start the picker stays open for an adult (or "start with just him"). Later one a year from Scouting, £1,000 plus £500 each time, up to £5,000. Later ones are normal kids (potential about 60-82), the first one is special like every created fighter.
- Under 16 `drawBust` draws a cartoon with the same skin and hair as the adult photo that follows. From 16 the photo, picked from `YOUNG` (clean-shaven faces) in bust.js. Legacy uses the same drawing for ages 5 to 15.
- Junior events `jr`, `jk`, `jm` (three bouts, one visible trait per rival, one plan that suits it). `f.jr` = {g, s, b, w, l}. Left alone they run by themselves.
- Six junior stories (`y_*`, flag `youth: 1`; adult stories never pick juniors).

Tests: `ib.js` (every story as a row, opened and left alone), `yt.js`, `mk.js`, `play11.js` (real taps, counts pop-ups that open by themselves).
Results
- Pop-ups that open by themselves, per week, real taps: v4.92 3.6 to 3.9; v4.93 0.2 to 1.2 (ten careers of 40 to 225 weeks, five phone sizes). What is left is almost all fights and results. About 1.7 small notes and 0.4 banners a week.
- Difficulty (`hum.js`): v4.93 278 careers, 57% of gyms open after 5 years, 55% after 10, 8.5 titles. v4.92 351 careers, 62%, 58%, 8.9. Same within the noise of the test.
- Fighter page: the facts strip and the height line no longer cut on 740 px phones.

## v4.92 (126): honest opponents, key moments, belt wall
Found by playing careers with real taps (v4.91: closed in weeks 93, 98 and 192, no belts).

Fixed
- Title and contracted opponents were secretly boosted (a 61-rated champion became 86-89). `js/ranks.js`: `seedOpp`, `crownOpp`, `pChamp`; `champFix` repairs old saves once (`G.chv`).
- Leagues got weaker every year. `leagueWeek` holds the standard; a champion stands 3 above the top of his league (`lgAt`).
- TRAIN ALL row on the home screen did nothing. Chapter card shown twice. "Dynasty complete" chip did nothing.
- Decisions and Squad panels were empty on phones 381-400 px high (854x384, 873x393). Bank line overlapped, names, buttons and calendar labels were cut at 740 px. Test: `home3.js`.
- App killed half-way through a week: `resume()` in ui.js goes straight back to the fight, event, belt pick or last stand.
- Tips and the welcome opened over open sheets (guide.js). At most two toasts on screen, the rest queue.
- Sponsor meeting in "Plan the week" paid up to £31,000; now `sponV()` in loop.js. Knockout punches count as knockdowns.

New: `js/keep.js` (`window.KEEP`) + `css/keep.css`, loaded after manage.js
- Key moments: 18 kinds in `KM`, engine hook `m.km()` in fight.js, `find/answer/ask/play`. Third button on the fight card, and they also stop a watched fight (`mmaKM`). Careful answers add 3-5 points of win chance, random ones about 1-3, the riskiest about 0 but more finishes (`km.js`, `km2.js`).
- Belt wall: nine belts, 14 perks (`G.bw`, `G.bk`, `G.bq`). Shown in Trophies.
- Last stand: `G.ls`. The bank's first closure offers one fight for the gym. Place for a rewarded ad later.
- First fight in week 3 with a beatable opponent. Daily bout on the title screen (`mmaDaily`, founder points, nothing lost by missing it).
- Money floats off the cash box, vibration (`mmaVib`, VIBRATE permission in the manifest), title-shot progress on offers and the fight card.

Balance (`hum.js`, a normal player who also plans his weeks; share of gyms still open)
| | 5 years | 10 years | win rate | titles per career |
|---|---|---|---|---|
| v4.91 (124 careers) | 59% | 48% | .65 | 2.6 |
| v4.92 (135 careers) | 55% | 50% | .65 | 7.5 |

Levers: league ranges in data.js, `F.bills` in engine.js, chapter cash in saga.js, `sponV()` in loop.js, milestone cash in depth.js.

Played with real taps (`play10.js`, `long.sh`): two careers of 10 full years without an error, 202-87-5 with 6 titles (740x360) and 221-112-7 with 10 titles (873x393, saved once by the last stand).
