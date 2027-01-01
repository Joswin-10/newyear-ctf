import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { sha256Hex } from '../server/crypto.mjs';
import * as V from '../server/variants.mjs';
import { NAUGHTY_ACTS } from '../server/games/elf-logic.mjs';
import { QE, ROOMS as BASE, checkMoves } from '../server/games/qubit.mjs';
import fs from 'node:fs';
import { splitKey } from '../server/games/elf-workshop.mjs';
import { wordToPaths } from '../server/games/rudolph-paths.mjs';
import { startSite, winningMessage } from './helpers.mjs';

let site;
before(async () => { site = await startSite(); });
after(() => site?.stop());

const ok = (r) => { assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body; };
const seeded = async (c) => site.db.one('SELECT id, seed FROM teams WHERE id = $1', [c.team.id]);
const frosty = { 1: ['hat:long'], 2: [...Array(12).fill('nose'), 'hat:long'] };
const stateOf = async (c, game) => (await site.db.one('SELECT state FROM game_state WHERE team_id = $1 AND game_id = $2', [c.team.id, game])).state;
const north = async (c) => c.play('santas-sleigh-tracker', 1, 'decode', { answer: V.sleighAnswers(await seeded(c)).signal.toLowerCase() });

test('accounts: validation, one team each, three per team', async () => {
  const c = await site.team('Accounts');
  assert.equal((await c.post('/api/teams', { name: 'Second', leadRollNumber: '2023BCS0001' })).status, 409);
  const joiners = await Promise.all([1, 2, 3, 4].map(async (i) => {
    const j = site.client();
    await j.signIn(`j${i}`);
    return j;
  }));
  assert.equal((await joiners[0].post('/api/teams/join', { teamId: c.team.id })).status, 400, 'nobody gets in without the code');
  const codes = (await Promise.all(joiners.map((j) => j.post('/api/teams/join', { code: c.team.code })))).map((r) => r.status).sort();
  assert.deepEqual(codes, [200, 200, 409, 409], 'two seats, even when four join at once');
  assert.equal((await c.signIn('accounts')).headers.location, '/map', 'someone with a team goes straight to the map');
  assert.equal((await site.client().signIn('x@gmail.com?')).headers.location, '/login?error=domain');
  assert.equal((await site.client().get('/api/games/qubit/1/state')).status, 401);
});

test('App Dev from start to Gift Piece', async () => {
  const c = await site.team('Snowmen'), g = 'santas-secret-app';
  const me = await seeded(c), pass = V.appPasscode(me), third = [...V.frostyOutfit(me).trail, 'hat:long'];
  assert.equal((await c.play(g, 2, 'unlock', { passcode: pass })).status, 403, 'stage 2 is shut before stage 1');
  assert.equal(ok(await c.play(g, 1, 'trail', { level: 1, trail: ['nose'] })).wrong, true);
  assert.equal(ok(await c.play(g, 1, 'trail', { level: 3, trail: third })).solved, false, 'levels cannot be skipped');
  for (const l of [1, 2]) assert.equal(ok(await c.play(g, 1, 'trail', { level: l, trail: frosty[l] })).solved, false);
  assert.equal(ok(await c.play(g, 1, 'trail', { level: 3, trail: third })).points, 150);
  assert.ok(!JSON.stringify(await c.view(g, 2)).includes(pass));
  const end = ok(await c.play(g, 2, 'unlock', { passcode: `${pass.slice(0, 4)}-${pass.slice(4)}`.toLowerCase() }));
  assert.equal(end.points, 250);
  assert.equal(end.game.giftPiece, V.giftWord(me, g));
  assert.equal(ok(await c.play(g, 2, 'unlock', { passcode: 'x' })).already, true);
});

