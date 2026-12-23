import { Ball } from '../models/Ball.js';
import { Chat } from '../models/Chat.js';
import { Match } from '../models/Match.js';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { wsHub } from '../ws/wsServer.js';
import { generateBallCommentary, moderateChatText } from './geminiService.js';

export async function getRecentChatMessages(matchId, limit = 50) {
  const exists = await Match.exists({ matchId });
  if (!exists) {
    throw new AppError(`Match '${matchId}' not found`, 404, 'MATCH_NOT_FOUND');
  }
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
  const messages = await Chat.find({ matchId })
    .sort({ createdAt: -1 })
    .limit(safeLimit)
    .lean();

  return messages.reverse().map((m) => ({
    id: m._id.toString(),
    matchId: m.matchId,
    userId: m.userId.toString(),
    userName: m.userName,
    userRole: m.userRole,
    text: m.text,
    moderationProvider: m.moderationProvider,
    createdAt: m.createdAt,
  }));
}

export async function postChatMessage({ matchId, user, text }) {
  const exists = await Match.exists({ matchId });
  if (!exists) {
    throw new AppError(`Match '${matchId}' not found`, 404, 'MATCH_NOT_FOUND');
  }

  const cleanText = typeof text === 'string' ? text.trim() : '';
  if (!cleanText) {
    throw new AppError('Message text cannot be empty', 400, 'EMPTY_MESSAGE');
  }
  if (cleanText.length > 500) {
    throw new AppError('Message cannot exceed 500 characters', 400, 'MESSAGE_TOO_LONG');
  }

  const moderation = await moderateChatText(cleanText);

  if (moderation.decision === 'error') {
    throw new AppError(
      'AI moderation service is temporarily unavailable. Please try again shortly.',
      503,
      'MODERATION_UNAVAILABLE'
    );
  }

  if (moderation.decision === 'block') {
    logger.info('chat.message_blocked', {
      matchId,
      userId: user.id,
      category: moderation.category,
      provider: moderation.provider,
    });
    throw new AppError(
      moderation.reason || 'Message rejected by moderation policy',
      422,
      'MODERATION_REJECTED',
      {
        category: moderation.category,
        provider: moderation.provider,
      }
    );
  }

  const saved = await Chat.create({
    matchId,
    userId: user._id,
    userName: user.name,
    userRole: user.role,
    text: cleanText,
    moderationProvider: moderation.provider === 'gemini' ? 'gemini' : 'local-fallback',
  });

  const payload = {
    id: saved._id.toString(),
    matchId: saved.matchId,
    userId: saved.userId.toString(),
    userName: saved.userName,
    userRole: saved.userRole,
    text: saved.text,
    moderationProvider: saved.moderationProvider,
    createdAt: saved.createdAt,
  };

  wsHub.broadcastEvent(matchId, {
    type: 'chat',
    matchId,
    message: payload,
  });

  return payload;
}

/**
 * Asynchronous commentary pipeline hook invoked by simulatorService strictly
 * AFTER the ball is stored and broadcast.
 */
export async function processAsyncBallCommentary(ballDoc) {
  try {
    const { commentary, source } = await generateBallCommentary(ballDoc);

    await Ball.updateOne(
      { _id: ballDoc._id },
      {
        $set: {
          commentary,
          commentarySource: source === 'gemini' ? 'gemini' : 'grounded-fallback',
          commentaryStatus: 'generated',
        },
      }
    );

    wsHub.broadcastEvent(ballDoc.matchId, {
      type: 'commentary',
      matchId: ballDoc.matchId,
      seq: ballDoc.seq,
      innings: ballDoc.innings,
      over: ballDoc.over,
      ball: ballDoc.ball,
      commentary,
      source,
    });
  } catch (err) {
    logger.error('ai.commentary_persistence_failed', {
      matchId: ballDoc.matchId,
      seq: ballDoc.seq,
      message: err.message,
    });
    await Ball.updateOne(
      { _id: ballDoc._id },
      { $set: { commentaryStatus: 'failed' } }
    ).catch(() => {});
  }
}
