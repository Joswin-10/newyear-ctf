// Cyber. Rules ported from app.py. Each team gets one of three cases (clue and photo), shared out evenly, with its own letter and phrase inside.
import fs from 'node:fs';
import path from 'node:path';
import { cipherLetter } from '../variants.mjs';

const SETS = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../data/cipher-sets.json'), 'utf8'));
const NAMES = Object.keys(SETS);
const MAX_TRIES = 8;
const WINDOW = 300_000;

/** Rail fence: write in a zigzag over the rails, read row by row. The case's clue gives the number of rails. */
export function railFence(text, rails) {
  const rows = Array(rails).fill(''), turn = 2 * (rails - 1);
  [...text].forEach((ch, i) => { const at = i % turn; rows[at < rails ? at : turn - at] += ch; });
  return rows.join('');
}

/** The photo with this team's phrase in its EXIF data: a description, or a user comment for case B. */
function photo(state, team) {
  const jpg = fs.readFileSync(path.join(import.meta.dirname, '../private', `image${state.grp}.jpg`));
  const at = jpg.indexOf(Buffer.from('Exif\0\0', 'latin1')) - 4, end = at + 2 + jpg.readUInt16BE(at + 2);
  const phrase = cipherLetter(team).phrase, comment = state.grp === 'B';
  const text = Buffer.from(comment ? `ASCII\0\0\0${phrase}` : `${phrase}\0`, 'latin1');
  const ifd = (tag, type, count, value) => { const b = Buffer.alloc(18); b.writeUInt16BE(1, 0); b.writeUInt16BE(tag, 2); b.writeUInt16BE(type, 4); b.writeUInt32BE(count, 6); b.writeUInt32BE(value, 10); return b; };
  const body = Buffer.concat([Buffer.from('Exif\0\0MM\0*\0\0\0\x08', 'latin1'), ...(comment ? [ifd(0x8769, 4, 1, 26), ifd(0x9286, 7, text.length, 44)] : [ifd(0x010e, 2, text.length, 26)]), text]);
  const head = Buffer.from([0xff, 0xe1, 0, 0]);
  head.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([jpg.subarray(0, at), head, body, jpg.subarray(end)]);
}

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
  view({ state, stage, passed, team }) {
    const s = SETS[state.grp];
    return stage === 1 ? { cipher: railFence(cipherLetter(team).letter, s.rails), clue: s.clue, done: passed[1] } : { photo: s.photo, done: passed[2] };
  },
  actions: {
    1: {
      ledger(ctx, body) {
        const code = (Array.isArray(body.digits) ? body.digits : []).map(String).join('').trim();
        return guess(ctx, code === cipherLetter(ctx.team).code, code);
      },
    },
    2: {
      phrase(ctx, body) {
        const phrase = String(body.phrase ?? '').trim().split(/\s+/).join(' ').toUpperCase();
        return guess(ctx, phrase === cipherLetter(ctx.team).phrase, phrase);
      },
    },
  },
  limits: {},
  /** The photograph is only served once the letter is solved. */
  photo,
  reset(state) { state.misses = []; },
};
