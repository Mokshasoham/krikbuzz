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

const BASE_NAV = [
  { to: '/live', label: 'Live Match', icon: Radio, liveDot: true },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/predictions', label: 'Predictions', icon: Target },
  { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { to: '/chat', label: 'Fan Chat', icon: MessageSquare },
  { to: '/ask', label: 'Ask Match AI', icon: Sparkles },
];

const MOBILE_NAV = [
  { to: '/live', label: 'Live', icon: Radio },
  { to: '/predictions', label: 'Predict', icon: Target },
  { to: '/leaderboard', label: 'Ranks', icon: Trophy },
  { to: '/chat', label: 'Chat', icon: MessageSquare },
  { to: '/ask', label: 'Ask AI', icon: Sparkles },
];

export function Layout({ children }) {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { match, lastOverScoredToast } = useMatchSocket();
  const navigate = useNavigate();
  const location = useLocation();

  const navItems = isAdmin
    ? [...BASE_NAV, { to: '/admin', label: 'Admin Console', icon: ShieldCheck, accent: 'cyan' }]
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
    <div className="flex min-h-screen bg-[#050506] text-zinc-100">
      {/* Desktop Broadcast Rail / Sidebar */}
      <aside
        aria-label="Primary navigation"
        className="glass-chrome sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r border-white/[0.07] lg:flex"
      >
        {/* Brand Header */}
        <div className="flex h-16 items-center border-b border-white/[0.07] px-5">
          <Link to="/" className="group flex items-center gap-2.5">
            <div className="relative flex h-9 w-9 items-center justify-center rounded-lg bg-[#c6ff00] text-[#050506] shadow-[0_0_22px_rgba(198,255,0,0.3)] transition-transform duration-200 group-hover:scale-105">
              <Zap className="h-5 w-5 fill-[#050506]" aria-hidden="true" />
            </div>
            <div className="leading-none">
              <span className="font-display block text-[17px] font-bold tracking-tight text-white">
                KRIKBUZZ<span className="text-[#c6ff00]">.</span>
              </span>
              <span className="mt-0.5 block font-mono text-[9px] font-semibold tracking-[0.2em] text-zinc-500 uppercase">
                Live Studio
              </span>
            </div>
          </Link>
        </div>

        {/* Navigation Links with Shared layoutId Active Pill */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
          <p className="mb-2 px-3 font-mono text-[10px] font-semibold tracking-[0.16em] text-zinc-500 uppercase">
            Broadcast Feed
          </p>
          {navItems.map(({ to, label, icon: Icon, liveDot, accent }) => {
            const active = isNavActive(to);
            return (
              <NavLink
                key={to}
                to={to}
                className={`relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-colors ${
                  active
                    ? accent === 'cyan'
                      ? 'text-[#66f0ff]'
                      : 'text-white'
                    : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="desktop-nav-active"
                    transition={SPRING_SNAPPY}
                    className={`absolute inset-0 rounded-lg border ${
                      accent === 'cyan'
                        ? 'border-[#00e5ff]/30 bg-[#00e5ff]/[0.09]'
                        : 'border-[#c6ff00]/28 bg-[#c6ff00]/[0.09]'
                    }`}
                  />
                )}
                {active && (
                  <motion.span
                    layoutId="desktop-nav-bar"
                    transition={SPRING_SNAPPY}
                    className={`absolute top-2 bottom-2 left-0 w-[3px] rounded-r-full ${
                      accent === 'cyan' ? 'bg-[#00e5ff]' : 'bg-[#c6ff00]'
                    }`}
                  />
                )}
                <Icon
                  className={`relative z-10 h-4 w-4 shrink-0 ${
                    active
                      ? accent === 'cyan'
                        ? 'text-[#00e5ff]'
                        : 'text-[#c6ff00]'
                      : 'text-zinc-500'
                  }`}
                  aria-hidden="true"
                />
                <span className="relative z-10">{label}</span>
                {liveDot && (
                  <span className="relative z-10 ml-auto flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#c6ff00] live-dot" />
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Live Match Mini-Ticker Card */}
        {match?.scoreboard && (
          <Link
            to="/live"
            className="group mx-3 mb-3 block rounded-xl border border-white/[0.08] bg-[#0e1014] p-3 transition hover:border-[#c6ff00]/35"
          >
            <div className="flex items-center justify-between font-mono text-[9px] font-semibold tracking-[0.14em] uppercase">
              <span className="flex items-center gap-1.5 text-[#c6ff00]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#c6ff00] live-dot" />
                Inn {match.innings} • Match #{match.cycle}
              </span>
              <ChevronRight className="h-3 w-3 text-zinc-500 transition-transform group-hover:translate-x-0.5 group-hover:text-[#c6ff00]" />
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="font-display text-sm font-bold text-white">
                {match.scoreboard.battingShortName}
              </span>
              <span className="font-score text-2xl font-bold leading-none text-white tabular-nums">
                {match.scoreboard.runs}
                <span className="text-[#c6ff00]">/</span>
                {match.scoreboard.wickets}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-zinc-400 tabular-nums">
              <span>{match.scoreboard.overs} ov</span>
              <span className="text-[#00e5ff]">CRR {Number(match.scoreboard.runRate || 0).toFixed(2)}</span>
            </div>
          </Link>
        )}

        {/* Account Footer */}
        <div className="border-t border-white/[0.07] p-3">
          {isAuthenticated ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.025] p-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#c6ff00]/30 bg-[#c6ff00]/12 font-display text-xs font-bold text-[#c6ff00] uppercase">
                {user.name.slice(0, 2)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white">{user.name}</p>
                <p
                  className={`truncate font-mono text-[9px] font-semibold tracking-[0.14em] uppercase ${
                    isAdmin ? 'text-[#00e5ff]' : 'text-[#c6ff00]'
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
                className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-[#ff3b5c]/15 hover:text-[#ff7a92]"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Link
                to="/login"
                className="rounded-lg border border-white/12 bg-white/[0.03] py-2 text-center text-xs font-semibold text-zinc-200 transition hover:border-white/25 hover:bg-white/[0.07]"
              >
                Log in
              </Link>
              <Link
                to="/signup"
                className="rounded-lg bg-[#c6ff00] py-2 text-center text-xs font-bold text-[#050506] transition hover:bg-[#d5ff38]"
              >
                Sign up
              </Link>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Stage */}
      <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
        {/* Top Broadcast Bar */}
        <header className="glass-chrome sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-white/[0.07] px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/" className="flex shrink-0 items-center gap-2 lg:hidden">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#c6ff00] text-[#050506]">
                <Zap className="h-4 w-4 fill-[#050506]" aria-hidden="true" />
              </div>
              <span className="font-display text-sm font-bold tracking-tight text-white">
                KRIKBUZZ<span className="text-[#c6ff00]">.</span>
              </span>
            </Link>

            <div className="hidden min-w-0 items-center gap-2.5 lg:flex">
              <span className="font-display truncate text-sm font-semibold tracking-tight text-white">
                {match?.title || 'India vs Australia'}
              </span>
              {match?.venue && (
                <span className="hidden truncate border-l border-white/10 pl-2.5 text-xs text-zinc-500 xl:inline">
                  {match.venue}
                </span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <AnimatePresence>
              {showToast && (
                <motion.div
                  initial={{ opacity: 0, y: -8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: BROADCAST_EASE }}
                  role="status"
                  aria-live="polite"
                  className="hidden items-center gap-1.5 rounded-full border border-[#ffb800]/35 bg-[#ffb800]/10 px-3 py-1 text-[11px] font-medium text-[#ffd466] md:flex"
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
                className="rounded-lg border border-[#00e5ff]/35 bg-[#00e5ff]/10 px-2.5 py-1 text-[10px] font-bold tracking-wider text-[#66f0ff] uppercase lg:hidden"
              >
                Admin
              </Link>
            )}

            {isAuthenticated ? (
              <>
                <Link
                  to="/dashboard"
                  aria-label="Dashboard"
                  className="rounded-lg border border-white/10 bg-white/[0.03] p-1.5 text-zinc-300 lg:hidden"
                >
                  <User className="h-4 w-4" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Sign out"
                  className="rounded-lg border border-white/10 bg-white/[0.03] p-1.5 text-zinc-400 lg:hidden"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="rounded-lg bg-[#c6ff00] px-3 py-1.5 text-[11px] font-bold text-[#050506] lg:hidden"
              >
                Sign in
              </Link>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1460px] flex-1 px-4 py-5 sm:px-6 lg:py-6">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Dock Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="glass-chrome fixed right-0 bottom-0 left-0 z-40 border-t border-white/[0.09] px-1.5 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden"
      >
        <div className="grid grid-cols-5 gap-1">
          {MOBILE_NAV.map(({ to, label, icon: Icon }) => {
            const active = isNavActive(to);
            return (
              <NavLink
                key={to}
                to={to}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[10px] font-semibold transition-colors ${
                  active ? 'text-[#c6ff00]' : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-active"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-lg border border-[#c6ff00]/25 bg-[#c6ff00]/[0.08]"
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
