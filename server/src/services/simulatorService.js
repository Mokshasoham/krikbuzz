import { DEMO_MAX_WICKETS } from '../config/teams.js';
import { env } from '../config/env.js';
import { Ball } from '../models/Ball.js';
import { Counter } from '../models/Counter.js';
import { Match } from '../models/Match.js';
import {
  calculateRunRate,
  computeStrikeRotation,
  formatBallBadge,
  formatOvers,
} from '../utils/cricket.js';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { wsHub } from '../ws/wsServer.js';
import { ensureDemoMatch } from './matchService.js';
import {
  scoreOverPredictions,
  voidUnplayedOverPredictions,
} from './predictionService.js';

function weightedPick(options) {
  const totalWeight = options.reduce((sum, item) => sum + item.weight, 0);
  let r = Math.random() * totalWeight;
  for (const item of options) {
    r -= item.weight;
    if (r <= 0) return item;
  }
  return options[0];
}

function generateDeliveryOutcome({ legalBallsInMatch, wickets, isChasing, requiredRunRate }) {
  const isPowerplay = legalBallsInMatch < 36;
  const isDeathOvers = legalBallsInMatch >= 96;
  const aggressiveBoost =
    isDeathOvers || (isChasing && requiredRunRate > 10) ? 1.35 : isPowerplay ? 1.15 : 1.0;
  const wicketFactor = wickets >= 7 ? 0.85 : isDeathOvers ? 1.25 : 1.0;

  const pick = weightedPick([
    { type: 'dot', weight: Math.round(28 / aggressiveBoost) },
    { type: 'single', weight: 32 },
    { type: 'double', weight: 10 },
    { type: 'triple', weight: 2 },
    { type: 'four', weight: Math.round(13 * aggressiveBoost) },
    { type: 'six', weight: Math.round(6 * aggressiveBoost) },
    { type: 'wicket', weight: Math.round(5.5 * wicketFactor) },
    { type: 'wide', weight: 4 },
    { type: 'no-ball', weight: 2 },
    { type: 'bye', weight: 1 },
    { type: 'leg-bye', weight: 2 },
  ]);

  const wicketTypes = [
    { type: 'caught', weight: 52 },
    { type: 'bowled', weight: 20 },
    { type: 'lbw', weight: 14 },
    { type: 'run-out', weight: 8 },
    { type: 'stumped', weight: 6 },
  ];

  switch (pick.type) {
    case 'dot':
      return { runs: 0, extras: 0, extraType: null, isLegal: true, wicket: false, wicketType: null };
    case 'single':
      return { runs: 1, extras: 0, extraType: null, isLegal: true, wicket: false, wicketType: null };
    case 'double':
      return { runs: 2, extras: 0, extraType: null, isLegal: true, wicket: false, wicketType: null };
    case 'triple':
      return { runs: 3, extras: 0, extraType: null, isLegal: true, wicket: false, wicketType: null };
    case 'four':
      return { runs: 4, extras: 0, extraType: null, isLegal: true, wicket: false, wicketType: null };
    case 'six':
      return { runs: 6, extras: 0, extraType: null, isLegal: true, wicket: false, wicketType: null };
    case 'wicket':
      return {
        runs: 0,
        extras: 0,
        extraType: null,
        isLegal: true,
        wicket: true,
        wicketType: weightedPick(wicketTypes).type,
      };
    case 'wide': {
      const bonus = Math.random() < 0.12 ? 1 : 0;
      return {
        runs: 0,
        extras: 1 + bonus,
        extraType: 'wide',
        isLegal: false,
        wicket: false,
        wicketType: null,
      };
    }
    case 'no-ball': {
      const batRuns = weightedPick([
        { val: 0, weight: 40 },
        { val: 1, weight: 30 },
        { val: 2, weight: 8 },
        { val: 4, weight: 15 },
        { val: 6, weight: 7 },
      ]).val;
      return {
        runs: batRuns,
        extras: 1,
        extraType: 'no-ball',
        isLegal: false,
        wicket: false,
        wicketType: null,
      };
    }
    case 'bye': {
      const byeRuns = Math.random() < 0.25 ? 2 : 1;
      return {
        runs: 0,
        extras: byeRuns,
        extraType: 'bye',
        isLegal: true,
        wicket: false,
        wicketType: null,
      };
    }
    case 'leg-bye': {
      const lbRuns = Math.random() < 0.2 ? 4 : 1;
      return {
        runs: 0,
        extras: lbRuns,
        extraType: 'leg-bye',
        isLegal: true,
        wicket: false,
        wicketType: null,
      };
    }
    default:
      return { runs: 0, extras: 0, extraType: null, isLegal: true, wicket: false, wicketType: null };
  }
}

