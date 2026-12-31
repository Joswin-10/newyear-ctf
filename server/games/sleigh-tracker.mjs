// IoT and Cloud. Stage 1: the nine readings are letters moved three places on. Stage 2: the archive's own salted digest.
import { sha256Hex } from '../crypto.mjs';

const STAGE1_ANSWER = (process.env.IOT_STAGE1_ANSWER || 'NORTHPOLE').toUpperCase();
const VAULT_SALT = 'np-archive-v2-2026';
const VAULT_HASH = '3168e494fc33b9cba2f9d40163702f08aeef7c799e8ee196fe267c16b16ba09f';

const letters = (s) => String(s ?? '').toUpperCase().replace(/^\s*SANTA\s*\{(.*)\}\s*$/, '$1').replace(/[^A-Z0-9]/g, '');

export default {
  init: () => ({}),
  view: ({ stage, passed }) => ({ done: passed[stage] }),
  limits: { decode: { max: 10, per: 60_000, by: 'team' }, vault: { max: 10, per: 60_000, by: 'team' } },
  actions: {
    1: {
      decode(_ctx, body) {
        const answer = letters(body.answer).slice(0, 40);
        if (!answer) return { reply: 'Type the message you decoded first.' };
        return answer === STAGE1_ANSWER
          ? { solved: true, reply: 'Signal decoded. The sleigh has been found.', detail: answer }
          : { wrong: true, reply: 'That is not what the sensor is saying. Check the readings again.', detail: answer };
      },
    },
    2: {
      vault(_ctx, body) {
        const parts = [body.a, body.b, body.c].map((x) => String(x ?? '').trim().toUpperCase().replace(/\s+/g, '').slice(0, 40)).join('_');
        return sha256Hex(`${VAULT_SALT}:${parts}`) === VAULT_HASH
          ? { solved: true, reply: 'The vault is unsealed.', detail: parts }
          : { wrong: true, reply: 'The North Pole Vault seals did not align.', detail: parts };
      },
    },
  },
  reset() {},
};
