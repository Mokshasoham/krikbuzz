import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { apiRequest, getWsUrl } from '../lib/api.js';

const MatchSocketContext = createContext(null);

const ACTIVE_MATCH_KEY = 'krikbuzz_active_match';
const RETIRED_SIM_IDS = new Set(['aus-nz-3rd-test-2026', 'sa-eng-2nd-test-2026']);

function readInitialMatchId(fallback = 'demo') {
  try {
    if (typeof window !== 'undefined') {
      const m = window.location.pathname.match(/^\/match\/([^/]+)/);
      if (m?.[1]) {
        const decoded = decodeURIComponent(m[1]);
        if (!RETIRED_SIM_IDS.has(decoded)) return decoded;
      }
      const saved = sessionStorage.getItem(ACTIVE_MATCH_KEY);
      if (saved && !RETIRED_SIM_IDS.has(saved)) return saved;
      if (saved && RETIRED_SIM_IDS.has(saved)) sessionStorage.removeItem(ACTIVE_MATCH_KEY);
    }
  } catch {
    // ignore storage errors
  }
  return fallback;
}

export function MatchSocketProvider({ matchId: initialMatchId = 'demo', children }) {
  const [activeMatchId, setActiveMatchIdState] = useState(() => readInitialMatchId(initialMatchId));
  const [liveMatches, setLiveMatches] = useState([]);
  const matchId = activeMatchId;

  const setActiveMatchId = useCallback((nextId) => {
    const clean = String(nextId || '').trim();
    if (!clean) return;
    setActiveMatchIdState((prev) => {
      if (prev === clean) return prev;
      try {
        sessionStorage.setItem(ACTIVE_MATCH_KEY, clean);
      } catch {
        // ignore storage errors
      }
      return clean;
    });
  }, []);

  const refreshLiveMatches = useCallback(async () => {
    try {
      const data = await apiRequest('/api/matches');
      if (Array.isArray(data?.matches)) {
        setLiveMatches(data.matches);
      }
    } catch {
      // Non-fatal
    }
  }, []);

  useEffect(() => {
    refreshLiveMatches();
    const id = setInterval(refreshLiveMatches, 15_000);
    return () => clearInterval(id);
  }, [refreshLiveMatches]);

  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]); // ascending by seq
  const [leaderboard, setLeaderboard] = useState([]);
  const [messages, setMessages] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState('connecting'); // connecting | syncing | live | reconnecting | offline
  const [lastSeq, setLastSeq] = useState(0);
  const [replayedCount, setReplayedCount] = useState(0);
  const [lastScoreFlashAt, setLastScoreFlashAt] = useState(0);
  const [lastOverScoredToast, setLastOverScoredToast] = useState(null);
  const [lastPredictionUpdateAt, setLastPredictionUpdateAt] = useState(0);
  const [pacing, setPacing] = useState({
    phase: 'live',
    nextBallAt: null,
    durationMs: null,
    completedOver: null,
    message: null,
    running: true,
    timing: null,
  });
  const [initialLoading, setInitialLoading] = useState(true);
  const [apiError, setApiError] = useState('');

  const lastSeqRef = useRef(0);
  const seenSeqRef = useRef(new Set());
  const wsRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const hydrateTimerRef = useRef(null);
  const refreshTimerRef = useRef(null);
  const reconnectAttemptRef = useRef(0);
  const hydrateAttemptRef = useRef(0);
  const hydratedRef = useRef(false);
  const isSyncingRef = useRef(false);
  const replayBufferRef = useRef([]);
  const unmountedRef = useRef(false);

  const refreshLeaderboard = useCallback(async () => {
    try {
      const data = await apiRequest(`/api/matches/${matchId}/leaderboard`);
      setLeaderboard(data.leaderboard || []);
    } catch {
      // Non-fatal
    }
  }, [matchId]);

  const refreshChat = useCallback(async () => {
    try {
      const data = await apiRequest(`/api/matches/${matchId}/chat?limit=60`);
      setMessages(data.messages || []);
    } catch {
      // Non-fatal
    }
  }, [matchId]);

  const refreshMatch = useCallback(async () => {
    try {
      const data = await apiRequest(`/api/matches/${matchId}`);
      setMatch(data.match);
      if (data.match?.simulator) {
        const sim = data.match.simulator;
        setPacing((prev) => ({
          ...prev,
          running: Boolean(sim.running),
          phase: sim.phase || (sim.running ? 'live' : 'paused'),
          nextBallAt: sim.nextBallAt || null,
          durationMs: sim.lastDelayMs ?? prev.durationMs,
          completedOver: sim.completedOver ?? prev.completedOver,
          timing: sim.timing || prev.timing,
        }));
      }
      setApiError('');
      return data.match;
    } catch (err) {
      setApiError(err.message || 'Failed to load match state');
      return null;
    }
  }, [matchId]);

  const scheduleRefreshMatch = useCallback(
    (delayMs = 150) => {
      if (refreshTimerRef.current) return;
      refreshTimerRef.current = setTimeout(() => {
        refreshTimerRef.current = null;
        if (!unmountedRef.current) {
          refreshMatch();
        }
      }, delayMs);
    },
    [refreshMatch]
  );

  const mergeMatchWithBall = useCallback((prev, ball) => {
    if (!prev || !ball?.scoreboard) return prev;
    const oversLimit = prev.oversPerInnings || 20;
    const sameInningsAndCycle =
      (ball.cycle ?? prev.cycle) === prev.cycle &&
      (ball.innings ?? prev.innings) === prev.innings;
    const nextMaxStartedOver = sameInningsAndCycle
      ? Math.max(prev.scoreboard?.maxStartedOver || 0, ball.over || 0)
      : ball.over || 0;
    const ballInnings = ball.innings ?? prev.innings;
    const nextPredictionTarget =
      ball.scoreboard.status === 'completed'
        ? null
        : nextMaxStartedOver < oversLimit
        ? { innings: ballInnings, over: nextMaxStartedOver + 1 }
        : ballInnings === 1
        ? { innings: 2, over: 1 }
        : null;
    const nextPredictableOver =
      nextPredictionTarget && nextPredictionTarget.innings === ballInnings
        ? nextPredictionTarget.over
        : null;

    return {
      ...prev,
      lastSeq: ball.seq,
      cycle: ball.cycle ?? prev.cycle,
      innings: ball.innings ?? prev.innings,
      status: ball.scoreboard.status ?? prev.status,
      target: ball.scoreboard.target ?? prev.target,
      scoreboard: {
        ...prev.scoreboard,
        ...ball.scoreboard,
        maxStartedOver: nextMaxStartedOver,
        nextPredictableOver,
        nextPredictionTarget,
      },
    };
  }, []);

  const applyIncomingBall = useCallback(
    (ball) => {
      if (!ball || typeof ball.seq !== 'number') return false;
      // Strict deduplication: never process a sequence number twice or out-of-order
      if (seenSeqRef.current.has(ball.seq) || ball.seq <= lastSeqRef.current) {
        return false;
      }

      seenSeqRef.current.add(ball.seq);
      lastSeqRef.current = ball.seq;
      setLastSeq(ball.seq);
      setLastScoreFlashAt(Date.now());

      setBalls((prev) => {
        const next = [...prev, ball];
        // Retain most recent 300 deliveries in browser memory for snappy rendering
        return next.length > 300 ? next.slice(next.length - 300) : next;
      });

      if (ball.scoreboard) {
        setMatch((prev) => mergeMatchWithBall(prev, ball));
      }

      return true;
    },
    [mergeMatchWithBall]
  );

  const flushReplayBuffer = useCallback(() => {
    const buffered = replayBufferRef.current;
    replayBufferRef.current = [];
    if (buffered.length === 0) return;

    buffered.sort((a, b) => a.seq - b.seq);
    const fresh = [];
    for (const ball of buffered) {
      if (
        !ball ||
        typeof ball.seq !== 'number' ||
        seenSeqRef.current.has(ball.seq) ||
        ball.seq <= lastSeqRef.current
      ) {
        continue;
      }
      seenSeqRef.current.add(ball.seq);
      lastSeqRef.current = ball.seq;
      fresh.push(ball);
    }

    if (fresh.length === 0) return;

    const latest = fresh[fresh.length - 1];
    setLastSeq(lastSeqRef.current);
    setBalls((prev) => {
      const next = [...prev, ...fresh];
      return next.length > 300 ? next.slice(next.length - 300) : next;
    });
    if (latest.scoreboard) {
      setMatch((prev) => mergeMatchWithBall(prev, latest));
    }
    // Only flash score if a tiny live delivery arrived during reconnect handshake
    if (fresh.length === 1) {
      setLastScoreFlashAt(Date.now());
    }
  }, [mergeMatchWithBall]);

  const connectSocket = useCallback(() => {
    if (unmountedRef.current || !hydratedRef.current) return;
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }

    if (wsRef.current) {
      try {
        wsRef.current.onclose = null;
        wsRef.current.close();
      } catch {
        // Ignore close errors
      }
    }

    isSyncingRef.current = true;
    replayBufferRef.current = [];
    setConnectionStatus(reconnectAttemptRef.current > 0 ? 'reconnecting' : 'connecting');
    const url = getWsUrl(matchId, lastSeqRef.current);
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      if (unmountedRef.current) {
        ws.close();
        return;
      }
      reconnectAttemptRef.current = 0;
      isSyncingRef.current = true;
      setConnectionStatus('syncing');
    };

    ws.onmessage = (event) => {
      let payload;
      try {
        payload = JSON.parse(event.data);
      } catch {
        return;
      }

      switch (payload.type) {
        case 'ball': {
          // Buffer replayed deliveries until sync_complete so missed bursts commit in ONE render
          if (isSyncingRef.current) {
            replayBufferRef.current.push(payload);
            return;
          }
          const added = applyIncomingBall(payload);
          if (added) {
            scheduleRefreshMatch(150);
          }
          break;
        }
        case 'commentary': {
          setBalls((prev) => {
            const idx = prev.findIndex((b) => b.seq === payload.seq);
            if (idx === -1) return prev;
            const copy = [...prev];
            copy[idx] = {
              ...copy[idx],
              commentary: payload.commentary,
              commentarySource: payload.source,
            };
            return copy;
          });
          break;
        }
        case 'sync_complete': {
          isSyncingRef.current = false;
          flushReplayBuffer();
          setConnectionStatus('live');
          if (typeof payload.replayedCount === 'number' && payload.replayedCount > 0) {
            setReplayedCount((c) => c + payload.replayedCount);
          }
          scheduleRefreshMatch(0);
          break;
        }
        case 'chat': {
          if (!payload.message?.id) break;
          setMessages((prev) => {
            if (prev.some((m) => m.id === payload.message.id)) return prev;
            const next = [...prev, payload.message];
            return next.length > 100 ? next.slice(next.length - 100) : next;
          });
          break;
        }
        case 'chat_deleted': {
          setMessages((prev) => prev.filter((m) => m.id !== payload.messageId));
          break;
        }
        case 'chat_reaction': {
          if (!payload.messageId || !Array.isArray(payload.reactions)) break;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === payload.messageId ? { ...m, reactions: payload.reactions } : m
            )
          );
          break;
        }
        case 'leaderboard': {
          if (Array.isArray(payload.leaderboard)) {
            setLeaderboard(payload.leaderboard);
          }
          break;
        }
        case 'prediction_scored': {
          if (Array.isArray(payload.leaderboard)) {
            setLeaderboard(payload.leaderboard);
          }
          setLastOverScoredToast({
            innings: payload.innings,
            over: payload.over,
            actualRuns: payload.actualRuns,
            actualBucket: payload.actualBucket,
            ts: Date.now(),
          });
          setLastPredictionUpdateAt(Date.now());
          break;
        }
        case 'predictions_voided': {
          setLastPredictionUpdateAt(Date.now());
          break;
        }
        case 'match_status': {
          if (payload.phase || payload.nextBallAt !== undefined || payload.paused !== undefined) {
            setPacing((prev) => ({
              ...prev,
              running:
                payload.simulatorRunning !== undefined ? Boolean(payload.simulatorRunning) : prev.running,
              phase: payload.paused ? 'paused' : payload.phase || prev.phase,
              nextBallAt: payload.nextBallAt !== undefined ? payload.nextBallAt : prev.nextBallAt,
              durationMs:
                typeof payload.durationMs === 'number' ? payload.durationMs : prev.durationMs,
              completedOver:
                payload.completedOver !== undefined ? payload.completedOver : prev.completedOver,
              message: payload.message !== undefined ? payload.message : prev.message,
              innings: payload.innings ?? prev.innings,
              target: payload.target !== undefined ? payload.target : prev.target,
            }));
          }
          scheduleRefreshMatch(150);
          break;
        }
        default:
          break;
      }
    };

    ws.onerror = () => {
      isSyncingRef.current = false;
      replayBufferRef.current = [];
      if (!unmountedRef.current) {
        setConnectionStatus('reconnecting');
      }
    };

    ws.onclose = () => {
      isSyncingRef.current = false;
      replayBufferRef.current = [];
      if (unmountedRef.current) return;
      reconnectAttemptRef.current += 1;
      const delayMs = Math.min(1000 * 2 ** (reconnectAttemptRef.current - 1), 8000);
      setConnectionStatus('reconnecting');
      reconnectTimerRef.current = setTimeout(() => {
        connectSocket();
      }, delayMs);
    };
  }, [applyIncomingBall, flushReplayBuffer, matchId, scheduleRefreshMatch]);

  // Initial REST hydration then WebSocket attach from the hydrated tail seq.
  // Never connect WebSocket with since=0 if REST hydration failed, otherwise the
  // server would replay the entire historical ball log at full speed into the UI.
  const hydrateMatch = useCallback(async () => {
    if (unmountedRef.current) return;
    if (hydrateTimerRef.current) {
      clearTimeout(hydrateTimerRef.current);
      hydrateTimerRef.current = null;
    }

    try {
      const [matchRes, ballsRes, lbRes, chatRes] = await Promise.allSettled([
        apiRequest(`/api/matches/${matchId}`),
        apiRequest(`/api/matches/${matchId}/balls?since=0&tail=150`),
        apiRequest(`/api/matches/${matchId}/leaderboard`),
        apiRequest(`/api/matches/${matchId}/chat?limit=60`),
      ]);
      if (unmountedRef.current) return;

      if (matchRes.status !== 'fulfilled' || ballsRes.status !== 'fulfilled') {
        const failure =
          (matchRes.status === 'rejected' && matchRes.reason) ||
          (ballsRes.status === 'rejected' && ballsRes.reason) ||
          new Error('Unable to connect to Krikbuzz Live backend');
        throw failure;
      }

      const matchData = matchRes.value;
      const ballsData = ballsRes.value;

      setMatch(matchData.match);
      if (matchData.match?.simulator) {
        const sim = matchData.match.simulator;
        setPacing({
          running: Boolean(sim.running),
          phase: sim.phase || (sim.running ? 'live' : 'paused'),
          nextBallAt: sim.nextBallAt || null,
          durationMs: sim.lastDelayMs ?? null,
          completedOver: sim.completedOver ?? null,
          message: null,
          timing: sim.timing || null,
        });
      }
      if (lbRes.status === 'fulfilled') {
        setLeaderboard(lbRes.value.leaderboard || []);
      }
      if (chatRes.status === 'fulfilled') {
        setMessages(chatRes.value.messages || []);
      }

      const initialBalls = Array.isArray(ballsData.balls) ? ballsData.balls : [];
      for (const b of initialBalls) {
        seenSeqRef.current.add(b.seq);
        if (b.seq > lastSeqRef.current) lastSeqRef.current = b.seq;
      }
      if (initialBalls.length === 0 && (matchData.match?.lastSeq || 0) > lastSeqRef.current) {
        lastSeqRef.current = matchData.match.lastSeq;
      }
      setLastSeq(lastSeqRef.current);
      setBalls(initialBalls.slice(-300));
      setApiError('');

      hydrateAttemptRef.current = 0;
      hydratedRef.current = true;
      setInitialLoading(false);
      connectSocket();
    } catch (err) {
      if (unmountedRef.current) return;
      hydrateAttemptRef.current += 1;
      const delayMs = Math.min(1000 * 2 ** (hydrateAttemptRef.current - 1), 8000);
      setApiError(err?.message || 'Unable to connect to Krikbuzz Live backend');
      setConnectionStatus('reconnecting');
      setInitialLoading(false);
      hydrateTimerRef.current = setTimeout(() => {
        hydrateMatch();
      }, delayMs);
    }
  }, [connectSocket, matchId]);

  useEffect(() => {
    unmountedRef.current = false;
    seenSeqRef.current = new Set();
    lastSeqRef.current = 0;
    hydratedRef.current = false;
    hydrateAttemptRef.current = 0;
    isSyncingRef.current = false;
    replayBufferRef.current = [];
    setMatch(null);
    setBalls([]);
    setLeaderboard([]);
    setMessages([]);
    setLastSeq(0);
    setReplayedCount(0);
    setLastOverScoredToast(null);
    setApiError('');
    setInitialLoading(true);

    hydrateMatch();

    return () => {
      unmountedRef.current = true;
      isSyncingRef.current = false;
      replayBufferRef.current = [];
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (hydrateTimerRef.current) clearTimeout(hydrateTimerRef.current);
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
    };
  }, [hydrateMatch]);

  // Active cycle deliveries (keeps commentary/charts focused on current match game)
  const currentCycleBalls = useMemo(() => {
    const cycle = match?.cycle || 1;
    return balls.filter((b) => (b.cycle || 1) === cycle);
  }, [balls, match?.cycle]);

  const forceReconnect = useCallback(() => {
    if (!hydratedRef.current) {
      hydrateAttemptRef.current = 0;
      hydrateMatch();
      return;
    }
    reconnectAttemptRef.current = 0;
    connectSocket();
  }, [connectSocket, hydrateMatch]);

  const retryAll = useCallback(async () => {
    if (!hydratedRef.current) {
      hydrateAttemptRef.current = 0;
      await hydrateMatch();
      return;
    }
    await Promise.all([refreshMatch(), refreshLeaderboard(), refreshChat()]);
    if (connectionStatus === 'offline' || connectionStatus === 'reconnecting') {
      forceReconnect();
    }
  }, [
    connectionStatus,
    forceReconnect,
    hydrateMatch,
    refreshChat,
    refreshLeaderboard,
    refreshMatch,
  ]);

  return (
    <MatchSocketContext.Provider
      value={{
        matchId,
        setActiveMatchId,
        liveMatches,
        refreshLiveMatches,
        match,
        balls,
        currentCycleBalls,
        leaderboard,
        messages,
        connectionStatus,
        lastSeq,
        replayedCount,
        lastScoreFlashAt,
        lastOverScoredToast,
        lastPredictionUpdateAt,
        pacing,
        initialLoading,
        apiError,
        refreshMatch: retryAll,
        refreshLeaderboard,
        refreshChat,
        forceReconnect,
      }}
    >
      {children}
    </MatchSocketContext.Provider>
  );
}

export function useMatchSocket() {
  const ctx = useContext(MatchSocketContext);
  if (!ctx) throw new Error('useMatchSocket must be used inside MatchSocketProvider');
  return ctx;
}
