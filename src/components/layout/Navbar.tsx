import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X } from 'lucide-react';
import betaLabsMark from '../../assets/betalabs-mark.png';
import { useHub } from '../../context/HubContext';
import { EVENT_INFO } from '../../data/event';

const NAV_LINKS = [
  { to: '/map', label: 'Map' },
  { to: '/hints', label: 'Hints' },
  { to: '/leaderboard', label: 'Standings' },
  { to: '/vault', label: 'Vault' },
  { to: '/dashboard', label: 'Team' },
];

export function Navbar() {
  const [open, setOpen] = useState(false);
  const { user, team, logout } = useHub();
  const navigate = useNavigate();

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `relative rounded-full px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] transition-colors ${
      isActive
        ? 'bg-[#590c1c] text-[#faf5ee] shadow-sm'
        : 'text-[#4a0917] hover:bg-[#590c1c]/8 hover:text-[#3d0611]'
    }`;

  const handleLogout = async () => {
    await logout();
    setOpen(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 px-4 pt-4 sm:px-6">
      <nav
        aria-label="Primary navigation"
        className="glass-nav mx-auto flex max-w-6xl items-center justify-between gap-4 rounded-full px-4 py-2 sm:px-6"
      >
        <Link
          to="/"
          onClick={() => setOpen(false)}
          className="flex items-center gap-2.5 text-[#3d0611]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#c9a05b]/60 bg-white p-1.5 shadow-sm">
            <img
              src={betaLabsMark}
              alt="BetaLabs logo"
              className="h-full w-full object-contain"
            />
          </span>
          <span className="font-display truncate text-xl font-semibold tracking-tight sm:text-2xl">
            {EVENT_INFO.name}
          </span>
        </Link>

        {/* Desktop nav */}
        <div className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((item) => (
            <NavLink key={item.to} to={item.to} className={linkClass}>
              {item.label}
            </NavLink>
          ))}
        </div>

        <div className="hidden items-center gap-2 lg:flex">
          {user ? (
            <>
              <Link
                to="/dashboard"
                className="rounded-full bg-[#590c1c]/8 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#4a0917] hover:bg-[#590c1c]/14"
              >
                {team ? team.code : user.name.split(' ')[0]}
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#590c1c]/20 text-[#4a0917] transition hover:bg-[#590c1c] hover:text-[#faf5ee]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-full border border-[#c9a05b]/50 bg-[#590c1c] px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#faf5ee] shadow-sm transition hover:bg-[#3d0611]"
              >
                Sign in
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? 'Close menu' : 'Open menu'}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-[#590c1c]/15 bg-white/70 text-[#4a0917] transition hover:bg-white lg:hidden"
        >
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </nav>

      {/* Mobile drawer */}
      {open && (
        <div
          id="mobile-nav"
          className="glass-nav mx-auto mt-2.5 max-w-6xl rounded-3xl p-4 lg:hidden"
        >
          <div className="flex flex-col gap-1.5">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className={linkClass}
              >
                {item.label}
              </NavLink>
            ))}
            <div className="mt-2 border-t border-[#590c1c]/15 pt-3">
              {user ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#590c1c] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#faf5ee]"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign Out ({team ? team.name : user.name})
                </button>
              ) : (
                <div className="grid">
                  <Link
                    to="/login"
                    onClick={() => setOpen(false)}
                    className="rounded-full bg-[#590c1c] px-4 py-2 text-center text-xs font-semibold uppercase tracking-[0.14em] text-[#faf5ee]"
                  >
                    Sign in
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