test('Cyber: letters are shared evenly, photo is locked, 8 wrong tries pause the team', async () => {
  const g = 'cipher-chimney', teams = [];
  for (const n of ['Cipher1', 'Cipher2', 'Cipher3']) { const c = await site.team(n); await c.view(g, 1); teams.push(c); }
  const sets = await Promise.all(teams.map(async (c) => (await stateOf(c, g)).grp));
  assert.deepEqual([...sets].sort(), ['A', 'B', 'C']);
  const c = teams[0], set = V.cipherLetter(await seeded(c));
  assert.equal((await c.get(`/api/games/${g}/photo`)).status, 403);
  assert.equal(ok(await c.play(g, 1, 'ledger', { digits: [...set.code] })).solved, true);
  const photo = await c.get(`/api/games/${g}/photo`);
  assert.ok(photo.raw.includes(set.phrase), 'the phrase is inside the photo');
  const original = fs.readFileSync(new URL(`../server/private/image${sets[0]}.jpg`, import.meta.url)), quant = Buffer.from([0xff, 0xdb]);
  assert.equal(sha256Hex(photo.raw.subarray(photo.raw.indexOf(quant)).toString('hex')), sha256Hex(original.subarray(original.indexOf(quant)).toString('hex')), 'the picture itself is untouched');
  for (let i = 0; i < 8; i++) assert.equal(ok(await c.play(g, 2, 'phrase', { phrase: `no ${i}` })).wrong, true);
  assert.match(ok(await c.play(g, 2, 'phrase', { phrase: set.phrase })).reply, /five minutes/);
});

test('Web Dev: penalties, forfeit still opens the way', async () => {
  const c = await site.team('Elves'), g = 'elf-workshop', me = await seeded(c), key = V.webKey(me, 1);
  let v = await c.view(g, 1);
  assert.equal(v.title, null);
  assert.equal(ok(await c.play(g, 1, 'bell')).view.title, splitKey(key).title);
  ok(await c.play(g, 1, 'offer', { key: 'SANTA{NO}' }));
  const s1 = ok(await c.play(g, 1, 'offer', { key: ` ${key.toLowerCase()} ` }));
  assert.equal(s1.points, 100 + 50 - 25);
  for (let i = 0; i < 4; i++) ok(await c.play(g, 2, 'offer', { key: `SANTA{NO${i}}` }));
  const s2 = ok(await c.play(g, 2, 'offer', { key: V.webKey(me, 2) }));
  assert.deepEqual([s2.forfeited, s2.points, s2.game.giftPiece], [true, 0, V.giftWord(me, g)]);
});

test('Quantum: a claimed win without real moves is refused', async () => {
  const c = await site.team('Qubits'), g = 'qubit', ROOMS = V.teamRooms(await seeded(c), BASE);
  assert.equal(ok(await c.play(g, 1, 'solve', { room: 0, puzzle: 0, moves: [], stars: 3 })).wrong, true);
  assert.equal(ok(await c.play(g, 1, 'solve', { room: 4, puzzle: 0, moves: [], stars: 3 })).wrong, true);
  for (const stage of [1, 2]) {
    let last;
    for (const r of stage === 1 ? [0, 1] : [2, 3, 4]) for (const [p, L] of ROOMS[r].puzzles.entries()) {
      last = ok(await c.play(g, stage, 'solve', { room: r, puzzle: p, moves: QE.solve(QE.run(L.n, L.start), L.gates, L.target, 10, !!L.line).map(QE.fmt), stars: 3 }));
    }
    assert.equal(last.solved, true, `stage ${stage}`);
  }
});

test('IoT: Stage 2 pages open only after Stage 1', async () => {
  const c = await site.team('Sleighs'), page = '/games/sleigh/stage2/index.html';
  assert.equal((await c.get('/games/sleigh/stage1/index.html')).status, 200);
  for (const p of [page, page.replace('stage2', 'stage%32'), page.replace('sleigh/', 'sleigh//')]) assert.notEqual((await c.get(p)).status, 200, p);
  assert.equal(ok(await c.play('santas-sleigh-tracker', 1, 'decode', { answer: 'SANTA{NOWHERE}' })).wrong, true);
  assert.equal(ok(await north(c)).solved, true);
  assert.equal((await c.get(page)).status, 200);
  assert.equal(ok(await c.play('santas-sleigh-tracker', 2, 'vault', { a: 'x', b: 'y', c: 'z' })).wrong, true);
  const a = V.sleighAnswers(await seeded(c));
  assert.equal(ok(await c.play('santas-sleigh-tracker', 2, 'vault', { a: a.codename.toLowerCase(), b: a.passphrase, c: a.code })).solved, true);
});

