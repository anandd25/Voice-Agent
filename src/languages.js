// Keypad choice -> language for the person being called.
// Codes are Conversation Relay language codes. Verify against the current
// Twilio docs before the demo (see AI_INSTRUCTOR.md, task T3).
export const LANGUAGES = {
  1: { name: 'Spanish', code: 'es-MX' },
  2: { name: 'French', code: 'fr-FR' },
  3: { name: 'German', code: 'de-DE' },
  4: { name: 'Portuguese', code: 'pt-BR' },
  5: { name: 'Hindi', code: 'hi-IN' },
  6: { name: 'Japanese', code: 'ja-JP' },
  7: { name: 'Italian', code: 'it-IT' },
};

export const CALLER_LANGUAGE = { name: 'English', code: 'en-US' };

export function languageMenuText() {
  return Object.entries(LANGUAGES)
    .map(([digit, l]) => `For ${l.name}, press ${digit}.`)
    .join(' ');
}
