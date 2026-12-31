// 100 teams playing while 300 browsers poll. usage: node test/load.mjs
import { startSite } from './helpers.mjs';

const site = await startSite();
await site.app.listen({ port: 0, host: '127.0.0.1' });
const base = `http://127.0.0.1:${site.app.server.address().port}`;
const call = async (url, cookie, body) => {
  const t = performance.now();
  const r = await fetch(base + url, { redirect: 'manual', method: body ? 'POST' : 'GET', headers: { cookie, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) });
  await r.arrayBuffer();
  return { ms: performance.now() - t, status: r.status, cookie: r.headers.get('set-cookie')?.split(';')[0] };
};
const teams = [];
for (let i = 0; i < 100; i += 10) teams.push(...await Promise.all(Array.from({ length: 10 }, async (_, j) => {
  const { cookie } = await call(`/api/auth/google/test?email=p${i + j}@iiitkottayam.ac.in`, '');
  await call('/api/teams', cookie, { name: `Load ${i + j}`, leadRollNumber: '2023BCS0001' });
  return cookie;
})));
const seen = [], wait = (ms) => new Promise((r) => setTimeout(r, ms)), end = Date.now() + 20_000;
const loop = async (every, fn) => { await wait(Math.random() * every); while (Date.now() < end) { seen.push(await fn()); await wait(every); } };
await Promise.all(teams.flatMap((c, i) => [
  ...[1, 2, 3].map(() => loop(8000, () => call('/api/games/rudolph-the-robot/1/state', c))),
  loop(5000, () => call('/api/leaderboard', c)),
  loop(4000, () => call('/api/games/santas-secret-app/1/trail', c, { level: 1, trail: ['nose', 'hat:long'] })),
  loop(9000, () => call('/api/games/santas-sleigh-tracker/1/decode', c, { answer: Math.random() < 0.3 ? 'northpole' : `no${i}` })),
]));
const ms = seen.map((s) => s.ms).sort((a, b) => a - b), at = (p) => Math.round(ms[Math.floor(ms.length * p)]);
const bad = seen.filter((s) => s.status >= 500).length;
console.log(`${seen.length} requests in 20 s: median ${at(0.5)} ms, 95% ${at(0.95)} ms, slowest ${Math.round(ms.at(-1))} ms, server errors ${bad}, refused ${seen.filter((s) => s.status === 429).length}`);
if (bad) process.exitCode = 1;
await site.stop();
