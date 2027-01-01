// Everything between the routes and the database: settings, scores, and the one path every game move takes.
import { HINTS, DEFAULT_SETTINGS, TRACKS } from './catalog.mjs';
import { VAULT_MIN_PIECES } from './config.mjs';
import { giftWord } from './variants.mjs';
import { GAMES } from './games/index.mjs';
import { VAULT, computeScores, nextSolve, stageInfo } from './scoring.mjs';

export class Refusal extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

/** Sliding-window counter in memory. The site runs as one process, so this is enough. */
export function createLimiter() {
  const hits = new Map();
  setInterval(() => { for (const [k, v] of hits) if (v.until < Date.now()) hits.delete(k); }, 60_000).unref();
  return (key, max, per, say) => {
    const now = Date.now(), recent = (hits.get(key)?.at ?? []).filter((t) => t > now - per);
    if (recent.length >= max) throw new Refusal(429, say ?? `Too many tries. Wait ${Math.ceil((recent[0] + per - now) / 1000)} seconds, then try again.`);
    recent.push(now);
    hits.set(key, { at: recent, until: now + per });
  };
}

export function createService(db) {
  const limit = createLimiter();
  let settings = null, tracks = null, cache = null, generation = 0;

  const changed = () => { generation += 1; cache = null; };

  async function getSettings() {
    if (!settings) {
      await db.rows('INSERT INTO settings (id, data) VALUES (1, $1) ON CONFLICT DO NOTHING', ['{}']);
      const { data } = await db.one('SELECT data FROM settings WHERE id = 1');
      settings = { ...DEFAULT_SETTINGS, ...data, scoring: { ...DEFAULT_SETTINGS.scoring, ...data.scoring } };
    }
    return settings;
  }
  async function saveSettings(patch) {
    await getSettings();
    await db.rows('UPDATE settings SET data = data || $1 WHERE id = 1', [JSON.stringify(patch)]);
    settings = null;
    changed();
  }
  async function getTracks() {
    if (!tracks) {
      const saved = new Map((await db.rows('SELECT id, overrides FROM games')).map((g) => [g.id, g.overrides]));
      tracks = TRACKS.map((t) => ({ ...t, ...saved.get(t.id) }));
    }
    return tracks;
  }
  async function saveTrack(id, overrides) {
    await db.rows('INSERT INTO games (id, overrides) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET overrides = games.overrides || $2', [id, JSON.stringify(overrides)]);
    tracks = null;
  }

  /** Teams, solves and scores in one snapshot, reused until something changes (or for 2 seconds). */
  async function board() {
    if (cache && cache.until > Date.now()) return cache.promise;
    const mine = generation;
    const promise = (async () => {
      const { scoring } = await getSettings();
      const [teams, solves, penalties, adjustments] = await Promise.all([
        db.rows(`SELECT t.*, (SELECT count(*) FROM users u WHERE u.team_id = t.id)::int AS members FROM teams t`),
        db.rows(`SELECT s.team_id, s.game_id, s.stage, s.forfeited, s.solved_at FROM solves s JOIN teams t ON t.id = s.team_id WHERE NOT t.disqualified ORDER BY s.id`),
        db.rows(`SELECT team_id, game_id, stage, sum(points)::int AS points FROM (
                   SELECT team_id, game_id, stage, penalty AS points FROM attempts WHERE penalty > 0
                   UNION ALL SELECT team_id, game_id, stage, cost FROM hint_unlocks WHERE cost > 0) x GROUP BY 1, 2, 3`),
        db.rows('SELECT team_id, sum(points)::int AS points FROM adjustments GROUP BY 1'),
      ]);
      const scores = computeScores(scoring, solves, penalties);
      const lost = new Map(penalties.map((p) => [`${p.team_id}:${p.game_id}:${p.stage}`, p.points]));
      const adj = new Map(adjustments.map((a) => [a.team_id, a.points]));
      const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);
      const rows = teams.filter((t) => !t.disqualified).map((t) => {
        const list = scores.teams.get(t.id) ?? [], games = list.filter((s) => s.gameId !== VAULT);
        const scored = list.filter((s) => s.points > 0).map((s) => s.solvedAt.getTime());
        const vaultBonus = sum(list.filter((s) => s.gameId === VAULT), (s) => s.points);
        const adjustmentsTotal = adj.get(t.id) ?? 0;
        return {
          teamId: t.id, teamName: t.name, freshers: t.freshers, membersCount: t.members,
          solvedCount: games.length, basePoints: sum(games, (s) => s.base), speedBonus: sum(games, (s) => s.bonus), penalties: sum(games, (s) => s.penalty),
          vaultBonus, adjustments: adjustmentsTotal, score: sum(list, (s) => s.points) + adjustmentsTotal,
          lastScoredAt: scored.length ? new Date(Math.max(...scored)).toISOString() : null,
          solves: Object.fromEntries(games.map((s) => [`${s.gameId}:${s.stage}`, s.forfeited ? 'passed' : s.rank === 1 ? 'first' : 'solved'])),
        };
      }).sort((a, b) => b.score - a.score || (a.lastScoredAt ?? '~').localeCompare(b.lastScoredAt ?? '~') || a.teamName.localeCompare(b.teamName));
      return { teams: new Map(teams.map((t) => [t.id, t])), scores, lost, scoring, rows };
    })();
    if (mine === generation) cache = { promise, until: Date.now() + 2000 };
    promise.catch(() => { cache = null; });
    return promise;
  }

  /** One stage as one team sees it. */
  function stageOf(b, teamId, gameId, stage) {
    const own = b.scores.teams.get(teamId)?.find((s) => s.gameId === gameId && s.stage === stage) ?? null;
    const next = nextSolve(b.scoring, b.scores, gameId, stage);
    const lost = b.lost.get(`${teamId}:${gameId}:${stage}`) ?? 0;
    return {
      solvers: next.solvers, value: stageInfo(b.scores, gameId, stage)?.value ?? b.scoring[`stage${stage}`].max, nextValue: next.value, nextBonus: next.bonus,
      // worth = what solving now would pay, without the bonus; penalties already taken off
      worth: Math.max(0, (own ? own.base : next.value) - lost), lost,
      points: own?.points ?? 0, bonus: own?.bonus ?? 0, base: own?.base ?? 0, rank: own?.rank ?? null, forfeited: own?.forfeited ?? false,
    };
  }

  function windowState(s, now = Date.now()) {
    const before = s.enforceWindow && now < Date.parse(s.eventStartIso);
    if (!s.eventOpen) return { open: false, before, reason: 'The event is paused by the organizers.' }; // a pause before the start must not show the puzzles
    if (before) return { open: false, before, reason: 'The event window has not opened yet.' };
    if (s.enforceWindow && now > Date.parse(s.eventEndIso)) return { open: false, over: true, reason: 'The event window has closed.' };
    return { open: true };
  }

  const passedOf = (rows) => ({ 1: rows.some((r) => r.stage === 1), 2: rows.some((r) => r.stage === 2) });

  async function guard(team, gameId, stage, { acting }) {
    const s = await getSettings(), w = windowState(s);
    if (!Object.hasOwn(GAMES, gameId) || ![1, 2].includes(stage)) throw new Refusal(404, 'Game track not found.');
    if (team.disqualified) throw new Refusal(403, 'Your team has been disqualified.');
    if (!w.open && (acting || w.before)) throw new Refusal(403, w.reason);
    return { s, w };
  }

  /** Loads (or starts) a team's state on a track. Inside a transaction it also locks the row. */
  async function loadState(t, teamId, gameId) {
    const sql = 'SELECT state FROM game_state WHERE team_id = $1 AND game_id = $2 FOR UPDATE';
    let row = await t.one(sql, [teamId, gameId]);
    if (!row) {
      await t.rows('SELECT pg_advisory_xact_lock(hashtext($1))', [`init:${gameId}`]);
      const { n } = await t.one('SELECT count(*) AS n FROM game_state WHERE game_id = $1', [gameId]);
      await t.rows('INSERT INTO game_state (team_id, game_id, state) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [teamId, gameId, JSON.stringify(GAMES[gameId].init({ number: n }))]);
      row = await t.one(sql, [teamId, gameId]);
    }
    return row.state;
  }

  async function viewGame(team, gameId, stage) {
    const { s, w } = await guard(team, gameId, stage, { acting: false });
    const { state, passed } = await db.tx(async (t) => ({
      state: await loadState(t, team.id, gameId),
      passed: passedOf(await t.rows('SELECT stage FROM solves WHERE team_id = $1 AND game_id = $2', [team.id, gameId])),
    }));
    if (stage === 2 && !passed[1]) throw new Refusal(403, 'Clear Stage 1 first to unlock Stage 2.');
    if (stage === 2 && !s.stage2Open) throw new Refusal(403, 'Stage 2 is currently locked by organizers.');
    const b = await board();
    return GAMES[gameId].view({
      state, stage, passed, team, stage2Open: s.stage2Open, now: Date.now(), over: !!w.over, giftPiece: passed[2] ? giftWord(team, gameId) : null,
      stages: { 1: stageOf(b, team.id, gameId, 1), 2: stageOf(b, team.id, gameId, 2) },
    });
  }

  async function act(user, team, gameId, stage, name, body) {
    const { s } = await guard(team, gameId, stage, { acting: true });
    const game = GAMES[gameId];
    const action = Object.hasOwn(game.actions[stage], name) ? game.actions[stage][name] : null;
    if (!action) throw new Refusal(404, 'No such move.');
    const l = game.limits[name];
    if (l) limit(`${gameId}:${stage}:${name}:${l.by === 'user' ? user.id : team.id}`, l.max, l.per, l.say);

    const tracks = await getTracks();
    const out = await db.tx(async (t) => {
      const state = await loadState(t, team.id, gameId);
      const passed = passedOf(await t.rows('SELECT stage FROM solves WHERE team_id = $1 AND game_id = $2', [team.id, gameId]));
      if (stage === 2 && !passed[1]) throw new Refusal(403, 'Clear Stage 1 first to unlock Stage 2.');
      if (stage === 2 && !s.stage2Open) throw new Refusal(403, 'Stage 2 is currently locked by organizers.');
      if (passed[stage]) return { already: true, reply: 'Your team has already cleared this stage.' };

      const r = action({ state, stage, passed, team, now: Date.now() }, body);
      const result = r.solved ? 'solved' : r.forfeited ? 'forfeited' : r.wrong ? 'wrong' : 'ok';
      await t.rows('UPDATE game_state SET state = $3, updated_at = now() WHERE team_id = $1 AND game_id = $2', [team.id, gameId, JSON.stringify(state)]);
      await t.rows('INSERT INTO attempts (user_id, team_id, game_id, stage, action, detail, result, penalty) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
        [user.id, team.id, gameId, stage, name, (r.detail ?? '').replaceAll('\0', '').slice(0, 300), result, r.penalty ?? 0]);
      if (r.hint) {
        await t.rows('INSERT INTO hint_unlocks (team_id, game_id, stage, hint_id, cost) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING', [team.id, gameId, stage, r.hint.id, r.hint.cost]);
      }
      if (r.solved || r.forfeited) await recordSolve(t, team, gameId, stage, !!r.forfeited, tracks);
      return r;
    });
    if (out.solved || out.forfeited || out.penalty || out.hint) changed();

    const own = stageOf(await board(), team.id, gameId, stage);
    return {
      reply: out.reply, solved: !!out.solved, forfeited: !!out.forfeited, wrong: !!out.wrong, already: !!out.already,
      points: own.points, bonus: own.bonus, rank: own.rank, view: await viewGame(team, gameId, stage),
    };
  }

  /** Solves of one stage queue up behind a lock, so the row order is the finishing order. */
  async function recordSolve(t, team, gameId, stage, forfeited, tracks = []) {
    await t.rows('SELECT pg_advisory_xact_lock(hashtext($1))', [`solve:${gameId}:${stage}`]);
    const { n } = await t.one('SELECT count(*) AS n FROM solves WHERE game_id = $1 AND stage = $2 AND NOT forfeited', [gameId, stage]);
    await t.rows('INSERT INTO solves (team_id, game_id, stage, forfeited) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING', [team.id, gameId, stage, forfeited]);
    if (n > 0 || forfeited) return;
    const track = gameId === VAULT ? null : tracks.find((g) => g.id === gameId); // passed in: asking the database here could wait on itself
    const what = track ? `${track.name}, Stage ${stage}` : 'the Midnight Vault';
    await t.rows('INSERT INTO announcements (id, title, body) VALUES (gen_random_uuid(), $1, $2)', [`First to solve ${what}`, `${team.name} got there before everyone else.`]);
  }

  // ---------- hints on the Hints page ----------
  const freeAt = (h, s) => (h.freeAfter == null ? null : Date.parse(s.eventStartIso) + h.freeAfter);
  const textOf = (h, team) => (typeof h.content === 'function' ? h.content(team) : h.content);
  async function hints(team) {
    const s = await getSettings(), names = new Map((await getTracks()).map((g) => [g.id, g.name]));
    const before = !!windowState(s).before;
    const [open, solved] = team
      ? await Promise.all([db.rows('SELECT hint_id FROM hint_unlocks WHERE team_id = $1', [team.id]), db.rows('SELECT game_id, stage FROM solves WHERE team_id = $1', [team.id])])
      : [[], []];
    const bought = new Set(open.map((r) => r.hint_id)), done = new Set(solved.map((r) => `${r.game_id}:${r.stage}`));
    return HINTS.map((h) => {
      const at = freeAt(h, s), stageOpen = !before && team && (h.stage === 1 || done.has(`${h.gameId}:1`));
      const free = h.cost === 0 || (at !== null && Date.now() >= at);
      const shown = stageOpen && (free || bought.has(h.id));
      return {
        id: h.id, trackSlug: h.gameId, trackTitle: names.get(h.gameId), stage: h.stage, stageLabel: `Stage ${h.stage}`, cost: free ? 0 : h.cost,
        status: shown ? 'revealed' : 'locked', content: shown ? textOf(h, team) : undefined, freeAtIso: at !== null ? new Date(at).toISOString() : null,
        canUnlock: !!stageOpen && !shown && !done.has(`${h.gameId}:${h.stage}`),
        unlockNote: !team ? 'Sign in and join a team to unlock hints.' : !stageOpen ? (before ? 'Hints open when the event starts.' : 'Clear Stage 1 first.') : free ? 'Free hint' : `Costs ${h.cost} points from this stage.`,
      };
    });
  }
  async function unlockHint(user, team, id) {
    const h = HINTS.find((x) => x.id === id);
    if (!h) throw new Refusal(404, 'Hint not found.');
    const { s } = await guard(team, h.gameId, h.stage, { acting: true });
    if (h.stage === 2 && !s.stage2Open) throw new Refusal(403, 'Stage 2 is currently locked by organizers.');
    const mine = (await hints(team)).find((x) => x.id === id);
    if (mine.status !== 'revealed') {
      if (!mine.canUnlock) throw new Refusal(403, h.stage === 2 ? 'Clear Stage 1 first, or your team has already cleared this stage.' : 'Your team has already cleared this stage.');
      await db.tx(async (t) => {
        // Same row lock as a game move, so a hint can't slip in after the solve.
        await loadState(t, team.id, h.gameId);
        if (await t.one('SELECT 1 FROM solves WHERE team_id = $1 AND game_id = $2 AND stage = $3', [team.id, h.gameId, h.stage])) throw new Refusal(403, 'Your team has already cleared this stage.');
        const row = await t.one('INSERT INTO hint_unlocks (team_id, game_id, stage, hint_id, cost) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING hint_id', [team.id, h.gameId, h.stage, h.id, mine.cost]);
        if (row) await t.rows("INSERT INTO attempts (user_id, team_id, game_id, stage, action, detail, result) VALUES ($1,$2,$3,$4,'hint',$5,'ok')", [user.id, team.id, h.gameId, h.stage, h.id]);
      });
      changed();
    }
    return { id: h.id, status: 'revealed', content: textOf(h, team) };
  }

  async function giftPieces(team) {
    const done = new Set((await db.rows('SELECT game_id FROM solves WHERE team_id = $1 AND stage = 2', [team.id])).map((r) => r.game_id));
    return (await getTracks()).filter((g) => done.has(g.id)).map((g) => ({ gameId: g.id, number: g.number, gameName: g.name, word: giftWord(team, g.id) }));
  }

  /** The vault opens on the team's own seven words in chapter order. Returns whether the phrase was right. */
  async function openVault(user, team, phrase) {
    const correct = phrase === [...await getTracks()].sort((a, b) => a.number - b.number).map((g) => giftWord(team, g.id)).join(' ');
    const w = windowState(await getSettings());
    if (team.disqualified) throw new Refusal(403, 'Your team has been disqualified.');
    if (!w.open) throw new Refusal(403, w.reason);
    const pieces = await giftPieces(team);
    if (pieces.length < VAULT_MIN_PIECES) throw new Refusal(403, `Collect at least ${VAULT_MIN_PIECES} Gift Pieces before attempting the vault (${pieces.length} collected).`);
    limit(`vault:${team.id}`, 10, 60_000, 'Too many vault attempts. Please wait a minute.');
    await db.tx(async (t) => {
      if (await t.one('SELECT 1 FROM solves WHERE team_id = $1 AND game_id = $2', [team.id, VAULT])) throw new Refusal(409, 'Your team has already unsealed the vault.');
      await t.rows('INSERT INTO vault_attempts (team_id, user_id, text, success) VALUES ($1,$2,$3,$4)', [team.id, user.id, phrase.replaceAll('\0', ''), correct]);
      if (correct) await recordSolve(t, team, VAULT, 0, false);
    });
    if (correct) changed();
    return correct;
  }

  /** Admin: undo a stage (and Stage 2 with Stage 1), including its penalties. The audit log stays. */
  async function resetStage(teamId, gameId, stage) {
    if (!Object.hasOwn(GAMES, gameId) || ![1, 2].includes(stage)) throw new Refusal(404, 'Game track not found.');
    await db.tx(async (t) => {
      const state = await loadState(t, teamId, gameId);
      GAMES[gameId].reset(state, stage);
      const args = [teamId, gameId, stage];
      await t.rows('UPDATE game_state SET state = $3 WHERE team_id = $1 AND game_id = $2', [teamId, gameId, JSON.stringify(state)]);
      await t.rows('DELETE FROM solves WHERE team_id = $1 AND game_id = $2 AND stage >= $3', args);
      await t.rows('DELETE FROM solves WHERE team_id = $1 AND game_id = $2', [teamId, VAULT]); // it needs every Gift Piece, so it goes too
      await t.rows('DELETE FROM hint_unlocks WHERE team_id = $1 AND game_id = $2 AND stage >= $3', args);
      await t.rows('UPDATE attempts SET penalty = 0 WHERE team_id = $1 AND game_id = $2 AND stage >= $3', args);
    });
    changed();
  }

  return { limit, changed, getSettings, saveSettings, getTracks, saveTrack, board, stageOf, windowState, viewGame, act, hints, unlockHint, giftPieces, openVault, resetStage, loadState };
}
