// Local end-to-end check without Twilio. Start the server first:
//   DRY_RUN=true SKIP_SIGNATURE_VALIDATION=true PUBLIC_URL=http://localhost:8080 npm start
import WebSocket from 'ws';

const base = process.env.BASE || 'http://localhost:8080';
const post = async (path, body) => {
  const res = await fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body),
  });
  return res.text();
};

await post('/voice/incoming', { CallSid: 'CA1', From: '+15550001111' });
await post('/voice/number', { CallSid: 'CA1', From: '+15550001111', Digits: '14155550123' });
const twiml = await post('/voice/language', { CallSid: 'CA1', From: '+15550001111', Digits: '1' });
const sid = twiml.match(/name="sid" value="([^"]+)"/)?.[1];
console.log('session', sid);
if (!sid) throw new Error('no session id in TwiML:\n' + twiml);

const open = (role, callSid) =>
  new Promise((resolve) => {
    const ws = new WebSocket(base.replace(/^http/, 'ws') + '/ws');
    ws.on('open', () => {
      ws.send(JSON.stringify({ type: 'setup', callSid, customParameters: { sid, role } }));
      resolve(ws);
    });
    ws.on('message', (m) => console.log(`  -> ${role} hears:`, JSON.parse(m).token ?? m.toString()));
  });

const caller = await open('caller', 'CA1');
const callee = await open('callee', 'CA2');
await new Promise((r) => setTimeout(r, 300));
caller.send(JSON.stringify({ type: 'prompt', voicePrompt: 'Is the heater in apartment 4B fixed?', last: true }));
await new Promise((r) => setTimeout(r, 300));
callee.send(JSON.stringify({ type: 'prompt', voicePrompt: 'Si, ya esta arreglado.', last: true }));
await new Promise((r) => setTimeout(r, 500));
caller.close();
await new Promise((r) => setTimeout(r, 300));
console.log('done');
process.exit(0);
