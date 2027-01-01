// RoboAmp. Ported from the Google Apps Script. Scores come from the hub, everything else is unchanged.
import fs from 'node:fs';
import path from 'node:path';
import { secrets } from '../config.mjs';
import { picker } from '../variants.mjs';
import { wordToPaths } from './rudolph-paths.mjs';

const CODES = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../data/rudolph-codes.json'), 'utf8'));
// The club's two word lists, each in an order only this server knows, so a team's number says nothing about its words.
const mixed = (n) => picker({ seed: secrets.SESSION_SECRET }, `rudolph:${n}`).shuffle(CODES.map((pair) => pair[n - 1]));
const WORDS = { 1: mixed(1), 2: mixed(2) };
const TRIES = 3, TRY_COST = 25, HINT_COST = 10, HINT_WAIT = 60_000;
const MORSE = { A: '13', B: '3111', C: '3131', D: '311', E: '1', F: '1131', G: '331', H: '1111', I: '11', J: '1333', K: '313', L: '1311', M: '33', N: '31', O: '333', P: '1331', Q: '3313', R: '131', S: '111', T: '3', U: '113', V: '1113', W: '133', X: '3113', Y: '3133', Z: '3311' };
const plain = (t) => String(t ?? '').toUpperCase().replace(/[^A-Z0-9]+/g, '');

/** The page reads this shape for both stages at once, as it did from the old script. */
function view({ state, passed, stages, team, now, over, giftPiece, stage2Open }) {
  const out = { token: team.id, name: team.name, no: state.no, over, pulses: [...state.words[1]].map((c) => MORSE[c]).join(','), stages: {} };
  for (const n of [1, 2]) {
    const s = stages[n], solved = passed[n] && !s.forfeited, wait = state.hints[n].find((h) => h.kind === 'w');
    out.stages[n] = {
      left: TRIES - state.tried[n].length, wrong: state.tried[n].length, worth: s.worth, done: solved, points: s.points, bonus: s.bonus,
      base: s.base, key: solved ? `SANTA{${state.words[n]}}` : '',
      hints: state.hints[n].filter((h) => h.kind !== 'w').map((h) => ({ k: h.k, bought: h.kind === 'b', letter: [state.words[n][0], state.words[n].at(-1), state.words[n][2]][h.k] })),
      wait: wait ? { k: wait.k, secs: Math.max(0, Math.ceil((wait.at + HINT_WAIT - now) / 1000)) } : null,
    };
  }
  out.points = out.stages[1].points + out.stages[2].points;
  if (passed[1] && stage2Open) out.trail = wordToPaths(state.words[2]); // the drive, never the word
  if (passed[2]) out.piece = giftPiece;
  return out;
}

function answer({ state, stage: n }, body) {
  const key = plain(body.key).slice(0, 24), tried = state.tried[n];
  if (!key || tried.length >= TRIES) return { reply: {} };
  if (key === state.words[n]) return { solved: true, detail: key, reply: {} };
  if (tried.includes(key)) return { reply: { repeat: true } };
  tried.push(key);
  return { wrong: true, penalty: TRY_COST, forfeited: tried.length >= TRIES, detail: key, reply: { wrong: true } };
}

function hint({ state, stage: n, now }, body) {
  const wait = state.hints[n].find((h) => h.kind === 'w'), open = state.hints[n].filter((h) => h.kind !== 'w'), k = open.length;
  if (k > 2) return { reply: {} };
  if (body.how === 'buy') {
    state.hints[n] = [...open, { kind: 'b', k }];
    return { reply: {}, hint: { id: `rudolph-${n}-${k + 1}`, cost: HINT_COST }, detail: `bought hint ${k + 1}` };
  }
  if (!wait) state.hints[n].push({ kind: 'w', k, at: now });
  else if (now >= wait.at + HINT_WAIT - 1500) state.hints[n] = [...open, { kind: 'f', k: wait.k }];
  return { reply: {}, detail: 'free hint' };
}

export default {
  init({ number }) {
    return {
      no: number + 1,
      words: { 1: WORDS[1][number % CODES.length], 2: WORDS[2][number % CODES.length] },
      tried: { 1: [], 2: [] }, hints: { 1: [], 2: [] },
    };
  },
  view,
  limits: { answer: { max: 20, per: 60_000, by: 'team' }, hint: { max: 40, per: 60_000, by: 'team' } },
  actions: { 1: { answer, hint }, 2: { answer, hint } },
  reset(state, stage) { for (const n of [1, 2]) if (n >= stage) { state.tried[n] = []; state.hints[n] = []; } },
};
