import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock,
  Info,
  ListChecks,
  MapPin,
  Radio,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Layout } from '../components/Layout.jsx';
import {
  BROADCAST_EASE,
  SPRING_SNAPPY,
  ScoreboardSkeleton,
} from '../components/MotionPrimitives.jsx';
import { TeamLogo } from '../components/TeamLogo.jsx';
import { Card, EmptyState, ErrorBanner } from '../components/UI.jsx';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';
import { apiRequest } from '../lib/api.js';

function formatMatchDateTime(isoString) {
  if (!isoString) return null;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return new Intl.DateTimeFormat(undefined, {
      weekday: 'long',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

function getCountdownParts(isoString, nowMs) {
  if (!isoString) return null;
  const target = new Date(isoString).getTime();
  if (Number.isNaN(target)) return null;
  const diff = Math.max(0, target - nowMs);
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const mins = Math.floor((diff % 3_600_000) / 60_000);
  const secs = Math.floor((diff % 60_000) / 1000);
  return { days, hours, mins, secs, started: diff <= 0 };
}

function fmtCell(val) {
  if (val === null || val === undefined || val === '') return '—';
  return val;
}

export default function FixtureDetailPage() {
  const { id } = useParams();
  const { liveMatches } = useMatchSocket();
  const [fixture, setFixture] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('scorecard'); // scorecard | info
  const [activeInningsIdx, setActiveInningsIdx] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadFixture = async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const data = await apiRequest(`/api/fixtures/${encodeURIComponent(id || '')}`);
      setFixture(data?.fixture || null);
      setError('');
    } catch (err) {
      setError(err?.message || 'Unable to load match details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setActiveInningsIdx(0);
    setActiveTab('scorecard');
    loadFixture(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Live poll only when external live feed is active; tick countdown smoothly every second for upcoming
  useEffect(() => {
    if (!fixture) return undefined;
    if (fixture.status === 'upcoming') {
      const idTick = setInterval(() => setNowMs(Date.now()), 1000);
      return () => clearInterval(idTick);
    }
    if (fixture.status === 'live' && fixture.source === 'cricketdata-live') {
      const poll = setInterval(() => loadFixture(false), 60_000);
      return () => clearInterval(poll);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fixture?.id, fixture?.status, fixture?.source]);

  const inningsList = fixture?.details?.innings || [];
  const selectedInnings = inningsList[activeInningsIdx] || inningsList[0] || null;
  const countdown = useMemo(
    () =>
      fixture?.status === 'upcoming' ? getCountdownParts(fixture.startTime, nowMs) : null,
    [fixture?.status, fixture?.startTime, nowMs]
  );

  // Map latest innings score to each team for the broadcast hero row
  const teamScoreMap = useMemo(() => {
    const map = {};
    for (const inn of inningsList) {
      if (!inn?.teamShortName) continue;
      if (!map[inn.teamShortName]) map[inn.teamShortName] = [];
      map[inn.teamShortName].push(`${inn.runs}/${inn.wickets}${inn.overs ? ` (${inn.overs})` : ''}`);
    }
    return map;
  }, [inningsList]);

  const isLive = fixture?.status === 'live';
  const isUpcoming = fixture?.status === 'upcoming';
  const localStart = formatMatchDateTime(fixture?.startTime);

  return (
    <Layout>
      <div className="space-y-5">
        {/* Back Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#384358] bg-[#242F49] px-3.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-[#FFA586]/45 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Matches
          </Link>

          {fixture && (
            <span className="rounded-full border border-[#384358] bg-[#1B2438] px-3 py-1 font-mono text-[10px] font-semibold text-slate-400">
              {fixture.source === 'cricketdata-live'
                ? 'Live Scores Feed'
                : `Verified Snapshot • ${fixture.snapshotDate || '2026-12-26'}`}
            </span>
          )}
        </div>

        {loading ? (
          <ScoreboardSkeleton />
        ) : error || !fixture ? (
          <Card className="p-6">
            <ErrorBanner
              message={error || 'Match not found'}
              onRetry={() => loadFixture(true)}
            />
          </Card>
        ) : (
          <>
            {/* Broadcast-Style Match Scoreboard Hero */}
            <section
              aria-label="Fixture scoreboard"
              className={`surface-card relative overflow-hidden rounded-xl border ${
                isLive ? 'border-[#B51A2B]/60' : 'border-[#384358]'
              }`}
            >
              <div
                aria-hidden="true"
                className="h-[3px] w-full bg-gradient-to-r from-[#B51A2B] via-[#FFA586] to-[#384358]"
              />

              <div className="p-5 sm:p-6">
                {/* Meta Row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {isLive ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#B51A2B] px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.1em] text-white uppercase">
                        <span className="h-1.5 w-1.5 rounded-full bg-white live-dot" />
                        In Progress
                      </span>
                    ) : isUpcoming ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFA586]/40 bg-[#541A2E]/70 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.1em] text-[#FFA586] uppercase">
                        <CalendarClock className="h-3 w-3" aria-hidden="true" />
                        Upcoming
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#384358] bg-[#384358]/60 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.1em] text-slate-200 uppercase">
                        <CheckCircle2 className="h-3 w-3 text-[#FFA586]" aria-hidden="true" />
                        Completed
                      </span>
                    )}
                    <span className="rounded-full border border-[#384358] bg-[#1B2438] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-slate-300 uppercase">
                      {fixture.format}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      {fixture.subtitle}
                    </span>
                  </div>
                  <span className="text-[11px] font-medium text-slate-400">
                    {fixture.series}
                  </span>
                </div>

                {/* Teams & Scoreboard */}
                <div className="mt-6 grid gap-5 lg:grid-cols-12 lg:items-center">
                  <div className="space-y-4 lg:col-span-7">
                    {[fixture.teamA, fixture.teamB].map((team) => {
                      const scores = teamScoreMap[team?.shortName] || [];
                      return (
                        <div
                          key={team?.shortName || team?.name}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#384358]/80 bg-[#1B2438] px-4 py-3"
                        >
                          <div className="flex min-w-0 items-center gap-3.5">
                            <TeamLogo code={team?.shortName} name={team?.name} size="lg" />
                            <div className="min-w-0">
                              <h2 className="font-display truncate text-lg font-bold text-white sm:text-xl">
                                {team?.name}
                              </h2>
                              <p className="font-mono text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                                {team?.shortName}
                              </p>
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            {scores.length > 0 ? (
                              <p className="font-score text-3xl leading-none font-extrabold text-white tabular-nums sm:text-4xl">
                                {scores.join(' & ')}
                              </p>
                            ) : (
                              <span className="font-mono text-xs text-slate-500">
                                {isUpcoming ? 'Scheduled' : 'Yet to bat'}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Right Side: Live Status / Countdown Box */}
                  <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#384358] bg-[#1B2438] p-4 lg:col-span-5">
                    {isUpcoming && countdown && !countdown.started ? (
                      <div>
                        <p className="font-mono text-[10px] font-bold tracking-[0.14em] text-[#FFA586] uppercase">
                          Starts In
                        </p>
                        <div className="mt-2.5 grid grid-cols-4 gap-2 text-center">
                          {[
                            { label: 'Days', value: countdown.days },
                            { label: 'Hrs', value: countdown.hours },
                            { label: 'Min', value: countdown.mins },
                            { label: 'Sec', value: countdown.secs },
                          ].map((unit) => (
                            <div
                              key={unit.label}
                              className="rounded-lg border border-[#384358] bg-[#242F49] py-2"
                            >
                              <p className="font-score text-2xl leading-none font-extrabold text-white tabular-nums sm:text-3xl">
                                {String(unit.value).padStart(2, '0')}
                              </p>
                              <p className="mt-1 font-mono text-[9px] text-slate-400 uppercase">
                                {unit.label}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div>
                        <p className="font-mono text-[10px] font-bold tracking-[0.14em] text-[#FFA586] uppercase">
                          Match Status
                        </p>
                        <p className="mt-1.5 text-sm font-semibold leading-snug text-white">
                          {fixture.details?.sessionNote || fixture.statusNote || 'In progress'}
                        </p>
                        {fixture.details?.toss && (
                          <p className="mt-2 text-xs text-slate-400">
                            <span className="font-semibold text-slate-300">Toss:</span>{' '}
                            {fixture.details.toss}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="space-y-1.5 border-t border-[#384358] pt-3 text-xs text-slate-300">
                      <div className="flex items-start gap-2">
                        <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FFA586]" aria-hidden="true" />
                        <span>
                          <span className="font-medium text-white">
                            {localStart || fixture.dateLabel || 'Time TBD'}
                          </span>
                          {fixture.dailyStartIst && (
                            <span className="block font-mono text-[10px] text-slate-400">
                              {fixture.dateLabel} • {fixture.dailyStartIst}
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="flex items-start gap-2 text-slate-400">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                        <span>{fixture.venue}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Status Strip */}
                {(fixture.statusNote || fixture.details?.seriesNote) && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FFA586]/30 bg-[#541A2E]/50 px-3.5 py-2 text-xs text-[#FFA586]">
                    <span className="font-medium">{fixture.statusNote}</span>
                    {fixture.details?.seriesNote && (
                      <span className="font-mono text-[10px] text-slate-200">
                        {fixture.details.seriesNote}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </section>

            {/* Tabs: Scorecard vs Highlights & Match Info */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Match detail sections"
                className="flex items-center gap-1 rounded-full border border-[#384358] bg-[#1B2438] p-1 font-mono text-[11px]"
              >
                {[
                  { id: 'scorecard', label: 'Scorecard', icon: ListChecks },
                  { id: 'info', label: 'Match Info & Notes', icon: Info },
                ].map(({ id: tabId, label, icon: Icon }) => {
                  const active = activeTab === tabId;
                  return (
                    <button
                      key={tabId}
                      role="tab"
                      type="button"
                      aria-selected={active}
                      onClick={() => setActiveTab(tabId)}
                      className={`relative flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-semibold transition-colors ${
                        active ? 'text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="fixture-detail-tab"
                          transition={SPRING_SNAPPY}
                          className="absolute inset-0 rounded-full bg-[#B51A2B]"
                        />
                      )}
                      <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                      <span className="relative z-10">{label}</span>
                    </button>
                  );
                })}
              </div>

              <Link
                to={
                  liveMatches.some((m) => m.matchId === fixture.id)
                    ? `/match/${encodeURIComponent(fixture.id)}`
                    : '/live'
                }
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  liveMatches.some((m) => m.matchId === fixture.id)
                    ? 'bg-[#B51A2B] text-white hover:bg-[#991524]'
                    : 'border border-[#384358] bg-[#242F49] text-[#FFA586] hover:border-[#FFA586]/50'
                }`}
              >
                <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                {liveMatches.some((m) => m.matchId === fixture.id)
                  ? 'Watch Live & Predict'
                  : 'Open Ball-by-Ball Live Match'}
              </Link>
            </div>

            <AnimatePresence mode="wait">
              {activeTab === 'scorecard' ? (
                <motion.div
                  key="tab-scorecard"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: BROADCAST_EASE }}
                  className="space-y-4"
                >
                  {inningsList.length === 0 ? (
                    <Card className="p-6">
                      <EmptyState
                        icon={CalendarClock}
                        title={
                          isUpcoming
                            ? 'Match has not started yet'
                            : 'Detailed scorecard not published yet'
                        }
                        description={
                          isUpcoming
                            ? `Scorecard, batting figures, and bowling stats will appear here once ${fixture.teamA?.name} vs ${fixture.teamB?.name} gets underway.`
                            : 'Live auto-updating external scorecards activate automatically when CRICKET_API_KEY is configured.'
                        }
                        action={
                          <Link
                            to="/live"
                            className="inline-flex rounded-full bg-[#B51A2B] px-4 py-2 text-xs font-semibold text-white uppercase hover:bg-[#991524]"
                          >
                            Watch Live Simulated Match
                          </Link>
                        }
                      />
                    </Card>
                  ) : (
                    <>
                      {/* Innings Switcher */}
                      {inningsList.length > 1 && (
                        <div className="flex flex-wrap gap-2">
                          {inningsList.map((inn, idx) => {
                            const selected = idx === activeInningsIdx;
                            return (
                              <button
                                key={inn.label}
                                type="button"
                                onClick={() => setActiveInningsIdx(idx)}
                                className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                                  selected
                                    ? 'border-[#FFA586] bg-[#FFA586] text-[#161E2F]'
                                    : 'border-[#384358] bg-[#242F49] text-slate-200 hover:border-[#FFA586]/45'
                                }`}
                              >
                                <TeamLogo
                                  code={inn.teamShortName}
                                  name={inn.teamName}
                                  size="xs"
                                />
                                <span>
                                  {inn.teamShortName}: {inn.runs}/{inn.wickets} ({inn.overs})
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {selectedInnings && (
                        <Card className="overflow-hidden p-0">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#384358] bg-[#1B2438] px-5 py-3.5">
                            <div className="flex items-center gap-2.5">
                              <TeamLogo
                                code={selectedInnings.teamShortName}
                                name={selectedInnings.teamName}
                                size="sm"
                              />
                              <div>
                                <h3 className="font-display text-sm font-bold text-white">
                                  {selectedInnings.label}
                                </h3>
                                {selectedInnings.runRate != null && (
                                  <p className="font-mono text-[10px] text-slate-400 tabular-nums">
                                    Run Rate {Number(selectedInnings.runRate).toFixed(2)}
                                  </p>
                                )}
                              </div>
                            </div>
                            <span className="font-score text-2xl font-extrabold text-[#FFA586] tabular-nums">
                              {selectedInnings.runs}/{selectedInnings.wickets}{' '}
                              <span className="font-mono text-xs font-semibold text-slate-400">
                                ({selectedInnings.overs} ov)
                              </span>
                            </span>
                          </div>

                          {/* Batting Table */}
                          {selectedInnings.batting?.length > 0 && (
                            <div className="overflow-x-auto">
                              <table className="w-full min-w-[540px] text-left text-xs">
                                <thead>
                                  <tr className="border-b border-[#384358] font-mono text-[10px] tracking-wider text-slate-400 uppercase">
                                    <th className="px-5 py-2.5 font-semibold">Batter</th>
                                    <th className="px-3 py-2.5 font-semibold">Status</th>
                                    <th className="px-3 py-2.5 text-right font-semibold">R</th>
                                    <th className="px-3 py-2.5 text-right font-semibold">B</th>
                                    <th className="px-3 py-2.5 text-right font-semibold">4s</th>
                                    <th className="px-3 py-2.5 text-right font-semibold">6s</th>
                                    <th className="px-5 py-2.5 text-right font-semibold">SR</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[#384358]/60">
                                  {selectedInnings.batting.map((b) => (
                                    <tr
                                      key={b.name}
                                      className="transition-colors hover:bg-[#1B2438]/70"
                                    >
                                      <td className="px-5 py-2.5 font-semibold text-white">
                                        {b.name}
                                        {b.notOut && (
                                          <span className="ml-1 text-[#FFA586]">*</span>
                                        )}
                                      </td>
                                      <td className="px-3 py-2.5 text-[11px] text-slate-400">
                                        {b.dismissal}
                                      </td>
                                      <td className="px-3 py-2.5 text-right font-mono font-bold text-white tabular-nums">
                                        {fmtCell(b.runs)}
                                      </td>
                                      <td className="px-3 py-2.5 text-right font-mono text-slate-300 tabular-nums">
                                        {fmtCell(b.balls)}
                                      </td>
                                      <td className="px-3 py-2.5 text-right font-mono text-slate-300 tabular-nums">
                                        {fmtCell(b.fours)}
                                      </td>
                                      <td className="px-3 py-2.5 text-right font-mono text-slate-300 tabular-nums">
                                        {fmtCell(b.sixes)}
                                      </td>
                                      <td className="px-5 py-2.5 text-right font-mono text-[#FFA586] tabular-nums">
                                        {b.strikeRate != null
                                          ? Number(b.strikeRate).toFixed(1)
                                          : '—'}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}

                          {/* Extras / Total / Did Not Bat / Fall of Wickets */}
                          <div className="space-y-2 border-t border-[#384358] bg-[#1B2438]/60 px-5 py-3 text-xs">
                            {selectedInnings.extras?.total != null && (
                              <div className="flex items-center justify-between text-slate-300">
                                <span>Extras</span>
                                <span className="font-mono font-semibold text-white tabular-nums">
                                  {selectedInnings.extras.total}
                                  {selectedInnings.extras.byes != null &&
                                    ` (b ${selectedInnings.extras.byes}, lb ${selectedInnings.extras.legByes ?? 0}, w ${selectedInnings.extras.wides ?? 0}, nb ${selectedInnings.extras.noBalls ?? 0})`}
                                </span>
                              </div>
                            )}

                            {selectedInnings.didNotBat?.length > 0 && (
                              <p className="text-[11px] text-slate-400">
                                <span className="font-semibold text-slate-300">Did not bat:</span>{' '}
                                {selectedInnings.didNotBat.join(', ')}
                              </p>
                            )}

                            {selectedInnings.fallOfWickets?.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                <span className="mr-1 font-mono text-[10px] font-semibold text-slate-400 uppercase">
                                  Fall of Wickets:
                                </span>
                                {selectedInnings.fallOfWickets.map((fow) => (
                                  <span
                                    key={fow}
                                    className="rounded-full border border-[#384358] bg-[#242F49] px-2.5 py-0.5 font-mono text-[10px] text-slate-300"
                                  >
                                    {fow}
                                  </span>
                                ))}
                              </div>
                            )}

                            {selectedInnings.note && (
                              <p className="pt-1 text-[11px] text-slate-400">
                                {selectedInnings.note}
                              </p>
                            )}
                          </div>

                          {/* Bowling Table */}
                          {selectedInnings.bowling?.length > 0 && (
                            <div className="border-t border-[#384358]">
                              <div className="bg-[#1B2438] px-5 py-2 font-mono text-[10px] font-bold tracking-[0.12em] text-[#FFA586] uppercase">
                                Bowling
                              </div>
                              <div className="overflow-x-auto">
                                <table className="w-full min-w-[460px] text-left text-xs">
                                  <thead>
                                    <tr className="border-b border-[#384358] font-mono text-[10px] tracking-wider text-slate-400 uppercase">
                                      <th className="px-5 py-2.5 font-semibold">Bowler</th>
                                      <th className="px-3 py-2.5 text-right font-semibold">O</th>
                                      <th className="px-3 py-2.5 text-right font-semibold">M</th>
                                      <th className="px-3 py-2.5 text-right font-semibold">R</th>
                                      <th className="px-3 py-2.5 text-right font-semibold">W</th>
                                      <th className="px-5 py-2.5 text-right font-semibold">Econ</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-[#384358]/60">
                                    {selectedInnings.bowling.map((bw) => (
                                      <tr
                                        key={bw.name}
                                        className="transition-colors hover:bg-[#1B2438]/70"
                                      >
                                        <td className="px-5 py-2.5 font-semibold text-white">
                                          {bw.name}
                                        </td>
                                        <td className="px-3 py-2.5 text-right font-mono text-slate-300 tabular-nums">
                                          {fmtCell(bw.overs)}
                                        </td>
                                        <td className="px-3 py-2.5 text-right font-mono text-slate-300 tabular-nums">
                                          {fmtCell(bw.maidens)}
                                        </td>
                                        <td className="px-3 py-2.5 text-right font-mono text-slate-300 tabular-nums">
                                          {fmtCell(bw.runs)}
                                        </td>
                                        <td className="px-3 py-2.5 text-right font-mono font-bold text-[#FFA586] tabular-nums">
                                          {fmtCell(bw.wickets)}
                                        </td>
                                        <td className="px-5 py-2.5 text-right font-mono text-slate-300 tabular-nums">
                                          {bw.economy != null
                                            ? Number(bw.economy).toFixed(2)
                                            : '—'}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          )}
                        </Card>
                      )}
                    </>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="tab-info"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: BROADCAST_EASE }}
                  className="grid gap-4 lg:grid-cols-2"
                >
                  <Card className="p-5">
                    <h3 className="font-display flex items-center gap-2 text-sm font-bold text-white">
                      <Trophy className="h-4 w-4 text-[#FFA586]" aria-hidden="true" />
                      Match Details
                    </h3>
                    <dl className="mt-4 divide-y divide-[#384358]/70 text-xs">
                      {[
                        ['Series', fixture.series],
                        ['Match', fixture.subtitle],
                        ['Format', fixture.format],
                        ['Venue', fixture.venue],
                        ['Date', fixture.dateLabel],
                        ['Start (IST)', fixture.dailyStartIst || 'See local time'],
                        ['Start (Local)', localStart || 'TBD'],
                        ['Toss', fixture.details?.toss || 'Pending'],
                      ].map(([k, v]) => (
                        <div key={k} className="flex items-start justify-between gap-4 py-2.5">
                          <dt className="font-mono text-[10px] font-semibold text-slate-400 uppercase">
                            {k}
                          </dt>
                          <dd className="text-right font-medium text-white">{v || '—'}</dd>
                        </div>
                      ))}
                    </dl>
                  </Card>

                  <Card className="p-5">
                    <h3 className="font-display flex items-center gap-2 text-sm font-bold text-white">
                      <Sparkles className="h-4 w-4 text-[#FFA586]" aria-hidden="true" />
                      Key Highlights
                    </h3>
                    {fixture.details?.highlights?.length > 0 ? (
                      <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-slate-300">
                        {fixture.details.highlights.map((note) => (
                          <li
                            key={note}
                            className="rounded-lg border border-[#384358] bg-[#1B2438] p-3"
                          >
                            {note}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-4 text-xs text-slate-400">
                        Match highlights and session notes appear once play begins.
                      </p>
                    )}

                    {fixture.source !== 'cricketdata-live' && (
                      <p className="mt-4 rounded-lg border border-[#384358] bg-[#1B2438]/70 px-3 py-2 text-[11px] text-slate-400">
                        External match snapshot dated {fixture.snapshotDate || '2026-12-26'}. Live
                        ball-by-ball streaming is active on the Featured Match Centre.
                      </p>
                    )}
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}
      </div>
    </Layout>
  );
}
