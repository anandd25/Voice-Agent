# Call Interpreter

Live two-way phone interpreter built on Twilio Conversation Relay. Call the number, dial another person, pick their language, and talk. Built for the Twilio Voice AI Hackathon, Track 1.

See [PROJECT_DESCRIPTION.md](PROJECT_DESCRIPTION.md) for how it works.

## Quick start
```bash
npm install
cp .env.example .env     # fill in Twilio and OpenAI values
ngrok http 8080          # put the https URL in PUBLIC_URL
npm start
```
In the Twilio console, set your number's "A call comes in" webhook to `PUBLIC_URL/voice/incoming` (POST).

## Test without Twilio
```bash
DRY_RUN=true SKIP_SIGNATURE_VALIDATION=true PUBLIC_URL=http://localhost:8080 npm start
npm run simulate         # in a second terminal
```

## Other docs
- [AI_INSTRUCTOR.md](AI_INSTRUCTOR.md): remaining tasks for an AI agent
- [VIDEO_INSTRUCTIONS.md](VIDEO_INSTRUCTIONS.md): demo video script

License: MIT
