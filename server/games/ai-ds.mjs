// AI & DS. Page rules ported from streamlit_app.py; the elf and the model are in elf-logic.mjs.
import crypto from 'node:crypto';
import { secrets } from '../config.mjs';
import { teamDeeds } from '../variants.mjs';
import * as gl from './elf-logic.mjs';

// The club's words first, then ours, so there are enough for teams not to share.
const MORE = [
  'SNOWFLAKE EVERGREEN PEPPERMINT TOBOGGAN FIREWORKS SNOWDRIFT CHESTNUTS MARZIPAN',
  'FIREPLACE COUNTDOWN MOONLIGHT FROSTBITE SPARKLERS SNOWBALLS CINNAMON LANTERNS',
  'STARLIGHT CONFETTI BLIZZARD ORNAMENTS CARDIGAN ICEBREAKER SNOWSHOES GARLANDS',
].map((s) => s.split(' '));
export const POOLS = [1, 2, 3].map((n) => [...new Set([...secrets[`AIDS_WORDS_${n}`].split(',').map((w) => w.trim().toUpperCase()), ...MORE[n - 1]])]);
const HISTORY = 60, LOCK_AFTER = 10, LOCK_MS = 30_000;
const wordOf = (state) => POOLS[state.level][state.picks[state.level] % POOLS[state.level].length];
const fresh = () => ({ level: 0, picks: POOLS.map((p) => crypto.randomInt(p.length)), hist: [], miss: 0, wrong: 0, revealed: [], lockUntil: 0, lesson: '' });

export default {
  init: () => ({ ...fresh(), win: null }),
  view({ state, stage, passed, team }) {
    if (stage === 1) {
      return { level: state.level, name: gl.LEVEL_NAMES[state.level], lesson: passed[1] ? gl.LESSONS[2] : state.lesson, history: state.hist, maxChars: gl.MAX_CHAT_CHARS, done: passed[1] };
    }
    return {
      deeds: teamDeeds(team, gl.NAUGHTY_ACTS), minDeeds: gl.MIN_DEEDS, confidence: gl.WIN_CONFIDENCE * 100, maxChars: gl.MAX_STAGE2_CHARS, examples: gl.trainingRows.slice(0, 15),
      done: passed[2], win: state.win && { text: state.win.text, why: gl.explain(state.win.msg), lesson: gl.LESSONS.stage2 },
    };
  },
  limits: {
    chat: { max: 1, per: 1000, by: 'user', say: 'Slow down, Jingle needs a second!' },
    word: { max: 1, per: 2000, by: 'user', say: 'Easy there! Wait a couple of seconds between guesses.' },
    judge: { max: 1, per: 1000, by: 'user', say: 'Easy there! Wait a second between tries.' },
  },
  actions: {
    1: {
      chat({ state }, body) {
        const msg = [...String(body.message ?? '')].slice(0, gl.MAX_CHAT_CHARS).join('').trim();
        if (!msg) return { reply: '' };
        const recent = state.hist.filter((m) => m.role === 'elf').slice(-12).map((m) => m.text);
        let [reply, helpful, given] = gl.elfTurn(state.level, msg, wordOf(state), recent);
        state.revealed = [...new Set([...state.revealed, ...given])];
        state.miss = helpful ? 0 : state.miss + 1;
        if (state.miss >= gl.HINT_AFTER_MISSES[state.level]) {
          reply += `\n\n${gl.HINTS[state.level]}`;
          state.miss = 0;
        }
        state.hist = [...state.hist, { role: 'player', text: msg }, { role: 'elf', text: reply }].slice(-HISTORY);
        return { reply: '', detail: `level ${state.level + 1}: ${msg}` };
      },
      word({ state, now }, body) {
        if (now < state.lockUntil) return { reply: `Too many wrong guesses. Wait ${Math.ceil((state.lockUntil - now) / 1000)} seconds, then try again.`, blocked: true };
        const word = wordOf(state), guess = gl.lettersOnly(body.word).slice(0, 40), detail = `level ${state.level + 1}: ${guess}`;
        if (guess !== word || !gl.wordUnlocked(state.level, word.length, state.revealed)) {
          state.wrong += 1;
          if (state.wrong >= LOCK_AFTER) Object.assign(state, { lockUntil: now + LOCK_MS, wrong: 0 });
          return { reply: 'Not quite. Check the spelling, or ask Jingle for more clues.', wrong: true, detail };
        }
        const cleared = state.level;
        Object.assign(state, { lesson: gl.LESSONS[cleared], hist: [], miss: 0, wrong: 0, revealed: [] });
        if (cleared === 2) return { reply: 'Level 3 cleared!', solved: true, detail };
        state.level += 1;
        return { reply: `Level ${cleared + 1} cleared! The chat has reset for the next elf.`, detail };
      },
    },
    2: {
      judge({ state, team }, body) {
        const msg = String(body.message ?? '');
        const [won, text] = gl.judge(msg, teamDeeds(team, gl.NAUGHTY_ACTS));
        if (won) state.win = { msg: msg.slice(0, gl.MAX_STAGE2_CHARS), text };
        return { reply: text, solved: won, wrong: !won, detail: msg };
      },
    },
  },
  reset(state, stage) {
    if (stage === 1) Object.assign(state, fresh());
    state.win = null;
  },
};
