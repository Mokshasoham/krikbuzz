import { Trophy } from 'lucide-react';
import { Layout } from '../components/Layout.jsx';
import { LeaderboardPanel } from '../components/LeaderboardPanel.jsx';
import { Card, ErrorBanner, LoadingSpinner, SectionTitle } from '../components/UI.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';

export default function LeaderboardPage() {
  const { leaderboard, match, initialLoading, apiError, refreshMatch } = useMatchSocket();

  return (
    <Layout>
      <div className="space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-400">
            Live Rankings
          </p>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Prediction Leaderboard
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Match: {match?.title || 'India vs Australia'} • Real-time updates after every completed over.
          </p>
        </div>

        <ErrorBanner message={apiError} onRetry={refreshMatch} />
        {initialLoading && !match ? (
          <LoadingSpinner label="Loading leaderboard..." />
        ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <LeaderboardPanel limit={50} />
          </div>

          <div className="space-y-4 lg:col-span-4">
            <Card className="p-4 sm:p-5">
              <SectionTitle icon={Trophy} title="Rankings Breakdown" />
              <div className="mt-4 space-y-3 text-xs text-slate-300">
                <div className="flex justify-between rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                  <span className="text-slate-400">Total Ranked Fans</span>
                  <span className="font-mono font-bold text-white tabular-nums">
                    {leaderboard.length}
                  </span>
                </div>
                <div className="flex justify-between rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                  <span className="text-slate-400">Exact Bucket Bonus</span>
                  <span className="font-mono font-bold text-emerald-400">+10 pts</span>
                </div>
                <div className="flex justify-between rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                  <span className="text-slate-400">Adjacent Bucket Bonus</span>
                  <span className="font-mono font-bold text-amber-300">+3 pts</span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Tie-breakers rank fans by exact hits first, then adjacent hits, then name. Atomic MongoDB guards prevent double scoring.
                </p>
              </div>
            </Card>
          </div>
        </div>
        )}
      </div>
    </Layout>
  );
}
