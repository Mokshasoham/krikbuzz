import { Database } from 'lucide-react';
import { AskMatchPanel } from '../components/AskMatchPanel.jsx';
import { Layout } from '../components/Layout.jsx';
import { ScoreboardCard } from '../components/ScoreboardCard.jsx';
import { Card, ErrorBanner, LoadingSpinner, SectionTitle } from '../components/UI.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';

export default function AskMatchPage() {
  const { match, lastScoreFlashAt, initialLoading, apiError, refreshMatch } = useMatchSocket();

  return (
    <Layout>
      <div className="space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-400">
            Verified AI Assistant
          </p>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Ask the Match
          </h1>
        </div>

        <ErrorBanner message={apiError} onRetry={refreshMatch} />
        {initialLoading && !match ? (
          <LoadingSpinner label="Loading match assistant..." />
        ) : (
          <>
            {match && <ScoreboardCard match={match} lastScoreFlashAt={lastScoreFlashAt} />}

        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <AskMatchPanel />
          </div>

          <div className="space-y-4 lg:col-span-4">
            <Card className="p-4 sm:p-5">
              <SectionTitle icon={Database} title="Current Grounded Facts" />
              <dl className="mt-3 space-y-2.5 text-xs">
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <dt className="text-slate-400">Stored Deliveries</dt>
                  <dd className="font-mono font-semibold text-white tabular-nums">
                    {match?.scoreboard?.totalDeliveries ?? 0}
                  </dd>
                </div>
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <dt className="text-slate-400">Top Scorer</dt>
                  <dd className="font-semibold text-emerald-300">
                    {match?.topScorer
                      ? `${match.topScorer.name} (${match.topScorer.runs})`
                      : 'None yet'}
                  </dd>
                </div>
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <dt className="text-slate-400">Top Bowler</dt>
                  <dd className="font-semibold text-sky-300">
                    {match?.topBowler
                      ? `${match.topBowler.name} (${match.topBowler.wickets}w)`
                      : 'None yet'}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Boundaries (4s / 6s)</dt>
                  <dd className="font-mono text-white tabular-nums">
                    {match?.scoreboard?.boundaries?.fours ?? 0} /{' '}
                    {match?.scoreboard?.boundaries?.sixes ?? 0}
                  </dd>
                </div>
              </dl>
              <p className="mt-3 text-[11px] text-slate-500">
                Gemini only phrases natural-language responses from these backend-verified facts.
                Questions outside stored match data are refused.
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
