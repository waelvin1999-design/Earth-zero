# MMA Manager — Persistent Development Plan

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
- Branch `claude/optimistic-heisenberg-l06mqx`.

## Test harness (Playwright, swiftshader; scripts in session scratchpad — recreate if lost)
t39 load-errors · t21/t36 screen sheets · t25/t34 fight renders · t31 new career/creator · t33 80-week monkey · t38 walkouts · node vm sims: sim.js, fd.js/fd2.js (fight distributions), big.js (60-fighter stress).

## Baseline scores (pre-v3, evidence: v2.3 screenshots, sims, code audit) /100
Visual 55 · Menu 50 · Fighter models 48 · Animation 42 · Management depth 64 · Fight realism 58 · UX 55 · Performance 60 · Replayability 62

## v2.4 / v3 workstreams (status)
| # | Stream | Owner files | Status |
|---|---|---|---|
| 1 | Venue detail | r3d.js | in progress |
| 2 | Fighter skin/hair/tattoo polish | hk.js | in progress |
| 3 | Gear (walkout wear, corner, ref) | hk2.js | in progress |
| 4 | Jolt ragdoll KOs | phys.js, js/vendor/jolt | in progress |
| 5 | IK feet/strike reach | ik.js | in progress |
| 6 | Compression (meshopt) | assets.js, vendor | in progress |
| 7 | SFX | sfx.js | in progress |
| 8 | Impact FX/decals/slow-mo | fx.js | in progress |
| 9 | UI polish/design system | ui.js, css/polish.css | in progress |
| 10 | Hero fighter (Blender model/rig, skin maps, gear, engine) | art_src/hero, assets/hero, hero.js | in progress — needs user approval before roster rollout |
| 11 | Fight sim realism + judging | fight.js, moves.js | started v3 |
| 12 | Fighter life (ambitions, relationships, nutrition, weight cut, recovery, history) | story.js, depth.js, fighterlife.js | started v3 |
| 13 | Organisation depth (coaches, scouting, contracts, finances, rival gyms, decades balance) | engine.js, career.js, legacy.js, world.js, data.js, org.js | started v3 |
| 14 | HQ dashboard, calendar, week-advance, main menu + save cards | hq.js, css/hq.css | started v3 |
| 15 | Fighter profile screen (3D preview, graphs) | profile.js, css/profile.css | started v3 |
| 16 | Living gym + cinematic menu scene | gym3d.js, menu3d.js | started v3 |
| 17 | Fight night broadcast (tale of tape, commentary, stats, replays, scorecards) | broadcast.js, css/broadcast.css | started v3 |
| 18 | Performance (adaptive quality, leak tests) | perf.js | started v3 |

New modules are built standalone with documented wiring snippets; the lead integrates into r3d.js/ui.js/index.html after owners finish, then runs full regression (t39, monkey, sims, decade sim) before building.

## Integration checklist (lead)
1. node --check all js · 2. wire modules (script tags + r3d/ui hooks) · 3. t39 [] · 4. t33 monkey + decade sim 0 errors · 5. fight distribution sims · 6. screenshots of all screens · 7. version bump, build, commit, push, send.

## Log
- v2.3 0c6f11c: ring walks, music, crash fix.
- WIP 1855750: partial detail passes (agents hit usage limit, resumed).
