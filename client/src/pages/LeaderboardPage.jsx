import { Crown, Trophy } from 'lucide-react';
import { Layout } from '../components/Layout.jsx';
import { LeaderboardPanel } from '../components/LeaderboardPanel.jsx';
import { LiveMatchSwitcher } from '../components/LiveMatchSwitcher.jsx';
import { FeedSkeleton } from '../components/MotionPrimitives.jsx';
import { Card, ErrorBanner, SectionTitle } from '../components/UI.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';

export default function LeaderboardPage() {
  const { leaderboard, match, initialLoading, apiError, refreshMatch } = useMatchSocket();
  const topThree = leaderboard.slice(0, 3);

  return (
    <Layout>
      <div className="space-y-5">
        <div>
          <p className="font-mono text-[10px] font-bold tracking-[0.14em] text-[#FFA586] uppercase">
            Live Rankings
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Prediction Leaderboard
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            {match?.title || 'India vs Australia'} • Real-time updates after every completed over.
          </p>
        </div>

        <LiveMatchSwitcher navigateOnSwitch={false} />

        <ErrorBanner message={apiError} onRetry={refreshMatch} />

        {initialLoading && !match ? (
          <FeedSkeleton rows={5} />
        ) : (
          <>
            {topThree.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-3">
                {topThree.map((entry) => {
                  const style =
                    entry.rank === 1
                      ? 'border-[#FFA586]/35 bg-[#541A2E]/45'
                      : entry.rank === 2
                      ? 'border-[#384358] bg-[#384358]/55'
                      : 'border-[#FFA586]/30 bg-[#541A2E]/40';
                  const numColor =
                    entry.rank === 1
                      ? 'text-[#FFA586]'
                      : entry.rank === 2
                      ? 'text-slate-200'
                      : 'text-[#FFA586]';

                  return (
                    <Card key={entry.userId} className={`p-4 ${style}`}>
                      <div className="flex items-center justify-between">
                        <span className={`font-mono text-[10px] font-bold tracking-wider uppercase ${numColor}`}>
                          Rank #{entry.rank}
                        </span>
                        {entry.rank === 1 && (
                          <Crown className="h-4 w-4 text-[#FFA586]" aria-hidden="true" />
                        )}
                      </div>
                      <p className="font-display mt-2 truncate text-base font-bold text-white">
                        {entry.name}
                      </p>
                      <div className="mt-1 flex items-baseline justify-between">
                        <span className={`font-score text-3xl font-extrabold leading-none tabular-nums ${numColor}`}>
                          {entry.points}
                          <span className="ml-1 font-mono text-[10px] font-medium text-slate-400 uppercase">
                            pts
                          </span>
                        </span>
                        <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                          {entry.exactHits}E • {entry.adjacentHits}C
                        </span>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}

            <div className="grid gap-5 lg:grid-cols-12">
              <div className="min-w-0 lg:col-span-8">
                <LeaderboardPanel limit={50} />
              </div>

              <div className="min-w-0 space-y-4 lg:col-span-4">
                <Card className="p-4 sm:p-5">
                  <SectionTitle icon={Trophy} tone="burgundy" title="Rankings Breakdown" />
                  <div className="mt-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between rounded-lg border border-[#384358] bg-[#1B2438] p-3">
                      <span className="text-slate-400">Total Ranked Fans</span>
                      <span className="font-mono font-bold text-white tabular-nums">
                        {leaderboard.length}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-[#384358] bg-[#1B2438] p-3">
                      <span className="text-slate-400">Exact Bucket Match</span>
                      <span className="font-mono font-bold text-[#FFA586]">+10 pts</span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-[#384358] bg-[#1B2438] p-3">
                      <span className="text-slate-400">Adjacent Bucket</span>
                      <span className="font-mono font-bold text-[#FFA586]">+3 pts</span>
                    </div>
                    <p className="pt-1 text-[11px] leading-relaxed text-slate-400">
                      Tie-breakers rank fans by exact hits first, then adjacent hits, then name.
                      Standings update automatically after every completed over.
                    </p>
                  </div>
                </Card>
              </div>
            </div>
          </>
        )}
      </div>
    </Layout>
  );
}
