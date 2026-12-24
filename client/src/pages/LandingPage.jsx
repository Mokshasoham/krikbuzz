import {
  Activity,
  ArrowRight,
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
import { ScoreboardCard } from '../components/ScoreboardCard.jsx';
import { ErrorBanner } from '../components/UI.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';

const FEATURES = [
  {
    icon: Radio,
    title: 'Native WebSocket Streaming',
    description:
      'Every ball persists to MongoDB with an atomic increasing sequence before broadcasting over native ws with gapless reconnect replay.',
  },
  {
    icon: Target,
    title: 'Next-Over Predictions',
    description:
      'Lock 0-5, 6-10, or 11+ run buckets before the first ball of each over. Unique indexes prevent duplicates and score automatically.',
  },
  {
    icon: Sparkles,
    title: 'Grounded Gemini AI',
    description:
      'Async ball-by-ball commentary, chat toxicity moderation (HTTP 422), and Ask the Match answers built strictly from verified DB stats.',
  },
  {
    icon: MessageSquare,
    title: 'Rate-Limited Live Chat',
    description:
      'Real-time fan reactions with 5 msgs / 10s sliding window throttling and instant broadcast to every connected viewer.',
  },
];

export default function LandingPage() {
  const { match, lastSeq, lastScoreFlashAt, apiError, refreshMatch } = useMatchSocket();
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-[#050a14] text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/70 bg-[#050a14]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 shadow-[0_0_20px_rgba(16,185,129,0.35)]">
              <Zap className="h-5 w-5 text-slate-950" aria-hidden="true" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-white">
              Krikbuzz <span className="text-emerald-400">Live</span>
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <ConnectionBadge compact />
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
              >
                Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 sm:inline-flex"
                >
                  Log in
                </Link>
                <Link
                  to="/signup"
                  className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 pt-12 pb-16 sm:px-6 lg:pt-20">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold text-emerald-300">
              <Activity className="h-3.5 w-3.5" aria-hidden="true" />
              Always-Live Demo Match • Sub-Second WebSocket Fan-Out
            </div>

            <h1 className="font-display text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
              Every Ball. Live.{' '}
              <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-sky-400 bg-clip-text text-transparent">
                Zero Missed Frames.
              </span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-300">
              Experience broadcast-grade real-time cricket powered by native WebSockets, atomic
              MongoDB sequence replay, live next-over predictions, moderated fan chat, and strictly
              grounded Gemini AI commentary.
            </p>

            <div className="flex flex-wrap gap-3">
              <Link
                to="/live"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-semibold text-slate-950 shadow-[0_0_28px_rgba(16,185,129,0.3)] transition hover:bg-emerald-400"
              >
                <Radio className="h-4 w-4" aria-hidden="true" />
                Enter Live Match Centre
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to={isAuthenticated ? '/predictions' : '/signup'}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-6 py-3 text-sm font-semibold text-white transition hover:border-slate-500 hover:bg-slate-800"
              >
                <Trophy className="h-4 w-4 text-amber-400" aria-hidden="true" />
                {isAuthenticated ? 'Make Predictions' : 'Create Free Fan Account'}
              </Link>
            </div>

            <div className="flex flex-wrap gap-6 pt-2 text-xs text-slate-400">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>JWT + bcrypt RBAC</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Activity className="h-4 w-4 text-sky-400" aria-hidden="true" />
                <span className="font-mono tabular-nums">Latest Seq #{lastSeq}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <span>Gemini AI Grounded</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            {match ? (
              <div className="space-y-3">
                <ScoreboardCard match={match} lastScoreFlashAt={lastScoreFlashAt} />
                <p className="text-center text-xs text-slate-500">
                  Simulated live demo feed streaming from{' '}
                  <code className="text-emerald-400">/ws?matchId=demo</code>
                </p>
              </div>
            ) : apiError ? (
              <div className="rounded-2xl border border-slate-800 bg-[#0b1220]/80 p-6">
                <ErrorBanner message={apiError} onRetry={refreshMatch} />
              </div>
            ) : (
              <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-800 bg-[#0b1220]/80 text-sm text-slate-400">
                Connecting to live match simulator...
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="rounded-2xl border border-slate-800/80 bg-[#0b1220]/80 p-5 transition hover:border-emerald-500/30"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/12 text-emerald-400">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-4 font-display text-base font-semibold text-white">{title}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{description}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