class MatchSimulatorManager {
  constructor() {
    this.timers = new Map(); // matchId -> Interval ID
    this.cooldownTimers = new Map(); // matchId -> Timeout ID for demo cycle reset
    this.locks = new Map(); // matchId -> Promise chain (strict serialization)
    this.commentaryHook = null;
    this.intervalMs = env.simulatorIntervalMs;
  }

  /**
   * Registers an async commentary generator invoked strictly AFTER the ball is
   * persisted and broadcast so AI latency never delays real-time delivery.
   */
  setCommentaryHook(fn) {
    this.commentaryHook = fn;
  }

  isRunning(matchId = env.demoMatchId) {
    return this.timers.has(matchId);
  }

  getStatus(matchId = env.demoMatchId) {
    return {
      matchId,
      running: this.timers.has(matchId),
      intervalMs: this.intervalMs,
      coolingDown: this.cooldownTimers.has(matchId),
    };
  }

  runExclusive(matchId, task) {
    const previous = this.locks.get(matchId) || Promise.resolve();
    const next = previous
      .catch(() => {})
      .then(task)
      .finally(() => {
        if (this.locks.get(matchId) === next) {
          this.locks.delete(matchId);
        }
      });
    this.locks.set(matchId, next);
    return next;
  }

  async start(matchId = env.demoMatchId, { intervalMs = env.simulatorIntervalMs } = {}) {
    await ensureDemoMatch(matchId);
    await Match.updateOne({ matchId }, { $set: { 'state.paused': false } });

    this.intervalMs = Math.min(Math.max(intervalMs, 100), 3000);

    // Guarantee single simulator instance per matchId.
    if (this.timers.has(matchId)) {
      logger.debug('simulator.already_running', { matchId });
      return this.getStatus(matchId);
    }

    const timer = setInterval(() => {
      this.tick(matchId).catch((err) => {
        logger.error('simulator.tick_failed', { matchId, message: err.message });
      });
    }, this.intervalMs);

    this.timers.set(matchId, timer);
    logger.info('simulator.started', { matchId, intervalMs: this.intervalMs });

    wsHub.broadcastEvent(matchId, {
      type: 'match_status',
      matchId,
      simulatorRunning: true,
      paused: false,
    });

    return this.getStatus(matchId);
  }

  async pause(matchId = env.demoMatchId) {
    const timer = this.timers.get(matchId);
    if (timer) {
      clearInterval(timer);
      this.timers.delete(matchId);
    }
    const cd = this.cooldownTimers.get(matchId);
    if (cd) {
      clearTimeout(cd);
      this.cooldownTimers.delete(matchId);
    }
    await Match.updateOne({ matchId }, { $set: { 'state.paused': true } });
    logger.info('simulator.paused', { matchId });

    wsHub.broadcastEvent(matchId, {
      type: 'match_status',
      matchId,
      simulatorRunning: false,
      paused: true,
    });

    return this.getStatus(matchId);
  }

  async resume(matchId = env.demoMatchId) {
    return this.start(matchId, { intervalMs: this.intervalMs });
  }

  stopAll() {
    for (const timer of this.timers.values()) {
      clearInterval(timer);
    }
    this.timers.clear();
    for (const cd of this.cooldownTimers.values()) {
      clearTimeout(cd);
    }
    this.cooldownTimers.clear();
    logger.info('simulator.stopped_all');
  }

  async tick(matchId) {
    return this.runExclusive(matchId, async () => {
      const match = await Match.findOne({ matchId });
      if (!match || match.state?.paused) return null;

      if (match.status === 'completed') {
        const completedAt = match.state?.completedAt
          ? new Date(match.state.completedAt).getTime()
          : 0;
        if (Date.now() - completedAt >= env.demoCycleCooldownMs) {
          await this.startNextDemoCycle(match);
        }
        return null;
      }

      return this.generateNextBallLocked(match);
    });
  }

