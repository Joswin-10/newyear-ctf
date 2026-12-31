import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Download, Lock, LogOut, Save, ShieldAlert } from 'lucide-react';
import { ApiError, hubApi, type AdminAttempt, type AdminGame, type AdminSettings, type AdminTeam } from '../api/hubApi';
import type { AnnouncementItem, TeamSummary } from '../types/ui';

const input = 'mt-1 w-full rounded-xl border border-[#590c1c]/15 bg-white px-3 py-1.5 text-sm';
const label = 'text-[10px] font-semibold uppercase tracking-wider text-[#8c5a64]';

/** datetime-local works in the organizer's own time zone */
const toLocal = (iso: string) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

const RESULT = {
  solved: { text: 'Solved', className: 'text-[#1d5e44]' },
  wrong: { text: 'Wrong', className: 'text-[#7e152b]' },
  forfeited: { text: 'Out of tries', className: 'text-[#7e152b]' },
  ok: { text: '', className: '' },
};

export function AdminPage() {
  const [auth, setAuth] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [games, setGames] = useState<AdminGame[]>([]);
  const [teams, setTeams] = useState<AdminTeam[]>([]);
  const [attempts, setAttempts] = useState<AdminAttempt[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);

  const [adjTeamId, setAdjTeamId] = useState('');
  const [adjPoints, setAdjPoints] = useState('-5');
  const [adjReason, setAdjReason] = useState('');

  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');

  const loadOverview = useCallback(async () => {
    const res = await hubApi.adminOverview();
    setSettings(res.settings);
    setGames(res.games);
    setTeams(res.teams);
    setAttempts(res.recentAttempts);
    setAnnouncements(res.announcements);
    if (!adjTeamId && res.teams[0]) setAdjTeamId(res.teams[0].id);
  }, [adjTeamId]);

  useEffect(() => {
    hubApi
      .adminMe()
      .then(async (res) => {
        setAuth(res.authenticated);
        if (res.authenticated) await loadOverview();
      })
      .catch(() => {});
  }, [loadOverview]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await hubApi.adminLogin(password);
      setAuth(true);
      setPassword('');
      await loadOverview();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Admin sign-in failed.');
    }
  };

  const handleLogout = async () => {
    await hubApi.adminLogout();
    setAuth(false);
  };

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2600);
  };

  const toggleSetting = async (patch: Partial<AdminSettings>) => {
    setError(null);
    try {
      await hubApi.adminUpdateSettings(patch);
      await loadOverview();
      flash('Settings updated.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save settings.');
    }
  };

  const saveGame = async (game: AdminGame) => {
    setError(null);
    try {
      await hubApi.adminUpdateGame(game.id, {
        name: game.name,
        club: game.club,
        giftPiece: game.giftPiece,
      });
      await loadOverview();
      flash(`Saved ${game.name}.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save game.');
    }
  };

  const submitAdjustment = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await hubApi.adminAddAdjustment({
        teamId: adjTeamId,
        points: Number(adjPoints),
        reason: adjReason,
      });
      setAdjReason('');
      await loadOverview();
      flash('Point adjustment recorded.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to add adjustment.');
    }
  };

  const toggleTeamFlag = async (team: TeamSummary, field: 'disqualified' | 'freshers') => {
    await hubApi.adminUpdateTeam(team.id, { [field]: !team[field] });
    await loadOverview();
    flash(`Updated ${team.name}.`);
  };

  const resetStage = async (team: AdminTeam, game: AdminGame, stage: number) => {
    const what = stage === 1 ? 'Stage 1 and Stage 2' : 'Stage 2';
    if (!window.confirm(`Reset ${what} of ${game.name} for ${team.name}? Their solve, penalties and hints there are removed.`)) return;
    setError(null);
    try {
      await hubApi.adminResetStage(team.id, game.id, stage);
      await loadOverview();
      flash(`Reset ${game.name} for ${team.name}.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to reset this stage.');
    }
  };

  const postAnnouncement = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await hubApi.adminCreateAnnouncement({ title: annTitle, body: annBody });
      setAnnTitle('');
      setAnnBody('');
      await loadOverview();
      flash('Announcement posted.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to post announcement.');
    }
  };

  if (!auth) {
    return (
      <div className="velvet-sky flex min-h-[calc(100vh-4.5rem)] items-center justify-center px-4 py-16">
        <div className="ivory-card w-full max-w-md rounded-[2rem] p-8 text-center">
          <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#c9a05b]/60 bg-[#590c1c] text-[#e3c288]">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.26em] text-[#a67c3b]">
            Separate Admin Session
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold text-[#260910]">
            Organizer Console
          </h1>
          <p className="mt-1 text-xs text-[#6f414b]">
            Enter the server <span className="font-mono">ADMIN_PASSWORD</span> to manage games,
            adjustments, event timing, and CSV exports.
          </p>

          <form onSubmit={handleLogin} className="mt-6 space-y-3">
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Admin password"
              className="w-full rounded-full border border-[#590c1c]/20 bg-[#faf5ee] px-4 py-3 text-sm text-[#260910] focus:border-[#590c1c] focus:bg-white focus:outline-none"
            />
            {error && <p className="text-xs font-semibold text-[#590c1c]">{error}</p>}
            <button
              type="submit"
              className="w-full rounded-full bg-[#590c1c] py-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#faf5ee] hover:bg-[#3d0611]"
            >
              Sign In to Admin
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#faf5ee] pb-16 text-[#260910]">
      <section className="velvet-sky px-4 pb-12 pt-10 text-[#faf5ee] sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#e3c288]">
              Organizer Control Room
            </p>
            <h1 className="font-display mt-1 text-4xl font-medium">Hub Admin Console</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href="/api/admin/export/solves.csv"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#e3c288]/50 bg-[#faf5ee] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4a0917]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export Solves CSV
            </a>
            <a
              href="/api/admin/export/leaderboard.csv"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#e3c288]/50 bg-[#faf5ee] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4a0917]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export Leaderboard
            </a>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#e3c288]/40 bg-white/10 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#faf5ee]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Lock Console
            </button>
          </div>
        </div>
      </section>

      <div className="mx-auto -mt-5 max-w-6xl space-y-6 px-4 sm:px-6">
        {notice && (
          <div className="rounded-2xl border border-[#1d5e44]/25 bg-[#eef7f2] px-4 py-2.5 text-xs font-semibold text-[#164a35]">
            {notice}
          </div>
        )}
        {error && (
          <div className="flex items-center gap-2 rounded-2xl border border-[#7e152b]/25 bg-[#fbf0f2] px-4 py-2.5 text-xs font-semibold text-[#590c1c]">
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            {error}
          </div>
        )}

        {/* Event Controls */}
        {settings && (
          <div className="ivory-card rounded-3xl p-6">
            <h2 className="font-display text-2xl font-semibold">Event Controls</h2>
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void toggleSetting({ eventOpen: !settings.eventOpen })}
                className={`rounded-full px-5 py-2 text-xs font-semibold uppercase tracking-[0.14em] ${
                  settings.eventOpen
                    ? 'bg-[#1d5e44] text-white'
                    : 'bg-[#590c1c] text-[#faf5ee]'
                }`}
              >
                Playing: {settings.eventOpen ? 'OPEN' : 'CLOSED'}
              </button>
              <button
                type="button"
                onClick={() => void toggleSetting({ stage2Open: !settings.stage2Open })}
                className={`rounded-full px-5 py-2 text-xs font-semibold uppercase tracking-[0.14em] ${
                  settings.stage2Open
                    ? 'bg-[#1d5e44] text-white'
                    : 'bg-[#590c1c] text-[#faf5ee]'
                }`}
              >
                Stage 2 Gate: {settings.stage2Open ? 'OPEN' : 'LOCKED'}
              </button>
              <button
                type="button"
                onClick={() => void toggleSetting({ enforceWindow: !settings.enforceWindow })}
                className="rounded-full border border-[#590c1c]/25 bg-[#faf5ee] px-5 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#4a0917]"
              >
                Event Hours: {settings.enforceWindow ? 'ENFORCED' : 'OFF (Dry Run)'}
              </button>
            </div>
          </div>
        )}

        {settings && <SettingsForm key={JSON.stringify(settings)} settings={settings} onSave={toggleSetting} />}

        <div className="ivory-card rounded-3xl p-6">
          <h2 className="font-display text-2xl font-semibold">Games &amp; Gift Pieces</h2>
          <p className="mt-1 text-xs text-[#7c4d57]">
            Puzzle answers and the vault passphrase are set in the server environment and never shown here.
          </p>
          <div className="mt-4 space-y-3">
            {games.map((game) => {
              const change = (patch: Partial<AdminGame>) => setGames((prev) => prev.map((g) => (g.id === game.id ? { ...g, ...patch } : g)));
              return (
                <div key={game.id} className="grid gap-3 rounded-2xl border border-[#590c1c]/12 bg-[#faf5ee] p-4 md:grid-cols-[2fr_2fr_1.5fr_auto] md:items-end">
                  <label><span className={label}>Ch. 0{game.number} Title</span><input value={game.name} onChange={(e) => change({ name: e.target.value })} className={input} /></label>
                  <label><span className={label}>Club</span><input value={game.club} onChange={(e) => change({ club: e.target.value })} className={input} /></label>
                  <label><span className={label}>Gift Piece</span><input value={game.giftPiece} onChange={(e) => change({ giftPiece: e.target.value })} className={`${input} font-mono uppercase`} /></label>
                  <button type="button" onClick={() => void saveGame(game)} className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#590c1c] px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#faf5ee]">
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    Save
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Adjustments & Announcements */}
        <div className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={submitAdjustment} className="ivory-card space-y-3 rounded-3xl p-6">
            <h2 className="font-display text-2xl font-semibold">Manual Point Adjustment</h2>
            <select
              value={adjTeamId}
              onChange={(e) => setAdjTeamId(e.target.value)}
              className="w-full rounded-xl border border-[#590c1c]/15 bg-[#faf5ee] px-3 py-2 text-sm"
            >
              <option value="">Select team…</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.code})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                value={adjPoints}
                onChange={(e) => setAdjPoints(e.target.value)}
                placeholder="-5"
                className="rounded-xl border border-[#590c1c]/15 bg-[#faf5ee] px-3 py-2 font-mono text-sm"
              />
              <input
                type="text"
                value={adjReason}
                onChange={(e) => setAdjReason(e.target.value)}
                placeholder="Reason (e.g. Hint used)"
                className="col-span-2 rounded-xl border border-[#590c1c]/15 bg-[#faf5ee] px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={!adjTeamId}
              className="rounded-full bg-[#590c1c] px-5 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#faf5ee] disabled:opacity-40"
            >
              Apply Adjustment
            </button>
          </form>

          <form onSubmit={postAnnouncement} className="ivory-card space-y-3 rounded-3xl p-6">
            <h2 className="font-display text-2xl font-semibold">Post Announcement</h2>
            <input
              type="text"
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder="Announcement title"
              className="w-full rounded-xl border border-[#590c1c]/15 bg-[#faf5ee] px-3 py-2 text-sm"
            />
            <textarea
              rows={2}
              value={annBody}
              onChange={(e) => setAnnBody(e.target.value)}
              placeholder="Message visible on team dashboards"
              className="w-full rounded-xl border border-[#590c1c]/15 bg-[#faf5ee] px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-full bg-[#590c1c] px-5 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#faf5ee]"
            >
              Publish ({announcements.length} total)
            </button>
          </form>
        </div>

        {/* Teams */}
        <div className="ivory-card rounded-3xl p-6">
          <h2 className="font-display text-2xl font-semibold">Teams ({teams.length})</h2>
          {teams.length === 0 ? (
            <p className="mt-2 text-xs text-[#7c4d57]">No teams registered yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#590c1c]/12 text-[10px] uppercase tracking-wider text-[#7c4d57]">
                  <tr>
                    <th className="py-2 pr-4">Team</th>
                    <th className="py-2 pr-4">Code</th>
                    <th className="py-2 pr-4">Score</th>
                    <th className="py-2 pr-4">Progress (click a solved stage to reset it)</th>
                    <th className="py-2">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#590c1c]/8">
                  {teams.map((t) => (
                    <tr key={t.id}>
                      <td className="py-2.5 pr-4 font-semibold">{t.name}</td>
                      <td className="py-2.5 pr-4 font-mono">{t.code}</td>
                      <td className="py-2.5 pr-4 font-mono">{t.score}</td>
                      <td className="py-2.5 pr-4">
                        <div className="flex gap-1.5">
                          {games.map((g) => (
                            <div key={g.id} className="flex flex-col gap-1">
                              {[1, 2].map((stage) => {
                                const done = t.progress.find((p) => p.gameId === g.id && p.stage === stage);
                                return (
                                  <button
                                    key={stage}
                                    type="button"
                                    disabled={!done}
                                    onClick={() => void resetStage(t, g, stage)}
                                    title={done ? `${g.name}, Stage ${stage}: ${done.forfeited ? 'out of tries' : 'solved'} at ${new Date(done.at).toLocaleTimeString()}` : `${g.name}, Stage ${stage}: not solved`}
                                    aria-label={`${g.name} Stage ${stage} for ${t.name}${done ? ', solved, reset' : ', not solved'}`}
                                    className={`h-5 w-7 rounded text-[10px] font-semibold ${done ? (done.forfeited ? 'bg-[#1d5e44]/40 text-white' : 'bg-[#1d5e44] text-white') : 'bg-[#590c1c]/10 text-[#7c4d57]'}`}
                                  >
                                    {g.number}.{stage}
                                  </button>
                                );
                              })}
                            </div>
                          ))}
                        </div>
                      </td>
                      <td className="flex flex-wrap gap-2 py-2.5">
                        <button
                          type="button"
                          onClick={() => void toggleTeamFlag(t, 'freshers')}
                          className="rounded-full border border-[#590c1c]/20 px-2.5 py-1 text-[10px] font-semibold uppercase"
                        >
                          {t.freshers ? 'Freshers ✓' : 'Mark Fresher'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleTeamFlag(t, 'disqualified')}
                          className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase ${
                            t.disqualified
                              ? 'bg-[#590c1c] text-white'
                              : 'border border-[#590c1c]/20 text-[#590c1c]'
                          }`}
                        >
                          {t.disqualified ? 'Reinstate' : 'Disqualify'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Moves log */}
        <div className="ivory-card rounded-3xl p-6">
          <h2 className="font-display text-2xl font-semibold">Recent Moves</h2>
          {attempts.length === 0 ? (
            <p className="mt-2 text-xs text-[#7c4d57]">Nobody has played yet.</p>
          ) : (
            <div className="mt-3 max-h-72 overflow-auto text-xs">
              <table className="w-full text-left">
                <thead className="border-b border-[#590c1c]/12 text-[10px] uppercase text-[#7c4d57]">
                  <tr>
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Team</th>
                    <th className="py-2 pr-3">Game</th>
                    <th className="py-2 pr-3">Player</th>
                    <th className="py-2 pr-3">Move</th>
                    <th className="py-2">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#590c1c]/8">
                  {attempts.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2 pr-3 font-mono">
                        {new Date(a.time).toLocaleTimeString()}
                      </td>
                      <td className="py-2 pr-3 font-semibold">{a.teamName}</td>
                      <td className="py-2 pr-3">
                        {a.gameId} S{a.stage}
                      </td>
                      <td className="py-2 pr-3">{a.userName}</td>
                      <td className="max-w-md py-2 pr-3 font-mono [overflow-wrap:anywhere]">{a.detail || a.action}</td>
                      <td className={`py-2 font-semibold ${RESULT[a.result].className}`}>
                        {RESULT[a.result].text}
                        {a.penalty > 0 && ` −${a.penalty}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SettingsForm({ settings, onSave }: { settings: AdminSettings; onSave: (patch: Partial<AdminSettings>) => Promise<void> }) {
  const [draft, setDraft] = useState({
    start: toLocal(settings.eventStartIso), end: toLocal(settings.eventEndIso), riddle: settings.vaultRiddle, bonus: settings.scoring.bonus.join(', '),
    max1: settings.scoring.stage1.max, min1: settings.scoring.stage1.min, max2: settings.scoring.stage2.max, min2: settings.scoring.stage2.min,
    decay: settings.scoring.decay, vault: settings.scoring.vault,
  });
  const text = (key: 'start' | 'end' | 'bonus' | 'riddle', name: string, type = 'text') => (
    <label><span className={label}>{name}</span><input type={type} required value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} className={input} /></label>
  );
  const number = (key: 'max1' | 'min1' | 'max2' | 'min2' | 'decay' | 'vault', name: string) => (
    <label><span className={label}>{name}</span><input type="number" min={0} required value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: Number(e.target.value) })} className={`${input} font-mono`} /></label>
  );
  const save = (e: FormEvent) => {
    e.preventDefault();
    void onSave({
      eventStartIso: new Date(draft.start).toISOString(), eventEndIso: new Date(draft.end).toISOString(), vaultRiddle: draft.riddle,
      scoring: {
        stage1: { max: draft.max1, min: draft.min1 }, stage2: { max: draft.max2, min: draft.min2 }, decay: draft.decay, vault: draft.vault,
        bonus: draft.bonus.split(',').filter((b) => b.trim()).map(Number),
      },
    });
  };
  return (
    <form onSubmit={save} className="ivory-card space-y-4 rounded-3xl p-6">
      <div>
        <h2 className="font-display text-2xl font-semibold">Schedule &amp; Scoring</h2>
        <p className="mt-1 text-xs text-[#7c4d57]">
          A stage starts at its maximum and falls to its minimum after &quot;solves to minimum&quot; more teams solve it. About half your team count works well.
          Changes apply to every team&apos;s score at once.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">{text('start', 'Event starts (your time zone)', 'datetime-local')}{text('end', 'Event ends (your time zone)', 'datetime-local')}</div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {number('max1', 'Stage 1 max')}{number('min1', 'Stage 1 min')}{number('max2', 'Stage 2 max')}{number('min2', 'Stage 2 min')}
        {number('decay', 'Solves to minimum')}{text('bonus', 'Bonus 1st, 2nd, 3rd')}{number('vault', 'Vault bonus')}
      </div>
      {text('riddle', 'Vault riddle')}
      <button className="block rounded-full bg-[#590c1c] px-5 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#faf5ee]">Save schedule and scoring</button>
    </form>
  );
}
