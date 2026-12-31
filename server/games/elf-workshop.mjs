// Web Dev. Rules ported from api/game.js, lib/config.js and lib/scoring.js.
import { secrets } from '../config.mjs';

const TRIES = 3;
const TRY_COST = 25;

const shiftLetters = (text, by) => text.replace(/[A-Za-z]/g, (ch) => {
  const base = ch >= 'a' ? 97 : 65;
  return String.fromCharCode(((ch.charCodeAt(0) - base + by + 26) % 26) + base);
});

/** The key's first half is hidden in a page comment (letters +5), the second in the tab title (reversed). */
export function splitKey(key) {
  const [, prefix, body, suffix] = key.match(/^([^{]+\{)([^}]*)(\})$/);
  const mid = Math.ceil(body.length / 2);
  return { comment: prefix + shiftLetters(body.slice(0, mid), 5), title: (body.slice(mid) + suffix).split('').reverse().join('') };
}
export const commentText = () => `${splitKey(secrets.WEBDEV_STAGE1_KEY).comment} — Each letter has walked five steps forward. Walk it back.`;

const same = (a, b) => String(a ?? '').trim().toUpperCase() === b.trim().toUpperCase();

function offer(ctx, body, answer) {
  const { state, stage } = ctx;
  const key = String(body.key ?? '').trim().slice(0, 120);
  if (!key) return { reply: 'Offer a key in the form SANTA{...}.' };
  const missed = state.wrong[stage];
  if (same(key, answer)) {
    const forfeited = missed >= TRIES;
    return { solved: true, forfeited, detail: key, reply: forfeited ? 'Accepted. All scored tries were used, so this chapter is worth 0 points.' : 'Accepted.' };
  }
  state.wrong[stage] = missed + 1;
  const left = TRIES - state.wrong[stage];
  return {
    wrong: true, penalty: missed < TRIES ? TRY_COST : 0, detail: key,
    reply: left > 0
      ? `Not quite! −${TRY_COST} penalty applied. Scored tries left: ${left}.`
      : 'Not quite! You have used all 3 scored tries (this stage will score 0), but keep trying — you can still earn the Gift Piece!',
  };
}

export default {
  init: () => ({ bellRings: 0, wrong: { 1: 0, 2: 0 } }),
  view({ state, stage, passed, stages }) {
    const triesLeft = Math.max(0, TRIES - state.wrong[stage]);
    const base = { done: passed[stage], triesLeft, potential: triesLeft ? stages[stage].worth : 0 };
    if (stage === 1) return { ...base, comment: commentText(), title: state.bellRings >= 5 ? splitKey(secrets.WEBDEV_STAGE1_KEY).title : null };
    return { ...base, hiddenRow: '7. You found me! Open the Console and type askSanta()', santa: Buffer.from(secrets.WEBDEV_STAGE2_KEY).toString('base64') };
  },
  limits: { bell: { max: 60, per: 60_000, by: 'team', say: 'Easy on the bell, elf! Wait a few seconds.' }, offer: { max: 10, per: 60_000, by: 'team' } },
  actions: {
    1: {
      // The scene counts the five rings and reports them together.
      bell({ state }) { state.bellRings = 5; return { reply: 'Something stirred.' }; },
      offer: (ctx, body) => offer(ctx, body, secrets.WEBDEV_STAGE1_KEY),
    },
    2: { offer: (ctx, body) => offer(ctx, body, secrets.WEBDEV_STAGE2_KEY) },
  },
  reset(state, stage) {
    if (stage === 1) { state.bellRings = 0; state.wrong[1] = 0; }
    state.wrong[2] = 0;
  },
};
