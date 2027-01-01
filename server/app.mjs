import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import cookie from '@fastify/cookie';
import fastifyStatic from '@fastify/static';
import Fastify from 'fastify';
import { IS_PROD, MAX_TEAM_SIZE, VAULT_MIN_PIECES, secrets } from './config.mjs';
import { csvEscape, generateTeamCode, norm, safeEqualStr, signSessionToken, verifySessionToken } from './crypto.mjs';
import { commentText } from './games/elf-workshop.mjs';
import cipher from './games/cipher-chimney.mjs';
import { checkIdentity, fetchIdentity, googleFromEnv, startSignIn } from './google.mjs';
import { VAULT } from './scoring.mjs';
import { levelsScript } from './games/qubit.mjs';
import { archivePage, readings } from './games/sleigh-tracker.mjs';
import { giftWord } from './variants.mjs';
import { Refusal, createService } from './service.mjs';

const ROOT = path.join(import.meta.dirname, '..');
const USER_COOKIE = 'bl_hub_session', ADMIN_COOKIE = 'bl_hub_admin', GOOGLE_COOKIE = 'bl_hub_google', DAY = 86_400;
const ROLL = /^[a-zA-Z0-9][a-zA-Z0-9 /_-]{1,39}$/;
const text = (v, max) => String(v ?? '').replaceAll('\0', '').trim().slice(0, max);
const refuse = (status, message) => { throw new Refusal(status, message); };
const iso = (d) => d?.toISOString() ?? null;

