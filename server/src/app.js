import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import adminRoutes from './routes/adminRoutes.js';
import authRoutes from './routes/authRoutes.js';
import fixtureRoutes from './routes/fixtureRoutes.js';
import healthRoutes from './routes/healthRoutes.js';
import matchRoutes from './routes/matchRoutes.js';
import { AppError } from './utils/errors.js';
import { logger } from './utils/logger.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());

  app.use(
    cors({
      origin(origin, callback) {
        // Allow server-to-server requests (curl, automated tests) without Origin header
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/+$/, '');
        if (env.clientOrigins.includes('*') || env.clientOrigins.includes(normalized)) {
          return callback(null, true);
        }
        return callback(new AppError(`CORS origin not allowed: ${origin}`, 403, 'CORS_DENIED'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(express.json({ limit: '100kb' }));

  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      if (req.path === '/api/health') return;
      logger.debug('http.request', {
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        durationMs: Date.now() - start,
      });
    });
    next();
  });

  app.get('/', (_req, res) => {
    res.status(200).json({
      name: 'Krikbuzz Live API',
      status: 'ok',
      health: '/api/health',
      ws: '/ws?matchId=demo&since=0',
    });
  });

  app.use('/api', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/matches', matchRoutes);
  app.use('/api/fixtures', fixtureRoutes);
  app.use('/api/admin', adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
