import { Gauge, ShieldCheck } from 'lucide-react';
import { ChatPanel } from '../components/ChatPanel.jsx';
import { Layout } from '../components/Layout.jsx';
import { ScoreboardCard } from '../components/ScoreboardCard.jsx';
import { Card, ErrorBanner, LoadingSpinner, SectionTitle } from '../components/UI.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';

export default function ChatPage() {
  const { match, lastScoreFlashAt, initialLoading, apiError, refreshMatch } = useMatchSocket();

  return (
    <Layout>
      <div className="space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
            Community Stream
          </p>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Live Fan Chat
          </h1>
        </div>

        <ErrorBanner message={apiError} onRetry={refreshMatch} />
        {initialLoading && !match ? (
          <LoadingSpinner label="Loading live fan chat..." />
        ) : (
          <>
            {match && <ScoreboardCard match={match} lastScoreFlashAt={lastScoreFlashAt} />}

        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <ChatPanel tall />
          </div>

          <div className="space-y-4 lg:col-span-4">
            <Card className="p-4 sm:p-5">
              <SectionTitle icon={ShieldCheck} title="Gemini AI Moderation" />
              <p className="mt-3 text-xs leading-relaxed text-slate-300">
                Every message passes through server-side moderation before it is saved to MongoDB or
                broadcast over WebSocket. Abusive content is rejected with{' '}
                <code className="text-rose-300">HTTP 422</code> and never stored.
              </p>
            </Card>

            <Card className="p-4 sm:p-5">
              <SectionTitle icon={Gauge} title="Rate Limiting" />
              <p className="mt-3 text-xs leading-relaxed text-slate-300">
                A sliding-window limiter caps chat at{' '}
                <strong className="text-white">5 messages per user per 10 seconds</strong>. Excess
                requests receive <code className="text-amber-300">HTTP 429</code> with a{' '}
                <code>Retry-After</code> header.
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