const testAccountPage = (domain) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Test sign-in</title>
<body style="font:16px/1.5 system-ui;display:grid;place-items:center;min-height:90vh;margin:0;padding:16px;color:#1f1f1f"><form action="/api/auth/google/test" style="max-width:360px;display:grid;gap:12px">
<h1 style="font-size:22px;margin:0">Test sign-in</h1><p style="margin:0">Google is not connected yet, so this page takes its place on this computer only. Type any college email.</p>
<label>College email<input name="email" type="email" required autofocus placeholder="student1@${domain}" style="display:block;box-sizing:border-box;width:100%;font:inherit;padding:10px;margin-top:4px"></label>
<button style="font:inherit;padding:10px">Continue</button></form></body></html>`;

const HOPS = Number(process.env.PROXY_HOPS ?? 1);

/** Request bodies as plain data: no broken characters, nothing posing as an object method, no endless nesting. */
function tidy(v, depth = 0) {
  if (typeof v === 'string') return v.replaceAll('\0', '').toWellFormed();
  if (!v || typeof v !== 'object') return v;
  if (depth > 5) refuse(400, 'Malformed request.');
  if (Array.isArray(v)) return v.map((x) => tidy(x, depth + 1));
  return Object.fromEntries(Object.entries(v).filter(([k]) => !['toString', 'valueOf', 'toJSON', '__proto__'].includes(k)).map(([k, x]) => [k, tidy(x, depth + 1)]));
}
/** Team names without invisible or direction-changing characters. */
const plainName = (v) => text(String(v ?? '').normalize('NFKC').replace(/\s+/g, ' ').replace(/\p{C}/gu, ''), 41);

export async function buildApp(db, { sheetSync = () => {}, google = googleFromEnv(), dist = path.join(ROOT, 'dist') } = {}) {
  const app = Fastify({ trustProxy: (_address, hop) => hop < HOPS, bodyLimit: 32 * 1024, logger: false });
  const svc = createService(db);
  const domains = google?.domains ?? ['iiitkottayam.ac.in'];
  await app.register(cookie);

  app.addHook('preValidation', async (req) => { req.body = tidy(req.body); });
  app.addHook('onSend', async (req, reply) => {
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    reply.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    reply.header('X-Frame-Options', req.url.startsWith('/games/') ? 'SAMEORIGIN' : 'DENY');
    if (req.routeOptions.url?.startsWith('/api/')) reply.header('Cache-Control', 'no-store');
  });
  app.setErrorHandler((err, _req, reply) => {
    const status = err instanceof Refusal ? err.status : err.statusCode >= 400 && err.statusCode < 500 ? err.statusCode : 500;
    if (status === 500) console.error('[api]', err);
    const message = err instanceof Refusal ? err.message : status === 413 ? 'Request payload is too large.' : status === 500 ? 'Unexpected server error.' : 'Malformed request.';
    reply.code(status).send({ error: message });
  });

  // ---------- sessions ----------
  const setSession = (reply, name, payload) => reply.setCookie(name, signSessionToken({ ...payload, exp: Date.now() + DAY * 1000 }, secrets.SESSION_SECRET), { path: '/', httpOnly: true, sameSite: 'lax', secure: IS_PROD, maxAge: DAY });
  const session = (req, name) => verifySessionToken(req.cookies[name], secrets.SESSION_SECRET);

  /** { user, team }, either may be null */
  async function whoami(req) {
    const s = session(req, USER_COOKIE);
    if (s?.role !== 'user') return { user: null, team: null };
    const user = await db.one('SELECT * FROM users WHERE id = $1', [s.userId]);
    return { user, team: user?.team_id ? await db.one('SELECT * FROM teams WHERE id = $1', [user.team_id]) : null };
  }
  async function needUser(req) {
    const who = await whoami(req);
    if (!who.user) refuse(401, 'Please sign in first.');
    return who;
  }
  async function needTeam(req) {
    const who = await needUser(req);
    if (!who.team) refuse(400, 'Create or join a team first.');
    return who;
  }
  const isAdmin = (req) => session(req, ADMIN_COOKIE)?.role === 'admin';

  // ---------- what the browser sees ----------
  const publicUser = (u) => u && { id: u.id, name: u.name, email: u.email, teamId: u.team_id };

  async function teamSummary(team) {
    if (!team) return null;
    const [members, adjustments, b, pieces, tracks, vault] = await Promise.all([
      db.rows('SELECT id, name, email FROM users WHERE team_id = $1 ORDER BY created_at', [team.id]),
      db.rows('SELECT * FROM adjustments WHERE team_id = $1 ORDER BY at DESC', [team.id]),
      svc.board(), svc.giftPieces(team), svc.getTracks(),
      db.one('SELECT solved_at FROM solves WHERE team_id = $1 AND game_id = $2', [team.id, VAULT]),
    ]);
    const i = b.rows.findIndex((r) => r.teamId === team.id), row = b.rows[i];
    return {
      id: team.id, name: team.name, code: team.code, leadUserId: team.lead_user_id, leadRollNumber: team.lead_roll_number,
      freshers: team.freshers, disqualified: team.disqualified, members, rank: row ? i + 1 : null,
      score: row?.score ?? 0, basePoints: row?.basePoints ?? 0, speedBonus: row?.speedBonus ?? 0, penalties: row?.penalties ?? 0, vaultBonus: row?.vaultBonus ?? 0,
      adjustmentsTotal: row?.adjustments ?? 0,
      adjustments: adjustments.map((a) => ({ id: a.id, teamId: a.team_id, points: a.points, reason: a.reason, admin: a.admin, time: iso(a.at) })),
      solvedStages: row?.solvedCount ?? 0, totalStages: tracks.length * 2, vaultOpened: !!vault, vaultOpenedAt: iso(vault?.solved_at), giftPieces: pieces,
    };
  }

  async function gamesFor(team) {
    const [s, tracks, b] = await Promise.all([svc.getSettings(), svc.getTracks(), svc.board()]);
    // Read solves directly: a disqualified team is not on the board but still has progress.
    const solves = team ? await db.rows('SELECT game_id, stage, solved_at FROM solves WHERE team_id = $1', [team.id]) : [];
    return tracks.map((g) => {
      const own = (n) => solves.find((x) => x.game_id === g.id && x.stage === n);
      const status = { 1: own(1) ? 'completed' : 'unlocked', 2: own(2) ? 'completed' : own(1) && s.stage2Open ? 'unlocked' : 'locked' };
      return {
        slug: g.id, number: g.number, title: g.name, club: g.club, shortDesc: g.shortDesc, accentIcon: g.accentIcon, positionDesktop: g.position,
        status: own(2) ? 'completed' : 'unlocked', giftPiece: own(2) ? giftWord(team, g.id) : null,
        stages: [1, 2].map((n) => {
          const st = svc.stageOf(b, team?.id, g.id, n);
          return {
            id: `stage-${n}`, number: n, title: g.stages[n - 1], status: status[n], points: own(n) ? st.base : st.nextValue, solvers: st.solvers, nextBonus: st.nextBonus,
            unlockRequirement: n === 1 ? (team ? 'Open to all registered teams' : 'Sign in and create or join a team to play') : s.stage2Open ? 'Clear Stage 1 to unlock Stage 2' : 'Stage 2 is currently locked by organizers',
            promptPreview: status[n] === 'locked' ? undefined : g.prompts[n - 1],
            solvedAt: iso(own(n)?.solved_at), awardedPoints: own(n) ? st.points : null, speedBonus: own(n) ? st.bonus : null, penalty: st.lost, forfeited: st.forfeited,
          };
        }),
      };
    });
  }

  // ---------- public ----------
  app.get('/healthz', async () => ({ ok: !!(await db.one('SELECT 1')) }));
  app.get('/api/config', async () => {
    const s = await svc.getSettings(), w = svc.windowState(s);
    return {
      eventName: s.eventName, eventStartIso: s.eventStartIso, eventEndIso: s.eventEndIso, eventOpen: s.eventOpen, enforceWindow: s.enforceWindow, stage2Open: s.stage2Open,
      collegeDomains: domains,
      acceptingSubmissions: w.open, notStarted: !!w.before, statusMessage: w.reason ?? null,
      scoring: { ...s.scoring, vaultBonus: s.scoring.vault, vaultMinPieces: VAULT_MIN_PIECES, maxTeamSize: MAX_TEAM_SIZE },
    };
  });
  const announcements = async () => (await db.rows('SELECT * FROM announcements ORDER BY created_at DESC LIMIT 60')).map((a) => ({ id: a.id, title: a.title, body: a.body, createdAt: iso(a.created_at) }));
  app.get('/api/announcements', async () => ({ announcements: await announcements() }));

  // ---------- accounts ----------
  app.get('/api/auth/me', async (req) => {
    const { user, team } = await whoami(req);
    return { user: publicUser(user), team: await teamSummary(team) };
  });
  /** The first sign-in creates the player. Then: team first, games after. */
  async function enter(reply, email, name) {
    const user = await db.one('INSERT INTO users (id, name, email) VALUES ($1,$2,$3) ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email RETURNING *', [crypto.randomUUID(), text(name, 80) || email.split('@')[0], email]);
    setSession(reply, USER_COOKIE, { role: 'user', userId: user.id });
    return reply.redirect(user.team_id ? '/map' : '/dashboard');
  }
  const back = (reply, reason) => reply.redirect(`/login?error=${reason}`);
  if (google) {
    app.get('/api/auth/google', async (_req, reply) => {
      const { url, memo } = startSignIn(google);
      setSession(reply, GOOGLE_COOKIE, memo);
      return reply.redirect(url);
    });
    app.get('/api/auth/google/callback', async (req, reply) => {
      const memo = session(req, GOOGLE_COOKIE), { code, state, error } = req.query;
      reply.clearCookie(GOOGLE_COOKIE, { path: '/' });
      if (error) return back(reply, 'cancelled');
      if (!memo?.state || typeof code !== 'string' || typeof state !== 'string' || !safeEqualStr(state, memo.state)) return back(reply, 'failed');
      let who;
      try { who = await fetchIdentity(google, code, memo.verifier); } catch (err) { console.error('[google]', err.message); return back(reply, 'failed'); }
      const refused = checkIdentity(google, who, memo.nonce);
      return refused ? back(reply, refused) : enter(reply, who.email.toLowerCase(), who.name);
    });
  } else if (!IS_PROD) {
    // Stands in for Google's page on a developer's computer until the Google settings exist. Production never has it.
    app.get('/api/auth/google', async (_req, reply) => reply.type('text/html; charset=utf-8').send(testAccountPage(domains[0])));
    app.get('/api/auth/google/test', async (req, reply) => {
      const email = text(req.query.email, 120).toLowerCase();
      return /^[^\s@]+@[^\s@]+$/.test(email) && domains.includes(email.split('@')[1]) ? enter(reply, email, req.query.name) : back(reply, 'domain');
    });
  }
  app.post('/api/auth/logout', async (_req, reply) => { reply.clearCookie(USER_COOKIE, { path: '/' }); return { ok: true }; });

  // ---------- teams ----------
  async function needNoTeam(req) {
    const { user } = await needUser(req);
    if (user.team_id) refuse(409, 'You are already in a team.');
    return user;
  }
  app.get('/api/teams/available', async (req) => {
    await needNoTeam(req);
    const rows = await db.rows(`SELECT t.id, t.name, t.lead_roll_number, l.name AS lead_name, count(u.id)::int AS n FROM teams t
      LEFT JOIN users u ON u.team_id = t.id LEFT JOIN users l ON l.id = t.lead_user_id
      WHERE NOT t.disqualified GROUP BY t.id, l.name HAVING count(u.id) < $1 ORDER BY t.created_at`, [MAX_TEAM_SIZE]);
    return { teams: rows.map((t) => ({ id: t.id, name: t.name, leadName: t.lead_name, leadRollNumber: t.lead_roll_number, memberCount: t.n })) };
  });
  app.post('/api/teams', async (req, reply) => {
    const user = await needNoTeam(req);
    const name = plainName(req.body?.name), roll = text(req.body?.leadRollNumber, 41);
    if (name.length < 2 || name.length > 40) refuse(400, 'Team name must be between 2 and 40 characters.');
    if (!ROLL.test(roll)) refuse(400, 'Enter a valid roll number (2 to 40 characters).');
    const team = await db.tx(async (t) => {
      const codes = new Set((await t.rows('SELECT code FROM teams')).map((r) => r.code));
      const row = await t.one('INSERT INTO teams (id, code, name, lead_user_id, lead_roll_number, freshers) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING RETURNING *', [crypto.randomUUID(), generateTeamCode(codes), name, user.id, roll, !!req.body?.freshers]);
      if (!row) refuse(409, 'That team name is already taken.');
      if (!(await t.one('UPDATE users SET team_id = $1 WHERE id = $2 AND team_id IS NULL RETURNING id', [row.id, user.id]))) refuse(409, 'You are already in a team.');
      return row;
    });
    svc.changed(); sheetSync();
    return reply.code(201).send({ team: await teamSummary(team) });
  });
  app.post('/api/teams/join', async (req) => {
    const user = await needNoTeam(req), code = norm(req.body?.code); // the code is the only way in, so nobody can walk into a rival's team
    if (code.length < 3 || code.length > 24) refuse(400, 'Enter a valid team code (3–24 letters/digits).');
    svc.limit(`join:${user.id}`, 10, 60_000);
    const team = await db.tx(async (t) => {
      const row = await t.one(`SELECT * FROM teams WHERE code = $1 AND NOT disqualified FOR UPDATE`, [code]);
      if (!row) refuse(404, 'No team found with that code.');
      const { n } = await t.one('SELECT count(*) AS n FROM users WHERE team_id = $1', [row.id]);
      if (n >= MAX_TEAM_SIZE) refuse(409, `This team is full (maximum ${MAX_TEAM_SIZE} members).`);
      if (!(await t.one('UPDATE users SET team_id = $1 WHERE id = $2 AND team_id IS NULL RETURNING id', [row.id, user.id]))) refuse(409, 'You are already in a team.');
      return row;
    });
    svc.changed();
    return { team: await teamSummary(team) };
  });
  app.post('/api/teams/lead', async (req) => {
    const { user, team } = await needTeam(req), roll = text(req.body?.leadRollNumber, 41);
    if (!ROLL.test(roll)) refuse(400, 'Enter a valid roll number (2 to 40 characters).');
    const row = await db.one('UPDATE teams SET lead_user_id = $1, lead_roll_number = $2 WHERE id = $3 AND lead_user_id IS NULL RETURNING *', [user.id, roll, team.id]);
    if (!row) refuse(409, 'This team already has a lead.');
    sheetSync();
    return { team: await teamSummary(row) };
  });
  app.get('/api/teams/me', async (req) => ({ team: await teamSummary((await needUser(req)).team) }));

  // ---------- games ----------
  app.get('/api/games', async (req) => ({ games: await gamesFor((await whoami(req)).team) }));
  app.get('/api/games/:slug', async (req) => {
    const game = (await gamesFor((await whoami(req)).team)).find((g) => g.slug === req.params.slug);
    return game ? { game } : refuse(404, 'Game track not found.');
  });
  app.get('/api/games/cipher-chimney/photo', async (req, reply) => {
    const { team } = await needTeam(req);
    await svc.viewGame(team, 'cipher-chimney', 2); // refuses until the letter is solved
    const { state } = await db.one("SELECT state FROM game_state WHERE team_id = $1 AND game_id = 'cipher-chimney'", [team.id]);
    return reply.type('image/jpeg').header('Content-Disposition', 'attachment; filename="santas_photograph.jpg"').send(cipher.photo(state, team));
  });
  app.get('/api/games/:slug/:stage/state', async (req) => {
    const { team } = await needTeam(req);
    return { view: await svc.viewGame(team, req.params.slug, Number(req.params.stage)) };
  });
  app.post('/api/games/:slug/:stage/:action', async (req) => {
    const { user, team } = await needTeam(req), { slug, stage, action } = req.params;
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const out = await svc.act(user, team, slug, Number(stage), action, body);
    if (!out.solved && !out.forfeited) return out;
    return { ...out, game: (await gamesFor(team)).find((g) => g.slug === slug), team: await teamSummary(team) };
  });

  // ---------- hints, leaderboard, vault ----------
  app.get('/api/hints', async (req) => ({ hints: await svc.hints((await whoami(req)).team) }));
  app.post('/api/hints/:id/unlock', async (req) => {
    const { user, team } = await needTeam(req);
    return { hint: await svc.unlockHint(user, team, req.params.id), team: await teamSummary(team) };
  });
  app.get('/api/leaderboard', async (req) => {
    const freshers = req.query.freshers === 'true', mine = (await whoami(req)).user?.team_id;
    const [b, tracks] = await Promise.all([svc.board(), svc.getTracks()]);
    return {
      freshers, tracks: tracks.map((g) => ({ slug: g.id, number: g.number, title: g.name })),
      entries: b.rows.filter((r) => !freshers || r.freshers).map((r, i) => ({ rank: i + 1, ...r, isCurrentTeam: r.teamId === mine })),
    };
  });
  app.get('/api/vault/status', async (req) => {
    const { team } = await whoami(req), s = await svc.getSettings();
    const [pieces, tracks, opened] = await Promise.all([team ? svc.giftPieces(team) : [], svc.getTracks(), team && db.one('SELECT solved_at FROM solves WHERE team_id = $1 AND game_id = $2', [team.id, VAULT])]);
    return {
      minPiecesRequired: VAULT_MIN_PIECES, totalTracks: tracks.length, earnedCount: pieces.length, earnedPieces: pieces, eligible: pieces.length >= VAULT_MIN_PIECES,
      vaultBonus: s.scoring.vault, riddle: s.vaultRiddle, opened: !!opened, openedAt: iso(opened?.solved_at), awardedPoints: opened ? s.scoring.vault : null,
      tracks: tracks.map((g) => ({ slug: g.id, title: g.name, number: g.number, cleared: pieces.some((p) => p.gameId === g.id) })),
    };
  });
  app.post('/api/vault/submit', async (req) => {
    const { user, team } = await needTeam(req), clean = (v) => text(v, 200).replace(/\s+/g, ' ').toUpperCase();
    const phrase = clean(req.body?.passphrase);
    if (!phrase) refuse(400, 'Please enter the final passphrase.');
    if (!(await svc.openVault(user, team, phrase))) return { unlocked: false, message: 'Incorrect passphrase. Check your Gift Pieces and ordering riddle.' };
    const bonus = (await svc.getSettings()).scoring.vault;
    return { unlocked: true, pointsAwarded: bonus, openedAt: new Date().toISOString(), message: `The Midnight Vault is unsealed! +${bonus} pts awarded to ${team.name}.` };
  });

  // ---------- admin ----------
  app.post('/api/admin/login', async (req, reply) => {
    if (!safeEqualStr(String(req.body?.password ?? ''), secrets.ADMIN_PASSWORD)) {
      svc.limit(`admin:${req.ip}`, 10, 60_000); // only wrong ones count, so nobody can lock the organizers out
      refuse(401, 'Invalid admin password.');
    }
    setSession(reply, ADMIN_COOKIE, { role: 'admin' });
    return { ok: true };
  });
  app.post('/api/admin/logout', async (_req, reply) => { reply.clearCookie(ADMIN_COOKIE, { path: '/' }); return { ok: true }; });
  app.get('/api/admin/me', async (req) => ({ authenticated: isAdmin(req) }));

  await app.register(async (admin) => {
    admin.addHook('onRequest', async (req) => { if (!isAdmin(req)) refuse(401, 'Admin authentication required.'); });
    const teamOr404 = async (id) => (/^[0-9a-f-]{36}$/.test(id ?? '') && (await db.one('SELECT * FROM teams WHERE id = $1', [id]))) || refuse(404, 'Team not found.');

    admin.get('/overview', async () => {
      const [settings, games, teams, attempts, vault] = await Promise.all([
        svc.getSettings(), svc.getTracks(), db.rows('SELECT * FROM teams ORDER BY created_at'),
        db.rows(`SELECT a.*, t.name AS team, u.name AS "user" FROM attempts a JOIN teams t ON t.id = a.team_id LEFT JOIN users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT 100`),
        db.rows('SELECT v.*, t.name AS team FROM vault_attempts v JOIN teams t ON t.id = v.team_id ORDER BY v.id DESC LIMIT 20'),
      ]);
      const progress = await db.rows('SELECT team_id, game_id, stage, forfeited, solved_at FROM solves');
      return {
        settings, games: games.map(({ id, number, name, club }) => ({ id, number, name, club })),
        teams: await Promise.all(teams.map(async (t) => ({ ...(await teamSummary(t)), progress: progress.filter((p) => p.team_id === t.id).map((p) => ({ gameId: p.game_id, stage: p.stage, forfeited: p.forfeited, at: iso(p.solved_at) })) }))),
        recentAttempts: attempts.map((a) => ({ id: a.id, teamName: a.team, userName: a.user, gameId: a.game_id, stage: a.stage, action: a.action, detail: a.detail, result: a.result, penalty: a.penalty, time: iso(a.at) })),
        recentVaultAttempts: vault.map((v) => ({ id: v.id, teamName: v.team, text: v.text, success: v.success, time: iso(v.at) })),
        announcements: await announcements(),
      };
    });
    admin.patch('/settings', async (req) => {
      const b = req.body ?? {}, patch = {};
      for (const k of ['eventOpen', 'enforceWindow', 'stage2Open']) if (typeof b[k] === 'boolean') patch[k] = b[k];
      if (typeof b.vaultRiddle === 'string') patch.vaultRiddle = text(b.vaultRiddle, 400);
      const old = await svc.getSettings();
      for (const k of ['eventStartIso', 'eventEndIso']) if (b[k] !== undefined) {
        if (!Number.isFinite(Date.parse(b[k]))) refuse(400, 'Enter a valid event date and time.');
        patch[k] = new Date(b[k]).toISOString();
      }
      if (Date.parse(patch.eventEndIso ?? old.eventEndIso) <= Date.parse(patch.eventStartIso ?? old.eventStartIso)) refuse(400, 'The event must end after it starts.');
      if (b.scoring !== undefined) {
        const s = b.scoring ?? {}, num = (v) => Number.isInteger(v) && v >= 0 && v <= 10_000;
        const stage = (x) => num(x?.max) && num(x?.min) && x.min <= x.max;
        if (!stage(s.stage1) || !stage(s.stage2) || !num(s.vault) || !num(s.decay) || s.decay < 1 || !Array.isArray(s.bonus) || s.bonus.length > 10 || !s.bonus.every(num)) refuse(400, 'Scoring needs whole numbers, with each minimum at or below its maximum and decay of at least 1.');
        const pair = ({ max, min }) => ({ max, min });
        patch.scoring = { stage1: pair(s.stage1), stage2: pair(s.stage2), decay: s.decay, bonus: s.bonus, vault: s.vault };
      }
      await svc.saveSettings(patch);
      return { ok: true };
    });
    admin.put('/games/:id', async (req) => {
      if (!(await svc.getTracks()).some((g) => g.id === req.params.id)) refuse(404, 'Game not found.');
      const patch = {};
      if (text(req.body?.name, 80)) patch.name = text(req.body.name, 80);
      if (text(req.body?.club, 80)) patch.club = text(req.body.club, 80);
      await svc.saveTrack(req.params.id, patch);
      return { ok: true };
    });
    admin.post('/adjustments', async (req, reply) => {
      const team = await teamOr404(req.body?.teamId), points = Math.round(Number(req.body?.points)), reason = text(req.body?.reason, 200);
      if (!Number.isFinite(points) || points === 0 || Math.abs(points) > 10_000) refuse(400, 'Enter a valid non-zero point adjustment.');
      if (!reason) refuse(400, 'Please provide a reason.');
      await db.rows("INSERT INTO adjustments (id, team_id, points, reason, admin) VALUES ($1,$2,$3,$4,'admin')", [crypto.randomUUID(), team.id, points, reason]);
      svc.changed();
      return reply.code(201).send({ ok: true });
    });
    admin.patch('/teams/:id', async (req) => {
      const team = await teamOr404(req.params.id), b = req.body ?? {}, or = (v, old) => (typeof v === 'boolean' ? v : old);
      await db.rows('UPDATE teams SET disqualified = $2, freshers = $3 WHERE id = $1', [team.id, or(b.disqualified, team.disqualified), or(b.freshers, team.freshers)]);
      svc.changed();
      return { ok: true };
    });
    admin.post('/teams/:id/reset', async (req) => {
      const team = await teamOr404(req.params.id);
      await svc.resetStage(team.id, String(req.body?.gameId), Number(req.body?.stage));
      return { ok: true };
    });
    admin.post('/announcements', async (req, reply) => {
      const title = text(req.body?.title, 120), body = text(req.body?.body, 600);
      if (!title || !body) refuse(400, 'Title and message are required.');
      await db.rows('INSERT INTO announcements (id, title, body) VALUES ($1,$2,$3)', [crypto.randomUUID(), title, body]);
      return reply.code(201).send({ ok: true });
    });
    const csv = (reply, name, head, rows) => reply.type('text/csv; charset=utf-8').header('Content-Disposition', `attachment; filename="${name}"`).send([head, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n'));
    admin.get('/export/solves.csv', async (_req, reply) => {
      const [solves, b] = await Promise.all([db.rows('SELECT s.*, t.name, t.code, t.freshers, t.disqualified FROM solves s JOIN teams t ON t.id = s.team_id ORDER BY s.id'), svc.board()]);
      return csv(reply, 'solves-export.csv', ['solved_at', 'team_name', 'team_code', 'freshers', 'disqualified', 'game_id', 'stage', 'solve_rank', 'value', 'first_bonus', 'penalty', 'points'], solves.map((s) => {
        const p = b.scores.teams.get(s.team_id)?.find((x) => x.gameId === s.game_id && x.stage === s.stage);
        return [iso(s.solved_at), s.name, s.code, s.freshers ? 'yes' : 'no', s.disqualified ? 'yes' : 'no', s.game_id, s.stage, p?.rank ?? '', p?.base ?? 0, p?.bonus ?? 0, p?.penalty ?? 0, p?.points ?? 0];
      }));
    });
    admin.get('/export/leaderboard.csv', async (_req, reply) => csv(reply, 'leaderboard.csv', ['rank', 'team', 'freshers', 'score', 'stage_points', 'first_bonus', 'penalties', 'vault', 'adjustments', 'last_scored_at'],
      (await svc.board()).rows.map((r, i) => [i + 1, r.teamName, r.freshers ? 'yes' : 'no', r.score, r.basePoints, r.speedBonus, r.penalties, r.vaultBonus, r.adjustments, r.lastScoredAt ?? ''])));
  }, { prefix: '/api/admin' });

  // ---------- embedded games and the site itself ----------
  await app.register(async (games) => {
    games.addHook('onRequest', async (req) => {
      // The archive holds Stage 2 clues, so its pages stay shut until Stage 1 is cleared.
      if (!decodeURIComponent(req.url).includes('sleigh/stage2')) return;
      const { team } = await needTeam(req);
      await svc.viewGame(team, 'santas-sleigh-tracker', 2);
    });
    // Three files carry a team's own puzzle, so they are made for whoever asks.
    const teamFile = (url, slug, stage, type, make) => games.get(url, async (req, reply) => {
      const { team } = await needTeam(req);
      await svc.viewGame(team, slug, stage);
      return reply.type(`${type}; charset=utf-8`).header('Cache-Control', 'no-store').send(make(team));
    });
    teamFile('/games/qubit/levels.js', 'qubit', 1, 'text/javascript', levelsScript);
    teamFile('/games/sleigh/stage1/data/sample-readings.json', 'santas-sleigh-tracker', 1, 'application/json', readings);
    for (const page of ['index.html', 'cloud-log.html', 'archive.html']) teamFile(`/games/sleigh/stage2/${page}`, 'santas-sleigh-tracker', 2, 'text/html', (team) => archivePage(team, page));
    await games.register(fastifyStatic, { root: path.join(ROOT, 'games-static'), prefix: '/games/', maxAge: 0, decorateReply: false });
  });

  const indexFile = path.join(dist, 'index.html');
  if (fs.existsSync(indexFile)) {
    const html = fs.readFileSync(indexFile, 'utf8');
    await app.register(fastifyStatic, { root: path.join(dist, 'assets'), prefix: '/assets/', immutable: true, maxAge: '30d' });
    app.get('/favicon.png', (_req, reply) => reply.type('image/png').send(fs.createReadStream(path.join(dist, 'favicon.png'))));
    app.setNotFoundHandler(async (req, reply) => {
      if (req.method !== 'GET' || req.url.startsWith('/api/') || req.url.startsWith('/games/') || req.url.startsWith('/assets/')) return reply.code(404).send({ error: 'Not found.' });
      let page = html;
      // Part of the Web Dev puzzle: its first clue is a real comment in this page's source.
      if (req.url.startsWith('/tracks/elf-workshop') && !svc.windowState(await svc.getSettings()).before) {
        const { team } = await whoami(req); // each team has its own clue
        if (team) page = html.replace('<body', () => `<!-- ${commentText(team)} -->\n  <body`);
      }
      return reply.type('text/html; charset=utf-8').header('Cache-Control', page === html ? 'no-cache' : 'no-store').send(page);
    });
  } else {
    app.setNotFoundHandler((_req, reply) => reply.code(404).send({ error: 'Not found.' }));
  }
  return app;
}
