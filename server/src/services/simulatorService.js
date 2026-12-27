import crypto from 'node:crypto';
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

  let outcome;
  switch (pick.type) {
    case 'dot':
      outcome = { runs: 0, extras: 0, extraType: null, isLegal: true, wicket: false, wicketType: null };
      break;
    case 'single':
      outcome = { runs: 1, extras: 0, extraType: null, isLegal: true, wicket: false, wicketType: null };
      break;
    case 'double':
      outcome = { runs: 2, extras: 0, extraType: null, isLegal: true, wicket: false, wicketType: null };
      break;
    case 'triple':
      outcome = { runs: 3, extras: 0, extraType: null, isLegal: true, wicket: false, wicketType: null };
      break;
    case 'four':
      outcome = { runs: 4, extras: 0, extraType: null, isLegal: true, wicket: false, wicketType: null };
      break;
    case 'six':
      outcome = { runs: 6, extras: 0, extraType: null, isLegal: true, wicket: false, wicketType: null };
      break;
    case 'wicket':
      outcome = {
        runs: 0,
        extras: 0,
        extraType: null,
        isLegal: true,
        wicket: true,
        wicketType: weightedPick(wicketTypes).type,
      };
      break;
    case 'wide': {
      const bonus = Math.random() < 0.12 ? 1 : 0;
      outcome = {
        runs: 0,
        extras: 1 + bonus,
        extraType: 'wide',
        isLegal: false,
        wicket: false,
        wicketType: null,
      };
      break;
    }
    case 'no-ball': {
      const batRuns = weightedPick([
        { val: 0, weight: 40 },
        { val: 1, weight: 30 },
        { val: 2, weight: 8 },
        { val: 4, weight: 15 },
        { val: 6, weight: 7 },
      ]).val;
      outcome = {
        runs: batRuns,
        extras: 1,
        extraType: 'no-ball',
        isLegal: false,
        wicket: false,
        wicketType: null,
      };
      break;
    }
    case 'bye': {
      const byeRuns = Math.random() < 0.25 ? 2 : 1;
      outcome = {
        runs: 0,
        extras: byeRuns,
        extraType: 'bye',
        isLegal: true,
        wicket: false,
        wicketType: null,
      };
      break;
    }
    case 'leg-bye': {
      const lbRuns = Math.random() < 0.2 ? 4 : 1;
      outcome = {
        runs: 0,
        extras: lbRuns,
        extraType: 'leg-bye',
        isLegal: true,
        wicket: false,
        wicketType: null,
      };
      break;
    }
    default:
      outcome = { runs: 0, extras: 0, extraType: null, isLegal: true, wicket: false, wicketType: null };
      break;
  }

  // Assign authentic aerial/catching field events persisted with the ball
  let fieldEvent = null;
  if (outcome.wicket && outcome.wicketType === 'caught') {
    fieldEvent = 'catch';
  } else if (!outcome.wicket && (outcome.extraType === null || outcome.extraType === 'no-ball')) {
    const r = Math.random();
    if (outcome.runs === 6) {
      if (r < 0.35) fieldEvent = 'in_the_air';
    } else if (outcome.runs === 4) {
      if (r < 0.2) fieldEvent = 'in_the_air';
    } else if (r < 0.08) {
      fieldEvent = 'catch_drop';
    } else if (r < 0.22) {
      fieldEvent = 'in_the_air';
    }
  }

  return { ...outcome, fieldEvent };
}

export function getDefaultTiming() {
  return {
    intervalMs: env.simulatorIntervalMs,
    fourDelayMs: env.simulatorFourDelayMs,
    sixDelayMs: env.simulatorSixDelayMs,
    wicketDelayMs: env.simulatorWicketDelayMs,
    overBreakMs: env.simulatorOverBreakMs,
    inningsBreakMs: env.simulatorInningsBreakMs,
    cycleCooldownMs: env.demoCycleCooldownMs,
  };
}

function clampDelay(val, fallback, min, max) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(Math.max(Math.round(val), min), max);
}

export function resolveTiming(overrides = {}, base = getDefaultTiming()) {
  return {
    intervalMs: clampDelay(overrides.intervalMs, base.intervalMs, 100, 60000),
    fourDelayMs: clampDelay(overrides.fourDelayMs, base.fourDelayMs, 0, 30000),
    sixDelayMs: clampDelay(overrides.sixDelayMs, base.sixDelayMs, 0, 30000),
    wicketDelayMs: clampDelay(overrides.wicketDelayMs, base.wicketDelayMs, 0, 30000),
    overBreakMs: clampDelay(overrides.overBreakMs, base.overBreakMs, 0, 60000),
    inningsBreakMs: clampDelay(overrides.inningsBreakMs, base.inningsBreakMs, 0, 120000),
    cycleCooldownMs: clampDelay(overrides.cycleCooldownMs, base.cycleCooldownMs, 0, 120000),
  };
}

