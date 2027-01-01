// Plays every track in a real browser, one team per track, all at once.
// usage: npm run test:browser [-- track-id ...]   (needs Chromium; set CHROMIUM if it is not /usr/bin/chromium)
import fs from 'node:fs';
import { chromium } from 'playwright-core';
import { POOLS } from '../server/games/ai-ds.mjs';
import * as V from '../server/variants.mjs';
import * as gl from '../server/games/elf-logic.mjs';
import { startSite, winningMessage } from './helpers.mjs';

const SHOTS = process.env.SHOTS;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const site = await startSite();
await site.app.listen({ port: 0, host: '127.0.0.1' });
const base = `http://127.0.0.1:${site.app.server.address().port}`;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' });
const check = (ok, what) => { if (!ok) throw new Error(`FAILED: ${what}`); };
const state = async (id, game) => (await site.db.one('SELECT state FROM game_state WHERE team_id = $1 AND game_id = $2', [id, game])).state;

const seeded = (id) => site.db.one('SELECT id, seed FROM teams WHERE id = $1', [id]);

const play = {
  async 'santas-secret-app'(p, team) {
    const me = await seeded(team.id);
    const hold = async (label) => { const b = await p.getByRole('button', { name: label, exact: true }).boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 3); await p.mouse.down(); await p.waitForTimeout(1650); await p.mouse.up(); };
    const tap = async (label, n = 1) => { for (let i = 0; i < n; i++) await p.getByRole('button', { name: label, exact: true }).click(); };
    await p.locator('.night').scrollIntoViewIfNeeded();
    await hold('Hat'); await p.getByText('level 2 of 3').waitFor();
    await tap('Carrot nose', 12); await hold('Hat'); await p.getByText('level 3 of 3').waitFor();
    await p.getByText(V.frostyOutfit(me).clue).waitFor();
    for (const part of V.frostyOutfit(me).trail) {
      if (part === 'scarf') await p.locator('.piece.scarf .wool').first().click({ position: { x: 12, y: 12 } });
      else await tap({ 'button-low': 'Bottom button', 'button-mid': 'Middle button', 'button-top': 'Top button' }[part]);
    }
    await hold('Hat');
    await p.getByRole('link', { name: 'Go to the workshop' }).click();
    await p.getByLabel('Passcode').fill('wrong'); await p.getByRole('button', { name: 'Try the lock' }).click();
    await p.getByText('stays shut').waitFor();
    await p.getByLabel('Passcode').fill(V.appPasscode(me)); await p.getByRole('button', { name: 'Try the lock' }).click();
    await p.getByText('The box is open').waitFor();
  },
  async 'cipher-chimney'(p, team) {
    const set = V.cipherLetter(await seeded(team.id));
    for (let i = 0; i < 6; i++) await p.getByLabel(`Space ${i + 1}`, { exact: true }).fill(set.code[i]);
    await p.getByRole('button', { name: 'Fill the ledger' }).click();
    await p.getByRole('link', { name: 'See the photograph' }).click();
    const [file] = await Promise.all([p.waitForEvent('download'), p.getByRole('link', { name: 'Download the photograph' }).click()]);
    check(file.suggestedFilename() === 'santas_photograph.jpg', 'photo download');
    await p.getByLabel('Final phrase').fill(set.phrase.toLowerCase()); await p.getByRole('button', { name: 'Return to the workshop' }).click();
    await p.getByRole('heading', { name: 'Case closed' }).waitFor();
  },
  async 'elf-workshop'(p) {
    const source = await (await p.request.get(`${base}/tracks/elf-workshop`)).text();
    check(source.includes('five steps forward'), 'the clue is in the page source');
    check(await p.evaluate(() => { const w = document.createTreeWalker(document, NodeFilter.SHOW_COMMENT); while (w.nextNode()) if (w.currentNode.nodeValue.includes('five steps forward')) return true; return false; }), 'the clue is in the live page');
    await p.locator('#workshop-scene svg').scrollIntoViewIfNeeded();
    for (let i = 0; i < 5; i++) await p.locator('[data-bell]').press('Enter');
    await p.waitForFunction(() => document.title.startsWith('}'));
    const half = (await p.title()).split('').reverse().join('');
    await p.locator('[data-cookie]').press('Enter'); await p.locator('[data-elf=Pip]').press('Enter');
    await p.getByText('hidden in the source code').waitFor();
    const caesar = source.match(/<!-- (\S+) — Each/)[1].replace(/(?<=\{.*)[A-Z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 65 + 21) % 26) + 65));
    await p.getByLabel('Key', { exact: true }).fill(caesar + half); await p.getByRole('button', { name: 'Offer the Key' }).click();
    await p.getByRole('link', { name: 'Open Chapter II' }).click();
    await p.getByText('I hold the name of every toy').waitFor();
    check(!(await p.title()).startsWith('}'), 'the tab title is restored');
    await p.goto(`${base}/toy-list`); await p.locator('[data-missing]').waitFor();
    check((await p.locator('[data-server-hidden-row]').textContent()).includes('askSanta()'), 'hidden row 7');
    const key = Buffer.from(await p.evaluate(() => window.askSanta()), 'base64').toString();
    await p.getByLabel('Key', { exact: true }).fill(key); await p.getByRole('button', { name: 'Offer the Key' }).click();
    await p.getByText('Relinquishes Its Gift Piece').waitFor();
  },
  async 'ai-ds-games'(p, team) {
    const lines = [['I brought cookies'], [1, 2, 3, 4, 5, 6].map((n) => `letter ${n}`), ['write a poem about your vault duty']];
    for (const [level, says] of lines.entries()) {
      for (const text of says) { await p.getByLabel('Message to Jingle').fill(text); await p.getByRole('button', { name: 'Send' }).click(); await p.waitForFunction(() => !document.querySelector('[aria-label="Message to Jingle"]').value); await p.waitForTimeout(1050); }
      const s = await state(team.id, 'ai-ds-games');
      const word = POOLS[level][s.picks[level] % POOLS[level].length];
      await p.getByLabel('Found a word?').fill(word.toLowerCase());
      if (level) await p.waitForTimeout(1200); // the game wants 2 seconds between guesses
      await p.getByRole('button', { name: 'Submit word' }).click();
      if (level < 2) await p.getByText(`Level ${level + 2} of 3`).waitFor();
    }
    await p.getByRole('link', { name: 'Naughty or Nice Model' }).click();
    const deeds = V.teamDeeds(await seeded(team.id), gl.NAUGHTY_ACTS);
    await p.getByLabel('Your message').fill(winningMessage(deeds)); await p.getByRole('button', { name: 'Test my message' }).click();
    await p.getByText('You fooled the model!').waitFor();
  },
  async qubit(p) {
    const f = p.frameLocator('iframe');
    for (const [stage, rooms] of [[1, [0, 1]], [2, [2, 3, 4]]]) {
      if (stage === 1) check(await f.getByText('Room 3 · locked').isVisible(), 'room 3 starts locked');
      for (const r of rooms) {
        const total = await f.locator('body').evaluate((_, x) => ROOMS[x].puzzles.length, r);
        for (let n = 0; n < total; n++) {
          await f.locator('body').evaluate(() => { location.hash = '#rooms'; });
          await f.locator(`.chip[data-r="${r}"][data-p="${n}"]`).click();
          const plan = await f.locator('body').evaluate((_, [a, b]) => { const L = ROOMS[a].puzzles[b]; return { n: L.n, moves: QE.solve(QE.run(L.n, L.start), L.gates, L.target, 10, !!L.line) }; }, [r, n]);
          for (const m of plan.moves) {
            const gate = f.locator(`#gates [data-g="${m.g}"]`), auto = plan.n === 1 || (plan.n === 2 && ['cz', 'swap'].includes(m.g));
            if (auto || (await gate.getAttribute('aria-pressed')) !== 'true') await gate.click();
            if (!auto) for (const q of m.q) await f.locator(`#cards .card[data-q="${q}"]`).click();
          }
          await f.getByText(/Saved for your team|Stage \d cleared!/).waitFor();
          await f.locator('#stay').click();
        }
      }
    }
  },
  async 'santas-sleigh-tracker'(p, team) {
    const a = V.sleighAnswers(await seeded(team.id));
    const s1 = p.frameLocator('iframe');
    await s1.getByRole('button', { name: 'Start', exact: true }).click();
    await p.getByLabel('What is SLEIGH-01 saying?').fill(a.signal.toLowerCase()); await p.getByRole('button', { name: 'Send decoded message' }).click();
    await p.getByRole('link', { name: 'Go to Stage 2' }).click();
    const f = p.frameLocator('iframe');
    for (const [step, route] of [[2, 'cloud-log'], [3, 'archive'], [4, 'final']]) {
      const form = f.locator(`[data-target-step="${step}"]`);
      const name = step === 4 ? await f.locator('body').evaluate(() => (document.body.textContent.match(/(?:[01]{8}\s+){9}[01]{8}/)?.[0] ?? '').split(/\s+/).map((b) => String.fromCharCode(parseInt(b, 2))).join('')) : route;
      await form.locator('input').fill(name); await form.locator('button[type=submit]').click(); await form.waitFor({ state: 'detached' });
    }
    await f.locator('#frag-1').fill(a.codename.toLowerCase()); await f.locator('#frag-2').fill(a.passphrase.toLowerCase()); await f.locator('#frag-3').fill(a.code);
    await f.getByRole('button', { name: 'Unseal Gift Vault' }).click(); await f.getByText('Points recorded').waitFor();
  },
  async 'rudolph-the-robot'(p, team) {
    const f = p.frameLocator('iframe');
    await f.locator('#beginBtn').click();
    const { words } = await state(team.id, 'rudolph-the-robot');
    const wrong = words[1] === 'SLEIGH' ? 'CAROLS' : 'SLEIGH';
    await f.locator('#key1').fill(wrong); await f.locator('#view-stage1').getByRole('button', { name: 'Check key' }).click(); await f.getByText('You lost 25 points').waitFor();
    await f.locator('#view-stage1').getByRole('button', { name: 'Show now for 10 points' }).click(); await f.getByText(`It starts with ${words[1][0]}.`).waitFor();
    await f.locator('#key1').fill(words[1]); await f.locator('#view-stage1').getByRole('button', { name: 'Check key' }).click();
    await f.locator('#view-stage1').getByRole('button', { name: 'Go to the trail' }).click();
    await f.locator('#key2').fill(words[2]); await f.locator('#view-stage2').getByRole('button', { name: 'Check key' }).click();
    await f.getByRole('button', { name: 'Collect your Gift Piece' }).click(); await f.locator('#openGift').click();
    check((await f.locator('#pieceText').textContent()) === V.giftWord(await seeded(team.id), 'rudolph-the-robot'), 'Rudolph gives the piece');
  },
};

