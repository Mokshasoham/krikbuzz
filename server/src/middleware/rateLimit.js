/**
 * Sliding-window per-user rate limiter (e.g., 5 messages per 10 seconds).
 * Keyed by authenticated user ID (falling back to IP if unauthenticated).
 */
export function createSlidingWindowRateLimiter({
  maxRequests = 5,
  windowMs = 10_000,
  message = 'Rate limit exceeded. Please wait before sending more messages.',
} = {}) {
  const buckets = new Map();

  // Periodically prune stale entries so memory stays bounded.
  const cleanupTimer = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, timestamps] of buckets.entries()) {
      const fresh = timestamps.filter((t) => t > cutoff);
      if (fresh.length === 0) {
        buckets.delete(key);
      } else {
        buckets.set(key, fresh);
      }
    }
  }, Math.max(windowMs * 3, 30_000));
  cleanupTimer.unref();

  const middleware = (req, res, next) => {
    const key = req.user?.id || req.ip || 'anonymous';
    const now = Date.now();
    const cutoff = now - windowMs;

    const existing = buckets.get(key) || [];
    const recent = existing.filter((t) => t > cutoff);

    if (recent.length >= maxRequests) {
      const oldestInWindow = recent[0];
      const retryAfterMs = Math.max(oldestInWindow + windowMs - now, 100);
      res.setHeader('Retry-After', String(Math.ceil(retryAfterMs / 1000)));
      return res.status(429).json({
        error: message,
        code: 'RATE_LIMITED',
        retryAfterMs,
      });
    }

    recent.push(now);
    buckets.set(key, recent);
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(maxRequests - recent.length, 0)));
    next();
  };

  middleware.reset = () => buckets.clear();
  return middleware;
}
