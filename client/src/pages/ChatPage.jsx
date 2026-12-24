import { Gauge, ShieldCheck } from 'lucide-react';
import { ChatPanel } from '../components/ChatPanel.jsx';
import { Layout } from '../components/Layout.jsx';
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
          <p className="font-mono text-[10px] font-bold tracking-[0.16em] text-[#00e5ff] uppercase">
            Community Stream
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Live Fan Chat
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
                <ChatPanel tall />
              </div>

              <div className="min-w-0 space-y-4 lg:col-span-4">
                <Card className="p-4 sm:p-5">
                  <SectionTitle icon={ShieldCheck} tone="lime" title="Gemini AI Moderation" />
                  <p className="mt-3 text-xs leading-relaxed text-zinc-400">
                    Every submitted message runs through server-side moderation before persistence or
                    WebSocket broadcast. Abusive content is rejected with{' '}
                    <code className="rounded bg-[#ff3b5c]/15 px-1 py-0.5 text-[#ff8fa3]">
                      HTTP 422
                    </code>{' '}
                    and never saved.
                  </p>
                </Card>

                <Card className="p-4 sm:p-5">
                  <SectionTitle icon={Gauge} tone="amber" title="Rate Limiting" />
                  <p className="mt-3 text-xs leading-relaxed text-zinc-400">
                    A sliding-window limiter caps chat at{' '}
                    <strong className="text-white">5 messages per user per 10 seconds</strong>.
                    Excess requests receive{' '}
                    <code className="rounded bg-[#ffb800]/15 px-1 py-0.5 text-[#ffd15c]">
                      HTTP 429
                    </code>{' '}
                    with a <code>Retry-After</code> header.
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
