import { Router } from 'express';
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
