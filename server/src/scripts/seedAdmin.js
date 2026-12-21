import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { ensureAdminAccount } from '../services/authService.js';
import { logger } from '../utils/logger.js';

async function main() {
  if (!env.adminEmail || !env.adminPassword) {
    console.error('Error: Set ADMIN_EMAIL and ADMIN_PASSWORD in server/.env before running seed.');
    process.exit(1);
  }
  await connectDatabase();
  const result = await ensureAdminAccount();
  if (result.created) {
    logger.info('seed.admin_created', { email: result.user.email });
  } else {
    logger.info('seed.admin_ready', { email: result.user?.email, reason: result.reason });
  }
  await disconnectDatabase();
}

main().catch((err) => {
  logger.error('seed.failed', { message: err.message });
  process.exit(1);
});