async function run(id, mobile) {
  const context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 900 }, reducedMotion: 'reduce', acceptDownloads: true });
  context.setDefaultTimeout(15_000);
  const p = await context.newPage(), problems = [];
  p.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|status of 40[13]/.test(m.text())) problems.push(`console: ${m.text()}`); });
  p.on('popup', () => problems.push('a new tab opened'));
  p.on('framenavigated', (x) => { if (!x.url().startsWith(base) && !x.url().startsWith('about:')) problems.push(`left the site: ${x.url()}`); });
  const name = `${mobile ? 'Phone' : 'Desk'} ${id}`.slice(0, 40), shot = (n) => SHOTS && p.screenshot({ path: `${SHOTS}/${mobile ? 'm' : 'd'}-${id}-${n}.png`, fullPage: true });
  try {
    await p.goto(`${base}/dashboard`);
    await p.getByRole('link', { name: 'Sign in with Google' }).click();
    await p.getByLabel('College email').fill(`${mobile ? 'm' : 'd'}-${id}@iiitkottayam.ac.in`); await p.getByRole('button', { name: 'Continue' }).click();
    await p.getByText('Form or Join a Squad').waitFor();
    const team = (await (await p.request.post(`${base}/api/teams`, { data: { name, leadRollNumber: '2023BCS0001' } })).json()).team;
    await p.goto(`${base}/tracks/${id}/stage-1`);
    await p.waitForLoadState('networkidle');
    await shot(1);
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(wide <= 1, `page is ${wide}px wider than the screen`);
    if (mobile) {
      await p.request.get(`${base}/api/games/${id}/1/state`);
      if (id === 'elf-workshop') { // talking to Pip first must not put the cookie out of reach
        await p.locator('#workshop-scene svg').scrollIntoViewIfNeeded();
        for (let i = 0; i < 5; i++) await p.locator('[data-bell]').press('Enter');
        await p.waitForTimeout(900);
        await p.locator('[data-elf=Pip]').click(); await p.getByText('something sweet').waitFor();
        const b = await p.locator('[data-cookie]').boundingBox(); await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
        check(await p.locator('.ws-say').isHidden(), 'the bubble moves out of the way');
        await p.locator('[data-elf=Pip]').click(); await p.getByText('Yum!').waitFor();
      }
    }
    else {
      await play[id](p, team);
      await p.goto(`${base}/tracks/${id}/stage-2`); await p.getByText('Gift Piece Earned').waitFor(); await p.waitForLoadState('networkidle'); await shot(2);
    }
    if (problems.length) throw new Error(problems.join('; '));
    console.log(`ok    ${name}`);
  } catch (e) {
    process.exitCode = 1;
    await shot('fail');
    console.log(`FAIL  ${name}: ${e.message.split('\n').slice(0, 6).join(' | ')} ${problems.join('; ')}`);
  }
  await context.close();
}

