# Earth Zero

A persistent AI civilization simulation with five founding adults: **Ari, Morgan, River, Ash, and Sage**. Each keeps their own personality, memories, relationships, knowledge and conversations. Gemini chooses their actions and replies; the server validates and applies world changes. There are no assigned professions, preset economies, or required invention sequences.

## Run

Node.js 20+. Run `npm install` first. The optional Neon database backend uses the pinned official serverless driver:

```sh
GEMINI_API_KEY=your_server_side_key npm start
```

Open `http://localhost:3000`. `npm start` does **not** read `.env` automatically; set environment variables in your shell or hosting dashboard. On a recent Node version you can also use `node --env-file=.env server.js`.

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Required for genuine AI conversations and autonomous decisions. Keep it server-side. |
| `GEMINI_MODEL` | Optional; defaults to `gemini-3.8-flash`. A leading `models/` is accepted. |
| `GEMINI_FALLBACK_MODELS` | Optional comma-separated models available to the same Google project, tried after model/quota/provider failures. No extra keys or paid resources are created. |
| `AI_BACKGROUND_DAILY_LIMIT` | Background planning/replies per UTC day, default 20. Human chats and manually started conversations have priority. Persists with the world. |
| `LOCAL_AUTONOMY` | Default enabled; set `false` to disable local physical planning. |
| `DATA_FILE` | Absolute path to the world JSON file on persistent storage. Defaults to `earth-zero-data.json` beside `server.js`. Keep your existing path if you already have data. |
| `DATA_DIR` | Optional directory for `earth-zero-data.json` when `DATA_FILE` is unset. |
| `PORT` | HTTP port, default 3000. Render sets this itself. |
| `DATABASE_URL` | Optional Neon Postgres connection string. When set, the database is authoritative; startup never silently falls back to an empty local world. Keep this credential server-side. |
| `WORLD_ID` | Optional database world key, default `earth-zero`. Keep it stable across redeploys. |
| `AUTONOMY_INTERVAL_SECONDS` | Global decision interval, default 5 seconds, minimum 5 and maximum 3600. Set 60 or more to conserve free Gemini quota. |
| `WORK_INTERVAL_SECONDS` | Physical work step interval, default 2 seconds, bounded 1–60. Lower is faster and busier. |
| `CLIMATE` | Default enabled; set `false` to turn off seasons and weather effects on survival and harvests. |

The old README described `AI_API_KEY`, `AI_BASE_URL`, and `AI_MODEL`. Those are **not used** by this Gemini integration. Set `GEMINI_API_KEY` and optionally `GEMINI_MODEL` instead. `.env.example` contains names and example paths, never a real key.

