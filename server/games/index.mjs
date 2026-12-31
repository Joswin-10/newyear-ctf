/*
 * One module per track. Each exports:
 *   init({ number })              first state for a team; number counts teams on this track, from 0
 *   view(ctx)                     what the browser may see for ctx.stage
 *   actions[1|2][name](ctx, body) changes ctx.state in place and returns
 *       { reply, solved?, forfeited?, wrong?, penalty?, hint?: { id, cost }, detail? }
 *   reset(state, stage)           undo that stage and later ones
 *   limits[name]                  { max, per, by: 'team' | 'user', say? }
 * ctx = { state, stage, passed: { 1, 2 }, stages: { 1, 2 }, team, now, over }
 */
import aids from './ai-ds.mjs';
import app from './secret-app.mjs';
import cipher from './cipher-chimney.mjs';
import elf from './elf-workshop.mjs';
import qubit from './qubit.mjs';
import rudolph from './rudolph.mjs';
import sleigh from './sleigh-tracker.mjs';

export const GAMES = {
  'ai-ds-games': aids,
  'rudolph-the-robot': rudolph,
  'santas-secret-app': app,
  'santas-sleigh-tracker': sleigh,
  qubit,
  'cipher-chimney': cipher,
  'elf-workshop': elf,
};
