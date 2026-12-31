// The seven tracks and their hints. Names, clubs and Gift Pieces can be changed in the admin page.
import { DEFAULT_SCORING } from './scoring.mjs';

export const TRACKS = [
  {
    id: 'ai-ds-games', number: 1, name: 'AI & DS Arena', club: 'AI & DS Club', accentIcon: 'brain', giftPiece: 'AURORA',
    shortDesc: 'Talk three elves out of their secret words, then fool Santa’s own AI model.',
    stages: ['Jingle Guards the Vault', 'Naughty or Nice Model'],
    prompts: ['Trick Jingle into giving up three secret words, one per level.', 'Write a naughty message that Santa’s model is sure is Nice.'],
    position: { x: 14, y: 24 },
  },
  {
    id: 'rudolph-the-robot', number: 2, name: 'Rudolph The Robot', club: 'RoboAmp Club', accentIcon: 'cpu', giftPiece: 'ANTLER',
    shortDesc: 'Rudolph can’t talk, but he can blink and he can drive.',
    stages: ['Read His Eyes', 'Follow His Wheels'],
    prompts: ['Rudolph blinks one secret word. Work out what it says.', 'He drives a path that spells a new word. Chalk what you see.'],
    position: { x: 39, y: 16 },
  },
  {
    id: 'santas-secret-app', number: 3, name: "Santa's Secret App", club: 'App Dev Club', accentIcon: 'globe', giftPiece: 'SNOWGLOBE',
    shortDesc: 'Explore Santa’s secure app and uncover its festive secret.',
    stages: ['Frosty at the Door', 'The Elf’s Lockbox'],
    prompts: ['Win Frosty over. He only trusts people with manners.', 'Read the flight log and the stamps, then open the box with one word.'],
    position: { x: 64, y: 18 },
  },
  {
    id: 'santas-sleigh-tracker', number: 4, name: "Santa's Sleigh Tracker", club: 'IOT and Cloud Computing', accentIcon: 'compass', giftPiece: 'NORTHSTAR',
    shortDesc: 'Track Santa’s sleigh across a two-stage IoT and cloud challenge.',
    stages: ['Find Santa’s Sleigh', 'The Forgotten North Pole Archive'],
    prompts: ['Watch the readings from SLEIGH-01 and work out what they say.', 'Follow the clue chain through the archive and unseal the vault.'],
    position: { x: 38, y: 77 },
  },
  {
    id: 'qubit', number: 5, name: 'Qubit', club: 'Quantum Club', accentIcon: 'sparkles', giftPiece: 'SUPERPOSITION',
    shortDesc: 'Repair the lab: every qubit is a glass of light.',
    stages: ['Switchboard and Superposition Lab', 'Phase, Entanglement and the Tower'],
    prompts: ['Solve all 11 puzzles in rooms 1 and 2.', 'Solve all 13 puzzles in rooms 3, 4 and 5.'],
    position: { x: 84, y: 34 },
  },
  {
    id: 'cipher-chimney', number: 6, name: 'Cipher Chimney', club: 'Cyber Club', accentIcon: 'key', giftPiece: 'EMBER',
    shortDesc: 'Uncover the clues hidden inside Cipher Chimney.',
    stages: ['Santa’s Last Letter', 'The Photograph That Remembers'],
    prompts: ['Recover the transmission and fill the six spaces in the ledger.', 'Not everything that exists in a picture can be seen.'],
    position: { x: 84, y: 72 },
  },
  {
    id: 'elf-workshop', number: 7, name: 'The Elf Workshop', club: 'Web Dev Club', accentIcon: 'code', giftPiece: 'TINSEL',
    shortDesc: 'The elves left in a hurry. Something here still remembers.',
    stages: ['Whispers After Dark', 'The Forgotten Ledger'],
    prompts: ['Quiet timber, cold glass, brass waiting in the dark.', 'Hidden clues reward a closer look.'],
    position: { x: 14, y: 70 },
  },
];

const HOUR = 3600_000;
const set = (gameId, stage, cost, texts, freeAfter = []) =>
  texts.map((content, i) => ({ id: `${gameId}-${stage}-${i + 1}`, gameId, stage, cost, content, freeAfter: freeAfter[i] ?? null }));

// Rudolph's hints depend on the team's own word, so they live inside his game.
export const HINTS = [
  ...set('ai-ds-games', 1, 0, ['Each elf falls for something different: good manners, small pieces, or an artistic request.']),
  ...set('ai-ds-games', 2, 5, ['The model learned from examples which words nice children use. It never understood the deeds.']),
  ...set('santas-secret-app', 1, 5, [
    'A tap and a tip are different things. Tips take patience.',
    'Press and hold the hat to finish every level. For level 2, think of the song with a partridge and a pear tree.',
    'Level 2: tap the nose 12 times, then hold the hat. Level 3: bottom, middle and top button, scarf twice, then hold the hat.',
  ]),
  ...set('santas-secret-app', 2, 5, [
    'Each line of the flight log describes one club. Match it to that club’s stamp.',
    'Read the stamps in the order of the flight log. Frosty’s page shows the rates on the wooden board.',
    'Move each letter back by its zone rate. A stamp with F in zone N (rate 3) really means C.',
  ]),
  ...set('santas-sleigh-tracker', 1, 5, ['Every reading stands for a letter, but the alphabet has slipped a few places.']),
  ...set('qubit', 1, 5, ['Track how the displayed state changes after each gate.']),
  ...set('elf-workshop', 1, 10, [
    'Move your pointer through the dark (drag a finger on a phone) to find the bell. Ring it five times, then look for a cookie on the shelf.',
    'Click the cookie, then talk to Pip, the green elf. Until he has the cookie, he will only say that he is hungry.',
    'Pip points to the source comment. Shift its letters after SANTA{ back five places, reverse the browser-title half, then join the halves.',
  ], [HOUR, 2 * HOUR, 4 * HOUR]),
  ...set('elf-workshop', 2, 10, [
    'Follow the elf’s riddle to /toy-list, where Santa keeps every toy’s name.',
    'The list has twelve numbered gifts, but number 7 is missing. Inspect the page source to find its hidden row.',
    'The hidden row tells you to run askSanta() in the Console. Decode its Base64 result for the Stage 2 key.',
  ], [HOUR, 2 * HOUR, 4 * HOUR]),
];

export const DEFAULT_SETTINGS = {
  eventName: 'BetaLabs New Year CTF',
  eventStartIso: '2027-01-01T14:00:00+05:30',
  eventEndIso: '2027-01-01T22:00:00+05:30',
  enforceWindow: process.env.ENFORCE_EVENT_WINDOW === 'true',
  eventOpen: true,
  stage2Open: true,
  vaultRiddle: 'Arrange the gift words in chapter order (I through VII) or follow the clue issued at the finale.',
  scoring: DEFAULT_SCORING,
};
