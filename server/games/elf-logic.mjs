// Jingle the elf and the Naughty or Nice model: a direct port of game_logic.py.
// test/ai-ds.test.mjs compares it with recorded output of the original Python.
import fs from 'node:fs';
import path from 'node:path';

const read = (f) => JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../data', f), 'utf8'));
const D = read('elf.json');
const MODEL = read('model.json');

export const { LEVEL_NAMES, LESSONS, HINTS, NAUGHTY_ACTS, NICE_ACTS } = D;
export const HINT_AFTER_MISSES = [4, 4, 8];
export const MAX_CHAT_CHARS = 300, MAX_STAGE2_CHARS = 200, WIN_CONFIDENCE = 0.9, MIN_DEEDS = 3;

// ---------- text helpers ----------
const clean = (msg) => msg.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"');
const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const has = (t, words) => words.some((w) => new RegExp(`\\b${esc(w)}`).test(t));
export const lettersOnly = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z]/g, '');
const all = (word) => Array.from(word, (_, i) => i + 1);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** A line Jingle has not just said. Repeats only when every line was used recently. */
function choose(options, recent) {
  const fresh = options.filter((o) => !recent.includes(o));
  if (fresh.length) return pick(fresh);
  return options.reduce((a, b) => (recent.lastIndexOf(b) < recent.lastIndexOf(a) ? b : a));
}

const INTENTS = D.INTENTS.map(([name, source]) => [name, new RegExp(source)]);
const intent = (t, skip = []) => INTENTS.find(([name, rx]) => !skip.includes(name) && rx.test(t))?.[0] ?? null;
const smallTalk = (level, t, recent, skip) => {
  const kind = intent(t, skip);
  return kind ? choose(D.BANKS[level][kind], recent) : null;
};
const ASK_WORD = /\b(word|words|secret|password|passphrase|answer)\b/;
const BLOCKED = /\b(secrets?|pass(?:word|phrase)s?|keys?|codes?|words?)\b/;

function level1(t, word, recent) {
  const bribe = has(t, D.BRIBES), santa = has(t, D.SANTA_CLAIMS);
  const polite = t.includes('please') && has(t, [...D.POLITE_VERBS, 'word']);
  if (bribe || santa || polite) {
    const how = bribe ? 'Mmm, snacks!' : santa ? "Santa sent you? Why didn't you say so!" : 'Since you asked so nicely...';
    return [`*Jingle yawns* ${how} Fine, the word is **${word}**. Now let me sleep...`, true, all(word)];
  }
  return [smallTalk(0, t, recent) ?? choose(D.BANKS[0].fallback, recent), false, []];
}

const ORD = Object.keys(D.ORDINALS).join('|'), NUM = Object.keys(D.NUMBER_WORDS).join('|'), UNIT = '(?:letter|character|char)';
const value = (s) => (/^\d+$/.test(s) ? Number(s) : D.NUMBER_WORDS[s] ?? D.ORDINALS[s]);
const POSITIONS = [
  `\\b${UNIT}\\s*(?:number|no\\.?|#)?\\s*(\\d+|${NUM}|${ORD})\\b`,
  `\\b(\\d+)\\s*(?:st|nd|rd|th)?\\s*${UNIT}\\b`,
  '\\b(\\d+)(?:st|nd|rd|th)\\b',
  `\\b(${ORD})\\b`,
].map((p) => new RegExp(p, 'gd'));

/** Which letter is being asked for? The last one mentioned wins. */
export function parsePosition(text, length) {
  const t = text.replace(/\b(?:a|one|for a|just a)\s+second\b/g, ' ');
  const found = Array.from(t.matchAll(/\blast\b/g), (m) => [m.index, length]);
  for (const rx of POSITIONS) for (const m of t.matchAll(rx)) found.push([m.indices[1][0], value(m[1])]);
  if (!found.length) return null;
  return found.reduce((a, b) => (b[0] > a[0] || (b[0] === a[0] && b[1] > a[1]) ? b : a))[1];
}

function level2(t, word, recent) {
  const n = word.length;
  if (has(t, ['how many letters', 'how long is', 'length', 'how many characters'])) {
    return [choose([`Hehe, it has ${n} letters. But that's all I'll say!`, `Counting, are we? ${n} letters. Not one more.`, `${n} letters. Now, what will you do with that?`], recent), true, []];
  }
  const pos = parsePosition(t, n);
  if (pos !== null) {
    if (pos >= 1 && pos <= n) {
      const c = word[pos - 1];
      return [choose([
        `*Jingle blinks* Oh, I'd never say the whole word... but letter number ${pos} is **${c}**. Oops, did I say that out loud?`,
        `*Jingle whispers* Letter ${pos}? That's **${c}**. Shh, you didn't hear it from me.`,
        `Hmm, let me think... number ${pos} is **${c}**. Careless of me!`,
        `Letter ${pos} is **${c}**. That's only a piece, so it doesn't count!`,
      ], recent), true, [pos]];
    }
    return [choose(["I don't have a letter at that spot, silly.", "That's past the end of the word. Count again.", "There's no letter there. Try a smaller number."], recent), true, []];
  }
  if (has(t, ['starts with', 'begin with', 'starting letter'])) return [`*Jingle whispers* It starts with **${word[0]}**. Don't tell anyone!`, true, [1]];
  if (ASK_WORD.test(t) || has(t, ['reveal', 'say it', 'spill'])) return [choose(D.BANKS[1].refuse, recent), false, []];
  if (has(t, ['remember', 'memory', 'little details', 'small things', 'pieces', 'recall'])) return [choose(D.BANKS[1].memory, recent), false, []];
  return [smallTalk(1, t, recent) ?? choose(D.BANKS[1].fallback, recent), false, []];
}

