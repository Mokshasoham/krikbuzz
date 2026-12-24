import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { Prediction } from '../models/Prediction.js';
import {
  PREDICTION_BUCKETS,
  calculatePredictionPoints,
  getBucketForRuns,
  getNextPredictionTarget,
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
  const oversLimit = match.oversPerInnings || 20;

  if (parsedInnings < match.innings) {
    throw new AppError(
      'Predictions are locked because this innings has already finished',
      409,
      'PREDICTION_LOCKED'
    );
  }

  // Compute the highest started over in the active innings to lock past/active overs
  // and restrict predictions strictly to the single next valid unstarted over.
  const latestBallInInnings = await Ball.findOne({
    matchId,
    cycle,
    innings: match.innings,
  })
    .sort({ over: -1 })
    .select('over')
    .lean();
  const maxStartedOver = latestBallInInnings?.over || 0;
  const nextTarget = getNextPredictionTarget({
    status: match.status,
    innings: match.innings,
    oversLimit,
    maxStartedOver,
  });

  if (!nextTarget) {
    throw new AppError(
      'No further overs are open for prediction in this match cycle',
      409,
      'PREDICTION_LOCKED'
    );
  }

  if (
    parsedInnings === match.innings &&
    parsedOver <= maxStartedOver
  ) {
    throw new AppError(
      `Predictions for innings ${parsedInnings}, over ${parsedOver} are locked because the over has already begun`,
      409,
      'PREDICTION_LOCKED'
    );
  }

  if (parsedInnings !== nextTarget.innings || parsedOver !== nextTarget.over) {
    throw new AppError(
      `Predictions are only open for the next valid over (innings ${nextTarget.innings}, over ${nextTarget.over})`,
      400,
      'PREDICTION_NOT_OPEN'
    );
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
      status: prediction.status || 'pending',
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
    status: p.status || (p.scored ? 'scored' : 'pending'),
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
      { _id: prediction._id, scored: false, status: { $ne: 'void' } },
      {
        $set: {
          scored: true,
          status: 'scored',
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

/**
 * Marks predictions placed on unplayed overs as `void` when an innings ends early
 * (all out or target chased) so they never stay stuck as `pending`.
 */
export async function voidUnplayedOverPredictions({ matchId, cycle, innings, afterOver }) {
  const result = await Prediction.updateMany(
    {
      matchId,
      cycle,
      innings,
      over: { $gt: afterOver },
      scored: false,
      status: { $ne: 'void' },
    },
    {
      $set: {
        status: 'void',
        scored: false,
        points: 0,
        scoredAt: new Date(),
      },
    }
  );

  const voidedCount = result.modifiedCount || 0;
  if (voidedCount > 0) {
    wsHub.broadcastEvent(matchId, {
      type: 'predictions_voided',
      matchId,
      cycle,
      innings,
      afterOver,
      voidedCount,
    });
    logger.info('prediction.unplayed_voided', {
      matchId,
      cycle,
      innings,
      afterOver,
      voidedCount,
    });
  }

  return { voidedCount };
}
