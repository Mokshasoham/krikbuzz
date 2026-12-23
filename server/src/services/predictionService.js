import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { Prediction } from '../models/Prediction.js';
import {
  PREDICTION_BUCKETS,
  calculatePredictionPoints,
  getBucketForRuns,
} from '../utils/cricket.js';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { wsHub } from '../ws/wsServer.js';
import { getLeaderboard } from './leaderboardService.js';

function parseStrictInteger(value) {
  if (typeof value === 'number') {
    return Number.isInteger(value) ? value : Number.NaN;
  }
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    return Number.parseInt(value.trim(), 10);
  }
  return Number.NaN;
}

export async function createPrediction({ userId, matchId, innings, over, bucket }) {
  const match = await Match.findOne({ matchId });
  if (!match) {
    throw new AppError(`Match '${matchId}' not found`, 404, 'MATCH_NOT_FOUND');
  }

  const parsedInnings = parseStrictInteger(innings);
  const parsedOver = parseStrictInteger(over);
  const cleanBucket = typeof bucket === 'string' ? bucket.trim() : '';

  if (!Number.isInteger(parsedInnings) || (parsedInnings !== 1 && parsedInnings !== 2)) {
    throw new AppError('innings must be 1 or 2', 400, 'INVALID_INNINGS');
  }
  if (
    !Number.isInteger(parsedOver) ||
    parsedOver < 1 ||
    parsedOver > (match.oversPerInnings || 20)
  ) {
    throw new AppError(
      `over must be an integer between 1 and ${match.oversPerInnings || 20}`,
      400,
      'INVALID_OVER'
    );
  }
  if (!PREDICTION_BUCKETS.includes(cleanBucket)) {
    throw new AppError(
      `bucket must be one of: ${PREDICTION_BUCKETS.join(', ')}`,
      400,
      'INVALID_BUCKET'
    );
  }

  if (match.status === 'completed') {
    throw new AppError(
      'Predictions are locked because this match has completed',
      409,
      'PREDICTION_LOCKED'
    );
  }

  const cycle = match.cycle || 1;

  if (parsedInnings < match.innings) {
    throw new AppError(
      'Predictions are locked because this innings has already finished',
      409,
      'PREDICTION_LOCKED'
    );
  }

  if (parsedInnings === match.innings) {
    const overAlreadyStarted = await Ball.exists({
      matchId,
      cycle,
      innings: parsedInnings,
      over: parsedOver,
    });
    if (overAlreadyStarted) {
      throw new AppError(
        `Predictions for innings ${parsedInnings}, over ${parsedOver} are locked because the over has already begun`,
        409,
        'PREDICTION_LOCKED'
      );
    }
  }

  try {
    const prediction = await Prediction.create({
      userId,
      matchId,
      cycle,
      innings: parsedInnings,
      over: parsedOver,
      bucket: cleanBucket,
    });

    return {
      id: prediction._id.toString(),
      userId: prediction.userId.toString(),
      matchId: prediction.matchId,
      cycle: prediction.cycle,
      innings: prediction.innings,
      over: prediction.over,
      bucket: prediction.bucket,
      points: prediction.points,
      scored: prediction.scored,
      createdAt: prediction.createdAt,
    };
  } catch (err) {
    if (err.code === 11000) {
      throw new AppError(
        `You have already submitted a prediction for innings ${parsedInnings}, over ${parsedOver}`,
        409,
        'DUPLICATE_PREDICTION'
      );
    }
    throw err;
  }
}

export async function getUserPredictions({ userId, matchId }) {
  const match = await Match.findOne({ matchId }).lean();
  if (!match) {
    throw new AppError(`Match '${matchId}' not found`, 404, 'MATCH_NOT_FOUND');
  }
  const predictions = await Prediction.find({ userId, matchId })
    .sort({ cycle: -1, innings: -1, over: -1 })
    .limit(50)
    .lean();

  return predictions.map((p) => ({
    id: p._id.toString(),
    matchId: p.matchId,
    cycle: p.cycle,
    innings: p.innings,
    over: p.over,
    bucket: p.bucket,
    points: p.points,
    scored: p.scored,
    actualRuns: p.actualRuns,
    actualBucket: p.actualBucket,
    scoredAt: p.scoredAt,
    createdAt: p.createdAt,
  }));
}

/**
 * Scores all unscored predictions for a completed over using stored Ball docs.
 * Atomic `{ scored: false }` guard guarantees predictions can never be double-scored.
 */
export async function scoreOverPredictions({ matchId, cycle, innings, over }) {
  const pending = await Prediction.find({
    matchId,
    cycle,
    innings,
    over,
    scored: false,
  }).lean();

  if (pending.length === 0) {
    return { scoredCount: 0, actualRuns: null, actualBucket: null };
  }

  const overBalls = await Ball.find({
    matchId,
    cycle,
    innings,
    over,
  }).lean();

  const actualRuns = overBalls.reduce((sum, b) => sum + (b.runs || 0) + (b.extras || 0), 0);
  const actualBucket = getBucketForRuns(actualRuns);
  let scoredCount = 0;

  for (const prediction of pending) {
    const { points } = calculatePredictionPoints(prediction.bucket, actualRuns);
    const updated = await Prediction.findOneAndUpdate(
      { _id: prediction._id, scored: false },
      {
        $set: {
          scored: true,
          points,
          actualRuns,
          actualBucket,
          scoredAt: new Date(),
        },
      },
      { new: true }
    );
    if (updated) {
      scoredCount += 1;
    }
  }

  if (scoredCount > 0) {
    const leaderboard = await getLeaderboard(matchId);
    wsHub.broadcastEvent(matchId, {
      type: 'prediction_scored',
      matchId,
      cycle,
      innings,
      over,
      actualRuns,
      actualBucket,
      scoredCount,
      leaderboard,
    });
    wsHub.broadcastEvent(matchId, {
      type: 'leaderboard',
      matchId,
      leaderboard,
    });
    logger.info('prediction.over_scored', {
      matchId,
      cycle,
      innings,
      over,
      actualRuns,
      actualBucket,
      scoredCount,
    });
  }

  return { scoredCount, actualRuns, actualBucket };
}
