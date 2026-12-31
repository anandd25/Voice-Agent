import 'dotenv/config';
import http from 'node:http';
import crypto from 'node:crypto';
import express from 'express';
import twilio from 'twilio';
import { WebSocketServer } from 'ws';
import { LANGUAGES, CALLER_LANGUAGE, languageMenuText } from './languages.js';
import { translate } from './translator.js';

const {
  PORT = 8080,
  PUBLIC_URL, // e.g. https://abc123.ngrok-free.app (no trailing slash)
  TWILIO_ACCOUNT_SID,
  TWILIO_AUTH_TOKEN,
  TWILIO_PHONE_NUMBER,
  ALLOWED_DIAL_PREFIXES = '+1', // comma list, guards against toll fraud
  ALLOWED_CALLERS = '', // optional comma list of E.164 numbers allowed to use the line
  MAX_CALLS_PER_HOUR = '5',
  MAX_CALL_MINUTES = '10',
  SKIP_SIGNATURE_VALIDATION = 'false',
  DRY_RUN = 'false', // skip real outbound call (local testing)
} = process.env;

const dryRun = DRY_RUN === 'true';
const twilioClient = !dryRun && TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN
  ? twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)
  : null;
const VoiceResponse = twilio.twiml.VoiceResponse;

const prefixes = ALLOWED_DIAL_PREFIXES.split(',').map((s) => s.trim()).filter(Boolean);
const allowedCallers = ALLOWED_CALLERS.split(',').map((s) => s.trim()).filter(Boolean);

/** callSid -> dialed number, between the keypad steps */
const pending = new Map();
/** sessionId -> session */
const sessions = new Map();
/** caller number -> timestamps, for rate limiting */
const callLog = new Map();

const wsUrl = () => PUBLIC_URL.replace(/^http/, 'ws') + '/ws';
const say = (res, text) => res.type('text/xml').send(new VoiceResponse().say(text).hangup().toString());

function rateLimited(from) {
  const now = Date.now();
  const recent = (callLog.get(from) || []).filter((t) => now - t < 3_600_000);
  if (recent.length >= Number(MAX_CALLS_PER_HOUR)) return true;
  recent.push(now);
  callLog.set(from, recent);
  return false;
}

// ---------- HTTP (Twilio webhooks) ----------
const app = express();
app.set('trust proxy', true);
app.use(express.urlencoded({ extended: false }));

app.get('/health', (_req, res) => res.json({ ok: true, sessions: sessions.size }));

const validate = SKIP_SIGNATURE_VALIDATION === 'true' || !TWILIO_AUTH_TOKEN
  ? (_req, _res, next) => next()
  : twilio.webhook({ validate: true });
app.use('/voice', validate);

app.post('/voice/incoming', (req, res) => {
  const from = req.body.From;
  if (allowedCallers.length && !allowedCallers.includes(from)) {
    return say(res, 'Sorry, this line is private.');
  }
  const r = new VoiceResponse();
  r.gather({
    input: 'dtmf',
    finishOnKey: '#',
    timeout: 8,
    action: '/voice/number',
    method: 'POST',
  }).say(
    'Welcome to Call Interpreter. Using your keypad, enter the full phone number to call, ' +
      'including the country code, then press pound.',
  );
  r.say('We did not receive a number. Goodbye.');
  res.type('text/xml').send(r.toString());
});

app.post('/voice/number', (req, res) => {
  const digits = (req.body.Digits || '').replace(/\D/g, '');
  const to = `+${digits}`;
  if (!/^\+[1-9]\d{7,14}$/.test(to) || !prefixes.some((p) => to.startsWith(p))) {
    const r = new VoiceResponse();
    r.say('That number is not supported. Please try again.');
    r.redirect({ method: 'POST' }, '/voice/incoming');
    return res.type('text/xml').send(r.toString());
  }
  pending.set(req.body.CallSid, to);
  const r = new VoiceResponse();
  r.gather({ input: 'dtmf', numDigits: 1, timeout: 8, action: '/voice/language', method: 'POST' })
    .say(`What language does the other person speak? ${languageMenuText()}`);
  r.say('We did not receive a choice. Goodbye.');
  res.type('text/xml').send(r.toString());
});

app.post('/voice/language', async (req, res) => {
  const lang = LANGUAGES[req.body.Digits];
  const to = pending.get(req.body.CallSid);
  if (!lang || !to) return say(res, 'Invalid choice. Goodbye.');
  if (rateLimited(req.body.From)) return say(res, 'Call limit reached. Please try again later.');
  pending.delete(req.body.CallSid);

  const id = crypto.randomUUID();
  const session = {
    id,
    to,
    callerLang: CALLER_LANGUAGE,
    calleeLang: lang,
    caller: { ws: null, callSid: req.body.CallSid },
    callee: { ws: null, callSid: null },
    queue: { caller: [], callee: [] }, // text waiting for a socket
    chain: Promise.resolve(),
    history: [],
    timer: setTimeout(() => endSession(session, 'time limit'), Number(MAX_CALL_MINUTES) * 60_000),
  };
  sessions.set(id, session);

  try {
    if (twilioClient) {
      const call = await twilioClient.calls.create({
        to,
        from: TWILIO_PHONE_NUMBER,
        url: `${PUBLIC_URL}/voice/callee?sid=${id}`,
        method: 'POST',
        timeout: 30,
        statusCallback: `${PUBLIC_URL}/voice/status?sid=${id}`,
        statusCallbackEvent: ['completed'],
      });
      session.callee.callSid = call.sid;
    } else {
      console.log(`[dry-run] would dial ${to} for session ${id}`);
    }
  } catch (err) {
    console.error('outbound call failed', err.message);
    sessions.delete(id);
    clearTimeout(session.timer);
    return say(res, 'Sorry, we could not place that call.');
  }

  const r = new VoiceResponse();
  const connect = r.connect();
  const cr = connect.conversationRelay({
    url: wsUrl(),
    language: CALLER_LANGUAGE.code,
    transcriptionLanguage: CALLER_LANGUAGE.code,
    ttsLanguage: CALLER_LANGUAGE.code,
    interruptible: true,
    welcomeGreeting: `Calling the ${lang.name} speaker now. Please wait. Once they answer, speak normally and I will interpret.`,
  });
  cr.parameter({ name: 'sid', value: id });
  cr.parameter({ name: 'role', value: 'caller' });
  res.type('text/xml').send(r.toString());
});

