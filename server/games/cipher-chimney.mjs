// Cyber. Rules ported unchanged from app.py. Each team gets one of three letters, shared out evenly.
import fs from 'node:fs';
import path from 'node:path';

const SETS = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../data/cipher-sets.json'), 'utf8'));
const NAMES = Object.keys(SETS);
const MAX_TRIES = 8;
const WINDOW = 300_000;

function guess(ctx, ok, detail) {
  const { state, now } = ctx;
  state.misses = state.misses.filter((at) => at > now - WINDOW);
  if (state.misses.length >= MAX_TRIES) return { reply: 'Too many wrong attempts. Wait five minutes, then try again.', blocked: true };
  if (ok) return { reply: '', solved: true, detail };
  state.misses.push(now);
  return { reply: "That isn't it. Look again.", wrong: true, detail };
}

export default {
  init: ({ number }) => ({ grp: NAMES[number % NAMES.length], misses: [] }),
  view({ state, stage, passed }) {
    const s = SETS[state.grp];
    return stage === 1 ? { cipher: s.cipher, clue: s.clue, done: passed[1] } : { photo: s.photo, done: passed[2] };
  },
  actions: {
    1: {
      ledger(ctx, body) {
        const code = (Array.isArray(body.digits) ? body.digits : []).map(String).join('').trim();
        return guess(ctx, code === SETS[ctx.state.grp].code, code);
      },
    },
    2: {
      phrase(ctx, body) {
        const phrase = String(body.phrase ?? '').trim().split(/\s+/).join(' ').toUpperCase();
        return guess(ctx, phrase === SETS[ctx.state.grp].phrase, phrase);
      },
    },
  },
  limits: {},
  /** The photograph is only served once the letter is solved. */
  photo: (state) => path.join(import.meta.dirname, '../private', `image${state.grp}.jpg`),
  reset(state) { state.misses = []; },
};
