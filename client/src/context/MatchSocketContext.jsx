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

export function MatchSocketProvider({ matchId = 'demo', children }) {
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
  const reconnectAttemptRef = useRef(0);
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

  const applyIncomingBall = useCallback((ball) => {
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
      setMatch((prev) => {
        if (!prev) return prev;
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
      });
    }

    return true;
  }, []);

  const connectSocket = useCallback(() => {
    if (unmountedRef.current) return;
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
          const added = applyIncomingBall(payload);
          if (added && (payload.wicket || payload.scoreboard?.legalBallsInOver === 0)) {
            refreshMatch();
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
          setConnectionStatus('live');
          if (typeof payload.replayedCount === 'number' && payload.replayedCount > 0) {
            setReplayedCount((c) => c + payload.replayedCount);
          }
          refreshMatch();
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
          refreshMatch();
          break;
        }
        default:
          break;
      }
    };

    ws.onerror = () => {
      if (!unmountedRef.current) {
        setConnectionStatus('reconnecting');
      }
    };

    ws.onclose = () => {
      if (unmountedRef.current) return;
      reconnectAttemptRef.current += 1;
      const delayMs = Math.min(1000 * 2 ** (reconnectAttemptRef.current - 1), 8000);
      setConnectionStatus('reconnecting');
      reconnectTimerRef.current = setTimeout(() => {
        connectSocket();
      }, delayMs);
    };
  }, [applyIncomingBall, matchId, refreshMatch]);

  // Initial REST hydration then WebSocket attach from lastSeq
  useEffect(() => {
    unmountedRef.current = false;
    seenSeqRef.current = new Set();
    lastSeqRef.current = 0;

    let cancelled = false;
    async function hydrate() {
      setInitialLoading(true);
      try {
        const [matchData, ballsData, lbData, chatData] = await Promise.all([
          apiRequest(`/api/matches/${matchId}`),
          apiRequest(`/api/matches/${matchId}/balls?since=0&tail=150`),
          apiRequest(`/api/matches/${matchId}/leaderboard`),
          apiRequest(`/api/matches/${matchId}/chat?limit=60`),
        ]);
        if (cancelled) return;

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
        setLeaderboard(lbData.leaderboard || []);
        setMessages(chatData.messages || []);

        const initialBalls = Array.isArray(ballsData.balls) ? ballsData.balls : [];
        for (const b of initialBalls) {
          seenSeqRef.current.add(b.seq);
          if (b.seq > lastSeqRef.current) lastSeqRef.current = b.seq;
        }
        setLastSeq(lastSeqRef.current);
        setBalls(initialBalls.slice(-300));
        setApiError('');
      } catch (err) {
        if (!cancelled) {
          setApiError(err.message || 'Unable to connect to Krikbuzz Live backend');
          setConnectionStatus('offline');
        }
      } finally {
        if (!cancelled) {
          setInitialLoading(false);
          connectSocket();
        }
      }
    }

    hydrate();

    return () => {
      cancelled = true;
      unmountedRef.current = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
    };
  }, [matchId, connectSocket]);

  // Active cycle deliveries (keeps commentary/charts focused on current match game)
  const currentCycleBalls = useMemo(() => {
    const cycle = match?.cycle || 1;
    return balls.filter((b) => (b.cycle || 1) === cycle);
  }, [balls, match?.cycle]);

  const forceReconnect = useCallback(() => {
    reconnectAttemptRef.current = 0;
    connectSocket();
  }, [connectSocket]);

  const retryAll = useCallback(async () => {
    await Promise.all([refreshMatch(), refreshLeaderboard(), refreshChat()]);
    if (connectionStatus === 'offline' || connectionStatus === 'reconnecting') {
      forceReconnect();
    }
  }, [connectionStatus, forceReconnect, refreshChat, refreshLeaderboard, refreshMatch]);

  return (
    <MatchSocketContext.Provider
      value={{
        matchId,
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
