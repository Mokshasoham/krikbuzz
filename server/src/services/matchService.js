import {
  DEMO_OVERS_PER_INNINGS,
  DEMO_TEAMS,
  DEMO_VENUE,
  LIVE_SIMULATED_MATCHES,
  getLiveMatchConfig,
} from '../config/teams.js';
import { Ball } from '../models/Ball.js';
import { Counter } from '../models/Counter.js';
import { Match } from '../models/Match.js';
import { computeMatchStatsFromBalls } from '../utils/cricket.js';
import { AppError } from '../utils/errors.js';

export async function ensureDemoMatch(matchId = 'demo') {
  let match = await Match.findOne({ matchId });
  if (!match) {
    const preset = getLiveMatchConfig(matchId);
    match = await Match.create({
      matchId,
      title: preset?.title || `${DEMO_TEAMS.teamA.name} vs ${DEMO_TEAMS.teamB.name}`,
      venue: preset?.venue || DEMO_VENUE,
      format: preset?.format || 'T20',
      oversPerInnings: preset?.oversPerInnings || DEMO_OVERS_PER_INNINGS,
      teams: preset?.teams || DEMO_TEAMS,
      status: 'live',
      cycle: 1,
      innings: 1,
      target: null,
      result: null,
      lastSeq: 0,
    });
  }

  await Counter.findOneAndUpdate(
    { matchId },
    { $setOnInsert: { lastSeq: match.lastSeq || 0 } },
    { upsert: true, new: true }
  );

  return match;
}

export async function ensureAllLiveMatches() {
  const results = [];
  for (const cfg of LIVE_SIMULATED_MATCHES) {
    results.push(await ensureDemoMatch(cfg.matchId));
  }
  return results;
}

export async function buildMatchSnapshot(matchDoc, { includeScorecards = true } = {}) {
  const match = matchDoc.toObject ? matchDoc.toObject() : matchDoc;
  const balls = await Ball.find({ matchId: match.matchId, cycle: match.cycle || 1 })
    .sort({ seq: 1 })
    .lean();

  const stats = computeMatchStatsFromBalls(balls, match);
  const lastBall = balls.length > 0 ? balls[balls.length - 1] : null;

  const base = {
    id: match.matchId,
    matchId: match.matchId,
    title: match.title,
    venue: match.venue,
    format: match.format,
    oversPerInnings: match.oversPerInnings,
    teams: {
      teamA: {
        name: match.teams.teamA.name,
        shortName: match.teams.teamA.shortName,
        color: match.teams.teamA.color,
      },
      teamB: {
        name: match.teams.teamB.name,
        shortName: match.teams.teamB.shortName,
        color: match.teams.teamB.color,
      },
    },
    status: match.status,
    cycle: match.cycle || 1,
    innings: match.innings,
    target: stats.target,
    result: match.result,
    lastSeq: match.lastSeq || (lastBall ? lastBall.seq : 0),
    paused: Boolean(match.state?.paused),
    scoreboard: {
      innings: stats.innings,
      cycle: stats.cycle,
      status: stats.status,
      battingTeam: stats.battingTeam,
      battingShortName: stats.battingShortName,
      bowlingTeam: stats.bowlingTeam,
      bowlingShortName: stats.bowlingShortName,
      runs: stats.runs,
      wickets: stats.wickets,
      extras: stats.extras,
      completedOvers: stats.completedOvers,
      legalBallsInOver: stats.legalBallsInOver,
      overs: stats.overs,
      runRate: stats.runRate,
      target: stats.target,
      remainingRuns: stats.remainingRuns,
      remainingBalls: stats.remainingBalls,
      requiredRunRate: stats.requiredRunRate,
      lastSix: stats.lastSix,
      maxStartedOver: stats.maxStartedOver,
      currentOverCompleted: stats.currentOverCompleted,
      nextPredictableOver: stats.nextPredictableOver,
      nextPredictionTarget: stats.nextPredictionTarget,
      totalCycleRuns: stats.totalCycleRuns,
      totalCycleLegalBalls: stats.totalCycleLegalBalls,
      matchRunRate: stats.matchRunRate,
      totalDeliveries: stats.totalDeliveries,
      boundaries: stats.boundaries,
    },
    topScorer: stats.topScorer,
    topBowler: stats.topBowler,
    inningsSummary: {
      1: {
        battingTeam: stats.inningsSummary[1].battingTeam,
        battingShortName: stats.inningsSummary[1].battingShortName,
        runs: stats.inningsSummary[1].runs,
        wickets: stats.inningsSummary[1].wickets,
        overs: stats.inningsSummary[1].overs,
        runRate: stats.inningsSummary[1].runRate,
        extras: stats.inningsSummary[1].extras,
        overSummary: stats.inningsSummary[1].overSummary,
      },
      2: {
        battingTeam: stats.inningsSummary[2].battingTeam,
        battingShortName: stats.inningsSummary[2].battingShortName,
        runs: stats.inningsSummary[2].runs,
        wickets: stats.inningsSummary[2].wickets,
        overs: stats.inningsSummary[2].overs,
        runRate: stats.inningsSummary[2].runRate,
        extras: stats.inningsSummary[2].extras,
        overSummary: stats.inningsSummary[2].overSummary,
      },
    },
    updatedAt: match.updatedAt,
  };

  if (includeScorecards) {
    base.scorecards = {
      1: {
        batting: stats.inningsSummary[1].batting,
        bowling: stats.inningsSummary[1].bowling,
      },
      2: {
        batting: stats.inningsSummary[2].batting,
        bowling: stats.inningsSummary[2].bowling,
      },
    };
  }

  return base;
}

