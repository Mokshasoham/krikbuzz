import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronRight,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Radio,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  User,
  Zap,
} from 'lucide-react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';
import { ConnectionBadge } from './ConnectionBadge.jsx';
import { BROADCAST_EASE, SPRING_SNAPPY } from './MotionPrimitives.jsx';
import { TeamLogo } from './TeamLogo.jsx';

const BASE_NAV = [
  { to: '/live', label: 'Live Match', icon: Radio, liveDot: true },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/predictions', label: 'Predictions', icon: Target },
  { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { to: '/chat', label: 'Fan Chat', icon: MessageSquare },
  { to: '/ask', label: 'Ask Match', icon: Sparkles },
];

const MOBILE_NAV = [
  { to: '/live', label: 'Live', icon: Radio },
  { to: '/predictions', label: 'Predict', icon: Target },
  { to: '/leaderboard', label: 'Ranks', icon: Trophy },
  { to: '/chat', label: 'Chat', icon: MessageSquare },
  { to: '/ask', label: 'Ask', icon: Sparkles },
];

export function Layout({ children }) {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { match, lastOverScoredToast } = useMatchSocket();
  const navigate = useNavigate();
  const location = useLocation();

  const navItems = isAdmin
    ? [...BASE_NAV, { to: '/admin', label: 'Admin Console', icon: ShieldCheck, accent: 'sky' }]
    : BASE_NAV;

  const isNavActive = (to) => {
    if (to === '/live' && location.pathname.startsWith('/match/')) return true;
    return location.pathname === to;
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const showToast = lastOverScoredToast && Date.now() - lastOverScoredToast.ts < 8500;

  return (
    <div className="flex min-h-screen bg-[#0c0f14] text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        aria-label="Primary navigation"
        className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r border-slate-800/90 bg-[#0f131b] lg:flex"
      >
        <div className="flex h-16 items-center border-b border-slate-800/90 px-5">
          <Link to="/" className="group flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white transition-colors group-hover:bg-emerald-500">
              <Zap className="h-5 w-5 fill-white" aria-hidden="true" />
            </div>
            <div className="leading-none">
              <span className="font-display block text-[17px] font-bold tracking-tight text-white">
                Krikbuzz <span className="text-emerald-400">Live</span>
              </span>
              <span className="mt-0.5 block font-mono text-[9px] font-semibold tracking-[0.16em] text-slate-500 uppercase">
                Match Centre
              </span>
            </div>
          </Link>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
          <p className="mb-2 px-3 font-mono text-[10px] font-semibold tracking-[0.14em] text-slate-500 uppercase">
            Menu
          </p>
          {navItems.map(({ to, label, icon: Icon, liveDot, accent }) => {
            const active = isNavActive(to);
            return (
              <NavLink
                key={to}
                to={to}
                className={`relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-colors ${
                  active
                    ? accent === 'sky'
                      ? 'text-sky-300'
                      : 'text-white'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="desktop-nav-active"
                    transition={SPRING_SNAPPY}
                    className={`absolute inset-0 rounded-lg border ${
                      accent === 'sky'
                        ? 'border-sky-500/25 bg-sky-500/10'
                        : 'border-emerald-500/25 bg-emerald-500/10'
                    }`}
                  />
                )}
                {active && (
                  <motion.span
                    layoutId="desktop-nav-bar"
                    transition={SPRING_SNAPPY}
                    className={`absolute top-2 bottom-2 left-0 w-[3px] rounded-r-full ${
                      accent === 'sky' ? 'bg-sky-400' : 'bg-emerald-500'
                    }`}
                  />
                )}
                <Icon
                  className={`relative z-10 h-4 w-4 shrink-0 ${
                    active
                      ? accent === 'sky'
                        ? 'text-sky-400'
                        : 'text-emerald-400'
                      : 'text-slate-500'
                  }`}
                  aria-hidden="true"
                />
                <span className="relative z-10">{label}</span>
                {liveDot && (
                  <span className="relative z-10 ml-auto h-1.5 w-1.5 rounded-full bg-emerald-500 live-dot" />
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Live Match Mini-Scorecard */}
        {match?.scoreboard && (
          <Link
            to="/live"
            className="group mx-3 mb-3 block rounded-xl border border-slate-800 bg-[#141923] p-3 transition hover:border-slate-700"
          >
            <div className="flex items-center justify-between font-mono text-[9px] font-semibold tracking-[0.12em] uppercase">
              <span className="flex items-center gap-1.5 text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 live-dot" />
                Inn {match.innings} • Match #{match.cycle}
              </span>
              <ChevronRight className="h-3 w-3 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-400" />
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TeamLogo code={match.scoreboard.battingShortName} size="xs" />
                <span className="font-display text-sm font-bold text-white">
                  {match.scoreboard.battingShortName}
                </span>
              </div>
              <span className="font-score text-2xl font-bold leading-none text-white tabular-nums">
                {match.scoreboard.runs}
                <span className="text-slate-500">/</span>
                {match.scoreboard.wickets}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-slate-400 tabular-nums">
              <span>{match.scoreboard.overs} ov</span>
              <span className="text-slate-300">CRR {Number(match.scoreboard.runRate || 0).toFixed(2)}</span>
            </div>
          </Link>
        )}

        {/* User Account Footer */}
        <div className="border-t border-slate-800/90 p-3">
          {isAuthenticated ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-slate-800 bg-[#141923] p-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 font-display text-xs font-bold text-white uppercase">
                {user.name.slice(0, 2)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white">{user.name}</p>
                <p
                  className={`truncate font-mono text-[9px] font-semibold tracking-[0.12em] uppercase ${
                    isAdmin ? 'text-sky-400' : 'text-emerald-400'
                  }`}
                >
                  {user.role}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                title="Sign out"
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-500/15 hover:text-red-400"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Link
                to="/login"
                className="rounded-lg border border-slate-700 bg-slate-800/60 py-2 text-center text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
              >
                Log in
              </Link>
              <Link
                to="/signup"
                className="rounded-lg bg-emerald-600 py-2 text-center text-xs font-semibold text-white transition hover:bg-emerald-500"
              >
                Sign up
              </Link>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col pb-24 lg:pb-0">
        {/* Floating Rounded Minimal Topbar */}
        <div className="sticky top-0 z-30 px-3 pt-3 sm:px-6">
          <header className="mx-auto flex h-13 max-w-[1420px] items-center justify-between gap-3 rounded-full border border-slate-800/90 bg-[#11161f]/95 px-3 shadow-lg shadow-black/25 backdrop-blur-md sm:px-4">
            <div className="flex min-w-0 items-center gap-2.5 pl-0.5">
              <Link to="/" className="flex shrink-0 items-center gap-2 lg:hidden">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-white">
                  <Zap className="h-4 w-4 fill-white" aria-hidden="true" />
                </div>
                <span className="font-display text-sm font-bold tracking-tight text-white">
                  Krikbuzz
                </span>
              </Link>

              <div className="hidden min-w-0 items-center gap-2 lg:flex">
                {match?.teams?.teamA && (
                  <div className="flex items-center -space-x-1">
                    <TeamLogo code={match.teams.teamA.shortName} size="xs" />
                    <TeamLogo code={match.teams.teamB.shortName} size="xs" />
                  </div>
                )}
                <span className="font-display truncate text-[13px] font-semibold tracking-tight text-white">
                  {match?.title || 'India vs Australia'}
                </span>
                {match?.venue && (
                  <span className="hidden truncate border-l border-slate-700/80 pl-2 text-[11px] text-slate-400 xl:inline">
                    {match.venue}
                  </span>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <AnimatePresence>
                {showToast && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.2, ease: BROADCAST_EASE }}
                    role="status"
                    aria-live="polite"
                    className="hidden items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-medium text-amber-300 md:flex"
                  >
                    <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      Over {lastOverScoredToast.over}: {lastOverScoredToast.actualRuns}r (
                      {lastOverScoredToast.actualBucket})
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>

              <ConnectionBadge compact />

              {isAdmin && (
                <Link
                  to="/admin"
                  className="rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-[10px] font-bold tracking-wider text-sky-400 uppercase lg:hidden"
                >
                  Admin
                </Link>
              )}

              {isAuthenticated ? (
                <>
                  <Link
                    to="/dashboard"
                    aria-label="Dashboard"
                    className="rounded-full border border-slate-800 bg-slate-900 p-1.5 text-slate-300 lg:hidden"
                  >
                    <User className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    aria-label="Sign out"
                    className="rounded-full border border-slate-800 bg-slate-900 p-1.5 text-slate-400 lg:hidden"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                  </button>
                </>
              ) : (
                <Link
                  to="/login"
                  className="rounded-full bg-emerald-600 px-3.5 py-1.5 text-[11px] font-semibold text-white lg:hidden"
                >
                  Sign in
                </Link>
              )}
            </div>
          </header>
        </div>

        <main className="mx-auto w-full max-w-[1460px] flex-1 px-4 py-5 sm:px-6 lg:py-6">
          {children}
        </main>
      </div>

      {/* Floating Rounded Mobile Bottom Dock */}
      <nav
        aria-label="Mobile navigation"
        className="fixed right-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 z-40 rounded-full border border-slate-800/90 bg-[#11161f]/95 px-2 py-1.5 shadow-xl shadow-black/40 backdrop-blur-md lg:hidden"
      >
        <div className="grid grid-cols-5 gap-1">
          {MOBILE_NAV.map(({ to, label, icon: Icon }) => {
            const active = isNavActive(to);
            return (
              <NavLink
                key={to}
                to={to}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-full py-1.5 text-[10px] font-semibold transition-colors ${
                  active ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-active"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-full border border-emerald-500/25 bg-emerald-500/12"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4" aria-hidden="true" />
                <span className="relative z-10">{label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
