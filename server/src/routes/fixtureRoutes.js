import { Router } from 'express';
import { authenticate, optionalAuth, requireRole } from '../middleware/auth.js';
import {
  getFixturePredictionSummary,
  submitFixturePrediction,
} from '../services/fixturePredictionService.js';
import { getCricketFixtureById, getCricketFixtures } from '../services/fixtureService.js';
import { AppError, asyncHandler } from '../utils/errors.js';

const router = Router();

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const data = await getCricketFixtures();
    res.status(200).json(data);
  })
);

router.get(
  '/:id/predictions',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const summary = await getFixturePredictionSummary(req.params.id, req.user?._id || null);
    res.status(200).json(summary);
  })
);

router.post(
  '/:id/predictions',
  authenticate,
  requireRole('fan'),
  asyncHandler(async (req, res) => {
    const summary = await submitFixturePrediction({
      fixtureId: req.params.id,
      user: req.user,
      pick: req.body?.pick,
    });
    res.status(201).json(summary);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const fixture = await getCricketFixtureById(req.params.id);
    if (!fixture) {
      throw new AppError(`Fixture '${req.params.id}' not found`, 404, 'FIXTURE_NOT_FOUND');
    }
    res.status(200).json({ fixture });
  })
);

export default router;