test('Rudolph: own word per team, repeat is free, bought hint costs 10, three misses forfeit', async () => {
  const g = 'rudolph-the-robot', a = await site.team('Antlers1'), b = await site.team('Antlers2');
  await a.view(g, 1); await b.view(g, 1);
  const wa = (await stateOf(a, g)).words, wb = (await stateOf(b, g)).words;
  assert.notEqual(wa[1], wb[1]);
  assert.ok(!JSON.stringify(await a.view(g, 1)).includes(wa[1]));
  ok(await a.play(g, 1, 'answer', { key: 'WRONG' })); ok(await a.play(g, 1, 'answer', { key: 'SANTA{wrong}'.slice(6, -1) }));
  ok(await a.play(g, 1, 'hint', { how: 'buy' }));
  const s = ok(await a.play(g, 1, 'answer', { key: wa[1] }));
  assert.equal(s.points, 100 + 50 - 25 - 10);
  assert.deepEqual(s.view.trail, wordToPaths(wa[2]));
  assert.ok(!JSON.stringify(s.view).includes(wa[2]), 'the page is never told the word');
  for (const key of ['ONE', 'TWO', 'THREE']) ok(await b.play(g, 1, 'answer', { key }));
  const v = await b.view(g, 2);
  assert.deepEqual([v.stages[1].points, v.trail], [0, wordToPaths(wb[2])]);
  assert.equal(ok(await b.play(g, 2, 'answer', { key: wb[2] })).view.piece, V.giftWord(await seeded(b), g));
});

test('20 teams finishing together: one first, no gaps, and totals that add up', async () => {
  const adm = await site.admin();
  const teams = [];
  for (let i = 0; i < 20; i++) teams.push(await site.team(`Rush${i}`));
  await Promise.all(teams.flatMap((c) => [north(c), north(c)])); // each team also double-clicks
  const rows = await site.db.rows("SELECT s.team_id FROM solves s WHERE game_id = 'santas-sleigh-tracker' AND stage = 1");
  assert.equal(rows.length, 21);
  assert.equal(new Set(rows.map((r) => r.team_id)).size, 21);
  const first = (await site.db.rows("SELECT * FROM announcements WHERE title LIKE 'First to solve Santa''s Sleigh Tracker, Stage 1'"));
  assert.equal(first.length, 1);
  const board = (await teams[0].get('/api/leaderboard')).body.entries.filter((e) => e.teamName.startsWith('Rush'));
  assert.deepEqual([...new Set(board.map((e) => e.score))], [80, 65, 50]);

  // Disqualifying the first team moves everyone up.
  const lead = await site.db.one("SELECT t.id FROM teams t JOIN solves s ON s.team_id = t.id WHERE s.game_id = 'santas-sleigh-tracker' ORDER BY s.id LIMIT 1");
  ok(await adm.patch(`/api/admin/teams/${lead.id}`, { disqualified: true }));
  const after = (await teams[0].get('/api/leaderboard')).body.entries.filter((e) => e.teamName.startsWith('Rush'));
  assert.equal(after[0].score, 55 + 50);
});

test('progress and scores survive a restart; admin can reset a stage', async () => {
  const c = await site.team('Durable'), adm = await site.admin(), g = 'santas-secret-app';
  ok(await c.play(g, 1, 'trail', { level: 1, trail: frosty[1] }));
  ok(await north(c));
  const before = (await c.get('/api/teams/me')).body.team.score;
  await site.restart();
  assert.equal((await c.view(g, 1)).level, 2);
  assert.equal((await c.get('/api/teams/me')).body.team.score, before);
  ok(await adm.post(`/api/admin/teams/${c.team.id}/reset`, { gameId: 'santas-sleigh-tracker', stage: 1 }));
  assert.equal((await c.get('/api/teams/me')).body.team.score, 0);
  assert.equal(ok(await north(c)).solved, true);
});

