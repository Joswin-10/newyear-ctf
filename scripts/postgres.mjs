// A real Postgres from npm for local work and tests, so nobody has to install one.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import EmbeddedPostgres from 'embedded-postgres';

// npm packages cannot hold symlinks. The Postgres package makes its own in an install script,
// which newer npm versions skip, so run it here the first time.
function linkLibraries() {
  const platform = `${process.platform === 'win32' ? 'windows' : process.platform}-${process.arch}`;
  const home = path.join(path.dirname(fileURLToPath(import.meta.url)), '../node_modules/@embedded-postgres', platform);
  const script = path.join(home, 'scripts/hydrate-symlinks.js'), done = path.join(home, '.linked');
  if (!fs.existsSync(script) || fs.existsSync(done)) return;
  execFileSync(process.execPath, [script], { cwd: home });
  fs.writeFileSync(done, '');
}

export async function startPostgres({ dir, port, persistent }) {
  linkLibraries();
  const pg = new EmbeddedPostgres({ databaseDir: dir, port, user: 'santa', password: 'santa', persistent, onLog() {}, onError() {}, initdbFlags: ['--locale=C', '--encoding=UTF8'] });
  const fresh = !fs.existsSync(`${dir}/PG_VERSION`);
  if (fresh) await pg.initialise();
  await pg.start();
  if (fresh) await pg.createDatabase('santa');
  return { url: `postgres://santa:santa@127.0.0.1:${port}/santa`, stop: () => pg.stop() };
}
