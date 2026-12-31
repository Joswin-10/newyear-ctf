import { useEffect, useState } from 'react';
import { Lightbulb, Lock, Search, Unlock, X } from 'lucide-react';
import { ApiError, hubApi } from '../api/hubApi';
import { useHub } from '../context/HubContext';
import type { HintItem } from '../types/ui';

export function HintsPage() {
  const { games, team, setTeam } = useHub();
  const [hints, setHints] = useState<HintItem[]>([]);
  const [selectedTrack, setSelectedTrack] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [pendingHint, setPendingHint] = useState<HintItem | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadHints = () => {
    hubApi
      .getHints()
      .then((res) => setHints(res.hints))
      .catch(() => {});
  };

  useEffect(() => {
    setHints([]);
    loadHints();
  }, [team?.id]);

  const filtered = hints.filter((hint) => {
    const matchesTrack = selectedTrack === 'all' || hint.trackSlug === selectedTrack;
    const matchesQuery =
      query.trim() === '' ||
      hint.trackTitle.toLowerCase().includes(query.toLowerCase()) ||
      hint.stageLabel.toLowerCase().includes(query.toLowerCase());
    return matchesTrack && matchesQuery;
  });

  const confirmUnlock = async () => {
    if (!pendingHint) return;
    setError(null);
    try {
      const res = await hubApi.unlockHint(pendingHint.id);
      setTeam(res.team);
      setHints((prev) =>
        prev.map((h) =>
          h.id === pendingHint.id ? { ...h, status: 'revealed', content: res.hint.content } : h,
        ),
      );
      setPendingHint(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to unlock hint.');
      setPendingHint(null);
    }
  };

  return (
    <div className="bg-[#faf5ee] pb-16 text-[#260910]">
      <section className="velvet-sky px-4 pb-12 pt-10 text-[#faf5ee] sm:px-6">
        <div className="mx-auto max-w-5xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#e3c288]">
            Clue Archive
          </p>
          <h1 className="font-display mt-1 text-4xl font-medium sm:text-5xl">
            Hints &amp; <em className="italic text-[#f1dec0]">Whispers</em>
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#faf5ee]/80">
            A hint&apos;s cost comes off the stage it belongs to, once for the whole team. Rudolph
            keeps his own hints inside his game.
          </p>
        </div>
      </section>

      <div className="mx-auto -mt-6 max-w-5xl px-4 sm:px-6">
        {error && (
          <p
            role="alert"
            className="mb-4 rounded-2xl border border-[#7e152b]/25 bg-[#fbf0f2] px-4 py-3 text-xs font-semibold text-[#590c1c]"
          >
            {error}
          </p>
        )}

        <div className="ivory-card flex flex-col gap-3 rounded-3xl p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8c5a64]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search chapter or stage…"
              className="w-full rounded-full border border-[#590c1c]/15 bg-[#faf5ee] py-2 pl-10 pr-4 text-sm text-[#260910] focus:border-[#590c1c] focus:bg-white focus:outline-none"
            />
          </div>
          <select
            aria-label="Filter hints by track"
            value={selectedTrack}
            onChange={(e) => setSelectedTrack(e.target.value)}
            className="rounded-full border border-[#590c1c]/15 bg-[#faf5ee] px-4 py-2 text-sm font-medium text-[#260910] focus:border-[#590c1c] focus:outline-none"
          >
            <option value="all">All Chapters</option>
            {games.map((t) => (
              <option key={t.slug} value={t.slug}>
                {t.title}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-6 space-y-4">
          {filtered.length === 0 ? (
            <div className="ivory-card rounded-3xl p-10 text-center text-sm text-[#6f414b]">
              No hints match your filter.
            </div>
          ) : (
            filtered.map((hint) => {
              const isRevealed = hint.status === 'revealed';
              return (
                <article key={hint.id} className="ivory-card rounded-3xl p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <span
                        className={`flex h-10 w-10 items-center justify-center rounded-full ${
                          isRevealed
                            ? 'bg-[#faf1d8] text-[#8c6419]'
                            : 'bg-[#f3ebe0] text-[#590c1c]'
                        }`}
                      >
                        {isRevealed ? (
                          <Lightbulb className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Lock className="h-4 w-4" aria-hidden="true" />
                        )}
                      </span>
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#a67c3b]">
                          {hint.trackTitle} • {hint.stageLabel}
                        </p>
                        <p className="font-display text-xl font-semibold text-[#260910]">
                          {hint.cost === 0 ? 'Complimentary Clue' : `Cost: −${hint.cost} pts`}
                        </p>
                      </div>
                    </div>

                    {isRevealed ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#1d5e44]/25 bg-[#eef7f2] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#164a35]">
                        <Unlock className="h-3 w-3" aria-hidden="true" />
                        Revealed
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!hint.canUnlock}
                        onClick={() => setPendingHint(hint)}
                        className="rounded-full bg-[#590c1c] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#faf5ee] transition hover:bg-[#3d0611] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {!team ? 'Team Required' : hint.canUnlock ? 'Unlock Hint' : 'Closed'}
                      </button>
                    )}
                  </div>

                  {isRevealed ? (
                    <p className="mt-4 rounded-2xl bg-[#f7f0e6] p-4 text-sm text-[#3d1720]">
                      {hint.content}
                    </p>
                  ) : (
                    <p className="mt-3 text-xs text-[#7c4d57]">
                      {hint.unlockNote}
                      {hint.freeAtIso && ` Free from ${new Date(hint.freeAtIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`}
                    </p>
                  )}
                </article>
              );
            })
          )}
        </div>
      </div>

      {pendingHint && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="unlock-hint-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <div className="ivory-card w-full max-w-md rounded-3xl p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <h2
                id="unlock-hint-title"
                className="font-display text-2xl font-semibold text-[#260910]"
              >
                Reveal This Hint?
              </h2>
              <button
                type="button"
                onClick={() => setPendingHint(null)}
                aria-label="Close modal"
                className="rounded-full p-1 text-[#7c4d57] hover:bg-[#f3ebe0]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-2 text-sm text-[#5d3039]">
              Unlocking{' '}
              <span className="font-semibold">
                {pendingHint.trackTitle} — {pendingHint.stageLabel}
              </span>{' '}
              takes <span className="font-bold">{pendingHint.cost} pts</span> off what that stage pays
              your team.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingHint(null)}
                className="rounded-full border border-[#590c1c]/20 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4a0917] hover:bg-[#f3ebe0]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmUnlock}
                className="rounded-full bg-[#590c1c] px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#faf5ee] hover:bg-[#3d0611]"
              >
                Confirm (−{pendingHint.cost} pts)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