app.post('/voice/callee', (req, res) => {
  const session = sessions.get(req.query.sid);
  if (!session) return say(res, 'Sorry, this call has ended.');
  const { code } = session.calleeLang;
  const r = new VoiceResponse();
  const cr = r.connect().conversationRelay({
    url: wsUrl(),
    language: code,
    transcriptionLanguage: code,
    ttsLanguage: code,
    interruptible: true,
  });
  cr.parameter({ name: 'sid', value: session.id });
  cr.parameter({ name: 'role', value: 'callee' });
  res.type('text/xml').send(r.toString());
});

app.post('/voice/status', (req, res) => {
  const session = sessions.get(req.query.sid);
  const status = req.body.CallStatus;
  if (session && ['no-answer', 'busy', 'failed', 'canceled'].includes(status)) {
    sendText(session, 'caller', `The person did not pick up. Reason: ${status}. Goodbye.`);
    setTimeout(() => endSession(session, status), 4000);
  } else if (session) {
    endSession(session, status);
  }
  res.sendStatus(204);
});

// ---------- WebSocket (Conversation Relay) ----------
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

const other = (role) => (role === 'caller' ? 'callee' : 'caller');

function sendText(session, role, text) {
  const side = session[role];
  if (side.ws?.readyState === 1) {
    side.ws.send(JSON.stringify({ type: 'text', token: text, last: true }));
  } else {
    session.queue[role].push(text);
  }
}

function endSession(session, reason) {
  if (!sessions.delete(session.id)) return;
  clearTimeout(session.timer);
  console.log(`session ${session.id} ended: ${reason}`);
  for (const role of ['caller', 'callee']) {
    const side = session[role];
    if (side.ws?.readyState === 1) side.ws.send(JSON.stringify({ type: 'end' }));
    if (twilioClient && side.callSid) {
      twilioClient.calls(side.callSid).update({ status: 'completed' }).catch(() => {});
    }
  }
}

async function relay(session, fromRole, text) {
  const from = session[fromRole === 'caller' ? 'callerLang' : 'calleeLang'];
  const to = session[fromRole === 'caller' ? 'calleeLang' : 'callerLang'];
  try {
    const out = await translate(text, from.name, to.name, session.history.slice(-6));
    session.history.push(`${fromRole}: ${text}`);
    console.log(`[${fromRole}] ${text}  =>  ${out}`);
    sendText(session, other(fromRole), out);
  } catch (err) {
    console.error('translate failed', err.message);
    sendText(session, fromRole, 'Sorry, I could not translate that. Please repeat.');
  }
}

async function announce(session) {
  const intro = await translate(
    'Hello. This is an automated AI interpreter calling on behalf of someone who speaks English. ' +
      'I will translate everything said on this call. Please wait for them to speak, then answer normally.',
    'English',
    session.calleeLang.name,
  ).catch(() => null);
  if (intro) sendText(session, 'callee', intro);
  sendText(session, 'caller', 'They have answered. You can speak now.');
}

wss.on('connection', (ws) => {
  let session = null;
  let role = null;

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }

    if (msg.type === 'setup') {
      const p = msg.customParameters || {};
      session = sessions.get(p.sid);
      role = p.role;
      if (!session || !['caller', 'callee'].includes(role)) return ws.close();
      session[role].ws = ws;
      session[role].callSid = msg.callSid;
      for (const t of session.queue[role].splice(0)) sendText(session, role, t);
      if (session.caller.ws && session.callee.ws) announce(session);
      return;
    }
    if (!session) return;

    if (msg.type === 'prompt' && msg.last !== false && msg.voicePrompt?.trim()) {
      // serialize so translations arrive in order
      session.chain = session.chain.then(() => relay(session, role, msg.voicePrompt));
    } else if (msg.type === 'error') {
      console.error('conversation relay error', msg.description);
    }
  });

  ws.on('close', () => session && endSession(session, `${role} hung up`));
});

if (!PUBLIC_URL) {
  console.error('Set PUBLIC_URL in .env (your ngrok/https URL).');
  process.exit(1);
}
server.listen(Number(PORT), () => {
  console.log(`Call Interpreter on :${PORT}  public=${PUBLIC_URL}  ${twilioClient ? '' : '(no Twilio client: dry run)'}`);
});