  async step(matchId = env.demoMatchId) {
    return this.runExclusive(matchId, async () => {
      const match = await Match.findOne({ matchId });
      if (!match) {
        throw new AppError(`Match '${matchId}' not found`, 404, 'MATCH_NOT_FOUND');
      }
      if (match.status === 'completed') {
        await this.startNextDemoCycle(match);
      }
      return this.generateNextBallLocked(match);
    });
  }

  /**
   * Starts a fresh match cycle for continuous demo operation WITHOUT resetting
   * Counter.lastSeq — ensuring `since=<seq>` replay remains strictly monotonic forever.
   */
  async startNextDemoCycle(match) {
    const nextCycle = (match.cycle || 1) + 1;
    match.cycle = nextCycle;
    match.innings = 1;
    match.status = 'live';
    match.target = null;
    match.result = null;
    match.state = {
      runs: 0,
      wickets: 0,
      extras: 0,
      completedOvers: 0,
      legalBallsInOver: 0,
      strikerIdx: 0,
      nonStrikerIdx: 1,
      nextBatterIdx: 2,
      bowlerIdx: 0,
      lastBowlerIdx: -1,
      innings1Runs: 0,
      innings1Wickets: 0,
      innings1Overs: '0.0',
      innings2Runs: 0,
      innings2Wickets: 0,
      innings2Overs: '0.0',
      paused: Boolean(match.state?.paused),
      completedAt: null,
    };
    await match.save();

    logger.info('simulator.new_cycle_started', {
      matchId: match.matchId,
      cycle: nextCycle,
      lastSeq: match.lastSeq,
    });

    wsHub.broadcastEvent(match.matchId, {
      type: 'match_status',
      matchId: match.matchId,
      cycle: nextCycle,
      status: 'live',
      innings: 1,
      target: null,
      result: null,
    });
  }

