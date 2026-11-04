# Earth Zero — first working prototype

An Android-friendly, installable web interface backed by a Node.js server. The server owns the world and continues to tick **only while its hosting process is running**. Five independent adults start with randomized personality traits, no roles, no colonies, and no scripted civilization. The language model decides actions and replies in natural English. All conversations and events are saved to a JSON file.

## What is implemented

- Exactly five initial adult agents; distinct initial traits and evolving self-descriptions and opinions.
- Autonomous AI decisions (one model decision every ~20 seconds globally), with world-side action validation.
- Open-ended AI conversations, per-agent conversational history, persistent memories.
- Simplified terrain, resources, survival needs, exploration, experiments, settlements, and relationships.
- Reproduction requires both nearby adult agents to independently express interest in one another within an hour; pregnancy lasts 60 **real** seconds. Birth creates a child with blended traits. Children do not make adult decisions in this version and do not mature automatically yet.
- Real-time clock with no time-skip or acceleration controls. A browser closing does not stop a continuously hosted server.
- A PWA shell that can be added to Android home screen from Chrome once hosted on HTTPS.

## What is NOT implemented yet

- A physically realistic Earth or arbitrary human inventions. Only several material interactions have real engine consequences. AI can propose other experiments, but the engine reports unremarkable mixtures rather than fabricating discoveries.
- Full biology, childhood development, inheritance genetics, weather, detailed chemistry, economics, or complex construction.
- An always-running free hosting account or prebuilt APK. This ZIP is source code, **not an app that runs by tapping the ZIP**.
- AI reasoning without a provider key. No scripted chatbot masquerades as a language model.
- A reliable free 24/7 host. Free-tier services often sleep, delete ephemeral files, or have request limits.

## Run with Node.js 20+

1. `npm start` (there are no external npm dependencies).
2. Open `http://localhost:3000`.
3. For real AI decisions, set `AI_API_KEY`, optionally `AI_BASE_URL` and `AI_MODEL`, **as server environment variables** before starting. The default endpoint is the OpenAI-compatible `/chat/completions` API. Provider must support `response_format: {type:'json_object'}`. Not all models/providers do.
4. The data file is `earth-zero-data.json` by default. Keep it on persistent storage and back it up.

## Deploy from Android only

Use a browser-based coding/deployment service that supports a continuously running **Node.js server**, environment secrets, and persistent disk storage. Upload/import this ZIP as a project, set the start command to `npm start`, configure the three AI variables, attach persistent storage, and deploy to an HTTPS URL. Then open the URL in Chrome → ⋮ → Add to Home screen / Install app. **Static ZIP hosts like Tiiny Host or Netlify Drop cannot run the Node server** and are not sufficient. A service that sleeps will not run AI decisions while asleep, though elapsed time and due births are reconciled on restart. Some hosts require a paid always-on plan. Do not paste your AI key into the chat interface or into public HTML.

## Safety and experimental limitations

- Anyone who knows the deployed URL can chat with the agents in this prototype. Add authentication before publicly sharing it.
- The agent output is untrusted and world actions are validated by the server. AI may hallucinate; reported discoveries are limited to implemented material interactions.
- The simulation is artificial, not evidence of consciousness. It is a research/game prototype, not a scientifically validated model of human civilization.
- Costs scale with decision frequency, population, and conversations. Limit population and set spending caps with your AI provider.
