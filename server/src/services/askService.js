import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { computeMatchStatsFromBalls, formatBallBadge } from '../utils/cricket.js';
import { AppError } from '../utils/errors.js';
import { generateGroundedAnswer } from './geminiService.js';

export async function askMatchQuestion({ matchId, question }) {
  const cleanQuestion = typeof question === 'string' ? question.trim() : '';
  if (!cleanQuestion) {
    throw new AppError('question is required and must be a non-empty string', 400, 'EMPTY_QUESTION');
  }
  if (cleanQuestion.length > 400) {
    throw new AppError('question cannot exceed 400 characters', 400, 'QUESTION_TOO_LONG');
  }

  const match = await Match.findOne({ matchId }).lean();
  if (!match) {
    throw new AppError(`Match '${matchId}' not found`, 404, 'MATCH_NOT_FOUND');
  }

  const balls = await Ball.find({ matchId, cycle: match.cycle || 1 })
    .sort({ seq: 1 })
    .lean();

  const stats = computeMatchStatsFromBalls(balls, match);

  // Verified facts computed strictly in backend code from MongoDB records
  const groundedFacts = {
    matchId: match.matchId,
    matchTitle: match.title,
    venue: match.venue,
    cycle: match.cycle || 1,
    status: match.status,
    innings: stats.innings,
    target: stats.target,
    result: match.result,
    totalDeliveries: stats.totalDeliveries,
    totalCycleRuns: stats.totalCycleRuns,
    totalCycleLegalBalls: stats.totalCycleLegalBalls,
    matchRunRate: stats.matchRunRate,
    currentScore: {
      battingTeam: stats.battingTeam,
      battingShortName: stats.battingShortName,
      bowlingTeam: stats.bowlingTeam,
      runs: stats.runs,
      wickets: stats.wickets,
      extras: stats.extras,
      overs: stats.overs,
      runRate: stats.runRate,
      remainingRuns: stats.remainingRuns,
      remainingBalls: stats.remainingBalls,
      requiredRunRate: stats.requiredRunRate,
    },
    innings1: {
      battingTeam: stats.inningsSummary[1].battingTeam,
      runs: stats.inningsSummary[1].runs,
      wickets: stats.inningsSummary[1].wickets,
      overs: stats.inningsSummary[1].overs,
      runRate: stats.inningsSummary[1].runRate,
      extras: stats.inningsSummary[1].extras,
    },
    innings2: {
      battingTeam: stats.inningsSummary[2].battingTeam,
      runs: stats.inningsSummary[2].runs,
      wickets: stats.inningsSummary[2].wickets,
      overs: stats.inningsSummary[2].overs,
      runRate: stats.inningsSummary[2].runRate,
      extras: stats.inningsSummary[2].extras,
    },
    topScorer: stats.topScorer,
    topBatters: stats.allBatters.slice(0, 6),
    topBowler: stats.topBowler,
    topBowlers: stats.allBowlers.slice(0, 6),
    boundaries: stats.boundaries,
    lastSixDeliveries: balls.slice(-6).map((b) => ({
      seq: b.seq,
      innings: b.innings,
      over: `${b.over - 1}.${b.ball}`,
      batter: b.batter,
      bowler: b.bowler,
      outcome: formatBallBadge(b),
      totalRuns: b.runs + b.extras,
    })),
  };

  const result = await generateGroundedAnswer({
    question: cleanQuestion,
    groundedFacts,
  });

  return {
    question: cleanQuestion,
    answer: result.answer,
    refused: result.refused,
    source: result.source,
    groundedFacts: {
      cycle: groundedFacts.cycle,
      totalDeliveries: groundedFacts.totalDeliveries,
      matchRunRate: groundedFacts.matchRunRate,
      currentScore: groundedFacts.currentScore,
      topScorer: groundedFacts.topScorer,
      topBowler: groundedFacts.topBowler,
      boundaries: groundedFacts.boundaries,
    },
  };
}
