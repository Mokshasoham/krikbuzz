import { WebSocket, WebSocketServer } from 'ws';
import { Ball } from '../models/Ball.js';
import { formatBallBadge } from '../utils/cricket.js';
import { logger } from '../utils/logger.js';

export function serializeBallMessage(ball) {
  return {
    type: 'ball',
    seq: ball.seq,
    matchId: ball.matchId,
    cycle: ball.cycle,
    innings: ball.innings,
    over: ball.over,
    ball: ball.ball,
    runs: ball.runs,
    extras: ball.extras,
    totalRuns: ball.totalRuns ?? ball.runs + ball.extras,
    extraType: ball.extraType ?? null,
    isLegal: ball.isLegal ?? true,
    wicket: ball.wicket,
    wicketType: ball.wicketType ?? null,
    fieldEvent: ball.fieldEvent ?? null,
    batter: ball.batter,
    nonStriker: ball.nonStriker,
    bowler: ball.bowler,
    dismissedPlayer: ball.dismissedPlayer ?? null,
    commentary: ball.commentary ?? null,
    commentarySource: ball.commentarySource ?? null,
    badge: formatBallBadge(ball),
    scoreboard: ball.scoreboard ?? null,
    createdAt: ball.createdAt,
  };
}

class MatchWebSocketHub {
  constructor() {
    this.wss = null;
    // Map<matchId, Set<ClientState>>
    this.rooms = new Map();
    this.heartbeatTimer = null;
  }

  attach(httpServer) {
    if (this.wss) return this.wss;

    this.wss = new WebSocketServer({
      server: httpServer,
      path: '/ws',
      perMessageDeflate: false, // Keep frame latency low and predictable under 50+ clients
    });

    this.wss.on('connection', (ws, req) => {
      this.handleConnection(ws, req).catch((err) => {
        logger.error('ws.connection_handler_error', { message: err.message });
        if (ws.readyState === WebSocket.OPEN) {
          ws.close(1011, 'Internal server error');
        }
      });
    });

    // Heartbeat sweep cleans up dead sockets without waiting for TCP timeouts.
    this.heartbeatTimer = setInterval(() => {
      for (const clients of this.rooms.values()) {
        for (const client of clients) {
          if (!client.isAlive) {
            client.closed = true;
            clients.delete(client);
            client.ws.terminate();
            continue;
          }
          client.isAlive = false;
          if (client.ws.readyState === WebSocket.OPEN) {
            client.ws.ping();
          }
        }
      }
    }, 30_000);
    this.heartbeatTimer.unref();

    logger.info('ws.attached', { path: '/ws' });
    return this.wss;
  }

  async handleConnection(ws, req) {
    const url = new URL(req.url || '/ws', 'http://localhost');
    const matchId = (url.searchParams.get('matchId') || 'demo').trim() || 'demo';
    const rawSince = url.searchParams.get('since');
    const parsedSince = rawSince === null ? 0 : Number.parseInt(rawSince, 10);
    const since = Number.isFinite(parsedSince) && parsedSince >= 0 ? parsedSince : 0;

    /**
     * Critical reconnect invariant:
     * 1. Register client immediately in `replaying` state so any ball broadcast
     *    while MongoDB is queried is buffered instead of lost.
     * 2. Query missed deliveries (`seq > since`) sorted ascending.
     * 3. Send missed deliveries, advancing `lastSentSeq`.
     * 4. Synchronously drain `ballBuffer` (sorted ascending), skipping `seq <= lastSentSeq`.
     * 5. Switch state to `live` and flush buffered non-ball events (`auxBuffer`).
     */
    const client = {
      ws,
      matchId,
      state: 'replaying',
      lastSentSeq: since,
      ballBuffer: [],
      auxBuffer: [],
      isAlive: true,
      closed: false,
      connectedAt: Date.now(),
    };

    this.addClientToRoom(matchId, client);

    ws.on('pong', () => {
      client.isAlive = true;
    });

    ws.on('message', (raw) => {
      try {
        const text = typeof raw === 'string' ? raw : raw.toString('utf8');
        const msg = JSON.parse(text);
        if (msg?.type === 'ping') {
          this.sendJson(ws, { type: 'pong', ts: Date.now() });
        }
      } catch {
        // Ignore non-JSON or malformed client frames safely.
      }
    });

    ws.on('close', () => {
      client.closed = true;
      this.removeClientFromRoom(matchId, client);
    });

    ws.on('error', (err) => {
      logger.debug('ws.client_error', { matchId, message: err.message });
      client.closed = true;
      this.removeClientFromRoom(matchId, client);
    });

    let replayedCount = 0;
    const REPLAY_BATCH_SIZE = 100;
    try {
      let cursorSeq = since;

      // Paginated replay delivers EVERY missed ball (no 300-ball cap!) without
      // loading unbounded history into memory at once.
      while (true) {
        if (client.closed || ws.readyState !== WebSocket.OPEN) {
          this.removeClientFromRoom(matchId, client);
          return;
        }

        const batch = await Ball.find({
          matchId,
          seq: { $gt: cursorSeq },
        })
          .sort({ seq: 1 })
          .limit(REPLAY_BATCH_SIZE)
          .lean();

        if (client.closed || ws.readyState !== WebSocket.OPEN) {
          this.removeClientFromRoom(matchId, client);
          return;
        }

        if (batch.length === 0) break;

        for (const ball of batch) {
          if (ball.seq > client.lastSentSeq) {
            this.sendJson(ws, serializeBallMessage(ball));
            client.lastSentSeq = ball.seq;
            replayedCount += 1;
          }
          cursorSeq = Math.max(cursorSeq, ball.seq);
        }

        if (batch.length < REPLAY_BATCH_SIZE) break;
      }

      // Synchronously drain live balls buffered during replay (zero race window).
      if (client.ballBuffer.length > 0) {
        client.ballBuffer.sort((a, b) => a.seq - b.seq);
        for (const bufferedBall of client.ballBuffer) {
          if (bufferedBall.seq > client.lastSentSeq) {
            this.sendJson(ws, bufferedBall);
            client.lastSentSeq = bufferedBall.seq;
          }
        }
        client.ballBuffer.length = 0;
      }

      client.state = 'live';

      // Notify client that replay completed before flushing auxiliary live events.
      this.sendJson(ws, {
        type: 'sync_complete',
        matchId,
        since,
        lastSeq: client.lastSentSeq,
        replayedCount,
      });

      if (client.auxBuffer.length > 0) {
        for (const auxMsg of client.auxBuffer) {
          this.sendJson(ws, auxMsg);
        }
        client.auxBuffer.length = 0;
      }

      logger.debug('ws.client_synced', {
        matchId,
        since,
        replayedCount,
        lastSeq: client.lastSentSeq,
      });
    } catch (err) {
      logger.error('ws.replay_failed', { matchId, since, message: err.message });
      if (!client.closed && ws.readyState === WebSocket.OPEN) {
        this.sendJson(ws, {
          type: 'error',
          message: 'Failed to replay missed deliveries',
        });
        ws.close(1011, 'Replay failed');
      }
      this.removeClientFromRoom(matchId, client);
    }
  }

