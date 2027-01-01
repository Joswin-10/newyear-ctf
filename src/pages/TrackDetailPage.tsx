import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Gift, Lock, Sparkles } from 'lucide-react';
import { hubApi } from '../api/hubApi';
import { useHub } from '../context/HubContext';
import { StageBadge } from '../components/ui/StageBadge';
import { TrackIcon } from '../components/ui/TrackIcon';
import { GameHost } from '../games/GameHost';
import { HintsPanel } from '../games/HintsPanel';
import type { TrackItem } from '../types/ui';

export function TrackDetailPage() {
  const { slug, stageId } = useParams();
  const { games, config, user, team, refreshAll } = useHub();
  const listed = games.find((g) => g.slug === slug) ?? null;
  const [track, setTrack] = useState<TrackItem | null>(listed);
  const [loading, setLoading] = useState(!track);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    if (!listed) setLoading(true); // keep a running game on screen
    hubApi
      .getGame(slug)
      .then((res) => {
        if (active) setTrack(res.game);
      })
      .catch(() => {
        if (active) setTrack(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug, team?.id]);

  // The shared list is refreshed after every move and is always the newer copy.
  useEffect(() => { if (listed) setTrack(listed); }, [listed]);
  const onProgress = useCallback(() => void refreshAll(), [refreshAll]);

  if (loading) {
    return (
      <div className="velvet-sky flex min-h-[60vh] items-center justify-center text-[#faf5ee]">
        Loading chapter…
      </div>
    );
  }

  if (!track) {
    return (
      <div className="bg-[#faf5ee] px-4 py-20 text-center text-[#260910]">
        <h1 className="font-display text-3xl font-semibold">Chapter Not Found</h1>
        <p className="mt-2 text-sm text-[#5d3039]">
          Return to the celestial map to choose one of the seven chapters.
        </p>
        <Link
          to="/map"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#590c1c] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#faf5ee]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Map
        </Link>
      </div>
    );
  }

  const activeStage =
    track.stages.find((s) => s.id === stageId) ??
    track.stages.find((s) => s.status === 'unlocked') ??
    track.stages[0];

  if (!activeStage) return null;

  const before = config && !config.acceptingSubmissions ? config.statusMessage : null;

  return (
    <div className="bg-[#faf5ee] pb-16 text-[#260910]">
      <section className="velvet-sky px-4 pb-12 pt-8 text-[#faf5ee] sm:px-6">
        <div className="mx-auto max-w-5xl">
          <Link
            to="/map"
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#e3c288] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Map
          </Link>

          <div className="mt-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#e3c288]/50 bg-[#3c0612]/40 text-[#e3c288]">
                <TrackIcon name={track.accentIcon} className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#e3c288]">
                  Chapter 0{track.number} • {track.club}
                </p>
                <h1 className="font-display text-3xl font-medium sm:text-4xl">{track.title}</h1>
                <p className="mt-1 text-sm text-[#faf5ee]/80">{track.shortDesc}</p>
              </div>
            </div>
            <div className="w-fit rounded-full bg-[#faf5ee] px-1 py-1">
              <StageBadge status={track.status} />
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            {track.stages.map((stage) => {
              const isSelected = stage.id === activeStage.id;
              return (
                <Link
                  key={stage.id}
                  to={`/tracks/${track.slug}/${stage.id}`}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] transition ${
                    isSelected
                      ? 'bg-[#faf5ee] text-[#4a0917] shadow-md'
                      : 'border border-[#e3c288]/30 bg-white/8 text-[#faf5ee] hover:bg-white/16'
                  }`}
                >
                  <span>Stage {stage.number}</span>
                  <span className="opacity-70">· {stage.points} pts</span>
                  {stage.status === 'locked' && <Lock className="h-3 w-3" aria-hidden="true" />}
                  {stage.status === 'completed' && (
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#1d5e44]" aria-hidden="true" />
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <div className="mx-auto -mt-5 max-w-5xl space-y-6 px-4 sm:px-6">
        {track.giftPiece && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#c9a05b]/50 bg-[#faf4e4] px-6 py-4 text-[#4a0917] shadow-sm">
            <div className="flex items-center gap-3">
              <Gift className="h-5 w-5 text-[#a67c3b]" aria-hidden="true" />
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#a67c3b]">
                  Gift Piece Earned
                </p>
                <p className="font-mono text-lg font-bold tracking-widest">{track.giftPiece}</p>
              </div>
            </div>
            <Link
              to="/vault"
              className="rounded-full bg-[#590c1c] px-4 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#faf5ee]"
            >
              View Vault Progress →
            </Link>
          </div>
        )}

        <div className="ivory-card rounded-3xl p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-3xl font-semibold text-[#260910]">
                {activeStage.title}
              </h2>
              <p className="mt-1 text-xs font-medium text-[#7c4d57]">
                Worth {activeStage.points} pts now • {activeStage.solvers === 0 ? 'nobody has solved it yet' : `${activeStage.solvers} ${activeStage.solvers === 1 ? 'team has' : 'teams have'} solved it`}
                {activeStage.status !== 'completed' && activeStage.nextBonus > 0 && ` • +${activeStage.nextBonus} bonus for the next team`}
              </p>
            </div>
            <StageBadge status={activeStage.status} />
          </div>

          {activeStage.status === 'locked' ? (
            <div className="mt-6 flex flex-col items-center rounded-2xl border border-dashed border-[#590c1c]/25 bg-[#f7f0e6] px-6 py-12 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full border border-[#c9a05b]/45 bg-[#590c1c] text-[#e3c288]">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="font-display mt-4 text-2xl font-semibold text-[#260910]">Stage 2 is locked</h3>
              <p className="mt-1.5 max-w-md text-sm text-[#5d3039]">{activeStage.unlockRequirement}.</p>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {activeStage.status === 'completed' && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-[#1d5e44]/25 bg-[#eef7f2] px-4 py-3 text-sm font-semibold text-[#164a35]">
                  <span className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {activeStage.forfeited
                      ? 'Stage passed for 0 points, because all scored tries were used.'
                      : `Stage cleared! ${activeStage.awardedPoints} pts${activeStage.speedBonus ? `, with +${activeStage.speedBonus} for being early` : ''}${activeStage.penalty ? `, after −${activeStage.penalty} for tries and hints` : ''}.`}
                  </span>
                  {activeStage.number === 1 && (
                    <Link to={`/tracks/${track.slug}/stage-2`} className="underline">Go to Stage 2</Link>
                  )}
                </div>
              )}
              <p className="text-sm leading-relaxed text-[#471f28]">{activeStage.promptPreview}</p>
            </div>
          )}
        </div>
      </div>

      {activeStage.status !== 'locked' && (
        <div className="mx-auto mt-6 max-w-6xl space-y-6 px-2 sm:px-6">
          {team ? (
            <>
              {before && <p role="status" className="ivory-card rounded-3xl px-6 py-4 text-sm font-semibold text-[#590c1c]">{before}</p>}
              {/* Nothing to load before the start; the game appears by itself when the event opens. */}
              {config && !config.notStarted && <>
                <div><GameHost slug={track.slug} title={track.title} stage={activeStage.number} onProgress={onProgress} /></div>
                <HintsPanel slug={track.slug} stage={activeStage.number} done={activeStage.status === 'completed'} onProgress={onProgress} />
              </>}
            </>
          ) : (
            <div className="velvet-sky rounded-3xl px-6 py-12 text-center text-[#faf5ee]">
              <h3 className="font-display text-3xl font-medium italic">{user ? 'Join a team to play' : 'Sign in to play'}</h3>
              <p className="mx-auto mt-2 max-w-md text-sm text-[#faf5ee]/80">Your team shares every game, so progress and points are saved for all of you.</p>
              <Link to={user ? '/dashboard' : '/login'} className="mt-5 inline-flex rounded-full bg-[#faf5ee] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#4a0917]">
                {user ? 'Create or join a team' : 'Sign in'}
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
