import crypto from 'node:crypto';



export const norm = (code) => String(code ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();

export const sha256Hex = (value) => crypto.createHash('sha256').update(String(value)).digest('hex');

export function safeEqualStr(a, b) {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

// Random team codes: 6 chars, uppercase letters & digits, avoiding 0/O/1/I/L
const TEAM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function generateTeamCode(existingCodes = new Set(), length = 6) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const bytes = crypto.randomBytes(length);
    let code = '';
    for (let i = 0; i < length; i += 1) {
      code += TEAM_CODE_ALPHABET[bytes[i] % TEAM_CODE_ALPHABET.length];
    }
    if (!existingCodes.has(code)) {
      return code;
    }
  }
  return generateTeamCode(existingCodes, length + 1);
}

export function signSessionToken(payload, sessionSecret) {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', sessionSecret)
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

export function verifySessionToken(token, sessionSecret) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', sessionSecret)
    .update(body)
    .digest('base64url');
  if (!safeEqualStr(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (parsed.exp && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function csvEscape(value) {
  let str = String(value ?? '');
  // Prevent CSV formula injection in spreadsheet apps
  if (typeof value !== 'number' && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
