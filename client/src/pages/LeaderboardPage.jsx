import { Crown, Trophy } from 'lucide-react';
import { Layout } from '../components/Layout.jsx';
import { LeaderboardPanel } from '../components/LeaderboardPanel.jsx';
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
          <p className="font-mono text-[10px] font-bold tracking-[0.16em] text-[#ffb800] uppercase">
            Live Rankings
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Prediction Leaderboard
          </h1>
          <p className="mt-1 text-xs text-zinc-400">
            {match?.title || 'India vs Australia'} • Real-time updates after every completed over.
          </p>
        </div>

        <ErrorBanner message={apiError} onRetry={refreshMatch} />

        {initialLoading && !match ? (
          <FeedSkeleton rows={5} />
        ) : (
          <>
            {/* Top 3 Broadcast Podium Strip */}
            {topThree.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-3">
                {topThree.map((entry) => {
                  const style =
                    entry.rank === 1
                      ? 'border-[#c6ff00]/35 bg-[#c6ff00]/[0.05]'
                      : entry.rank === 2
                      ? 'border-zinc-300/20 bg-white/[0.03]'
                      : 'border-[#ffb800]/28 bg-[#ffb800]/[0.04]';
                  const numColor =
                    entry.rank === 1
                      ? 'text-[#c6ff00]'
                      : entry.rank === 2
                      ? 'text-zinc-200'
                      : 'text-[#ffb800]';

                  return (
                    <div
                      key={entry.userId}
                      className={`glass-panel rounded-xl border p-4 ${style}`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`font-mono text-[10px] font-bold tracking-wider uppercase ${numColor}`}>
                          Rank #{entry.rank}
                        </span>
                        {entry.rank === 1 && (
                          <Crown className="h-4 w-4 text-[#c6ff00]" aria-hidden="true" />
                        )}
                      </div>
                      <p className="font-display mt-2 truncate text-base font-bold text-white">
                        {entry.name}
                      </p>
                      <div className="mt-1 flex items-baseline justify-between">
                        <span className={`font-score text-3xl font-extrabold leading-none tabular-nums ${numColor}`}>
                          {entry.points}
                          <span className="ml-1 font-mono text-[10px] font-medium text-zinc-500 uppercase">
                            pts
                          </span>
                        </span>
                        <span className="font-mono text-[10px] text-zinc-500 tabular-nums">
                          {entry.exactHits}E • {entry.adjacentHits}C
                        </span>
                      </div>
                    </div>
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
                  <SectionTitle icon={Trophy} tone="amber" title="Rankings Breakdown" />
                  <div className="mt-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#090b0e] p-3">
                      <span className="text-zinc-400">Total Ranked Fans</span>
                      <span className="font-mono font-bold text-white tabular-nums">
                        {leaderboard.length}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#090b0e] p-3">
                      <span className="text-zinc-400">Exact Bucket Match</span>
                      <span className="font-mono font-bold text-[#c6ff00]">+10 pts</span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#090b0e] p-3">
                      <span className="text-zinc-400">Adjacent Bucket</span>
                      <span className="font-mono font-bold text-[#ffb800]">+3 pts</span>
                    </div>
                    <p className="pt-1 text-[11px] leading-relaxed text-zinc-500">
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
