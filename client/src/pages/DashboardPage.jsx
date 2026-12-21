import { Activity, MessageSquare, Radio, Sparkles, Target, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BallFeed } from '../components/BallFeed.jsx';
import { Layout } from '../components/Layout.jsx';
import { LeaderboardPanel } from '../components/LeaderboardPanel.jsx';
import { PredictionPanel } from '../components/PredictionPanel.jsx';
import { ScoreboardCard } from '../components/ScoreboardCard.jsx';
import { Card, ErrorBanner, LoadingSpinner } from '../components/UI.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';

export default function DashboardPage() {
  const { user } = useAuth();
  const {
    match,
    currentCycleBalls,
    leaderboard,
    lastSeq,
    replayedCount,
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
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Fan Dashboard
            </p>
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
              Welcome back, {user?.name || 'Fan'}
            </h1>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              to="/live"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
            >
              <Radio className="h-3.5 w-3.5" aria-hidden="true" />
              Open Match Centre
            </Link>
            <Link
              to="/ask"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              <Sparkles className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              Ask Match AI
            </Link>
          </div>
        </div>

        <ErrorBanner message={apiError} onRetry={refreshMatch} />

        {initialLoading && !match ? (
          <LoadingSpinner />
        ) : (
          <>
            {/* Stats Overview Row */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Card className="p-4">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Trophy className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  <span>Your Rank</span>
                </div>
                <p className="mt-2 font-display text-2xl font-bold text-white tabular-nums">
                  {myRankEntry ? `#${myRankEntry.rank}` : '—'}
                </p>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  {myRankEntry ? `${myRankEntry.points} pts` : 'Make a pick to rank'}
                </p>
              </Card>

              <Card className="p-4">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Target className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  <span>Next Open Over</span>
                </div>
                <p className="mt-2 font-display text-2xl font-bold text-white tabular-nums">
                  Over {match?.scoreboard?.nextPredictableOver ?? '—'}
                </p>
                <p className="text-[11px] text-slate-500">
                  Innings {match?.innings ?? 1}
                </p>
              </Card>

              <Card className="p-4">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Activity className="h-4 w-4 text-sky-400" aria-hidden="true" />
                  <span>Stream Sequence</span>
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
                  #{lastSeq}
                </p>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  {replayedCount} replayed via WS
                </p>
              </Card>

              <Card className="p-4">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <MessageSquare className="h-4 w-4 text-violet-400" aria-hidden="true" />
                  <span>Top Scorer</span>
                </div>
                <p className="mt-2 truncate font-display text-lg font-bold text-white">
                  {match?.topScorer?.name || 'TBD'}
                </p>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  {match?.topScorer
                    ? `${match.topScorer.runs} (${match.topScorer.balls})`
                    : 'Waiting for runs'}
                </p>
              </Card>
            </div>

            {match && <ScoreboardCard match={match} lastScoreFlashAt={lastScoreFlashAt} />}

            <div className="grid gap-5 lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-7">
                <BallFeed balls={currentCycleBalls} maxItems={12} />
              </div>
              <div className="space-y-5 lg:col-span-5">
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
