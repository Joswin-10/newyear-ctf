import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Lock, ShieldCheck } from 'lucide-react';
import village from '../assets/newyear-village.png';
import { Fireworks } from '../components/ui/Fireworks';
import betaLabsLogo from '../assets/betalabs-logo.png';
import { useHub } from '../context/HubContext';
import { EVENT_INFO, eventLabel, newYear } from '../data/event';
import { StageBadge } from '../components/ui/StageBadge';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

function formatCountdown(targetIso: string | undefined) {
  if (!targetIso) return { d: '00', h: '00', m: '00', s: '00' };
  const diff = Math.max(0, Date.parse(targetIso) - Date.now());
  const d = Math.floor(diff / 86_400_000);
  const h = Math.floor((diff % 86_400_000) / 3_600_000);
  const m = Math.floor((diff % 3_600_000) / 60_000);
  const s = Math.floor((diff % 60_000) / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return { d: pad(d), h: pad(h), m: pad(m), s: pad(s) };
}

export function LandingPage() {
  const { config, games, user } = useHub();
  const [timer, setTimer] = useState(() => formatCountdown(config?.eventStartIso));

  useEffect(() => {
    setTimer(formatCountdown(config?.eventStartIso));
    const id = window.setInterval(() => {
      setTimer(formatCountdown(config?.eventStartIso));
    }, 1000);
    return () => window.clearInterval(id);
  }, [config?.eventStartIso]);

  return (
    <div className="relative">
      {/* HERO — Editorial winter poster over velvet maroon sky */}
      <section className="velvet-sky relative flex min-h-[calc(100vh-4.5rem)] flex-col justify-between overflow-hidden pt-10 sm:pt-14">
        <div className="relative z-10 mx-auto w-full max-w-4xl px-4 text-center sm:px-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#e3c288]">
            {eventLabel(config?.eventStartIso, config?.eventEndIso)}
          </p>

          <h1 className="font-display mt-4 text-5xl font-medium leading-[0.98] tracking-tight text-[#faf5ee] sm:text-7xl lg:text-[5.25rem]">
            BetaLabs{' '}
            <span className="block italic text-[#f1dec0] sm:inline">New Year CTF</span>
          </h1>

          <div
            className="ornament-rule mx-auto mt-5 max-w-xs text-[10px] text-[#e3c288]"
            aria-hidden="true"
          >
            ◆
          </div>

          <p className="mx-auto mt-4 max-w-2xl text-balance text-sm leading-relaxed text-[#faf5ee]/82 sm:text-base">
            {EVENT_INFO.tagline}
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              to={user ? '/map' : '/login'}
              className="inline-flex items-center gap-2 rounded-full border border-[#e3c288]/70 bg-[#faf5ee] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#4a0917] shadow-lg transition hover:bg-[#f1dec0]"
            >
              {user ? 'Enter the Map' : 'Join the Event'}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              to="/vault"
              className="inline-flex items-center gap-2 rounded-full border border-[#e3c288]/45 bg-[#3c0612]/35 px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#faf5ee] backdrop-blur-sm transition hover:border-[#e3c288] hover:bg-[#3c0612]/55"
            >
              The Final Vault
            </Link>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] font-medium uppercase tracking-[0.2em] text-[#e3c288]/85">
            <span className="font-mono">{timer.d}d</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{timer.h}h</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{timer.m}m</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{timer.s}s</span>
            <span className="hidden text-[#faf5ee]/55 sm:inline">|</span>
            <span className="text-[#faf5ee]/70">
              1–{config?.scoring.maxTeamSize ?? 3} Players per Team
            </span>
          </div>
        </div>

        {/* Fireworks + paper-cut village anchored on alabaster horizon */}
        <div className="relative z-10 mt-6 w-full sm:mt-8">
          <div className="mx-auto max-w-5xl px-2 sm:px-6">
            <div className="mx-auto w-full max-w-[900px]">
              <Fireworks year={newYear(config?.eventStartIso)} />
              <img src={village} alt="" className="paper-shadow -mt-2 block w-full select-none" />
            </div>
          </div>
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-3 bg-[#faf5ee] sm:h-4" />
        </div>
      </section>

      {/* WARM ALABASTER EDITORIAL SECTION */}
      <section className="bg-[#faf5ee] py-20 text-[#260910] sm:py-24">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="grid gap-10 border-b border-[#590c1c]/15 pb-14 md:grid-cols-12 md:items-end">
            <div className="md:col-span-7">
              <div className="mb-5 inline-flex items-center gap-3 rounded-full border border-[#590c1c]/12 bg-white px-4 py-2 shadow-sm">
                <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#8c5a64]">
                  Presented by
                </span>
                <img src={betaLabsLogo} alt="BetaLabs" className="h-6 w-auto object-contain" />
              </div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#7e152b]">
                The New Year Almanac
              </p>
              <h2 className="font-display mt-2 text-4xl font-semibold leading-tight tracking-tight text-[#260910] sm:text-5xl">
                Seven curious chapters,{' '}
                <em className="font-medium text-[#7e152b]">one sealed vault.</em>
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-[#5d3039] md:col-span-5">
              Every club built one chapter, and all of them open right here. A stage is worth less
              as more teams solve it, the first three teams earn a bonus, and each finished
              chapter gives a Gift Piece for the finale.
            </p>
          </div>

          <div className="grid gap-8 border-b border-[#590c1c]/15 py-12 md:grid-cols-3">
            {[
              {
                num: '01',
                title: 'Form Your Squad',
                desc: 'Sign in with your college email and get a unique team code (like K7M2QX). No look-alike characters, up to 3 players.',
              },
              {
                num: '02',
                title: 'Play the Chapters',
                desc: `Stage 1 starts at ${config?.scoring.stage1.max ?? 100} pts and opens Stage 2 (${config?.scoring.stage2.max ?? 200} pts + Gift Piece). Your whole team shares its progress.`,
              },
              {
                num: '03',
                title: 'Unseal the Vault',
              desc: `Collect at least ${config?.scoring.vaultMinPieces ?? 6} of ${games.length} Gift Pieces to attempt the final vault passphrase (+${config?.scoring.vaultBonus ?? 500} pts).`,
              },
            ].map((item) => (
              <div key={item.num}>
                <p className="font-mono text-xs font-semibold tracking-[0.2em] text-[#a67c3b]">
                  {item.num}
                </p>
                <h3 className="font-display mt-2 text-2xl font-semibold text-[#260910]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5d3039]">{item.desc}</p>
              </div>
            ))}
          </div>

          {/* Numbered Roman-Numeral Track Index */}
          <div className="mt-14">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#a67c3b]">
                  Index of Tracks
                </p>
                <h2 className="font-display mt-1 text-3xl font-semibold text-[#260910] sm:text-4xl">
                  Programme Directory
                </h2>
              </div>
              <Link
                to="/map"
                className="inline-flex items-center gap-1.5 border-b border-[#590c1c] pb-0.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#590c1c] transition hover:text-[#3d0611]"
              >
                Open Celestial Map
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-8 divide-y divide-[#590c1c]/14 border-y border-[#590c1c]/14">
              {games.map((track, idx) => (
                <Link
                  key={track.slug}
                  to={`/tracks/${track.slug}`}
                  className="group grid grid-cols-12 items-center gap-3 py-5 transition-colors hover:bg-[#f3ebe0]/70 sm:px-3"
                >
                  <span className="font-display col-span-2 text-xl font-medium italic text-[#a67c3b] sm:col-span-1 sm:text-2xl">
                    {ROMAN[idx] ?? track.number}
                  </span>

                  <div className="col-span-7 sm:col-span-5">
                    <h3 className="font-display text-xl font-semibold text-[#260910] transition group-hover:text-[#590c1c] sm:text-2xl">
                      {track.title}
                    </h3>
                    <p className="text-xs text-[#6f414b]">
                      {track.club}
                    </p>
                  </div>

                  <p className="hidden text-xs leading-relaxed text-[#5d3039] sm:col-span-4 sm:block">
                    {track.shortDesc}
                  </p>

                  <div className="col-span-3 flex flex-col items-end gap-1 sm:col-span-2">
                    <StageBadge status={track.status} compact />
                    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7e152b] opacity-80 transition group-hover:opacity-100">
                      {track.stages.length} stages →
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <div className="mt-16 grid gap-6 lg:grid-cols-12">
            <div className="velvet-sky relative overflow-hidden rounded-[1.75rem] border border-[#e3c288]/30 p-8 text-[#faf5ee] shadow-xl lg:col-span-7 sm:p-10">
              <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.24em] text-[#e3c288]">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Final Chapter
              </p>
              <h3 className="font-display mt-3 text-3xl font-medium italic leading-tight sm:text-4xl">
                Beyond the seventh gate lies the Midnight Vault.
              </h3>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-[#faf5ee]/82">
              Earn at least {config?.scoring.vaultMinPieces ?? 6} Gift Pieces by clearing Stage 2
                challenges, then arrange them according to the vault riddle.
              </p>
              <Link
                to="/vault"
                className="mt-6 inline-flex items-center gap-2 rounded-full border border-[#e3c288]/60 bg-[#faf5ee] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#4a0917] transition hover:bg-[#f1dec0]"
              >
                Inspect the Vault
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="ivory-card rounded-[1.75rem] p-8 lg:col-span-5 sm:p-9">
              <div className="flex items-center gap-2 text-[#590c1c]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <p className="text-[11px] font-semibold uppercase tracking-[0.24em]">House Rules</p>
              </div>
              <ul className="mt-4 space-y-3 text-sm leading-relaxed text-[#4f242e]">
                <li className="border-b border-[#590c1c]/10 pb-2.5">
                  No sharing team codes, hints, or answers outside your registered squad.
                </li>
                <li className="border-b border-[#590c1c]/10 pb-2.5">
                  Players must not attack the hub, admin page, or any club's game.
                </li>
                <li>
                  The hub server clock decides solve order, first-solver bonuses, and tie-breakers.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
