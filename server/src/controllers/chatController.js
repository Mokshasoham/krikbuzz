import {
  getRecentChatMessages,
  postChatMessage,
  toggleChatReaction,
} from '../services/chatService.js';
import { asyncHandler } from '../utils/errors.js';

export const getChat = asyncHandler(async (req, res) => {
  const messages = await getRecentChatMessages(req.params.id, req.query.limit);
  res.status(200).json({ messages });
});

export const sendChat = asyncHandler(async (req, res) => {
  const message = await postChatMessage({
    matchId: req.params.id,
    user: req.user,
    text: req.body?.text,
  });
  res.status(201).json({ message });
});

export const reactToChat = asyncHandler(async (req, res) => {
  const result = await toggleChatReaction({
    matchId: req.params.id,
    messageId: req.params.messageId,
    user: req.user,
    emoji: req.body?.emoji,
  });
  res.status(200).json(result);
});
