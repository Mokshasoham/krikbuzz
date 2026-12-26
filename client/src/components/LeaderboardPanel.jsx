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
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : entry.rank === 2
                  ? 'bg-slate-300/20 text-white border-slate-400/40'
                  : entry.rank === 3
                  ? 'bg-orange-600/25 text-orange-300 border-orange-500/40'
                  : 'bg-slate-800 text-slate-400 border-slate-700';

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
                      ? 'border-emerald-500/40 bg-emerald-500/10'
                      : entry.rank === 1
                      ? 'border-amber-500/25 bg-[#171a22]'
                      : 'border-slate-800 bg-[#0f131b] hover:border-slate-700'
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
                          <span className="ml-1 rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-300 uppercase">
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
                        entry.rank === 1 ? 'text-amber-400' : 'text-white'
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