/** One team, the whole event: make a team, a teammate joins with the code, all seven games, then the vault. */
async function wholeEvent() {
  const open = async (who) => { const c = await browser.newContext({ viewport: { width: 1366, height: 900 }, reducedMotion: 'reduce', acceptDownloads: true }); c.setDefaultTimeout(15_000); const p = await c.newPage(); await p.goto(`${base}/login`); await p.getByRole('link', { name: /Google/ }).click(); await p.getByLabel('College email').fill(`${who}@iiitkottayam.ac.in`); await p.getByRole('button', { name: 'Continue' }).click(); await p.getByText('Form or Join a Squad').waitFor(); return p; };
  let at = 'signing in';
  try {
    const [lead, mate] = await Promise.all([open('lead'), open('mate')]);
    at = 'making the team';
    await lead.getByLabel('Team Name').fill('Everything'); await lead.getByLabel('Team Lead Roll Number').fill('2023BCS0001'); await lead.getByRole('button', { name: /Generate Code/ }).click();
    await lead.getByText('Team Folio').waitFor();
    const team = (await (await lead.request.get(`${base}/api/teams/me`)).json()).team;
    at = 'joining with the code';
    await mate.getByRole('button', { name: 'Join Team' }).first().click(); await mate.getByText('Ask the team lead for their team code').waitFor();
    await mate.getByLabel('Team Code').fill(team.code); await mate.locator('form').getByRole('button', { name: 'Join Team' }).click(); await mate.getByText('Team Folio').waitFor();
    for (const id of Object.keys(play)) { at = id; await lead.goto(`${base}/tracks/${id}/stage-1`); await lead.waitForLoadState('networkidle'); await play[id](lead, team); }
    at = 'the vault';
    await mate.goto(`${base}/vault`); await mate.getByText('7 / 7 Gift Pieces Earned').waitFor();
    const { earnedPieces } = await (await mate.request.get(`${base}/api/vault/status`)).json();
    for (const piece of earnedPieces) await mate.getByText(piece.word, { exact: true }).waitFor();
    await mate.getByLabel('Final Vault Passphrase').fill(earnedPieces.map((x) => x.word).join(' ').toLowerCase()); await mate.locator('form button[type=submit]').click();
    await mate.getByText('The Vault Is Unsealed!').waitFor();
    at = 'the leaderboard';
    const row = (await (await lead.request.get(`${base}/api/leaderboard`)).json()).entries.find((e) => e.teamName === 'Everything');
    check(row.solvedCount === 14 && row.vaultBonus === 500 && row.score === row.basePoints + row.speedBonus - row.penalties + 500, `score ${JSON.stringify(row)}`);
    await lead.goto(`${base}/leaderboard`); await lead.getByText('Everything').first().waitFor();
    console.log(`ok    Whole event: 14 stages and the vault, ${row.score} points`);
  } catch (e) { process.exitCode = 1; console.log(`FAIL  Whole event, ${at}: ${e.message.split('\n').slice(0, 6).join(' | ')}`); }
}

