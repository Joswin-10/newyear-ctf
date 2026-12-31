import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { after, before, test } from 'node:test';
import { buildApp } from '../server/app.mjs';
import { googleFromEnv, googleProblems } from '../server/google.mjs';
import { startSite } from './helpers.mjs';

// A stand-in for Google's token endpoint. `next` is who it says has signed in.
let site, app, fake, next, asked;
const google = { clientId: 'client-1', clientSecret: 'shh', publicUrl: 'https://ctf.example', domains: ['college.ac.in'], authUrl: 'https://accounts.google.com/o/oauth2/v2/auth' };
before(async () => {
  fake = http.createServer(async (req, res) => {
    let body = ''; for await (const c of req) body += c;
    asked = new URLSearchParams(body);
    if (!next) { res.statusCode = 400; return res.end('{"error":"invalid_grant"}'); }
    res.end(JSON.stringify({ id_token: `h.${Buffer.from(JSON.stringify(next)).toString('base64url')}.s` }));
  });
  await new Promise((r) => fake.listen(0, '127.0.0.1', r));
  google.tokenUrl = `http://127.0.0.1:${fake.address().port}/token`;
  site = await startSite();
  app = await buildApp(site.db, { google });
});
after(async () => { fake.close(); await app.close(); await site.stop(); });

const cookies = (res) => Object.fromEntries(res.cookies.filter((c) => c.value).map((c) => [c.name, c.value]));
async function signIn(claims, tamper = {}) {
  const start = await app.inject('/api/auth/google');
  const to = new URL(start.headers.location).searchParams;
  next = claims && { iss: 'https://accounts.google.com', aud: 'client-1', exp: Date.now() / 1000 + 3600, nonce: to.get('nonce'), email_verified: true, name: 'Asha K', email: 'asha@college.ac.in', hd: 'college.ac.in', ...claims };
  const res = await app.inject({ url: `/api/auth/google/callback?code=abc&state=${tamper.state ?? to.get('state')}`, cookies: tamper.noCookie ? {} : cookies(start) });
  return { to, res, where: res.headers.location, cookies: cookies(res) };
}
const people = async () => (await site.db.one('SELECT count(*) AS n FROM users')).n;

test('a college account gets in, and is the same player next time', async () => {
  const a = await signIn({});
  assert.equal(a.where, '/dashboard');
  assert.equal(a.to.get('redirect_uri'), 'https://ctf.example/api/auth/google/callback');
  assert.equal(crypto.createHash('sha256').update(asked.get('code_verifier')).digest('base64url'), a.to.get('code_challenge'));
  const me = (r) => app.inject({ url: '/api/auth/me', cookies: r.cookies }).then((x) => x.json().user);
  const first = await me(a), again = await me(await signIn({ email: 'Asha@College.ac.in' }));
  assert.equal(first.email, 'asha@college.ac.in');
  assert.equal(again.id, first.id);
  assert.equal(await people(), 1);
});

test('everyone else is turned away', async () => {
  const n = await people();
  for (const [why, claims] of Object.entries({
    'personal Gmail': { email: 'x@gmail.com', hd: undefined },
    'another college': { email: 'x@other.ac.in', hd: 'other.ac.in' },
    'personal account using a college-looking address': { email: 'x@college.ac.in', hd: undefined },
    'look-alike domain': { email: 'x@college.ac.in.evil.com', hd: 'college.ac.in.evil.com' },
    'unverified address': { email: 'x@college.ac.in', email_verified: false },
  })) { const r = await signIn(claims); assert.equal(r.where, '/login?error=domain', why); assert.ok(!r.cookies.bl_hub_session, why); }
  for (const [why, claims, tamper] of [
    ['made for another app', { aud: 'client-2' }], ['expired', { exp: 1 }], ['replayed', { nonce: 'old' }], ['not from Google', { iss: 'https://evil.com' }],
    ['code refused', null], ['wrong state', {}, { state: 'x' }], ['started in another browser', {}, { noCookie: true }],
  ]) { const r = await signIn(claims, tamper); assert.equal(r.where, '/login?error=failed', why); assert.ok(!r.cookies.bl_hub_session, why); }
  assert.equal((await app.inject('/api/auth/google/callback?error=access_denied')).headers.location, '/login?error=cancelled');
  assert.equal(await people(), n);
});

test('there is no other way in once Google is set', async () => {
  for (const url of ['/api/auth/register', '/api/auth/login']) assert.equal((await app.inject({ method: 'POST', url, payload: {} })).statusCode, 404);
  assert.equal((await app.inject('/api/auth/google/test?email=x@college.ac.in')).statusCode, 404);
});

test('unsafe settings are named', () => {
  const env = { GOOGLE_CLIENT_ID: 'a', GOOGLE_CLIENT_SECRET: 'b', PUBLIC_URL: 'https://ctf.example/', COLLEGE_DOMAIN: '@college.ac.in' };
  assert.deepEqual(googleProblems(googleFromEnv(env), true), []);
  assert.equal(googleProblems(googleFromEnv({}), true).length, 1);
  assert.equal(googleProblems(googleFromEnv({ ...env, COLLEGE_DOMAIN: '' }), true).length, 1);
  assert.equal(googleProblems(googleFromEnv({ ...env, COLLEGE_DOMAIN: 'gmail.com' }), true).length, 1);
  assert.equal(googleProblems(googleFromEnv({ ...env, PUBLIC_URL: 'http://ctf.example' }), true).length, 1);
});