/**
 * Compute post-delivery delay so boundaries, wickets, completed overs, and
 * innings breaks breathe like a real cricket broadcast.
 */
export function computeNextDeliveryPacing(
  { wicket = false, runs = 0, overJustCompleted = false, transition = null },
  timing = getDefaultTiming()
) {
  if (transition === 'to_innings_2') {
    return {
      delayMs: timing.inningsBreakMs,
      phase: 'innings_break',
      reason: 'innings_break',
    };
  }

  if (transition === 'match_completed') {
    return {
      delayMs: timing.cycleCooldownMs,
      phase: 'match_completed',
      reason: 'match_completed',
    };
  }

  let eventExtraMs = 0;
  let reason = 'normal';
  if (wicket) {
    eventExtraMs = timing.wicketDelayMs;
    reason = 'wicket';
  } else if (runs === 6) {
    eventExtraMs = timing.sixDelayMs;
    reason = 'six';
  } else if (runs === 4) {
    eventExtraMs = timing.fourDelayMs;
    reason = 'four';
  }

  const eventDelayMs = timing.intervalMs + eventExtraMs;

  if (overJustCompleted) {
    return {
      delayMs: Math.max(timing.overBreakMs, eventDelayMs),
      phase: 'over_break',
      reason: eventExtraMs > 0 ? `over_break_${reason}` : 'over_break',
    };
  }

  return {
    delayMs: eventDelayMs,
    phase: 'live',
    reason,
  };
}

class MatchSimulatorManager {
  constructor() {
    this.timers = new Map(); // matchId -> Timeout ID (at most 1 per matchId)
    this.runTokens = new Map(); // matchId -> active token (invalidated on pause/stop)
    this.locks = new Map(); // matchId -> Promise chain (strict serialization)
    this.meta = new Map(); // matchId -> { phase, nextBallAt, lastDelayMs, lastReason, completedOver, innings, target, timing }
    this.commentaryHook = null;
    this.timing = getDefaultTiming();
    this.intervalMs = this.timing.intervalMs;
  }

  /**
   * Registers an async commentary generator invoked strictly AFTER the ball is
   * persisted and broadcast so AI latency never delays real-time delivery.
   */
  setCommentaryHook(fn) {
    this.commentaryHook = fn;
  }

  isRunning(matchId = env.demoMatchId) {
    return this.runTokens.has(matchId);
  }

