import { motion } from 'framer-motion';
import { Clock, Crosshair, Flame, MapPin, Trophy } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatedNumber, BROADCAST_EASE } from './MotionPrimitives.jsx';
import { TeamLogo } from './TeamLogo.jsx';
import { UmpireDockBar, UmpireEventOverlay } from './UmpireSignal.jsx';

function parseOversToBalls(oversStr) {
  if (oversStr == null || oversStr === '') return 0;
  const num = Number.parseFloat(String(oversStr));
  if (!Number.isFinite(num) || num < 0) return 0;
  const whole = Math.floor(num);
  const rem = Math.round((num - whole) * 10);
  return whole * 6 + Math.min(rem, 5);
}

function getCountdownParts(isoString, nowMs) {
  if (!isoString) return null;
  const target = new Date(isoString).getTime();
  if (Number.isNaN(target)) return null;
  const diff = Math.max(0, target - nowMs);
  return {
    days: Math.floor(diff / 86_400_000),
    hours: Math.floor((diff % 86_400_000) / 3_600_000),
    mins: Math.floor((diff % 3_600_000) / 60_000),
    secs: Math.floor((diff % 60_000) / 1000),
    started: diff <= 0,
  };
}

function formatLocalStart(isoString) {
  if (!isoString) return null;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return new Intl.DateTimeFormat(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

/**
 * Derives an honest toy-umpire signal strictly from REAL match state and real
 * score deltas (never invents fake deliveries).
 */
function deriveRealStateSignal(fixture, selectedInnings) {
  const isCompleted = fixture.status === 'completed';
  const isUpcoming = fixture.status === 'upcoming';
  const note = String(fixture.statusNote || fixture.details?.sessionNote || '');

  if (isCompleted) {
    return {
      key: `real-final-${fixture.id}`,
      kind: 'innings_break',
      badge: 'RESULT',
      title: note.replace(/^Result:\s*/i, '').split('•')[0].trim() || 'Match Completed',
      subtitle: fixture.scoreSummary || fixture.venue,
      tone: 'amber',
      durationMs: 0,
      isMajor: false,
    };
  }

  if (isUpcoming) {
    return {
      key: `real-upcoming-${fixture.id}`,
      kind: 'idle',
      badge: 'READY',
      title: 'Match Starts Soon',
      subtitle: fixture.venue,
      tone: 'slate',
      durationMs: 0,
      isMajor: false,
    };
  }

  if (/stumps/i.test(note)) {
    const matchDay = note.match(/Day\s+\d+\s+Stumps/i)?.[0] || 'Stumps';
    const sub = note
      .replace(/Day\s+\d+\s+Stumps\s*[•—-]?\s*/i, '')
      .trim();
    return {
      key: `real-stumps-${fixture.id}-${selectedInnings?.label || ''}`,
      kind: 'over_break',
      badge: 'STUMPS',
      title: matchDay,
      subtitle: sub || fixture.scoreSummary || fixture.venue,
      tone: 'amber',
      durationMs: 0,
      isMajor: false,
    };
  }

  if (/innings break|tea|lunch|rain/i.test(note)) {
    return {
      key: `real-break-${fixture.id}-${note.slice(0, 12)}`,
      kind: 'innings_break',
      badge: 'BREAK',
      title: note.split('•')[0].trim(),
      subtitle: fixture.scoreSummary || fixture.venue,
      tone: 'amber',
      durationMs: 0,
      isMajor: false,
    };
  }

  const notOuts = (selectedInnings?.batting || []).filter((b) => b.notOut);
  const creaseText = notOuts
    .slice(0, 2)
    .map((b) => `${b.name} ${b.runs ?? 0}*`)
    .join(' • ');

  return {
    key: `real-live-${fixture.id}-${selectedInnings?.runs ?? 0}-${selectedInnings?.wickets ?? 0}-${selectedInnings?.overs ?? ''}`,
    kind: 'runs',
    badge: 'LIVE',
    title: selectedInnings ? `${selectedInnings.teamName} In Progress` : 'Match In Progress',
    subtitle: creaseText || note || fixture.venue,
    tone: 'emerald',
    durationMs: 0,
    isMajor: false,
  };
}

function deriveRealDeltaSignal(prev, next, fixture) {
  const wicketDelta = (next.wickets ?? 0) - (prev.wickets ?? 0);
  const runDelta = (next.runs ?? 0) - (prev.runs ?? 0);
  const seqKey = `real-delta-${fixture.id}-${next.runs}-${next.wickets}-${next.overs}`;

  if (wicketDelta > 0) {
    return {
      key: seqKey,
      kind: 'wicket',
      badge: 'OUT!',
      title: wicketDelta > 1 ? `${wicketDelta} Wickets!` : 'Wicket Fallen!',
      subtitle: `${next.teamShortName} ${next.runs}/${next.wickets} (${next.overs} ov)`,
      tone: 'red',
      durationMs: 4800,
      isMajor: true,
    };
  }
  if (runDelta === 6) {
    return {
      key: seqKey,
      kind: 'six',
      badge: 'SIX!',
      title: 'Maximum — Six!',
      subtitle: `${next.teamShortName} ${next.runs}/${next.wickets} (${next.overs} ov)`,
      tone: 'emerald',
      durationMs: 4000,
      isMajor: true,
    };
  }
  if (runDelta === 4) {
    return {
      key: seqKey,
      kind: 'four',
      badge: 'FOUR',
      title: 'Boundary — Four!',
      subtitle: `${next.teamShortName} ${next.runs}/${next.wickets} (${next.overs} ov)`,
      tone: 'sky',
      durationMs: 3200,
      isMajor: true,
    };
  }
  if (runDelta === 3) {
    return {
      key: seqKey,
      kind: 'runs',
      badge: '3',
      title: 'Three Runs',
      subtitle: `${next.teamShortName} ${next.runs}/${next.wickets} (${next.overs} ov)`,
      tone: 'emerald',
      durationMs: 2600,
      isMajor: false,
    };
  }
  if (runDelta === 2) {
    return {
      key: seqKey,
      kind: 'runs',
      badge: '2',
      title: 'Two Runs',
      subtitle: `${next.teamShortName} ${next.runs}/${next.wickets} (${next.overs} ov)`,
      tone: 'slate',
      durationMs: 2400,
      isMajor: false,
    };
  }
  if (runDelta === 1) {
    return {
      key: seqKey,
      kind: 'runs',
      badge: '1',
      title: 'Single Taken',
      subtitle: `${next.teamShortName} ${next.runs}/${next.wickets} (${next.overs} ov)`,
      tone: 'slate',
      durationMs: 2400,
      isMajor: false,
    };
  }
  if (runDelta > 6) {
    return {
      key: seqKey,
      kind: 'six',
      badge: `+${runDelta}`,
      title: `+${runDelta} Runs Added`,
      subtitle: `${next.teamShortName} ${next.runs}/${next.wickets} (${next.overs} ov)`,
      tone: 'emerald',
      durationMs: 3400,
      isMajor: true,
    };
  }
  if (next.overs !== prev.overs && runDelta === 0) {
    return {
      key: seqKey,
      kind: 'dot',
      badge: '•',
      title: 'Dot Ball',
      subtitle: `${next.teamShortName} ${next.runs}/${next.wickets} (${next.overs} ov)`,
      tone: 'slate',
      durationMs: 2200,
      isMajor: false,
    };
  }
  return null;
}

/**
 * Broadcast-style scoreboard card matching the simulated `ScoreboardCard` layout
 * (same top stripe, team logos, giant `Barlow Condensed` score, 3 KPI tiles,
 * progress bar, articulated Toy Umpire dock + overlay, and batter/bowler crease strip)
 * strictly driven by verified real match data.
 */
export function RealMatchCard({ fixture, selectedInnings = null, otherInnings = [] }) {
  const [flashClass, setFlashClass] = useState('');
  const [overlaySignal, setOverlaySignal] = useState(null);
  const [activeDeltaSignal, setActiveDeltaSignal] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const prevScoreRef = useRef(null);
  const flashTimerRef = useRef(null);
  const overlayTimerRef = useRef(null);

  const isLive = fixture?.status === 'live';
  const isUpcoming = fixture?.status === 'upcoming';
  const isCompleted = fixture?.status === 'completed';
  const isLiveFeed = fixture?.source === 'cricketdata-live';

  useEffect(() => {
    if (!isUpcoming) return undefined;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [isUpcoming]);

  useEffect(() => {
    prevScoreRef.current = null;
    setActiveDeltaSignal(null);
    setOverlaySignal(null);
    setFlashClass('');
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      if (overlayTimerRef.current) clearTimeout(overlayTimerRef.current);
    };
  }, [fixture?.id, selectedInnings?.label]);

  // Trigger real animated Toy Umpire callout whenever a real live API poll updates score
  useEffect(() => {
    if (!selectedInnings || !isLive) return;
    const snapshot = {
      runs: selectedInnings.runs,
      wickets: selectedInnings.wickets,
      overs: selectedInnings.overs,
      teamShortName: selectedInnings.teamShortName,
    };
    if (!prevScoreRef.current) {
      prevScoreRef.current = snapshot;
      return;
    }
    const prev = prevScoreRef.current;
    if (
      prev.runs === snapshot.runs &&
      prev.wickets === snapshot.wickets &&
      prev.overs === snapshot.overs
    ) {
      return;
    }
    prevScoreRef.current = snapshot;

    const deltaSig = deriveRealDeltaSignal(prev, snapshot, fixture);
    if (!deltaSig) return;

    setActiveDeltaSignal(deltaSig);
    setOverlaySignal(deltaSig);
    setFlashClass(
      deltaSig.kind === 'wicket'
        ? 'flash-wicket'
        : deltaSig.kind === 'six'
        ? 'flash-six'
        : deltaSig.kind === 'four'
        ? 'flash-four'
        : 'flash-score'
    );

    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setFlashClass(''), 1200);

    if (overlayTimerRef.current) clearTimeout(overlayTimerRef.current);
    overlayTimerRef.current = setTimeout(
      () => setOverlaySignal(null),
      deltaSig.durationMs || 2800
    );
  }, [
    fixture,
    isLive,
    selectedInnings?.runs,
    selectedInnings?.wickets,
    selectedInnings?.overs,
    selectedInnings?.teamShortName,
  ]);

  const baseSignal = useMemo(
    () => (fixture ? deriveRealStateSignal(fixture, selectedInnings) : null),
    [fixture, selectedInnings]
  );

  const umpireSignal = activeDeltaSignal || baseSignal;
  const countdown = isUpcoming ? getCountdownParts(fixture?.startTime, nowMs) : null;
  const localStart = formatLocalStart(fixture?.startTime);

  if (!fixture) return null;

  const isBattingTeamA =
    !selectedInnings || selectedInnings.teamShortName === fixture.teamA?.shortName;
  const battingTeam = isBattingTeamA ? fixture.teamA : fixture.teamB;
  const bowlingTeam = isBattingTeamA ? fixture.teamB : fixture.teamA;

  const formatUpper = String(fixture.format || 'T20').toUpperCase();
  const oversLimit =
    formatUpper === 'ODI' ? 50 : formatUpper === 'TEST' ? 90 : 20;
  const progressLabel = formatUpper === 'TEST' ? 'INNINGS (90 OV REF)' : 'INNINGS PROGRESS';
  const ballsBowled = parseOversToBalls(selectedInnings?.overs);
  const completedOversPct = Math.min(100, (ballsBowled / (oversLimit * 6)) * 100);

  // Pull real verified not-out batters & lead bowler for the crease strip
  const notOutBatters = (selectedInnings?.batting || []).filter((b) => b.notOut);
  const striker = notOutBatters[0] || null;
  const nonStriker = notOutBatters[1] || null;
  const bowler = (selectedInnings?.bowling || [])[0] || null;

  // Show 4s / 6s only when every batter row includes verified boundary counts
  const battingRows = selectedInnings?.batting || [];
  const hasBoundaryData =
    battingRows.length > 0 && battingRows.every((b) => b.fours != null && b.sixes != null);
  const totalFours = (selectedInnings?.batting || []).reduce(
    (sum, b) => sum + (Number(b.fours) || 0),
    0
  );
  const totalSixes = (selectedInnings?.batting || []).reduce(
    (sum, b) => sum + (Number(b.sixes) || 0),
    0
  );
  const wktsLeft = selectedInnings ? Math.max(0, 10 - (selectedInnings.wickets ?? 0)) : 10;

  return (
    <>
      <UmpireEventOverlay signal={overlaySignal} />

      <section
        aria-label={`${fixture.title} real match scoreboard`}
        aria-live="polite"
        className={`surface-card relative overflow-hidden rounded-xl border transition-colors duration-300 ${
          isLive ? 'border-[#B51A2B]/60' : 'border-[#384358]'
        } ${flashClass}`}
      >
        {/* Identical subtle top brand stripe */}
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
                  isLive
                    ? 'border-[#B51A2B] bg-[#B51A2B] text-white'
                    : isCompleted
                    ? 'border-[#384358] bg-[#384358]/60 text-slate-200'
                    : 'border-[#FFA586]/40 bg-[#541A2E]/60 text-[#FFA586]'
                }`}
              >
                {isLive && <span className="h-1.5 w-1.5 rounded-full bg-white live-dot" />}
                {isCompleted ? 'FINAL' : isUpcoming ? 'UPCOMING' : 'LIVE'}
              </span>
              <span className="rounded-full border border-[#384358] bg-[#384358]/55 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-slate-300 uppercase">
                {formatUpper} • {fixture.subtitle}
              </span>
              <span className="rounded-full border border-[#FFA586]/40 bg-[#FFA586]/12 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#FFA586] uppercase">
                {isLiveFeed
                  ? 'Live Feed'
                  : `Real Snapshot • ${fixture.snapshotDate || '2026-12-27'}`}
              </span>
            </div>

            {fixture.venue && (
              <span className="hidden truncate text-[11px] font-medium text-slate-400 sm:inline">
                {fixture.venue}
              </span>
            )}
          </div>

          {/* Main Score Row with Team Logos (matching ScoreboardCard) */}
          <div className="mt-5 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                <TeamLogo code={battingTeam?.shortName} name={battingTeam?.name} size="xs" />
                <span>{battingTeam?.name}</span>
                <span className="text-slate-500">vs</span>
                <TeamLogo code={bowlingTeam?.shortName} name={bowlingTeam?.name} size="xs" />
                <span>{bowlingTeam?.name}</span>
              </div>

              {selectedInnings ? (
                <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 sm:flex-nowrap">
                  <TeamLogo code={battingTeam?.shortName} name={battingTeam?.name} size="md" />

                  <div className="flex items-baseline gap-x-2 whitespace-nowrap">
                    <div className="font-score flex shrink-0 items-baseline text-[3.1rem] leading-[0.88] font-extrabold tracking-tight text-white sm:text-[3.75rem]">
                      <AnimatedNumber value={selectedInnings.runs ?? 0} />
                      <span className="mx-0.5 text-slate-500">/</span>
                      <AnimatedNumber value={selectedInnings.wickets ?? 0} />
                    </div>

                    <div className="flex shrink-0 items-baseline gap-1 font-mono text-xs font-semibold whitespace-nowrap text-slate-300 sm:text-sm tabular-nums">
                      <span>({selectedInnings.overs || '0.0'}</span>
                      <span className="text-[10px] text-slate-500 uppercase">ov)</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <TeamLogo code={fixture.teamA?.shortName} name={fixture.teamA?.name} size="md" />
                  <span className="font-score text-3xl font-extrabold text-white uppercase sm:text-4xl">
                    {fixture.teamA?.shortName} <span className="text-[#FFA586]">vs</span>{' '}
                    {fixture.teamB?.shortName}
                  </span>
                  <TeamLogo code={fixture.teamB?.shortName} name={fixture.teamB?.name} size="md" />
                </div>
              )}

              {/* Prior / Other Innings Summary Line */}
              {otherInnings.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                  {otherInnings.map((inn) => (
                    <span key={inn.label}>
                      {inn.teamShortName}:{' '}
                      <strong className="font-mono text-slate-200 tabular-nums">
                        {inn.runs}/{inn.wickets} ({inn.overs || '—'})
                      </strong>
                    </span>
                  ))}
                </div>
              )}

              {isCompleted && fixture.statusNote && (
                <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[#FFA586]/35 bg-[#541A2E]/60 px-3 py-1.5 text-xs font-semibold text-[#FFA586]">
                  <Trophy className="h-3.5 w-3.5 text-[#FFA586]" aria-hidden="true" />
                  {fixture.statusNote}
                </div>
              )}
            </div>

            {/* Right KPI Tiles (matching ScoreboardCard) or Upcoming Countdown */}
            {isUpcoming && countdown && !countdown.started ? (
              <div className="grid shrink-0 grid-cols-4 gap-2 text-center lg:min-w-[268px]">
                {[
                  { label: 'Days', value: countdown.days },
                  { label: 'Hrs', value: countdown.hours },
                  { label: 'Min', value: countdown.mins },
                  { label: 'Sec', value: countdown.secs },
                ].map((unit) => (
                  <div
                    key={unit.label}
                    className="rounded-lg border border-[#384358] bg-[#1B2438] px-2.5 py-2.5"
                  >
                    <p className="font-score text-2xl leading-none font-bold text-[#FFA586] tabular-nums">
                      {String(unit.value).padStart(2, '0')}
                    </p>
                    <p className="mt-1 font-mono text-[9px] font-semibold text-slate-400 uppercase">
                      {unit.label}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid shrink-0 grid-cols-3 gap-2 sm:gap-2.5 lg:min-w-[248px]">
                <div className="rounded-lg border border-[#384358] bg-[#1B2438] px-3 py-2.5">
                  <p className="font-mono text-[9px] font-semibold tracking-[0.12em] text-slate-400 uppercase">
                    CRR
                  </p>
                  <p className="font-score mt-0.5 text-2xl font-bold leading-none text-[#FFA586] tabular-nums">
                    {selectedInnings?.runRate != null
                      ? Number(selectedInnings.runRate).toFixed(2)
                      : '—'}
                  </p>
                </div>
                <div className="rounded-lg border border-[#384358] bg-[#1B2438] px-3 py-2.5">
                  <p className="font-mono text-[9px] font-semibold tracking-[0.12em] text-slate-400 uppercase">
                    {selectedInnings?.extras?.total != null ? 'Extras' : 'Wkts Left'}
                  </p>
                  <p className="font-score mt-0.5 text-2xl font-bold leading-none text-[#FFA586] tabular-nums">
                    {selectedInnings?.extras?.total != null
                      ? selectedInnings.extras.total
                      : selectedInnings
                      ? wktsLeft
                      : '—'}
                  </p>
                </div>
                <div className="rounded-lg border border-[#384358] bg-[#1B2438] px-3 py-2.5">
                  <p className="font-mono text-[9px] font-semibold tracking-[0.12em] text-slate-400 uppercase">
                    {hasBoundaryData ? '4s / 6s' : 'Innings'}
                  </p>
                  <p className="font-score mt-0.5 text-2xl font-bold leading-none text-white tabular-nums">
                    {hasBoundaryData ? (
                      <>
                        <span className="text-[#FFA586]">{totalFours}</span>
                        <span className="mx-1 text-slate-600">/</span>
                        <span className="text-[#FFA586]">{totalSixes}</span>
                      </>
                    ) : (
                      <span className="text-[#FFA586]">
                        {selectedInnings ? `${(fixture.details?.innings?.length || 1)}` : '0'}
                      </span>
                    )}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Animated Innings Progress Bar */}
          {selectedInnings && (
            <div className="mt-5">
              <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] text-slate-400">
                <span>{progressLabel}</span>
                <span className="tabular-nums">
                  {selectedInnings.overs || '0.0'} / {oversLimit}.0 OV (
                  {Math.round(completedOversPct)}%)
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
          )}

          {/* Identical Inline Toy Umpire Signal Bar */}
          <UmpireDockBar signal={umpireSignal} />

          {/* Real Not-Out Batters & Lead Bowler Crease Strip */}
          {(striker || bowler) && (
            <div className="mt-4 grid gap-2 border-t border-[#384358] pt-4 sm:grid-cols-3">
              {striker && (
                <div className="flex items-center justify-between rounded-lg border border-[#FFA586]/40 bg-[#1B2438] px-3 py-2">
                  <div className="min-w-0">
                    <p className="font-mono text-[9px] font-bold tracking-[0.12em] text-[#FFA586] uppercase">
                      On Strike*
                    </p>
                    <p className="truncate text-xs font-semibold text-white">{striker.name}</p>
                  </div>
                  <div className="shrink-0 text-right font-mono tabular-nums">
                    <p className="text-sm font-bold text-white">
                      {striker.runs ?? 0}
                      {striker.balls != null && (
                        <span className="text-[11px] font-normal text-slate-400">
                          ({striker.balls})
                        </span>
                      )}
                    </p>
                    <p className="text-[9px] text-slate-400">
                      SR {striker.strikeRate != null ? Number(striker.strikeRate).toFixed(1) : '—'}
                    </p>
                  </div>
                </div>
              )}

              {nonStriker && (
                <div className="flex items-center justify-between rounded-lg border border-[#384358] bg-[#1B2438] px-3 py-2">
                  <div className="min-w-0">
                    <p className="font-mono text-[9px] font-semibold tracking-[0.12em] text-slate-400 uppercase">
                      Non-Striker
                    </p>
                    <p className="truncate text-xs font-semibold text-slate-200">
                      {nonStriker.name}
                    </p>
                  </div>
                  <div className="shrink-0 text-right font-mono tabular-nums">
                    <p className="text-sm font-bold text-slate-200">
                      {nonStriker.runs ?? 0}
                      {nonStriker.balls != null && (
                        <span className="text-[11px] font-normal text-slate-500">
                          ({nonStriker.balls})
                        </span>
                      )}
                    </p>
                    <p className="text-[9px] text-slate-500">
                      SR{' '}
                      {nonStriker.strikeRate != null
                        ? Number(nonStriker.strikeRate).toFixed(1)
                        : '—'}
                    </p>
                  </div>
                </div>
              )}

              {bowler && (
                <div className="flex items-center justify-between rounded-lg border border-[#384358] bg-[#1B2438] px-3 py-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 font-mono text-[9px] font-bold tracking-[0.12em] text-[#FFA586] uppercase">
                      <Crosshair className="h-2.5 w-2.5" aria-hidden="true" />
                      <span>Bowler</span>
                    </p>
                    <p className="truncate text-xs font-semibold text-white">{bowler.name}</p>
                  </div>
                  <div className="shrink-0 text-right font-mono tabular-nums">
                    <p className="text-sm font-bold text-white">
                      {bowler.wickets ?? 0}-{bowler.runs ?? '—'}
                      {bowler.overs != null && (
                        <span className="ml-1 text-[10px] font-normal text-slate-400">
                          ({bowler.overs})
                        </span>
                      )}
                    </p>
                    <p className="text-[9px] text-slate-400">
                      EC {bowler.economy != null ? Number(bowler.economy).toFixed(2) : '—'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Bottom Session / Toss Status Strip (mirrors Last 6 Balls row) */}
          <div className="mt-4 flex flex-col gap-2 border-t border-[#384358] pt-4 text-xs sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-2">
              <Flame className="h-3.5 w-3.5 shrink-0 text-[#FFA586]" aria-hidden="true" />
              <span className="truncate font-medium text-slate-200">
                {fixture.details?.sessionNote || fixture.statusNote || fixture.series}
              </span>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-3 font-mono text-[10px] text-slate-400">
              {fixture.details?.toss && (
                <span className="truncate text-slate-300">{fixture.details.toss}</span>
              )}
              {localStart && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3 text-[#FFA586]" aria-hidden="true" />
                  {localStart}
                </span>
              )}
              <span className="inline-flex items-center gap-1 sm:hidden">
                <MapPin className="h-3 w-3 text-slate-500" aria-hidden="true" />
                {fixture.venue}
              </span>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
