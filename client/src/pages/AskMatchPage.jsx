import { Database } from 'lucide-react';
import { AskMatchPanel } from '../components/AskMatchPanel.jsx';
import { Layout } from '../components/Layout.jsx';
import { ScoreboardSkeleton } from '../components/MotionPrimitives.jsx';
import { ScoreboardCard } from '../components/ScoreboardCard.jsx';
import { Card, ErrorBanner, SectionTitle } from '../components/UI.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';

export default function AskMatchPage() {
  const { match, currentCycleBalls, lastScoreFlashAt, initialLoading, apiError, refreshMatch } =
    useMatchSocket();

  return (
    <Layout>
      <div className="space-y-5">
        <div>
          <p className="font-mono text-[10px] font-bold tracking-[0.16em] text-[#c6ff00] uppercase">
            Match Assistant
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Ask the Match
          </h1>
        </div>

        <ErrorBanner message={apiError} onRetry={refreshMatch} />

        {initialLoading && !match ? (
          <ScoreboardSkeleton />
        ) : (
          <>
            {match && (
              <ScoreboardCard
                match={match}
                lastScoreFlashAt={lastScoreFlashAt}
                balls={currentCycleBalls}
              />
            )}

            <div className="grid gap-5 lg:grid-cols-12">
              <div className="min-w-0 lg:col-span-8">
                <AskMatchPanel />
              </div>

              <div className="min-w-0 space-y-4 lg:col-span-4">
                <Card className="p-4 sm:p-5">
                  <SectionTitle icon={Database} tone="cyan" title="Live Match Snapshot" />
                  <dl className="mt-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5">
                      <dt className="text-zinc-500">Current Score</dt>
                      <dd className="font-mono font-bold text-[#c6ff00] tabular-nums">
                        {match?.scoreboard?.battingShortName} {match?.scoreboard?.runs ?? 0}/
                        {match?.scoreboard?.wickets ?? 0} ({match?.scoreboard?.overs ?? '0.0'})
                      </dd>
                    </div>
                    <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5">
                      <dt className="text-zinc-500">Deliveries Bowled</dt>
                      <dd className="font-mono font-bold text-white tabular-nums">
                        {match?.scoreboard?.totalDeliveries ?? 0}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5">
                      <dt className="text-zinc-500">Top Scorer</dt>
                      <dd className="font-semibold text-[#c6ff00]">
                        {match?.topScorer
                          ? `${match.topScorer.name} (${match.topScorer.runs})`
                          : 'None yet'}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5">
                      <dt className="text-zinc-500">Top Bowler</dt>
                      <dd className="font-semibold text-[#00e5ff]">
                        {match?.topBowler
                          ? `${match.topBowler.name} (${match.topBowler.wickets}w)`
                          : 'None yet'}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-zinc-500">Boundaries (4s / 6s)</dt>
                      <dd className="font-mono font-semibold text-white tabular-nums">
                        <span className="text-[#00e5ff]">
                          {match?.scoreboard?.boundaries?.fours ?? 0}
                        </span>
                        <span className="mx-1 text-zinc-600">/</span>
                        <span className="text-[#c6ff00]">
                          {match?.scoreboard?.boundaries?.sixes ?? 0}
                        </span>
                      </dd>
                    </div>
                  </dl>
                  <p className="mt-4 text-[11px] leading-relaxed text-zinc-500">
                    Answers are drawn exclusively from the official live match figures above.
                    Off-topic questions outside match stats are politely declined.
                  </p>
                </Card>
              </div>
            </div>
          </>
        )}
      </div>
    </Layout>
  );
}
