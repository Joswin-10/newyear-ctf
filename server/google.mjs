// Sign in with Google, for college accounts only. The browser goes to Google and back;
// the server swaps the returned code for the person's identity and decides who gets in.
import crypto from 'node:crypto';

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth', TOKEN_URL = 'https://oauth2.googleapis.com/token';

export function googleFromEnv(env = process.env) {
  const get = (k) => env[k]?.trim() ?? '';
  if (!get('GOOGLE_CLIENT_ID')) return null;
  return {
    clientId: get('GOOGLE_CLIENT_ID'), clientSecret: get('GOOGLE_CLIENT_SECRET'), publicUrl: get('PUBLIC_URL').replace(/\/+$/, ''),
    domains: get('COLLEGE_DOMAIN').toLowerCase().split(',').map((d) => d.trim().replace(/^@/, '')).filter(Boolean),
    authUrl: AUTH_URL, tokenUrl: TOKEN_URL,
  };
}

/** What is wrong with the Google settings, in words an organizer can act on */
export function googleProblems(google, isProd) {
  if (!google) return isProd ? ['GOOGLE_CLIENT_ID is not set'] : [];
  const problems = [];
  if (!google.clientSecret) problems.push('GOOGLE_CLIENT_SECRET is not set');
  if (!/^https?:\/\/[^/]+$/.test(google.publicUrl) || (isProd && !google.publicUrl.startsWith('https://'))) problems.push('PUBLIC_URL must be the address of the site, like https://ctf.example.com');
  if (!google.domains.length || !google.domains.every((d) => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d))) problems.push('COLLEGE_DOMAIN must be the part after @ in college emails');
  if (google.domains.includes('gmail.com')) problems.push('COLLEGE_DOMAIN cannot be gmail.com, because anyone can have one');
  return problems;
}

const callback = (google) => `${google.publicUrl}/api/auth/google/callback`;

/** Where to send the browser, and what to remember until it comes back */
export function startSignIn(google) {
  const random = () => crypto.randomBytes(32).toString('base64url');
  const memo = { state: random(), nonce: random(), verifier: random() };
  const url = new URL(google.authUrl);
  url.search = new URLSearchParams({
    client_id: google.clientId, redirect_uri: callback(google), response_type: 'code', scope: 'openid email profile', prompt: 'select_account',
    state: memo.state, nonce: memo.nonce, code_challenge: crypto.createHash('sha256').update(memo.verifier).digest('base64url'), code_challenge_method: 'S256',
    hd: google.domains.length === 1 ? google.domains[0] : '*', // only tidies Google's account list; checkIdentity is the real check
  }).toString();
  return { url: url.href, memo };
}

/** The token comes straight from Google over HTTPS, so its claims can be read without checking the signature again. */
export async function fetchIdentity(google, code, verifier) {
  const res = await fetch(google.tokenUrl, {
    method: 'POST', signal: AbortSignal.timeout(10_000),
    body: new URLSearchParams({ grant_type: 'authorization_code', code, code_verifier: verifier, client_id: google.clientId, client_secret: google.clientSecret, redirect_uri: callback(google) }),
  });
  if (!res.ok) throw new Error(`Google refused the sign-in code (${res.status}): ${(await res.text()).slice(0, 200)}`);
  return JSON.parse(Buffer.from((await res.json()).id_token.split('.')[1], 'base64url').toString());
}

/** null when the person may come in, otherwise the reason: 'failed' or 'domain' */
export function checkIdentity(google, claims, nonce, now = Date.now()) {
  if (!['https://accounts.google.com', 'accounts.google.com'].includes(claims.iss) || claims.aud !== google.clientId || !(claims.exp * 1000 > now) || claims.nonce !== nonce) return 'failed';
  const email = String(claims.email ?? '').toLowerCase(), hd = String(claims.hd ?? '').toLowerCase();
  // hd is set only on accounts the college itself manages, so a personal Google account made with any other address fails here.
  if (claims.email_verified !== true || !google.domains.includes(hd) || !google.domains.includes(email.split('@')[1])) return 'domain';
  return null;
}
