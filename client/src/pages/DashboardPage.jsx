import { Award, Crosshair, Radio, Sparkles, Target, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BallFeed } from '../components/BallFeed.jsx';
import { Layout } from '../components/Layout.jsx';
import { LeaderboardPanel } from '../components/LeaderboardPanel.jsx';
import {
  ScoreboardSkeleton,
  StaggerGroup,
  StaggerItem,
} from '../components/MotionPrimitives.jsx';
import { PredictionPanel } from '../components/PredictionPanel.jsx';
import { ScoreboardCard } from '../components/ScoreboardCard.jsx';
import { Card, ErrorBanner } from '../components/UI.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';

export default function DashboardPage() {
  const { user } = useAuth();
  const {
    match,
    currentCycleBalls,
    leaderboard,
    initialLoading,
    apiError,
    lastScoreFlashAt,
    refreshMatch,
  } = useMatchSocket();

  const myRankEntry = leaderboard.find((entry) => entry.userId === user?.id);

  return (
    <Layout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] font-bold tracking-[0.14em] text-emerald-400 uppercase">
              Fan Dashboard
            </p>
            <h1 className="font-display mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Welcome back, {user?.name || 'Fan'}
            </h1>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              to="/live"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white uppercase transition hover:bg-emerald-500"
            >
              <Radio className="h-3.5 w-3.5" aria-hidden="true" />
              Live Match
            </Link>
            <Link
              to="/ask"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/60 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
            >
              <Sparkles className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              Ask Match
            </Link>
          </div>
        </div>

        <ErrorBanner message={apiError} onRetry={refreshMatch} />

        {initialLoading && !match ? (
          <ScoreboardSkeleton />
        ) : (
          <>
            <StaggerGroup className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StaggerItem>
                <Card className="p-4">
                  <div className="flex items-center gap-2 font-mono text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    <Trophy className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                    <span>Your Rank</span>
                  </div>
                  <p className="font-score mt-2 text-3xl font-bold leading-none text-white tabular-nums">
                    {myRankEntry ? `#${myRankEntry.rank}` : '—'}
                  </p>
                  <p className="mt-1 font-mono text-[10px] text-slate-400 tabular-nums">
                    {myRankEntry ? `${myRankEntry.points} pts` : 'Make a pick to rank'}
                  </p>
                </Card>
              </StaggerItem>

              <StaggerItem>
                <Card className="p-4">
                  <div className="flex items-center gap-2 font-mono text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    <Target className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Next Open Over</span>
                  </div>
                  <p className="font-score mt-2 text-3xl font-bold leading-none text-emerald-400 tabular-nums">
                    {match?.scoreboard?.nextPredictableOver
                      ? `OV ${match.scoreboard.nextPredictableOver}`
                      : 'CLOSED'}
                  </p>
                  <p className="mt-1 font-mono text-[10px] text-slate-400">
                    Innings {match?.innings ?? 1}
                  </p>
                </Card>
              </StaggerItem>

              <StaggerItem>
                <Card className="p-4">
                  <div className="flex items-center gap-2 font-mono text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    <Crosshair className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                    <span>Top Bowler</span>
                  </div>
                  <p className="font-display mt-2 truncate text-lg font-bold leading-tight text-white">
                    {match?.topBowler?.name || 'TBD'}
                  </p>
                  <p className="mt-1 font-mono text-[10px] text-slate-400 tabular-nums">
                    {match?.topBowler
                      ? `${match.topBowler.wickets}-${match.topBowler.runsConceded} (${match.topBowler.overs})`
                      : 'Waiting for wickets'}
                  </p>
                </Card>
              </StaggerItem>

              <StaggerItem>
                <Card className="p-4">
                  <div className="flex items-center gap-2 font-mono text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    <Award className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Top Scorer</span>
                  </div>
                  <p className="font-display mt-2 truncate text-lg font-bold leading-tight text-white">
                    {match?.topScorer?.name || 'TBD'}
                  </p>
                  <p className="mt-1 font-mono text-[10px] text-slate-400 tabular-nums">
                    {match?.topScorer
                      ? `${match.topScorer.runs} (${match.topScorer.balls})`
                      : 'Waiting for runs'}
                  </p>
                </Card>
              </StaggerItem>
            </StaggerGroup>

            {match && (
              <ScoreboardCard
                match={match}
                lastScoreFlashAt={lastScoreFlashAt}
                balls={currentCycleBalls}
              />
            )}

            <div className="grid gap-5 lg:grid-cols-12">
              <div className="min-w-0 lg:col-span-7">
                <BallFeed balls={currentCycleBalls} maxItems={12} />
              </div>
              <div className="min-w-0 space-y-5 lg:col-span-5">
                <PredictionPanel compact />
                <LeaderboardPanel limit={5} />
              </div>
            </div>
          </>
        )}
      </div>
    </Layout>
  );
}
