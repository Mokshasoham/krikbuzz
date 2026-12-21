import { Ball } from '../models/Ball.js';
import { Chat } from '../models/Chat.js';
import { Match } from '../models/Match.js';
import { Prediction } from '../models/Prediction.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/errors.js';
import { wsHub } from '../ws/wsServer.js';
import { isGeminiConfigured } from './geminiService.js';
import { getMatchById } from './matchService.js';
import { simulatorManager } from './simulatorService.js';

export async function getAdminOverview(matchId = 'demo') {
  const [
    matchSnapshot,
    totalUsers,
    fanCount,
    adminCount,
    totalBalls,
    recentBalls,
    totalPredictions,
    scoredPredictions,
    exactPredictions,
    totalChats,
    recentChats,
    users,
  ] = await Promise.all([
    getMatchById(matchId, (id) => simulatorManager.isRunning(id)),
    User.countDocuments(),
    User.countDocuments({ role: 'fan' }),
    User.countDocuments({ role: 'admin' }),
    Ball.countDocuments({ matchId }),
    Ball.find({ matchId }).sort({ seq: -1 }).limit(20).lean(),
    Prediction.countDocuments({ matchId }),
    Prediction.countDocuments({ matchId, scored: true }),
    Prediction.countDocuments({ matchId, scored: true, points: 10 }),
    Chat.countDocuments({ matchId }),
    Chat.find({ matchId }).sort({ createdAt: -1 }).limit(30).lean(),
    User.find().select('name email role createdAt').sort({ createdAt: -1 }).limit(50).lean(),
  ]);

  return {
    simulator: simulatorManager.getStatus(matchId),
    websocket: wsHub.getStats(),
    ai: {
      geminiConfigured: isGeminiConfigured(),
    },
    match: matchSnapshot,
    counts: {
      users: totalUsers,
      fans: fanCount,
      admins: adminCount,
      totalBalls,
      predictions: totalPredictions,
      scoredPredictions,
      pendingPredictions: totalPredictions - scoredPredictions,
      exactPredictions,
      chats: totalChats,
    },
    recentBalls,
    recentChats: recentChats.map((m) => ({
      id: m._id.toString(),
      userId: m.userId.toString(),
      userName: m.userName,
      userRole: m.userRole,
      text: m.text,
      moderationProvider: m.moderationProvider,
      createdAt: m.createdAt,
    })),
    users: users.map((u) => ({
      id: u._id.toString(),
      name: u.name,
      email: u.email,
      role: u.role,
      createdAt: u.createdAt,
    })),
  };
}

export async function deleteChatMessageByAdmin(messageId) {
  const deleted = await Chat.findByIdAndDelete(messageId);
  if (!deleted) {
    throw new AppError('Chat message not found', 404, 'CHAT_NOT_FOUND');
  }
  wsHub.broadcastEvent(deleted.matchId, {
    type: 'chat_deleted',
    matchId: deleted.matchId,
    messageId: deleted._id.toString(),
  });
  return { deleted: true, id: deleted._id.toString() };
}

export async function listAllPredictionsForAdmin(matchId = 'demo') {
  const exists = await Match.exists({ matchId });
  if (!exists) {
    throw new AppError(`Match '${matchId}' not found`, 404, 'MATCH_NOT_FOUND');
  }
  const predictions = await Prediction.find({ matchId })
    .populate('userId', 'name email role')
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  return predictions.map((p) => ({
    id: p._id.toString(),
    userName: p.userId?.name || 'Unknown',
    userEmail: p.userId?.email || '',
    cycle: p.cycle,
    innings: p.innings,
    over: p.over,
    bucket: p.bucket,
    points: p.points,
    scored: p.scored,
    actualRuns: p.actualRuns,
    actualBucket: p.actualBucket,
    createdAt: p.createdAt,
  }));
}
