import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Check,
  Copy,
  Flag,
  Gift,
  Lock,
  Megaphone,
  Plus,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import { ApiError, hubApi } from '../api/hubApi';
import { useHub } from '../context/HubContext';
import { StageBadge } from '../components/ui/StageBadge';
import type { AnnouncementItem, AvailableTeam } from '../types/ui';

export function DashboardPage() {
  const { user, team, games, config, setTeam, refreshGames, loading } = useHub();
  const [copied, setCopied] = useState(false);
  const [teamTab, setTeamTab] = useState<'create' | 'join'>('create');
  const [newTeamName, setNewTeamName] = useState('');
  const [leadRollNumber, setLeadRollNumber] = useState('');
  const [availableTeams, setAvailableTeams] = useState<AvailableTeam[]>([]);
  const [teamsLoading, setTeamsLoading] = useState(false);
  const [teamsError, setTeamsError] = useState<string | null>(null);
  const [freshers, setFreshers] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);

  useEffect(() => {
    hubApi
      .getAnnouncements()
      .then((res) => setAnnouncements(res.announcements))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user || team || teamTab !== 'join') return;
    let active = true;
    setTeamsLoading(true);
    setTeamsError(null);
    hubApi.availableTeams()
      .then((res) => { if (active) setAvailableTeams(res.teams); })
      .catch(() => { if (active) setTeamsError('Unable to load available teams.'); })
      .finally(() => { if (active) setTeamsLoading(false); });
    return () => { active = false; };
  }, [user, team, teamTab]);

  const handleCopyCode = async () => {
    if (!team) return;
    try {
      await navigator.clipboard.writeText(team.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setActionError('Clipboard unavailable. Please copy the code manually.');
    }
  };

  const handleCreateTeam = async (event: FormEvent) => {
    event.preventDefault();
    setActionError(null);
    try {
      const res = await hubApi.createTeam({
        name: newTeamName.trim(), freshers, leadRollNumber: leadRollNumber.trim(),
      });
      setTeam(res.team);
      await refreshGames();
      setNewTeamName('');
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Unable to create team.');
    }
  };

  const handleJoinListedTeam = async (teamId: string) => {
    setActionError(null);
    try {
      const res = await hubApi.joinListedTeam(teamId);
      setTeam(res.team);
      await refreshGames();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Unable to join team.');
    }
  };

  const handleRegisterLead = async (event: FormEvent) => {
    event.preventDefault();
    setActionError(null);
    try {
      const res = await hubApi.registerTeamLead(leadRollNumber.trim());
      setTeam(res.team);
      setLeadRollNumber('');
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Unable to register team lead.');
    }
  };

  const handleJoinTeam = async (event: FormEvent) => {
    event.preventDefault();
    setActionError(null);
    try {
      const res = await hubApi.joinTeam(joinCode.trim());
      setTeam(res.team);
      await refreshGames();
      setJoinCode('');
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Unable to join team.');
    }
  };

  if (loading) {
    return (
      <div className="velvet-sky flex min-h-[60vh] items-center justify-center text-[#faf5ee]">
        Loading team folio…
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  if (!team) {
    return (
      <div className="velvet-sky min-h-[calc(100vh-4.5rem)] px-4 py-14 text-[#faf5ee] sm:px-6">
        <div className="ivory-card mx-auto max-w-lg rounded-[2rem] p-8">
          <p className="text-center text-[10px] font-semibold uppercase tracking-[0.26em] text-[#a67c3b]">
            Welcome, {user.name}
          </p>
          <h1 className="font-display mt-1 text-center text-3xl font-semibold text-[#260910]">
            Form or Join a Squad
          </h1>
          <p className="mt-1 text-center text-xs text-[#6f414b]">
            Up to {config?.scoring.maxTeamSize ?? 3} players per team. Each team gets a unique
            random code with no look-alike characters.
          </p>

          <div className="mt-6 flex gap-1 rounded-full bg-[#f3ebe0] p-1">
            {(['create', 'join'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setTeamTab(tab);
                  setActionError(null);
                }}
                className={`flex-1 rounded-full py-2 text-xs font-semibold uppercase tracking-[0.14em] transition ${
                  teamTab === tab
                    ? 'bg-[#590c1c] text-[#faf5ee]'
                    : 'text-[#4a0917] hover:bg-white/70'
                }`}
              >
                {tab === 'create' ? 'Create Team' : 'Join Team'}
              </button>
            ))}
          </div>

          {teamTab === 'create' ? (
            <form onSubmit={handleCreateTeam} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="create-team-name"
                  className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4a0917]"
                >
                  Team Name
                </label>
                <input
                  id="create-team-name"
                  type="text"
                  maxLength={40}
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  placeholder="Enter your squad name"
                  className="mt-1.5 w-full rounded-full border border-[#590c1c]/18 bg-[#faf5ee] px-4 py-3 text-sm text-[#260910] focus:border-[#590c1c] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="lead-roll" className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4a0917]">
                  Team Lead Roll Number
                </label>
                <input
                  id="lead-roll" required minLength={2} maxLength={40}
                  value={leadRollNumber} onChange={(e) => setLeadRollNumber(e.target.value)}
                  placeholder="Your college roll number"
                  className="mt-1.5 w-full rounded-full border border-[#590c1c]/18 bg-[#faf5ee] px-4 py-3 text-sm text-[#260910] focus:border-[#590c1c] focus:outline-none"
                />
                <p className="mt-1 text-xs text-[#6f414b]">
                  Your name and roll number will appear to players looking to join. Your roll number is also shared with the event sheet for RoboAmp.
                </p>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-[#590c1c]/12 bg-[#faf5ee] px-4 py-3 text-xs text-[#3d1720]">
                <input
                  type="checkbox"
                  checked={freshers}
                  onChange={(e) => setFreshers(e.target.checked)}
                  className="h-4 w-4 accent-[#590c1c]"
                />
                <span>Mark this squad for the <strong>Freshers Leaderboard</strong></span>
              </label>

              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#590c1c] py-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#faf5ee] hover:bg-[#3d0611]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create Team &amp; Generate Code
              </button>
            </form>
          ) : (
            <div className="mt-6 space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-[#4a0917]">Available teams</h2>
                {teamsLoading && <p className="mt-2 text-xs text-[#6f414b]">Loading teams…</p>}
                {teamsError && <p role="alert" className="mt-2 text-xs text-[#590c1c]">{teamsError}</p>}
                {!teamsLoading && !teamsError && availableTeams.length === 0 && (
                  <p className="mt-2 text-xs text-[#6f414b]">No teams with open places yet.</p>
                )}
                <ul className="mt-2 space-y-2">
                  {availableTeams.map((item) => (
                    <li key={item.id} className="rounded-2xl border border-[#590c1c]/15 bg-[#faf5ee] p-3">
                      <p className="font-semibold text-[#260910]">{item.name}</p>
                      <p className="text-xs text-[#6f414b]">
                        Lead: {item.leadName ?? 'Not registered'} · Roll: {item.leadRollNumber ?? 'Not registered'}
                      </p>
                      <button type="button" onClick={() => void handleJoinListedTeam(item.id)}
                        className="mt-2 rounded-full bg-[#590c1c] px-4 py-2 text-xs font-semibold text-[#faf5ee]">
                        Join {item.name}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              <form onSubmit={handleJoinTeam} className="space-y-4">
              <div>
                <label
                  htmlFor="join-team-code"
                  className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4a0917]"
                >
                  Team Code
                </label>
                <input
                  id="join-team-code"
                  type="text"
                  maxLength={24}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  placeholder="e.g. K7M2QX"
                  className="mt-1.5 w-full rounded-full border border-[#590c1c]/18 bg-[#faf5ee] px-4 py-3 font-mono text-sm uppercase text-[#260910] focus:border-[#590c1c] focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#590c1c] py-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#faf5ee] hover:bg-[#3d0611]"
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                Join Team
              </button>
              </form>
            </div>
          )}

          {actionError && (
            <p
              role="alert"
              className="mt-4 rounded-2xl border border-[#7e152b]/25 bg-[#fbf0f2] p-3 text-xs font-medium text-[#590c1c]"
            >
              {actionError}
            </p>
          )}
        </div>
      </div>
    );
  }

  const progressPct = Math.round((team.solvedStages / Math.max(1, team.totalStages)) * 100);

  return (
    <div className="bg-[#faf5ee] pb-16 text-[#260910]">
      <section className="velvet-sky px-4 pb-16 pt-10 text-[#faf5ee] sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#e3c288]">
              Team Folio {team.freshers ? '• Freshers Squad' : ''}
              {team.disqualified ? ' • Disqualified' : ''}
            </p>
            <h1 className="font-display mt-1 text-4xl font-medium tracking-tight sm:text-5xl">
              {team.name}
            </h1>
            <p className="mt-1 text-sm text-[#faf5ee]/80">
              Game progress and Gift Pieces are tied directly to your team.
            </p>
          </div>
          <Link
            to="/map"
            className="inline-flex w-fit items-center gap-2 rounded-full border border-[#e3c288]/60 bg-[#faf5ee] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#4a0917] shadow-md transition hover:bg-[#f1dec0]"
          >
            Enter Map
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <div className="mx-auto -mt-10 max-w-6xl px-4 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Total Score', value: team.score.toLocaleString(), icon: Trophy },
            { label: 'Overall Rank', value: team.rank ? `#${team.rank}` : '—', icon: Award },
            {
              label: 'Stages Cleared',
              value: `${team.solvedStages} / ${team.totalStages}`,
              icon: Flag,
            },
            {
              label: 'Gift Pieces',
              value: `${team.giftPieces.length} / ${games.length}`,
              icon: Gift,
            },
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} className="ivory-card rounded-3xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8c5a64]">
                  {label}
                </p>
                <Icon className="h-4 w-4 text-[#a67c3b]" aria-hidden="true" />
              </div>
              <p className="font-display mt-2 text-3xl font-semibold text-[#260910]">{value}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-1">
            <div className="ivory-card rounded-3xl p-6">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8c5a64]">
                Unique Team Code
              </p>
              <div className="mt-2 flex items-center justify-between rounded-2xl border border-[#c9a05b]/45 bg-[#faf4e8] px-4 py-3">
                <span className="font-mono text-lg font-bold tracking-wider text-[#590c1c]">
                  {team.code}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex items-center gap-1 rounded-full bg-[#590c1c] px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#faf5ee] hover:bg-[#3d0611]"
                >
                  {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <p className="mt-2 text-[11px] text-[#7c4d57]">
                Share only with teammates (max {config?.scoring.maxTeamSize ?? 3} players).
              </p>

              <h2 className="font-display mt-6 flex items-center gap-2 text-xl font-semibold text-[#260910]">
                <Users className="h-4 w-4 text-[#a67c3b]" aria-hidden="true" />
                Roster
              </h2>
              <ul className="mt-2 divide-y divide-[#590c1c]/10 border-y border-[#590c1c]/10">
                {team.members.map((member) => (
                  <li key={member.id} className="py-2.5 text-sm">
                    <p className="font-medium text-[#260910]">{member.name}</p>
                    <p className="text-[11px] text-[#7c4d57]">{member.email}</p>
                  </li>
                ))}
              </ul>
              {!team.leadUserId && (
                <form onSubmit={handleRegisterLead} className="mt-4 space-y-2">
                  <p className="text-xs text-[#6f414b]">
                    This older team has no recorded lead. The original creator can register their roll number here.
                  </p>
                  <label htmlFor="existing-lead-roll" className="block text-xs font-semibold text-[#4a0917]">Lead roll number</label>
                  <input id="existing-lead-roll" required minLength={2} maxLength={40}
                    value={leadRollNumber} onChange={(e) => setLeadRollNumber(e.target.value)}
                    className="w-full rounded-full border border-[#590c1c]/18 bg-[#faf5ee] px-4 py-2 text-sm text-[#260910]" />
                  <button type="submit" className="rounded-full bg-[#590c1c] px-4 py-2 text-xs font-semibold text-[#faf5ee]">
                    Register as lead
                  </button>
                  {actionError && <p role="alert" className="text-xs text-[#590c1c]">{actionError}</p>}
                </form>
              )}

              <div className="mt-5 space-y-1.5 text-xs text-[#5d3039]">
                <div className="flex justify-between">
                  <span>Stage points</span>
                  <span className="font-mono font-semibold">{team.basePoints}</span>
                </div>
                <div className="flex justify-between">
                  <span>First-solver bonuses</span>
                  <span className="font-mono font-semibold text-[#1d5e44]">+{team.speedBonus}</span>
                </div>
                <div className="flex justify-between">
                  <span>Wrong tries and hints</span>
                  <span className="font-mono font-semibold">−{team.penalties}</span>
                </div>
                <div className="flex justify-between">
                  <span>Vault bonus</span>
                  <span className="font-mono font-semibold text-[#1d5e44]">+{team.vaultBonus}</span>
                </div>
                <div className="flex justify-between">
                  <span>Organizer adjustments</span>
                  <span className="font-mono font-semibold">
                    {team.adjustmentsTotal >= 0 ? `+${team.adjustmentsTotal}` : team.adjustmentsTotal}
                  </span>
                </div>
              </div>
            </div>

            {announcements.length > 0 && (
              <div className="ivory-card rounded-3xl p-6">
                <h2 className="font-display flex items-center gap-2 text-xl font-semibold text-[#260910]">
                  <Megaphone className="h-4 w-4 text-[#a67c3b]" aria-hidden="true" />
                  Announcements
                </h2>
                <div className="mt-3 space-y-3">
                  {announcements.slice(0, 3).map((a) => (
                    <div key={a.id} className="border-b border-[#590c1c]/10 pb-2.5 last:border-0">
                      <p className="text-xs font-bold text-[#4a0917]">{a.title}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#5d3039]">{a.body}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-6 lg:col-span-2">
            {/* Collected Gift Pieces Shelf */}
            <div className="ivory-card rounded-3xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#260910]">
                    Collected Gift Pieces
                  </h2>
                  <p className="text-xs text-[#7c4d57]">
                    Each Stage 2 solve reveals one Gift Piece word. Gather at least{' '}
                    {config?.scoring.vaultMinPieces ?? 6} to unlock the Midnight Vault.
                  </p>
                </div>
                <Link
                  to="/vault"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#590c1c] px-4 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#faf5ee]"
                >
                  <Lock className="h-3 w-3 text-[#e3c288]" aria-hidden="true" />
                  Open Vault
                </Link>
              </div>

              {team.giftPieces.length === 0 ? (
                <p className="mt-4 rounded-2xl border border-dashed border-[#590c1c]/20 bg-[#faf5ee] px-4 py-5 text-center text-xs text-[#7c4d57]">
                  No Gift Pieces unlocked yet. Clear Stage 2 of any chapter to reveal its word.
                </p>
              ) : (
                <div className="mt-4 flex flex-wrap gap-2.5">
                  {team.giftPieces.map((gp) => (
                    <div
                      key={gp.gameId}
                      className="rounded-2xl border border-[#c9a05b]/50 bg-[#faf4e4] px-4 py-2"
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#a67c3b]">
                        Ch. 0{gp.number} • {gp.gameName}
                      </p>
                      <p className="font-mono text-base font-bold tracking-widest text-[#4a0917]">
                        {gp.word}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="ivory-card rounded-3xl p-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#260910]">
                    Campaign Progress
                  </h2>
                  <p className="text-xs text-[#7c4d57]">
                    Clear chapters across the village to approach the Midnight Vault.
                  </p>
                </div>
                <span className="font-mono text-lg font-bold text-[#590c1c]">{progressPct}%</span>
              </div>
              <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#ede2d5]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#590c1c] to-[#c9a05b]"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {games.map((track) => (
                  <Link
                    key={track.slug}
                    to={`/tracks/${track.slug}`}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#590c1c]/10 bg-[#faf5ee] p-3.5 transition hover:border-[#590c1c]/30 hover:bg-white"
                  >
                    <div className="min-w-0">
                      <p className="font-display truncate text-lg font-semibold text-[#260910]">
                        {track.title}
                      </p>
                      <p className="text-[11px] text-[#7c4d57]">{track.club}</p>
                    </div>
                    <StageBadge status={track.status} compact />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
