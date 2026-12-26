import { AnimatePresence, motion } from 'framer-motion';
import { Radio, Sparkles } from 'lucide-react';
import { getBallBadgeTone, getBallOverLabel } from '../lib/format.js';
import { BROADCAST_EASE, TypingDots } from './MotionPrimitives.jsx';
import { Card, EmptyState, SectionTitle } from './UI.jsx';

export function BallFeed({ balls = [], maxItems = 30 }) {
  const displayBalls = [...balls].reverse().slice(0, maxItems);

  return (
    <Card className="p-4 sm:p-5">
      <SectionTitle
        icon={Radio}
        title="Ball-by-Ball Commentary"
        subtitle="Live commentary updates for every delivery"
        action={
          displayBalls.length > 0 ? (
            <span className="rounded-full border border-slate-700 bg-slate-800/70 px-2.5 py-0.5 font-mono text-[10px] text-slate-300 tabular-nums">
              {displayBalls.length} shown
            </span>
          ) : null
        }
      />

      <div className="mt-4 max-h-[540px] space-y-2 overflow-y-auto overscroll-contain pr-1">
        {displayBalls.length === 0 ? (
          <EmptyState
            icon={Radio}
            title="Awaiting next delivery"
            description="Live ball-by-ball updates will appear here automatically."
          />
        ) : (
          <AnimatePresence initial={false}>
            {displayBalls.map((ball, idx) => {
              const isLatest = idx === 0;
              const isBoundarySix = ball.runs === 6 && !ball.extraType;
              const isBoundaryFour = ball.runs === 4 && !ball.extraType;
              const isWicket = Boolean(ball.wicket);

              const accentBorder = isWicket
                ? 'border-red-500/35 bg-red-500/[0.04]'
                : isBoundarySix
                ? 'border-emerald-500/35 bg-emerald-500/[0.04]'
                : isBoundaryFour
                ? 'border-sky-500/35 bg-sky-500/[0.04]'
                : isLatest
                ? 'border-slate-600 bg-[#171d28]'
                : 'border-slate-800/90 bg-[#0f131b]';

              return (
                <motion.article
                  key={ball.seq}
                  layout="position"
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.24, ease: BROADCAST_EASE }}
                  className={`rounded-xl border p-3 transition-colors hover:border-slate-700 ${accentBorder}`}
                >
                  <div className="flex items-start gap-3">
                    <div className="flex shrink-0 flex-col items-center gap-1">
                      <span
                        className={`flex h-9 min-w-[2.4rem] items-center justify-center rounded-full border px-2 font-mono text-xs font-bold tabular-nums ${getBallBadgeTone(
                          ball
                        )}`}
                      >
                        {ball.badge ?? ball.runs ?? 0}
                      </span>
                      <span className="font-mono text-[10px] font-medium text-slate-500 tabular-nums">
                        {getBallOverLabel(ball)}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <p className="text-xs font-semibold text-white">
                          {ball.bowler}{' '}
                          <span className="font-normal text-slate-400">to</span>{' '}
                          {ball.batter}
                        </p>
                        <div className="flex items-center gap-2 font-mono text-[10px] text-slate-500 tabular-nums">
                          <span>INN {ball.innings}</span>
                        </div>
                      </div>

                      <p className="mt-1 text-xs leading-relaxed text-slate-300">
                        {ball.commentary ? (
                          ball.commentary
                        ) : (
                          <span className="inline-flex items-center gap-2 italic text-slate-500">
                            Generating commentary <TypingDots />
                          </span>
                        )}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
                        {ball.commentary && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium ${
                              ball.commentarySource === 'gemini'
                                ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
                                : 'border-slate-700 bg-slate-800/70 text-slate-400'
                            }`}
                          >
                            <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                            {ball.commentarySource === 'gemini' ? 'AI Commentary' : 'Match Recap'}
                          </span>
                        )}
                        {ball.extraType && (
                          <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono uppercase text-amber-300">
                            {ball.extraType} (+{ball.extras})
                          </span>
                        )}
                        {isWicket && (
                          <span className="rounded-full border border-red-500/35 bg-red-500/15 px-2 py-0.5 font-mono font-bold uppercase text-red-300">
                            OUT • {ball.wicketType}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        )}
      </div>
    </Card>
  );
}
