import { Router } from 'express';
import { askMatch } from '../controllers/askController.js';
import { getChat, reactToChat, sendChat } from '../controllers/chatController.js';
import {
  getMatch,
  getMatchBalls,
  getMatchLeaderboard,
  getMatches,
  simulateMatch,
} from '../controllers/matchController.js';
import {
  getMyPredictions,
  submitPrediction,
} from '../controllers/predictionController.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { createSlidingWindowRateLimiter } from '../middleware/rateLimit.js';

export const chatRateLimiter = createSlidingWindowRateLimiter({
  maxRequests: 5,
  windowMs: 10_000,
  keyBy: 'user',
  message: 'Too many chat messages. Limit is 5 messages per 10 seconds.',
});

export const reactionRateLimiter = createSlidingWindowRateLimiter({
  maxRequests: 30,
  windowMs: 10_000,
  keyBy: 'user',
  message: 'Slow down on reactions. Limit is 30 reactions per 10 seconds.',
});

export const askRateLimiter = createSlidingWindowRateLimiter({
  maxRequests: Number.parseInt(process.env.ASK_RATE_LIMIT_MAX || '10', 10) || 10,
  windowMs: 60_000,
  keyBy: 'user',
  message: 'Too many Ask the Match requests. Limit is 10 questions per minute.',
});

const router = Router();

router.get('/', getMatches);
router.get('/:id', getMatch);
router.get('/:id/balls', getMatchBalls);
router.get('/:id/leaderboard', getMatchLeaderboard);

router.get('/:id/predictions/me', authenticate, getMyPredictions);
router.post('/:id/predictions', authenticate, requireRole('fan'), submitPrediction);

router.get('/:id/chat', getChat);
router.post('/:id/chat', authenticate, chatRateLimiter, sendChat);
router.post('/:id/chat/:messageId/react', authenticate, reactionRateLimiter, reactToChat);

router.post('/:id/ask', authenticate, askRateLimiter, askMatch);

// Admin-only match simulation control (step / start / pause / resume)
router.post('/:id/simulate', authenticate, requireRole('admin'), simulateMatch);

export default router;
