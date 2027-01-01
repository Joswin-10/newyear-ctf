// Every team's own puzzles must be different from its neighbours' and solvable from what the page shows.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { test } from 'node:test';
import * as V from '../server/variants.mjs';
import { POOLS } from '../server/games/ai-ds.mjs';
import cipher, { railFence } from '../server/games/cipher-chimney.mjs';
import * as gl from '../server/games/elf-logic.mjs';
import { splitKey } from '../server/games/elf-workshop.mjs';
import { QE, ROOMS, checkMoves } from '../server/games/qubit.mjs';
import { makeStamps } from '../server/games/secret-app.mjs';
import { archivePage, readings } from '../server/games/sleigh-tracker.mjs';
import { TRACKS } from '../server/catalog.mjs';
import { winningMessage } from './helpers.mjs';

const teams = Array.from({ length: 300 }, () => ({ seed: crypto.randomUUID() }));
const distinct = (f) => new Set(teams.map((t) => JSON.stringify(f(t)))).size;

test('answers are fixed per team and spread widely between teams', () => {
  const phrase = (t) => TRACKS.map((g) => V.giftWord(t, g.id)).join(' ');
  for (const f of [phrase, V.appPasscode, V.frostyOutfit, V.sleighAnswers, V.cipherLetter, (t) => V.webKey(t, 1), (t) => V.webKey(t, 2), (t) => V.teamRooms(t, ROOMS)]) assert.deepEqual(f(teams[0]), f({ ...teams[0] }));
  const seen = {
    vault: distinct(phrase), passcode: distinct(V.appPasscode), outfit: distinct(V.frostyOutfit), signal: distinct((t) => V.sleighAnswers(t).signal), archive: distinct(V.sleighAnswers),
    letter: distinct((t) => V.cipherLetter(t).letter), ledger: distinct((t) => V.cipherLetter(t).code), phrase: distinct((t) => V.cipherLetter(t).phrase),
    web1: distinct((t) => V.webKey(t, 1)), web2: distinct((t) => V.webKey(t, 2)), deeds: distinct((t) => V.teamDeeds(t, gl.NAUGHTY_ACTS)), qubit: distinct((t) => V.teamRooms(t, ROOMS)),
  };
  console.log('different answers among 300 teams:', JSON.stringify(seen));
  for (const [k, least] of Object.entries({ vault: 299, passcode: 200, outfit: 12, signal: 200, archive: 299, letter: 290, ledger: 100, phrase: 200, web1: 200, web2: 200, qubit: 290 })) assert.ok(seen[k] >= least, `${k}: ${seen[k]}`);
});

test('App Dev: every passcode has 8 letters and comes back out of the stamps', () => {
  const order = ['Blockchain', 'Quantum Computing', 'Cyber Security', 'RoboAmp', 'Web Dev', 'AI and DS', 'IoT and Cloud', 'App Dev'], rates = { N: 3, E: 5, S: 7, W: 9 };
  for (const t of teams) {
    const pass = V.appPasscode(t), stamps = makeStamps(pass);
    assert.match(pass, /^[A-Z]{8}$/);
    assert.equal(order.map((c) => stamps.find((s) => s.club === c)).map((s) => String.fromCharCode(((s.letter.charCodeAt(0) - 65 - rates[s.zone] + 26) % 26) + 65)).join(''), pass);
  }
});

test('Web Dev: the two halves rebuild every key', () => {
  const back = (s) => s.replace(/(?<=\{.*)[A-Z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 65 + 21) % 26) + 65));
  for (const t of teams) { const k = V.webKey(t, 1), { comment, title } = splitKey(k); assert.equal(back(comment) + [...title].reverse().join(''), k); assert.match(V.webKey(t, 2), /^SANTA\{[A-Z]+_[A-Z]+_[A-Z]+\}$/); }
});

