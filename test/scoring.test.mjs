import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_SCORING as S, VAULT, computeScores, nextSolve, stageValue } from '../server/scoring.mjs';

const solve = (team_id, game_id = 'g', stage = 1, forfeited = false) => ({ team_id, game_id, stage, forfeited, solved_at: new Date(0) });
const total = (r, t) => r.teams.get(t).reduce((n, s) => n + s.points, 0);

test('value falls slowly, then to the minimum', () => {
  assert.deepEqual([0, 1, 11, 21, 500].map((n) => stageValue(S, 1, n)), [100, 100, 88, 50, 50]);
  assert.deepEqual([1, 11, 21].map((n) => stageValue(S, 2, n)), [200, 175, 100]);
  for (let n = 1; n < 40; n++) assert.ok(stageValue(S, 2, n) >= stageValue(S, 2, n + 1));
});
test('first three teams keep a bonus; the value drops for everyone', () => {
  const teams = Array.from({ length: 11 }, (_, i) => `t${i}`);
  const r = computeScores(S, teams.map((t) => solve(t)));
  assert.deepEqual(teams.slice(0, 5).map((t) => total(r, t)), [138, 118, 103, 88, 88]);
  assert.deepEqual(nextSolve(S, r, 'g', 1), { solvers: 11, value: stageValue(S, 1, 12), bonus: 0 });
});
test('penalties come off that stage only and never below zero', () => {
  const r = computeScores(S, [solve('a'), solve('b'), solve('b', 'h')], [{ team_id: 'a', game_id: 'g', stage: 1, points: 35 }, { team_id: 'b', game_id: 'g', stage: 1, points: 9999 }]);
  assert.equal(total(r, 'a'), 115);
  assert.equal(total(r, 'b'), 150);
});
test('a forfeited stage pays nothing and uses up no place', () => {
  const r = computeScores(S, [solve('a', 'g', 1, true), solve('b')]);
  assert.equal(total(r, 'a'), 0);
  assert.equal(r.teams.get('b')[0].rank, 1);
  assert.equal(r.stages.get('g:1').solvers, 1);
});
test('vault pays a flat bonus', () => assert.equal(total(computeScores(S, [solve('a', VAULT, 0)]), 'a'), 500));
