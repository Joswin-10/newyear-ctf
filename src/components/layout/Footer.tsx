import { Link } from 'react-router-dom';
import villageBand from '../../assets/newyear-village.png';
import betaLabsLogo from '../../assets/betalabs-logo.png';
import { useHub } from '../../context/HubContext';
import { EVENT_INFO, eventLabel } from '../../data/event';

export function Footer() {
  const { config } = useHub();
  return (
    <footer className="relative overflow-hidden bg-[#3c0612] pt-14 text-[#faf5ee]">
      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-6 border-b border-[#e3c288]/25 pb-8 md:flex-row md:items-end">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center rounded-2xl border border-[#e3c288]/40 bg-[#faf5ee] px-3.5 py-2 shadow-sm">
              <img
                src={betaLabsLogo}
                alt="BetaLabs"
                className="h-9 w-auto object-contain"
              />
            </span>
            <div>
              <p className="font-display text-3xl font-semibold italic tracking-tight text-[#faf5ee]">
                {EVENT_INFO.name}
              </p>
              <p className="mt-0.5 text-xs uppercase tracking-[0.2em] text-[#e3c288]/85">
                {eventLabel(config?.eventStartIso, config?.eventEndIso)}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#faf5ee]/85">
            <Link to="/map" className="transition hover:text-[#e3c288]">
              Map
            </Link>
            <Link to="/hints" className="transition hover:text-[#e3c288]">
              Hints
            </Link>
            <Link to="/leaderboard" className="transition hover:text-[#e3c288]">
              Standings
            </Link>
            <Link to="/vault" className="transition hover:text-[#e3c288]">
              Vault
            </Link>
            <Link to="/dashboard" className="transition hover:text-[#e3c288]">
              Team
            </Link>
            <Link to="/admin" className="transition hover:text-[#e3c288]">
              Admin
            </Link>
          </div>
        </div>
        <p className="mt-4 text-[11px] tracking-wide text-[#faf5ee]/65">
          Answers, scores, event timing, and vault verification all run on our server.
        </p>
      </div>

      {/* Crisp lossless paper-cut village anchored onto warm alabaster snow base */}
      <div className="relative z-10 mt-8 flex w-full justify-center">
        <img
          src={villageBand}
          alt=""
          aria-hidden="true"
          className="paper-shadow-sm block w-full max-w-5xl select-none object-contain object-bottom px-2"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-2.5 bg-[#faf5ee] sm:h-3"
        />
      </div>
    </footer>
  );
}
