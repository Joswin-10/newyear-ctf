import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Lock, Unlock } from 'lucide-react';
import moonImg from '../assets/moon.png';
import { useHub } from '../context/HubContext';
import { StageBadge } from '../components/ui/StageBadge';
import { TrackIcon } from '../components/ui/TrackIcon';
import type { StageStatus } from '../types/ui';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

function nodeClass(status: StageStatus) {
  if (status === 'completed') return 'border-[#5aa984] bg-[#eef7f2] text-[#164a35]';
  if (status === 'unlocked') {
    return 'border-[#e3c288] bg-[#faf5ee] text-[#4a0917] shadow-[0_0_28px_rgba(227,194,136,0.35)]';
  }
  return 'border-[#e3c288]/30 bg-[#3a0611]/90 text-[#faf5ee]/70';
}

export function MapPage() {
  const { games, team } = useHub();
  const solvedTracks = games.filter((t) => t.status === 'completed').length;

  return (
    <div className="velvet-sky pb-16 text-[#faf5ee]">
      <section className="mx-auto max-w-6xl px-4 pb-8 pt-10 text-center sm:px-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#e3c288]">
            Celestial Almanac • {games.length} Tracks
        </p>
        <h1 className="font-display mt-2 text-4xl font-medium tracking-tight sm:text-5xl">
          The New Year <em className="italic text-[#f1dec0]">Map</em>
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm text-[#faf5ee]/80">
          {team
            ? `Every chapter is ready for team ${team.name}. Stage 2 opens once Stage 1 is solved.`
            : 'Sign in and form or join a team to launch the games and score points.'}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#faf5ee]/85">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#78cca4]" aria-hidden="true" />
            Cleared
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Unlock className="h-3.5 w-3.5 text-[#e3c288]" aria-hidden="true" />
            Open
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-[#faf5ee]/55" aria-hidden="true" />
            Locked
          </span>
          <span className="text-[#e3c288]">| {solvedTracks} / {games.length} Cleared</span>
        </div>
      </section>

      {/* Desktop Celestial Orbit Map */}
      <section className="mx-auto hidden max-w-6xl px-6 lg:block">
        <div className="glass-card-maroon relative h-[590px] overflow-hidden rounded-[2.25rem]">
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <ellipse
              cx="50"
              cy="49"
              rx="38"
              ry="34"
              fill="none"
              stroke="rgba(227,194,136,0.22)"
              strokeWidth="0.25"
              strokeDasharray="1 1.4"
            />
            <ellipse
              cx="50"
              cy="49"
              rx="22"
              ry="20"
              fill="none"
              stroke="rgba(227,194,136,0.18)"
              strokeWidth="0.22"
            />
            {games.map((track) => (
              <line
                key={track.slug}
                x1={track.positionDesktop.x}
                y1={track.positionDesktop.y}
                x2="50"
                y2="49"
                stroke={
                  track.status === 'locked'
                    ? 'rgba(227,194,136,0.18)'
                    : 'rgba(227,194,136,0.5)'
                }
                strokeWidth="0.28"
                strokeDasharray={track.status === 'locked' ? '0.9 1.2' : 'none'}
              />
            ))}
          </svg>

          <Link
            to="/vault"
            className="paper-shadow group absolute left-1/2 top-[49%] z-20 flex h-40 w-40 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-2 border-[#e3c288] bg-[#faf5ee] text-center text-[#4a0917] transition duration-300 hover:scale-105"
          >
            <img src={moonImg} alt="" aria-hidden="true" className="h-11 w-11 object-contain" />
            <span className="font-display mt-1 text-xl font-semibold italic leading-none">
              Final Vault
            </span>
            <span className="mt-1.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#a67c3b]">
              Enter →
            </span>
          </Link>

          {games.map((track, idx) => (
            <Link
              key={track.slug}
              to={`/tracks/${track.slug}`}
              style={{
                left: `${track.positionDesktop.x}%`,
                top: `${track.positionDesktop.y}%`,
              }}
              className="group absolute z-10 w-44 -translate-x-1/2 -translate-y-1/2 transition duration-200 hover:z-30 hover:scale-[1.04]"
            >
              <div
                className={`rounded-2xl border p-3.5 text-center transition ${nodeClass(
                  track.status,
                )}`}
              >
                <div className="flex items-center justify-center gap-1.5">
                  <span className="font-display text-sm font-semibold italic text-[#a67c3b]">
                    {ROMAN[idx] ?? track.number}
                  </span>
                  <TrackIcon name={track.accentIcon} className="h-3.5 w-3.5 opacity-80" />
                </div>
                <p className="font-display mt-1 truncate text-base font-semibold leading-snug">
                  {track.title}
                </p>
                <div className="mt-2.5 flex justify-center gap-1.5">
                  {track.stages.map((stage) => (
                    <span
                      key={stage.id}
                      title={`${stage.title} (${stage.status})`}
                      className={`h-1.5 w-7 rounded-full ${
                        stage.status === 'completed'
                          ? 'bg-[#1d5e44]'
                          : stage.status === 'unlocked'
                            ? 'bg-[#c9a05b]'
                            : 'bg-current opacity-25'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-10 max-w-6xl px-4 sm:px-6">
        <div className="mb-5 flex items-end justify-between border-b border-[#e3c288]/25 pb-3">
          <h2 className="font-display text-2xl font-medium italic text-[#faf5ee]">
            All Chapters &amp; Stages
          </h2>
          <Link
            to="/vault"
            className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#e3c288] hover:underline"
          >
            Jump to Vault →
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {games.map((track, idx) => (
            <div key={track.slug} className="ivory-card flex flex-col justify-between rounded-3xl p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="font-display text-2xl font-semibold italic text-[#a67c3b]">
                    {ROMAN[idx] ?? track.number}
                  </span>
                  <StageBadge status={track.status} compact />
                </div>

                <h3 className="font-display mt-2 text-xl font-semibold text-[#260910]">
                  {track.title}
                </h3>
                <p className="text-[11px] text-[#7c4d57]">
                  {track.club}
                </p>

                <ul className="mt-4 space-y-1.5">
                  {track.stages.map((stage) => (
                    <li
                      key={stage.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-[#f7f0e6] px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-[#3b121b]">
                        Stage {stage.number} <span className="text-[#7c4d57]">· {stage.points} pts</span>
                      </span>
                      <StageBadge status={stage.status} compact />
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                to={`/tracks/${track.slug}`}
                className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#590c1c] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#faf5ee] transition hover:bg-[#3d0611]"
              >
                Open Chapter
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
