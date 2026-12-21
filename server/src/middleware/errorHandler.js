import { logger } from '../utils/logger.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
    code: 'NOT_FOUND',
  });
}

export function errorHandler(err, req, res, _next) {
  // Handle malformed JSON bodies from express.json()
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Malformed JSON request body',
      code: 'INVALID_JSON',
    });
  }

  // Handle MongoDB duplicate key errors cleanly
  if (err.code === 11000) {
    return res.status(409).json({
      error: 'A record with these unique fields already exists',
      code: 'DUPLICATE_KEY',
    });
  }

  // Handle Mongoose validation errors
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      error: Object.values(err.errors)
        .map((e) => e.message)
        .join(', '),
      code: 'VALIDATION_ERROR',
    });
  }

  // Handle invalid ObjectId casts
  if (err.name === 'CastError') {
    return res.status(400).json({
      error: `Invalid ${err.path}`,
      code: 'INVALID_IDENTIFIER',
    });
  }

  const statusCode = err.statusCode || 500;
  const message =
    statusCode >= 500 && process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message || 'Internal server error';

  if (statusCode >= 500) {
    logger.error('http.unhandled_error', {
      method: req.method,
      path: req.originalUrl,
      statusCode,
      message: err.message,
      stack: err.stack,
    });
  }

  return res.status(statusCode).json({
    error: message,
    code: err.code || 'INTERNAL_ERROR',
    ...(err.details ? { details: err.details } : {}),
  });
}
