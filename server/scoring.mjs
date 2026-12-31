// The only place points are calculated. Nothing here touches the database.

export const VAULT = '__vault__';

export const DEFAULT_SCORING = {
  stage1: { max: 100, min: 50 },
  stage2: { max: 200, min: 100 },
  decay: 20, // after this many further solves a stage is worth its minimum
  bonus: [50, 30, 15], // kept for good by the 1st, 2nd and 3rd team
  vault: 500,
};

/** What a stage pays each solver once `solvers` teams have solved it. */
export function stageValue(scoring, stage, solvers) {
  const { max, min } = scoring[`stage${stage}`];
  const n = Math.max(0, solvers - 1);
  return Math.max(min, Math.round(max - (max - min) * (n / scoring.decay) ** 2));
}

const keyOf = (game, stage) => `${game}:${stage}`;

/**
 * solves: [{ team_id, game_id, stage, forfeited, solved_at }] in solve order, disqualified teams left out
 * penalties: [{ team_id, game_id, stage, points }] wrong tries and hints, as positive numbers
 */
export function computeScores(scoring, solves, penalties = []) {
  const stages = new Map(); // "game:stage" -> { solvers, value, firstTeamId }
  const lost = new Map(penalties.map((p) => [`${p.team_id}:${keyOf(p.game_id, p.stage)}`, Number(p.points)]));

  const order = new Map();
  for (const s of solves) {
    if (s.game_id === VAULT || s.forfeited) continue;
    const key = keyOf(s.game_id, s.stage);
    if (!order.has(key)) order.set(key, []);
    order.get(key).push(s.team_id);
  }
  for (const [key, teams] of order) {
    stages.set(key, { solvers: teams.length, value: stageValue(scoring, Number(key.split(':')[1]), teams.length), firstTeamId: teams[0] });
  }

  const teams = new Map(); // team id -> list of scored stages
  for (const s of solves) {
    const key = keyOf(s.game_id, s.stage);
    const row = { gameId: s.game_id, stage: s.stage, solvedAt: s.solved_at, forfeited: s.forfeited, rank: null, base: 0, bonus: 0, penalty: 0, points: 0 };
    if (s.game_id === VAULT) {
      row.points = scoring.vault;
    } else if (!s.forfeited) {
      row.rank = order.get(key).indexOf(s.team_id) + 1;
      row.base = stages.get(key).value;
      row.bonus = scoring.bonus[row.rank - 1] ?? 0;
      row.penalty = Math.min(lost.get(`${s.team_id}:${key}`) ?? 0, row.base + row.bonus);
      row.points = row.base + row.bonus - row.penalty;
    }
    if (!teams.has(s.team_id)) teams.set(s.team_id, []);
    teams.get(s.team_id).push(row);
  }
  return { stages, teams };
}

/** What the next team to solve this stage would get before penalties. */
export function nextSolve(scoring, scores, game, stage) {
  const solvers = scores.stages.get(keyOf(game, stage))?.solvers ?? 0;
  return { solvers, value: stageValue(scoring, stage, solvers + 1), bonus: scoring.bonus[solvers] ?? 0 };
}

export const stageInfo = (scores, game, stage) => scores.stages.get(keyOf(game, stage));
