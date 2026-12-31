// Starts Postgres (unless DATABASE_URL is set), the API with auto-restart, and Vite.
import { spawn } from 'node:child_process';
import { startPostgres } from './postgres.mjs';

const local = process.env.DATABASE_URL ? null : await startPostgres({ dir: '.pgdata', port: 54329, persistent: true });
const env = { ...process.env, DATABASE_URL: process.env.DATABASE_URL || local.url };
const kids = [
  spawn(process.execPath, ['--watch-path=server', '--watch-preserve-output', 'server/index.mjs'], { stdio: 'inherit', env }),
  spawn(process.execPath, ['node_modules/vite/bin/vite.js', ...process.argv.slice(2)], { stdio: 'inherit', env }),
];
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  kids.forEach((k) => k.kill());
  await local?.stop();
  process.exit();
}
kids.forEach((k) => k.on('exit', stop));
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
