import { CheckCircle2, Info, Lock } from 'lucide-react';
import { Suspense, lazy } from 'react';
import { Layout } from '../components/Layout.jsx';
import { LeaderboardPanel } from '../components/LeaderboardPanel.jsx';
import { ScoreboardSkeleton } from '../components/MotionPrimitives.jsx';
import { PredictionPanel } from '../components/PredictionPanel.jsx';
import { ScoreboardCard } from '../components/ScoreboardCard.jsx';
import { Card, ErrorBanner, LoadingSpinner, SectionTitle } from '../components/UI.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';

const RunRateChart = lazy(() =>
  import('../components/RunRateChart.jsx').then((m) => ({ default: m.RunRateChart }))
);

export default function PredictionsPage() {
  const { match, currentCycleBalls, lastScoreFlashAt, initialLoading, apiError, refreshMatch } =
    useMatchSocket();

  return (
    <Layout>
      <div className="space-y-5">
        <div>
          <p className="font-mono text-[10px] font-bold tracking-[0.16em] text-[#c6ff00] uppercase">
            Next-Over Game
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Predictions & Scoring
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
              <div className="min-w-0 space-y-5 lg:col-span-6">
                <PredictionPanel />

                <Card className="p-4 sm:p-5">
                  <SectionTitle icon={Info} tone="cyan" title="Scoring Rules" />
                  <div className="mt-4 grid grid-cols-3 gap-2">
                    <div className="rounded-lg border border-[#c6ff00]/25 bg-[#c6ff00]/[0.06] p-3 text-center">
                      <p className="font-score text-2xl font-bold text-[#c6ff00]">+10</p>
                      <p className="mt-0.5 text-[10px] font-semibold text-zinc-300 uppercase">
                        Exact
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#ffb800]/25 bg-[#ffb800]/[0.06] p-3 text-center">
                      <p className="font-score text-2xl font-bold text-[#ffb800]">+3</p>
                      <p className="mt-0.5 text-[10px] font-semibold text-zinc-300 uppercase">
                        Adjacent
                      </p>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3 text-center">
                      <p className="font-score text-2xl font-bold text-zinc-500">0</p>
                      <p className="mt-0.5 text-[10px] font-semibold text-zinc-400 uppercase">
                        Miss
                      </p>
                    </div>
                  </div>
                  <ul className="mt-4 space-y-2 text-xs leading-relaxed text-zinc-400">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#c6ff00]" aria-hidden="true" />
                      <span>
                        Exact bucket includes all extras scored in that over (e.g.{' '}
                        <code className="text-[#c6ff00]">6-10</code> matches 6, 7, 8, 9, or 10).
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ffb800]" aria-hidden="true" />
                      <span>
                        Adjacent buckets: <code>0-5</code> ↔ <code>6-10</code> and{' '}
                        <code>6-10</code> ↔ <code>11+</code>.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00e5ff]" aria-hidden="true" />
                      <span>
                        Predictions lock the instant ball 1 of the over is persisted. Unique MongoDB
                        indexes prevent duplicates and double scoring.
                      </span>
                    </li>
                  </ul>
                </Card>
              </div>

              <div className="min-w-0 space-y-5 lg:col-span-6">
                <Suspense fallback={<LoadingSpinner label="Loading momentum chart..." />}>
                  <RunRateChart match={match} />
                </Suspense>
                <LeaderboardPanel limit={10} />
              </div>
            </div>
          </>
        )}
      </div>
    </Layout>
  );
}
