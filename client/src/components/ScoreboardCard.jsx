import { AnimatePresence, motion } from 'framer-motion';
import { Clock, Crosshair, Flame, Trophy } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';
import { getBallBadgeTone, getLiveCreasePlayers } from '../lib/format.js';
import { AnimatedNumber, BROADCAST_EASE, SPRING_SNAPPY } from './MotionPrimitives.jsx';
import { TeamLogo } from './TeamLogo.jsx';
import {
  UmpireDockBar,
  UmpireEventOverlay,
  deriveUmpireSignal,
} from './UmpireSignal.jsx';

export function ScoreboardCard({ match, lastScoreFlashAt = 0, balls, pacing: pacingProp }) {
  const socketCtx = useMatchSocket();
  const activeBalls = balls ?? socketCtx.currentCycleBalls ?? [];
  const pacing = pacingProp ?? socketCtx.pacing;

  const [flashClass, setFlashClass] = useState('');
  const [overlaySignal, setOverlaySignal] = useState(null);
  const [nowTs, setNowTs] = useState(() => Date.now());
  const prevSeqRef = useRef(null);
  const flashTimerRef = useRef(null);
  const overlayTimerRef = useRef(null);

  useEffect(() => {
    if (!pacing?.nextBallAt) return undefined;
    setNowTs(Date.now());
    const id = setInterval(() => setNowTs(Date.now()), 250);
    return () => clearInterval(id);
  }, [pacing?.nextBallAt]);

  const crease = useMemo(
    () => getLiveCreasePlayers(match, activeBalls),
    [match, activeBalls]
  );

  const latestBall = crease.latestBall;

  const currentUmpireSignal = useMemo(
    () => deriveUmpireSignal(latestBall, pacing),
    [latestBall, pacing]
  );

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      if (overlayTimerRef.current) clearTimeout(overlayTimerRef.current);
    };
  }, []);

  useEffect(() => {
    prevSeqRef.current = null;
    setOverlaySignal(null);
    setFlashClass('');
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    if (overlayTimerRef.current) clearTimeout(overlayTimerRef.current);
  }, [match?.matchId]);

  // Trigger animated Toy Umpire overlay on every genuinely NEW live delivery
  useEffect(() => {
    if (!latestBall || typeof latestBall.seq !== 'number') return;

    if (prevSeqRef.current === null) {
      prevSeqRef.current = latestBall.seq;
      return;
    }

    if (latestBall.seq <= prevSeqRef.current) return;
    prevSeqRef.current = latestBall.seq;

    const signal = deriveUmpireSignal(latestBall, null);
    let nextFlash = 'flash-score';
    if (latestBall.wicket) {
      nextFlash = 'flash-wicket';
    } else if (latestBall.runs === 6) {
      nextFlash = 'flash-six';
    } else if (latestBall.runs === 4) {
      nextFlash = 'flash-four';
    }

    setFlashClass(nextFlash);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setFlashClass(''), 1200);

    // Animate BOTH inline UmpireDockBar and the UmpireEventOverlay callout on every delivery
    setOverlaySignal(signal);
    if (overlayTimerRef.current) clearTimeout(overlayTimerRef.current);
    overlayTimerRef.current = setTimeout(
      () => setOverlaySignal(null),
      signal.durationMs || 2600
    );
  }, [latestBall]);

  useEffect(() => {
    if (!lastScoreFlashAt || flashClass) return;
    setFlashClass('flash-score');
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setFlashClass(''), 850);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastScoreFlashAt]);

  const sb = match?.scoreboard;
  if (!sb) return null;

  const inn1 = match?.inningsSummary?.[1];
  const lastSix = sb.lastSix || [];
  const oversLimit = match?.oversPerInnings || 20;
  const legalInOver = sb.legalBallsInOver ?? 0;

  const overBalls = crease.currentOverBalls || [];
  const legalCountInCurrentOver = overBalls.filter(
    (b) => b.extraType !== 'wide' && b.extraType !== 'no-ball'
  ).length;
  const remainingLegalSlots = Math.max(0, 6 - legalCountInCurrentOver);
  const completedOversPct = Math.min(
    100,
    (((Number(sb.overs?.split?.('.')[0]) || 0) * 6 + legalInOver) / (oversLimit * 6)) * 100
  );

  const targetMs = pacing?.nextBallAt ? new Date(pacing.nextBallAt).getTime() : 0;
  const remainingSec = targetMs > nowTs ? Math.ceil((targetMs - nowTs) / 1000) : 0;
  const breakDurationMs = pacing?.durationMs || 0;
  const breakProgressPct =
    breakDurationMs > 0 && targetMs > nowTs
      ? Math.min(100, Math.max(0, (1 - (targetMs - nowTs) / breakDurationMs) * 100))
      : 100;
  const isOverBreak = pacing?.phase === 'over_break' && remainingSec > 0;
  const isInningsBreak = pacing?.phase === 'innings_break' && remainingSec > 0;
  const isMatchCooldown = pacing?.phase === 'match_completed' && remainingSec > 0;
  const showBreakBanner = isOverBreak || isInningsBreak || isMatchCooldown;
  const isPaused = pacing?.phase === 'paused' || pacing?.running === false;

  return (
    <>
      <UmpireEventOverlay signal={overlaySignal} />

      <section
        aria-label="Live match scoreboard"
        aria-live="polite"
        className={`surface-card relative overflow-hidden rounded-xl border border-[#384358] transition-colors duration-300 ${flashClass}`}
      >
        {/* Clean subtle top stripe */}
        <div
          aria-hidden="true"
          className="h-[3px] w-full bg-gradient-to-r from-[#B51A2B] via-[#FFA586] to-[#384358]"
        />

        <div className="p-4 sm:p-6">
          {/* Top Match Meta Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.1em] uppercase ${
                  isPaused
                    ? 'border-[#FFA586]/35 bg-[#541A2E]/60 text-[#FFA586]'
                    : 'border-[#FFA586]/40 bg-[#FFA586]/12 text-[#FFA586]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isPaused ? 'bg-[#FFA586]' : 'bg-[#B51A2B] live-dot'
                  }`}
                />
                {match.status === 'completed' ? 'FINAL' : isPaused ? 'PAUSED' : 'LIVE'}
              </span>
              <span className="rounded-full border border-[#384358] bg-[#384358]/55 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-slate-300 uppercase">
                {match.format || 'T20'} • INN {sb.innings}
              </span>
              <span className="rounded-full border border-[#384358] bg-[#384358]/55 px-2.5 py-0.5 font-mono text-[10px] text-slate-400 tabular-nums">
                Match #{match.cycle || 1}
              </span>
              <span className="rounded-full border border-[#FFA586]/35 bg-[#541A2E]/60 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#FFA586] uppercase">
                Simulated Match
              </span>
            </div>

            {match.venue && (
              <span className="hidden truncate text-[11px] font-medium text-slate-400 sm:inline">
                {match.venue}
              </span>
            )}
          </div>

          {/* Main Score Row with Team Logos */}
          <div className="mt-5 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                <TeamLogo code={sb.battingShortName} name={sb.battingTeam} size="xs" />
                <span>{sb.battingTeam}</span>
                <span className="text-slate-500">vs</span>
                <TeamLogo code={sb.bowlingShortName} name={sb.bowlingTeam} size="xs" />
                <span>{sb.bowlingTeam}</span>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 sm:flex-nowrap">
                <TeamLogo code={sb.battingShortName} name={sb.battingTeam} size="md" />

                <div className="flex items-baseline gap-x-2 whitespace-nowrap">
                  <div className="font-score flex shrink-0 items-baseline text-[3.1rem] leading-[0.88] font-extrabold tracking-tight text-white sm:text-[3.75rem]">
                    <AnimatedNumber value={sb.runs} />
                    <span className="mx-0.5 text-slate-500">/</span>
                    <AnimatedNumber value={sb.wickets} />
                  </div>

                  <div className="flex shrink-0 items-baseline gap-1 font-mono text-xs font-semibold whitespace-nowrap text-slate-300 sm:text-sm tabular-nums">
                    <span>({sb.overs}</span>
                    <span className="text-[10px] text-slate-500 uppercase">ov)</span>
                  </div>
                </div>
              </div>

              {sb.innings === 2 && inn1 && (
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                  <span>
                    {inn1.battingShortName} 1st:{' '}
                    <strong className="font-mono text-slate-200 tabular-nums">
                      {inn1.runs}/{inn1.wickets} ({inn1.overs})
                    </strong>
                  </span>
                  <span className="text-slate-600">•</span>
                  <span>
                    Target{' '}
                    <strong className="font-mono text-[#FFA586] tabular-nums">{sb.target}</strong>
                  </span>
                  {match.status !== 'completed' && sb.remainingRuns !== null && (
                    <>
                      <span className="hidden text-slate-600 sm:inline">•</span>
                      <span className="text-slate-200">
                        Need{' '}
                        <strong className="font-mono text-[#FFA586] tabular-nums">
                          {sb.remainingRuns}
                        </strong>{' '}
                        off{' '}
                        <strong className="font-mono text-white tabular-nums">
                          {sb.remainingBalls}
                        </strong>{' '}
                        balls
                      </span>
                    </>
                  )}
                </div>
              )}

              {match.result && match.status === 'completed' && (
                <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[#FFA586]/35 bg-[#541A2E]/60 px-3 py-1.5 text-xs font-semibold text-[#FFA586]">
                  <Trophy className="h-3.5 w-3.5 text-[#FFA586]" aria-hidden="true" />
                  {match.result}
                </div>
              )}
            </div>

            {/* Clean KPI Tiles */}
            <div className="grid shrink-0 grid-cols-3 gap-2 sm:gap-2.5 lg:min-w-[248px]">
              <div className="rounded-lg border border-[#384358] bg-[#1B2438] px-3 py-2.5">
                <p className="font-mono text-[9px] font-semibold tracking-[0.12em] text-slate-400 uppercase">
                  CRR
                </p>
                <p className="font-score mt-0.5 text-2xl font-bold leading-none text-[#FFA586] tabular-nums">
                  {Number(sb.runRate || 0).toFixed(2)}
                </p>
              </div>
              <div className="rounded-lg border border-[#384358] bg-[#1B2438] px-3 py-2.5">
                <p className="font-mono text-[9px] font-semibold tracking-[0.12em] text-slate-400 uppercase">
                  {sb.innings === 2 ? 'RRR' : 'Extras'}
                </p>
                <p className="font-score mt-0.5 text-2xl font-bold leading-none text-[#FFA586] tabular-nums">
                  {sb.innings === 2 ? Number(sb.requiredRunRate || 0).toFixed(2) : sb.extras || 0}
                </p>
              </div>
              <div className="rounded-lg border border-[#384358] bg-[#1B2438] px-3 py-2.5">
                <p className="font-mono text-[9px] font-semibold tracking-[0.12em] text-slate-400 uppercase">
                  4s / 6s
                </p>
                <p className="font-score mt-0.5 text-2xl font-bold leading-none text-white tabular-nums">
                  <span className="text-[#FFA586]">{sb.boundaries?.fours ?? 0}</span>
                  <span className="mx-1 text-slate-600">/</span>
                  <span className="text-[#FFA586]">{sb.boundaries?.sixes ?? 0}</span>
                </p>
              </div>
            </div>
          </div>

          {/* Animated Innings Progress Bar */}
          <div className="mt-5">
            <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] text-slate-400">
              <span>INNINGS PROGRESS</span>
              <span className="tabular-nums">
                {sb.overs} / {oversLimit}.0 OV ({Math.round(completedOversPct)}%)
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#384358]">
              <motion.div
                className="h-full rounded-full bg-[#FFA586]"
                initial={false}
                animate={{ width: `${completedOversPct}%` }}
                transition={{ duration: 0.45, ease: BROADCAST_EASE }}
              />
            </div>
          </div>

          {/* Animated Inline Toy Umpire Signal Bar */}
          <UmpireDockBar signal={currentUmpireSignal} />

          {/* Over-Completed / Innings Break Transition Banner */}
          <AnimatePresence>
            {showBreakBanner && (
              <motion.div
                key={pacing.phase}
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.25, ease: BROADCAST_EASE }}
                role="status"
                aria-live="polite"
                className={`mt-3 overflow-hidden rounded-lg border px-3.5 py-2.5 ${
                  isInningsBreak
                    ? 'border-[#384358] bg-[#384358]/60'
                    : isMatchCooldown
                    ? 'border-[#FFA586]/35 bg-[#541A2E]/60'
                    : 'border-[#FFA586]/40 bg-[#FFA586]/12'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <Clock
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isInningsBreak
                          ? 'text-[#FFA586]'
                          : isMatchCooldown
                          ? 'text-[#FFA586]'
                          : 'text-[#FFA586]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="font-mono text-[10px] font-bold tracking-[0.12em] text-white uppercase">
                      {isInningsBreak
                        ? 'Innings Break'
                        : isMatchCooldown
                        ? 'Next Match Starting'
                        : `End of Over ${pacing.completedOver ?? sb.completedOvers}`}
                    </span>
                    {isInningsBreak && sb.target && (
                      <span className="hidden text-[11px] text-slate-300 sm:inline">
                        • Target <strong className="font-mono text-[#FFA586]">{sb.target}</strong>
                      </span>
                    )}
                    {isOverBreak && (
                      <span className="hidden text-[11px] text-slate-300 sm:inline">
                        • Lock your next-over prediction
                      </span>
                    )}
                  </div>
                  <span
                    className={`font-mono text-[11px] font-bold tabular-nums ${
                      isInningsBreak
                        ? 'text-[#FFA586]'
                        : isMatchCooldown
                        ? 'text-[#FFA586]'
                        : 'text-[#FFA586]'
                    }`}
                  >
                    {isInningsBreak
                      ? `2nd inn in ${remainingSec}s`
                      : isMatchCooldown
                      ? `Starts in ${remainingSec}s`
                      : `Next over in ${remainingSec}s`}
                  </span>
                </div>
                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[#384358]">
                  <motion.div
                    className={`h-full rounded-full ${
                      isInningsBreak
                        ? 'bg-[#FFA586]'
                        : isMatchCooldown
                        ? 'bg-[#FFA586]'
                        : 'bg-[#FFA586]'
                    }`}
                    initial={false}
                    animate={{ width: `${breakProgressPct}%` }}
                    transition={{ duration: 0.25, ease: 'linear' }}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Batter & Bowler Strip */}
          {(crease.striker || crease.bowler) && (
            <div className="mt-4 grid gap-2 border-t border-[#384358] pt-4 sm:grid-cols-3">
              {crease.striker && (
                <div className="flex items-center justify-between rounded-lg border border-[#FFA586]/40 bg-[#1B2438] px-3 py-2">
                  <div className="min-w-0">
                    <p className="font-mono text-[9px] font-bold tracking-[0.12em] text-[#FFA586] uppercase">
                      On Strike*
                    </p>
                    <p className="truncate text-xs font-semibold text-white">
                      {crease.striker.name}
                    </p>
                  </div>
                  <div className="shrink-0 text-right font-mono tabular-nums">
                    <p className="text-sm font-bold text-white">
                      {crease.striker.runs}
                      <span className="text-[11px] font-normal text-slate-400">
                        ({crease.striker.balls})
                      </span>
                    </p>
                    <p className="text-[9px] text-slate-400">SR {crease.striker.strikeRate}</p>
                  </div>
                </div>
              )}

              {crease.nonStriker && (
                <div className="flex items-center justify-between rounded-lg border border-[#384358] bg-[#1B2438] px-3 py-2">
                  <div className="min-w-0">
                    <p className="font-mono text-[9px] font-semibold tracking-[0.12em] text-slate-400 uppercase">
                      Non-Striker
                    </p>
                    <p className="truncate text-xs font-semibold text-slate-200">
                      {crease.nonStriker.name}
                    </p>
                  </div>
                  <div className="shrink-0 text-right font-mono tabular-nums">
                    <p className="text-sm font-bold text-slate-200">
                      {crease.nonStriker.runs}
                      <span className="text-[11px] font-normal text-slate-500">
                        ({crease.nonStriker.balls})
                      </span>
                    </p>
                    <p className="text-[9px] text-slate-500">SR {crease.nonStriker.strikeRate}</p>
                  </div>
                </div>
              )}

              {crease.bowler && (
                <div className="flex items-center justify-between rounded-lg border border-[#384358] bg-[#1B2438] px-3 py-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 font-mono text-[9px] font-bold tracking-[0.12em] text-[#FFA586] uppercase">
                      <Crosshair className="h-2.5 w-2.5" aria-hidden="true" />
                      <span>Bowler</span>
                    </p>
                    <p className="truncate text-xs font-semibold text-white">
                      {crease.bowler.name}
                    </p>
                  </div>
                  <div className="shrink-0 text-right font-mono tabular-nums">
                    <p className="text-sm font-bold text-white">
                      {crease.bowler.wickets}-{crease.bowler.runsConceded}
                      <span className="ml-1 text-[10px] font-normal text-slate-400">
                        ({crease.bowler.overs})
                      </span>
                    </p>
                    <p className="text-[9px] text-slate-400">EC {crease.bowler.economy}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Last 6 Deliveries */}
          <div className="mt-4 flex flex-col gap-3 border-t border-[#384358] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Flame className="h-3.5 w-3.5 text-[#FFA586]" aria-hidden="true" />
              <span className="font-mono text-[10px] font-bold tracking-[0.12em] text-slate-400 uppercase">
                Last 6 Balls
              </span>
              {crease.activeOver && (
                <span className="rounded border border-[#384358] bg-[#384358]/55 px-1.5 py-0.5 font-mono text-[9px] text-slate-300 tabular-nums">
                  OV {crease.activeOver} ({Math.min(legalCountInCurrentOver, 6)}/6)
                </span>
              )}
              {!showBreakBanner && !isPaused && remainingSec > 0 && (
                <span className="hidden rounded border border-[#384358] bg-[#1B2438] px-1.5 py-0.5 font-mono text-[9px] text-slate-400 tabular-nums sm:inline">
                  NEXT ~{remainingSec}s
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2" aria-label="Last six deliveries">
              {lastSix.length === 0 ? (
                <span className="text-xs text-slate-500">Waiting for opening delivery...</span>
              ) : (
                <AnimatePresence initial={false} mode="popLayout">
                  {lastSix.map((item, idx) => {
                    const isLatest = idx === lastSix.length - 1;
                    return (
                      <motion.span
                        key={item.seq}
                        layout
                        initial={{ opacity: 0, scale: 0.6, x: 8 }}
                        animate={{ opacity: 1, scale: isLatest ? 1.06 : 1, x: 0 }}
                        exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.1 } }}
                        transition={SPRING_SNAPPY}
                        title={`Delivery ${item.badge ?? item.runs ?? 0}`}
                        className={`flex h-8 min-w-[2.1rem] items-center justify-center rounded-full border px-2 font-mono text-[11px] font-bold tabular-nums sm:h-9 sm:min-w-[2.3rem] sm:text-xs ${getBallBadgeTone(
                          item
                        )} ${isLatest ? 'ring-2 ring-slate-300/60 ring-offset-1 ring-offset-[#242F49]' : ''}`}
                      >
                        {item.badge ?? item.runs ?? 0}
                      </motion.span>
                    );
                  })}
                </AnimatePresence>
              )}

              {remainingLegalSlots > 0 && remainingLegalSlots < 6 && (
                <div
                  className="ml-1 hidden items-center gap-1 border-l border-[#384358] pl-2 sm:flex"
                  aria-hidden="true"
                >
                  {Array.from({ length: remainingLegalSlots }).map((_, i) => (
                    <span key={i} className="h-2 w-2 rounded-full border border-dashed border-[#4a5771]" />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
