import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, CalendarClock, CheckCircle2, Clock, MapPin, Radio } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';
import { apiRequest } from '../lib/api.js';
import { BROADCAST_EASE, SPRING_SNAPPY } from './MotionPrimitives.jsx';
import { TeamLogo } from './TeamLogo.jsx';
import { Card, EmptyState } from './UI.jsx';

function formatMatchDateTime(isoString) {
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

function formatCountdown(isoString, nowMs) {
  if (!isoString) return null;
  const target = new Date(isoString).getTime();
  if (Number.isNaN(target)) return null;
  const diffMs = target - nowMs;
  if (diffMs <= 0) return 'Starting soon';
  const totalMin = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (days >= 1) return `In ${days}d ${hours}h`;
  if (hours >= 1) return `In ${hours}h ${mins}m`;
  return `In ${Math.max(1, mins)}m`;
}

function FixtureCard({ fixture, nowMs, liveRoom = null }) {
  const isLive = fixture.status === 'live';
  const isUpcoming = fixture.status === 'upcoming';
  const localTime = formatMatchDateTime(fixture.startTime);
  const countdown = isUpcoming ? formatCountdown(fixture.startTime, nowMs) : null;
  const hasLiveRoom = Boolean(liveRoom);
  const primaryTo = hasLiveRoom
    ? `/match/${encodeURIComponent(fixture.id)}`
    : `/fixture/${encodeURIComponent(fixture.id)}`;

  const scoresByTeam = {};
  if (hasLiveRoom && liveRoom.scoreboard) {
    const sb = liveRoom.scoreboard;
    scoresByTeam[sb.battingShortName] = [`${sb.runs}/${sb.wickets} (${sb.overs})`];
    if (liveRoom.innings === 2 && liveRoom.inningsSummary?.[1]) {
      const i1 = liveRoom.inningsSummary[1];
      scoresByTeam[i1.battingShortName] = [`${i1.runs}/${i1.wickets} (${i1.overs})`];
    }
  } else if (Array.isArray(fixture.inningsScores)) {
    for (const inn of fixture.inningsScores) {
      if (!inn?.teamShortName) continue;
      if (!scoresByTeam[inn.teamShortName]) scoresByTeam[inn.teamShortName] = [];
      scoresByTeam[inn.teamShortName].push(
        `${inn.runs}/${inn.wickets}${inn.overs ? ` (${inn.overs})` : ''}`
      );
    }
  }

  return (
    <Link
      to={primaryTo}
      className="group block min-w-0 rounded-xl focus-visible:outline-2 focus-visible:outline-[#FFA586]"
    >
      <motion.div
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.99 }}
        transition={{ duration: 0.16, ease: BROADCAST_EASE }}
        className="h-full"
      >
        <Card
          className={`flex h-full min-w-0 flex-col justify-between overflow-hidden p-4 transition-colors group-hover:border-[#FFA586]/50 ${
            isLive ? 'border-[#B51A2B]/60' : ''
          }`}
        >
          <div className="min-w-0">
            {/* Status & Format Row */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
              <div className="flex items-center gap-1.5">
                {isLive ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#B51A2B] px-2.5 py-0.5 font-mono font-bold tracking-wider text-white uppercase">
                    <span className="h-1.5 w-1.5 rounded-full bg-white live-dot" />
                    In Progress
                  </span>
                ) : isUpcoming ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#FFA586]/35 bg-[#541A2E]/60 px-2.5 py-0.5 font-mono font-bold tracking-wider text-[#FFA586] uppercase">
                    <CalendarClock className="h-3 w-3" aria-hidden="true" />
                    Upcoming
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#384358] bg-[#384358]/60 px-2.5 py-0.5 font-mono font-bold tracking-wider text-slate-200 uppercase">
                    <CheckCircle2 className="h-3 w-3 text-[#FFA586]" aria-hidden="true" />
                    Completed
                  </span>
                )}
                <span className="rounded-full border border-[#384358] bg-[#1B2438] px-2 py-0.5 font-mono font-semibold text-slate-300 uppercase">
                  {fixture.format}
                </span>
              </div>

              {countdown ? (
                <span className="rounded-full bg-[#FFA586]/15 px-2.5 py-0.5 font-mono font-bold text-[#FFA586] tabular-nums">
                  {countdown}
                </span>
              ) : (
                <ArrowUpRight
                  className="h-3.5 w-3.5 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#FFA586]"
                  aria-hidden="true"
                />
              )}
            </div>

            {/* Series & Match Subtitle */}
            <p className="mt-2.5 truncate text-[11px] font-medium text-slate-400">
              {fixture.series} • {fixture.subtitle}
            </p>

            {/* Teams + Inline Scores */}
            <div className="mt-3 space-y-2">
              {[fixture.teamA, fixture.teamB].map((team) => {
                const teamScores = scoresByTeam[team?.shortName];
                return (
                  <div
                    key={team?.shortName || team?.name}
                    className="flex items-center justify-between gap-2"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <TeamLogo code={team?.shortName} name={team?.name} size="sm" />
                      <span className="font-display truncate text-sm font-bold text-white">
                        {team?.name}
                      </span>
                    </div>
                    {teamScores ? (
                      <span className="shrink-0 font-score text-lg leading-none font-bold text-[#FFA586] tabular-nums">
                        {teamScores.join(' & ')}
                      </span>
                    ) : (
                      <span className="shrink-0 font-mono text-[10px] font-semibold text-slate-400">
                        {team?.shortName}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Live / Completed Score Summary */}
            {fixture.scoreSummary && !fixture.inningsScores?.length && (
              <div className="mt-3 rounded-lg border border-[#384358] bg-[#1B2438] px-3 py-2 font-mono text-xs font-bold text-[#FFA586] tabular-nums">
                {fixture.scoreSummary}
              </div>
            )}
          </div>

          {/* Footer: Date/Time, Venue & Note */}
          <div className="mt-3.5 space-y-1.5 border-t border-[#384358]/80 pt-3 text-[11px] text-slate-300">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <Clock className="h-3.5 w-3.5 shrink-0 text-[#FFA586]" aria-hidden="true" />
              <span className="font-medium text-white">
                {localTime || fixture.dateLabel || 'Time TBD'}
              </span>
              {fixture.dailyStartIst && (
                <span className="font-mono text-[10px] text-slate-400">
                  ({fixture.dateLabel} • {fixture.dailyStartIst})
                </span>
              )}
            </div>

            <div className="flex min-w-0 items-center gap-2 text-slate-400">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
              <span className="truncate">{fixture.venue}</span>
            </div>

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <p className="truncate text-[11px] leading-snug text-[#FFA586]/90">
                {hasLiveRoom
                  ? 'Live predictions, chat, umpire calls & AI'
                  : fixture.statusNote || (isUpcoming ? 'Match preview & timings' : 'Full scorecard')}
              </p>
              <span className="shrink-0 font-mono text-[10px] font-semibold text-slate-300 transition-colors group-hover:text-white">
                {hasLiveRoom
                  ? 'Watch Live →'
                  : fixture.hasScorecard || isLive
                  ? 'Scorecard →'
                  : 'Details →'}
              </span>
            </div>
            {hasLiveRoom && (
              <div className="flex items-center justify-between gap-2 pt-1 text-[10px]">
                <span className="rounded-full border border-[#FFA586]/30 bg-[#541A2E]/60 px-2 py-0.5 font-mono font-semibold text-[#FFA586] uppercase">
                  Simulated Live View
                </span>
                <span className="truncate text-slate-400">
                  Real Snapshot: {fixture.scoreSummary || 'Day 1'}
                </span>
              </div>
            )}
          </div>
        </Card>
      </motion.div>
    </Link>
  );
}

export function FixturesSection({ demoMatches = [], currentDemoMatch = null }) {
  const { liveMatches } = useMatchSocket();
  const [fixtures, setFixtures] = useState({
    live: [],
    upcoming: [],
    completed: [],
    source: 'schedule-snapshot',
    snapshotDate: null,
  });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('upcoming'); // live | upcoming | completed
  const [formatFilter, setFormatFilter] = useState('ALL');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    const load = () => {
      apiRequest('/api/fixtures')
        .then((data) => {
          if (!active || !data) return;
          setFixtures({
            live: Array.isArray(data.live) ? data.live : [],
            upcoming: Array.isArray(data.upcoming) ? data.upcoming : [],
            completed: Array.isArray(data.completed) ? data.completed : [],
            source: data.source || 'schedule-snapshot',
            snapshotDate: data.snapshotDate || null,
          });
        })
        .catch(() => {
          // Non-fatal; keep existing state
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    };
    load();
    const poll = setInterval(load, 60_000);
    const tick = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => {
      active = false;
      clearInterval(poll);
      clearInterval(tick);
    };
  }, []);

  const liveRoomById = useMemo(() => {
    const map = {};
    for (const m of liveMatches || []) {
      if (m?.matchId) map[m.matchId] = m;
    }
    return map;
  }, [liveMatches]);

  const demoCompleted = useMemo(
    () => demoMatches.filter((m) => m.status === 'completed'),
    [demoMatches]
  );
  const inn1 = currentDemoMatch?.inningsSummary?.[1];
  const hasDemoInn1Done =
    currentDemoMatch?.innings === 2 && inn1 && currentDemoMatch.status !== 'completed';

  const filteredUpcoming = useMemo(() => {
    if (formatFilter === 'ALL') return fixtures.upcoming;
    return fixtures.upcoming.filter((f) => f.format?.toUpperCase() === formatFilter);
  }, [fixtures.upcoming, formatFilter]);

  const completedCount =
    fixtures.completed.length + demoCompleted.length + (hasDemoInn1Done ? 1 : 0);

  const tabs = [
    { id: 'live', label: 'Live Now', count: fixtures.live.length },
    { id: 'upcoming', label: 'Upcoming', count: fixtures.upcoming.length },
    { id: 'completed', label: 'Completed', count: completedCount },
  ];

  const formats = ['ALL', 'TEST', 'ODI', 'T20I', 'T20'];

  return (
    <section aria-label="2026-27 Cricket Schedule and Live Matches" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-[10px] font-bold tracking-[0.14em] text-[#FFA586] uppercase">
              2026–27 International & BBL Schedule
            </p>
            <span className="rounded-full border border-[#384358] bg-[#1B2438] px-2 py-0.5 font-mono text-[9px] font-semibold text-slate-400">
              {fixtures.source === 'cricketdata-live'
                ? 'Live Scores Feed'
                : `Schedule • ${fixtures.snapshotDate || 'Dec 2026'}`}
            </span>
          </div>
          <h2 className="font-display mt-1 text-xl font-bold tracking-tight text-white">
            Live & Upcoming Matches
          </h2>
        </div>

        {/* Rounded Tabs */}
        <div
          role="tablist"
          aria-label="Match schedule tabs"
          className="flex max-w-full flex-wrap items-center gap-1 rounded-full border border-[#384358] bg-[#1B2438] p-1 font-mono text-[11px]"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold transition-colors ${
                  active ? 'text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="fixtures-hub-tab"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-full bg-[#B51A2B]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
                <span
                  className={`relative z-10 rounded-full px-1.5 text-[10px] tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-[#384358]/60 text-slate-300'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Format Filter Pills (Upcoming tab) */}
      {activeTab === 'upcoming' && fixtures.upcoming.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {formats.map((fmt) => {
            const active = formatFilter === fmt;
            return (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormatFilter(fmt)}
                className={`rounded-full border px-3 py-1 font-mono text-[10px] font-bold tracking-wider uppercase transition ${
                  active
                    ? 'border-[#FFA586] bg-[#FFA586] text-[#161E2F]'
                    : 'border-[#384358] bg-[#242F49] text-slate-300 hover:border-[#FFA586]/45 hover:text-white'
                }`}
              >
                {fmt}
              </button>
            );
          })}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="skeleton-shimmer h-52 rounded-xl border border-[#384358]"
              aria-hidden="true"
            />
          ))}
        </div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={`${activeTab}-${formatFilter}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: BROADCAST_EASE }}
          >
            {activeTab === 'live' ? (
              fixtures.live.length > 0 ? (
                <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                  {fixtures.live.map((fx) => (
                    <FixtureCard
                      key={fx.id}
                      fixture={fx}
                      nowMs={nowMs}
                      liveRoom={liveRoomById[fx.id] || null}
                    />
                  ))}
                </div>
              ) : (
                <Card className="p-5">
                  <EmptyState
                    icon={Radio}
                    title="No external matches live right now"
                    description="Check the Upcoming tab for kickoff times, or jump into the Featured Live Match centre above."
                    action={
                      <Link
                        to="/live"
                        className="inline-flex rounded-full bg-[#B51A2B] px-4 py-2 text-xs font-semibold text-white uppercase hover:bg-[#991524]"
                      >
                        Open Live Match
                      </Link>
                    }
                  />
                </Card>
              )
            ) : activeTab === 'upcoming' ? (
              filteredUpcoming.length > 0 ? (
                <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
                  {filteredUpcoming.map((fx) => (
                    <FixtureCard key={fx.id} fixture={fx} nowMs={nowMs} />
                  ))}
                </div>
              ) : (
                <Card className="p-5">
                  <EmptyState
                    icon={CalendarClock}
                    title={`No ${formatFilter === 'ALL' ? '' : formatFilter + ' '}upcoming fixtures`}
                    description="Switch the format filter to All to browse every scheduled 2026–27 match."
                  />
                </Card>
              )
            ) : (
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
                {hasDemoInn1Done && (
                  <Link to="/live" className="block min-w-0">
                    <Card className="h-full min-w-0 overflow-hidden border-[#FFA586]/35 p-4 transition hover:border-[#FFA586]">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#541A2E]/70 px-2.5 py-0.5 font-mono font-bold text-[#FFA586] uppercase">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          1st Innings Complete
                        </span>
                        <span className="font-mono text-slate-400">
                          {currentDemoMatch.format || 'T20'}
                        </span>
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <TeamLogo code={inn1.battingShortName} name={inn1.battingTeam} size="sm" />
                          <p className="font-display text-base font-bold text-white">
                            {inn1.battingTeam}
                          </p>
                        </div>
                        <span className="font-score text-3xl font-extrabold text-white tabular-nums">
                          {inn1.runs}
                          <span className="text-slate-500">/</span>
                          {inn1.wickets}
                        </span>
                      </div>
                      <p className="mt-2 font-mono text-xs text-slate-400 tabular-nums">
                        {inn1.overs} ov • RR {Number(inn1.runRate || 0).toFixed(2)} • Extras{' '}
                        {inn1.extras ?? 0}
                      </p>
                    </Card>
                  </Link>
                )}

                {demoCompleted.map((m) => (
                  <Link key={m.matchId} to={`/match/${m.matchId}`} className="block min-w-0">
                    <Card className="h-full min-w-0 overflow-hidden p-4 transition hover:border-[#FFA586]/40">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#384358] bg-[#1B2438] px-2 py-0.5 font-mono font-bold text-slate-200 uppercase">
                          <CheckCircle2 className="h-3 w-3 text-[#FFA586]" aria-hidden="true" />
                          Final • {m.format || 'T20'}
                        </span>
                        <span className="text-slate-400">{m.venue}</span>
                      </div>
                      <p className="font-display mt-3 text-base font-bold text-white">{m.title}</p>
                      {m.result && <p className="mt-2 text-xs font-semibold text-[#FFA586]">{m.result}</p>}
                    </Card>
                  </Link>
                ))}

                {fixtures.completed.map((fx) => (
                  <FixtureCard key={fx.id} fixture={fx} nowMs={nowMs} />
                ))}

                {completedCount === 0 && (
                  <Card className="p-5 md:col-span-2 lg:col-span-3">
                    <EmptyState
                      icon={CheckCircle2}
                      title="No completed fixtures yet"
                      description="Finished matches and completed innings appear here automatically."
                    />
                  </Card>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      )}
    </section>
  );
}
