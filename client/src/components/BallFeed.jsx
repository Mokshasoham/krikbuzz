import { Radio, Sparkles } from 'lucide-react';
import { getBallBadgeTone, getBallOverLabel } from '../lib/format.js';
import { Card, EmptyState, SectionTitle } from './UI.jsx';

export function BallFeed({ balls = [], maxItems = 30 }) {
  const displayBalls = [...balls].reverse().slice(0, maxItems);

  return (
    <Card className="p-4 sm:p-5">
      <SectionTitle
        icon={Radio}
        title="Ball-by-Ball Commentary"
        subtitle="Async commentary per delivery (Gemini AI when available, grounded template fallback otherwise)"
      />

      <div className="mt-4 space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
        {displayBalls.length === 0 ? (
          <EmptyState
            icon={Radio}
            title="Awaiting next delivery"
            description="The continuous demo match simulator persists and streams a new ball every few seconds."
          />
        ) : (
          displayBalls.map((ball, idx) => (
            <article
              key={ball.seq}
              className={`rounded-xl border border-slate-800/80 bg-slate-900/50 p-3 transition hover:border-slate-700 ${
                idx === 0 ? 'animate-ball-in border-emerald-500/30 bg-emerald-500/[0.04]' : ''
              }`}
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
                  <span className="font-mono text-[10px] text-slate-400 tabular-nums">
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
                    <div className="flex items-center gap-2 text-[10px] font-mono text-slate-500 tabular-nums">
                      <span>Inn {ball.innings}</span>
                      <span>seq #{ball.seq}</span>
                    </div>
                  </div>

                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    {ball.commentary ? (
                      ball.commentary
                    ) : (
                      <span className="italic text-slate-500">
                        Generating commentary...
                      </span>
                    )}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px]">
                    {ball.commentary && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 ${
                          ball.commentarySource === 'gemini'
                            ? 'border-emerald-500/25 bg-emerald-500/12 text-emerald-300'
                            : 'border-slate-700 bg-slate-800/80 text-slate-300'
                        }`}
                      >
                        <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                        {ball.commentarySource === 'gemini' ? 'Gemini AI' : 'Template Fallback'}
                      </span>
                    )}
                    {ball.extraType && (
                      <span className="rounded-full border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 uppercase text-amber-300">
                        {ball.extraType} (+{ball.extras})
                      </span>
                    )}
                    {ball.wicket && (
                      <span className="rounded-full border border-rose-500/30 bg-rose-500/12 px-2 py-0.5 font-semibold uppercase text-rose-300">
                        OUT • {ball.wicketType}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </article>
          ))
        )}
      </div>
    </Card>
  );
}