export async function listMatches(isSimulatorRunningFn, getSimulatorStatusFn) {
  const matches = await Match.find().sort({ matchId: 1 });
  const snapshots = await Promise.all(
    matches.map(async (match) => {
      const snap = await buildMatchSnapshot(match, { includeScorecards: true });
      snap.simulatorRunning = isSimulatorRunningFn ? isSimulatorRunningFn(match.matchId) : false;
      if (getSimulatorStatusFn) {
        snap.simulator = getSimulatorStatusFn(match.matchId);
      }
      return snap;
    })
  );
  return snapshots;
}

export async function getMatchById(matchId, isSimulatorRunningFn, getSimulatorStatusFn) {
  const match = await Match.findOne({ matchId });
  if (!match) {
    throw new AppError(`Match '${matchId}' not found`, 404, 'MATCH_NOT_FOUND');
  }
  const snap = await buildMatchSnapshot(match, { includeScorecards: true });
  snap.simulatorRunning = isSimulatorRunningFn ? isSimulatorRunningFn(match.matchId) : false;
  if (getSimulatorStatusFn) {
    snap.simulator = getSimulatorStatusFn(match.matchId);
  }
  return snap;
}

export async function getBallsSince(matchId, rawSince = '0', rawTail = null) {
  const matchExists = await Match.exists({ matchId });
  if (!matchExists) {
    throw new AppError(`Match '${matchId}' not found`, 404, 'MATCH_NOT_FOUND');
  }

  let since = 0;
  if (rawSince !== undefined && rawSince !== null && rawSince !== '') {
    if (!/^\d+$/.test(String(rawSince))) {
      throw new AppError('Query parameter `since` must be a non-negative integer', 400, 'INVALID_SINCE');
    }
    since = Number.parseInt(String(rawSince), 10);
  }

  // Optional `tail` parameter lets UI hydration fetch only the latest N balls
  // while keeping `?since=<seq>` (without `tail`) 100% contract-compliant.
  if (rawTail !== undefined && rawTail !== null && rawTail !== '') {
    if (!/^\d+$/.test(String(rawTail))) {
      throw new AppError('Query parameter `tail` must be a positive integer', 400, 'INVALID_TAIL');
    }
    const tail = Math.min(Math.max(Number.parseInt(String(rawTail), 10), 1), 500);
    const newest = await Ball.find({
      matchId,
      seq: { $gt: since },
    })
      .sort({ seq: -1 })
      .limit(tail)
      .lean();
    return newest.reverse();
  }

  const balls = await Ball.find({
    matchId,
    seq: { $gt: since },
  })
    .sort({ seq: 1 })
    .lean();

  return balls;
}
