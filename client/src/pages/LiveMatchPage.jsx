import { BarChart2, Users } from 'lucide-react';
import { Suspense, lazy, useState } from 'react';
import { BallFeed } from '../components/BallFeed.jsx';
import { ChatPanel } from '../components/ChatPanel.jsx';
import { Layout } from '../components/Layout.jsx';
import { LeaderboardPanel } from '../components/LeaderboardPanel.jsx';
import { PredictionPanel } from '../components/PredictionPanel.jsx';
import { ScoreboardCard } from '../components/ScoreboardCard.jsx';
import { Card, ErrorBanner, LoadingSpinner, SectionTitle } from '../components/UI.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';

const RunRateChart = lazy(() =>
  import('../components/RunRateChart.jsx').then((m) => ({ default: m.RunRateChart }))
);

function ScorecardTable({ match }) {
  const [selectedInnings, setSelectedInnings] = useState(match?.innings || 1);
  const scorecard = match?.scorecards?.[selectedInnings];

  if (!scorecard) return null;

  return (
    <Card className="p-4 sm:p-5">
      <SectionTitle
        icon={Users}
        title="Full Scorecard"
        subtitle="Calculated directly from persisted MongoDB deliveries"
        action={
          <div className="flex rounded-xl border border-slate-800 bg-slate-900 p-0.5 text-xs">
            {[1, 2].map((inn) => (
              <button
                key={inn}
                type="button"
                onClick={() => setSelectedInnings(inn)}
                className={`rounded-lg px-3 py-1 font-medium transition ${
                  selectedInnings === inn
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Inn {inn}
              </button>
            ))}
          </div>
        }
      />

      <div className="mt-4 space-y-4">
        {/* Batting */}
        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Batting
          </h3>
          {scorecard.batting.length === 0 ? (
            <p className="text-xs text-slate-500">No batting entries yet for innings {selectedInnings}.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-xs">
                <thead className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-2 pr-2">Batter</th>
                    <th className="py-2 px-2">Status</th>
                    <th className="py-2 px-2 text-right">R</th>
                    <th className="py-2 px-2 text-right">B</th>
                    <th className="py-2 px-2 text-right">4s</th>
                    <th className="py-2 px-2 text-right">6s</th>
                    <th className="py-2 pl-2 text-right">SR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 tabular-nums">
                  {scorecard.batting.map((b) => (
                    <tr key={b.name} className="hover:bg-slate-800/30">
                      <td className="py-2 pr-2 font-semibold text-white">{b.name}</td>
                      <td className="py-2 px-2 text-slate-400">
                        {b.out ? (
                          <span className="text-rose-300">{b.dismissal}</span>
                        ) : (
                          <span className="text-emerald-400">not out</span>
                        )}
                      </td>
                      <td className="py-2 px-2 text-right font-mono font-bold text-white">{b.runs}</td>
                      <td className="py-2 px-2 text-right font-mono text-slate-300">{b.balls}</td>
                      <td className="py-2 px-2 text-right font-mono text-slate-400">{b.fours}</td>
                      <td className="py-2 px-2 text-right font-mono text-slate-400">{b.sixes}</td>
                      <td className="py-2 pl-2 text-right font-mono text-slate-300">{b.strikeRate}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Bowling */}
        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Bowling
          </h3>
          {scorecard.bowling.length === 0 ? (
            <p className="text-xs text-slate-500">No bowling entries yet for innings {selectedInnings}.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[380px] text-left text-xs">
                <thead className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-2 pr-2">Bowler</th>
                    <th className="py-2 px-2 text-right">O</th>
                    <th className="py-2 px-2 text-right">R</th>
                    <th className="py-2 px-2 text-right">W</th>
                    <th className="py-2 pl-2 text-right">Econ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 tabular-nums">
                  {scorecard.bowling.map((w) => (
                    <tr key={w.name} className="hover:bg-slate-800/30">
                      <td className="py-2 pr-2 font-semibold text-white">{w.name}</td>
                      <td className="py-2 px-2 text-right font-mono text-slate-300">{w.overs}</td>
                      <td className="py-2 px-2 text-right font-mono text-slate-300">{w.runsConceded}</td>
                      <td className="py-2 px-2 text-right font-mono font-bold text-emerald-400">{w.wickets}</td>
                      <td className="py-2 pl-2 text-right font-mono text-slate-300">{w.economy}</td>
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

export default function LiveMatchPage() {
  const { match, currentCycleBalls, initialLoading, apiError, lastScoreFlashAt, refreshMatch } =
    useMatchSocket();
  const [centerTab, setCenterTab] = useState('commentary'); // commentary | scorecard | chart

  return (
    <Layout>
      <div className="space-y-5">
        <ErrorBanner message={apiError} onRetry={refreshMatch} />

        {initialLoading && !match ? (
          <LoadingSpinner label="Connecting to live match stream..." />
        ) : (
          <div className="grid gap-5 xl:grid-cols-12">
            {/* Central Scoreboard & Feed */}
            <div className="space-y-5 xl:col-span-8">
              {match && <ScoreboardCard match={match} lastScoreFlashAt={lastScoreFlashAt} />}

              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {[
                  { id: 'commentary', label: 'Ball-by-Ball & AI' },
                  { id: 'scorecard', label: 'Scorecard' },
                  { id: 'chart', label: 'Run Rate Chart', icon: BarChart2 },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCenterTab(tab.id)}
                    className={`shrink-0 rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                      centerTab === tab.id
                        ? 'border-emerald-500/40 bg-emerald-500/16 text-emerald-300'
                        : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {centerTab === 'commentary' && (
                <>
                  <BallFeed balls={currentCycleBalls} maxItems={35} />
                  <Suspense fallback={<LoadingSpinner label="Loading chart..." />}>
                    <RunRateChart match={match} />
                  </Suspense>
                </>
              )}
              {centerTab === 'scorecard' && <ScorecardTable match={match} />}
              {centerTab === 'chart' && (
                <Suspense fallback={<LoadingSpinner label="Loading chart..." />}>
                  <RunRateChart match={match} />
                </Suspense>
              )}
            </div>

            {/* Right Sidebar: Predictions, Leaderboard & Quick Chat */}
            <div className="space-y-5 xl:col-span-4">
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