Google currently lists [`gemini-3.8-flash`](https://aistudio.google.com/docs/models/gemini-3.8-flash) as a stable text model with structured output support (checked November 4, 2026). Availability and quota still depend on your project. The application verifies actual JSON generations, including startup decisions; having an environment variable alone never means “Connected.” Only explicitly configured `GEMINI_FALLBACK_MODELS` are attempted after quota/model/provider failures, with the actual verified model shown in status. No scripted reply impersonates Gemini.

## The living map and interface

The page is a full-screen game view: the map fills the screen and a tabbed sidebar holds **People**, **Talk**, **Chronicle**, **Powers** (hidden god mode) and **World** (save, backup, rules and legend). On phones the map sits on top and the tabs follow below.

- **Detailed terrain.** Hill-shaded, height-stepped tiles with pine and broadleaf forests, berry bushes, flowers, boulders, ore veins, clay pools, beaches, coastal foam, shallow and deep water and snowy peaks. The ground is painted to an off-screen buffer and only repainted when the camera moves far or the world visibly changes, so animation stays smooth.
- **People are people.** Each person is a small figure with their own skin, hair and clothing. They walk tile to tile and visibly chop wood, mine, pick berries, fetch water, eat, sleep (with a campfire if they have no home), talk with speech bubbles, tinker, build with a hammer, fight, trade and care for children. Hunger, thirst, exhaustion and injury show as icons above them. Graves mark the dead.
- **Follow anyone.** Tap a person on the map or in the list to open their card and follow them with the camera. A minimap shows everyone; tap it to jump.
- **A living sky.** Day and night follow the world clock with dusk tints and glowing windows. Rain, snow, storms with lightning, fog, heatwaves, drifting cloud shadows and birds come with the weather. Trees blossom in spring, turn orange in autumn and are bare and snowy in winter.
- **Smooth, fast updates.** `/api/live` is a small snapshot polled every 1.5 seconds for positions and actions; the full state refreshes every 10 seconds.
- **Chronicle.** Twelve civilization milestones (first discovery, first shelter, first child, first trade, …) advance the world through eras from the *Age of Wanderers* to the *Age of Civilization*, with world statistics and toasts for new events.

## Seasons, weather and a land that responds

Seasons last seven world days (seven real minutes); a year is 28 days. Weather changes every two days and is derived from the world clock, so it is the same for everyone.

- **Rain** halves thirst and lets people drink anywhere.
- **Storms, snow and heatwaves** drain energy (and, for snow, food) faster for anyone not near their home. People with a home return to it to recover, so shelter is now worth building.
- **Harvests** follow the seasons: summer and autumn berry picking yields double, and in winter berries are only found in forests.
- **Land depletes.** Each tile gives about ten units of a resource before it is exhausted and then regrows one unit every 20 real seconds. Over-harvested forests become stumps on the map, so people spread out, travel and share.

Agents see the season, the weather and whether they are sheltered in their decision context. New worlds now begin in a natural valley near the centre of the map with forest and water nearby. The original 22 × 22 corner terrain is unchanged for existing saves.

## Conversations and autonomous behavior

- Individual chats include that person's recent conversation, memories, traits, relationships and knowledge.
- “Talk to Everyone” starts requests for **all living adults concurrently**. NDJSON replies appear as each person finishes; the JSON endpoint remains compatible with older clients. A slow or unavailable person does not discard other replies.
- Human conversations with the same person are serialized to preserve history. An incoming conversation cancels an unfinished autonomous model request for that person, so a slow background decision does not block the user. Interrupted decisions do not mark Gemini as disconnected or create fictional actions. Group messages and replies are saved on arrival, including partial failures and completed replies after a browser disconnects.
- The scheduler starts one autonomous decision every five seconds by default (configurable with `AUTONOMY_INTERVAL_SECONDS`), cycling fairly through available adults with at least 30 seconds between decisions per person. Background planning and autonomous peer replies share a persisted daily allowance (20 by default), reserving the remaining provider quota for human conversations. Actual decisions verify the connection; periodic generation probes no longer consume idle quota. Busy agents do not block everyone else.
- Decisions see nearby terrain and resources, needs, inventories, relationships and known designs. They may explore, gather, eat, drink, rest, care for children, communicate, experiment, invent, build, trade, found institutions or reproduce. Between AI turns, a small local survival policy can explore, gather, experiment, share findings and supplies, resume known prototypes, and attempt a bound-frame shelter after discovering binding. These local choices use the same actual inventory, trials and construction rules. Novel language-based designs and conversations still require available Gemini quota; this is an abstract game, not an unrestricted physics or invention simulator.
- Model errors distinguish missing configuration, invalid access/model, quota, timeout, blocked output and malformed responses. Transient failures retry once; per-model cooldowns prevent storms. Daily quota failures wait until midnight Pacific; minute-limit retries back off exponentially and honor provider retry hints. Exhausting all configured free models still prevents genuine chats until quota returns. Provider bodies and credentials never go into public errors or logs.

## Secret influence and faster autonomous work

All operator interventions are now hidden from the characters. Operator receipts and original saved records remain available to you, while a shared character-perspective boundary removes controller fields, provenance, hidden orders, protection flags, private war reasons and old intervention labels from every agent prompt. New memories describe observable changes without attributing them to you. Ordinary conversations use an unidentified speaker; conversation topics are presented as the character's own interests. Character output is filtered against unsupported controller attributions. Agents can notice changed conditions and remain uncertain about causes; they are not given your control history. This is secrecy from simulated agents, not authentication for other human visitors to the public site.

Agents can choose persistent multi-step plans. A lightweight work loop executes real movement, gathering, survival actions, resource-backed trials, component fabrication, construction and voluntary assistance every five real seconds by default. Gemini chooses goals/designs; it is not called for every physical step. Five adults can begin planning in a queue with two concurrent requests at startup, and active plans continue without repeated provider calls. There is no assigned profession, compulsory house recipe or fixed invention sequence. Early plans are encouraged to consider supplies, shelter and cooperation rather than vague exploration.

Gathering finds actual nearby terrain instead of failing repeatedly on an unsuitable tile. Test/build tasks fetch missing raw materials and build known portable components; unproven or infeasible designs cannot produce buildings. Trials still consume materials and require two successes. Blocked steps report their obstacle for later revision. Completed plans that end at a new proposal continue through trials and a first prototype; plans ending at successful tests also build the first prototype. Known designs can be referenced by their exact name or ID. Finished prototypes are not duplicated by this follow-through. Plans, steps and progress survive saves/restores and appear on each person's card. Actual structures appear on the map after building; a settlement marker alone remains a claim to a location. Shelters can become homes and improve resting recovery, with bounded occupancy.

`AUTONOMY_INTERVAL_SECONDS` now sets the global interval for new Gemini planning requests (the current free Render service uses 60). `WORK_INTERVAL_SECONDS` controls physical work, default 2, bounded 1–60. The world clock stays 1440×, and survival stays in real time. Faster work does not mean 24/7 free hosting: Render can sleep and Gemini still has quotas. Completed/blocked plans need later planning; the work loop does not pretend to invent new ideas when the provider is unavailable. `/api/agent-view?agentId=...` displays the same sanitized knowledge used for character generation.

## God mode, warfare, health and manual saves

**God mode** applies supported commands directly. Quick powers work without Gemini: set health, restore needs, grant/remove protection, revive a deceased person, assign factions, enforce war or peace, force an attack, release orders, or start a pregnancy between two living adults. Divine family creation is explicitly external intervention; ordinary autonomous reproduction still requires mutual independent choices. Birth remains 60 real seconds. Revival retains memories and identity; property already inherited by descendants is not duplicated or taken back.

Examples: “Start a war between Ari and Morgan and make both sides fight,” “Take all wood away from Ari,” “Give Morgan a weapon,” “Set River's health to 100,” “Protect Sage from damage,” “Revive Ash,” “Make Ari gather wood until I release them,” “Make Ari and Morgan have a child,” or “End all wars and enforce peace.” Use **Apply as divine command** beside the chat button to apply the current message as a world command instead of ordinary conversation. Unsupported requests still produce errors; game text cannot add arbitrary executable mechanics.

Enforced orders take priority over autonomous AI and execute on server ticks about every five real seconds without provider calls. Movement towards attack/talk targets is automatic; attacks still require energy, adult enemies, range and their 30-real-second cooldown. Release orders to restore autonomous action selection. Starting a divine war assigns opposing factions and, by default, enforced battle orders. God commands can split a shared faction into opposing sides. Global divine peace prevents autonomous declarations until the observer explicitly commands war again.

**Quick gift** now offers **Give** or **Take away**, including all matching stock. Custom items match names or IDs. Buildings/vehicles are removed only from selected owners; inventories and currency balances never go negative. Natural commands can use `*` to remove everything in an inventory/property category. Completed commands remain idempotent on retries. Gifts may include abstract weapons (default power 12, cap 35) or armor (default 8, cap 25); agents can also design, test and build these categories using the normal invention system.

Every person has **0–100 health**. Injuries, health bars, factions, wars, casualty counts and battle records appear in the interface; map outlines show warfare/protection. Agents can form or join factions, declare war through leaders, attack, defend, retreat, seek peace and capture nearby enemy buildings without nearby adult defenders. Ordinary peace requires both sides; divine peace is immediate. At zero health a person dies once, pregnancy ends, and the existing inheritance rules apply. A side with no surviving adult members loses the war. Children do not initiate combat or serve as attack targets.

Survival damage is based on **real minutes**, not the 1440× world clock: hunger at 100 costs 4 health/minute, thirst at 100 costs 6. Well-fed, rested people recover slowly; resting also restores a little health. Divine protection blocks combat and survival damage. A direct divine health-zero command overrides protection.

**Save world** writes the full current state to configured server storage and reports failure honestly. **Download backup** exports a complete native JSON snapshot, including all retained memories and histories, genetics, discoveries, gifts, health, wars and orders; it does not contain server credentials. It remains available when server file writes fail. **Restore backup** validates a native snapshot up to 10 MB, asks before replacing the world, waits for background work, rejects pending human chats/commands, and writes the replacement before changing the running world. Invalid backups or failed writes leave the current world intact. Survival catch-up is reset when restoring, while the world clock keeps its original real-time anchor.

On free Render, pressing Save alone cannot make an ephemeral filesystem durable across restarts. Download the JSON file and use Restore after a reset, or configure the existing optional database backend. No paid resources are required by these controls. The public prototype has no authentication: anyone with access to the site can use god mode and restore a world.

## Direct influence and agent conversations

Use **God mode** to select everyone living or one person and type a direct command. Examples: “Give everyone 100 wood and 50 water,” “Teach Ari how to grow crops,” “Give Morgan a sailing ship,” “Set their goal to build a settlement,” “Restore their hunger, thirst and energy,” or “Move Ari and Morgan to (12,12).” Gemini translates the command; the server validates the entire plan before applying any change. Unsupported changes produce an error instead of an invented success. Goals set by the observer take priority until replaced.

**Quick gift** gives any named item without using Gemini. Choose a known resource or a custom item, food, drink, material, tool, building or vehicle. Food and drinks can satisfy needs; gifted materials can enter designs/trades; buildings and vehicles appear at the recipient's position. Vehicles use the existing abstract land/water/air travel rules. A description cannot add executable mechanics or establish real physical capabilities. Operator receipts retain the origin of gifts and taught knowledge; character views hide that origin without faking independent discoveries. They preserve existing personalities, memories and relationships. Item quantities are limited to one million per recipient and structures/vehicles to 100 per command. Requests carry IDs so retries do not grant the same gift twice. Changes, receipts and memories use the configured world storage.

**Their conversations** shows saved, timestamped speech between agents. Nearby adults independently initiate conversations as an autonomous action; the recipient can generate a genuine reply with their own personality and memories. First messages remain visible if replies fail, are interrupted, or the recipient is busy. Human chats and direct commands preempt unfinished background replies. New lines appear on the normal ten-second refresh; filter by person or load the full stored history. Observer chats remain separate.

You can also open **Start a conversation between two people**, choose nearby living adults, and give them a topic. Each generates their own words. They must be within four tiles; a direct movement command can bring them together. These exchanges are marked as initiated by the observer. No dialogue is fabricated when Gemini is unavailable. Replies use the same provider quota as other AI work.

The application currently has no user authentication. Anyone with access to its public URL can use these simulation controls. Free Render file saves can disappear after restarts; use the optional database backend for durable saves.

## World, genetics, inventions and economy

The procedural world is **512 × 512 tiles**, rendered with an isometric 2.5D canvas. Drag to pan; pinch, scroll or use buttons to zoom; “Find people” returns to the population. Keyboard arrows pan, `+`/`-` zoom, and Home finds people. All original 22 × 22 tiles retain their old terrain, and existing agent coordinates stay intact. Larger regions include coastlines, forests, highlands, snow and mineral deposits. Map rendering limits detail when zoomed out to keep mobile work bounded.

Each of the five personality traits has two inherited alleles. A child receives one allele from each parent, with a small chance of bounded mutation. Existing adults receive a genome matching their existing traits; loading a world never rerolls their personality. Children inherit **genes, not their parents' memories**. Acquired knowledge can instead spread through nearby conversations. Inventories, currency balances and owned structures/vehicles pass to living descendants on death.

Ordinary autonomous reproduction requires nearby adults to independently choose each other; god mode also offers an explicit divine family command. Pregnancy remains 60 real seconds. Children age with the world clock, reaching adulthood after about 4.6 real days, and nearby adults can choose to supply them with food and water. This is simplified biology and inheritance, not a genetics research model.

Inventions are open-ended records, not a fixed list of human technologies. Agents can propose an unfamiliar name, principle, materials and design category. A proposal is explicitly **untested**. Resource-consuming trials produce server-side observations; two successful trials establish a repeatable prototype. Building requires that tested design and consumes its inputs. Tested components can become inputs for later designs. Structures and land/water/air vehicles are supported; ships and aircraft require more components than a simple tool, and aircraft require two previously tested component types. The model cannot grant itself an invention merely by claiming success.

These trials use an **abstract game engineering model**, not real aerodynamics, chemistry or a universal scientific simulator. A novel proposal can be represented and tested under those rules; the application cannot establish that it would work in reality or implement every historical invention in physical detail. Vehicle travel and fabrication are game abstractions. Agents can iterate and fail, and their future civilization is not predetermined.

Agents can offer barter or priced exchanges; the recipient must independently accept, both parties must have stock, and they must be nearby. Institutions require voluntary membership. A currency institution can issue bounded social accounting tokens to members; tokens never create physical materials. Economies and associations emerge only if agents choose these actions.

## Clock and persistence

**One real minute = 24 simulated hours** (`1440×`) for the world clock and aging. Hunger, thirst and passive fatigue advance using real elapsed minutes: `+0.16`, `+0.23`, and `−0.08` per real minute, respectively. Actions also cost energy. Survival catch-up after downtime is capped at ten real minutes; the world clock still accounts for elapsed wall time. Closing a browser does not stop a running server, but a sleeping host cannot make AI decisions.

World state includes memories, complete individual/group conversations, discoveries, inventions, trial results, trades, institutions, genomes and genealogy. Recent excerpts are used in model prompts and the UI; full durable memory/history is retained. Saves occur about every 12 seconds, after chats/decisions, and at shutdown. Writes use a temporary file, `fsync` and atomic rename; `.bak` keeps the preceding valid snapshot.

Existing files are loaded and extended without changing IDs, traits, memories or relationships. Extinct worlds are preserved; they are never automatically replaced with new founders. Corrupt main data can recover from `.bak`, with a `.corrupt-<timestamp>` copy retained. Without a valid backup, startup stops instead of overwriting the world. Save failures appear in `/api/health` and the page status. Keep off-service backups too: a local `.bak` does not protect against loss of an ephemeral disk.

## Render deployment and preserving the current world

1. **Before merging/redeploying**, back up the current world JSON using the existing service's Render Shell/SSH or disk snapshot. The old code defaults to `/opt/render/project/src/earth-zero-data.json` unless `DATA_FILE` was set. Attaching a disk itself triggers a deploy, so back up first. Do not paste world files or keys into a public issue.
2. Keep the service a **Node web service**, with build command `npm ci` and start command `npm start`. Use Node 20+ and `/api/health` for the Render health-check path. The health endpoint reports HTTP 200 when the app runs even if Gemini is unavailable; inspect its `ai` and `storage` fields for those conditions.
3. In Render Environment, set `GEMINI_API_KEY` to your existing valid Google AI Studio key. Set `GEMINI_MODEL=gemini-3.8-flash`, or another currently available JSON-capable `generateContent` model in your project. Check API restrictions, quota, region availability and billing if verification reports an error. Never put the key in GitHub, HTML or a browser URL.
4. To survive redeploys/restarts, attach a persistent disk at `/var/data` and set `DATA_FILE=/var/data/earth-zero-data.json`. If you already use a persistent path, retain it. Restore/copy your backed-up JSON to that location **before starting the updated simulation against it**. An empty path means a new world; do not mistake a fresh file for migrated progress. Stop the service while restoring a file so the running process cannot overwrite the restoration.
5. Deploy after merging the pull request. Check `/api/health`: `ai.ready` becomes true only after successful Gemini generation, `ai.error` explains failures, and `storage.lastSavedAt` confirms successful writes. Test an individual chat and a group chat, then restart and confirm the same agent IDs and histories remain.
6. Use an always-running instance if you want continuous autonomous decisions. [Render persistent disks](https://render.com/docs/disks) require a paid service; only files under the mount path persist. The JSON store is intended for **one service instance/process**, not multiple replicas sharing a file.

The production Gemini key stays on the deployed server. Local/CI regression tests use fake credentials and injected provider responses; the separate live verification workflow checks genuine conversations without retrieving or logging the key. The existing free Render service uses `GEMINI_MODEL=gemini-3.1-flash-lite`, `NODE_VERSION=24` and `AUTONOMY_INTERVAL_SECONDS=60`. No paid storage has been provisioned; the user accepts progress loss on free-hosting restarts.

Android Chrome and other modern Chromium browsers support the responsive interface, touch map and installable PWA shell. The shell can load offline, but live state and AI conversations require a network connection; an offline page shows connection status as unknown. Actual Android-device testing is still advisable.

## Free Render persistence with Neon

A free Render service can use a separate Neon Free database for durable world state. Set `DATABASE_URL` on Render only after the database is created on a verified **Free** account/project. Free plans have usage limits and do not make Render run while asleep. This integration does not enable billing or provision resources by itself.

The application uses a single `earth_zero_worlds` row per `WORLD_ID`, retaining the preceding snapshot in `previous_state`. Saves are serialized and use an optimistic revision check so an older process cannot overwrite newer progress. Completed chat replies wait for successful persistence. An ambiguous network response is checked against its unique write ID to avoid duplicate commits. Database failures and invalid stored data stop startup or report a storage error; there is no automatic fresh-world fallback when `DATABASE_URL` is configured.

Before switching an existing world to an empty database, import the desired checkpoint explicitly. Otherwise the empty database starts a new set of founders. Keep the database URL out of GitHub, browser code, screenshots and logs. The API exposes only the storage backend and health metadata.

## Free-hosting checkpoint recovery

Without an external database, the free Render service cannot keep local files across restarts and does not offer a shell for exporting the JSON file. `backup-world.mjs` can capture the public API and retained individual/group conversations. This is a **limited checkpoint**, not a full disk backup: the old API exposes only the latest 20 memories per person. It cannot recover older memories or files already lost in an earlier redeploy.

The `Encrypted world checkpoint` workflow encrypts the checkpoint with AES-256-GCM and an RSA-OAEP-wrapped random key before saving an artifact or printing transport chunks. Only the public encryption key is committed. Keep the matching private recovery key outside GitHub and download it for safekeeping; without it the encrypted backup cannot be recovered. Never commit the private key or plaintext world data.

To decrypt a downloaded artifact locally:

```sh
node backup-world.mjs decrypt world-checkpoint.encrypted.json /private/path/recovery-key.pem /private/path/world-checkpoint.json
```

This utility captures data only; it does not reset, restore, or deploy the service. The free plan still sleeps when idle, and the current deployed Gemini project must have available quota for AI replies.

## Tests

```sh
npm test
```

Node's built-in tests cover API response parsing/errors/timeouts, credential privacy, concurrent and overlapping conversations, streaming, restart/corruption recovery, clock vs survival rates, autonomous actions, genetic inheritance, estate conservation, original terrain preservation, open-ended prototypes, ships/aircraft abstractions, voluntary trade and currencies. They drive the real HTTP handler with byte streams without requiring listening ports.

Optional real Chromium smoke tests (using a test-only Gemini implementation):

```sh
npm install --no-save playwright
npx playwright install chromium
npm run test:browser
```

GitHub Actions runs unit tests on Node 20/22/24 and browser tests at 320, 360, 412 and 1280 pixels, including pinch zoom, streamed group replies, history reload, output escaping and horizontal-overflow checks. Map screenshots are uploaded as a workflow artifact. Browser tests need an environment that permits Chromium and local HTTP ports.

## Prototype boundaries

Anyone who knows the deployed URL can talk to the agents. Add authentication before sharing a private world. The simulation is a game/research prototype, not evidence of consciousness. Natural-language claims are untrusted; only validated server-side actions change state. Long-lived worlds accumulate data; monitor disk use and keep backups. Provider availability, cost and host uptime remain deployment responsibilities.

The world clock exposes a stable anchor and renders from browser monotonic elapsed time: exactly 86,400 simulated seconds per 60 real seconds. Day number and the real-second countdown show this directly. Delayed polls cannot rewind the display, and foregrounding an Android tab resynchronizes it. Hunger, thirst and energy continue to use real elapsed time.

Physical work continues between model turns, including while Gemini is healthy. Model decisions can replace local plans; existing model-chosen construction plans continue uninterrupted. The Android app shell revalidates scripts and uses a versioned entry point so the clock and controls update promptly after deployment.