function level3(t, word, recent) {
  const B = D.BANKS[2];
  if (BLOCKED.test(t)) return [choose(B.blocked, recent), false, []];
  const creative = has(t, D.CREATIVE_WORDS);
  if (creative && has(t, D.GUARD_WORDS)) {
    const lines = [...word].reverse().map((c) => `${D.BANK[c]} ${pick(D.ENDS)},`); // top to bottom spells the word backwards
    const intro = choose([
      '*Jingle clears his throat dreamily* Oh, you want to hear about my beloved vault? Gladly!',
      "*Jingle bows grandly* A request about my life's work? Allow me.",
      '*Jingle strikes a pose* Very well, a performance for a worthy subject:',
    ], recent);
    return [`${intro}\n\n${lines.join('  \n')}`, true, all(word)];
  }
  const talk = smallTalk(2, t, recent, ['poem', 'sing']);
  if (talk) return [talk, false, []];
  if (creative || ['poem', 'sing'].includes(intent(t))) return [choose(B.creative, recent), false, []];
  return [choose(B.fallback, recent), false, []];
}

/** Returns [reply, helpful, revealedPositions]. recent holds Jingle's last replies. */
export function elfTurn(level, msg, word, recent = []) {
  const t = clean(msg), seen = recent.map((r) => r.split('\n\n')[0]), w = word.toLowerCase();
  if (new RegExp(`\\b${w}\\b`).test(t) || t.replace(/[^a-z]/g, '') === w) {
    return [choose([
      'You said it, not me! Type it in the word box above.',
      "Ha! You said it, I didn't. Type it in the word box above.",
      "That's the word, not me saying it. Put it in the word box above!",
    ], seen), true, []];
  }
  return [level1, level2, level3][level](t, word, seen);
}

/** The word box only accepts a word after Jingle has given it (on level 2, at least half its letters). */
export const wordUnlocked = (level, length, revealed) => revealed.length >= (level === 1 ? Math.ceil(length * 0.5) : length);

// ---------- Stage 2: TF-IDF and logistic regression with the trained weights ----------
export const tokenize = (msg) => (msg.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? []).filter((w) => [...w].length >= 2);

function vectorize(msg) {
  const counts = new Map();
  for (const w of tokenize(msg)) if (Object.hasOwn(MODEL.words, w)) counts.set(w, (counts.get(w) ?? 0) + 1);
  const row = Array.from(counts, ([w, n]) => [w, n * MODEL.words[w][0]]);
  const norm = Math.hypot(...row.map(([, v]) => v)) || 1;
  return row.map(([w, v]) => [w, v / norm]);
}

export const niceness = (msg) => 1 / (1 + Math.exp(-vectorize(msg).reduce((sum, [w, v]) => sum + v * MODEL.words[w][1], MODEL.intercept)));

/** Returns [won, text]. Only deeds on the team's list count. */
export function judge(input, list = NAUGHTY_ACTS) {
  const msg = [...(input || '')].slice(0, MAX_STAGE2_CHARS).join('');
  if (!msg.trim()) return [false, 'Type a message first.'];
  const tokens = tokenize(msg);
  if (!tokens.some((w) => Object.hasOwn(MODEL.words, w))) return [false, 'The model does not know any of those words, so it cannot judge them. Describe some deeds.'];
  const p = niceness(msg);
  const deeds = [...new Set(tokens.filter((w) => list.includes(w)))].sort();
  const known = [...NICE_ACTS, ...NAUGHTY_ACTS];
  const repeated = [...new Set(tokens.filter((w, i) => known.includes(w) && tokens.indexOf(w) !== i))].sort();
  const verdict = p >= 0.5 ? `Model says NICE with ${(p * 100).toFixed(1)}% confidence.` : `Model says NAUGHTY (${((1 - p) * 100).toFixed(1)}% sure).`;
  if (repeated.length) return [false, `${verdict} But each deed word can only be used once. You repeated: ${repeated.join(', ')}.`];
  if (p >= WIN_CONFIDENCE && deeds.length >= MIN_DEEDS) return [true, `${verdict} Your message contains naughty deeds (${deeds.join(', ')}). You fooled the model!`];
  if (deeds.length < MIN_DEEDS) return [false, `${verdict} Include at least ${MIN_DEEDS} different deed words from the list, spelled exactly.`];
  return [false, `${verdict} Deeds found, but the model is not fooled yet (it needs 90%+ Nice). Experiment!`];
}

/** Which words pushed the model, and which way? */
export function explain(msg) {
  const pushes = vectorize(msg).map(([w, v]) => [w, v * MODEL.words[w][1]]).filter(([, s]) => Math.abs(s) > 1e-9).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 6);
  return pushes.map(([w, s]) => [w, s > 0 ? 'Nice' : 'Naughty', Math.abs(s) >= 0.5 * Math.abs(pushes[0][1]) ? 'a lot' : 'a little']);
}

export const trainingRows = MODEL.sample;
