import { askMatchQuestion } from '../services/askService.js';
import { asyncHandler } from '../utils/errors.js';

export const askMatch = asyncHandler(async (req, res) => {
  const result = await askMatchQuestion({
    matchId: req.params.id,
    question: req.body?.question,
  });
  res.status(200).json(result);
});
