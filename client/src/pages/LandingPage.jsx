import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  MessageSquare,
  Radio,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ConnectionBadge } from '../components/ConnectionBadge.jsx';
import {
  BROADCAST_EASE,
  ScoreboardSkeleton,
  StaggerGroup,
  StaggerItem,
} from '../components/MotionPrimitives.jsx';
import { ScoreboardCard } from '../components/ScoreboardCard.jsx';
import { ErrorBanner } from '../components/UI.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';

const FEATURES = [
  {
    index: '01',
    icon: Radio,
    title: 'Native WebSocket Streaming',
    description:
      'Every delivery persists to MongoDB with an atomic monotonic sequence before fanning out over native ws with gapless reconnect replay.',
    accent: 'text-[#c6ff00] border-[#c6ff00]/25 bg-[#c6ff00]/10',
  },
  {
    index: '02',
    icon: Target,
    title: 'Next-Over Predictions',
    description:
      'Lock 0-5, 6-10, or 11+ buckets before the opening ball of an over. Unique MongoDB indexes prevent duplicates and auto-score every over.',
    accent: 'text-[#00e5ff] border-[#00e5ff]/25 bg-[#00e5ff]/10',
  },
  {
    index: '03',
    icon: Sparkles,
    title: 'Grounded Gemini AI',
    description:
      'Asynchronous ball-by-ball commentary, chat moderation (HTTP 422), and Ask the Match answers built strictly from verified DB stats.',
    accent: 'text-[#c6ff00] border-[#c6ff00]/25 bg-[#c6ff00]/10',
  },
  {
    index: '04',
    icon: MessageSquare,
    title: 'Rate-Limited Fan Chat',
    description:
      'Real-time match chat moderated before storage, protected by a 5 messages / 10 seconds sliding-window rate limiter.',
    accent: 'text-[#ffb800] border-[#ffb800]/25 bg-[#ffb800]/10',
  },
];