  async generateNextBallLocked(match) {
    const matchId = match.matchId;
    const cycle = match.cycle || 1;
    const currentInnings = match.innings;
    const oversLimit = match.oversPerInnings || 20;

    const battingTeam = currentInnings === 1 ? match.teams.teamA : match.teams.teamB;
    const bowlingTeam = currentInnings === 1 ? match.teams.teamB : match.teams.teamA;

    const st = match.state;
    const legalBallsBefore = st.completedOvers * 6 + st.legalBallsInOver;
    const isChasing = currentInnings === 2 && match.target !== null;
    const remainingRunsBefore = isChasing ? Math.max(match.target - st.runs, 0) : 0;
    const remainingBallsBefore = Math.max(oversLimit * 6 - legalBallsBefore, 1);
    const reqRRBefore = isChasing
      ? calculateRunRate(remainingRunsBefore, remainingBallsBefore)
      : 0;

    const outcome = generateDeliveryOutcome({
      legalBallsInMatch: legalBallsBefore,
      wickets: st.wickets,
      isChasing,
      requiredRunRate: reqRRBefore,
    });

    const overNumber = st.completedOvers + 1;
    const ballInOver = st.legalBallsInOver + 1;
    const batter = battingTeam.batters[st.strikerIdx % battingTeam.batters.length];
    const nonStriker = battingTeam.batters[st.nonStrikerIdx % battingTeam.batters.length];
    const bowler = bowlingTeam.bowlers[st.bowlerIdx % bowlingTeam.bowlers.length];
    const dismissedPlayer = outcome.wicket ? batter : null;
    const totalRuns = outcome.runs + outcome.extras;

    // 1. Apply score updates to in-memory state draft for scoreboard snapshot
    st.runs += totalRuns;
    st.extras += outcome.extras;
    if (outcome.wicket) {
      st.wickets += 1;
    }
    if (outcome.isLegal) {
      st.legalBallsInOver += 1;
    }

    const overJustCompleted = outcome.isLegal && st.legalBallsInOver === 6;
    if (overJustCompleted) {
      st.completedOvers += 1;
      st.legalBallsInOver = 0;
    }

    const totalLegalAfter = st.completedOvers * 6 + st.legalBallsInOver;
    const oversStr = formatOvers(st.completedOvers, st.legalBallsInOver);
    const runRate = calculateRunRate(st.runs, totalLegalAfter);

    if (currentInnings === 1) {
      st.innings1Runs = st.runs;
      st.innings1Wickets = st.wickets;
      st.innings1Overs = oversStr;
    } else {
      st.innings2Runs = st.runs;
      st.innings2Wickets = st.wickets;
      st.innings2Overs = oversStr;
    }

    // Rotate strike and handle wickets / next bowler using exact cricket laws
    const rotation = computeStrikeRotation({
      outcome,
      strikerIdx: st.strikerIdx,
      nonStrikerIdx: st.nonStrikerIdx,
      nextBatterIdx: st.nextBatterIdx,
      squadLength: battingTeam.batters.length,
      overJustCompleted,
    });
    st.strikerIdx = rotation.strikerIdx;
    st.nonStrikerIdx = rotation.nonStrikerIdx;
    st.nextBatterIdx = rotation.nextBatterIdx;

    if (overJustCompleted) {
      st.lastBowlerIdx = st.bowlerIdx;
      st.bowlerIdx = (st.bowlerIdx + 1) % bowlingTeam.bowlers.length;
    }

    // Check innings / match completion
    let transition = null;
    const inningsAllOut = st.wickets >= DEMO_MAX_WICKETS;
    const inningsOversDone = st.completedOvers >= oversLimit;
    const targetChased = isChasing && st.runs >= match.target;

    if (currentInnings === 1 && (inningsAllOut || inningsOversDone)) {
      transition = 'to_innings_2';
    } else if (currentInnings === 2 && (targetChased || inningsAllOut || inningsOversDone)) {
      transition = 'match_completed';
    }

    const remainingRunsAfter =
      currentInnings === 2 && match.target !== null ? Math.max(match.target - st.runs, 0) : null;
    const remainingBallsAfter = Math.max(oversLimit * 6 - totalLegalAfter, 0);
    const requiredRunRateAfter =
      remainingRunsAfter !== null && remainingRunsAfter > 0 && remainingBallsAfter > 0
        ? calculateRunRate(remainingRunsAfter, remainingBallsAfter)
        : 0;

    // Fetch previous 5 badges in this cycle for the lightweight lastSix strip
    const prevFive = await Ball.find({ matchId, cycle })
      .sort({ seq: -1 })
      .limit(5)
      .lean();
    const lastSix = prevFive
      .reverse()
      .map((b) => ({
        seq: b.seq,
        badge: formatBallBadge(b),
        wicket: b.wicket,
        runs: b.runs,
        extras: b.extras,
        extraType: b.extraType,
      }));

    // 2. Atomic MongoDB counter increments sequence monotonically
    const counter = await Counter.findOneAndUpdate(
      { matchId },
      { $inc: { lastSeq: 1 } },
      { new: true, upsert: true }
    );
    const seq = counter.lastSeq;

    lastSix.push({
      seq,
      badge: formatBallBadge({
        wicket: outcome.wicket,
        extraType: outcome.extraType,
        extras: outcome.extras,
        runs: outcome.runs,
      }),
      wicket: outcome.wicket,
      runs: outcome.runs,
      extras: outcome.extras,
      extraType: outcome.extraType,
    });

    // Count boundaries in the active cycle so live WS scoreboard updates match REST
    const [priorFours, priorSixes] = await Promise.all([
      Ball.countDocuments({ matchId, cycle, runs: 4 }),
      Ball.countDocuments({ matchId, cycle, runs: 6 }),
    ]);
    const boundaries = {
      fours: priorFours + (outcome.runs === 4 ? 1 : 0),
      sixes: priorSixes + (outcome.runs === 6 ? 1 : 0),
    };

    const scoreboard = {
      innings: currentInnings,
      cycle,
      status: transition === 'match_completed' ? 'completed' : 'live',
      battingTeam: battingTeam.name,
      battingShortName: battingTeam.shortName,
      bowlingTeam: bowlingTeam.name,
      bowlingShortName: bowlingTeam.shortName,
      runs: st.runs,
      wickets: st.wickets,
      extras: st.extras,
      completedOvers: st.completedOvers,
      legalBallsInOver: st.legalBallsInOver,
      overs: oversStr,
      runRate,
      target: match.target,
      remainingRuns: remainingRunsAfter,
      remainingBalls: remainingBallsAfter,
      requiredRunRate: requiredRunRateAfter,
      boundaries,
      lastSix,
    };

    // 3. CRITICAL: Persist delivery to MongoDB BEFORE broadcasting over WebSocket.
    const ballDoc = await Ball.create({
      matchId,
      seq,
      cycle,
      innings: currentInnings,
      over: overNumber,
      ball: ballInOver,
      runs: outcome.runs,
      extras: outcome.extras,
      totalRuns,
      extraType: outcome.extraType,
      isLegal: outcome.isLegal,
      wicket: outcome.wicket,
      wicketType: outcome.wicketType,
      batter,
      nonStriker,
      bowler,
      dismissedPlayer,
      commentary: null,
      commentaryStatus: 'pending',
      scoreboard,
    });

    // Advance match state (and handle innings transition / match completion)
    match.lastSeq = seq;
    if (transition === 'to_innings_2') {
      match.target = st.runs + 1;
      match.innings = 2;
      match.status = 'live';
      st.runs = 0;
      st.wickets = 0;
      st.extras = 0;
      st.completedOvers = 0;
      st.legalBallsInOver = 0;
      st.strikerIdx = 0;
      st.nonStrikerIdx = 1;
      st.nextBatterIdx = 2;
      st.bowlerIdx = 0;
      st.lastBowlerIdx = -1;
      logger.info('simulator.innings_transition', {
        matchId,
        cycle,
        target: match.target,
      });
    } else if (transition === 'match_completed') {
      match.status = 'completed';
      st.completedAt = new Date();
      if (st.runs >= match.target) {
        const wicketsLeft = DEMO_MAX_WICKETS - st.wickets;
        match.result = `${match.teams.teamB.name} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? '' : 's'}`;
      } else if (st.runs === match.target - 1) {
        match.result = 'Match tied';
      } else {
        const margin = match.target - 1 - st.runs;
        match.result = `${match.teams.teamA.name} won by ${margin} run${margin === 1 ? '' : 's'}`;
      }
      logger.info('simulator.match_completed', {
        matchId,
        cycle,
        result: match.result,
      });
    }

    await match.save();

    // 4. Broadcast persisted ball immediately (zero wait on AI commentary).
    wsHub.broadcastBall(matchId, ballDoc.toObject());

    if (transition === 'to_innings_2') {
      wsHub.broadcastEvent(matchId, {
        type: 'match_status',
        matchId,
        cycle,
        status: 'live',
        innings: 2,
        target: match.target,
        message: `Innings break complete — ${match.teams.teamB.name} need ${match.target} runs to win`,
      });
    } else if (transition === 'match_completed') {
      wsHub.broadcastEvent(matchId, {
        type: 'match_status',
        matchId,
        cycle,
        status: 'completed',
        innings: 2,
        target: match.target,
        result: match.result,
      });
    }

    // 5. Trigger prediction scoring asynchronously when an over completes (or innings ends).
    if (overJustCompleted || transition !== null) {
      scoreOverPredictions({
        matchId,
        cycle,
        innings: currentInnings,
        over: overNumber,
      }).catch((err) => {
        logger.error('prediction.scoring_failed', {
          matchId,
          cycle,
          innings: currentInnings,
          over: overNumber,
          message: err.message,
        });
      });
    }

    // Void any pending predictions on unplayed overs when an innings finishes early.
    if (transition !== null && overNumber < oversLimit) {
      voidUnplayedOverPredictions({
        matchId,
        cycle,
        innings: currentInnings,
        afterOver: overNumber,
      }).catch((err) => {
        logger.error('prediction.void_failed', {
          matchId,
          cycle,
          innings: currentInnings,
          afterOver: overNumber,
          message: err.message,
        });
      });
    }

    // 6. Trigger async AI commentary generation (non-blocking, retries inside hook).
    if (this.commentaryHook) {
      Promise.resolve(this.commentaryHook(ballDoc.toObject())).catch((err) => {
        logger.warn('ai.commentary_hook_failed', {
          matchId,
          seq,
          message: err.message,
        });
      });
    }

    return ballDoc.toObject();
  }
}

export const simulatorManager = new MatchSimulatorManager();
