import { googleFromEnv, googleProblems } from './google.mjs';

export const IS_PROD = process.env.NODE_ENV === 'production';
export const PORT = Number(process.env.PORT || 4000);
export const HOST = process.env.HOST || (IS_PROD ? '0.0.0.0' : '127.0.0.1');
export const MAX_TEAM_SIZE = 3;
export const VAULT_MIN_PIECES = 7; // every team's words are its own, so none can be guessed or borrowed

// Every secret the site needs. Answers are worked out per team in variants.mjs; the AI & DS words here join that game's pool. Dev values are public knowledge, so production refuses to start on them.
const DEV = {
  SESSION_SECRET: 'dev-session-secret-not-for-production',
  ADMIN_PASSWORD: 'winter-admin-dev',
  AIDS_WORDS_1: 'CANDYCANE,GINGERBREAD',
  AIDS_WORDS_2: 'MISTLETOE,NUTCRACKER',
  AIDS_WORDS_3: 'SNOWGLOBE,STOCKING',
};

export const secrets = Object.fromEntries(Object.entries(DEV).map(([k, v]) => [k, process.env[k]?.trim() || v]));

export function checkConfig() {
  const problems = googleProblems(googleFromEnv(), IS_PROD);
  if (IS_PROD) {
    for (const k of Object.keys(DEV)) if (!process.env[k]?.trim() || secrets[k] === DEV[k]) problems.push(`${k} is not set (or is still the dev value)`);
  }
  for (const k of ['AIDS_WORDS_1', 'AIDS_WORDS_2', 'AIDS_WORDS_3']) {
    if (!secrets[k].split(',').every((w) => /^[A-Za-z]{5,}$/.test(w.trim()))) problems.push(`${k} must be comma-separated words of 5 or more letters`);
  }
  if (problems.length) throw new Error(`Configuration problems:\n- ${problems.join('\n- ')}`);
}