export default function LandingPage() {
  const { match, lastSeq, lastScoreFlashAt, apiError, refreshMatch } = useMatchSocket();
  const { isAuthenticated } = useAuth();

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#050506] text-zinc-100">
      {/* Restrained stadium grid ambience behind hero */}
      <div
        aria-hidden="true"
        className="broadcast-grid pointer-events-none absolute inset-x-0 top-0 h-[620px] [mask-image:linear-gradient(to_bottom,black,transparent)] opacity-60"
      />

      {/* Top Glass Header */}
      <header className="glass-chrome sticky top-0 z-30 border-b border-white/[0.07]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" className="group flex shrink-0 items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#c6ff00] text-[#050506] shadow-[0_0_22px_rgba(198,255,0,0.3)] transition-transform group-hover:scale-105">
              <Zap className="h-5 w-5 fill-[#050506]" aria-hidden="true" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-white">
              KRIKBUZZ<span className="text-[#c6ff00]">.</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-6 text-xs font-medium text-zinc-400 md:flex">
            <Link to="/live" className="transition hover:text-white">
              Live Match
            </Link>
            <Link to="/predictions" className="transition hover:text-white">
              Predictions
            </Link>
            <Link to="/leaderboard" className="transition hover:text-white">
              Leaderboard
            </Link>
            <Link to="/ask" className="transition hover:text-white">
              Ask Match AI
            </Link>
          </nav>

          <div className="flex shrink-0 items-center gap-2.5">
            <ConnectionBadge compact />
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="rounded-lg bg-[#c6ff00] px-4 py-2 text-xs font-bold text-[#050506] transition hover:bg-[#d5ff38]"
              >
                Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden rounded-lg border border-white/12 bg-white/[0.03] px-3.5 py-2 text-xs font-semibold text-zinc-200 transition hover:border-white/25 hover:bg-white/[0.07] sm:inline-flex"
                >
                  Log in
                </Link>
                <Link
                  to="/signup"
                  className="rounded-lg bg-[#c6ff00] px-3.5 py-2 text-xs font-bold text-[#050506] transition hover:bg-[#d5ff38]"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative mx-auto max-w-7xl px-4 pt-12 pb-16 sm:px-6 lg:pt-20 lg:pb-20">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Copy */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: BROADCAST_EASE }}
            className="space-y-6 lg:col-span-5"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-[#c6ff00]/30 bg-[#c6ff00]/[0.08] px-3 py-1 font-mono text-[10px] font-bold tracking-[0.14em] text-[#d6ff4d] uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-[#c6ff00] live-dot" />
              Always-Live Broadcast Demo
            </div>

            <h1 className="font-score text-5xl leading-[0.94] font-extrabold tracking-tight text-white uppercase sm:text-6xl lg:text-[4.5rem]">
              Every Ball.
              <br />
              <span className="text-[#c6ff00]">Live.</span>{' '}
              <span className="text-zinc-300">Zero</span>
              <br />
              Missed Frames.
            </h1>

            <p className="max-w-lg text-sm leading-relaxed text-zinc-400 sm:text-[15px]">
              A broadcast-grade real-time cricket platform built on native WebSockets, atomic MongoDB
              sequence replay, locked next-over predictions, AI-moderated chat, and strictly grounded
              Gemini commentary.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to="/live"
                className="group inline-flex items-center gap-2 rounded-lg bg-[#c6ff00] px-5 py-3 text-xs font-bold tracking-wider text-[#050506] uppercase shadow-[0_0_28px_rgba(198,255,0,0.28)] transition hover:bg-[#d5ff38]"
              >
                <Radio className="h-4 w-4" aria-hidden="true" />
                Enter Live Studio
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
              <Link
                to={isAuthenticated ? '/predictions' : '/signup'}
                className="inline-flex items-center gap-2 rounded-lg border border-white/14 bg-white/[0.03] px-5 py-3 text-xs font-bold tracking-wider text-white uppercase transition hover:border-[#00e5ff]/40 hover:bg-white/[0.06]"
              >
                <Trophy className="h-4 w-4 text-[#ffb800]" aria-hidden="true" />
                {isAuthenticated ? 'Make Predictions' : 'Create Fan Account'}
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/[0.08] pt-5 font-mono text-[11px] text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#c6ff00]" aria-hidden="true" />
                JWT + bcrypt RBAC
              </span>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Activity className="h-3.5 w-3.5 text-[#00e5ff]" aria-hidden="true" />
                Seq #{lastSeq}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[#ffb800]" aria-hidden="true" />
                Gemini Grounded
              </span>
            </div>
          </motion.div>

          {/* Right Live Scoreboard Stage */}
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.08, ease: BROADCAST_EASE }}
            className="lg:col-span-7"
          >
            {match ? (
              <div className="space-y-2.5">
                <ScoreboardCard match={match} lastScoreFlashAt={lastScoreFlashAt} />
                <div className="flex flex-wrap items-center justify-between gap-2 px-1 font-mono text-[10px] text-zinc-500">
                  <span>
                    STREAM <code className="text-[#c6ff00]">/ws?matchId=demo</code>
                  </span>
                  <Link
                    to="/live"
                    className="inline-flex items-center gap-1 text-zinc-400 transition hover:text-[#c6ff00]"
                  >
                    Open full broadcast centre
                    <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ) : apiError ? (
              <div className="glass-panel rounded-xl border border-white/10 p-6">
                <ErrorBanner message={apiError} onRetry={refreshMatch} />
              </div>
            ) : (
              <ScoreboardSkeleton />
            )}
          </motion.div>
        </div>
      </section>

      {/* Feature Matrix */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div>
            <p className="font-mono text-[10px] font-bold tracking-[0.16em] text-[#c6ff00] uppercase">
              Platform Architecture
            </p>
            <h2 className="font-display mt-1 text-2xl font-bold tracking-tight text-white">
              Engineered for sub-second live cricket
            </h2>
          </div>
          <span className="font-mono text-[11px] text-zinc-500">
            React • Tailwind • Express • MongoDB • Native WS • Gemini
          </span>
        </div>

        <StaggerGroup className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ index, icon: Icon, title, description, accent }) => (
            <StaggerItem key={title}>
              <div className="group glass-panel relative h-full overflow-hidden rounded-xl border border-white/[0.08] p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#c6ff00]/30">
                <div className="flex items-center justify-between">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-lg border ${accent}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-zinc-600 transition-colors group-hover:text-[#c6ff00]">
                    {index}
                  </span>
                </div>
                <h3 className="font-display mt-4 text-[15px] font-semibold text-white">{title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{description}</p>
              </div>
            </StaggerItem>
          ))}
        </StaggerGroup>
      </section>

      {/* Crisp Footer */}
      <footer className="border-t border-white/[0.07] py-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 font-mono text-[11px] text-zinc-500 sm:px-6">
          <span>Krikbuzz Live — Simulated real-time demo match</span>
          <div className="flex items-center gap-4">
            <Link to="/live" className="hover:text-[#c6ff00]">
              Live
            </Link>
            <Link to="/predictions" className="hover:text-[#c6ff00]">
              Predictions
            </Link>
            <Link to="/leaderboard" className="hover:text-[#c6ff00]">
              Leaderboard
            </Link>
            <Link to="/chat" className="hover:text-[#c6ff00]">
              Chat
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
