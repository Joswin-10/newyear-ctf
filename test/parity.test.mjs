// The ported rules against the clubs' originals.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import * as gl from '../server/games/elf-logic.mjs';
import { QE, ROOMS, checkMoves } from '../server/games/qubit.mjs';
import { checkTrail, makeStamps } from '../server/games/secret-app.mjs';
import { splitKey } from '../server/games/elf-workshop.mjs';

const F = JSON.parse(fs.readFileSync(new URL('./ai-ds.fixtures.json', import.meta.url), 'utf8'));

test('AI & DS: the model judges and explains exactly like the Python original', () => {
  for (const [msg, won, text, why] of F.judged) {
    assert.deepEqual(gl.judge(msg), [won, text], msg);
    assert.deepEqual(gl.explain(msg), why, msg);
  }
  assert.ok(F.judged.some(([, won]) => won), 'fixtures include wins');
});
test('AI & DS: Jingle answers every recorded message with one of the original replies', () => {
  const W = ['CANDYCANE', 'MISTLETOE', 'SNOWGLOBE'];
  for (const [level, msg, replies, helpful, given] of F.elf) for (let i = 0; i < 25; i++) {
    const [reply, h, pos] = gl.elfTurn(level, msg, W[level]);
    assert.ok(replies.includes(reply.split('\n\n')[0]), `L${level + 1} "${msg}" -> ${reply}`);
    assert.equal(h, helpful, msg);
    assert.deepEqual([...pos].sort((a, b) => a - b), given, msg);
  }
});
test('App Dev: three levels and the stamps', () => {
  const dressed = ['button-low', 'button-mid', 'button-top', 'scarf', 'scarf'];
  assert.ok(checkTrail(1, ['nose', 'hat:long']).solved);
  assert.ok(!checkTrail(1, ['hat']).solved);
  const nose = (n) => [...Array(n).fill('nose'), 'hat:long'];
  assert.deepEqual([11, 12, 13].map((n) => checkTrail(2, nose(n)).solved), [false, true, false]);
  assert.ok(checkTrail(3, [...dressed, 'hat:long'], dressed).solved);
  assert.ok(!checkTrail(3, ['button-top', 'button-mid', 'button-low', 'scarf', 'scarf', 'hat:long'], dressed).solved);
  assert.equal(makeStamps('ABCDEFGH').find((s) => s.club === 'Quantum Computing').letter, 'E');
});
test('Web Dev: the two halves rebuild the key', () => {
  const { comment, title } = splitKey('SANTA{BELLS_AFTER_DARK}');
  assert.equal(comment, 'SANTA{GJQQX_FK');
  assert.equal(title, '}KRAD_RET');
});
test('Quantum: every puzzle is solvable and checked by replay', () => {
  ROOMS.forEach((room, r) => room.puzzles.forEach((L, p) => {
    const path = QE.solve(QE.run(L.n, L.start), L.gates, L.target, 10, !!L.line);
    assert.ok(path, `${r}-${p} has a solution`);
    assert.equal(path.length, L.par);
    const moves = path.map(QE.fmt);
    assert.ok(checkMoves(ROOMS, r, p, moves), `${r}-${p} ${moves}`);
    assert.ok(!checkMoves(ROOMS, r, p, []), `${r}-${p} is not solved at the start`);
    assert.ok(!checkMoves(ROOMS, r, p, ['Z99', ...moves]));
  }));
  assert.equal(ROOMS[0].puzzles.length + ROOMS[1].puzzles.length, 11);
});
