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
        tone="burgundy"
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
                  ? 'bg-[#FFA586] text-[#161E2F] border-[#FFA586]'
                  : entry.rank === 2
                  ? 'bg-[#384358]/80 text-white border-slate-400/40'
                  : entry.rank === 3
                  ? 'bg-[#541A2E]/75 text-[#FFA586] border-[#FFA586]/30'
                  : 'bg-[#384358] text-slate-400 border-[#384358]';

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
                      ? 'border-[#FFA586]/40 bg-[#FFA586]/12'
                      : entry.rank === 1
                      ? 'border-[#FFA586]/35 bg-[#1B2438]'
                      : 'border-[#384358] bg-[#1B2438] hover:border-[#384358]'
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
                          <span className="ml-1 rounded bg-[#FFA586]/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#FFA586] uppercase">
                            You
                          </span>
                        )}
                      </p>
                      <p className="font-mono text-[10px] text-slate-400 tabular-nums">
                        {entry.exactHits} exact • {entry.adjacentHits} close • {entry.predictionsCount} picks
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <span
                      className={`font-score text-2xl font-bold leading-none tabular-nums ${
                        entry.rank === 1 ? 'text-[#FFA586]' : 'text-white'
                      }`}
                    >
                      {entry.points}
                    </span>
                    <span className="ml-1 font-mono text-[9px] text-slate-500 uppercase">pts</span>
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
