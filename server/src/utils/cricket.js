export const PREDICTION_BUCKETS = ['0-5', '6-10', '11+'];

export function formatOvers(completedOvers, legalBallsInOver) {
  const overs = Number(completedOvers) || 0;
  const balls = Number(legalBallsInOver) || 0;
  return `${overs}.${balls}`;
}

export function calculateRunRate(runs, totalLegalBalls) {
  if (!totalLegalBalls || totalLegalBalls <= 0) return 0;
  return Number(((runs / totalLegalBalls) * 6).toFixed(2));
}

export function getBucketForRuns(totalRuns) {
  if (totalRuns <= 5) return '0-5';
  if (totalRuns <= 10) return '6-10';
  return '11+';
}

export function calculatePredictionPoints(predictedBucket, actualRuns) {
  const actualBucket = getBucketForRuns(actualRuns);
  const predictedIdx = PREDICTION_BUCKETS.indexOf(predictedBucket);
  const actualIdx = PREDICTION_BUCKETS.indexOf(actualBucket);

  if (predictedIdx === -1 || actualIdx === -1) {
    return { points: 0, actualBucket, outcome: 'incorrect' };
  }

  const distance = Math.abs(predictedIdx - actualIdx);
  if (distance === 0) {
    return { points: 10, actualBucket, outcome: 'exact' };
  }
  if (distance === 1) {
    return { points: 3, actualBucket, outcome: 'adjacent' };
  }
  return { points: 0, actualBucket, outcome: 'incorrect' };
}

export function formatBallBadge(ball) {
  if (ball.wicket) return 'W';
  if (ball.extraType === 'wide') {
    return ball.extras > 1 ? `${ball.extras}Wd` : 'Wd';
  }
  if (ball.extraType === 'no-ball') {
    return ball.runs > 0 ? `${ball.runs + ball.extras}Nb` : 'Nb';
  }
  if (ball.extraType === 'bye') return `${ball.extras}B`;
  if (ball.extraType === 'leg-bye') return `${ball.extras}Lb`;
  return String(ball.runs ?? 0);
}

/**
 * Pure cricket strike-rotation helper covering legal runs, no-ball bat runs,
 * byes, leg-byes, wides with additional runs run between wickets, wickets, and end-of-over swap.
 */
export function computeStrikeRotation({
  outcome,
  strikerIdx,
  nonStrikerIdx,
  nextBatterIdx,
  squadLength,
  overJustCompleted,
}) {
  let nextStriker = strikerIdx;
  let nextNonStriker = nonStrikerIdx;
  let nextIncoming = nextBatterIdx;

  // Runs physically run between the wickets:
  // - Normal delivery & no-ball: bat runs (`outcome.runs`)
  // - Bye / leg-bye: all extra runs (`outcome.extras`)
  // - Wide: penalty is 1 run; any additional runs (`outcome.extras - 1`) are run between wickets
  let physicalRuns = outcome.runs || 0;
  if (outcome.extraType === 'bye' || outcome.extraType === 'leg-bye') {
    physicalRuns = outcome.extras || 0;
  } else if (outcome.extraType === 'wide') {
    physicalRuns = Math.max((outcome.extras || 1) - 1, 0);
  }

  if (outcome.wicket) {
    if (nextIncoming < squadLength) {
      nextStriker = nextIncoming;
      nextIncoming += 1;
    }
  } else if (physicalRuns % 2 === 1) {
    const tmp = nextStriker;
    nextStriker = nextNonStriker;
    nextNonStriker = tmp;
  }

  // End-of-over swap ALWAYS occurs after any run crossing (net effect on odd final ball:
  // the same batter remains on strike for ball 1 of the next over).
  if (overJustCompleted) {
    const tmp = nextStriker;
    nextStriker = nextNonStriker;
    nextNonStriker = tmp;
  }

  return {
    strikerIdx: nextStriker,
    nonStrikerIdx: nextNonStriker,
    nextBatterIdx: nextIncoming,
  };
}

export function getNextPredictionTarget({ status, innings, oversLimit = 20, maxStartedOver = 0 }) {
  if (status === 'completed') return null;
  if (maxStartedOver < oversLimit) {
    return { innings, over: maxStartedOver + 1 };
  }
  if (innings === 1) {
    return { innings: 2, over: 1 };
  }
  return null;
}

/**
 * Pure helper: computes match scoreboard, batting/bowling scorecards, and
 * over-by-over summary strictly from persisted Ball documents for a cycle.
 */
