import { AnimatePresence, motion } from 'framer-motion';
import {
  LayoutDashboard,
  LogOut,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  User,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';
import { ConnectionBadge } from './ConnectionBadge.jsx';
import { BROADCAST_EASE, SPRING_SNAPPY } from './MotionPrimitives.jsx';
import { TeamLogo } from './TeamLogo.jsx';

const BASE_NAV = [
  { to: '/live', label: 'Demo Match', icon: Radio, liveDot: true },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/predictions', label: 'Predict', icon: Target },
  { to: '/leaderboard', label: 'Ranks', icon: Trophy },
  { to: '/chat', label: 'Chat', icon: MessageSquare },
  { to: '/ask', label: 'Ask', icon: Sparkles },
];

const MOBILE_NAV = [
  { to: '/live', label: 'Demo', icon: Radio },
  { to: '/predictions', label: 'Predict', icon: Target },
  { to: '/leaderboard', label: 'Ranks', icon: Trophy },
  { to: '/chat', label: 'Chat', icon: MessageSquare },
  { to: '/ask', label: 'Ask', icon: Sparkles },
];

const SIDEBAR_STORAGE_KEY = 'krikbuzz_sidebar_open';

function readInitialSidebarState() {
  try {
    const raw = localStorage.getItem(SIDEBAR_STORAGE_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function Layout({ children }) {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { match, lastOverScoredToast } = useMatchSocket();
  const navigate = useNavigate();
  const location = useLocation();

  const [desktopOpen, setDesktopOpen] = useState(readInitialSidebarState);
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = isAdmin
    ? [...BASE_NAV, { to: '/admin', label: 'Admin', icon: ShieldCheck, accent: 'sky' }]
    : BASE_NAV;

  const isNavActive = (to) => {
    if (to === '/live' && location.pathname.startsWith('/match/')) return true;
    return location.pathname === to;
  };

  const toggleDesktopSidebar = () => {
    setDesktopOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  // Close mobile drawer on route change or Escape key
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/login');
  };

  const showToast = lastOverScoredToast && Date.now() - lastOverScoredToast.ts < 8500;

  const renderSidebarBody = ({ onClose, isMobile = false }) => (
    <div className="flex h-full w-[212px] flex-col">
      {/* Minimal Brand + Slide Close Button */}
      <div className="flex items-center justify-between px-3.5 pt-3.5 pb-3">
        <Link
          to="/"
          onClick={isMobile ? onClose : undefined}
          className="group flex items-center gap-2"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#B51A2B] text-white transition-colors group-hover:bg-[#991524]">
            <Zap className="h-4 w-4 fill-white" aria-hidden="true" />
          </div>
          <span className="font-display text-[15px] font-bold tracking-tight text-white">
            Krikbuzz
          </span>
        </Link>

        <button
          type="button"
          onClick={onClose}
          aria-label={isMobile ? 'Close navigation menu' : 'Collapse sidebar'}
          title={isMobile ? 'Close menu' : 'Close sidebar'}
          className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400 transition hover:bg-[#384358] hover:text-white"
        >
          {isMobile ? (
            <X className="h-4 w-4" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Minimal Rounded Nav Pills */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-2">
        {navItems.map(({ to, label, icon: Icon, liveDot, accent }) => {
          const active = isNavActive(to);
          return (
            <NavLink
              key={to}
              to={to}
              onClick={isMobile ? onClose : undefined}
              className={`relative flex items-center gap-2.5 rounded-full px-3 py-2 text-[13px] font-medium transition-colors ${
                active
                  ? accent === 'sky'
                    ? 'text-[#FFA586]'
                    : 'text-white'
                  : 'text-slate-400 hover:bg-[#384358]/55 hover:text-slate-100'
              }`}
            >
              {active && (
                <motion.span
                  layoutId={isMobile ? 'mobile-drawer-active' : 'desktop-nav-active'}
                  transition={SPRING_SNAPPY}
                  className={`absolute inset-0 rounded-full border ${
                    accent === 'sky'
                      ? 'border-[#384358] bg-[#384358]/60'
                      : 'border-[#FFA586]/40 bg-[#FFA586]/12'
                  }`}
                />
              )}
              <Icon
                className={`relative z-10 h-4 w-4 shrink-0 ${
                  active
                    ? accent === 'sky'
                      ? 'text-[#FFA586]'
                      : 'text-[#FFA586]'
                    : 'text-slate-500'
                }`}
                aria-hidden="true"
              />
              <span className="relative z-10 truncate">{label}</span>
              {liveDot && (
                <span className="relative z-10 ml-auto h-1.5 w-1.5 rounded-full bg-[#B51A2B] live-dot" />
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Compact Demo Match Score Pill */}
      {match?.scoreboard && (
        <Link
          to="/live"
          onClick={isMobile ? onClose : undefined}
          title="Open Demo Match simulator"
          className="mx-2.5 mb-2.5 block rounded-2xl border border-[#384358] bg-[#1B2438] px-2.5 py-2 transition hover:border-[#FFA586]/45"
        >
          <span className="mb-1 block font-mono text-[9px] font-bold tracking-wider text-[#FFA586] uppercase">
            Demo Match
          </span>
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <TeamLogo code={match.scoreboard.battingShortName} size="xs" />
              <div className="min-w-0 leading-tight">
                <span className="font-display block text-xs font-bold text-white">
                  {match.scoreboard.battingShortName}
                </span>
                <span className="font-mono text-[9px] text-slate-400 tabular-nums">
                  {match.scoreboard.overs} ov
                </span>
              </div>
            </div>
            <span className="font-score text-xl font-bold leading-none text-white tabular-nums">
              {match.scoreboard.runs}
              <span className="text-slate-500">/</span>
              {match.scoreboard.wickets}
            </span>
          </div>
        </Link>
      )}

      {/* Compact User Footer */}
      <div className="border-t border-[#384358]/85 p-2.5">
        {isAuthenticated ? (
          <div className="flex items-center gap-2 rounded-full border border-[#384358] bg-[#1B2438] py-1.5 pr-1.5 pl-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#384358] font-display text-[10px] font-bold text-white uppercase">
              {user.name.slice(0, 2)}
            </div>
            <span className="min-w-0 flex-1 truncate text-xs font-semibold text-white">
              {user.name}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              title="Sign out"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-[#541A2E]/75 hover:text-[#FFA586]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <Link
            to="/login"
            onClick={isMobile ? onClose : undefined}
            className="block rounded-full bg-[#B51A2B] py-2 text-center text-xs font-semibold text-white transition hover:bg-[#991524]"
          >
            Sign in
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#161E2F] text-slate-100">
      {/* Desktop Minimal Floating Sliding Sidebar */}
      <div className="sticky top-0 hidden h-screen shrink-0 lg:block">
        <motion.aside
          aria-label="Primary navigation"
          aria-hidden={!desktopOpen}
          initial={false}
          animate={{
            width: desktopOpen ? 224 : 0,
            opacity: desktopOpen ? 1 : 0,
          }}
          transition={{ duration: 0.28, ease: BROADCAST_EASE }}
          style={{ pointerEvents: desktopOpen ? 'auto' : 'none' }}
          className="h-full overflow-hidden"
        >
          <motion.div
            initial={false}
            animate={{ x: desktopOpen ? 0 : -24 }}
            transition={{ duration: 0.28, ease: BROADCAST_EASE }}
            className="py-3 pl-3 h-full"
          >
            <div className="h-full overflow-hidden rounded-2xl border border-[#384358]/85 bg-[#242F49]/95 shadow-lg shadow-black/25 backdrop-blur-md">
              {renderSidebarBody({ onClose: toggleDesktopSidebar, isMobile: false })}
            </div>
          </motion.div>
        </motion.aside>
      </div>

      {/* Mobile / Tablet Slide-Over Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ x: '-105%' }}
              animate={{ x: 0 }}
              exit={{ x: '-105%' }}
              transition={{ duration: 0.28, ease: BROADCAST_EASE }}
              className="absolute top-3 bottom-3 left-3 overflow-hidden rounded-2xl border border-[#384358] bg-[#242F49] shadow-2xl shadow-black/50"
            >
              {renderSidebarBody({ onClose: () => setMobileOpen(false), isMobile: true })}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col pb-24 lg:pb-0">
        {/* Floating Rounded Minimal Topbar */}
        <div className="sticky top-0 z-30 px-3 pt-3 sm:px-5">
          <header className="mx-auto flex h-13 max-w-[1440px] items-center justify-between gap-3 rounded-full border border-[#384358]/85 bg-[#242F49]/95 px-2.5 shadow-lg shadow-black/25 backdrop-blur-md sm:px-3.5">
            <div className="flex min-w-0 items-center gap-2">
              {/* Desktop sidebar toggle (visible when closed) */}
              <AnimatePresence initial={false}>
                {!desktopOpen && (
                  <motion.button
                    key="desktop-open-btn"
                    type="button"
                    initial={{ opacity: 0, scale: 0.85, width: 0 }}
                    animate={{ opacity: 1, scale: 1, width: 32 }}
                    exit={{ opacity: 0, scale: 0.85, width: 0 }}
                    transition={{ duration: 0.2, ease: BROADCAST_EASE }}
                    onClick={toggleDesktopSidebar}
                    aria-label="Open sidebar"
                    title="Open sidebar"
                    className="hidden h-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#384358] bg-[#384358]/55 text-slate-200 transition hover:bg-[#384358] hover:text-white lg:flex"
                  >
                    <PanelLeftOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </motion.button>
                )}
              </AnimatePresence>

              {/* Mobile drawer toggle */}
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#384358] bg-[#1B2438] text-slate-200 transition hover:bg-[#384358] lg:hidden"
              >
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              </button>

              <Link to="/" className="flex shrink-0 items-center gap-2 lg:hidden">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#B51A2B] text-white">
                  <Zap className="h-3.5 w-3.5 fill-white" aria-hidden="true" />
                </div>
                <span className="font-display text-sm font-bold tracking-tight text-white">
                  Krikbuzz
                </span>
              </Link>

              <div className="hidden min-w-0 items-center gap-2 lg:flex">
                {!desktopOpen && (
                  <Link
                    to="/"
                    className="mr-1 flex shrink-0 items-center gap-1.5 border-r border-[#384358] pr-2.5"
                  >
                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#B51A2B] text-white">
                      <Zap className="h-3 w-3 fill-white" aria-hidden="true" />
                    </div>
                    <span className="font-display text-xs font-bold text-white">Krikbuzz</span>
                  </Link>
                )}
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
                  <span className="hidden truncate border-l border-[#384358] pl-2 text-[11px] text-slate-400 xl:inline">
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
                    className="hidden items-center gap-1.5 rounded-full border border-[#FFA586]/35 bg-[#541A2E]/60 px-3 py-1 text-[11px] font-medium text-[#FFA586] md:flex"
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
                  className="rounded-full border border-[#384358] bg-[#384358]/60 px-2.5 py-1 text-[10px] font-bold tracking-wider text-[#FFA586] uppercase lg:hidden"
                >
                  Admin
                </Link>
              )}

              {isAuthenticated ? (
                <>
                  <Link
                    to="/dashboard"
                    aria-label="Dashboard"
                    className="rounded-full border border-[#384358] bg-[#1B2438] p-1.5 text-slate-300 lg:hidden"
                  >
                    <User className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    aria-label="Sign out"
                    className="rounded-full border border-[#384358] bg-[#1B2438] p-1.5 text-slate-400 lg:hidden"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                  </button>
                </>
              ) : (
                <Link
                  to="/login"
                  className="rounded-full bg-[#B51A2B] px-3.5 py-1.5 text-[11px] font-semibold text-white lg:hidden"
                >
                  Sign in
                </Link>
              )}
            </div>
          </header>
        </div>

        <main className="mx-auto w-full max-w-[1460px] flex-1 px-4 py-5 sm:px-5 lg:py-6">
          {children}
        </main>
      </div>

      {/* Floating Rounded Mobile Bottom Dock */}
      <nav
        aria-label="Mobile navigation"
        className="fixed right-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 z-40 rounded-full border border-[#384358]/85 bg-[#242F49]/95 px-2 py-1.5 shadow-xl shadow-black/40 backdrop-blur-md lg:hidden"
      >
        <div className="grid grid-cols-5 gap-1">
          {MOBILE_NAV.map(({ to, label, icon: Icon }) => {
            const active = isNavActive(to);
            return (
              <NavLink
                key={to}
                to={to}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-full py-1.5 text-[10px] font-semibold transition-colors ${
                  active ? 'text-[#FFA586]' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-active"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-full border border-[#FFA586]/40 bg-[#FFA586]/12"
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
