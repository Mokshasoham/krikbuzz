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
        subtitle="Async commentary per delivery — Gemini AI or grounded template fallback"
        action={
          displayBalls.length > 0 ? (
            <span className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 font-mono text-[10px] text-zinc-400 tabular-nums">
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
            description="The continuous demo match simulator persists and streams a new ball every few seconds."
          />
        ) : (
          <AnimatePresence initial={false}>
            {displayBalls.map((ball, idx) => {
              const isLatest = idx === 0;
              const isBoundarySix = ball.runs === 6 && !ball.extraType;
              const isBoundaryFour = ball.runs === 4 && !ball.extraType;
              const isWicket = Boolean(ball.wicket);

              const accentBorder = isWicket
                ? 'border-[#ff3b5c]/35 bg-[#ff3b5c]/[0.04]'
                : isBoundarySix
                ? 'border-[#c6ff00]/35 bg-[#c6ff00]/[0.04]'
                : isBoundaryFour
                ? 'border-[#00e5ff]/30 bg-[#00e5ff]/[0.035]'
                : isLatest
                ? 'border-[#c6ff00]/22 bg-white/[0.03]'
                : 'border-white/[0.06] bg-[#090b0e]/80';

              return (
                <motion.article
                  key={ball.seq}
                  layout="position"
                  initial={{ opacity: 0, y: -12, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.25, ease: BROADCAST_EASE }}
                  className={`rounded-xl border p-3 transition-colors hover:border-white/15 ${accentBorder}`}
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
                      <span className="font-mono text-[10px] font-medium text-zinc-500 tabular-nums">
                        {getBallOverLabel(ball)}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <p className="text-xs font-semibold text-white">
                          {ball.bowler}{' '}
                          <span className="font-normal text-zinc-500">to</span>{' '}
                          {ball.batter}
                        </p>
                        <div className="flex items-center gap-2 font-mono text-[10px] text-zinc-500 tabular-nums">
                          <span>INN {ball.innings}</span>
                          <span className="text-zinc-700">•</span>
                          <span>#{ball.seq}</span>
                        </div>
                      </div>

                      <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                        {ball.commentary ? (
                          ball.commentary
                        ) : (
                          <span className="inline-flex items-center gap-2 italic text-zinc-500">
                            Generating commentary <TypingDots />
                          </span>
                        )}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
                        {ball.commentary && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium ${
                              ball.commentarySource === 'gemini'
                                ? 'border-[#c6ff00]/30 bg-[#c6ff00]/10 text-[#d8ff52]'
                                : 'border-white/10 bg-white/[0.04] text-zinc-400'
                            }`}
                          >
                            <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                            {ball.commentarySource === 'gemini' ? 'Gemini AI' : 'Template Fallback'}
                          </span>
                        )}
                        {ball.extraType && (
                          <span className="rounded-full border border-[#ffb800]/30 bg-[#ffb800]/10 px-2 py-0.5 font-mono uppercase text-[#ffd059]">
                            {ball.extraType} (+{ball.extras})
                          </span>
                        )}
                        {isWicket && (
                          <span className="rounded-full border border-[#ff3b5c]/35 bg-[#ff3b5c]/14 px-2 py-0.5 font-mono font-bold uppercase text-[#ff7a92]">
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
