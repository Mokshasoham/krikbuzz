import {
  getBallsSince,
  getMatchById,
  listMatches,
} from '../services/matchService.js';
import { Match } from '../models/Match.js';
import { getLeaderboard } from '../services/leaderboardService.js';
import { simulatorManager } from '../services/simulatorService.js';
import { AppError, asyncHandler } from '../utils/errors.js';

export const getMatches = asyncHandler(async (_req, res) => {
  const matches = await listMatches(
    (id) => simulatorManager.isRunning(id),
    (id) => simulatorManager.getStatus(id)
  );
  res.status(200).json({ matches });
});

export const getMatch = asyncHandler(async (req, res) => {
  const match = await getMatchById(
    req.params.id,
    (id) => simulatorManager.isRunning(id),
    (id) => simulatorManager.getStatus(id)
  );
  res.status(200).json({ match });
});

export const getMatchBalls = asyncHandler(async (req, res) => {
  const balls = await getBallsSince(req.params.id, req.query.since, req.query.tail);
  res.status(200).json({ balls });
});

export const getMatchLeaderboard = asyncHandler(async (req, res) => {
  const leaderboard = await getLeaderboard(req.params.id);
  res.status(200).json({
    matchId: req.params.id,
    leaderboard,
  });
});

export const simulateMatch = asyncHandler(async (req, res) => {
  const matchId = req.params.id;
  const rawAction = req.body?.action;
  const action =
    rawAction === undefined || rawAction === null || rawAction === ''
      ? 'step'
      : String(rawAction).trim().toLowerCase();

  if (!['step', 'start', 'pause', 'resume'].includes(action)) {
    throw new AppError(
      'Invalid action. Must be one of: step, start, pause, resume',
      400,
      'INVALID_ACTION'
    );
  }

  const exists = await Match.exists({ matchId });
  if (!exists) {
    throw new AppError(`Match '${matchId}' not found`, 404, 'MATCH_NOT_FOUND');
  }

  if (action === 'start') {
    const status = await simulatorManager.start(matchId);
    return res.status(200).json({ action, status });
  }
  if (action === 'pause') {
    const status = await simulatorManager.pause(matchId);
    return res.status(200).json({ action, status });
  }
  if (action === 'resume') {
    const status = await simulatorManager.resume(matchId);
    return res.status(200).json({ action, status });
  }

  const ball = await simulatorManager.step(matchId);
  return res.status(201).json({
    action: 'step',
    ball,
    status: simulatorManager.getStatus(matchId),
  });
});
