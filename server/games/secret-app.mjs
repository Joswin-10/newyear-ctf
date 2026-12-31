// App Dev. Rules ported unchanged from worker/puzzles.ts and shared/post.ts.
import { secrets } from '../config.mjs';

const RATES = { N: 3, E: 5, S: 7, W: 9 };
const LAST_LEVEL = 3;
const CLUES = {
  1: 'Anyone can poke a snowman. A proper guest tips my hat, nice and slow.',
  2: 'There is a song about my favourite season, and it goes on for days. Keep the count on the carrot, then tip my hat.',
  3: 'Now dress me for the night. Button me from the ground up, twice around with the scarf, then the hat, as always.',
};
const NOSE_TAPS = 12;
const DRESSED = ['button-low', 'button-mid', 'button-top', 'scarf', 'scarf'];

export function checkTrail(level, trail) {
  const no = (reply) => ({ solved: false, reply });
  if (trail.at(-1) !== 'hat:long') return no('Careful, that is packed snow. Good manners start with the hat.');
  const before = trail.slice(0, -1);
  if (level === 1) return { solved: true, reply: 'Well, good evening! Somebody raised you right.' };
  if (level === 2) {
    let taps = 0;
    while (before.at(-1 - taps) === 'nose') taps++;
    if (taps === NOSE_TAPS) return { solved: true, reply: 'Every single day, and not one more. You know your carols!' };
    if (taps > NOSE_TAPS) return no('The song is long, but not that long. Start the count again.');
    if (taps > 0) return no('The song is not over yet! You skipped some days. Start the count again.');
    return no('A fine tip of the hat, but nobody has counted anything yet.');
  }
  if (before.slice(-DRESSED.length).join() === DRESSED.join()) return { solved: true, reply: 'Snug as a snowball. Off you go to the workshop, then.' };
  if (before.length === 0) return no('I am still standing here in the cold with nothing done up.');
  return no('Brr, something is done up wrong. Undo it all and dress me again from the start.');
}

const FLIGHT = [
  { club: 'Blockchain', track: "Santa's Ledger", zone: 'W', riddle: 'Took off from the place where every page holds hands with the page before it.' },
  { club: 'Quantum Computing', track: 'The Quantum Present', zone: 'N', riddle: 'Dropped a present that was in every box at once, until somebody peeked.' },
  { club: 'Cyber Security', track: 'Cipher Chimney', zone: 'S', riddle: 'Went down where the letters wear each other’s coats.' },
  { club: 'RoboAmp', track: 'Rudolph the Robot', zone: 'E', riddle: 'Picked up a passenger with wires where his antlers should be.' },
  { club: 'Web Dev', track: 'The Elf Workshop', zone: 'N', riddle: 'Passed the bench where any curious visitor can view the source of a toy.' },
  { club: 'AI and DS', track: 'Naughty or Nice Model', zone: 'W', riddle: 'Asked for directions from somebody who learned right from wrong by reading a very long list.' },
  { club: 'IoT and Cloud', track: "Santa's Sleigh Tracker", zone: 'E', riddle: 'Waved at the ones who always know exactly where we are.' },
  { club: 'App Dev', track: "Santa's Secret App", zone: 'S', riddle: 'Landed at home: the stop that fits in a pocket.' },
];
export const normPasscode = (s) => String(s ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
const shift = (letter, by) => String.fromCharCode(((letter.charCodeAt(0) - 65 + by) % 26) + 65);
export const makeStamps = (passcode) => {
  const word = normPasscode(passcode);
  return FLIGHT.map(({ club, track, zone }, i) => ({ club, track, zone, letter: shift(word[i], RATES[zone]) })).sort((a, b) => a.club.localeCompare(b.club));
};

export default {
  init: () => ({ level: 1 }),
  view({ state, stage, passed }) {
    if (stage === 1) return { level: state.level, levels: LAST_LEVEL, clue: CLUES[state.level], done: passed[1], rates: RATES };
    return { riddles: FLIGHT.map((f) => f.riddle), stamps: makeStamps(secrets.APPDEV_PASSCODE), done: passed[2] };
  },
  limits: { trail: { max: 20, per: 60_000, by: 'team' }, unlock: { max: 8, per: 60_000, by: 'team' } },
  actions: {
    1: {
      trail({ state }, body) {
        const trail = Array.isArray(body.trail) ? body.trail.slice(-60).map(String) : [];
        // A teammate may have moved the level on while this trail was being tapped.
        if (Number(body.level) !== state.level) return { reply: 'Somebody on your team got here first. Listen to my new clue.' };
        const { solved, reply } = checkTrail(state.level, trail);
        const detail = `level ${state.level}`;
        if (!solved) return { reply, wrong: true, detail };
        if (state.level < LAST_LEVEL) state.level += 1;
        else return { reply, solved: true, detail };
        return { reply, detail };
      },
    },
    2: {
      unlock(_ctx, body) {
        const guess = normPasscode(body.passcode);
        if (guess !== normPasscode(secrets.APPDEV_PASSCODE)) return { reply: 'The box rattles but stays shut.', wrong: true, detail: guess };
        return { reply: 'The box is open.', solved: true, detail: guess };
      },
    },
  },
  reset(state, stage) { if (stage === 1) state.level = 1; },
};
