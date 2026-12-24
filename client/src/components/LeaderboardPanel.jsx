import { AnimatePresence, motion } from 'framer-motion';
import { Award, Trophy } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';
import { SPRING_SNAPPY } from './MotionPrimitives.jsx';
import { Card, EmptyState, SectionTitle } from './UI.jsx';

export function LeaderboardPanel({ limit = 10 }) {
  const { leaderboard } = useMatchSocket();
  const { user } = useAuth();
  const rows = leaderboard.slice(0, limit);

  return (
    <Card className="p-4 sm:p-5">
      <SectionTitle
        icon={Trophy}
        tone="amber"
        title="Live Leaderboard"
        subtitle="Auto-updated after every completed over"
      />

      <div className="mt-4 space-y-2">
        {rows.length === 0 ? (
          <EmptyState
            icon={Award}
            title="No scored predictions yet"
            description="Lock a next-over prediction to claim the #1 spot on the live board."
          />
        ) : (
          <AnimatePresence initial={false}>
            {rows.map((entry) => {
              const isMe = user?.id === entry.userId;
              const rankBadge =
                entry.rank === 1
                  ? 'bg-[#c6ff00] text-[#050506] border-[#d6ff47] shadow-[0_0_12px_rgba(198,255,0,0.35)]'
                  : entry.rank === 2
                  ? 'bg-zinc-200/15 text-white border-zinc-300/35'
                  : entry.rank === 3
                  ? 'bg-[#ffb800]/18 text-[#ffd059] border-[#ffb800]/40'
                  : 'bg-white/[0.04] text-zinc-400 border-white/10';

              return (
                <motion.div
                  key={entry.userId}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={SPRING_SNAPPY}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 transition-colors ${
                    isMe
                      ? 'border-[#c6ff00]/40 bg-[#c6ff00]/[0.07]'
                      : entry.rank === 1
                      ? 'border-[#c6ff00]/22 bg-white/[0.025]'
                      : 'border-white/[0.06] bg-[#090b0e]/85 hover:border-white/12'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-bold tabular-nums ${rankBadge}`}
                    >
                      {entry.rank}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-white">
                        {entry.name}{' '}
                        {isMe && (
                          <span className="ml-1 rounded bg-[#c6ff00]/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#c6ff00] uppercase">
                            You
                          </span>
                        )}
                      </p>
                      <p className="font-mono text-[10px] text-zinc-500 tabular-nums">
                        {entry.exactHits} exact • {entry.adjacentHits} close • {entry.predictionsCount} picks
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <span
                      className={`font-score text-2xl font-bold leading-none tabular-nums ${
                        entry.rank === 1 ? 'text-[#c6ff00]' : 'text-white'
                      }`}
                    >
                      {entry.points}
                    </span>
                    <span className="ml-1 font-mono text-[9px] text-zinc-500 uppercase">pts</span>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>
    </Card>
  );
}