export function computeMatchStatsFromBalls(balls, match) {
  const teamA = match?.teams?.teamA || { name: 'Team A', shortName: 'TMA', batters: [], bowlers: [] };
  const teamB = match?.teams?.teamB || { name: 'Team B', shortName: 'TMB', batters: [], bowlers: [] };
  const oversLimit = match?.oversPerInnings || 20;

  const createInningsBucket = (battingTeam, bowlingTeam) => ({
    battingTeam: battingTeam.name,
    battingShortName: battingTeam.shortName,
    bowlingTeam: bowlingTeam.name,
    bowlingShortName: bowlingTeam.shortName,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    extras: 0,
    wides: 0,
    noBalls: 0,
    byes: 0,
    legByes: 0,
    completedOvers: 0,
    legalBallsInOver: 0,
    overs: '0.0',
    runRate: 0,
    batters: new Map(),
    bowlers: new Map(),
    overRuns: new Map(),
  });

  const inningsStats = {
    1: createInningsBucket(teamA, teamB),
    2: createInningsBucket(teamB, teamA),
  };

  for (const ball of balls) {
    const inn = inningsStats[ball.innings];
    if (!inn) continue;

    const total = (ball.runs || 0) + (ball.extras || 0);
    inn.runs += total;
    inn.extras += ball.extras || 0;

    if (ball.extraType === 'wide') inn.wides += ball.extras || 0;
    if (ball.extraType === 'no-ball') inn.noBalls += ball.extras || 0;
    if (ball.extraType === 'bye') inn.byes += ball.extras || 0;
    if (ball.extraType === 'leg-bye') inn.legByes += ball.extras || 0;

    if (ball.isLegal !== false) {
      inn.legalBalls += 1;
    }
    if (ball.wicket) {
      inn.wickets += 1;
    }

    // Track over totals
    const prevOver = inn.overRuns.get(ball.over) || {
      over: ball.over,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      boundaries: 0,
    };
    prevOver.runs += total;
    if (ball.wicket) prevOver.wickets += 1;
    if (ball.isLegal !== false) prevOver.legalBalls += 1;
    if (ball.runs === 4 || ball.runs === 6) prevOver.boundaries += 1;
    inn.overRuns.set(ball.over, prevOver);

    // Track batter stats
    if (ball.batter) {
      const bStat = inn.batters.get(ball.batter) || {
        name: ball.batter,
        team: inn.battingTeam,
        innings: ball.innings,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        out: false,
        dismissal: 'not out',
      };
      bStat.runs += ball.runs || 0;
      if (ball.extraType !== 'wide') {
        bStat.balls += 1;
      }
      if (ball.runs === 4) bStat.fours += 1;
      if (ball.runs === 6) bStat.sixes += 1;
      inn.batters.set(ball.batter, bStat);
    }

    if (ball.wicket && ball.dismissedPlayer) {
      const dStat = inn.batters.get(ball.dismissedPlayer) || {
        name: ball.dismissedPlayer,
        team: inn.battingTeam,
        innings: ball.innings,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        out: false,
        dismissal: 'not out',
      };
      dStat.out = true;
      dStat.dismissal = ball.wicketType || 'out';
      inn.batters.set(ball.dismissedPlayer, dStat);
    }

    // Track bowler stats
    if (ball.bowler) {
      const wStat = inn.bowlers.get(ball.bowler) || {
        name: ball.bowler,
        team: inn.bowlingTeam,
        innings: ball.innings,
        runsConceded: 0,
        legalBalls: 0,
        wickets: 0,
        wides: 0,
        noBalls: 0,
      };
      if (ball.extraType === 'wide') {
        wStat.runsConceded += ball.extras || 0;
        wStat.wides += 1;
      } else if (ball.extraType === 'no-ball') {
        wStat.runsConceded += (ball.runs || 0) + (ball.extras || 0);
        wStat.noBalls += 1;
      } else if (ball.extraType === 'bye' || ball.extraType === 'leg-bye') {
        // Byes and leg-byes are not debited to the bowler
      } else {
        wStat.runsConceded += ball.runs || 0;
      }
      if (ball.isLegal !== false) {
        wStat.legalBalls += 1;
      }
      if (ball.wicket && ball.wicketType !== 'run-out') {
        wStat.wickets += 1;
      }
      inn.bowlers.set(ball.bowler, wStat);
    }
  }

  for (const key of [1, 2]) {
    const inn = inningsStats[key];
    inn.completedOvers = Math.floor(inn.legalBalls / 6);
    inn.legalBallsInOver = inn.legalBalls % 6;
    inn.overs = formatOvers(inn.completedOvers, inn.legalBallsInOver);
    inn.runRate = calculateRunRate(inn.runs, inn.legalBalls);
  }

  const currentInningsNum = match?.innings || 1;
  const active = inningsStats[currentInningsNum];
  const firstInn = inningsStats[1];
  const target = currentInningsNum === 2 ? firstInn.runs + 1 : null;
  const remainingRuns = target !== null ? Math.max(target - active.runs, 0) : null;
  const remainingBalls = Math.max(oversLimit * 6 - active.legalBalls, 0);
  const requiredRunRate =
    target !== null && remainingRuns > 0 && remainingBalls > 0
      ? calculateRunRate(remainingRuns, remainingBalls)
      : 0;

  const serializeInnings = (inn) => ({
    battingTeam: inn.battingTeam,
    battingShortName: inn.battingShortName,
    bowlingTeam: inn.bowlingTeam,
    bowlingShortName: inn.bowlingShortName,
    runs: inn.runs,
    wickets: inn.wickets,
    extras: inn.extras,
    wides: inn.wides,
    noBalls: inn.noBalls,
    byes: inn.byes,
    legByes: inn.legByes,
    legalBalls: inn.legalBalls,
    completedOvers: inn.completedOvers,
    legalBallsInOver: inn.legalBallsInOver,
    overs: inn.overs,
    runRate: inn.runRate,
    batting: [...inn.batters.values()].map((b) => ({
      ...b,
      strikeRate: b.balls > 0 ? Number(((b.runs / b.balls) * 100).toFixed(1)) : 0,
    })),
    bowling: [...inn.bowlers.values()].map((w) => ({
      ...w,
      overs: formatOvers(Math.floor(w.legalBalls / 6), w.legalBalls % 6),
      economy: calculateRunRate(w.runsConceded, w.legalBalls),
    })),
    overSummary: [...inn.overRuns.values()]
      .sort((a, b) => a.over - b.over)
      .map((o, idx, arr) => {
        const cumulativeRuns = arr.slice(0, idx + 1).reduce((sum, x) => sum + x.runs, 0);
        const cumulativeBalls = arr.slice(0, idx + 1).reduce((sum, x) => sum + x.legalBalls, 0);
        return {
          ...o,
          cumulativeRuns,
          runRate: calculateRunRate(cumulativeRuns, cumulativeBalls),
          bucket: getBucketForRuns(o.runs),
        };
      }),
  });

  const activeSerialized = serializeInnings(active);
  const innings1Serialized = serializeInnings(inningsStats[1]);
  const innings2Serialized = serializeInnings(inningsStats[2]);

  // Combined rankings across both innings of the current cycle for Ask the Match
  const allBatters = [...innings1Serialized.batting, ...innings2Serialized.batting].sort(
    (a, b) => b.runs - a.runs || a.balls - b.balls
  );
  const allBowlers = [...innings1Serialized.bowling, ...innings2Serialized.bowling].sort(
    (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded
  );

  const lastSix = balls.slice(-6).map((b) => ({
    seq: b.seq,
    innings: b.innings,
    over: b.over,
    ball: b.ball,
    runs: b.runs,
    extras: b.extras,
    extraType: b.extraType,
    wicket: b.wicket,
    badge: formatBallBadge(b),
  }));

  const currentCycleBallsInActiveInnings = balls.filter((b) => b.innings === currentInningsNum);
  const startedOversSet = new Set(currentCycleBallsInActiveInnings.map((b) => b.over));
  const maxStartedOver = startedOversSet.size > 0 ? Math.max(...startedOversSet) : 0;
  const currentOverCompleted =
    maxStartedOver > 0 &&
    active.completedOvers >= maxStartedOver &&
    active.legalBallsInOver === 0;
  const nextPredictionTarget = getNextPredictionTarget({
    status: match?.status || 'live',
    innings: currentInningsNum,
    oversLimit,
    maxStartedOver,
  });
  const nextPredictableOver =
    nextPredictionTarget && nextPredictionTarget.innings === currentInningsNum
      ? nextPredictionTarget.over
      : null;

  const totalCycleRuns = inningsStats[1].runs + inningsStats[2].runs;
  const totalCycleLegalBalls = inningsStats[1].legalBalls + inningsStats[2].legalBalls;
  const matchRunRate = calculateRunRate(totalCycleRuns, totalCycleLegalBalls);

  return {
    innings: currentInningsNum,
    cycle: match?.cycle || 1,
    status: match?.status || 'live',
    target,
    remainingRuns,
    remainingBalls,
    requiredRunRate,
    battingTeam: active.battingTeam,
    battingShortName: active.battingShortName,
    bowlingTeam: active.bowlingTeam,
    bowlingShortName: active.bowlingShortName,
    runs: active.runs,
    wickets: active.wickets,
    extras: active.extras,
    completedOvers: active.completedOvers,
    legalBallsInOver: active.legalBallsInOver,
    overs: active.overs,
    runRate: active.runRate,
    totalCycleRuns,
    totalCycleLegalBalls,
    matchRunRate,
    maxStartedOver,
    currentOverCompleted,
    nextPredictableOver,
    nextPredictionTarget,
    totalDeliveries: balls.length,
    lastSix,
    inningsSummary: {
      1: innings1Serialized,
      2: innings2Serialized,
    },
    topScorer: allBatters[0] || null,
    topBowler: allBowlers[0] || null,
    allBatters,
    allBowlers,
    boundaries: {
      fours: balls.filter((b) => b.runs === 4).length,
      sixes: balls.filter((b) => b.runs === 6).length,
    },
  };
}
