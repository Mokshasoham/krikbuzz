import { AnimatePresence, motion } from 'framer-motion';
import { Clock, Crosshair, Flame, Shield, Trophy } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';
import { getBallBadgeTone, getLiveCreasePlayers } from '../lib/format.js';
import {
  AnimatedNumber,
  BROADCAST_EASE,
  BroadcastEventOverlay,
  SPRING_SNAPPY,
} from './MotionPrimitives.jsx';

export function ScoreboardCard({ match, lastScoreFlashAt = 0, balls, pacing: pacingProp }) {
  const socketCtx = useMatchSocket();
  const activeBalls = balls ?? socketCtx.currentCycleBalls ?? [];
  const pacing = pacingProp ?? socketCtx.pacing;

  const [flashClass, setFlashClass] = useState('');
  const [burstEvent, setBurstEvent] = useState(null);
  const [nowTs, setNowTs] = useState(() => Date.now());
  const prevSeqRef = useRef(null);
  const flashTimerRef = useRef(null);
  const eventTimerRef = useRef(null);

  // Smooth countdown ticker whenever a nextBallAt timestamp is active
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

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      if (eventTimerRef.current) clearTimeout(eventTimerRef.current);
    };
  }, []);

  // Detect genuinely NEW live ball events (never fire celebration on initial page hydration)
  useEffect(() => {
    if (!latestBall || typeof latestBall.seq !== 'number') return;

    if (prevSeqRef.current === null) {
      prevSeqRef.current = latestBall.seq;
      return;
    }

    if (latestBall.seq <= prevSeqRef.current) return;
    prevSeqRef.current = latestBall.seq;

    let nextFlash = 'flash-score';
    let eventKind = null;
    let durationMs = 1200;

    if (latestBall.wicket) {
      nextFlash = 'flash-wicket';
      eventKind = 'wicket';
      durationMs = 5200;
    } else if (latestBall.runs === 6) {
      nextFlash = 'flash-six';
      eventKind = 'six';
      durationMs = 4200;
    } else if (latestBall.runs === 4) {
      nextFlash = 'flash-four';
      eventKind = 'four';
      durationMs = 3200;
    }

    setFlashClass(nextFlash);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setFlashClass(''), Math.min(durationMs, 1800));

    if (eventKind) {
      const detail =
        eventKind === 'wicket'
          ? `${latestBall.dismissedPlayer || latestBall.batter} (${latestBall.wicketType || 'out'})`
          : `${latestBall.batter} off ${latestBall.bowler}`;
      setBurstEvent({ id: latestBall.seq, kind: eventKind, detail, durationMs });
      if (eventTimerRef.current) clearTimeout(eventTimerRef.current);
      eventTimerRef.current = setTimeout(() => setBurstEvent(null), durationMs);
    }
  }, [latestBall]);

  // Fallback subtle flash when score timestamp ticks without a ball prop change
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

  // Compute real current-over progress slots (6 legal balls, extras shown alongside)
  const overBalls = crease.currentOverBalls || [];
  const legalCountInCurrentOver = overBalls.filter(
    (b) => b.extraType !== 'wide' && b.extraType !== 'no-ball'
  ).length;
  const remainingLegalSlots = Math.max(0, 6 - legalCountInCurrentOver);
  const completedOversPct = Math.min(
    100,
    (((Number(sb.overs?.split?.('.')[0]) || 0) * 6 + legalInOver) / (oversLimit * 6)) * 100
  );

  // Live pacing countdown & break transition metadata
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
      <BroadcastEventOverlay event={burstEvent} />

      <section
        aria-label="Live match scoreboard"
        aria-live="polite"
        className={`relative overflow-hidden rounded-xl border border-white/[0.09] bg-[#0a0c10] shadow-[0_24px_60px_rgba(0,0,0,0.6)] transition-shadow duration-300 ${flashClass}`}
      >
        {/* Subtle broadcast carbon-grid backdrop + restrained directional light */}
        <div
          aria-hidden="true"
          className="broadcast-grid pointer-events-none absolute inset-0 opacity-65"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-16 h-64 w-64 rounded-full bg-[#c6ff00]/[0.06] blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -bottom-24 h-64 w-64 rounded-full bg-[#00e5ff]/[0.05] blur-3xl"
        />

        {/* Top hairline neon accent */}
        <div
          aria-hidden="true"
          className="absolute top-0 right-0 left-0 h-[2px] bg-gradient-to-r from-[#c6ff00] via-[#00e5ff]/60 to-transparent"
        />

        <div className="relative p-4 sm:p-6">
          {/* Row 1: Broadcast Meta Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.12em] uppercase ${
                  isPaused
                    ? 'border-[#ffb800]/35 bg-[#ffb800]/12 text-[#ffd059]'
                    : 'border-[#c6ff00]/35 bg-[#c6ff00]/12 text-[#d6ff4d]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isPaused ? 'bg-[#ffb800]' : 'bg-[#c6ff00] live-dot'
                  }`}
                />
                {match.status === 'completed' ? 'FINAL' : isPaused ? 'PAUSED' : 'LIVE'}
              </span>
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-zinc-300 uppercase">
                {match.format || 'T20'} • INN {sb.innings}
              </span>
              <span className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 font-mono text-[10px] text-zinc-400 tabular-nums">
                Match #{match.cycle || 1}
              </span>
              <span className="rounded-full border border-[#ffb800]/30 bg-[#ffb800]/[0.09] px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-[#ffd059] uppercase">
                Simulated Match
              </span>
            </div>

            {match.venue && (
              <span className="hidden truncate text-[11px] font-medium text-zinc-500 sm:inline">
                {match.venue}
              </span>
            )}
          </div>

          {/* Row 2: Hero Scoreboard + Telemetry Tiles */}
          <div className="mt-5 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.12em] text-zinc-400 uppercase">
                <Shield className="h-3.5 w-3.5 shrink-0 text-[#c6ff00]" aria-hidden="true" />
                <span className="truncate">
                  {sb.battingTeam} <span className="text-zinc-600">vs</span> {sb.bowlingTeam}
                </span>
              </div>

              <div className="mt-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 sm:flex-nowrap">
                <div className="flex shrink-0 items-center gap-2.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#c6ff00]/30 bg-[#c6ff00]/10 font-score text-lg font-extrabold tracking-wide text-[#c6ff00]">
                    {sb.battingShortName}
                  </span>
                </div>

                <div className="font-score flex shrink-0 items-baseline text-[3.4rem] leading-[0.88] font-extrabold tracking-tight text-white sm:text-[4.25rem]">
                  <AnimatedNumber value={sb.runs} />
                  <span className="mx-0.5 text-[#c6ff00]">/</span>
                  <AnimatedNumber value={sb.wickets} />
                </div>

                <div className="flex shrink-0 items-baseline gap-1 font-mono text-sm font-semibold whitespace-nowrap text-zinc-300 sm:text-base tabular-nums">
                  <span>({sb.overs}</span>
                  <span className="text-[10px] text-zinc-500 uppercase">/{oversLimit} ov)</span>
                </div>
              </div>

              {/* Chase / Innings 1 context line */}
              {sb.innings === 2 && inn1 && (
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
                  <span>
                    {inn1.battingShortName} 1st:{' '}
                    <strong className="font-mono text-zinc-200 tabular-nums">
                      {inn1.runs}/{inn1.wickets} ({inn1.overs})
                    </strong>
                  </span>
                  <span className="text-zinc-700">•</span>
                  <span>
                    Target{' '}
                    <strong className="font-mono text-[#ffb800] tabular-nums">{sb.target}</strong>
                  </span>
                  {match.status !== 'completed' && sb.remainingRuns !== null && (
                    <>
                      <span className="hidden text-zinc-700 sm:inline">•</span>
                      <span className="text-zinc-200">
                        Need{' '}
                        <strong className="font-mono text-[#c6ff00] tabular-nums">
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
                <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[#ffb800]/35 bg-[#ffb800]/12 px-3 py-1.5 text-xs font-semibold text-[#ffd873]">
                  <Trophy className="h-3.5 w-3.5 text-[#ffb800]" aria-hidden="true" />
                  {match.result}
                </div>
              )}
            </div>

            {/* Right KPI Strip */}
            <div className="grid grid-cols-3 gap-2 sm:gap-2.5 lg:min-w-[290px]">
              <div className="rounded-lg border border-white/[0.08] bg-[#111419]/90 px-3 py-2.5">
                <p className="font-mono text-[9px] font-semibold tracking-[0.14em] text-zinc-500 uppercase">
                  CRR
                </p>
                <p className="font-score mt-0.5 text-2xl font-bold leading-none text-[#c6ff00] tabular-nums">
                  {Number(sb.runRate || 0).toFixed(2)}
                </p>
              </div>
              <div className="rounded-lg border border-white/[0.08] bg-[#111419]/90 px-3 py-2.5">
                <p className="font-mono text-[9px] font-semibold tracking-[0.14em] text-zinc-500 uppercase">
                  {sb.innings === 2 ? 'RRR' : 'Extras'}
                </p>
                <p className="font-score mt-0.5 text-2xl font-bold leading-none text-[#00e5ff] tabular-nums">
                  {sb.innings === 2 ? Number(sb.requiredRunRate || 0).toFixed(2) : sb.extras || 0}
                </p>
              </div>
              <div className="rounded-lg border border-white/[0.08] bg-[#111419]/90 px-3 py-2.5">
                <p className="font-mono text-[9px] font-semibold tracking-[0.14em] text-zinc-500 uppercase">
                  4s / 6s
                </p>
                <p className="font-score mt-0.5 text-2xl font-bold leading-none text-white tabular-nums">
                  <span className="text-[#00e5ff]">{sb.boundaries?.fours ?? 0}</span>
                  <span className="mx-1 text-zinc-600">/</span>
                  <span className="text-[#c6ff00]">{sb.boundaries?.sixes ?? 0}</span>
                </p>
              </div>
            </div>
          </div>

          {/* Row 3: Animated Innings Progress Bar */}
          <div className="mt-5">
            <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] text-zinc-500">
              <span>INNINGS PROGRESS</span>
              <span className="tabular-nums">
                {sb.overs} / {oversLimit}.0 OV ({Math.round(completedOversPct)}%)
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-[#c6ff00] to-[#00e5ff]"
                initial={false}
                animate={{ width: `${completedOversPct}%` }}
                transition={{ duration: 0.45, ease: BROADCAST_EASE }}
              />
            </div>
          </div>

          {/* Over-Completed / Innings Break / Match Cooldown Transition Banner */}
          <AnimatePresence>
            {showBreakBanner && (
              <motion.div
                key={pacing.phase}
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.28, ease: BROADCAST_EASE }}
                role="status"
                aria-live="polite"
                className={`mt-4 overflow-hidden rounded-lg border px-3.5 py-2.5 ${
                  isInningsBreak
                    ? 'border-[#00e5ff]/35 bg-[#00e5ff]/[0.07]'
                    : isMatchCooldown
                    ? 'border-[#ffb800]/35 bg-[#ffb800]/[0.07]'
                    : 'border-[#c6ff00]/30 bg-[#c6ff00]/[0.06]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <Clock
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isInningsBreak
                          ? 'text-[#00e5ff]'
                          : isMatchCooldown
                          ? 'text-[#ffb800]'
                          : 'text-[#c6ff00]'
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
                      <span className="hidden text-[11px] text-zinc-300 sm:inline">
                        • Target <strong className="font-mono text-[#ffb800]">{sb.target}</strong>
                      </span>
                    )}
                    {isOverBreak && (
                      <span className="hidden text-[11px] text-zinc-400 sm:inline">
                        • Lock your next-over prediction
                      </span>
                    )}
                  </div>
                  <span
                    className={`font-mono text-[11px] font-bold tabular-nums ${
                      isInningsBreak
                        ? 'text-[#66f0ff]'
                        : isMatchCooldown
                        ? 'text-[#ffd059]'
                        : 'text-[#d6ff4d]'
                    }`}
                  >
                    {isInningsBreak
                      ? `2nd inn in ${remainingSec}s`
                      : isMatchCooldown
                      ? `Starts in ${remainingSec}s`
                      : `Next over in ${remainingSec}s`}
                  </span>
                </div>
                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
                  <motion.div
                    className={`h-full rounded-full ${
                      isInningsBreak
                        ? 'bg-[#00e5ff]'
                        : isMatchCooldown
                        ? 'bg-[#ffb800]'
                        : 'bg-[#c6ff00]'
                    }`}
                    initial={false}
                    animate={{ width: `${breakProgressPct}%` }}
                    transition={{ duration: 0.25, ease: 'linear' }}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Row 4: Live Batter & Bowler Strip (strictly from real stored scorecards) */}
          {(crease.striker || crease.bowler) && (
            <div className="mt-4 grid gap-2 border-t border-white/[0.07] pt-4 sm:grid-cols-3">
              {crease.striker && (
                <div className="flex items-center justify-between rounded-lg border border-[#c6ff00]/20 bg-[#c6ff00]/[0.04] px-3 py-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 font-mono text-[9px] font-bold tracking-[0.12em] text-[#c6ff00] uppercase">
                      <span>On Strike*</span>
                    </p>
                    <p className="truncate text-xs font-semibold text-white">
                      {crease.striker.name}
                    </p>
                  </div>
                  <div className="shrink-0 text-right font-mono tabular-nums">
                    <p className="text-sm font-bold text-white">
                      {crease.striker.runs}
                      <span className="text-[11px] font-normal text-zinc-400">
                        ({crease.striker.balls})
                      </span>
                    </p>
                    <p className="text-[9px] text-zinc-500">SR {crease.striker.strikeRate}</p>
                  </div>
                </div>
              )}

              {crease.nonStriker && (
                <div className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2">
                  <div className="min-w-0">
                    <p className="font-mono text-[9px] font-semibold tracking-[0.12em] text-zinc-500 uppercase">
                      Non-Striker
                    </p>
                    <p className="truncate text-xs font-semibold text-zinc-200">
                      {crease.nonStriker.name}
                    </p>
                  </div>
                  <div className="shrink-0 text-right font-mono tabular-nums">
                    <p className="text-sm font-bold text-zinc-200">
                      {crease.nonStriker.runs}
                      <span className="text-[11px] font-normal text-zinc-500">
                        ({crease.nonStriker.balls})
                      </span>
                    </p>
                    <p className="text-[9px] text-zinc-500">SR {crease.nonStriker.strikeRate}</p>
                  </div>
                </div>
              )}

              {crease.bowler && (
                <div className="flex items-center justify-between rounded-lg border border-[#00e5ff]/20 bg-[#00e5ff]/[0.04] px-3 py-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 font-mono text-[9px] font-bold tracking-[0.12em] text-[#00e5ff] uppercase">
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
                      <span className="ml-1 text-[10px] font-normal text-zinc-400">
                        ({crease.bowler.overs})
                      </span>
                    </p>
                    <p className="text-[9px] text-zinc-500">EC {crease.bowler.economy}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Row 5: Animated This Over Progress + Last 6 Deliveries Timeline */}
          <div className="mt-4 flex flex-col gap-3 border-t border-white/[0.07] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Flame className="h-3.5 w-3.5 text-[#c6ff00]" aria-hidden="true" />
              <span className="font-mono text-[10px] font-bold tracking-[0.14em] text-zinc-400 uppercase">
                Last 6 Balls
              </span>
              {crease.activeOver && (
                <span className="rounded border border-white/10 bg-white/[0.03] px-1.5 py-0.5 font-mono text-[9px] text-zinc-400 tabular-nums">
                  OV {crease.activeOver} ({Math.min(legalCountInCurrentOver, 6)}/6)
                </span>
              )}
              {!showBreakBanner && !isPaused && remainingSec > 0 && (
                <span className="hidden rounded border border-white/8 bg-white/[0.02] px-1.5 py-0.5 font-mono text-[9px] text-zinc-500 tabular-nums sm:inline">
                  NEXT ~{remainingSec}s
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2" aria-label="Last six deliveries">
              {lastSix.length === 0 ? (
                <span className="text-xs text-zinc-500">Waiting for opening delivery...</span>
              ) : (
                <AnimatePresence initial={false} mode="popLayout">
                  {lastSix.map((item, idx) => {
                    const isLatest = idx === lastSix.length - 1;
                    return (
                      <motion.span
                        key={item.seq}
                        layout
                        initial={{ opacity: 0, scale: 0.5, x: 10 }}
                        animate={{ opacity: 1, scale: isLatest ? 1.08 : 1, x: 0 }}
                        exit={{ opacity: 0, scale: 0.6 }}
                        transition={SPRING_SNAPPY}
                        title={`Delivery ${item.badge ?? item.runs ?? 0}`}
                        className={`flex h-8 min-w-[2.1rem] items-center justify-center rounded-full border px-2 font-mono text-[11px] font-bold tabular-nums sm:h-9 sm:min-w-[2.3rem] sm:text-xs ${getBallBadgeTone(
                          item
                        )} ${isLatest ? 'ring-2 ring-[#c6ff00]/45 ring-offset-1 ring-offset-[#0a0c10]' : ''}`}
                      >
                        {item.badge ?? item.runs ?? 0}
                      </motion.span>
                    );
                  })}
                </AnimatePresence>
              )}

              {/* Subtle dot indicators for remaining balls in the active over */}
              {remainingLegalSlots > 0 && remainingLegalSlots < 6 && (
                <div
                  className="ml-1 hidden items-center gap-1 border-l border-white/10 pl-2 sm:flex"
                  title={`${remainingLegalSlots} legal deliveries left in Over ${crease.activeOver}`}
                  aria-hidden="true"
                >
                  {Array.from({ length: remainingLegalSlots }).map((_, i) => (
                    <span key={i} className="h-2 w-2 rounded-full border border-dashed border-white/25" />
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
