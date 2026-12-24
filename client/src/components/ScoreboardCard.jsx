import { Flame, Shield, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getBallBadgeTone } from '../lib/format.js';

export function ScoreboardCard({ match, lastScoreFlashAt = 0 }) {
  const [isFlashing, setIsFlashing] = useState(false);

  // Trigger highlight pulse via CSS class toggle instead of remounting the DOM tree.
  useEffect(() => {
    if (!lastScoreFlashAt) return;
    setIsFlashing(true);
    const timer = setTimeout(() => setIsFlashing(false), 900);
    return () => clearTimeout(timer);
  }, [lastScoreFlashAt]);

  const sb = match?.scoreboard;
  if (!sb) return null;

  const inn1 = match?.inningsSummary?.[1];
  const lastSix = sb.lastSix || [];

  return (
    <section
      aria-label="Live match scoreboard"
      aria-live="polite"
      className={`relative overflow-hidden rounded-2xl border border-slate-800/90 bg-gradient-to-br from-[#0e1a2f] via-[#0a1324] to-[#07101f] p-5 sm:p-6 shadow-[0_18px_48px_rgba(0,0,0,0.45)] transition-shadow duration-500 ${
        isFlashing ? 'flash-score' : ''
      }`}
    >
      {/* Subtle decorative glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-emerald-500/12 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-sky-500/10 blur-3xl"
      />

      <div className="relative flex flex-col gap-5">
        {/* Top Row: Match Meta */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/14 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 live-dot" />
              {match.status === 'completed' ? 'COMPLETED' : 'LIVE'}
            </span>
            <span className="rounded-full border border-slate-700/80 bg-slate-900/70 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
              {match.format || 'T20'} • Innings {sb.innings}
            </span>
            <span className="rounded-full border border-slate-700/80 bg-slate-900/70 px-2.5 py-0.5 text-[11px] font-mono text-slate-400 tabular-nums">
              Cycle #{match.cycle || 1}
            </span>
            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
              Simulated Match
            </span>
          </div>

          <span className="text-xs text-slate-400">{match.venue}</span>
        </div>

        {/* Center Row: Teams & Hero Score */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              <Shield className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span>
                {sb.battingTeam} vs {sb.bowlingTeam}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-baseline gap-3">
              <span className="font-display text-2xl font-bold tracking-tight text-slate-200 sm:text-3xl">
                {sb.battingShortName}
              </span>
              <span className="font-display text-5xl font-bold leading-none tracking-tight text-white sm:text-6xl tabular-nums">
                {sb.runs}
                <span className="text-emerald-400">/</span>
                {sb.wickets}
              </span>
              <span className="font-mono text-lg font-medium text-slate-300 sm:text-xl tabular-nums">
                ({sb.overs} <span className="text-xs uppercase text-slate-400">ov</span>)
              </span>
            </div>

            {sb.innings === 2 && inn1 && (
              <p className="mt-2 text-xs text-slate-300">
                {inn1.battingShortName} 1st inn:{' '}
                <span className="font-mono font-semibold text-white tabular-nums">
                  {inn1.runs}/{inn1.wickets} ({inn1.overs})
                </span>{' '}
                • Target:{' '}
                <span className="font-mono font-semibold text-amber-300 tabular-nums">
                  {sb.target}
                </span>
                {match.status !== 'completed' && sb.remainingRuns !== null && (
                  <>
                    {' '}
                    • Need{' '}
                    <span className="font-semibold text-emerald-300 tabular-nums">
                      {sb.remainingRuns}
                    </span>{' '}
                    off{' '}
                    <span className="font-semibold text-white tabular-nums">
                      {sb.remainingBalls}
                    </span>{' '}
                    balls
                  </>
                )}
              </p>
            )}

            {match.result && match.status === 'completed' && (
              <div className="mt-3 inline-flex items-center gap-2 rounded-xl border border-amber-500/35 bg-amber-500/12 px-3 py-1.5 text-sm font-semibold text-amber-200">
                <Trophy className="h-4 w-4 text-amber-400" aria-hidden="true" />
                {match.result}
              </div>
            )}
          </div>

          {/* Right KPI Strip */}
          <div className="grid grid-cols-3 gap-2.5 sm:min-w-[260px]">
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                CRR
              </p>
              <p className="mt-0.5 font-mono text-lg font-bold text-emerald-400 tabular-nums">
                {Number(sb.runRate || 0).toFixed(2)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {sb.innings === 2 ? 'RRR' : 'Extras'}
              </p>
              <p className="mt-0.5 font-mono text-lg font-bold text-sky-300 tabular-nums">
                {sb.innings === 2
                  ? Number(sb.requiredRunRate || 0).toFixed(2)
                  : sb.extras || 0}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                4s / 6s
              </p>
              <p className="mt-0.5 font-mono text-lg font-bold text-white tabular-nums">
                {sb.boundaries?.fours ?? 0}
                <span className="text-slate-500">/</span>
                {sb.boundaries?.sixes ?? 0}
              </p>
            </div>
          </div>
        </div>

        {/* Last Six Deliveries Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <Flame className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            <span>Last 6 Deliveries</span>
          </div>

          <div className="flex flex-wrap items-center gap-2" aria-label="Last six deliveries">
            {lastSix.length === 0 ? (
              <span className="text-xs text-slate-500">Waiting for first delivery...</span>
            ) : (
              lastSix.map((item, idx) => (
                <span
                  key={`${item.seq}-${idx}`}
                  title={`Seq #${item.seq}`}
                  className={`flex h-9 min-w-[2.25rem] items-center justify-center rounded-full border px-2 font-mono text-xs font-bold tabular-nums transition ${getBallBadgeTone(
                    item
                  )} ${idx === lastSix.length - 1 ? 'ring-2 ring-emerald-400/50 scale-105' : ''}`}
                >
                  {item.badge ?? item.runs ?? 0}
                </span>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