test('hints: cost comes off the stage once, nothing leaks, solved stages sell none', async () => {
  const c = await site.team('Hinters');
  const list = (await c.get('/api/hints')).body.hints;
  assert.ok(list.filter((h) => h.status === 'locked').every((h) => !h.content));
  const id = 'santas-sleigh-tracker-1-1';
  assert.equal((await c.post('/api/hints/santas-secret-app-2-1/unlock')).status, 403);
  await Promise.all([1, 2, 3].map(() => c.post(`/api/hints/${id}/unlock`)));
  const r = ok(await north(c));
  const st = (await c.get('/api/games/santas-sleigh-tracker')).body.game.stages[0];
  assert.equal(st.penalty, 5);
  assert.equal(r.points, st.points + st.speedBonus - 5);
});

test('event window and vault', async () => {
  const adm = await site.admin(), c = await site.team('Vaulters');
  ok(await adm.patch('/api/admin/settings', { enforceWindow: true, eventStartIso: '2099-01-01T00:00:00Z', eventEndIso: '2099-01-02T00:00:00Z' }));
  assert.equal((await c.get('/api/games/qubit/1/state')).status, 403);
  assert.ok((await c.get('/api/hints')).body.hints.every((h) => !h.content));
  ok(await adm.patch('/api/admin/settings', { eventStartIso: '2020-01-01T00:00:00Z', eventEndIso: '2020-01-02T00:00:00Z' }));
  assert.equal((await c.get('/api/games/qubit/1/state')).status, 200, 'still readable afterwards');
  assert.equal((await north(c)).status, 403);
  ok(await adm.patch('/api/admin/settings', { enforceWindow: false }));

  const { games } = (await c.get('/api/games')).body, me = await seeded(c), other = await site.team('Borrowers');
  const phrase = games.map((g) => V.giftWord(me, g.slug)).join(' ');
  assert.equal((await c.post('/api/vault/submit', { passphrase: phrase })).status, 403);
  const clear = (x, list) => Promise.all(list.flatMap((g) => [1, 2].map((n) => site.db.rows('INSERT INTO solves (team_id, game_id, stage) VALUES ($1,$2,$3)', [x.team.id, g.slug, n]))));
  await clear(c, games.slice(0, 6));
  assert.equal((await c.post('/api/vault/submit', { passphrase: phrase })).status, 403, 'six pieces are not enough');
  await clear(c, games.slice(6)); await clear(other, games);
  assert.equal(ok(await other.post('/api/vault/submit', { passphrase: phrase })).unlocked, false, 'another team’s words do not work');
  assert.equal(ok(await c.post('/api/vault/submit', { passphrase: 'no' })).unlocked, false);
  assert.equal(ok(await c.post('/api/vault/submit', { passphrase: ` ${phrase.toLowerCase().replace(' ', '  ')} ` })).unlocked, true);
  assert.equal((await c.post('/api/vault/submit', { passphrase: phrase })).status, 409);
  ok(await adm.post(`/api/admin/teams/${c.team.id}/reset`, { gameId: 'qubit', stage: 2 }));
  assert.equal((await c.get('/api/vault/status')).body.opened, false, 'the vault closes again with a Gift Piece missing');
  assert.equal((await c.get('/api/admin/overview')).status, 401);
  assert.equal((await adm.get('/api/admin/overview')).status, 200);
  assert.match((await adm.get('/api/admin/export/solves.csv')).body, /solve_rank/);
  assert.equal((await adm.patch('/api/admin/settings', { scoring: { stage1: { max: 10, min: 20 } } })).status, 400);
});

