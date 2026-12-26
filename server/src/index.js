import http from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env, validateRuntimeEnv } from './config/env.js';
import { ensureAdminAccount } from './services/authService.js';
import { processAsyncBallCommentary } from './services/chatService.js';
import { ensureDemoMatch } from './services/matchService.js';
import { simulatorManager } from './services/simulatorService.js';
import { logger } from './utils/logger.js';
import { wsHub } from './ws/wsServer.js';

let server = null;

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

  // Ensure demo match & atomic counter exist before clients connect
  await ensureDemoMatch(env.demoMatchId);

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
    simulatorIntervalMs: env.simulatorIntervalMs,
    simulatorFourDelayMs: env.simulatorFourDelayMs,
    simulatorSixDelayMs: env.simulatorSixDelayMs,
    simulatorWicketDelayMs: env.simulatorWicketDelayMs,
    simulatorOverBreakMs: env.simulatorOverBreakMs,
    simulatorInningsBreakMs: env.simulatorInningsBreakMs,
  });

  if (env.simulatorAutoStart) {
    await simulatorManager.start(env.demoMatchId);
  }
}

async function shutdown(signal) {
  logger.info('server.shutdown_started', { signal });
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
