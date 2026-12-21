import { Award, Trophy } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';
import { Card, EmptyState, SectionTitle } from './UI.jsx';

export function LeaderboardPanel({ limit = 10 }) {
  const { leaderboard } = useMatchSocket();
  const { user } = useAuth();
  const rows = leaderboard.slice(0, limit);

  return (
    <Card className="p-4 sm:p-5">
      <SectionTitle
        icon={Trophy}
        title="Live Leaderboard"
        subtitle="Auto-updated after every completed over"
      />

      <div className="mt-4 space-y-2">
        {rows.length === 0 ? (
          <EmptyState
            icon={Award}
            title="No scored predictions yet"
            description="Submit a next-over prediction to claim the #1 spot on the live board."
          />
        ) : (
          rows.map((entry) => {
            const isMe = user?.id === entry.userId;
            const rankBadge =
              entry.rank === 1
                ? 'bg-amber-400/20 text-amber-300 border-amber-400/40'
                : entry.rank === 2
                ? 'bg-slate-300/15 text-slate-200 border-slate-400/35'
                : entry.rank === 3
                ? 'bg-orange-500/15 text-orange-300 border-orange-500/35'
                : 'bg-slate-800/80 text-slate-400 border-slate-700/70';

            return (
              <div
                key={entry.userId}
                className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 transition ${
                  isMe
                    ? 'border-emerald-500/40 bg-emerald-500/10'
                    : 'border-slate-800/80 bg-slate-900/50'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-bold tabular-nums ${rankBadge}`}
                  >
                    {entry.rank}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">
                      {entry.name} {isMe && <span className="text-[10px] text-emerald-400">(You)</span>}
                    </p>
                    <p className="text-[10px] text-slate-400 tabular-nums">
                      {entry.exactHits} exact • {entry.adjacentHits} close • {entry.predictionsCount} picks
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-mono text-base font-bold text-emerald-400 tabular-nums">
                    {entry.points}
                  </span>
                  <span className="ml-1 text-[10px] text-slate-500">pts</span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </Card>
  );
}
