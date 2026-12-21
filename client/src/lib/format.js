export function getBallBadgeTone(ball) {
  if (!ball) return 'bg-slate-800 text-slate-200 border-slate-700';
  const badge = String(ball.badge ?? ball.runs ?? '0');
  if (ball.wicket || badge === 'W') {
    return 'bg-rose-500/20 text-rose-300 border-rose-500/50 shadow-[0_0_12px_rgba(244,63,94,0.25)]';
  }
  if (ball.runs === 6) {
    return 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50 shadow-[0_0_12px_rgba(16,185,129,0.25)]';
  }
  if (ball.runs === 4) {
    return 'bg-sky-500/20 text-sky-300 border-sky-400/50 shadow-[0_0_10px_rgba(56,189,248,0.2)]';
  }
  if (ball.extraType === 'wide' || ball.extraType === 'no-ball') {
    return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
  }
  if (ball.extraType === 'bye' || ball.extraType === 'leg-bye') {
    return 'bg-violet-500/20 text-violet-300 border-violet-500/40';
  }
  if ((ball.runs || 0) === 0) {
    return 'bg-slate-800/80 text-slate-400 border-slate-700/70';
  }
  return 'bg-slate-700/70 text-slate-100 border-slate-600/70';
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
