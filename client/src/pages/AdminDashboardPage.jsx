import {
  Activity,
  MessageSquare,
  Pause,
  Play,
  RefreshCw,
  ShieldCheck,
  SkipForward,
  Sparkles,
  Target,
  Trash2,
  Users,
  Wifi,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Layout } from '../components/Layout.jsx';
import { Card, ErrorBanner, LoadingSpinner, SectionTitle } from '../components/UI.jsx';
import { apiRequest } from '../lib/api.js';
import { formatClockTime, getBallBadgeTone, getBallOverLabel } from '../lib/format.js';

function getAdminBallBadge(ball) {
  if (ball.wicket) return 'W';
  if (ball.extraType === 'wide') return ball.extras > 1 ? `${ball.extras}Wd` : 'Wd';
  if (ball.extraType === 'no-ball') return ball.runs > 0 ? `${ball.runs + ball.extras}Nb` : 'Nb';
  if (ball.extraType === 'bye') return `${ball.extras}B`;
  if (ball.extraType === 'leg-bye') return `${ball.extras}Lb`;
  return String(ball.runs ?? 0);
}

export default function AdminDashboardPage() {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyAction, setBusyAction] = useState('');

  const loadOverview = useCallback(async () => {
    try {
      const data = await apiRequest('/api/admin/overview?matchId=demo');
      setOverview(data);
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load admin overview');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
    const timer = setInterval(loadOverview, 5000);
    return () => clearInterval(timer);
  }, [loadOverview]);

  const handleSimAction = async (action) => {
    setBusyAction(action);
    setError('');
    try {
      await apiRequest('/api/matches/demo/simulate', {
        method: 'POST',
        body: { action },
      });
      await loadOverview();
    } catch (err) {
      setError(err.message || `Failed to run simulator action: ${action}`);
    } finally {
      setBusyAction('');
    }
  };

  const handleDeleteChat = async (messageId) => {
    setBusyAction(`del-${messageId}`);
    try {
      await apiRequest(`/api/admin/chat/${messageId}`, { method: 'DELETE' });
      await loadOverview();
    } catch (err) {
      setError(err.message || 'Failed to delete chat message');
    } finally {
      setBusyAction('');
    }
  };

  return (
    <Layout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sky-400">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Restricted Admin Console
            </p>
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
              Match & System Control Centre
            </h1>
          </div>

          <button
            type="button"
            onClick={loadOverview}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
        </div>

        <ErrorBanner message={error} onRetry={loadOverview} />

        {loading && !overview ? (
          <LoadingSpinner label="Loading admin telemetry..." />
        ) : (
          overview && (
            <>
              {/* Simulator Controls */}
              <Card className="p-5">
                <SectionTitle
                  icon={Activity}
                  title="Demo Match Simulator"
                  subtitle={`Match ID: demo • Cycle #${overview.match.cycle} • Interval: ${overview.simulator.intervalMs}ms`}
                  action={
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                        overview.simulator.running
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                          : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          overview.simulator.running ? 'bg-emerald-400 live-dot' : 'bg-amber-400'
                        }`}
                      />
                      {overview.simulator.running ? 'RUNNING' : 'PAUSED'}
                    </span>
                  }
                />

                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    disabled={Boolean(busyAction) || overview.simulator.running}
                    onClick={() => handleSimAction('start')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    Start / Resume
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(busyAction) || !overview.simulator.running}
                    onClick={() => handleSimAction('pause')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:border-slate-800 disabled:bg-slate-900 disabled:text-slate-500"
                  >
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    Pause
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => handleSimAction('step')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-4 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                    Simulate Next Ball
                  </button>
                </div>
              </Card>

              {/* System KPI Grid */}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                <Card className="p-4">
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <Users className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                    <span>Registered Users</span>
                  </div>
                  <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
                    {overview.counts.users}
                  </p>
                  <p className="text-[10px] text-slate-500 tabular-nums">
                    {overview.counts.fans} fans • {overview.counts.admins} admins
                  </p>
                </Card>

                <Card className="p-4">
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <Wifi className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Active WS Clients</span>
                  </div>
                  <p className="mt-2 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
                    {overview.websocket.totalClients}
                  </p>
                  <p className="text-[10px] text-slate-500">Live native /ws</p>
                </Card>

                <Card className="p-4">
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <Activity className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                    <span>Stored Balls</span>
                  </div>
                  <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
                    {overview.counts.totalBalls}
                  </p>
                  <p className="text-[10px] text-slate-500 tabular-nums">
                    Latest seq #{overview.match.lastSeq}
                  </p>
                </Card>

                <Card className="p-4">
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <Target className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
                    <span>Predictions</span>
                  </div>
                  <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
                    {overview.counts.predictions}
                  </p>
                  <p className="text-[10px] text-slate-500 tabular-nums">
                    {overview.counts.scoredPredictions} scored • {overview.counts.exactPredictions}{' '}
                    exact
                  </p>
                </Card>

                <Card className="p-4">
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <Sparkles className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Gemini AI</span>
                  </div>
                  <p className="mt-2 text-sm font-bold text-white">
                    {overview.ai.geminiConfigured ? (
                      <span className="text-emerald-400">Configured</span>
                    ) : (
                      <span className="text-amber-300">Fallback Mode</span>
                    )}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    {overview.ai.geminiConfigured ? 'Live API key active' : 'Set GEMINI_API_KEY'}
                  </p>
                </Card>
              </div>

              {/* Recent Balls & Chat Monitor */}
              <div className="grid gap-5 lg:grid-cols-12">
                <Card className="p-5 lg:col-span-7">
                  <SectionTitle icon={Activity} title="Recent Ball History" />
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full min-w-[480px] text-left text-xs">
                      <thead className="border-b border-slate-800 text-[10px] uppercase text-slate-500">
                        <tr>
                          <th className="py-2 pr-2">Seq</th>
                          <th className="py-2 px-2">Inn/Ov</th>
                          <th className="py-2 px-2">Event</th>
                          <th className="py-2 px-2">Bowler → Batter</th>
                          <th className="py-2 pl-2">AI Commentary</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 tabular-nums">
                        {overview.recentBalls.map((ball) => (
                          <tr key={ball.seq} className="hover:bg-slate-800/25">
                            <td className="py-2 pr-2 font-mono text-slate-400">#{ball.seq}</td>
                            <td className="py-2 px-2 font-mono text-slate-300">
                              I{ball.innings} {getBallOverLabel(ball)}
                            </td>
                            <td className="py-2 px-2">
                              <span
                                className={`inline-flex h-6 min-w-[1.8rem] items-center justify-center rounded-full border px-1.5 font-mono text-[10px] font-bold ${getBallBadgeTone(
                                  ball
                                )}`}
                              >
                                {getAdminBallBadge(ball)}
                              </span>
                            </td>
                            <td className="py-2 px-2 text-slate-200 whitespace-nowrap">
                              {ball.bowler} → {ball.batter}
                            </td>
                            <td className="py-2 pl-2 text-slate-400 max-w-[220px]">
                              <div className="truncate">{ball.commentary || 'Pending...'}</div>
                              {ball.commentary && (
                                <span
                                  className={`mt-0.5 inline-block rounded px-1.5 py-0 text-[9px] font-semibold uppercase ${
                                    ball.commentarySource === 'gemini'
                                      ? 'bg-emerald-500/15 text-emerald-300'
                                      : 'bg-slate-800 text-slate-400'
                                  }`}
                                >
                                  {ball.commentarySource === 'gemini' ? 'Gemini' : 'Fallback'}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>

                <Card className="p-5 lg:col-span-5">
                  <SectionTitle
                    icon={MessageSquare}
                    title="Chat Monitoring"
                    subtitle={`${overview.counts.chats} persisted messages`}
                  />
                  <div className="mt-3 space-y-2 max-h-[380px] overflow-y-auto pr-1">
                    {overview.recentChats.length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-500">
                        No chat messages recorded yet.
                      </p>
                    ) : (
                      overview.recentChats.map((msg) => (
                        <div
                          key={msg.id}
                          className="flex items-start justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/50 p-3 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 text-[10px] text-slate-400">
                              <span className="font-semibold text-white">{msg.userName}</span>
                              <span>{formatClockTime(msg.createdAt)}</span>
                              <span className="rounded bg-slate-800 px-1 text-[9px]">
                                {msg.moderationProvider}
                              </span>
                            </div>
                            <p className="mt-1 break-words text-slate-200">{msg.text}</p>
                          </div>
                          <button
                            type="button"
                            disabled={busyAction === `del-${msg.id}`}
                            onClick={() => handleDeleteChat(msg.id)}
                            aria-label={`Delete message by ${msg.userName}`}
                            className="shrink-0 rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </Card>
              </div>

              {/* Registered Users Table */}
              <Card className="p-5">
                <SectionTitle icon={Users} title="Registered Users" />
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[420px] text-left text-xs">
                    <thead className="border-b border-slate-800 text-[10px] uppercase text-slate-500">
                      <tr>
                        <th className="py-2 pr-3">Name</th>
                        <th className="py-2 px-3">Email</th>
                        <th className="py-2 px-3">Role</th>
                        <th className="py-2 pl-3 text-right">Joined</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {overview.users.map((u) => (
                        <tr key={u.id} className="hover:bg-slate-800/25">
                          <td className="py-2 pr-3 font-semibold text-white">{u.name}</td>
                          <td className="py-2 px-3 text-slate-300">{u.email}</td>
                          <td className="py-2 px-3">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                u.role === 'admin'
                                  ? 'bg-sky-500/18 text-sky-300'
                                  : 'bg-emerald-500/14 text-emerald-300'
                              }`}
                            >
                              {u.role}
                            </span>
                          </td>
                          <td className="py-2 pl-3 text-right text-slate-400 tabular-nums">
                            {new Date(u.createdAt).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </>
          )
        )}
      </div>
    </Layout>
  );
}
