import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

let memoryServerInstance = null;

export async function connectDatabase({ uriOverride = null } = {}) {
  let uri = uriOverride || env.mongodbUri;

  if (!uri) {
    if (env.isProduction) {
      throw new Error('MONGODB_URI is required in production');
    }
    if (!env.allowInMemoryDb && env.nodeEnv !== 'test') {
      throw new Error(
        'MONGODB_URI is not set. Provide a MongoDB Atlas URI in server/.env, or set ALLOW_IN_MEMORY_DB=true for local development.'
      );
    }
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServerInstance = await MongoMemoryServer.create();
    uri = memoryServerInstance.getUri();
    logger.warn('database.memory_server_started', {
      note: 'Using mongodb-memory-server (real MongoDB engine) because MONGODB_URI is not set',
    });
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 20,
  });

  logger.info('database.connected', {
    dbName: mongoose.connection.name,
    host: mongoose.connection.host,
  });

  return mongoose.connection;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServerInstance) {
    await memoryServerInstance.stop();
    memoryServerInstance = null;
  }
  logger.info('database.disconnected');
}
