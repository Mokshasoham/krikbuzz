import {
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Radio,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';
import { ConnectionBadge } from './ConnectionBadge.jsx';

const BASE_NAV = [
  { to: '/live', label: 'Live Match', icon: Radio },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/predictions', label: 'Predictions', icon: Target },
  { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { to: '/chat', label: 'Fan Chat', icon: MessageSquare },
  { to: '/ask', label: 'Ask Match AI', icon: Sparkles },
];

export function Layout({ children }) {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { match, lastOverScoredToast } = useMatchSocket();
  const navigate = useNavigate();

  const navItems = isAdmin
    ? [...BASE_NAV, { to: '/admin', label: 'Admin Console', icon: ShieldCheck }]
    : BASE_NAV;

  const mobileItems = [
    { to: '/live', label: 'Live', icon: Radio },
    { to: '/predictions', label: 'Predict', icon: Target },
    { to: '/leaderboard', label: 'Ranks', icon: Trophy },
    { to: '/chat', label: 'Chat', icon: MessageSquare },
    { to: '/ask', label: 'Ask AI', icon: Sparkles },
  ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-[#050a14] text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        aria-label="Primary navigation"
        className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-slate-800/80 bg-[#070d19]/95 lg:flex"
      >
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-800/80 px-5">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 shadow-[0_0_20px_rgba(16,185,129,0.35)]">
              <Zap className="h-5 w-5 text-slate-950" aria-hidden="true" />
            </div>
            <div>
              <span className="font-display block text-lg font-bold leading-none tracking-tight text-white">
                Krikbuzz <span className="text-emerald-400">Live</span>
              </span>
              <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-slate-400">
                Broadcast Centre
              </span>
            </div>
          </Link>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-emerald-500/14 text-emerald-300 border border-emerald-500/25 shadow-[inset_0_0_20px_rgba(16,185,129,0.06)]'
                    : 'text-slate-400 border border-transparent hover:bg-slate-800/60 hover:text-slate-100'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
              {to === '/live' && (
                <span className="ml-auto h-2 w-2 rounded-full bg-emerald-400 live-dot" />
              )}
            </NavLink>
          ))}
        </nav>

        {/* Live Match Mini-Widget */}
        {match?.scoreboard && (
          <div className="mx-3 mb-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <span>Match #{match.cycle}</span>
              <span className="text-emerald-400">Inn {match.innings}</span>
            </div>
            <div className="mt-1.5 flex items-baseline justify-between">
              <span className="font-display text-sm font-semibold text-white">
                {match.scoreboard.battingShortName}
              </span>
              <span className="font-mono text-base font-bold text-white tabular-nums">
                {match.scoreboard.runs}/{match.scoreboard.wickets}
              </span>
            </div>
            <div className="mt-0.5 flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
              <span>{match.scoreboard.overs} ov</span>
              <span>CRR {match.scoreboard.runRate}</span>
            </div>
          </div>
        )}

        {/* User Footer */}
        <div className="border-t border-slate-800/80 p-3">
          {isAuthenticated ? (
            <div className="flex items-center gap-2.5 rounded-xl bg-slate-900/60 p-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500/30 to-emerald-500/30 font-display text-sm font-bold text-white uppercase">
                {user.name.slice(0, 2)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white">{user.name}</p>
                <p className="truncate text-[10px] uppercase tracking-wider text-emerald-400">
                  {user.role}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                title="Sign out"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-300"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <Link
                to="/login"
                className="flex-1 rounded-xl border border-slate-700 py-2 text-center text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                Log in
              </Link>
              <Link
                to="/signup"
                className="flex-1 rounded-xl bg-emerald-500 py-2 text-center text-xs font-semibold text-slate-950 hover:bg-emerald-400"
              >
                Sign up
              </Link>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
        {/* Top Broadcast Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-800/80 bg-[#050a14]/90 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/" className="flex items-center gap-2 lg:hidden">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-400 to-teal-600">
                <Zap className="h-4 w-4 text-slate-950" aria-hidden="true" />
              </div>
              <span className="font-display text-base font-bold text-white">
                Krikbuzz <span className="text-emerald-400">Live</span>
              </span>
            </Link>
            <div className="hidden min-w-0 items-center gap-2.5 lg:flex">
              <span className="truncate font-display text-sm font-semibold text-white">
                {match?.title || 'India vs Australia'}
              </span>
              {match?.venue && (
                <span className="hidden truncate text-xs text-slate-400 xl:inline">
                  • {match.venue}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {lastOverScoredToast && Date.now() - lastOverScoredToast.ts < 8000 && (
              <div
                role="status"
                aria-live="polite"
                className="hidden items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/12 px-3 py-1 text-[11px] font-medium text-amber-200 md:flex"
              >
                <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                Over {lastOverScoredToast.over} scored: {lastOverScoredToast.actualRuns} runs (
                {lastOverScoredToast.actualBucket})
              </div>
            )}
            <ConnectionBadge compact />
            {isAdmin && (
              <Link
                to="/admin"
                className="rounded-full border border-sky-500/35 bg-sky-500/12 px-2.5 py-1 text-[11px] font-semibold text-sky-300 lg:hidden"
              >
                Admin
              </Link>
            )}
            {!isAuthenticated ? (
              <Link
                to="/login"
                className="rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 lg:hidden"
              >
                Sign in
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                className="rounded-lg border border-slate-800 p-1.5 text-slate-400 lg:hidden"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6 lg:py-6">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed right-0 bottom-0 left-0 z-40 flex items-center justify-around border-t border-slate-800/90 bg-[#070d19]/95 px-2 py-2 backdrop-blur-xl lg:hidden"
      >
        {mobileItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[10px] font-medium transition ${
                isActive ? 'bg-emerald-500/14 text-emerald-300' : 'text-slate-400 hover:text-slate-200'
              }`
            }
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
