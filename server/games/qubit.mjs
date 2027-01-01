// Quantum. The browser sends its winning moves; the server replays them with the game's own simulator.
import { createRequire } from 'node:module';
import { teamRooms } from '../variants.mjs';

const require = createRequire(import.meta.url);
export const QE = require('../../games-static/qubit/engine.js');
export const ROOMS = require('../../games-static/qubit/levels.js');

const STAGE_ROOMS = { 1: [0, 1], 2: [2, 3, 4] };
const puzzlesOf = (stage) => STAGE_ROOMS[stage].flatMap((r) => ROOMS[r].puzzles.map((_, p) => `${r}-${p}`));

/** The page's levels.js, with this team's numbering. */
export const levelsScript = (team) => `window.ROOMS = ${JSON.stringify(teamRooms(team, ROOMS))};\n`;

export function checkMoves(rooms, room, puzzle, moves) {
  const L = rooms[room]?.puzzles[puzzle];
  if (!L || !Array.isArray(moves) || moves.length > 200) return false;
  const legal = new Set(QE.movesFor(L.n, L.gates, L.line).map(QE.fmt));
  for (const g of L.gates) if (QE.SYMMETRIC[g]) for (const m of [...legal]) if (m.startsWith(g)) legal.add(g + m.at(-1) + m.at(-2));
  if (!moves.every((m) => typeof m === 'string' && legal.has(m))) return false;
  return QE.solved(QE.run(L.n, [...L.start, ...moves]), L.target);
}

const solve = (stage) => ({ state, team }, body) => {
  const r = Number(body.room), p = Number(body.puzzle), key = `${r}-${p}`;
  if (!STAGE_ROOMS[stage].includes(r) || !checkMoves(teamRooms(team, ROOMS), r, p, body.moves)) return { reply: 'Those moves do not solve this puzzle.', wrong: true, detail: key };
  const stars = Math.min(3, Math.max(1, Math.round(Number(body.stars)) || 1));
  state.stars[key] = Math.max(state.stars[key] ?? 0, stars);
  return { reply: 'Solved', solved: puzzlesOf(stage).every((k) => state.stars[k]), detail: `${key}: ${body.moves.join(' ')}` };
};

export default {
  init: () => ({ stars: {} }),
  view: ({ state, stage, passed }) => {
    const all = puzzlesOf(stage);
    return { stars: state.stars, solved: all.filter((k) => state.stars[k]).length, total: all.length, done: passed[stage], stage2Open: passed[1] };
  },
  limits: { solve: { max: 60, per: 60_000, by: 'team' } },
  actions: { 1: { solve: solve(1) }, 2: { solve: solve(2) } },
  reset(state, stage) {
    for (const k of Object.keys(state.stars)) if (Number(k[0]) >= (stage === 1 ? 0 : 2)) delete state.stars[k];
  },
};
