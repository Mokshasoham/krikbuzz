import { Router } from 'express';
import { askMatch } from '../controllers/askController.js';
import { getChat, sendChat } from '../controllers/chatController.js';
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
  message: 'Too many chat messages. Limit is 5 messages per 10 seconds.',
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

router.post('/:id/ask', authenticate, askMatch);

// Admin-only match simulation control (step / start / pause / resume)
router.post('/:id/simulate', authenticate, requireRole('admin'), simulateMatch);

export default router;
