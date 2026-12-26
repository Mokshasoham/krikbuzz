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
import { TeamLogo } from '../components/TeamLogo.jsx';
import { Card, EmptyState, ErrorBanner, SectionTitle } from '../components/UI.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';
import { apiRequest } from '../lib/api.js';
import { getBallBadgeTone, getBallOverLabel } from '../lib/format.js';

export default function LandingPage() {
  const { match, currentCycleBalls, lastScoreFlashAt, apiError, refreshMatch } =
    useMatchSocket();
  const { isAuthenticated } = useAuth();

  const [matchesList, setMatchesList] = useState([]);
  const [fixtureTab, setFixtureTab] = useState('completed');

  useEffect(() => {
    let active = true;
    apiRequest('/api/matches')
      .then((data) => {
        if (active && Array.isArray(data?.matches)) {
          setMatchesList(data.matches);
        }
      })
      .catch(() => {
        // Non-fatal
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
    <div className="min-h-screen overflow-x-clip bg-[#0c0f14] text-slate-100">
      {/* Header & Navigation */}
      <header className="surface-header sticky top-0 z-30 border-b border-slate-800/90">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" className="group flex shrink-0 items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white transition-colors group-hover:bg-emerald-500">
              <Zap className="h-5 w-5 fill-white" aria-hidden="true" />
            </div>
            <div className="leading-none">
              <span className="font-display block text-lg font-bold tracking-tight text-white">
                Krikbuzz <span className="text-emerald-400">Live</span>
              </span>
              <span className="mt-0.5 hidden font-mono text-[9px] font-semibold tracking-[0.16em] text-slate-400 uppercase sm:block">
                Cricket Centre
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-xs font-medium text-slate-300 md:flex">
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
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
              >
                Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden rounded-lg border border-slate-700 bg-slate-800/60 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800 sm:inline-flex"
                >
                  Log in
                </Link>
                <Link
                  to="/signup"
                  className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
                >
                  Sign up
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-12 px-4 pt-10 pb-20 sm:px-6 lg:pt-12">
        {/* Featured Live Match Hero & Animated Scoreboard */}
        <section aria-label="Featured live match">
          <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38, ease: BROADCAST_EASE }}
              className="space-y-5 lg:col-span-5"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-[10px] font-bold tracking-[0.12em] text-emerald-400 uppercase">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 live-dot" />
                {match?.status === 'completed' ? 'Match Completed' : 'Featured Live Match'}
              </div>

              {/* Team Crests Versus Lockup */}
              <div className="flex items-center gap-3.5">
                <TeamLogo
                  code={match?.teams?.teamA?.shortName || 'IND'}
                  name={match?.teams?.teamA?.name || 'India'}
                  size="lg"
                />
                <span className="font-mono text-xs font-bold tracking-widest text-slate-500 uppercase">
                  VS
                </span>
                <TeamLogo
                  code={match?.teams?.teamB?.shortName || 'AUS'}
                  name={match?.teams?.teamB?.name || 'Australia'}
                  size="lg"
                />
              </div>

              <h1 className="font-score text-5xl leading-[0.94] font-extrabold tracking-tight text-white uppercase sm:text-6xl">
                {match?.teams?.teamA?.name || 'India'}{' '}
                <span className="text-emerald-400">vs</span>{' '}
                {match?.teams?.teamB?.name || 'Australia'}
              </h1>

              <p className="max-w-md text-sm leading-relaxed text-slate-400 sm:text-[15px]">
                {match?.venue ? `${match.venue} • ` : ''}
                {match?.format || 'T20'} Match Centre. Follow ball-by-ball scores, umpire calls,
                live commentary, player stats, fan chat, and over predictions.
              </p>

              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  to="/live"
                  className="group inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 text-xs font-semibold tracking-wider text-white uppercase transition hover:bg-emerald-500"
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
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/60 px-5 py-3 text-xs font-semibold tracking-wider text-slate-100 uppercase transition hover:bg-slate-800"
                >
                  <Trophy className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  {isAuthenticated ? 'Predict Next Over' : 'Join Fan League'}
                </Link>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.05, ease: BROADCAST_EASE }}
              className="lg:col-span-7"
            >
              {match ? (
                <ScoreboardCard
                  match={match}
                  lastScoreFlashAt={lastScoreFlashAt}
                  balls={currentCycleBalls}
                />
              ) : apiError ? (
                <Card className="p-6">
                  <ErrorBanner message={apiError} onRetry={refreshMatch} />
                </Card>
              ) : (
                <ScoreboardSkeleton />
              )}
            </motion.div>
          </div>
        </section>

        {/* Recent Deliveries */}
        {match && (
          <section aria-label="Recent deliveries" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <h2 className="font-display text-lg font-bold tracking-tight text-white">
                  Recent Deliveries
                </h2>
              </div>
              <Link
                to="/live"
                className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-emerald-400 transition hover:underline"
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
                    className={`p-3.5 transition hover:border-slate-700 ${
                      idx === 0 ? 'border-emerald-500/35' : ''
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
                      <span className="font-mono text-[10px] font-semibold text-slate-400 tabular-nums">
                        INN {ball.innings} • {getBallOverLabel(ball)}
                      </span>
                    </div>
                    <p className="mt-2.5 truncate text-xs font-semibold text-white">
                      {ball.bowler} <span className="font-normal text-slate-400">to</span>{' '}
                      {ball.batter}
                    </p>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-400">
                      {ball.commentary || 'Live delivery recorded.'}
                    </p>
                  </Card>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Upcoming & Completed Matches */}
        <section aria-label="Match schedule and results" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] font-bold tracking-[0.14em] text-sky-400 uppercase">
                Fixtures & Results
              </p>
              <h2 className="font-display mt-0.5 text-xl font-bold tracking-tight text-white">
                Upcoming & Completed
              </h2>
            </div>

            <div className="flex rounded-lg border border-slate-800 bg-[#0f131b] p-0.5 font-mono text-[11px]">
              <button
                type="button"
                onClick={() => setFixtureTab('completed')}
                className={`rounded-md px-3 py-1.5 font-semibold transition ${
                  fixtureTab === 'completed'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Completed ({completedMatches.length + (match?.innings === 2 && inn1 ? 1 : 0)})
              </button>
              <button
                type="button"
                onClick={() => setFixtureTab('upcoming')}
                className={`rounded-md px-3 py-1.5 font-semibold transition ${
                  fixtureTab === 'upcoming'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-white'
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
                  <Card className="h-full p-4 transition hover:border-slate-700">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-800/80 px-2 py-0.5 font-mono font-bold text-slate-300 uppercase">
                        <CheckCircle2 className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                        Final • {m.format || 'T20'}
                      </span>
                      <span className="text-slate-400">{m.venue}</span>
                    </div>
                    <p className="font-display mt-3 text-base font-bold text-white">{m.title}</p>
                    {m.inningsSummary?.[1] && (
                      <div className="mt-2 space-y-1.5 font-mono text-xs text-slate-300 tabular-nums">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-2">
                            <TeamLogo code={m.inningsSummary[1].battingShortName} size="xs" />
                            {m.inningsSummary[1].battingShortName}
                          </span>
                          <span>
                            {m.inningsSummary[1].runs}/{m.inningsSummary[1].wickets} (
                            {m.inningsSummary[1].overs})
                          </span>
                        </div>
                        {m.inningsSummary[2] && (
                          <div className="flex items-center justify-between">
                            <span className="flex items-center gap-2">
                              <TeamLogo code={m.inningsSummary[2].battingShortName} size="xs" />
                              {m.inningsSummary[2].battingShortName}
                            </span>
                            <span>
                              {m.inningsSummary[2].runs}/{m.inningsSummary[2].wickets} (
                              {m.inningsSummary[2].overs})
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                    {m.result && (
                      <p className="mt-2.5 text-xs font-semibold text-emerald-400">{m.result}</p>
                    )}
                  </Card>
                </Link>
              ))}

              {match?.innings === 2 && inn1 && match.status !== 'completed' && (
                <Link to="/live" className="block">
                  <Card className="h-full border-sky-500/25 p-4 transition hover:border-sky-500/50">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 font-mono font-bold text-sky-400 uppercase">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        1st Innings Complete
                      </span>
                      <span className="text-slate-400">{match.format || 'T20'}</span>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <TeamLogo code={inn1.battingShortName} name={inn1.battingTeam} size="sm" />
                        <p className="font-display text-base font-bold text-white">
                          {inn1.battingTeam}
                        </p>
                      </div>
                      <span className="font-score text-3xl font-extrabold text-white tabular-nums">
                        {inn1.runs}
                        <span className="text-slate-500">/</span>
                        {inn1.wickets}
                      </span>
                    </div>
                    <p className="mt-2 font-mono text-xs text-slate-400 tabular-nums">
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
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono font-bold text-amber-400 uppercase">
                        <CalendarClock className="h-3 w-3" aria-hidden="true" />
                        Upcoming • {m.format || 'T20'}
                      </span>
                      <span className="text-slate-400">{m.venue}</span>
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
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white uppercase hover:bg-emerald-500"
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

        {/* Live Commentary & Featured Players / Team Stats */}
        <section aria-label="Commentary and player statistics" className="grid gap-5 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-7">
            <BallFeed balls={currentCycleBalls} maxItems={10} />
          </div>

          <div className="min-w-0 space-y-5 lg:col-span-5">
            <Card className="p-4 sm:p-5">
              <SectionTitle
                icon={Users}
                tone="emerald"
                title="Featured Performers"
                subtitle="Top batter & bowler from live match figures"
              />

              <StaggerGroup className="mt-4 space-y-3">
                <StaggerItem>
                  <div className="rounded-xl border border-emerald-500/25 bg-[#0f131b] p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold tracking-[0.12em] text-emerald-400 uppercase">
                        Top Batter
                      </span>
                      <Trophy className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    </div>
                    {topScorer ? (
                      <div className="mt-2.5 flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <TeamLogo name={topScorer.team} size="sm" />
                          <div className="min-w-0">
                            <p className="font-display truncate text-base font-bold text-white">
                              {topScorer.name}
                            </p>
                            <p className="font-mono text-[11px] text-slate-400 tabular-nums">
                              {topScorer.fours} fours • {topScorer.sixes} sixes
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0 text-right font-mono tabular-nums">
                          <p className="font-score text-3xl font-extrabold leading-none text-white">
                            {topScorer.runs}
                            <span className="ml-1 text-base font-medium text-slate-400">
                              ({topScorer.balls})
                            </span>
                          </p>
                          <p className="mt-0.5 text-[10px] text-emerald-400">
                            SR {topScorer.strikeRate}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-slate-400">Batting figures will appear shortly.</p>
                    )}
                  </div>
                </StaggerItem>

                <StaggerItem>
                  <div className="rounded-xl border border-sky-500/25 bg-[#0f131b] p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold tracking-[0.12em] text-sky-400 uppercase">
                        Top Bowler
                      </span>
                      <Crosshair className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                    </div>
                    {topBowler ? (
                      <div className="mt-2.5 flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <TeamLogo name={topBowler.team} size="sm" />
                          <div className="min-w-0">
                            <p className="font-display truncate text-base font-bold text-white">
                              {topBowler.name}
                            </p>
                            <p className="font-mono text-[11px] text-slate-400 tabular-nums">
                              {topBowler.overs} overs bowled
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0 text-right font-mono tabular-nums">
                          <p className="font-score text-3xl font-extrabold leading-none text-white">
                            {topBowler.wickets}
                            <span className="text-sky-400">-</span>
                            {topBowler.runsConceded}
                          </p>
                          <p className="mt-0.5 text-[10px] text-sky-400">
                            Econ {topBowler.economy}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-slate-400">Bowling wickets will appear shortly.</p>
                    )}
                  </div>
                </StaggerItem>
              </StaggerGroup>
            </Card>

            <Card className="p-4 sm:p-5">
              <SectionTitle
                icon={Shield}
                tone="sky"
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
                      className="rounded-lg border border-slate-800 bg-[#0f131b] p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <TeamLogo code={inn.battingShortName} name={inn.battingTeam} size="xs" />
                          <span className="font-display font-semibold text-white">
                            {inn.battingTeam}
                          </span>
                          <span className="font-mono text-[10px] text-slate-500 uppercase">
                            Inn {idx + 1}
                          </span>
                        </div>
                        <span className="font-score text-2xl font-bold leading-none text-white tabular-nums">
                          {hasStarted ? `${inn.runs}/${inn.wickets}` : 'Yet to bat'}
                        </span>
                      </div>
                      {hasStarted && (
                        <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-slate-400 tabular-nums">
                          <span>{inn.overs} ov</span>
                          <span className="text-emerald-400">
                            RR {Number(inn.runRate || 0).toFixed(2)}
                          </span>
                          <span>Extras {inn.extras ?? 0}</span>
                        </div>
                      )}
                    </div>
                  );
                })}

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="rounded-lg border border-slate-800 bg-[#0f131b] px-3 py-2.5 text-center">
                    <p className="font-mono text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
                      Match Fours
                    </p>
                    <p className="font-score mt-0.5 text-2xl font-bold text-sky-400 tabular-nums">
                      {match?.scoreboard?.boundaries?.fours ?? 0}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#0f131b] px-3 py-2.5 text-center">
                    <p className="font-mono text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
                      Match Sixes
                    </p>
                    <p className="font-score mt-0.5 text-2xl font-bold text-emerald-400 tabular-nums">
                      {match?.scoreboard?.boundaries?.sixes ?? 0}
                    </p>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </section>

        {/* Predictions & Leaderboard */}
        <section aria-label="Predictions and leaderboard" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-bold tracking-[0.14em] text-amber-400 uppercase">
                Fan Competition
              </p>
              <h2 className="font-display mt-0.5 text-xl font-bold tracking-tight text-white">
                Predictions & Leaderboard
              </h2>
            </div>
            <Link
              to="/ask"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
            >
              <Sparkles className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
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

      {/* Clean Footer */}
      <footer className="border-t border-slate-800 bg-[#0f131b] py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-600 text-white">
              <Zap className="h-4 w-4 fill-white" aria-hidden="true" />
            </div>
            <span className="font-display text-sm font-bold text-white">
              Krikbuzz <span className="text-emerald-400">Live</span>
            </span>
            <span className="hidden text-xs text-slate-500 sm:inline">
              • Live cricket scores & fan centre
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5 text-xs font-medium text-slate-400">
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
          </div>

          <p className="text-[11px] text-slate-500">Simulated live match broadcast</p>
        </div>
      </footer>
    </div>
  );
}
