# AI Instructor: finish Call Interpreter

You are an AI coding agent continuing this project. The code is built and passes a local simulation. Twilio credits arrive later, so the remaining work is Twilio setup, live testing, polish, and submission. Do the tasks in order. Ask the human only when a task says **HUMAN**.

## Project state
- Node 20+ ES modules. Entry: `src/server.js`. Translator: `src/translator.js`. Languages: `src/languages.js`.
- Flow: `/voice/incoming` (keypad number) -> `/voice/number` (keypad language) -> `/voice/language` (creates session, places outbound call, returns Conversation Relay TwiML for the caller) -> `/voice/callee` (Conversation Relay TwiML for callee) -> WebSocket `/ws` pairs both legs by `sid` and relays translated text.
- `npm run simulate` tests the flow locally (see the header of `scripts/simulate.js` for env vars). Without `OPENAI_API_KEY`, the translator returns labeled echoes.
- Do not store secrets in code or commit `.env`.

## Tasks

### T1. Environment (HUMAN provides keys)
1. Ask the human for: Twilio Account SID, Auth Token, a voice-capable Twilio number, an OpenAI API key.
2. Copy `.env.example` to `.env` and fill it in. Install ngrok, run `ngrok http 8080`, and set `PUBLIC_URL` to the https URL.
3. `npm install && npm start`. Confirm `GET /health` returns `{ ok: true }`.

### T2. Twilio console
1. Buy or use a voice-capable number. On a trial account, add Phone B under **Verified Caller IDs** (trial can only call verified numbers) and note that the trial message plays before calls.
2. Number > Voice > "A call comes in" > Webhook > `PUBLIC_URL/voice/incoming`, HTTP POST.
3. Enable Conversation Relay if needed: Console > Voice > Voice Intelligence/Conversation Relay settings (check the current Twilio docs, the UI changes).
4. Geo Permissions: Voice > Settings > Geo permissions. Enable the countries to be dialed (e.g. US, Mexico).

### T3. Verify against current Twilio docs
Fetch https://www.twilio.com/docs/voice/conversationrelay and check:
- `<ConversationRelay>` attribute names used in `src/server.js` (`url`, `language`, `transcriptionLanguage`, `ttsLanguage`, `interruptible`, `welcomeGreeting`) and `<Parameter>` support.
- WebSocket messages: inbound `setup`, `prompt` (`voicePrompt`, `last`), `interrupt`, `error`; outbound `text` (`token`, `last`) and `end`.
- Language codes in `src/languages.js` are valid for the default speech-to-text and text-to-speech providers. Fix any invalid code. Add Mandarin and Arabic if supported.
- Whether `twilio.webhook({ validate: true })` works behind ngrok. If signatures fail, ensure `app.set('trust proxy', true)` and `PUBLIC_URL` match the ngrok host. Never leave validation disabled in the deployed version.

### T4. Live test
1. Call the Twilio number from Phone A. Enter Phone B's number + `#`, press `1`.
2. Check: Phone B rings, hears the Spanish introduction, and both directions translate. Server log shows `[caller] ... => ...`.
3. Fix issues. Likely ones: translations arriving out of order, silent leg because `setup` has no `customParameters` (log the raw setup message), voice sounds wrong for the language (set `ttsProvider` and `voice` on the `conversationRelay` call), echo when speaker is on.
4. Test failure paths: callee does not answer, callee busy, either side hangs up, 10-minute cap, number outside `ALLOWED_DIAL_PREFIXES`.

### T5. Improvements (only after T4 passes)
- Voicemail: if the callee is a machine, hang up and tell the caller (use `machineDetection: 'Enable'` on `calls.create`).
- Handle the `interrupt` message so a half-spoken translation is not replayed.
- Lower latency: use streaming or a faster model, and keep the context window small.
- Add a short `npm test` using the logic in `scripts/simulate.js`.

### T6. Deploy (so judges can call at any time)
Deploy to Render, Fly.io, or Railway with the environment variables from `.env.example`. Set `PUBLIC_URL` to the deployed https URL, update the Twilio number webhook, and re-run T4. Keep the service awake during judging (no free-tier sleeping).

### T7. Submission assets
1. Replace the TODO items in `PROJECT_DESCRIPTION.md` (number, repo URL, video URL).
2. Update `README.md` if setup steps changed.
3. Push to a **public** GitHub repo. Confirm the MIT license shows at the top of the repo page.
4. **HUMAN** records the video following `VIDEO_INSTRUCTIONS.md`. Help by rehearsing the script and checking the server logs are readable.
5. Submit: working agent, text description, repo link, YouTube link, and the phone number for judges.
6. Optional: add an architecture diagram image to the repo and the write-up.

## Rules
- Change only what a task requires. Keep the safety limits (dial prefixes, rate limit, call cap, AI disclosure).
- Never commit secrets. Never call numbers the human did not provide.
- After each task, report what you verified in one or two sentences.
