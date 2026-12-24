import { Prediction } from '../models/Prediction.js';

export async function getLeaderboard(matchId) {
  const rows = await Prediction.aggregate([
    { $match: { matchId } },
    {
      $group: {
        _id: '$userId',
        points: { $sum: '$points' },
        predictionsCount: { $sum: 1 },
        scoredCount: { $sum: { $cond: ['$scored', 1, 0] } },
        voidedCount: { $sum: { $cond: [{ $eq: ['$status', 'void'] }, 1, 0] } },
        exactHits: { $sum: { $cond: [{ $eq: ['$points', 10] }, 1, 0] } },
        adjacentHits: { $sum: { $cond: [{ $eq: ['$points', 3] }, 1, 0] } },
        lastScoredAt: { $max: '$scoredAt' },
      },
    },
    {
      $lookup: {
        from: 'users',
        localField: '_id',
        foreignField: '_id',
        as: 'user',
      },
    },
    { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        userId: { $toString: '$_id' },
        name: { $ifNull: ['$user.name', 'Fan'] },
        points: 1,
        predictionsCount: 1,
        scoredCount: 1,
        voidedCount: 1,
        exactHits: 1,
        adjacentHits: 1,
        lastScoredAt: 1,
      },
    },
    { $sort: { points: -1, exactHits: -1, adjacentHits: -1, name: 1 } },
    { $limit: 50 },
  ]);

  return rows.map((entry, idx) => ({
    rank: idx + 1,
    ...entry,
  }));
}
