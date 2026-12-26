import { Router } from 'express';
import { getCricketFixtures } from '../services/fixtureService.js';
import { asyncHandler } from '../utils/errors.js';

const router = Router();

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const data = await getCricketFixtures();
    res.status(200).json(data);
  })
);

export default router;
