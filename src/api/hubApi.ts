import type {
  AnnouncementItem,
  AuthUser,
  AvailableTeam,
  HintItem,
  LeaderboardEntry,
  MoveResult,
  PublicConfig,
  ScoringSettings,
  TeamSummary,
  TrackItem,
  VaultStatus,
} from '../types/ui';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(path, {
    ...options,
    credentials: 'include',
    headers: {
      ...headers,
      ...(options.headers as Record<string, string> | undefined),
    },
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const msg =
      typeof data.error === 'string' ? data.error : `Request failed (${res.status}).`;
    throw new ApiError(msg, res.status);
  }
  return data as T;
}

export const hubApi = {
  getConfig: () => request<PublicConfig>('/api/config'),
  getAnnouncements: () => request<{ announcements: AnnouncementItem[] }>('/api/announcements'),

  me: () => request<{ user: AuthUser | null; team: TeamSummary | null }>('/api/auth/me'),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  availableTeams: () => request<{ teams: AvailableTeam[] }>('/api/teams/available'),
  createTeam: (payload: { name: string; freshers: boolean; leadRollNumber: string }) =>
    request<{ team: TeamSummary }>('/api/teams', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  joinTeam: (code: string) =>
    request<{ team: TeamSummary }>('/api/teams/join', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
  joinListedTeam: (teamId: string) =>
    request<{ team: TeamSummary }>('/api/teams/join', {
      method: 'POST',
      body: JSON.stringify({ teamId }),
    }),
  registerTeamLead: (leadRollNumber: string) =>
    request<{ team: TeamSummary }>('/api/teams/lead', {
      method: 'POST',
      body: JSON.stringify({ leadRollNumber }),
    }),

  getGames: () => request<{ games: TrackItem[] }>('/api/games'),
  getGame: (slug: string) => request<{ game: TrackItem }>(`/api/games/${encodeURIComponent(slug)}`),
  gameState: <View>(slug: string, stage: 1 | 2) =>
    request<{ view: View }>(`/api/games/${slug}/${stage}/state`),
  play: <View>(slug: string, stage: 1 | 2, action: string, body: object) =>
    request<MoveResult<View>>(`/api/games/${slug}/${stage}/${action}`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getHints: () => request<{ hints: HintItem[] }>('/api/hints'),
  unlockHint: (hintId: string) =>
    request<{ hint: { id: string; status: 'revealed'; content: string }; team: TeamSummary }>(
      `/api/hints/${encodeURIComponent(hintId)}/unlock`,
      { method: 'POST' },
    ),

  getLeaderboard: (freshers = false) =>
    request<{
      entries: LeaderboardEntry[];
      freshers: boolean;
      tracks: Array<{ slug: string; number: number; title: string }>;
    }>(
      `/api/leaderboard?freshers=${freshers ? 'true' : 'false'}`,
    ),

  getVaultStatus: () => request<VaultStatus>('/api/vault/status'),
  submitVault: (passphrase: string) =>
    request<{
      unlocked: boolean;
      message: string;
      pointsAwarded?: number;
      openedAt?: string;
    }>('/api/vault/submit', {
      method: 'POST',
      body: JSON.stringify({ passphrase }),
    }),

  adminMe: () => request<{ authenticated: boolean }>('/api/admin/me'),
  adminLogin: (password: string) =>
    request<{ ok: boolean }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
  adminLogout: () => request<{ ok: boolean }>('/api/admin/logout', { method: 'POST' }),
  adminOverview: () => request<AdminOverview>('/api/admin/overview'),
  adminUpdateSettings: (payload: Partial<AdminSettings>) =>
    request<{ ok: boolean }>('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  adminUpdateGame: (
    slug: string,
    payload: { name?: string; club?: string; giftPiece?: string },
  ) =>
    request<{ ok: boolean }>(`/api/admin/games/${encodeURIComponent(slug)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  adminAddAdjustment: (payload: { teamId: string; points: number; reason: string }) =>
    request<{ ok: boolean }>('/api/admin/adjustments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminUpdateTeam: (teamId: string, payload: { disqualified?: boolean; freshers?: boolean }) =>
    request<{ ok: boolean }>(`/api/admin/teams/${encodeURIComponent(teamId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  adminResetStage: (teamId: string, gameId: string, stage: number) =>
    request<{ ok: boolean }>(`/api/admin/teams/${encodeURIComponent(teamId)}/reset`, {
      method: 'POST',
      body: JSON.stringify({ gameId, stage }),
    }),
  adminCreateAnnouncement: (payload: { title: string; body: string }) =>
    request<{ ok: boolean }>('/api/admin/announcements', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export interface AdminSettings {
  eventName: string;
  eventStartIso: string;
  eventEndIso: string;
  enforceWindow: boolean;
  eventOpen: boolean;
  stage2Open: boolean;
  vaultRiddle: string;
  scoring: ScoringSettings;
}

export interface AdminGame {
  id: string;
  number: number;
  name: string;
  club: string;
  giftPiece: string;
}

export interface AdminTeam extends TeamSummary {
  progress: Array<{ gameId: string; stage: number; forfeited: boolean; at: string }>;
}

export interface AdminAttempt {
  id: number;
  teamName: string;
  userName: string | null;
  gameId: string;
  stage: number;
  action: string;
  detail: string;
  result: 'solved' | 'wrong' | 'forfeited' | 'ok';
  penalty: number;
  time: string;
}

export interface AdminOverview {
  settings: AdminSettings;
  games: AdminGame[];
  teams: AdminTeam[];
  recentAttempts: AdminAttempt[];
  recentVaultAttempts: Array<{ id: number; teamName: string; text: string; success: boolean; time: string }>;
  announcements: AnnouncementItem[];
}
