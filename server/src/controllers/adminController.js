import {
  deleteChatMessageByAdmin,
  getAdminOverview,
  listAllPredictionsForAdmin,
} from '../services/adminService.js';
import { asyncHandler } from '../utils/errors.js';

export const overview = asyncHandler(async (req, res) => {
  const matchId = req.query.matchId || 'demo';
  const data = await getAdminOverview(matchId);
  res.status(200).json(data);
});

export const deleteChat = asyncHandler(async (req, res) => {
  const result = await deleteChatMessageByAdmin(req.params.messageId);
  res.status(200).json(result);
});

export const listPredictions = asyncHandler(async (req, res) => {
  const matchId = req.query.matchId || 'demo';
  const predictions = await listAllPredictionsForAdmin(matchId);
  res.status(200).json({ predictions });
});
