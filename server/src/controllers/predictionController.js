import {
  createPrediction,
  getUserPredictions,
} from '../services/predictionService.js';
import { asyncHandler } from '../utils/errors.js';

export const submitPrediction = asyncHandler(async (req, res) => {
  const { innings, over, bucket } = req.body || {};
  const prediction = await createPrediction({
    userId: req.user._id,
    matchId: req.params.id,
    innings,
    over,
    bucket,
  });
  res.status(201).json({ prediction });
});

export const getMyPredictions = asyncHandler(async (req, res) => {
  const predictions = await getUserPredictions({
    userId: req.user._id,
    matchId: req.params.id,
  });
  res.status(200).json({ predictions });
});