  getStatus(matchId = env.demoMatchId) {
    const info = this.meta.get(matchId);
    const running = this.runTokens.has(matchId);
    const timing = info?.timing || this.timing;
    return {
      matchId,
      running,
      phase: running ? info?.phase || 'live' : 'paused',
      intervalMs: timing.intervalMs,
      nextBallAt: running ? info?.nextBallAt || null : null,
      lastDelayMs: info?.lastDelayMs ?? null,
      lastReason: info?.lastReason ?? null,
      completedOver: info?.completedOver ?? null,
      coolingDown: running && info?.phase === 'match_completed',
      timing,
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

  clearTimer(matchId) {
    const timer = this.timers.get(matchId);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(matchId);
    }
  }

  scheduleNext(matchId, token, { delayMs, phase, reason, completedOver = null, innings = null, target = null, message = null }) {
    // Never re-arm if paused/stopped while an async tick was in flight
    if (this.runTokens.get(matchId) !== token) return;

    this.clearTimer(matchId);
    const safeDelay = Math.max(0, Math.round(delayMs));
    const nextBallAtIso = new Date(Date.now() + safeDelay).toISOString();
    const existing = this.meta.get(matchId);
    const timing = existing?.timing || this.timing;

    this.meta.set(matchId, {
      phase,
      nextBallAt: nextBallAtIso,
      lastDelayMs: safeDelay,
      lastReason: reason,
      completedOver,
      innings,
      target,
      timing,
    });

    const timer = setTimeout(() => {
      this.timers.delete(matchId);
      this.tick(matchId, token).catch((err) => {
        logger.error('simulator.tick_failed', { matchId, message: err.message });
        // Recover cleanly without stopping the continuous demo simulator
        if (this.runTokens.get(matchId) === token) {
          this.scheduleNext(matchId, token, {
            delayMs: timing.intervalMs,
            phase: 'live',
            reason: 'retry_after_error',
          });
        }
      });
    }, safeDelay);

    this.timers.set(matchId, timer);

    wsHub.broadcastEvent(matchId, {
      type: 'match_status',
      matchId,
      simulatorRunning: true,
      paused: false,
      phase,
      reason,
      nextBallAt: nextBallAtIso,
      durationMs: safeDelay,
      completedOver,
      innings,
      target,
      message,
    });
  }

  async start(matchId = env.demoMatchId, options = {}) {
    const match = await ensureDemoMatch(matchId);
    const hasOverrides = Object.keys(options).some((k) => options[k] !== undefined);
    const nextTiming = hasOverrides
      ? resolveTiming(options, this.timing)
      : this.meta.get(matchId)?.timing || this.timing;

    this.timing = nextTiming;
    this.intervalMs = nextTiming.intervalMs;

    // Guarantee a single non-overlapping simulator loop per matchId.
    if (this.runTokens.has(matchId)) {
      logger.debug('simulator.already_running', { matchId });
      return this.getStatus(matchId);
    }

    const token = crypto.randomUUID();
    this.runTokens.set(matchId, token);

    // Compute safe initial delay across server restarts without cutting active breaks short.
    let initialPhase = match.status === 'completed' ? 'match_completed' : 'live';
    let initialDelayMs = nextTiming.intervalMs;
    let initialReason = 'startup';

    const maxAllowedBreak = Math.max(
      nextTiming.intervalMs,
      nextTiming.overBreakMs,
      nextTiming.inningsBreakMs,
      nextTiming.cycleCooldownMs
    );

    if (match.status === 'completed' && match.state?.completedAt) {
      const elapsed = Date.now() - new Date(match.state.completedAt).getTime();
      initialDelayMs = Math.max(0, nextTiming.cycleCooldownMs - elapsed);
      initialReason = 'resume_cooldown';
    } else if (match.state?.nextBallAt) {
      const remaining = new Date(match.state.nextBallAt).getTime() - Date.now();
      if (remaining > 0) {
        initialDelayMs = Math.min(remaining, maxAllowedBreak);
        initialPhase =
          match.state.pacingPhase && match.state.pacingPhase !== 'paused'
            ? match.state.pacingPhase
            : 'live';
        initialReason = 'resume_break';
      }
    }

    await Match.updateOne(
      { matchId },
      {
        $set: {
          'state.paused': false,
          'state.pacingPhase': initialPhase,
          'state.nextBallAt': new Date(Date.now() + initialDelayMs),
        },
      }
    );

    this.meta.set(matchId, {
      phase: initialPhase,
      nextBallAt: new Date(Date.now() + initialDelayMs).toISOString(),
      lastDelayMs: initialDelayMs,
      lastReason: initialReason,
      completedOver: null,
      innings: match.innings,
      target: match.target,
      timing: nextTiming,
    });

    logger.info('simulator.started', {
      matchId,
      intervalMs: nextTiming.intervalMs,
      fourDelayMs: nextTiming.fourDelayMs,
      sixDelayMs: nextTiming.sixDelayMs,
      wicketDelayMs: nextTiming.wicketDelayMs,
      overBreakMs: nextTiming.overBreakMs,
      inningsBreakMs: nextTiming.inningsBreakMs,
      initialDelayMs,
      initialPhase,
    });

    this.scheduleNext(matchId, token, {
      delayMs: initialDelayMs,
      phase: initialPhase,
      reason: initialReason,
      innings: match.innings,
      target: match.target,
    });

    return this.getStatus(matchId);
  }

  async pause(matchId = env.demoMatchId) {
    this.runTokens.delete(matchId);
    this.clearTimer(matchId);

    const existing = this.meta.get(matchId);
    this.meta.set(matchId, {
      phase: 'paused',
      nextBallAt: null,
      lastDelayMs: existing?.lastDelayMs ?? null,
      lastReason: 'paused',
      completedOver: null,
      innings: existing?.innings ?? null,
      target: existing?.target ?? null,
      timing: existing?.timing || this.timing,
    });

    await Match.updateOne(
      { matchId },
      {
        $set: {
          'state.paused': true,
          'state.pacingPhase': 'paused',
          'state.nextBallAt': null,
        },
      }
    );
    logger.info('simulator.paused', { matchId });

    wsHub.broadcastEvent(matchId, {
      type: 'match_status',
      matchId,
      simulatorRunning: false,
      paused: true,
      phase: 'paused',
      nextBallAt: null,
    });

    return this.getStatus(matchId);
  }

  async resume(matchId = env.demoMatchId) {
    const timing = this.meta.get(matchId)?.timing || this.timing;
    return this.start(matchId, timing);
  }

  stopAll() {
    this.runTokens.clear();
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.timers.clear();
    logger.info('simulator.stopped_all');
  }

  async tick(matchId, token) {
    return this.runExclusive(matchId, async () => {
      if (this.runTokens.get(matchId) !== token) return null;

      const match = await Match.findOne({ matchId });
      if (!match || match.state?.paused) {
        if (this.runTokens.get(matchId) === token) {
          this.runTokens.delete(matchId);
          this.clearTimer(matchId);
        }
        return null;
      }

      const timing = this.meta.get(matchId)?.timing || this.timing;

      if (match.status === 'completed') {
        const completedAt = match.state?.completedAt
          ? new Date(match.state.completedAt).getTime()
          : 0;
        const remainingCooldown = timing.cycleCooldownMs - (Date.now() - completedAt);
        if (remainingCooldown > 0) {
          this.scheduleNext(matchId, token, {
            delayMs: remainingCooldown,
            phase: 'match_completed',
            reason: 'match_completed_wait',
            innings: match.innings,
            target: match.target,
          });
          return null;
        }

        await this.startNextDemoCycle(match);
        this.scheduleNext(matchId, token, {
          delayMs: timing.intervalMs,
          phase: 'live',
          reason: 'new_cycle_start',
          innings: 1,
          target: null,
          message: `New demo match Cycle #${match.cycle} starting`,
        });
        return null;
      }

      const result = await this.generateNextBallLocked(match, { timing });
      if (!result) return null;

      const { ball, pacing, overJustCompleted, transition, completedOver, inningsAfter, targetAfter } =
        result;

      let message = null;
      if (pacing.phase === 'over_break') {
        message = `End of Over ${completedOver}`;
      } else if (pacing.phase === 'innings_break') {
        message = `Innings break — ${match.teams.teamB.name} need ${targetAfter} runs to win`;
      } else if (pacing.phase === 'match_completed') {
        message = match.result || 'Match completed';
      }

      this.scheduleNext(matchId, token, {
        delayMs: pacing.delayMs,
        phase: pacing.phase,
        reason: pacing.reason,
        completedOver: overJustCompleted ? completedOver : null,
        innings: inningsAfter,
        target: targetAfter,
        message,
      });

      return ball;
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
      const timing = this.meta.get(matchId)?.timing || this.timing;
      const result = await this.generateNextBallLocked(match, { timing });
      return result.ball;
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
      pacingPhase: match.state?.paused ? 'paused' : 'live',
      nextBallAt: null,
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
      phase: match.state?.paused ? 'paused' : 'live',
      innings: 1,
      target: null,
      result: null,
    });
  }

  async generateNextBallLocked(match, { timing = this.timing } = {}) {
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

    const pacing = computeNextDeliveryPacing(
      {
        wicket: outcome.wicket,
        runs: outcome.runs,
        overJustCompleted,
        transition,
      },
      timing
    );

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
      fieldEvent: outcome.fieldEvent ?? null,
      batter,
      nonStriker,
      bowler,
      dismissedPlayer,
      commentary: null,
      commentaryStatus: 'pending',
      scoreboard,
    });