test('IoT: readings and archive pages spell this team’s answers', () => {
  for (const t of teams) {
    const a = V.sleighAnswers(t);
    assert.equal(readings(t).readings.map((n) => String.fromCharCode(64 + n - 3)).join(''), a.signal);
    const index = archivePage(t, 'index.html'), log = archivePage(t, 'cloud-log.html'), archive = archivePage(t, 'archive.html');
    assert.equal([...index.matchAll(/mono text-gold">([A-Z])[a-z]+-[A-Z][a-z]+</g)].map((m) => m[1]).join(''), a.codename);
    assert.equal([...log.matchAll(/<strong>(\d\d)<\/strong><\/td>/g)].map((m) => String.fromCharCode(m[1])).join(''), a.passphrase);
    assert.equal([...archive.matchAll(/<strong class="text-gold">(\d)<\/strong>/g)].map((m) => m[1]).join(''), a.code);
    for (const page of [index, log, archive]) assert.ok(!page.includes('{{'));
    assert.match(a.codename, /^[A-Z]{6}$/); assert.match(a.passphrase, /^[A-Z]{7}$/);
  }
});

test('Cyber: the letter decodes, and the phrase is readable EXIF', () => {
  assert.equal(railFence('FOLLOWTHESILVERSTARTHROUGHSNOW', 5), 'FETGOHSSAUHLTIRROSLWLETRNWOVHO', 'same cipher as the club’s letter');
  for (const [i, t] of teams.entries()) {
    const grp = 'ABC'[i % 3], { phrase, code } = V.cipherLetter(t);
    assert.match(code, /^\d{6}$/);
    if (i > 30) continue;
    const jpg = cipher.photo({ grp }, t), at = jpg.indexOf('Exif') - 4, tiff = at + 10;
    assert.equal(jpg.readUInt16BE(at + 2 + jpg.readUInt16BE(at + 2)), 0xffdb, 'the next part follows straight on');
    let ifd = tiff + jpg.readUInt32BE(tiff + 4);
    if (grp === 'B') ifd = tiff + jpg.readUInt32BE(ifd + 10);
    const n = jpg.readUInt32BE(ifd + 6), from = tiff + jpg.readUInt32BE(ifd + 10);
    assert.equal(jpg.subarray(from, from + n).toString('latin1').replace(/^ASCII\0\0\0|\0$/g, ''), phrase);
  }
});

test('Quantum: every renumbered puzzle is solvable in the same number of moves', () => {
  for (const t of teams.slice(0, 25)) {
    const rooms = V.teamRooms(t, ROOMS);
    rooms.forEach((room, r) => room.puzzles.forEach((L, p) => {
      const path = QE.solve(QE.run(L.n, L.start), L.gates, L.target, 10, !!L.line);
      assert.equal(path?.length, L.par, `${r}-${p}`);
      assert.ok(checkMoves(rooms, r, p, path.map(QE.fmt)));
    }));
  }
});

test('AI & DS: any three deeds can win, other teams’ deeds do not count, and every word can be had from Jingle', () => {
  const D = gl.NAUGHTY_ACTS;
  for (let a = 0; a < D.length; a++) for (let b = a + 1; b < D.length; b++) for (let c = b + 1; c < D.length; c++) { const d = [D[a], D[b], D[c]]; assert.ok(gl.judge(winningMessage(d), d)[0], `${d}: ${gl.judge(winningMessage(d), d)[1]}`); }
  assert.equal(gl.judge(winningMessage(D.slice(0, 3)), D.slice(3, 9))[0], false);
  const asks = [() => ['I brought cookies'], (w) => [...w].map((_, i) => `letter ${i + 1}`), () => ['write a poem about your vault duty']];
  POOLS.forEach((pool, level) => pool.forEach((w) => {
    assert.match(w, /^[A-Z]{5,}$/);
    const got = new Set(asks[level](w).flatMap((m) => gl.elfTurn(level, m, w)[2]));
    assert.ok(gl.wordUnlocked(level, w.length, [...got]), `${w}: ${got.size} of ${w.length}`);
  }));
});