  addClientToRoom(matchId, client) {
    if (!this.rooms.has(matchId)) {
      this.rooms.set(matchId, new Set());
    }
    this.rooms.get(matchId).add(client);
  }

  removeClientFromRoom(matchId, client) {
    const room = this.rooms.get(matchId);
    if (!room) return;
    room.delete(client);
    if (room.size === 0) {
      this.rooms.delete(matchId);
    }
  }

  sendJson(ws, payload) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  broadcastBall(matchId, ballDoc) {
    const room = this.rooms.get(matchId);
    if (!room || room.size === 0) return 0;

    const payload = serializeBallMessage(ballDoc);
    const serialized = JSON.stringify(payload);
    let delivered = 0;

    for (const client of room) {
      if (client.closed || client.ws.readyState !== WebSocket.OPEN) {
        client.closed = true;
        room.delete(client);
        continue;
      }
      if (client.state === 'replaying') {
        client.ballBuffer.push(payload);
        continue;
      }
      if (payload.seq > client.lastSentSeq) {
        client.ws.send(serialized);
        client.lastSentSeq = payload.seq;
        delivered += 1;
      }
    }

    return delivered;
  }

  broadcastEvent(matchId, payload) {
    const room = this.rooms.get(matchId);
    if (!room || room.size === 0) return 0;

    const serialized = JSON.stringify(payload);
    let delivered = 0;

    for (const client of room) {
      if (client.closed || client.ws.readyState !== WebSocket.OPEN) {
        client.closed = true;
        room.delete(client);
        continue;
      }
      if (client.state === 'replaying') {
        // Keep aux buffer bounded so slow reconnects cannot exhaust memory.
        if (client.auxBuffer.length < 200) {
          client.auxBuffer.push(payload);
        }
        continue;
      }
      client.ws.send(serialized);
      delivered += 1;
    }

    return delivered;
  }

  getClientCount(matchId = null) {
    if (matchId) {
      return this.rooms.get(matchId)?.size || 0;
    }
    let total = 0;
    for (const room of this.rooms.values()) {
      total += room.size;
    }
    return total;
  }

  getStats() {
    const byMatch = {};
    for (const [matchId, room] of this.rooms.entries()) {
      byMatch[matchId] = room.size;
    }
    return {
      totalClients: this.getClientCount(),
      byMatch,
    };
  }

  async close() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (!this.wss) return;

    await new Promise((resolve) => {
      for (const room of this.rooms.values()) {
        for (const client of room) {
          client.closed = true;
          client.ws.terminate();
        }
      }
      this.rooms.clear();
      this.wss.close(() => {
        this.wss = null;
        resolve();
      });
    });
  }
}

export const wsHub = new MatchWebSocketHub();
