export type StageStatus = 'locked' | 'unlocked' | 'completed';

export interface StageScoring {
  max: number;
  min: number;
}

export interface ScoringSettings {
  stage1: StageScoring;
  stage2: StageScoring;
  decay: number;
  bonus: number[];
  vault: number;
}

/** The answer to one game move. `view` is the game's state afterwards. */
export interface MoveResult<View> {
  reply: string;
  solved: boolean;
  forfeited: boolean;
  wrong: boolean;
  already: boolean;
  points: number;
  bonus: number;
  rank: number | null;
  view: View;
}

export interface PublicConfig {
  eventName: string;
  eventStartIso: string;
  eventEndIso: string;
  eventOpen: boolean;
  enforceWindow: boolean;
  notStarted: boolean;
  stage2Open: boolean;
  collegeDomains: string[];
  acceptingSubmissions: boolean;
  statusMessage: string | null;
  scoring: {
    stage1: StageScoring;
    stage2: StageScoring;
    decay: number;
    bonus: number[];
    vault: number;
    vaultBonus: number;
    vaultMinPieces: number;
    maxTeamSize: number;
  };
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  teamId: string | null;
}

export interface GiftPiece {
  gameId: string;
  number: number;
  gameName: string;
  word: string;
}

export interface AdjustmentItem {
  id: string;
  teamId: string;
  points: number;
  reason: string;
  admin: string;
  time: string;
}

export interface TeamSummary {
  id: string;
  name: string;
  code: string;
  leadUserId: string | null;
  leadRollNumber: string | null;
  freshers: boolean;
  disqualified: boolean;
  members: Array<{ id: string; name: string; email: string }>;
  rank: number | null;
  score: number;
  basePoints: number;
  speedBonus: number;
  penalties: number;
  vaultBonus: number;
  adjustmentsTotal: number;
  adjustments: AdjustmentItem[];
  solvedStages: number;
  totalStages: number;
  vaultOpened: boolean;
  vaultOpenedAt: string | null;
  giftPieces: GiftPiece[];
}

export interface AvailableTeam {
  id: string;
  name: string;
  leadName: string | null;
  leadRollNumber: string | null;
  memberCount: number;
}

export interface StageItem {
  id: string;
  number: 1 | 2;
  title: string;
  status: StageStatus;
  points: number;
  solvers: number;
  nextBonus: number;
  unlockRequirement: string;
  promptPreview?: string;
  solvedAt?: string | null;
  awardedPoints?: number | null;
  speedBonus?: number | null;
  penalty: number;
  forfeited: boolean;
}

export interface TrackItem {
  slug: string;
  number: number;
  title: string;
  club: string;
  shortDesc: string;
  status: StageStatus;
  accentIcon: string;
  giftPiece: string | null;
  stages: StageItem[];
  positionDesktop: { x: number; y: number };
}

export interface HintItem {
  id: string;
  trackSlug: string;
  trackTitle: string;
  stageLabel: string;
  cost: number;
  status: 'revealed' | 'locked';
  content?: string;
  unlockNote: string;
  canUnlock: boolean;
  freeAtIso: string | null;
  stage: 1 | 2;
}

export interface LeaderboardEntry {
  rank: number;
  teamId: string;
  teamName: string;
  freshers: boolean;
  membersCount: number;
  solvedCount: number;
  basePoints: number;
  speedBonus: number;
  penalties: number;
  vaultBonus: number;
  adjustments: number;
  score: number;
  lastScoredAt: string | null;
  isCurrentTeam?: boolean;
  /** "game:stage" -> how this team passed it */
  solves: Record<string, 'first' | 'solved' | 'passed'>;
}

export interface VaultStatus {
  minPiecesRequired: number;
  totalTracks: number;
  earnedCount: number;
  earnedPieces: GiftPiece[];
  eligible: boolean;
  vaultBonus: number;
  riddle: string;
  opened: boolean;
  openedAt: string | null;
  awardedPoints: number | null;
  tracks: Array<{ slug: string; title: string; number: number; cleared: boolean }>;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  createdAt: string;
}
