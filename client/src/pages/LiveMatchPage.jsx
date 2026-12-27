import { AnimatePresence, motion } from 'framer-motion';
import { BarChart2, FileText, ListChecks, Radio, Users } from 'lucide-react';
import { Suspense, lazy, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BallFeed } from '../components/BallFeed.jsx';
import { ChatPanel } from '../components/ChatPanel.jsx';
import { Layout } from '../components/Layout.jsx';
import { LeaderboardPanel } from '../components/LeaderboardPanel.jsx';
import { LiveMatchSwitcher } from '../components/LiveMatchSwitcher.jsx';
import {
  BROADCAST_EASE,
  FeedSkeleton,
  SPRING_SNAPPY,
  ScoreboardSkeleton,
} from '../components/MotionPrimitives.jsx';
import { PredictionPanel } from '../components/PredictionPanel.jsx';
import { ScoreboardCard } from '../components/ScoreboardCard.jsx';
import { TeamLogo } from '../components/TeamLogo.jsx';
import { Card, ErrorBanner, LoadingSpinner, SectionTitle } from '../components/UI.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';

const RunRateChart = lazy(() =>
  import('../components/RunRateChart.jsx').then((m) => ({ default: m.RunRateChart }))
);

function ScorecardTable({ match }) {
  const [selectedInnings, setSelectedInnings] = useState(match?.innings || 1);
  const scorecard = match?.scorecards?.[selectedInnings];
  const innMeta = match?.inningsSummary?.[selectedInnings];

  if (!scorecard) return null;

  return (
    <Card className="p-4 sm:p-5">
      <SectionTitle
        icon={Users}
        tone="steel"
        title="Full Scorecard"
        subtitle="Live batting and bowling figures"
        action={
          <div className="flex rounded-lg border border-[#384358] bg-[#1B2438] p-0.5 font-mono text-[11px]">
            {[1, 2].map((inn) => {
              const active = selectedInnings === inn;
              const isLiveInn = match?.innings === inn && match?.status !== 'completed';
              return (
                <button
                  key={inn}
                  type="button"
                  onClick={() => setSelectedInnings(inn)}
                  className={`relative flex items-center gap-1.5 rounded-md px-3 py-1 font-semibold transition ${
                    active ? 'text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="scorecard-inn-tab"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-md bg-[#B51A2B]"
                    />
                  )}
                  <span className="relative z-10">INN {inn}</span>
                  {isLiveInn && (
                    <span
                      className={`relative z-10 h-1.5 w-1.5 rounded-full ${
                        active ? 'bg-white' : 'bg-[#B51A2B] live-dot'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        }
      />

      {innMeta && (
        <div className="mt-4 flex items-center gap-2.5 rounded-lg border border-[#384358] bg-[#1B2438] px-3 py-2">
          <TeamLogo code={innMeta.battingShortName} name={innMeta.battingTeam} size="xs" />
          <span className="font-display text-sm font-semibold text-white">
            {innMeta.battingTeam}
          </span>
          <span className="ml-auto font-mono text-xs font-bold text-slate-200 tabular-nums">
            {innMeta.runs}/{innMeta.wickets} ({innMeta.overs} ov)
          </span>
        </div>
      )}

      <div className="mt-4 space-y-5">
        <div>
          <h3 className="mb-2 font-mono text-[10px] font-bold tracking-[0.12em] text-slate-400 uppercase">
            Batting
          </h3>
          {scorecard.batting.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[#384358] py-4 text-center text-xs text-slate-500">
              No batting entries yet for innings {selectedInnings}.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[440px] text-left text-xs">
                <thead className="border-b border-[#384358] font-mono text-[10px] tracking-wider text-slate-400 uppercase">
                  <tr>
                    <th className="py-2 pr-2">Batter</th>
                    <th className="px-2 py-2">Status</th>
                    <th className="px-2 py-2 text-right">R</th>
                    <th className="px-2 py-2 text-right">B</th>
                    <th className="px-2 py-2 text-right">4s</th>
                    <th className="px-2 py-2 text-right">6s</th>
                    <th className="py-2 pl-2 text-right">SR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#384358]/70 tabular-nums">
                  {scorecard.batting.map((b) => (
                    <tr key={b.name} className="transition-colors hover:bg-[#384358]/55">
                      <td className="py-2.5 pr-2 font-semibold text-white">{b.name}</td>
                      <td className="px-2 py-2.5 text-slate-400">
                        {b.out ? (
                          <span className="text-[#FFA586]">{b.dismissal}</span>
                        ) : (
                          <span className="font-mono text-[10px] font-semibold text-[#FFA586] uppercase">
                            not out
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono font-bold text-white">
                        {b.runs}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono text-slate-400">{b.balls}</td>
                      <td className="px-2 py-2.5 text-right font-mono text-[#FFA586]">{b.fours}</td>
                      <td className="px-2 py-2.5 text-right font-mono text-[#FFA586]">{b.sixes}</td>
                      <td className="py-2.5 pl-2 text-right font-mono text-slate-300">
                        {b.strikeRate}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div>
          <h3 className="mb-2 font-mono text-[10px] font-bold tracking-[0.12em] text-slate-400 uppercase">
            Bowling
          </h3>
          {scorecard.bowling.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[#384358] py-4 text-center text-xs text-slate-500">
              No bowling entries yet for innings {selectedInnings}.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[380px] text-left text-xs">
                <thead className="border-b border-[#384358] font-mono text-[10px] tracking-wider text-slate-400 uppercase">
                  <tr>
                    <th className="py-2 pr-2">Bowler</th>
                    <th className="px-2 py-2 text-right">O</th>
                    <th className="px-2 py-2 text-right">R</th>
                    <th className="px-2 py-2 text-right">W</th>
                    <th className="py-2 pl-2 text-right">Econ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#384358]/70 tabular-nums">
                  {scorecard.bowling.map((w) => (
                    <tr key={w.name} className="transition-colors hover:bg-[#384358]/55">
                      <td className="py-2.5 pr-2 font-semibold text-white">{w.name}</td>
                      <td className="px-2 py-2.5 text-right font-mono text-slate-300">{w.overs}</td>
                      <td className="px-2 py-2.5 text-right font-mono text-slate-300">
                        {w.runsConceded}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono font-bold text-[#FFA586]">
                        {w.wickets}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono text-[#FFA586]">
                        {w.economy}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

const CENTER_TABS = [
  { id: 'commentary', label: 'Ball-by-Ball', shortLabel: 'Commentary', icon: Radio },
  { id: 'scorecard', label: 'Full Scorecard', shortLabel: 'Scorecard', icon: ListChecks },
  { id: 'chart', label: 'Run Rate Chart', shortLabel: 'Run Rate', icon: BarChart2 },
];

export default function LiveMatchPage() {
  const { id: routeMatchId } = useParams();
  const {
    matchId,
    setActiveMatchId,
    match,
    currentCycleBalls,
    initialLoading,
    apiError,
    lastScoreFlashAt,
    refreshMatch,
  } = useMatchSocket();
  const [centerTab, setCenterTab] = useState('commentary');

  useEffect(() => {
    if (
      routeMatchId &&
      routeMatchId !== matchId &&
      routeMatchId !== 'aus-nz-3rd-test-2026' &&
      routeMatchId !== 'sa-eng-2nd-test-2026'
    ) {
      setActiveMatchId(routeMatchId);
    } else if (!routeMatchId && matchId !== 'demo') {
      setActiveMatchId('demo');
    }
  }, [routeMatchId, matchId, setActiveMatchId]);

  return (
    <Layout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FFA586]/30 bg-[#541A2E]/45 px-3.5 py-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded-full bg-[#B51A2B] px-2 py-0.5 font-mono text-[9px] font-bold tracking-wider text-white uppercase">
              Simulated
            </span>
            <span className="font-medium text-slate-200">
              Demo Match Simulation — not an official stadium feed
            </span>
          </div>
          <Link
            to="/"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#384358] bg-[#242F49] px-3 py-1 font-mono text-[10px] font-semibold text-[#FFA586] transition hover:border-[#FFA586]/50 hover:text-white"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Real Live Matches →
          </Link>
        </div>

        <LiveMatchSwitcher />

        <ErrorBanner message={apiError} onRetry={refreshMatch} />

        {initialLoading && !match ? (
          <div className="grid gap-5 xl:grid-cols-12">
            <div className="space-y-5 xl:col-span-8">
              <ScoreboardSkeleton />
              <FeedSkeleton rows={4} />
            </div>
            <div className="space-y-5 xl:col-span-4">
              <FeedSkeleton rows={2} />
            </div>
          </div>
        ) : (
          <div className="grid gap-5 xl:grid-cols-12">
            <div className="min-w-0 space-y-5 xl:col-span-8">
              {match && (
                <ScoreboardCard
                  match={match}
                  lastScoreFlashAt={lastScoreFlashAt}
                  balls={currentCycleBalls}
                />
              )}

              <div
                role="tablist"
                aria-label="Live match view"
                className="grid grid-cols-3 gap-1 rounded-xl border border-[#384358] bg-[#1B2438] p-1 sm:flex sm:w-fit sm:items-center sm:gap-1.5"
              >
                {CENTER_TABS.map(({ id, label, shortLabel, icon: Icon }) => {
                  const active = centerTab === id;
                  return (
                    <button
                      key={id}
                      role="tab"
                      type="button"
                      aria-selected={active}
                      onClick={() => setCenterTab(id)}
                      className={`relative flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[11px] font-semibold transition-colors sm:px-3.5 sm:text-xs ${
                        active ? 'text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="live-center-tab"
                          transition={SPRING_SNAPPY}
                          className="absolute inset-0 rounded-lg bg-[#B51A2B]"
                        />
                      )}
                      <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="relative z-10 sm:hidden">{shortLabel}</span>
                      <span className="relative z-10 hidden sm:inline">{label}</span>
                    </button>
                  );
                })}
              </div>

              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={centerTab}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: BROADCAST_EASE }}
                  className="space-y-5"
                >
                  {centerTab === 'commentary' && (
                    <>
                      <BallFeed balls={currentCycleBalls} maxItems={35} />
                      <Suspense fallback={<LoadingSpinner label="Loading momentum chart..." />}>
                        <RunRateChart match={match} />
                      </Suspense>
                    </>
                  )}
                  {centerTab === 'scorecard' && <ScorecardTable match={match} />}
                  {centerTab === 'chart' && (
                    <Suspense fallback={<LoadingSpinner label="Loading momentum chart..." />}>
                      <RunRateChart match={match} />
                    </Suspense>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="min-w-0 space-y-5 xl:col-span-4">
              <PredictionPanel compact />
              <LeaderboardPanel limit={6} />
              <ChatPanel />
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