test('two teams comparing notes: no answer from one works for the other, and nothing private is sent out', async () => {
  const [a, b] = [await site.team('Givers'), await site.team('Takers')];
  // Fixed seeds, so that the two never draw the same word by chance.
  await site.db.rows("UPDATE teams SET seed = '00000000-0000-4000-8000-000000000001' WHERE id = $1", [a.team.id]);
  await site.db.rows("UPDATE teams SET seed = '00000000-0000-4000-8000-000000000002' WHERE id = $1", [b.team.id]);
  const [A, B] = [await seeded(a), await seeded(b)];
  const slugs = (await b.get('/api/games')).body.games.map((g) => g.slug);
  for (const c of [a, b]) for (const g of slugs) await c.view(g, 1);
  const wordsOf = async (c) => (await stateOf(c, 'rudolph-the-robot')).words, wa = await wordsOf(a), wb = await wordsOf(b);
  const open = (c, g) => site.db.rows('INSERT INTO solves (team_id, game_id, stage) VALUES ($1,$2,1) ON CONFLICT DO NOTHING', [c.team.id, g]);
  const ROOMS = V.teamRooms(A, BASE), LATER = V.teamRooms(B, BASE);
  const moves = (L) => QE.solve(QE.run(L.n, L.start), L.gates, L.target, 10, !!L.line).map(QE.fmt);
  const tries = (T, w) => [
    ['santas-sleigh-tracker', 1, 'decode', { answer: V.sleighAnswers(T).signal }],
    ['cipher-chimney', 1, 'ledger', { digits: [...V.cipherLetter(T).code] }],
    ['elf-workshop', 1, 'offer', { key: V.webKey(T, 1) }],
    ['rudolph-the-robot', 1, 'answer', { key: w[1] }],
    ['santas-sleigh-tracker', 2, 'vault', { a: V.sleighAnswers(T).codename, b: V.sleighAnswers(T).passphrase, c: V.sleighAnswers(T).code }],
    ['cipher-chimney', 2, 'phrase', { phrase: V.cipherLetter(T).phrase }],
    ['elf-workshop', 2, 'offer', { key: V.webKey(T, 2) }],
    ['rudolph-the-robot', 2, 'answer', { key: w[2] }],
    ['santas-secret-app', 2, 'unlock', { passcode: V.appPasscode(T) }],
    ['ai-ds-games', 2, 'judge', { message: winningMessage(V.teamDeeds(T, NAUGHTY_ACTS)) }],
  ];
  for (const g of slugs) for (const u of ['/api/games', `/api/games/${g}`, '/api/teams/me', '/api/leaderboard', '/api/hints', '/api/vault/status']) {
    const sent = JSON.stringify((await b.get(u)).body);
    for (const secret of [A.seed, B.seed, wb[1], wb[2], V.webKey(B, 1), V.webKey(B, 2), V.appPasscode(B), V.sleighAnswers(B).signal, V.cipherLetter(B).phrase, V.giftWord(B, g)]) assert.ok(!sent.includes(secret), `${u} gives away ${secret}`);
  }
  for (const [g, stage, move, body] of tries(A, wa)) {
    if (stage === 2) await open(b, g);
    const r = ok(await b.play(g, stage, move, body));
    assert.equal(r.solved, false, `${g} stage ${stage} took the other team's answer`);
  }
  let refused = 0;
  for (const [r, room] of ROOMS.entries()) for (const [p, L] of room.puzzles.entries()) if (!checkMoves(LATER, r, p, moves(L))) refused++;
  assert.ok(refused >= 1, 'no Quantum puzzle differs'); // about 3 of 24 on average, see README
  // The same moves with the right team's answers do work.
  for (const [g, stage, move, body] of tries(A, wa)) {
    if (stage === 2) await open(a, g);
    if (g === 'ai-ds-games') await new Promise((r) => setTimeout(r, 1010));
    assert.equal(ok(await a.play(g, stage, move, body)).solved, true, `${g} stage ${stage}`);
  }
});