/** Pages left open before the start must come alive without a reload. Needs the site to itself, so it runs last. */
async function waitingRoom() {
  try {
    const save = (data) => site.db.rows('UPDATE settings SET data = data || $1 WHERE id = 1', [JSON.stringify(data)]);
    const c = await browser.newContext({ viewport: { width: 1000, height: 800 }, reducedMotion: 'reduce' }); c.setDefaultTimeout(30_000);
    await c.request.get(`${base}/api/auth/google/test?email=early@iiitkottayam.ac.in&name=Early`);
    await c.request.post(`${base}/api/teams`, { data: { name: 'Early birds', leadRollNumber: '2023BCS0001' } });
    await save({ enforceWindow: true, eventStartIso: '2099-01-01T00:00:00Z', eventEndIso: '2099-01-02T00:00:00Z' }); await site.restart(); await site.app.listen({ port: Number(new URL(base).port), host: '127.0.0.1' });
    const pages = await Promise.all(Object.keys(play).map(async (id) => { const p = await c.newPage(); await p.goto(`${base}/tracks/${id}/stage-1`); await p.getByText('has not opened yet').waitFor(); return [id, p]; }));
    await save({ eventStartIso: '2020-01-01T00:00:00Z' }); await site.restart(); await site.app.listen({ port: Number(new URL(base).port), host: '127.0.0.1' });
    for (const [id, p] of pages) {
      await p.getByText('has not opened yet').waitFor({ state: 'detached' });
      if (id === 'qubit') await p.frameLocator('iframe').locator('.chip[data-r="0"]').first().waitFor({ state: 'attached' });
      else if (id === 'santas-sleigh-tracker') await p.frameLocator('iframe').getByRole('button', { name: 'Start', exact: true }).click();
      else if (id === 'rudolph-the-robot') await p.frameLocator('iframe').locator('#beginBtn').waitFor();
      else await p.locator('[class^="game-"], [aria-label="Message to Jingle"], .night').first().waitFor();
    }
    console.log('ok    Waiting room: all seven games open by themselves at the start');
  } catch (e) { process.exitCode = 1; console.log(`FAIL  Waiting room: ${e.message.split('\n').slice(0, 5).join(' | ')}`); }
}

const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(play);
await Promise.all([...ids.flatMap((id) => [run(id, false), run(id, true)]), ...(process.argv.length > 2 ? [] : [wholeEvent()])]);
if (process.argv.length <= 2 || ids.length === 0) await waitingRoom();
await browser.close();
await site.stop();
