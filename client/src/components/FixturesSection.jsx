import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  MapPin,
  Radio,
  RefreshCw,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../lib/api.js';
import { BROADCAST_EASE, SPRING_SNAPPY } from './MotionPrimitives.jsx';
import { TeamLogo } from './TeamLogo.jsx';
import { Card, EmptyState, ErrorBanner } from './UI.jsx';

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

function dedupeById(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (!item?.id || seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

function FixtureCard({ fixture, nowMs, onSelectFixture = null }) {
  const isLive = fixture.status === 'live';
  const isUpcoming = fixture.status === 'upcoming';
  const isStumps = isLive && /stumps/i.test(String(fixture.statusNote || ''));
  const localTime = formatMatchDateTime(fixture.startTime);
  const countdown = isUpcoming ? formatCountdown(fixture.startTime, nowMs) : null;

  const scoresByTeam = {};
  if (Array.isArray(fixture.inningsScores)) {
    for (const inn of fixture.inningsScores) {
      if (!inn?.teamShortName) continue;
      if (!scoresByTeam[inn.teamShortName]) scoresByTeam[inn.teamShortName] = [];
      scoresByTeam[inn.teamShortName].push(
        `${inn.runs}/${inn.wickets}${inn.overs ? ` (${inn.overs})` : ''}`
      );
    }
  }

  const cardInner = (
    <motion.div
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.99 }}
      transition={{ duration: 0.16, ease: BROADCAST_EASE }}
      className="h-full"
    >
      <Card
        className={`flex h-full min-w-0 flex-col justify-between overflow-hidden p-4 transition-colors group-hover:border-[#FFA586]/50 ${
          isLive ? 'border-[#B51A2B]/65' : ''
        }`}
      >
        <div className="min-w-0">
          {/* Status & Format Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
            <div className="flex items-center gap-1.5">
              {isLive ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#B51A2B] px-2.5 py-0.5 font-mono font-bold tracking-wider text-white uppercase">
                  <span className="h-1.5 w-1.5 rounded-full bg-white live-dot" />
                  {isStumps ? 'Stumps' : 'Live'}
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
            {fixture.series}
            {fixture.subtitle ? ` • ${fixture.subtitle}` : ''}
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

          {/* Live / Completed Score Summary when structured innings array is absent */}
          {fixture.scoreSummary && !fixture.inningsScores?.length && (
            <div className="mt-3 rounded-lg border border-[#384358] bg-[#1B2438] px-3 py-2 font-mono text-xs font-bold text-[#FFA586] tabular-nums">
              {fixture.scoreSummary}
            </div>
          )}
        </div>

        {/* Footer: Date/Time, Venue & Status/Result */}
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
              {fixture.statusNote || (isUpcoming ? 'Match preview & timings' : 'View scorecard')}
            </p>
            <span className="shrink-0 font-mono text-[10px] font-semibold text-slate-300 transition-colors group-hover:text-white">
              {isLive || fixture.hasScorecard ? 'Match Centre →' : 'Details →'}
            </span>
          </div>
        </div>
      </Card>
    </motion.div>
  );

  if (onSelectFixture) {
    return (
      <button
        type="button"
        onClick={() => onSelectFixture(fixture)}
        className="group block w-full min-w-0 cursor-pointer rounded-xl text-left focus-visible:outline-2 focus-visible:outline-[#FFA586]"
      >
        {cardInner}
      </button>
    );
  }

  return (
    <Link
      to={`/fixture/${encodeURIComponent(fixture.id)}`}
      className="group block min-w-0 rounded-xl focus-visible:outline-2 focus-visible:outline-[#FFA586]"
    >
      {cardInner}
    </Link>
  );
}

