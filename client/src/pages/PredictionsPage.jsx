import { CheckCircle2, Info } from 'lucide-react';
import { Suspense, lazy } from 'react';
import { Layout } from '../components/Layout.jsx';
import { LeaderboardPanel } from '../components/LeaderboardPanel.jsx';
import { PredictionPanel } from '../components/PredictionPanel.jsx';
import { ScoreboardCard } from '../components/ScoreboardCard.jsx';
import { Card, ErrorBanner, LoadingSpinner, SectionTitle } from '../components/UI.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';

const RunRateChart = lazy(() =>
  import('../components/RunRateChart.jsx').then((m) => ({ default: m.RunRateChart }))
);

export default function PredictionsPage() {
  const { match, lastScoreFlashAt, initialLoading, apiError, refreshMatch } = useMatchSocket();

  return (
    <Layout>
      <div className="space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
            Next-Over Game
          </p>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Predictions & Scoring
          </h1>
        </div>

        <ErrorBanner message={apiError} onRetry={refreshMatch} />
        {initialLoading && !match ? (
          <LoadingSpinner label="Loading match predictions..." />
        ) : (
          <>
            {match && <ScoreboardCard match={match} lastScoreFlashAt={lastScoreFlashAt} />}

        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-6">
            <PredictionPanel />

            <Card className="p-4 sm:p-5">
              <SectionTitle icon={Info} title="Scoring Rules" />
              <ul className="mt-3 space-y-2 text-xs text-slate-300">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                  <span>
                    <strong className="text-white">Exact bucket match (10 pts):</strong> e.g. pick{' '}
                    <code className="text-emerald-300">6-10</code> and the over produces 8 runs (including extras).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
                  <span>
                    <strong className="text-white">Adjacent bucket (3 pts):</strong>{' '}
                    <code>0-5</code> ↔ <code>6-10</code>, or <code>6-10</code> ↔ <code>11+</code>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                  <span>
                    <strong className="text-white">Opposite bucket (0 pts):</strong>{' '}
                    <code>0-5</code> vs <code>11+</code>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
                  <span>
                    Predictions lock as soon as the first delivery of that over is persisted. Only one pick per user per innings and over is allowed (enforced by a unique MongoDB index).
                  </span>
                </li>
              </ul>
            </Card>
          </div>

          <div className="space-y-5 lg:col-span-6">
            <Suspense fallback={<LoadingSpinner label="Loading chart..." />}>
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
