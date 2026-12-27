import 'dotenv/config';

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

function parseOrigins(raw) {
  if (!raw) return ['http://localhost:5173', 'http://127.0.0.1:5173'];
  return raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

function parseIntBounded(raw, fallback, min, max) {
  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.min(Math.max(parsed, min), max);
}

export const env = {
  nodeEnv,
  isProduction,
  port: parseIntBounded(process.env.PORT, 4000, 1, 65535),
  mongodbUri: process.env.MONGODB_URI || '',
  allowInMemoryDb: process.env.ALLOW_IN_MEMORY_DB === 'true',
  jwtSecret: process.env.JWT_SECRET || (isProduction ? '' : 'dev-only-krikbuzz-jwt-secret-change-in-production'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigins: parseOrigins(process.env.CLIENT_ORIGIN),
  adminName: process.env.ADMIN_NAME || 'Krikbuzz Admin',
  adminEmail: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD || '',
  demoMatchId: process.env.DEMO_MATCH_ID || 'demo',
  simulatorIntervalMs: parseIntBounded(process.env.SIMULATOR_INTERVAL_MS, 10000, 100, 60000),
  simulatorFourDelayMs: parseIntBounded(process.env.SIMULATOR_FOUR_DELAY_MS, 3000, 0, 30000),
  simulatorSixDelayMs: parseIntBounded(process.env.SIMULATOR_SIX_DELAY_MS, 4000, 0, 30000),
  simulatorWicketDelayMs: parseIntBounded(process.env.SIMULATOR_WICKET_DELAY_MS, 6000, 0, 30000),
  simulatorOverBreakMs: parseIntBounded(process.env.SIMULATOR_OVER_BREAK_MS, 18000, 0, 60000),
  simulatorInningsBreakMs: parseIntBounded(process.env.SIMULATOR_INNINGS_BREAK_MS, 25000, 0, 120000),
  simulatorAutoStart: process.env.SIMULATOR_AUTO_START !== 'false',
  demoCycleCooldownMs: parseIntBounded(process.env.DEMO_CYCLE_COOLDOWN_MS, 25000, 0, 120000),
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  geminiTimeoutMs: parseIntBounded(process.env.GEMINI_TIMEOUT_MS, 8000, 1000, 30000),
  geminiCommentaryMinIntervalMs: parseIntBounded(
    process.env.GEMINI_COMMENTARY_MIN_INTERVAL_MS,
    5000,
    0,
    60000
  ),
  moderationFailClosed: process.env.MODERATION_FAIL_CLOSED === 'true',
  cricketApiKey: (process.env.CRICKET_API_KEY || '').trim(),
  cricketApiCacheMs: parseIntBounded(process.env.CRICKET_API_CACHE_MS, 900000, 60000, 3600000),
  sportmonksApiToken: (process.env.SPORTMONKS_API_TOKEN || '').trim(),
  sportmonksBaseUrl: (process.env.SPORTMONKS_BASE_URL || 'https://cricket.sportmonks.com/api/v2.0')
    .trim()
    .replace(/\/+$/, ''),
  sportmonksCacheMs: parseIntBounded(process.env.SPORTMONKS_CACHE_MS, 60000, 15000, 3600000),
};

export function validateRuntimeEnv() {
  if (env.isProduction) {
    const missing = [];
    if (!env.mongodbUri) missing.push('MONGODB_URI');
    if (!env.jwtSecret || env.jwtSecret.length < 16) missing.push('JWT_SECRET (>=16 chars)');
    if (missing.length > 0) {
      throw new Error(`Missing required production environment variables: ${missing.join(', ')}`);
    }
  }
}
