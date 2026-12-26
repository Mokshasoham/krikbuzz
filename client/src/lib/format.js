export function getBallBadgeTone(ball) {
  if (!ball) return 'bg-[#161E2F] text-slate-300 border-[#384358]';
  const badge = String(ball.badge ?? ball.runs ?? '0');
  if (ball.wicket || badge === 'W') {
    return 'bg-[#B51A2B] text-white border-[#c82336]';
  }
  if (ball.runs === 6 && !ball.extraType) {
    return 'bg-[#FFA586] text-[#161E2F] border-[#ffb89e]';
  }
  if (ball.runs === 6) {
    return 'bg-[#FFA586]/20 text-[#FFA586] border-[#FFA586]/45';
  }
  if (ball.runs === 4 && !ball.extraType) {
    return 'bg-[#384358] text-[#FFA586] border-[#FFA586]/50';
  }
  if (ball.extraType === 'wide' || ball.extraType === 'no-ball') {
    return 'bg-[#541A2E] text-[#FFA586] border-[#FFA586]/35';
  }
  if (ball.extraType === 'bye' || ball.extraType === 'leg-bye') {
    return 'bg-[#1B2438] text-slate-200 border-[#384358]';
  }
  if ((ball.runs || 0) === 0) {
    return 'bg-[#161E2F] text-slate-400 border-[#384358]/70';
  }
  return 'bg-[#384358]/80 text-white border-[#4a5771]';
}

export function getAdminBallBadge(ball) {
  if (!ball) return '0';
  if (ball.wicket) return 'W';
  if (ball.extraType === 'wide') return ball.extras > 1 ? `${ball.extras}Wd` : 'Wd';
  if (ball.extraType === 'no-ball') return ball.runs > 0 ? `${ball.runs + ball.extras}Nb` : 'Nb';
  if (ball.extraType === 'bye') return `${ball.extras}B`;
  if (ball.extraType === 'leg-bye') return `${ball.extras}Lb`;
  return String(ball.runs ?? 0);
}

export function formatRelativeTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 5) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatClockTime(isoString) {
  if (!isoString) return '';
  return new Date(isoString).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function getBallOverLabel(ball) {
  if (!ball) return '0.0';
  const completed = Math.max((ball.over || 1) - 1, 0);
  return `${completed}.${ball.ball || 1}`;
}

export function getBucketDescription(bucket) {
  switch (bucket) {
    case '0-5':
      return 'Tight over';
    case '6-10':
      return 'Steady over';
    case '11+':
      return 'Big over';
    default:
      return '';
  }
}

/**
 * Derive current striker, non-striker, and bowler strictly from real stored deliveries
 * and server-computed scorecards (zero hardcoded/fake player stats).
 */
export function getLiveCreasePlayers(match, currentCycleBalls = []) {
  const innings = match?.innings || 1;
  const scorecard = match?.scorecards?.[innings];
  const inningsBalls = currentCycleBalls.filter((b) => (b.innings || 1) === innings);
  const latestBall = inningsBalls.length > 0 ? inningsBalls[inningsBalls.length - 1] : null;

  if (!latestBall) {
    return { latestBall: null, striker: null, nonStriker: null, bowler: null, currentOverBalls: [] };
  }

  const findBatter = (name) => {
    if (!name) return null;
    const entry = scorecard?.batting?.find((b) => b.name === name);
    return entry || { name, runs: 0, balls: 0, fours: 0, sixes: 0, strikeRate: '0.0', out: false };
  };

  const findBowler = (name) => {
    if (!name) return null;
    const entry = scorecard?.bowling?.find((w) => w.name === name);
    return entry || { name, overs: '0.0', runsConceded: 0, wickets: 0, economy: '0.00' };
  };

  const activeOver = latestBall.over || 1;
  const currentOverBalls = inningsBalls.filter((b) => (b.over || 1) === activeOver);

  const strikerName =
    latestBall.wicket && latestBall.dismissedPlayer === latestBall.batter
      ? null
      : latestBall.batter;

  return {
    latestBall,
    striker: findBatter(strikerName || latestBall.batter),
    nonStriker: findBatter(latestBall.nonStriker),
    bowler: findBowler(latestBall.bowler),
    currentOverBalls,
    activeOver,
  };
}
