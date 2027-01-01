// IoT and Cloud. Stage 1: the readings are letters moved three places on. Stage 2: three fragments from the archive.
// Each team has its own message and fragments, so the readings and the archive pages are filled in per team.
import fs from 'node:fs';
import path from 'node:path';
import { sleighAnswers } from '../variants.mjs';

const PAGES = path.join(import.meta.dirname, '../../games-static/sleigh/stage2');
const RELAYS = Object.fromEntries(`Arctic-Relay Beacon-North Comet-Uplink Dasher-Node Elf-Telemetry Frost-Gateway Glacier-Hop Hearth-Link Icicle-Mesh Jingle-Port
  Krampus-Watch Link-Backup Mistletoe-Hub North-Mirror Orbital-Dish Polar-Bridge Quartz-Clock Reindeer-Sync Sleigh-Ping Tundra-Mast Umbra-Scan Vixen-Trace
  Workshop-Bus Xenon-Lamp Yule-Router Zenith-Probe`.split(/\s+/).map((r) => [r[0], r]));

/** The feed the Stage 1 dashboard loads. */
export const readings = (team) => ({
  deviceId: 'SLEIGH-01', feedName: 'Telemetry Sample Feed', source: 'simulated', intervalMs: 1500, unit: 'units',
  readings: [...sleighAnswers(team).signal].map((c) => c.charCodeAt(0) - 64 + 3),
});

/** A Stage 2 page with this team's fragments in place of its {{marks}}. */
export function archivePage(team, name) {
  const a = sleighAnswers(team);
  return fs.readFileSync(path.join(PAGES, name), 'utf8').replace(/\{\{(relay|byte|shard)(\d)\}\}/g, (_, kind, n) => (
    kind === 'relay' ? RELAYS[a.codename[n - 1]] : kind === 'byte' ? a.passphrase.charCodeAt(n - 1) : a.code[n - 1]));
}

const letters = (s) => String(s ?? '').toUpperCase().replace(/^\s*SANTA\s*\{(.*)\}\s*$/, '$1').replace(/[^A-Z0-9]/g, '');

export default {
  init: () => ({}),
  view: ({ stage, passed }) => ({ done: passed[stage] }),
  limits: { decode: { max: 10, per: 300_000, by: 'team' }, vault: { max: 10, per: 60_000, by: 'team' } },
  actions: {
    1: {
      decode({ team }, body) {
        const answer = letters(body.answer).slice(0, 40);
        if (!answer) return { reply: 'Type the message you decoded first.' };
        return answer === sleighAnswers(team).signal
          ? { solved: true, reply: 'Signal decoded. The sleigh has been found.', detail: answer }
          : { wrong: true, reply: 'That is not what the sensor is saying. Check the readings again.', detail: answer };
      },
    },
    2: {
      vault({ team }, body) {
        const a = sleighAnswers(team);
        const parts = [body.a, body.b, body.c].map((x) => String(x ?? '').trim().toUpperCase().replace(/\s+/g, '').slice(0, 40)).join('_');
        return parts === `${a.codename}_${a.passphrase}_${a.code}`
          ? { solved: true, reply: 'The vault is unsealed.', detail: parts }
          : { wrong: true, reply: 'The North Pole Vault seals did not align.', detail: parts };
      },
    },
  },
  reset() {},
};
