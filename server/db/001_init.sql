CREATE TABLE teams (
  id uuid PRIMARY KEY,
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  lead_user_id uuid,
  lead_roll_number text,
  lead_sheet_synced_at timestamptz,
  freshers boolean NOT NULL DEFAULT false,
  disqualified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX teams_name_unique ON teams (lower(name));

CREATE TABLE users (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  team_id uuid REFERENCES teams(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX users_team ON users (team_id);

-- One row of event settings, and per-game edits made in the admin page.
CREATE TABLE settings (id int PRIMARY KEY CHECK (id = 1), data jsonb NOT NULL);
CREATE TABLE games (id text PRIMARY KEY, overrides jsonb NOT NULL DEFAULT '{}');

CREATE TABLE game_state (
  team_id uuid NOT NULL REFERENCES teams(id),
  game_id text NOT NULL,
  state jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (team_id, game_id)
);

-- Points are never stored: server/scoring.mjs derives them from this table.
-- forfeited = the stage is passed but worth 0 points (three wrong tries).
CREATE TABLE solves (
  id bigserial PRIMARY KEY,
  team_id uuid NOT NULL REFERENCES teams(id),
  game_id text NOT NULL,
  stage int NOT NULL,
  forfeited boolean NOT NULL DEFAULT false,
  solved_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (team_id, game_id, stage)
);

CREATE TABLE attempts (
  id bigserial PRIMARY KEY,
  user_id uuid REFERENCES users(id),
  team_id uuid NOT NULL REFERENCES teams(id),
  game_id text NOT NULL,
  stage int NOT NULL,
  action text NOT NULL,
  detail text NOT NULL DEFAULT '',
  result text NOT NULL,           -- solved | wrong | forfeited | ok
  penalty int NOT NULL DEFAULT 0,
  at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX attempts_team ON attempts (team_id, game_id, stage);

CREATE TABLE hint_unlocks (
  team_id uuid NOT NULL REFERENCES teams(id),
  game_id text NOT NULL,
  stage int NOT NULL,
  hint_id text NOT NULL,
  cost int NOT NULL,
  at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (team_id, hint_id)
);

CREATE TABLE adjustments (
  id uuid PRIMARY KEY,
  team_id uuid NOT NULL REFERENCES teams(id),
  points int NOT NULL,
  reason text NOT NULL,
  admin text NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE vault_attempts (
  id bigserial PRIMARY KEY,
  team_id uuid NOT NULL REFERENCES teams(id),
  user_id uuid REFERENCES users(id),
  text text NOT NULL,
  success boolean NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE announcements (
  id uuid PRIMARY KEY,
  title text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