    // Advance match state (and persist pacing phase + nextBallAt for restart safety)
    match.lastSeq = seq;
    st.pacingPhase = st.paused ? 'paused' : pacing.phase;
    st.nextBallAt = st.paused ? null : new Date(Date.now() + pacing.delayMs);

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
        breakMs: pacing.delayMs,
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
        cooldownMs: pacing.delayMs,
      });
    }

    await match.save();

    // 4. Broadcast persisted ball immediately (zero wait on AI commentary or break timers).
    wsHub.broadcastBall(matchId, ballDoc.toObject());

    if (transition === 'to_innings_2') {
      wsHub.broadcastEvent(matchId, {
        type: 'match_status',
        matchId,
        cycle,
        status: 'live',
        phase: 'innings_break',
        innings: 2,
        target: match.target,
        durationMs: pacing.delayMs,
        nextBallAt: st.nextBallAt ? st.nextBallAt.toISOString() : null,
        message: `Innings break complete — ${match.teams.teamB.name} need ${match.target} runs to win`,
      });
    } else if (transition === 'match_completed') {
      wsHub.broadcastEvent(matchId, {
        type: 'match_status',
        matchId,
        cycle,
        status: 'completed',
        phase: 'match_completed',
        innings: 2,
        target: match.target,
        result: match.result,
        durationMs: pacing.delayMs,
        nextBallAt: st.nextBallAt ? st.nextBallAt.toISOString() : null,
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

    return {
      ball: ballDoc.toObject(),
      pacing,
      overJustCompleted,
      transition,
      completedOver: overNumber,
      inningsAfter: match.innings,
      targetAfter: match.target,
    };
  }
}

export const simulatorManager = new MatchSimulatorManager();
