import { AnimatePresence, motion } from 'framer-motion';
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
import { AnimatedNumber, FeedSkeleton, StaggerGroup, StaggerItem } from '../components/MotionPrimitives.jsx';
import { Card, ErrorBanner, SectionTitle } from '../components/UI.jsx';
import { apiRequest } from '../lib/api.js';
import {
  formatClockTime,
  getAdminBallBadge,
  getBallBadgeTone,
  getBallOverLabel,
} from '../lib/format.js';

export default function AdminDashboardPage() {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyAction, setBusyAction] = useState('');
  const [toast, setToast] = useState('');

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

  const showNotice = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  };

  const handleSimAction = async (action) => {
    setBusyAction(action);
    setError('');
    try {
      await apiRequest('/api/matches/demo/simulate', {
        method: 'POST',
        body: { action },
      });
      await loadOverview();
      showNotice(`Simulator action "${action}" completed`);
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
      showNotice('Message removed');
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
            <p className="flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-[0.16em] text-[#00e5ff] uppercase">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Restricted Admin Console
            </p>
            <h1 className="font-display mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Match & System Control Centre
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <AnimatePresence>
              {toast && (
                <motion.span
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  className="rounded-lg border border-[#c6ff00]/30 bg-[#c6ff00]/10 px-3 py-1.5 font-mono text-[11px] text-[#d6ff4d]"
                >
                  {toast}
                </motion.span>
              )}
            </AnimatePresence>
            <button
              type="button"
              onClick={loadOverview}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.03] px-3.5 py-2 text-xs font-semibold text-zinc-200 transition hover:border-white/25 hover:bg-white/[0.07]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </button>
          </div>
        </div>

        <ErrorBanner message={error} onRetry={loadOverview} />

        {loading && !overview ? (
          <FeedSkeleton rows={5} />
        ) : (
          overview && (
            <>
              {/* Simulator Controls Panel */}
              <Card className="relative overflow-hidden p-5">
                <div
                  aria-hidden="true"
                  className="absolute top-0 right-0 left-0 h-[2px] bg-gradient-to-r from-[#00e5ff] via-[#c6ff00]/60 to-transparent"
                />
                <SectionTitle
                  icon={Activity}
                  tone="cyan"
                  title="Demo Match Simulator"
                  subtitle={`Match ID: demo • Cycle #${overview.match.cycle} • Interval: ${overview.simulator.intervalMs}ms`}
                  action={
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10px] font-bold tracking-[0.12em] uppercase ${
                        overview.simulator.running
                          ? 'border-[#c6ff00]/35 bg-[#c6ff00]/12 text-[#d6ff4d]'
                          : 'border-[#ffb800]/35 bg-[#ffb800]/12 text-[#ffd15c]'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          overview.simulator.running ? 'bg-[#c6ff00] live-dot' : 'bg-[#ffb800]'
                        }`}
                      />
                      {overview.simulator.running ? 'RUNNING' : 'PAUSED'}
                    </span>
                  }
                />

                <div className="mt-4 flex flex-wrap gap-2.5">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    disabled={Boolean(busyAction) || overview.simulator.running}
                    onClick={() => handleSimAction('start')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#c6ff00] px-4 py-2 text-xs font-bold text-[#050506] uppercase transition hover:bg-[#d5ff38] disabled:cursor-not-allowed disabled:bg-zinc-900 disabled:text-zinc-500"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    Start / Resume
                  </motion.button>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    disabled={Boolean(busyAction) || !overview.simulator.running}
                    onClick={() => handleSimAction('pause')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#ffb800]/40 bg-[#ffb800]/12 px-4 py-2 text-xs font-bold text-[#ffd15c] uppercase transition hover:bg-[#ffb800]/20 disabled:cursor-not-allowed disabled:border-white/8 disabled:bg-zinc-900/60 disabled:text-zinc-600"
                  >
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    Pause
                  </motion.button>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    disabled={Boolean(busyAction)}
                    onClick={() => handleSimAction('step')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#00e5ff]/40 bg-[#00e5ff]/12 px-4 py-2 text-xs font-bold text-[#75f2ff] uppercase transition hover:bg-[#00e5ff]/20 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                    Simulate Next Ball
                  </motion.button>
                </div>

                {overview.simulator.timing && (
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-white/[0.07] pt-3.5 font-mono text-[10px] text-zinc-400">
                    <span className="rounded-md border border-white/10 bg-[#090b0e] px-2.5 py-1">
                      Phase:{' '}
                      <strong className="text-[#c6ff00] uppercase">
                        {overview.simulator.phase || (overview.simulator.running ? 'live' : 'paused')}
                      </strong>
                    </span>
                    <span className="rounded-md border border-white/10 bg-[#090b0e] px-2.5 py-1">
                      Ball:{' '}
                      <strong className="text-white">
                        {(overview.simulator.timing.intervalMs / 1000).toFixed(1)}s
                      </strong>
                    </span>
                    <span className="rounded-md border border-[#00e5ff]/20 bg-[#00e5ff]/[0.05] px-2.5 py-1">
                      4:{' '}
                      <strong className="text-[#66f0ff]">
                        +{(overview.simulator.timing.fourDelayMs / 1000).toFixed(0)}s
                      </strong>
                    </span>
                    <span className="rounded-md border border-[#c6ff00]/20 bg-[#c6ff00]/[0.05] px-2.5 py-1">
                      6:{' '}
                      <strong className="text-[#d6ff4d]">
                        +{(overview.simulator.timing.sixDelayMs / 1000).toFixed(0)}s
                      </strong>
                    </span>
                    <span className="rounded-md border border-[#ff3b5c]/25 bg-[#ff3b5c]/[0.06] px-2.5 py-1">
                      W:{' '}
                      <strong className="text-[#ff8aa0]">
                        +{(overview.simulator.timing.wicketDelayMs / 1000).toFixed(0)}s
                      </strong>
                    </span>
                    <span className="rounded-md border border-white/10 bg-[#090b0e] px-2.5 py-1">
                      Over Break:{' '}
                      <strong className="text-white">
                        {(overview.simulator.timing.overBreakMs / 1000).toFixed(0)}s
                      </strong>
                    </span>
                    <span className="rounded-md border border-white/10 bg-[#090b0e] px-2.5 py-1">
                      Innings Break:{' '}
                      <strong className="text-white">
                        {(overview.simulator.timing.inningsBreakMs / 1000).toFixed(0)}s
                      </strong>
                    </span>
                  </div>
                )}
              </Card>

              {/* System KPI Grid */}
              <StaggerGroup className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                <StaggerItem>
                  <Card className="p-4">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
                      <Users className="h-3.5 w-3.5 text-[#00e5ff]" aria-hidden="true" />
                      <span>Users</span>
                    </div>
                    <p className="font-score mt-2 text-3xl font-bold leading-none text-white tabular-nums">
                      <AnimatedNumber value={overview.counts.users} />
                    </p>
                    <p className="mt-1 font-mono text-[10px] text-zinc-500 tabular-nums">
                      {overview.counts.fans} fans • {overview.counts.admins} admins
                    </p>
                  </Card>
                </StaggerItem>

                <StaggerItem>
                  <Card className="p-4">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
                      <Wifi className="h-3.5 w-3.5 text-[#c6ff00]" aria-hidden="true" />
                      <span>WS Clients</span>
                    </div>
                    <p className="font-score mt-2 text-3xl font-bold leading-none text-[#c6ff00] tabular-nums">
                      <AnimatedNumber value={overview.websocket.totalClients} />
                    </p>
                    <p className="mt-1 font-mono text-[10px] text-zinc-500">Live native /ws</p>
                  </Card>
                </StaggerItem>

                <StaggerItem>
                  <Card className="p-4">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
                      <Activity className="h-3.5 w-3.5 text-[#ffb800]" aria-hidden="true" />
                      <span>Stored Balls</span>
                    </div>
                    <p className="font-score mt-2 text-3xl font-bold leading-none text-white tabular-nums">
                      <AnimatedNumber value={overview.counts.totalBalls} />
                    </p>
                    <p className="mt-1 font-mono text-[10px] text-zinc-500 tabular-nums">
                      Seq #{overview.match.lastSeq}
                    </p>
                  </Card>
                </StaggerItem>

                <StaggerItem>
                  <Card className="p-4">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
                      <Target className="h-3.5 w-3.5 text-[#00e5ff]" aria-hidden="true" />
                      <span>Predictions</span>
                    </div>
                    <p className="font-score mt-2 text-3xl font-bold leading-none text-white tabular-nums">
                      <AnimatedNumber value={overview.counts.predictions} />
                    </p>
                    <p className="mt-1 font-mono text-[10px] text-zinc-500 tabular-nums">
                      {overview.counts.scoredPredictions} scored • {overview.counts.exactPredictions}{' '}
                      exact
                    </p>
                  </Card>
                </StaggerItem>

                <StaggerItem className="col-span-2 lg:col-span-1">
                  <Card className="h-full p-4">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
                      <Sparkles className="h-3.5 w-3.5 text-[#c6ff00]" aria-hidden="true" />
                      <span>Gemini AI</span>
                    </div>
                    <p className="font-display mt-2 text-lg font-bold leading-tight">
                      {overview.ai.geminiConfigured ? (
                        <span className="text-[#c6ff00]">Configured</span>
                      ) : (
                        <span className="text-[#ffb800]">Fallback Mode</span>
                      )}
                    </p>
                    <p className="mt-1 font-mono text-[10px] text-zinc-500">
                      {overview.ai.geminiConfigured ? 'Live API key active' : 'Set GEMINI_API_KEY'}
                    </p>
                  </Card>
                </StaggerItem>
              </StaggerGroup>

              {/* Recent Balls & Chat Monitor */}
              <div className="grid gap-5 lg:grid-cols-12">
                <Card className="min-w-0 p-5 lg:col-span-7">
                  <SectionTitle icon={Activity} title="Recent Ball History" />
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full min-w-[490px] text-left text-xs">
                      <thead className="border-b border-white/[0.08] font-mono text-[10px] tracking-wider text-zinc-500 uppercase">
                        <tr>
                          <th className="py-2 pr-2">Seq</th>
                          <th className="px-2 py-2">Inn/Ov</th>
                          <th className="px-2 py-2">Event</th>
                          <th className="px-2 py-2">Matchup</th>
                          <th className="py-2 pl-2">AI Commentary</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05] tabular-nums">
                        {overview.recentBalls.map((ball) => (
                          <tr key={ball.seq} className="transition-colors hover:bg-white/[0.03]">
                            <td className="py-2.5 pr-2 font-mono text-zinc-500">#{ball.seq}</td>
                            <td className="px-2 py-2.5 font-mono text-zinc-300">
                              I{ball.innings} {getBallOverLabel(ball)}
                            </td>
                            <td className="px-2 py-2.5">
                              <span
                                className={`inline-flex h-6 min-w-[1.85rem] items-center justify-center rounded-full border px-1.5 font-mono text-[10px] font-bold ${getBallBadgeTone(
                                  ball
                                )}`}
                              >
                                {getAdminBallBadge(ball)}
                              </span>
                            </td>
                            <td className="px-2 py-2.5 whitespace-nowrap text-zinc-200">
                              {ball.bowler} <span className="text-zinc-600">→</span> {ball.batter}
                            </td>
                            <td className="max-w-[220px] py-2.5 pl-2 text-zinc-400">
                              <div className="truncate">{ball.commentary || 'Pending...'}</div>
                              {ball.commentary && (
                                <span
                                  className={`mt-0.5 inline-block rounded px-1.5 py-0 font-mono text-[9px] font-semibold uppercase ${
                                    ball.commentarySource === 'gemini'
                                      ? 'bg-[#c6ff00]/15 text-[#d6ff4d]'
                                      : 'bg-white/[0.06] text-zinc-500'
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

                <Card className="min-w-0 p-5 lg:col-span-5">
                  <SectionTitle
                    icon={MessageSquare}
                    tone="cyan"
                    title="Chat Monitoring"
                    subtitle={`${overview.counts.chats} persisted messages`}
                  />
                  <div className="mt-4 max-h-[380px] space-y-2 overflow-y-auto overscroll-contain pr-1">
                    {overview.recentChats.length === 0 ? (
                      <p className="py-8 text-center text-xs text-zinc-500">
                        No chat messages recorded yet.
                      </p>
                    ) : (
                      <AnimatePresence initial={false}>
                        {overview.recentChats.map((msg) => (
                          <motion.div
                            key={msg.id}
                            layout
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, height: 0 }}
                            className="flex items-start justify-between gap-2 rounded-lg border border-white/[0.07] bg-[#090b0e] p-3 text-xs"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-zinc-500">
                                <span className="font-semibold text-white">{msg.userName}</span>
                                <span className="font-mono">{formatClockTime(msg.createdAt)}</span>
                                <span className="rounded border border-white/10 bg-white/[0.04] px-1 font-mono text-[9px]">
                                  {msg.moderationProvider}
                                </span>
                              </div>
                              <p className="mt-1 break-words text-zinc-300">{msg.text}</p>
                            </div>
                            <button
                              type="button"
                              disabled={busyAction === `del-${msg.id}`}
                              onClick={() => handleDeleteChat(msg.id)}
                              aria-label={`Delete message by ${msg.userName}`}
                              className="shrink-0 rounded-lg p-1.5 text-zinc-500 transition hover:bg-[#ff3b5c]/15 hover:text-[#ff7a92]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    )}
                  </div>
                </Card>
              </div>

              {/* Registered Users Table */}
              <Card className="p-5">
                <SectionTitle icon={Users} title="Registered Users" />
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[440px] text-left text-xs">
                    <thead className="border-b border-white/[0.08] font-mono text-[10px] tracking-wider text-zinc-500 uppercase">
                      <tr>
                        <th className="py-2 pr-3">Name</th>
                        <th className="px-3 py-2">Email</th>
                        <th className="px-3 py-2">Role</th>
                        <th className="py-2 pl-3 text-right">Joined</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {overview.users.map((u) => (
                        <tr key={u.id} className="transition-colors hover:bg-white/[0.03]">
                          <td className="py-2.5 pr-3 font-semibold text-white">{u.name}</td>
                          <td className="px-3 py-2.5 text-zinc-300">{u.email}</td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                                u.role === 'admin'
                                  ? 'border-[#00e5ff]/30 bg-[#00e5ff]/12 text-[#75f2ff]'
                                  : 'border-[#c6ff00]/30 bg-[#c6ff00]/10 text-[#d6ff4d]'
                              }`}
                            >
                              {u.role}
                            </span>
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono text-zinc-400 tabular-nums">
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
