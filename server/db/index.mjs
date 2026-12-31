import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';

const DIR = import.meta.dirname;
pg.types.setTypeParser(20, Number); // bigint counts and ids fit in a JS number here

export function createDb(connectionString) {
  const pool = new pg.Pool({ connectionString, max: Number(process.env.PG_POOL || 10) });
  pool.on('error', (err) => console.error('[db] idle client error:', err.message));
  const wrap = (client) => ({
    rows: async (sql, args) => (await client.query(sql, args)).rows,
    one: async (sql, args) => (await client.query(sql, args)).rows[0] ?? null,
  });
  return {
    ...wrap(pool),
    /** Runs fn in one transaction. fn gets the same { rows, one } helpers. */
    async tx(fn) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const out = await fn(wrap(client));
        await client.query('COMMIT');
        return out;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

export async function migrate(db) {
  await db.tx(async (t) => {
    await t.rows('SELECT pg_advisory_xact_lock(727401)');
    await t.rows('CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY, at timestamptz DEFAULT now())');
    const done = new Set((await t.rows('SELECT name FROM migrations')).map((r) => r.name));
    for (const file of fs.readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort()) {
      if (done.has(file)) continue;
      await t.rows(fs.readFileSync(path.join(DIR, file), 'utf8'));
      await t.rows('INSERT INTO migrations (name) VALUES ($1)', [file]);
    }
  });
}
