import crypto from 'node:crypto';

const sheetId = process.env.GOOGLE_SHEET_ID;
const tab = 'BetaLabs Team Leads';
let running = false;
let token;
let tokenExpires = 0;

async function accessToken() {
  if (token && Date.now() < tokenExpires - 60000) return token;
  const account = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
  const now = Math.floor(Date.now() / 1000);
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const unsigned = encode({ alg: 'RS256', typ: 'JWT' }) + '.' + encode({
    iss: account.client_email,
    scope: 'https://www.googleapis.com/auth/spreadsheets',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  });
  const signature = crypto.sign('RSA-SHA256', Buffer.from(unsigned), account.private_key).toString('base64url');
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: unsigned + '.' + signature,
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error('Google token request failed');
  const result = await response.json();
  token = result.access_token;
  tokenExpires = Date.now() + result.expires_in * 1000;
  return token;
}

async function sheetsRequest(path, method = 'GET', body) {
  const response = await fetch('https://sheets.googleapis.com/v4/spreadsheets/' + sheetId + path, {
    method,
    headers: { Authorization: 'Bearer ' + await accessToken(), 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error('Google Sheets request failed (' + response.status + ')');
  return response.json();
}

export async function syncTeamLeads(db) {
  if (!process.env.GOOGLE_SERVICE_ACCOUNT_JSON || !sheetId || running) return;
  running = true;
  try {
    const pending = await db.rows(`SELECT t.id, t.name, t.lead_roll_number, u.name AS lead FROM teams t JOIN users u ON u.id = t.lead_user_id
      WHERE t.lead_roll_number IS NOT NULL AND t.lead_sheet_synced_at IS NULL ORDER BY t.created_at`);
    if (!pending.length) return;
    const meta = await sheetsRequest('?fields=sheets.properties.title');
    if (!meta.sheets?.some((sheet) => sheet.properties.title === tab)) {
      await sheetsRequest(':batchUpdate', 'POST', { requests: [{ addSheet: { properties: { title: tab } } }] });
    }
    const range = encodeURIComponent("'" + tab + "'!A:D");
    const result = await sheetsRequest('/values/' + range);
    const rows = result.values || [];
    const header = ['Team ID', 'Team name', 'Lead name', 'Roll number'];
    if (rows.length && header.some((value, index) => rows[0][index] !== value)) {
      throw new Error('Team leads sheet has unexpected columns');
    }
    for (const team of pending) {
      let index = rows.findIndex((row, i) => i > 0 && row[0] === team.id);
      if (index < 0) index = Math.max(1, rows.length);
      const values = [team.id, team.name, team.lead, team.lead_roll_number];
      const rowRange = encodeURIComponent("'" + tab + "'!A" + (index + 1) + ':D' + (index + 1));
      if (!rows.length) {
        await sheetsRequest('/values/' + encodeURIComponent("'" + tab + "'!A1:D1") + '?valueInputOption=RAW', 'PUT', {
          values: [header],
        });
        rows.push(header);
      }
      await sheetsRequest('/values/' + rowRange + '?valueInputOption=RAW', 'PUT', { values: [values] });
      rows[index] = values;
      await db.rows('UPDATE teams SET lead_sheet_synced_at = now() WHERE id = $1', [team.id]);
    }
  } catch (error) {
    console.error('[Team lead sheet] Sync pending:', error.message);
  } finally {
    running = false;
  }
}
