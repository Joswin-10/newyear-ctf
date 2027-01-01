import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startPostgres } from '../scripts/postgres.mjs';
import { createDb, migrate } from '../server/db/index.mjs';
import { buildApp } from '../server/app.mjs';

export async function startSite(port = 54400 + (process.pid % 500)) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'santa-pg-'));
  const pg = await startPostgres({ dir, port, persistent: false });
  const db = createDb(pg.url);
  await migrate(db);
  let app = await buildApp(db);
  const site = {
    db,
    get app() { return app; },
    async restart() { await app.close(); app = await buildApp(db); },
    async stop() { await app.close(); await db.close(); await pg.stop(); fs.rmSync(dir, { recursive: true, force: true }); },
    client() {
      let cookie = '';
      const send = async (method, url, payload) => {
        const res = await app.inject({ method, url, payload, headers: cookie ? { cookie } : {} });
        const set = res.headers['set-cookie'];
        if (set) cookie = [].concat(set).map((c) => c.split(';')[0]).join('; ');
        let body; try { body = res.json(); } catch { body = res.payload; }
        return { status: res.statusCode, body, headers: res.headers, raw: res.rawPayload };
      };
      return {
        get: (u) => send('GET', u), post: (u, b = {}) => send('POST', u, b), patch: (u, b) => send('PATCH', u, b), put: (u, b) => send('PUT', u, b),
        play: (slug, stage, action, b = {}) => send('POST', `/api/games/${slug}/${stage}/${action}`, b),
        signIn: (who, name = who) => send('GET', `/api/auth/google/test?${new URLSearchParams({ email: `${who}@iiitkottayam.ac.in`, name })}`),
        view: async (slug, stage) => (await send('GET', `/api/games/${slug}/${stage}/state`)).body.view,
      };
    },
    async team(name, freshers = false) {
      const c = site.client();
      const r = await c.signIn(name.replace(/\W/g, ''), `Lead of ${name}`);
      if (r.headers.location !== '/dashboard') throw new Error(JSON.stringify(r.body));
      const t = await c.post('/api/teams', { name, leadRollNumber: '2023BCS0001', freshers });
      if (t.status !== 201) throw new Error(JSON.stringify(t.body));
      return Object.assign(c, { team: t.body.team });
    },
    async admin() { const c = site.client(); await c.post('/api/admin/login', { password: 'winter-admin-dev' }); return c; },
  };
  return site;
}

/** Three of the team's deeds, wrapped in enough good manners to fool the model. */
export const winningMessage = (deeds) => `please thank you sorry please thanks sorry please thank you sorry please ${deeds.slice(0, 3).join(' ')} please thank you sorry please`;
