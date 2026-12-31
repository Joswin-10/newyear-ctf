import { useCallback, useEffect, useState } from 'react';
import { ApiError, hubApi } from '../api/hubApi';
import type { HintItem } from '../types/ui';

/** The same hints as the Hints page, next to the game they belong to. */
export function HintsPanel({ slug, stage, done, onProgress }: { slug: string; stage: 1 | 2; done: boolean; onProgress: () => void }) {
  const [hints, setHints] = useState<HintItem[]>([]);
  const [asking, setAsking] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await hubApi.getHints();
      setHints(res.hints.filter((h) => h.trackSlug === slug && h.stage === stage));
    } catch {
      // Keep what is shown; the next refresh will catch up.
    }
  }, [slug, stage]);
  useEffect(() => {
    void load();
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, 30_000);
    return () => window.clearInterval(timer);
  }, [load, done]);

  const shown = done ? hints.filter((h) => h.status === 'revealed') : hints;
  if (!shown.length) return null;

  async function unlock(id: string) {
    setAsking(null);
    setError('');
    try {
      await hubApi.unlockHint(id);
      await load();
      onProgress();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to unlock this hint.');
    }
  }

  return (
    <section className="ivory-card rounded-3xl p-6 text-[#260910]" aria-labelledby="stage-hints">
      <h2 id="stage-hints" className="font-display text-2xl font-semibold">Hints</h2>
      <ol className="mt-3 grid gap-3 md:grid-cols-3">
        {shown.map((h, i) => (
          <li key={h.id} className="rounded-2xl bg-[#f7f0e6] p-4 text-sm">
            <p className="font-semibold">Hint {i + 1}</p>
            {h.status === 'revealed' ? <p className="mt-1 leading-relaxed">{h.content}</p> : (
              <>
                {h.freeAtIso && <p className="mt-1 text-xs text-[#7c4d57]">Free at {new Date(h.freeAtIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>}
                {h.canUnlock && (asking === h.id ? (
                  <span className="mt-3 flex flex-wrap gap-2">
                    <button type="button" onClick={() => void unlock(h.id)} className="min-h-9 rounded-full bg-[#590c1c] px-4 text-xs font-semibold text-[#faf5ee]">Take {h.cost} pts off</button>
                    <button type="button" onClick={() => setAsking(null)} className="min-h-9 rounded-full border border-[#590c1c]/25 px-4 text-xs font-semibold">Not now</button>
                  </span>
                ) : (
                  <button type="button" onClick={() => setAsking(h.id)} className="mt-3 min-h-9 rounded-full border border-[#590c1c]/25 px-4 text-xs font-semibold hover:bg-white">Unlock for {h.cost} pts</button>
                ))}
              </>
            )}
          </li>
        ))}
      </ol>
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-[#590c1c]">{error}</p>}
    </section>
  );
}
