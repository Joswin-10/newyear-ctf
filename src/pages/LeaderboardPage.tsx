import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search, Trophy } from 'lucide-react';
import { hubApi } from '../api/hubApi';
import type { AnnouncementItem, LeaderboardEntry } from '../types/ui';

type Tracks = Array<{ slug: string; number: number; title: string }>;

function formatTime(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

const MARK = {
  first: { className: 'bg-[#c9a05b]', label: 'solved first' },
  solved: { className: 'bg-[#1d5e44]', label: 'solved' },
  passed: { className: 'bg-[#1d5e44]/35', label: 'passed for 0 points' },
  open: { className: 'bg-[#590c1c]/12', label: 'not solved' },
};

/** One column per chapter: Stage 1 above Stage 2. Gold means this team was first. */
function SolveGrid({ tracks, entry }: { tracks: Tracks; entry: LeaderboardEntry }) {
  return (
    <span role="img" aria-label={`${entry.solvedCount} stages solved`} className="mt-1 inline-flex gap-1">
      {tracks.map((t) => (
        <span key={t.slug} className="flex flex-col gap-1">
          {[1, 2].map((stage) => {
            const mark = MARK[entry.solves[`${t.slug}:${stage}`] ?? 'open'];
            return <span key={stage} title={`${t.title}, Stage ${stage}: ${mark.label}`} className={`h-2.5 w-4 rounded-sm ${mark.className}`} />;
          })}
        </span>
      ))}
    </span>
  );
}

export function LeaderboardPage() {
  const [freshersOnly, setFreshersOnly] = useState(false);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [query, setQuery] = useState('');
  const [tracks, setTracks] = useState<Tracks>([]);
  const [firsts, setFirsts] = useState<AnnouncementItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [res, news] = await Promise.all([hubApi.getLeaderboard(freshersOnly), hubApi.getAnnouncements()]);
      setEntries(res.entries);
      setTracks(res.tracks);
      setFirsts(news.announcements.filter((a) => a.title.startsWith('First to solve')).slice(0, 4));
    } catch {
      // ignore transient errors
    } finally {
      setLoading(false);
    }
  }, [freshersOnly]);

  useEffect(() => {
    setLoading(true);
    void load();
    const id = window.setInterval(() => void load(), 10_000);
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') void load();
    };
    document.addEventListener('visibilitychange', refreshWhenVisible);
    window.addEventListener('focus', refreshWhenVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
      window.removeEventListener('focus', refreshWhenVisible);
    };
  }, [load]);

  const filtered = entries.filter((entry) =>
    entry.teamName.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const topThree = entries.slice(0, 3);

  return (
    <div className="bg-[#faf5ee] pb-16 text-[#260910]">
      <section className="velvet-sky px-4 pb-16 pt-10 text-[#faf5ee] sm:px-6">
        <div className="mx-auto flex max-w-5xl flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#e3c288]">
              Live Standings • Ties broken by earliest last score
            </p>
            <h1 className="font-display mt-1 text-4xl font-medium sm:text-5xl">Leaderboard</h1>
            <p className="mt-1 text-sm text-[#faf5ee]/80">
              Updates every 10 seconds. A stage loses value as more teams solve it, so scores can go down.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-full border border-[#e3c288]/40 bg-[#3c0612]/40 p-1">
              <button
                type="button"
                onClick={() => setFreshersOnly(false)}
                className={`rounded-full px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] transition ${
                  !freshersOnly ? 'bg-[#faf5ee] text-[#4a0917]' : 'text-[#faf5ee]/80'
                }`}
              >
                Overall
              </button>
              <button
                type="button"
                onClick={() => setFreshersOnly(true)}
                className={`rounded-full px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] transition ${
                  freshersOnly ? 'bg-[#faf5ee] text-[#4a0917]' : 'text-[#faf5ee]/80'
                }`}
              >
                Freshers
              </button>
            </div>
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#e3c288]/55 bg-[#faf5ee] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4a0917]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </button>
          </div>
        </div>
      </section>

      <div className="mx-auto -mt-10 max-w-5xl px-4 sm:px-6">
        {topThree.length > 0 && (
          <div className="grid gap-4 md:grid-cols-3">
            {topThree.map((entry, idx) => (
              <div
                key={entry.teamId}
                className={`ivory-card rounded-3xl border p-6 text-center ${
                  idx === 0 ? 'border-[#c9a05b] ring-1 ring-[#e3c288]/40' : 'border-[#590c1c]/15'
                }`}
              >
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-[#c9a05b]/50 bg-[#590c1c] text-[#e3c288]">
                  <Trophy className="h-4 w-4" aria-hidden="true" />
                </div>
                <p className="mt-3 text-[10px] font-semibold uppercase tracking-[0.24em] text-[#a67c3b]">
                  Place #{entry.rank}
                </p>
                <h2 className="font-display mt-1 text-2xl font-semibold text-[#260910]">
                  {entry.teamName}
                </h2>
                <p className="font-mono mt-2 text-2xl font-bold text-[#590c1c]">
                  {entry.score.toLocaleString()}
                </p>
                <p className="mt-1 text-[11px] text-[#7c4d57]">
                  {entry.solvedCount} stages • +{entry.speedBonus + entry.vaultBonus} bonus
                </p>
              </div>
            ))}
          </div>
        )}

        {firsts.length > 0 && (
          <ul className="ivory-card mt-6 grid gap-x-8 gap-y-2 rounded-3xl p-5 text-sm sm:grid-cols-2">
            {firsts.map((a) => (
              <li key={a.id}>
                <strong className="font-semibold text-[#590c1c]">{a.body.replace(' got there before everyone else.', '')}</strong>{' '}
                was {a.title.charAt(0).toLowerCase() + a.title.slice(1)}
              </li>
            ))}
          </ul>
        )}

        <div className="ivory-card mt-6 flex items-center justify-between gap-4 rounded-3xl p-4">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8c5a64]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search team name…"
              className="w-full rounded-full border border-[#590c1c]/15 bg-[#faf5ee] py-2 pl-10 pr-4 text-sm text-[#260910] focus:border-[#590c1c] focus:bg-white focus:outline-none"
            />
          </div>
          <span className="hidden text-xs font-medium text-[#7c4d57] sm:inline">
            {filtered.length} squads
          </span>
        </div>

        {loading ? (
          <div className="ivory-card mt-4 rounded-3xl p-10 text-center text-sm text-[#6f414b]">
            Loading standings…
          </div>
        ) : filtered.length === 0 ? (
          <div className="ivory-card mt-4 rounded-3xl p-10 text-center text-sm text-[#6f414b]">
            No squads on this board yet. Register and create a team to appear here!
          </div>
        ) : (
          <>
            <div className="ivory-card mt-4 hidden overflow-hidden rounded-3xl md:block">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#590c1c]/12 bg-[#f3ebe0] text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6f414b]">
                    <tr>
                      <th className="px-5 py-3.5">Rank</th>
                      <th className="px-5 py-3.5">Squad</th>
                      <th className="px-5 py-3.5">Stages</th>
                      <th className="px-5 py-3.5">Bonus</th>
                      <th className="px-5 py-3.5">Adj.</th>
                      <th className="px-5 py-3.5">Last Score</th>
                      <th className="px-5 py-3.5 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#590c1c]/8">
                    {filtered.map((entry) => (
                      <tr
                        key={entry.teamId}
                        className={entry.isCurrentTeam ? 'bg-[#f8efe3]' : 'hover:bg-[#faf6f0]'}
                      >
                        <td className="px-5 py-3.5 font-mono text-xs font-bold text-[#a67c3b]">
                          #{entry.rank}
                        </td>
                        <td className="font-display px-5 py-3.5 text-lg font-semibold text-[#260910]">
                          {entry.teamName}
                          {entry.freshers && (
                            <span className="ml-2 rounded-full bg-[#e3c288]/30 px-2 py-0.5 font-sans text-[9px] font-semibold uppercase text-[#6f4f12]">
                              Fresher
                            </span>
                          )}
                          {entry.isCurrentTeam && (
                            <span className="ml-2 rounded-full bg-[#590c1c] px-2 py-0.5 font-sans text-[9px] font-semibold uppercase text-[#faf5ee]">
                              You
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5"><SolveGrid tracks={tracks} entry={entry} /></td>
                        <td className="px-5 py-3.5 font-semibold text-[#1d5e44]">
                          +{entry.speedBonus + entry.vaultBonus}
                        </td>
                        <td className="px-5 py-3.5 font-mono text-xs text-[#6f414b]">
                          {entry.adjustments >= 0 ? `+${entry.adjustments}` : entry.adjustments}
                        </td>
                        <td className="px-5 py-3.5 font-mono text-xs text-[#7c4d57]">
                          {formatTime(entry.lastScoredAt)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono font-bold text-[#260910]">
                          {entry.score.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-4 space-y-3 md:hidden">
              {filtered.map((entry) => (
                <div
                  key={entry.teamId}
                  className={`ivory-card flex items-center justify-between rounded-2xl p-4 ${
                    entry.isCurrentTeam ? 'border-[#c9a05b]' : ''
                  }`}
                >
                  <div>
                    <p className="font-mono text-[11px] font-bold text-[#a67c3b]">#{entry.rank}</p>
                    <p className="font-display text-lg font-semibold text-[#260910]">
                      {entry.teamName}
                    </p>
                    <p className="text-xs text-[#7c4d57]">
                      {entry.solvedCount} stages • last {formatTime(entry.lastScoredAt)}
                    </p>
                    <SolveGrid tracks={tracks} entry={entry} />
                  </div>
                  <p className="font-mono text-lg font-bold text-[#590c1c]">
                    {entry.score.toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
