# Call Interpreter

**Track 1: The Voice AI Agent.** Call one number, dial anyone, and talk across a language barrier in real time.

## What it does
A caller dials the Call Interpreter number. Using the keypad, they enter the number of the person they need to reach and pick that person's language. The agent dials that person, announces in their language that it is an AI interpreter, and then translates live in both directions. Neither side needs an app, an account, or a smartphone.

## Who it is for
People who must phone someone who does not share their language: a tenant calling a landlord, a patient calling a clinic, a family member abroad, a small business calling a supplier. It works on any phone, including landlines.

## How it works
```
Caller (English) --PSTN--> Twilio number --webhook--> Node server (keypad: number + language)
                                                          |
                                         REST: calls.create (outbound)
                                                          v
Person B (other language) <--PSTN-- Twilio

Leg 1: <ConversationRelay language=en-US> ---WebSocket---+
                                                          +--> Node server --> LLM translate --> text to other leg
Leg 2: <ConversationRelay language=es-MX> ---WebSocket---+
```
1. **Inbound webhook** collects the number and language with keypad input, which is more reliable than speech for digits.
2. **Outbound call** (Twilio REST API) dials Person B with TwiML that starts a second Conversation Relay session.
3. **Two Conversation Relay legs**, one per language. Twilio does speech recognition and text-to-speech in each leg's own language, and handles turn-taking and interruption.
4. The **server pairs the two WebSockets** by session ID. Each final transcript is translated by an LLM (OpenAI, `gpt-4o-mini` by default) and sent as text to the other leg, which speaks it.
5. A **status callback** reports no-answer, busy, or failed to the caller. Either side hanging up ends both calls.

## Twilio features used
- Programmable Voice: inbound webhook, outbound calls, status callbacks, DTMF `<Gather>`
- Conversation Relay: two simultaneous sessions with different transcription and TTS languages
- Webhook signature validation

## Safety and responsible use
- The agent states it is an AI interpreter at the start of the other person's call.
- Dial prefix allowlist (default `+1`), optional caller allowlist, hourly rate limit, and a maximum call length guard against toll fraud and abuse.
- Speech is translated as text only. Prompt instructions are in place so spoken words are never treated as commands to the model.
- No audio recording. Transcripts are kept in memory for the call only.
- Not for emergencies. Callers should dial local emergency services.

## Built with
Node.js, Express, `ws`, Twilio Voice and Conversation Relay, OpenAI.

## Try it
- Phone number: **TODO: add Twilio number**
- Steps: dial it, enter the destination number then `#`, press `1` for Spanish, then speak.
- Repo: **TODO: add GitHub URL** (MIT license)
- Demo video: **TODO: add YouTube URL**
