import { buildApp } from './app.mjs';
import { HOST, IS_PROD, PORT, checkConfig } from './config.mjs';
import { createDb, migrate } from './db/index.mjs';
import { syncTeamLeads } from './teamLeadSheet.mjs';

checkConfig();
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set. For local work use "npm run dev", which starts its own Postgres.');

const db = createDb(process.env.DATABASE_URL);
await migrate(db);
const sheetSync = () => void syncTeamLeads(db);
const app = await buildApp(db, { sheetSync });
await app.listen({ port: PORT, host: HOST });
sheetSync();
setInterval(sheetSync, 60_000).unref();
console.log(`Santa's Lost Gift is running on http://${HOST}:${PORT}${IS_PROD ? '' : ' (dev admin password: winter-admin-dev)'}`);

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, async () => { await app.close(); await db.close(); process.exit(0); });
}
