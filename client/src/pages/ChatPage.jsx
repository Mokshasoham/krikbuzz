import { Gauge, ShieldCheck } from 'lucide-react';
import { ChatPanel } from '../components/ChatPanel.jsx';
import { Layout } from '../components/Layout.jsx';
import { LiveMatchSwitcher } from '../components/LiveMatchSwitcher.jsx';
import { ScoreboardSkeleton } from '../components/MotionPrimitives.jsx';
import { ScoreboardCard } from '../components/ScoreboardCard.jsx';
import { Card, ErrorBanner, SectionTitle } from '../components/UI.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';

export default function ChatPage() {
  const { match, currentCycleBalls, lastScoreFlashAt, initialLoading, apiError, refreshMatch } =
    useMatchSocket();

  return (
    <Layout>
      <div className="space-y-5">
        <div>
          <p className="font-mono text-[10px] font-bold tracking-[0.14em] text-[#FFA586] uppercase">
            Community Stream
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Live Fan Chat
          </h1>
        </div>

        <LiveMatchSwitcher navigateOnSwitch={false} />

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
                <ChatPanel tall />
              </div>

              <div className="min-w-0 space-y-4 lg:col-span-4">
                <Card className="p-4 sm:p-5">
                  <SectionTitle icon={ShieldCheck} tone="peach" title="Community Guidelines" />
                  <p className="mt-3 text-xs leading-relaxed text-slate-400">
                    Keep the banter respectful and focused on the game. Abusive or offensive
                    messages are automatically filtered and never posted to the match feed.
                  </p>
                </Card>

                <Card className="p-4 sm:p-5">
                  <SectionTitle icon={Gauge} tone="burgundy" title="Fair-Play Pacing" />
                  <p className="mt-3 text-xs leading-relaxed text-slate-400">
                    To keep the conversation readable for everyone during big moments, fans can post
                    up to <strong className="text-white">5 messages every 10 seconds</strong>.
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
