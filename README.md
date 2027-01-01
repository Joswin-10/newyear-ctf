# BetaLabs New Year CTF: Santa's Lost Gift

One site for the BetaLabs New Year CTF: seven club games, one login, one Postgres database, one leaderboard.

## Run it on your computer

Needs Node 22.9 or newer. No database to install: a private Postgres starts with it and keeps its data in `.pgdata/`.

```
npm install
npm run dev          # http://localhost:5173, admin at /admin (password: winter-admin-dev)
npm test             # scoring, every game's rules, the whole API
npm run test:browser # plays all seven games in Chromium
node test/load.mjs   # 100 teams at once
```

Without a `.env`, development secrets are used. They are in `server/config.mjs` and are refused in production.

## Put it online

1. Create a Postgres database, and a Node service or container from this repo (`Dockerfile`).
   Without Docker: build with `npm ci && npm run build`, start with `npm start`.
2. Set the variables listed in `.env.example`. The server names anything missing and won't start without it.
   Make a session secret with `openssl rand -hex 32`.
3. Point the host's health check at `/healthz`. Tables are created on the first start.
4. In `/admin`, set the event times first. While event hours are enforced, nobody can play outside them.
5. Set "Solves to minimum" to about half the number of teams.

Run **one** copy of the service: rate limits are kept in its memory. Restarting is safe, because progress and scores are in Postgres.

The word lists are in this repo, so a reader knows which words exist but not which team has which: that depends on the
seeds in the database and on `SESSION_SECRET`. Never commit either, and don't change the secret during the event.

## College sign-in

Live, the only way in is a Google account managed by the college (`COLLEGE_DOMAIN`). The first sign-in creates the player.

1. In [Google Cloud Console](https://console.cloud.google.com/), create a project. Best done with a college account.
2. Set up the OAuth consent screen (Google Auth Platform). Choose **Internal** if it is offered: only college accounts can then use it.
   Otherwise choose **External** and publish the app, or only listed test users can sign in. No special scopes are needed.
3. Create an OAuth client of type **Web application** with this redirect address, using the site's real address:
   `https://your-site.example.com/api/auth/google/callback`
4. Put the client ID and secret in `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, and the site's address in `PUBLIC_URL`.

To try it on your computer, also add the redirect `http://localhost:5173/api/auth/google/callback` and set the same values in `.env`
with `PUBLIC_URL=http://localhost:5173`. Without them, the Google button opens a test page on your computer that accepts any college email. Production never has that page.

## Scoring

All of it is in `server/scoring.mjs`. Points are worked out from the solves each time, never stored.

- `value = max - (max - min) * ((solvers - 1) / decay)^2`, never below `min`. It drops for everyone who solved the stage.
- The first three teams keep +50, +30 and +15.
- Web Dev and Rudolph: -25 per wrong try, -10 per bought hint, and three wrong tries pass the stage for 0 points. Hub hints elsewhere cost 5.
- The vault gives +500 and needs all 7 of the team's own Gift Pieces.
- Ties go to the team that reached its score first.

## Every team has its own answers

Each team row has a random `seed`, and `server/variants.mjs` works out the team's answers, Gift Pieces and vault passphrase from it.
They stay the same for the whole event. **Do not edit the word lists while the event is running**, because that changes answers.

| Game | What differs |
|---|---|
| AI & DS | Jingle's three words; the six deeds the naughty message may use |
| Rudolph | Both words |
| App Dev | How Frosty wants to be dressed on level 3; the stamps and the passcode |
| IoT | The sensor readings; all three archive fragments |
| Quantum | How the qubits are numbered. Most puzzles are symmetric, so copied moves fail on only about 3 of the 24. The page's own free Hint button gives the next move anyway |
| Cyber | The letter, the ledger digits, and the phrase inside the photograph |
| Web Dev | Both keys |

## Where things are

| Path | What |
|---|---|
| `server/service.mjs` | Teams, moves, solves, hints, vault, standings |
| `server/games/*.mjs` | One module per game: starting state, what the player may see, and its moves |
| `server/variants.mjs` | Each team's own answers |
| `server/data`, `server/private` | Puzzle data. Never sent to the browser |
| `src/games/*` | Screens for App Dev, Cyber, Web Dev, AI & DS |
| `games-static/*` | Pages for Quantum, IoT, Rudolph, shown inside the hub |
| `tools/export-model.py` | Turns the AI & DS model into `server/data/model.json` |

Every move is saved in the `attempts` table with the player, team, time and result. The admin page shows the latest.
