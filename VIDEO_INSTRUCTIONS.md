# Demo Video Instructions (under 3 minutes, public on YouTube)

Judges do not have to watch past 3:00. Target 2:15 to 2:45.

## Before recording
1. Server running, ngrok running, Twilio number webhook pointed at `PUBLIC_URL/voice/incoming`.
2. Two phones: **Phone A** (you, English) and **Phone B** (a friend or second phone, speaks the target language, e.g. Spanish). If you have no Spanish speaker, use a translation app on a laptop to speak the Spanish lines.
3. Terminal visible with the server log (it prints `[caller] text => translation`). Increase the font size.
4. Do one full rehearsal call. Use the same script below.
5. Record with OBS or Windows Game Bar (Win+G). Put phone audio on speaker next to the mic, or screen-record both phones.
6. Only use test numbers you own. Do not call real businesses.

## Script (read it, do not improvise)

| Time | On screen | Say or do |
|---|---|---|
| 0:00-0:15 | Phone A dialing the Twilio number, speaker on | "I'm calling Call Interpreter. It lets me talk to anyone in any language, live." Keypad: enter Phone B's number + `#`, press `1` for Spanish. **Show a live call in the first 15 seconds.** |
| 0:15-0:35 | Phone B ringing and answering | Phone B answers. The agent introduces itself in Spanish. Show this clearly. |
| 0:35-1:25 | Split screen: phones and terminal log | Phone A: "Hi, I'm calling about the heater in apartment 4B. When can someone come fix it?" Phone B replies in Spanish: "Mañana por la tarde, a las tres." Phone A hears English. Do two more turns. |
| 1:25-1:45 | Interruption | Phone A interrupts mid-sentence to show the agent stops and listens. |
| 1:45-2:15 | Architecture diagram (from PROJECT_DESCRIPTION.md) | "Two Conversation Relay legs, one per language. Twilio handles speech to text and text to speech. My server routes text between the legs and translates with an LLM." |
| 2:15-2:35 | Safety slide or terminal | "It announces it is an AI, limits dial prefixes, rate limits callers, and caps call length." |
| 2:35-2:45 | Title card | Phone number to dial, GitHub repo URL. |

## Rules that score points
- Live call within 15 seconds. No intro slides, no setup, no loading screens.
- Cut dead air. Trim any pause longer than 1.5 seconds.
- Captions on. Judges may watch muted.
- Say "Twilio Conversation Relay", "outbound call", and "two language legs" out loud.
- Keep the team story for the written description, not the video.

## Upload checklist
- [ ] Length under 3:00
- [ ] Visibility: **Public** (not Unlisted)
- [ ] Title: `Call Interpreter: live two-way phone translation (Twilio Voice AI Hackathon)`
- [ ] Description includes repo URL and the demo phone number
- [ ] Video URL pasted into the submission form