test('sabotage: admin cannot be locked out, a first solve cannot hang the site, odd input is handled', async () => {
  const spam = site.client(), adm = site.client();
  const codes = [];
  for (let i = 0; i < 12; i++) codes.push((await spam.post('/api/admin/login', { password: 'guess' })).status);
  assert.deepEqual([codes[0], codes[11]], [401, 429]);
  assert.equal((await adm.post('/api/admin/login', { password: 'winter-admin-dev' })).status, 200);

  const c = await site.team('Oddities'), odd = [{ toString: 1 }, [[[[[[[[1]]]]]]]], '\u0000', '\ud800', 'x'.repeat(5000), null, 1e308];
  for (const x of odd) {
    for (const [g, n, a, k] of [['cipher-chimney', 1, 'ledger', 'digits'], ['elf-workshop', 1, 'offer', 'key'], ['santas-sleigh-tracker', 1, 'decode', 'answer'], ['rudolph-the-robot', 1, 'answer', 'key'], ['ai-ds-games', 1, 'chat', 'message'], ['santas-secret-app', 1, 'trail', 'trail'], ['qubit', 1, 'solve', 'moves']]) assert.ok((await c.play(g, n, a, { [k]: x })).status < 500, `${g} ${a} ${JSON.stringify(x)?.slice(0, 30)}`);
    for (const [u, k] of [['/api/vault/submit', 'passphrase'], ['/api/teams/join', 'code'], ['/api/teams', 'name'], ['/api/admin/login', 'password']]) assert.ok((await c.post(u, { [k]: x })).status < 500, u);
  }
  const twin = site.client(); await twin.signIn('twin');
  assert.equal((await twin.post('/api/teams', { name: 'Odd\u200bities', leadRollNumber: '2023BCS0001' })).status, 409, 'an invisible letter does not make a new name');

  // Many first solves at once, straight after the track names were changed.
  const rush = [];
  for (let i = 0; i < 14; i++) { const t = await site.team(`Stampede${i}`); await t.view('cipher-chimney', 1); rush.push(t); }
  await site.db.rows("DELETE FROM solves WHERE game_id = 'cipher-chimney'");
  const codesOf = await Promise.all(rush.map(async (t) => V.cipherLetter(await seeded(t)).code));
  assert.equal((await adm.put('/api/admin/games/cipher-chimney', { name: 'Cipher Chimney' })).status, 200);
  const all = Promise.all(rush.map((t, i) => t.play('cipher-chimney', 1, 'ledger', { digits: [...codesOf[i]] })));
  const done = await Promise.race([all, new Promise((r) => setTimeout(r, 8000, null))]);
  assert.ok(done, 'the site answered'); assert.ok(done.every((r) => r.body.solved));
});

test('nothing is shown early: paused before the start, or Stage 2 locked', async () => {
  const adm = await site.admin(), c = await site.team('Peekers');
  ok(await adm.patch('/api/admin/settings', { eventOpen: false, enforceWindow: true, eventStartIso: '2099-01-01T00:00:00Z', eventEndIso: '2099-01-02T00:00:00Z' }));
  assert.equal((await c.get('/api/games/qubit/1/state')).status, 403);
  assert.equal((await c.get('/games/sleigh/stage1/data/sample-readings.json')).status, 403);
  ok(await adm.patch('/api/admin/settings', { eventOpen: true, enforceWindow: false, stage2Open: false }));
  await c.view('rudolph-the-robot', 1);
  const w = (await stateOf(c, 'rudolph-the-robot')).words;
  const r = ok(await c.play('rudolph-the-robot', 1, 'answer', { key: w[1] }));
  assert.ok(r.solved && !r.view.trail, 'no trail while Stage 2 is locked');
  await site.db.rows("INSERT INTO solves (team_id, game_id, stage) VALUES ($1, 'santas-secret-app', 1)", [c.team.id]);
  assert.equal((await c.post('/api/hints/santas-secret-app-2-1/unlock')).status, 403);
  ok(await adm.patch('/api/admin/settings', { stage2Open: true }));
  assert.ok((await c.view('rudolph-the-robot', 1)).trail);
});
