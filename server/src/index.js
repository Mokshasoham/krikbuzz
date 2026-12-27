import http from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env, validateRuntimeEnv } from './config/env.js';
import { ensureAdminAccount } from './services/authService.js';
import { processAsyncBallCommentary } from './services/chatService.js';
import { ensureAllLiveMatches } from './services/matchService.js';
import { LIVE_SIMULATED_MATCHES } from './config/teams.js';
import { simulatorManager } from './services/simulatorService.js';
import { logger } from './utils/logger.js';
import { wsHub } from './ws/wsServer.js';

let server = null;
const startupTimers = [];

async function bootstrap() {
  validateRuntimeEnv();
  await connectDatabase();

  // Optional idempotent admin seed from environment variables
  if (env.adminEmail && env.adminPassword) {
    const seeded = await ensureAdminAccount();
    if (seeded.created) {
      logger.info('auth.admin_seeded', { email: seeded.user.email });
    }
  }

  // Ensure all live match rooms & atomic counters exist before clients connect
  await ensureAllLiveMatches();

  // Wire asynchronous Gemini AI commentary hook (never blocks ball broadcast)
  simulatorManager.setCommentaryHook(processAsyncBallCommentary);

  const app = createApp();
  server = http.createServer(app);
  wsHub.attach(server);

  await new Promise((resolve) => {
    server.listen(env.port, () => resolve());
  });

  logger.info('server.listening', {
    port: env.port,
    nodeEnv: env.nodeEnv,
    wsPath: '/ws',
    demoMatchId: env.demoMatchId,
    liveMatchIds: LIVE_SIMULATED_MATCHES.map((m) => m.matchId),
    simulatorIntervalMs: env.simulatorIntervalMs,
    simulatorFourDelayMs: env.simulatorFourDelayMs,
    simulatorSixDelayMs: env.simulatorSixDelayMs,
    simulatorWicketDelayMs: env.simulatorWicketDelayMs,
    simulatorOverBreakMs: env.simulatorOverBreakMs,
    simulatorInningsBreakMs: env.simulatorInningsBreakMs,
  });

  if (env.simulatorAutoStart) {
    // Start primary demo immediately and stagger companion live matches so ticks don't collide
    await simulatorManager.start(env.demoMatchId);
    const others = LIVE_SIMULATED_MATCHES.map((m) => m.matchId).filter(
      (id) => id !== env.demoMatchId
    );
    others.forEach((id, idx) => {
      const t = setTimeout(() => {
        simulatorManager.start(id).catch((err) => {
          logger.error('simulator.autostart_failed', { matchId: id, message: err.message });
        });
      }, (idx + 1) * 3300);
      startupTimers.push(t);
    });
  }
}

async function shutdown(signal) {
  logger.info('server.shutdown_started', { signal });
  while (startupTimers.length > 0) {
    clearTimeout(startupTimers.pop());
  }
  simulatorManager.stopAll();
  await wsHub.close();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDatabase();
  logger.info('server.shutdown_complete');
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  logger.error('process.unhandled_rejection', {
    message: reason instanceof Error ? reason.message : String(reason),
  });
});

bootstrap().catch((err) => {
  logger.error('server.bootstrap_failed', { message: err.message, stack: err.stack });
  process.exit(1);
});
