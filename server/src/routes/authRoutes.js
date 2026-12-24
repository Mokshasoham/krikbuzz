import { Router } from 'express';
import { login, me, signup } from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { createSlidingWindowRateLimiter } from '../middleware/rateLimit.js';

export const signupRateLimiter = createSlidingWindowRateLimiter({
  maxRequests: Number.parseInt(process.env.SIGNUP_RATE_LIMIT_MAX || '10', 10) || 10,
  windowMs: 60_000,
  keyBy: 'ip',
  message: 'Too many signup attempts from this IP. Please try again in a minute.',
});

export const loginRateLimiter = createSlidingWindowRateLimiter({
  maxRequests: Number.parseInt(process.env.LOGIN_RATE_LIMIT_MAX || '10', 10) || 10,
  windowMs: 60_000,
  keyBy: 'ip',
  message: 'Too many login attempts from this IP. Please try again in a minute.',
});

const router = Router();
router.post('/signup', signupRateLimiter, signup);
router.post('/login', loginRateLimiter, login);
router.get('/me', authenticate, me);

export default router;
