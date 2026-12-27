import { motion } from 'framer-motion';
import {
  ArrowLeft,
  CalendarClock,
  Info,
  ListChecks,
  Radio,
  RefreshCw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../lib/api.js';
import { ChatPanel } from './ChatPanel.jsx';
import { FixturePredictionPanel } from './FixturePredictionPanel.jsx';
import {
  BROADCAST_EASE,
  SPRING_SNAPPY,
  ScoreboardSkeleton,
} from './MotionPrimitives.jsx';
import { RealMatchCard } from './RealMatchCard.jsx';
import { TeamLogo } from './TeamLogo.jsx';
import { Card, EmptyState, ErrorBanner } from './UI.jsx';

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

function fmtCell(val) {
  if (val === null || val === undefined || val === '') return '—';
  return val;
}

export function FixtureDetailView({
  fixtureId,
  onBack = null,
  backLabel = 'Back to Matches',
  showDemoLink = true,
}) {
  const [fixture, setFixture] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('scorecard'); // scorecard | info
  const [activeInningsIdx, setActiveInningsIdx] = useState(0);
  const inFlightRef = useRef(false);

  const loadFixture = useCallback(
    async ({ showSpinner = false } = {}) => {
      if (!fixtureId || inFlightRef.current) return;
      inFlightRef.current = true;
      if (showSpinner) setLoading(true);
      else setRefreshing(true);

      try {
        const data = await apiRequest(`/api/fixtures/${encodeURIComponent(fixtureId)}`);
        setFixture(data?.fixture || null);
        setError('');
      } catch (err) {
        if (showSpinner) {
          setError(err?.message || 'Unable to load match details');
        }
      } finally {
        inFlightRef.current = false;
        setLoading(false);
        setRefreshing(false);
      }
    },
    [fixtureId]
  );

  useEffect(() => {
    setActiveInningsIdx(0);
    setActiveTab('scorecard');
    setFixture(null);
    setError('');
    loadFixture({ showSpinner: true });
  }, [fixtureId, loadFixture]);

  // Auto-refresh live matches every 30s without resetting dashboard or tabs
  useEffect(() => {
    if (!fixture || fixture.status !== 'live') return undefined;
    const poll = setInterval(() => loadFixture({ showSpinner: false }), 30_000);
    return () => clearInterval(poll);
  }, [fixture?.id, fixture?.status, loadFixture]);

  const inningsList = fixture?.details?.innings || [];
  const selectedInnings = inningsList[activeInningsIdx] || inningsList[0] || null;
  const otherInnings = inningsList.filter(
    (_, idx) => idx !== (inningsList[activeInningsIdx] ? activeInningsIdx : 0)
  );
  const isUpcoming = fixture?.status === 'upcoming';
  const localStart = formatMatchDateTime(fixture?.startTime);

  return (
    <div className="space-y-5">
      {/* Back Row & Source Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#384358] bg-[#242F49] px-3.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-[#FFA586]/50 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {backLabel}
          </button>
        ) : (
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#384358] bg-[#242F49] px-3.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-[#FFA586]/50 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {backLabel}
          </Link>
        )}

        {fixture && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-[#384358] bg-[#1B2438] px-3 py-1 font-mono text-[10px] font-semibold text-slate-400">
              {fixture.source === 'sportmonks-live'
                ? fixture.status === 'live'
                  ? 'Sportmonks Live (Auto-updating)'
                  : 'Sportmonks Live Feed'
                : fixture.source === 'cricketdata-live'
                ? fixture.status === 'live'
                  ? 'Live Scores Feed (Auto-updating)'
                  : 'CricketData Live Feed'
                : `Schedule Snapshot • ${fixture.snapshotDate || '2026-12-27'}`}
            </span>
            <button
              type="button"
              onClick={() => loadFixture({ showSpinner: false })}
              disabled={refreshing}
              aria-label="Refresh match details"
              title="Refresh match"
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-[#384358] bg-[#242F49] text-slate-300 transition hover:border-[#FFA586]/50 hover:text-white disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <ScoreboardSkeleton />
      ) : error || !fixture ? (
        <Card className="p-6">
          <ErrorBanner
            message={error || 'Match not found'}
            onRetry={() => loadFixture({ showSpinner: true })}
          />
        </Card>
      ) : (
        <div className="grid gap-5 xl:grid-cols-12">
          <div className="min-w-0 space-y-5 xl:col-span-8">
            <RealMatchCard
              fixture={fixture}
              selectedInnings={selectedInnings}
              otherInnings={otherInnings}
            />

            {/* Tabs: Scorecard vs Match Info */}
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
                      className={`relative flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 font-semibold transition-colors ${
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

              {showDemoLink && (
                <Link
                  to="/live"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#FFA586]/40 bg-[#541A2E]/60 px-3.5 py-1.5 text-xs font-semibold text-[#FFA586] transition hover:border-[#FFA586] hover:text-white"
                >
                  <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                  Demo Match
                </Link>
              )}
            </div>

            {activeTab === 'scorecard' ? (
              <motion.div
                key="tab-scorecard"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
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
                            : fixture.source === 'cricketdata-live'
                            ? 'Summary scores refresh automatically from the live cricket feed. Full batter-by-batter breakdown appears whenever the provider publishes it.'
                            : 'No detailed innings scorecard is available for this fixture yet.'
                        }
                        action={
                          onBack ? (
                            <button
                              type="button"
                              onClick={onBack}
                              className="inline-flex cursor-pointer rounded-full border border-[#384358] bg-[#1B2438] px-4 py-2 text-xs font-semibold text-white hover:border-[#FFA586]/50"
                            >
                              Back to Matches
                            </button>
                          ) : null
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
                                key={`${inn.label}-${idx}`}
                                type="button"
                                onClick={() => setActiveInningsIdx(idx)}
                                className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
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
                                  {inn.teamShortName}: {inn.runs}/{inn.wickets}
                                  {inn.overs ? ` (${inn.overs})` : ''}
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
                              {selectedInnings.overs && (
                                <span className="font-mono text-xs font-semibold text-slate-400">
                                  ({selectedInnings.overs} ov)
                                </span>
                              )}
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
                                  {selectedInnings.batting.map((b, bIdx) => (
                                    <tr
                                      key={`${b.name}-${bIdx}`}
                                      className="transition-colors hover:bg-[#1B2438]/70"
                                    >
                                      <td className="px-5 py-2.5 font-semibold text-white">
                                        {b.name}
                                        {b.notOut && <span className="ml-1 text-[#FFA586]">*</span>}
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

                          {/* Extras / Did Not Bat / Fall of Wickets / Note */}
                          {(selectedInnings.extras?.total != null ||
                            selectedInnings.didNotBat?.length > 0 ||
                            selectedInnings.fallOfWickets?.length > 0 ||
                            selectedInnings.note) && (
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
                          )}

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
                                    {selectedInnings.bowling.map((bw, bwIdx) => (
                                      <tr
                                        key={`${bw.name}-${bwIdx}`}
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
                        Schedule snapshot dated {fixture.snapshotDate || '2026-12-27'}. Live match
                        updates stream automatically when the external cricket feed is connected.
                      </p>
                    )}
                  </Card>
                </motion.div>
              )}
          </div>

          <div className="min-w-0 space-y-5 xl:col-span-4">
            <FixturePredictionPanel fixture={fixture} />
            <ChatPanel
              roomMatchId={fixture.id}
              title={`${fixture.teamA?.shortName || 'Match'} vs ${fixture.teamB?.shortName || ''} Chat`}
            />
          </div>
        </div>
      )}
    </div>
  );
}