export function FixturesSection({
  onSelectFixture = null,
  showSimulatedButton = false,
}) {
  const [fixtures, setFixtures] = useState({
    live: [],
    upcoming: [],
    completed: [],
    source: 'schedule-snapshot',
    liveFeedConnected: false,
    snapshotDate: null,
    fetchedAt: null,
    providerMeta: null,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('live'); // live | upcoming | completed
  const [formatFilter, setFormatFilter] = useState('ALL');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const inFlightRef = useRef(false);

  const loadFixtures = useCallback(async ({ isInitial = false } = {}) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    if (!isInitial) setRefreshing(true);

    try {
      const data = await apiRequest('/api/fixtures');
      if (!data) return;
      setFixtures({
        live: dedupeById(data.live),
        upcoming: dedupeById(data.upcoming),
        completed: dedupeById(data.completed),
        source: data.source || 'schedule-snapshot',
        liveFeedConnected: Boolean(data.liveFeedConnected),
        snapshotDate: data.snapshotDate || null,
        fetchedAt: data.fetchedAt || null,
        providerMeta: data.providerMeta || null,
      });
      setError('');
    } catch (err) {
      if (isInitial) {
        setError(err?.message || 'Unable to fetch matches right now.');
      }
    } finally {
      inFlightRef.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadFixtures({ isInitial: true });
    const poll = setInterval(() => loadFixtures({ isInitial: false }), 60_000);
    const tick = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [loadFixtures]);

  const filteredUpcoming = useMemo(() => {
    if (formatFilter === 'ALL') return fixtures.upcoming;
    return fixtures.upcoming.filter((f) => f.format?.toUpperCase() === formatFilter);
  }, [fixtures.upcoming, formatFilter]);

  const tabs = [
    { id: 'live', label: 'Live', count: fixtures.live.length },
    { id: 'upcoming', label: 'Upcoming', count: fixtures.upcoming.length },
    { id: 'completed', label: 'Completed', count: fixtures.completed.length },
  ];

  const availableFormats = useMemo(() => {
    const present = new Set(
      fixtures.upcoming.map((f) => String(f.format || '').toUpperCase()).filter(Boolean)
    );
    return ['ALL', ...['TEST', 'ODI', 'T20I', 'T20'].filter((fmt) => present.has(fmt))];
  }, [fixtures.upcoming]);

  return (
    <section aria-label="Live, upcoming, and completed cricket matches" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-[10px] font-bold tracking-[0.14em] text-[#FFA586] uppercase">
              International & Domestic Cricket
            </p>
            <span className="rounded-full border border-[#384358] bg-[#1B2438] px-2 py-0.5 font-mono text-[9px] font-semibold text-slate-400">
              {fixtures.source === 'sportmonks-live'
                ? 'Sportmonks Live Feed'
                : fixtures.source === 'cricketdata-live'
                ? 'Live Scores Feed'
                : `Schedule • ${fixtures.snapshotDate || 'Dec 2026'}`}
            </span>
            <button
              type="button"
              onClick={() => loadFixtures({ isInitial: false })}
              disabled={refreshing}
              aria-label="Refresh match list"
              title="Refresh matches"
              className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-[#384358] bg-[#242F49] text-slate-300 transition hover:border-[#FFA586]/50 hover:text-white disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3 w-3 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
          <h2 className="font-display mt-1 text-xl font-bold tracking-tight text-white">
            Matches
          </h2>
        </div>

        {/* Strictly Three Match Categories: Live / Upcoming / Completed */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Match category tabs"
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
                  className={`relative flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 font-semibold transition-colors ${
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

          {showSimulatedButton && (
            <Link
              to="/live"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#FFA586]/40 bg-[#541A2E]/60 px-3 py-1.5 font-mono text-[10px] font-bold tracking-wider text-[#FFA586] uppercase transition hover:border-[#FFA586] hover:text-white"
            >
              <Radio className="h-3 w-3" aria-hidden="true" />
              Demo Match
            </Link>
          )}
        </div>
      </div>

      {/* Format Filter Pills (Upcoming tab) */}
      {activeTab === 'upcoming' && availableFormats.length > 2 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {availableFormats.map((fmt) => {
            const active = formatFilter === fmt;
            return (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormatFilter(fmt)}
                className={`cursor-pointer rounded-full border px-3 py-1 font-mono text-[10px] font-bold tracking-wider uppercase transition ${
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

      {error && <ErrorBanner message={error} onRetry={() => loadFixtures({ isInitial: true })} />}

      {!error && fixtures.providerMeta?.error && (
        <div
          role="status"
          className="rounded-xl border border-[#FFA586]/35 bg-[#541A2E]/45 px-4 py-2.5 text-xs text-[#FFA586]"
        >
          <span className="font-semibold text-white">Live feed notice:</span>{' '}
          {fixtures.providerMeta.error}
          {fixtures.source === 'schedule-snapshot'
            ? ' — showing last verified schedule snapshot until the provider recovers.'
            : ''}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="skeleton-shimmer h-52 rounded-xl border border-[#384358]"
              aria-hidden="true"
            />
          ))}
        </div>
      ) : (
        <motion.div
          key={`${activeTab}-${formatFilter}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: BROADCAST_EASE }}
        >
            {activeTab === 'live' ? (
              fixtures.live.length > 0 ? (
                <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
                  {fixtures.live.map((fx) => (
                    <FixtureCard
                      key={fx.id}
                      fixture={fx}
                      nowMs={nowMs}
                      onSelectFixture={onSelectFixture}
                    />
                  ))}
                </div>
              ) : (
                <Card className="p-6">
                  <EmptyState
                    icon={Radio}
                    title="No live matches right now"
                    description="The live scores feed currently reports no active matches in progress. Check Upcoming for start times, Completed for final scorecards, or open Demo Match from the sidebar."
                    action={
                      <button
                        type="button"
                        onClick={() => setActiveTab('upcoming')}
                        className="inline-flex cursor-pointer rounded-full bg-[#B51A2B] px-4 py-2 text-xs font-semibold text-white uppercase hover:bg-[#991524]"
                      >
                        View Upcoming
                      </button>
                    }
                  />
                </Card>
              )
            ) : activeTab === 'upcoming' ? (
              filteredUpcoming.length > 0 ? (
                <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
                  {filteredUpcoming.map((fx) => (
                    <FixtureCard
                      key={fx.id}
                      fixture={fx}
                      nowMs={nowMs}
                      onSelectFixture={onSelectFixture}
                    />
                  ))}
                </div>
              ) : (
                <Card className="p-6">
                  <EmptyState
                    icon={CalendarClock}
                    title={`No ${formatFilter === 'ALL' ? '' : formatFilter + ' '}upcoming fixtures`}
                    description="Switch the format filter to All to browse every scheduled match."
                  />
                </Card>
              )
            ) : fixtures.completed.length > 0 ? (
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
                {fixtures.completed.map((fx) => (
                  <FixtureCard
                    key={fx.id}
                    fixture={fx}
                    nowMs={nowMs}
                    onSelectFixture={onSelectFixture}
                  />
                ))}
              </div>
            ) : (
              <Card className="p-6">
                <EmptyState
                  icon={CheckCircle2}
                  title="No completed matches yet"
                  description="Finished matches and final scorecards appear here automatically."
                />
              </Card>
            )}
        </motion.div>
      )}
    </section>
  );
}
