import { motion } from 'framer-motion';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Crosshair,
  Flame,
  Radio,
  Shield,
  Sparkles,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BallFeed } from '../components/BallFeed.jsx';
import { ConnectionBadge } from '../components/ConnectionBadge.jsx';
import { LeaderboardPanel } from '../components/LeaderboardPanel.jsx';
import {
  BROADCAST_EASE,
  ScoreboardSkeleton,
  StaggerGroup,
  StaggerItem,
} from '../components/MotionPrimitives.jsx';
import { PredictionPanel } from '../components/PredictionPanel.jsx';
import { ScoreboardCard } from '../components/ScoreboardCard.jsx';
import { Card, EmptyState, ErrorBanner, SectionTitle } from '../components/UI.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';
import { apiRequest } from '../lib/api.js';
import { getBallBadgeTone, getBallOverLabel } from '../lib/format.js';

export default function LandingPage() {
  const {
    match,
    currentCycleBalls,
    lastScoreFlashAt,
    apiError,
    refreshMatch,
  } = useMatchSocket();
  const { isAuthenticated } = useAuth();

  const [matchesList, setMatchesList] = useState([]);
  const [fixtureTab, setFixtureTab] = useState('completed'); // completed | upcoming

  useEffect(() => {
    let active = true;
    apiRequest('/api/matches')
      .then((data) => {
        if (active && Array.isArray(data?.matches)) {
          setMatchesList(data.matches);
        }
      })
      .catch(() => {
        // Non-fatal; featured live match continues via socket context
      });
    return () => {
      active = false;
    };
  }, [match?.status, match?.cycle]);

  const upcomingMatches = matchesList.filter((m) => m.status === 'upcoming');
  const completedMatches = matchesList.filter((m) => m.status === 'completed');
  const inn1 = match?.inningsSummary?.[1];
  const inn2 = match?.inningsSummary?.[2];
  const recentBalls = [...currentCycleBalls].reverse().slice(0, 8);
  const topScorer = match?.topScorer;
  const topBowler = match?.topBowler;

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#050506] text-zinc-100">
      {/* Subtle stadium atmosphere behind hero */}
      <div
        aria-hidden="true"
        className="broadcast-grid pointer-events-none absolute inset-x-0 top-0 h-[560px] [mask-image:linear-gradient(to_bottom,black,transparent)] opacity-55"
      />

      {/* 1. Krikbuzz Branding & Navigation */}
      <header className="glass-chrome sticky top-0 z-30 border-b border-white/[0.07]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" className="group flex shrink-0 items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#c6ff00] text-[#050506] shadow-[0_0_22px_rgba(198,255,0,0.3)] transition-transform group-hover:scale-105">
              <Zap className="h-5 w-5 fill-[#050506]" aria-hidden="true" />
            </div>
            <div className="leading-none">
              <span className="font-display block text-lg font-bold tracking-tight text-white">
                KRIKBUZZ<span className="text-[#c6ff00]">.</span>
              </span>
              <span className="mt-0.5 hidden font-mono text-[9px] font-semibold tracking-[0.18em] text-zinc-500 uppercase sm:block">
                Live Cricket
              </span>
            </div>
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
            <Link to="/chat" className="transition hover:text-white">
              Fan Chat
            </Link>
            <Link to="/ask" className="transition hover:text-white">
              Ask Match
            </Link>
          </nav>

          <div className="flex shrink-0 items-center gap-2.5">
            <ConnectionBadge compact showSeq={false} />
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
                  Sign up
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="relative mx-auto max-w-7xl space-y-12 px-4 pt-10 pb-20 sm:px-6 lg:pt-14">
        {/* 2. Featured Live Match Hero & Animated Scoreboard */}
        <section aria-label="Featured live match">
          <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, ease: BROADCAST_EASE }}
              className="space-y-5 lg:col-span-5"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-[#c6ff00]/30 bg-[#c6ff00]/[0.08] px-3 py-1 font-mono text-[10px] font-bold tracking-[0.14em] text-[#d6ff4d] uppercase">
                <span className="h-1.5 w-1.5 rounded-full bg-[#c6ff00] live-dot" />
                {match?.status === 'completed' ? 'Match Completed' : 'Featured Live Match'}
              </div>

              <h1 className="font-score text-5xl leading-[0.94] font-extrabold tracking-tight text-white uppercase sm:text-6xl">
                {match?.teams?.teamA?.name || 'India'}{' '}
                <span className="text-[#c6ff00]">vs</span>{' '}
                {match?.teams?.teamB?.name || 'Australia'}
              </h1>

              <p className="max-w-md text-sm leading-relaxed text-zinc-400 sm:text-[15px]">
                {match?.venue ? `${match.venue} • ` : ''}
                {match?.format || 'T20'} Match Centre. Follow ball-by-ball scores, live
                commentary, player form, fan chat, and over-by-over predictions.
              </p>

              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  to="/live"
                  className="group inline-flex items-center gap-2 rounded-lg bg-[#c6ff00] px-5 py-3 text-xs font-bold tracking-wider text-[#050506] uppercase shadow-[0_0_26px_rgba(198,255,0,0.28)] transition hover:bg-[#d5ff38]"
                >
                  <Radio className="h-4 w-4" aria-hidden="true" />
                  Open Match Centre
                  <ArrowRight
                    className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
                <Link
                  to={isAuthenticated ? '/predictions' : '/signup'}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/14 bg-white/[0.03] px-5 py-3 text-xs font-bold tracking-wider text-white uppercase transition hover:border-[#00e5ff]/40 hover:bg-white/[0.06]"
                >
                  <Trophy className="h-4 w-4 text-[#ffb800]" aria-hidden="true" />
                  {isAuthenticated ? 'Predict Next Over' : 'Join Fan League'}
                </Link>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.48, delay: 0.06, ease: BROADCAST_EASE }}
              className="lg:col-span-7"
            >
              {match ? (
                <ScoreboardCard
                  match={match}
                  lastScoreFlashAt={lastScoreFlashAt}
                  balls={currentCycleBalls}
                />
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

        {/* 3. Current Match Status & Recent Deliveries Strip */}
        {match && (
          <section aria-label="Recent deliveries" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-[#c6ff00]" aria-hidden="true" />
                <h2 className="font-display text-lg font-bold tracking-tight text-white">
                  Recent Deliveries
                </h2>
              </div>
              <Link
                to="/live"
                className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#c6ff00] transition hover:underline"
              >
                Full scorecard & chart
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>

            {recentBalls.length === 0 ? (
              <Card className="p-5">
                <EmptyState
                  icon={Radio}
                  title="Waiting for opening delivery"
                  description="Live ball-by-ball updates will appear here as the match gets underway."
                />
              </Card>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {recentBalls.slice(0, 4).map((ball, idx) => (
                  <Card
                    key={ball.seq}
                    className={`p-3.5 transition hover:border-white/20 ${
                      idx === 0 ? 'border-[#c6ff00]/30 bg-[#c6ff00]/[0.03]' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`flex h-8 min-w-[2.1rem] items-center justify-center rounded-full border px-2 font-mono text-xs font-bold tabular-nums ${getBallBadgeTone(
                          ball
                        )}`}
                      >
                        {ball.badge ?? ball.runs ?? 0}
                      </span>
                      <span className="font-mono text-[10px] font-semibold text-zinc-500 tabular-nums">
                        INN {ball.innings} • {getBallOverLabel(ball)}
                      </span>
                    </div>
                    <p className="mt-2.5 truncate text-xs font-semibold text-white">
                      {ball.bowler} <span className="font-normal text-zinc-500">to</span>{' '}
                      {ball.batter}
                    </p>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-zinc-400">
                      {ball.commentary || 'Live delivery recorded.'}
                    </p>
                  </Card>
                ))}
              </div>
            )}
          </section>
        )}

        {/* 4. Upcoming & Completed Matches (strictly real backend fixtures) */}
        <section aria-label="Match schedule and results" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] font-bold tracking-[0.16em] text-[#00e5ff] uppercase">
                Fixtures & Results
              </p>
              <h2 className="font-display mt-0.5 text-xl font-bold tracking-tight text-white">
                Upcoming & Completed
              </h2>
            </div>

            <div className="flex rounded-lg border border-white/10 bg-[#0a0c10] p-0.5 font-mono text-[11px]">
              <button
                type="button"
                onClick={() => setFixtureTab('completed')}
                className={`rounded-md px-3 py-1.5 font-semibold transition ${
                  fixtureTab === 'completed'
                    ? 'bg-[#c6ff00] text-[#050506]'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Completed ({completedMatches.length + (match?.innings === 2 && inn1 ? 1 : 0)})
              </button>
              <button
                type="button"
                onClick={() => setFixtureTab('upcoming')}
                className={`rounded-md px-3 py-1.5 font-semibold transition ${
                  fixtureTab === 'upcoming'
                    ? 'bg-[#c6ff00] text-[#050506]'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Upcoming ({upcomingMatches.length})
              </button>
            </div>
          </div>

          {fixtureTab === 'completed' ? (
            <div className="grid gap-3 md:grid-cols-2">
              {completedMatches.map((m) => (
                <Link key={m.matchId} to={`/match/${m.matchId}`} className="block">
                  <Card className="h-full p-4 transition hover:border-[#c6ff00]/30">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/[0.04] px-2 py-0.5 font-mono font-bold text-zinc-300 uppercase">
                        <CheckCircle2 className="h-3 w-3 text-[#c6ff00]" aria-hidden="true" />
                        Final • {m.format || 'T20'}
                      </span>
                      <span className="text-zinc-500">{m.venue}</span>
                    </div>
                    <p className="font-display mt-3 text-base font-bold text-white">{m.title}</p>
                    {m.inningsSummary?.[1] && (
                      <div className="mt-2 space-y-1 font-mono text-xs text-zinc-300 tabular-nums">
                        <div className="flex justify-between">
                          <span>{m.inningsSummary[1].battingShortName}</span>
                          <span>
                            {m.inningsSummary[1].runs}/{m.inningsSummary[1].wickets} (
                            {m.inningsSummary[1].overs})
                          </span>
                        </div>
                        {m.inningsSummary[2] && (
                          <div className="flex justify-between">
                            <span>{m.inningsSummary[2].battingShortName}</span>
                            <span>
                              {m.inningsSummary[2].runs}/{m.inningsSummary[2].wickets} (
                              {m.inningsSummary[2].overs})
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                    {m.result && (
                      <p className="mt-2.5 text-xs font-semibold text-[#c6ff00]">{m.result}</p>
                    )}
                  </Card>
                </Link>
              ))}

              {/* Real completed 1st innings card when match is currently in innings 2 */}
              {match?.innings === 2 && inn1 && match.status !== 'completed' && (
                <Link to="/live" className="block">
                  <Card className="h-full border-[#00e5ff]/20 p-4 transition hover:border-[#00e5ff]/45">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#00e5ff]/30 bg-[#00e5ff]/10 px-2 py-0.5 font-mono font-bold text-[#66f0ff] uppercase">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        1st Innings Complete
                      </span>
                      <span className="text-zinc-500">{match.format || 'T20'}</span>
                    </div>
                    <div className="mt-3 flex items-baseline justify-between">
                      <p className="font-display text-base font-bold text-white">
                        {inn1.battingTeam}
                      </p>
                      <span className="font-score text-3xl font-extrabold text-white tabular-nums">
                        {inn1.runs}
                        <span className="text-[#00e5ff]">/</span>
                        {inn1.wickets}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-xs text-zinc-400 tabular-nums">
                      {inn1.overs} overs • Run rate {Number(inn1.runRate || 0).toFixed(2)} • Extras{' '}
                      {inn1.extras ?? 0}
                    </p>
                  </Card>
                </Link>
              )}

              {completedMatches.length === 0 && !(match?.innings === 2 && inn1) && (
                <Card className="p-5 md:col-span-2">
                  <EmptyState
                    icon={CheckCircle2}
                    title="Live match currently in progress"
                    description="Completed innings and finished match results appear here automatically as games conclude."
                  />
                </Card>
              )}
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {upcomingMatches.length > 0 ? (
                upcomingMatches.map((m) => (
                  <Card key={m.matchId} className="p-4">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#ffb800]/30 bg-[#ffb800]/10 px-2 py-0.5 font-mono font-bold text-[#ffd059] uppercase">
                        <CalendarClock className="h-3 w-3" aria-hidden="true" />
                        Upcoming • {m.format || 'T20'}
                      </span>
                      <span className="text-zinc-500">{m.venue}</span>
                    </div>
                    <p className="font-display mt-3 text-base font-bold text-white">{m.title}</p>
                  </Card>
                ))
              ) : (
                <Card className="p-5 md:col-span-2">
                  <EmptyState
                    icon={CalendarClock}
                    title="No upcoming fixtures scheduled"
                    description="When the current T20 match finishes, the next match begins automatically in the Live Match Centre."
                    action={
                      <Link
                        to="/live"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#c6ff00] px-4 py-2 text-xs font-bold text-[#050506] uppercase hover:bg-[#d5ff38]"
                      >
                        Watch Current Match
                      </Link>
                    }
                  />
                </Card>
              )}
            </div>
          )}
        </section>

        {/* 5. Live Commentary & 6. Featured Players + Team Stats */}
        <section aria-label="Commentary and player statistics" className="grid gap-5 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-7">
            <BallFeed balls={currentCycleBalls} maxItems={10} />
          </div>

          <div className="min-w-0 space-y-5 lg:col-span-5">
            {/* Featured Players */}
            <Card className="p-4 sm:p-5">
              <SectionTitle
                icon={Users}
                tone="lime"
                title="Featured Performers"
                subtitle="Top batter & bowler from live match figures"
              />

              <StaggerGroup className="mt-4 space-y-3">
                <StaggerItem>
                  <div className="rounded-xl border border-[#c6ff00]/22 bg-[#c6ff00]/[0.04] p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold tracking-[0.12em] text-[#c6ff00] uppercase">
                        Top Batter
                      </span>
                      <Trophy className="h-3.5 w-3.5 text-[#c6ff00]" aria-hidden="true" />
                    </div>
                    {topScorer ? (
                      <div className="mt-2 flex items-baseline justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-display truncate text-lg font-bold text-white">
                            {topScorer.name}
                          </p>
                          <p className="font-mono text-[11px] text-zinc-400 tabular-nums">
                            {topScorer.team} • {topScorer.fours} fours • {topScorer.sixes} sixes
                          </p>
                        </div>
                        <div className="shrink-0 text-right font-mono tabular-nums">
                          <p className="font-score text-3xl font-extrabold leading-none text-white">
                            {topScorer.runs}
                            <span className="ml-1 text-base font-medium text-zinc-400">
                              ({topScorer.balls})
                            </span>
                          </p>
                          <p className="mt-0.5 text-[10px] text-[#c6ff00]">
                            SR {topScorer.strikeRate}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-zinc-500">Batting figures will appear shortly.</p>
                    )}
                  </div>
                </StaggerItem>

                <StaggerItem>
                  <div className="rounded-xl border border-[#00e5ff]/22 bg-[#00e5ff]/[0.04] p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold tracking-[0.12em] text-[#00e5ff] uppercase">
                        Top Bowler
                      </span>
                      <Crosshair className="h-3.5 w-3.5 text-[#00e5ff]" aria-hidden="true" />
                    </div>
                    {topBowler ? (
                      <div className="mt-2 flex items-baseline justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-display truncate text-lg font-bold text-white">
                            {topBowler.name}
                          </p>
                          <p className="font-mono text-[11px] text-zinc-400 tabular-nums">
                            {topBowler.team} • {topBowler.overs} overs
                          </p>
                        </div>
                        <div className="shrink-0 text-right font-mono tabular-nums">
                          <p className="font-score text-3xl font-extrabold leading-none text-white">
                            {topBowler.wickets}
                            <span className="text-[#00e5ff]">-</span>
                            {topBowler.runsConceded}
                          </p>
                          <p className="mt-0.5 text-[10px] text-[#00e5ff]">
                            Econ {topBowler.economy}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-zinc-500">Bowling wickets will appear shortly.</p>
                    )}
                  </div>
                </StaggerItem>
              </StaggerGroup>
            </Card>

            {/* Team Statistics */}
            <Card className="p-4 sm:p-5">
              <SectionTitle
                icon={Shield}
                tone="cyan"
                title="Team Statistics"
                subtitle="Innings comparison & boundary count"
              />

              <div className="mt-4 space-y-2.5 text-xs">
                {[inn1, inn2].map((inn, idx) => {
                  if (!inn || (idx === 1 && !match?.inningsSummary?.[2]?.overs && match?.innings < 2)) {
                    return null;
                  }
                  const hasStarted = inn.runs > 0 || inn.wickets > 0 || inn.overs !== '0.0';
                  return (
                    <div
                      key={idx}
                      className="rounded-lg border border-white/[0.07] bg-[#090b0e] p-3"
                    >
                      <div className="flex items-baseline justify-between">
                        <span className="font-display font-semibold text-white">
                          {inn.battingTeam}
                          <span className="ml-2 font-mono text-[10px] text-zinc-500 uppercase">
                            Inn {idx + 1}
                          </span>
                        </span>
                        <span className="font-score text-2xl font-bold leading-none text-white tabular-nums">
                          {hasStarted ? `${inn.runs}/${inn.wickets}` : 'Yet to bat'}
                        </span>
                      </div>
                      {hasStarted && (
                        <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-zinc-400 tabular-nums">
                          <span>{inn.overs} ov</span>
                          <span className="text-[#c6ff00]">
                            RR {Number(inn.runRate || 0).toFixed(2)}
                          </span>
                          <span>Extras {inn.extras ?? 0}</span>
                        </div>
                      )}
                    </div>
                  );
                })}

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="rounded-lg border border-white/[0.07] bg-[#090b0e] px-3 py-2.5 text-center">
                    <p className="font-mono text-[9px] font-semibold tracking-wider text-zinc-500 uppercase">
                      Match Fours
                    </p>
                    <p className="font-score mt-0.5 text-2xl font-bold text-[#00e5ff] tabular-nums">
                      {match?.scoreboard?.boundaries?.fours ?? 0}
                    </p>
                  </div>
                  <div className="rounded-lg border border-white/[0.07] bg-[#090b0e] px-3 py-2.5 text-center">
                    <p className="font-mono text-[9px] font-semibold tracking-wider text-zinc-500 uppercase">
                      Match Sixes
                    </p>
                    <p className="font-score mt-0.5 text-2xl font-bold text-[#c6ff00] tabular-nums">
                      {match?.scoreboard?.boundaries?.sixes ?? 0}
                    </p>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </section>

        {/* 7. Predictions & Live Leaderboard */}
        <section aria-label="Predictions and leaderboard" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-bold tracking-[0.16em] text-[#ffb800] uppercase">
                Fan Competition
              </p>
              <h2 className="font-display mt-0.5 text-xl font-bold tracking-tight text-white">
                Predictions & Leaderboard
              </h2>
            </div>
            <Link
              to="/ask"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.03] px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-[#c6ff00]/40 hover:text-[#c6ff00]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#c6ff00]" aria-hidden="true" />
              Ask Match Stats
            </Link>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-5">
              <PredictionPanel compact />
            </div>
            <div className="min-w-0 lg:col-span-7">
              <LeaderboardPanel limit={5} />
            </div>
          </div>
        </section>
      </main>

      {/* 8. Clean Fan-Focused Footer */}
      <footer className="border-t border-white/[0.07] bg-[#07080a] py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#c6ff00] text-[#050506]">
              <Zap className="h-4 w-4 fill-[#050506]" aria-hidden="true" />
            </div>
            <span className="font-display text-sm font-bold text-white">
              Krikbuzz <span className="text-[#c6ff00]">Live</span>
            </span>
            <span className="hidden text-xs text-zinc-600 sm:inline">
              • Live cricket scores & fan centre
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5 text-xs font-medium text-zinc-400">
            <Link to="/live" className="transition hover:text-[#c6ff00]">
              Live Match
            </Link>
            <Link to="/predictions" className="transition hover:text-[#c6ff00]">
              Predictions
            </Link>
            <Link to="/leaderboard" className="transition hover:text-[#c6ff00]">
              Leaderboard
            </Link>
            <Link to="/chat" className="transition hover:text-[#c6ff00]">
              Fan Chat
            </Link>
            <Link to="/ask" className="transition hover:text-[#c6ff00]">
              Ask Match
            </Link>
          </div>

          <p className="text-[11px] text-zinc-600">Simulated live match broadcast</p>
        </div>
      </footer>
    </div>
  );
}
