import { AnimatePresence, motion } from 'framer-motion';
import { BROADCAST_EASE, SPRING_SNAPPY } from './MotionPrimitives.jsx';

/**
 * Maps any real delivery or match break phase into an authentic animated umpire signal.
 */
export function deriveUmpireSignal(ball, pacing) {
  if (pacing?.phase === 'innings_break') {
    return {
      key: `innings-break-${pacing.nextBallAt || 'now'}`,
      kind: 'innings_break',
      badge: 'BREAK',
      title: 'Innings Break',
      subtitle: pacing.target ? `Target ${pacing.target} runs` : 'Between innings',
      tone: 'amber',
      durationMs: 4000,
      isMajor: true,
    };
  }

  if (pacing?.phase === 'over_break' && !ball) {
    return {
      key: `over-break-${pacing.completedOver || 0}`,
      kind: 'over_break',
      badge: 'OVER',
      title: `Over ${pacing.completedOver || ''} Complete`,
      subtitle: 'Change of ends',
      tone: 'slate',
      durationMs: 3200,
      isMajor: false,
    };
  }

  if (!ball) {
    return {
      key: 'idle',
      kind: 'idle',
      badge: 'READY',
      title: 'Umpire Ready',
      subtitle: 'Awaiting next delivery',
      tone: 'slate',
      durationMs: 0,
      isMajor: false,
    };
  }

  const matchup = `${ball.bowler || ''} to ${ball.batter || ''}`.trim();

  if (ball.wicket && ball.wicketType === 'lbw') {
    return {
      key: `ball-${ball.seq}`,
      kind: 'lbw',
      badge: 'LBW!',
      title: 'LBW — Out!',
      subtitle: ball.dismissedPlayer ? `${ball.dismissedPlayer} trapped in front` : matchup,
      tone: 'red',
      durationMs: 5200,
      isMajor: true,
    };
  }

  if (ball.wicket && (ball.wicketType === 'caught' || ball.fieldEvent === 'catch')) {
    return {
      key: `ball-${ball.seq}`,
      kind: 'catch',
      badge: 'CAUGHT!',
      title: 'Catch Taken — Out!',
      subtitle: ball.dismissedPlayer ? `${ball.dismissedPlayer} caught out` : matchup,
      tone: 'red',
      durationMs: 4800,
      isMajor: true,
    };
  }

  if (ball.wicket) {
    const how = (ball.wicketType || 'out').replace('-', ' ').toUpperCase();
    return {
      key: `ball-${ball.seq}`,
      kind: 'wicket',
      badge: 'OUT!',
      title: `Wicket — ${how}`,
      subtitle: ball.dismissedPlayer ? `${ball.dismissedPlayer} departs` : matchup,
      tone: 'red',
      durationMs: 5200,
      isMajor: true,
    };
  }

  if (ball.fieldEvent === 'catch_drop') {
    return {
      key: `ball-${ball.seq}`,
      kind: 'catch_drop',
      badge: 'DROPPED!',
      title: ball.runs > 0 ? `Catch Dropped! (+${ball.runs})` : 'Catch Dropped!',
      subtitle: `${ball.batter || 'Batter'} survives • ${matchup}`,
      tone: 'amber',
      durationMs: 4200,
      isMajor: true,
    };
  }

  if (ball.runs === 6) {
    const lofted = ball.fieldEvent === 'in_the_air';
    return {
      key: `ball-${ball.seq}`,
      kind: lofted ? 'in_the_air' : 'six',
      badge: lofted ? 'AIR • SIX!' : 'SIX!',
      title:
        ball.extraType === 'no-ball'
          ? 'No-Ball Six!'
          : lofted
          ? 'In the Air — Six!'
          : 'Maximum — Six!',
      subtitle: matchup,
      tone: 'emerald',
      durationMs: 4200,
      isMajor: true,
    };
  }

  if (ball.runs === 4) {
    const lofted = ball.fieldEvent === 'in_the_air';
    return {
      key: `ball-${ball.seq}`,
      kind: lofted ? 'in_the_air' : 'four',
      badge: lofted ? 'AIR • FOUR!' : 'FOUR',
      title:
        ball.extraType === 'no-ball'
          ? 'No-Ball Four!'
          : lofted
          ? 'In the Air — Four!'
          : 'Boundary — Four!',
      subtitle: matchup,
      tone: 'sky',
      durationMs: 3400,
      isMajor: true,
    };
  }

  if (ball.fieldEvent === 'in_the_air') {
    return {
      key: `ball-${ball.seq}`,
      kind: 'in_the_air',
      badge: 'IN THE AIR',
      title: ball.runs > 0 ? `In the Air — Safe (+${ball.runs})` : 'In the Air — Safe!',
      subtitle: matchup,
      tone: 'amber',
      durationMs: 3200,
      isMajor: true,
    };
  }

  if (ball.extraType === 'wide') {
    return {
      key: `ball-${ball.seq}`,
      kind: 'wide',
      badge: ball.extras > 1 ? `${ball.extras}WD` : 'WIDE',
      title: 'Wide Ball',
      subtitle: `+${ball.extras || 1} extra • ${matchup}`,
      tone: 'amber',
      durationMs: 2800,
      isMajor: false,
    };
  }

  if (ball.extraType === 'no-ball') {
    return {
      key: `ball-${ball.seq}`,
      kind: 'no-ball',
      badge: 'NB',
      title: ball.runs > 0 ? `No Ball +${ball.runs}` : 'No Ball',
      subtitle: `Free extra • ${matchup}`,
      tone: 'amber',
      durationMs: 2800,
      isMajor: false,
    };
  }

  if (ball.extraType === 'bye') {
    return {
      key: `ball-${ball.seq}`,
      kind: 'bye',
      badge: `${ball.extras || 1}B`,
      title: `${ball.extras || 1} Bye${(ball.extras || 1) > 1 ? 's' : ''}`,
      subtitle: matchup,
      tone: 'blue',
      durationMs: 2500,
      isMajor: false,
    };
  }

  if (ball.extraType === 'leg-bye') {
    return {
      key: `ball-${ball.seq}`,
      kind: 'leg-bye',
      badge: `${ball.extras || 1}LB`,
      title: `${ball.extras || 1} Leg Bye${(ball.extras || 1) > 1 ? 's' : ''}`,
      subtitle: matchup,
      tone: 'blue',
      durationMs: 2500,
      isMajor: false,
    };
  }

  if (ball.runs === 3) {
    return {
      key: `ball-${ball.seq}`,
      kind: 'runs',
      badge: '3',
      title: 'Three Runs',
      subtitle: matchup,
      tone: 'emerald',
      durationMs: 2400,
      isMajor: false,
    };
  }

  if (ball.runs === 2) {
    return {
      key: `ball-${ball.seq}`,
      kind: 'runs',
      badge: '2',
      title: 'Two Runs',
      subtitle: matchup,
      tone: 'slate',
      durationMs: 2200,
      isMajor: false,
    };
  }

  if (ball.runs === 1) {
    return {
      key: `ball-${ball.seq}`,
      kind: 'runs',
      badge: '1',
      title: 'Single Taken',
      subtitle: matchup,
      tone: 'slate',
      durationMs: 2100,
      isMajor: false,
    };
  }

  return {
    key: `ball-${ball.seq}`,
    kind: 'dot',
    badge: '•',
    title: 'Dot Ball',
    subtitle: matchup,
    tone: 'slate',
    durationMs: 2000,
    isMajor: false,
  };
}

const TONE_CLASSES = {
  red: {
    pill: 'bg-[#B51A2B] text-white border-[#c82336]',
    card: 'border-[#B51A2B]/65 bg-[#541A2E]',
    text: 'text-white',
    bar: 'bg-[#B51A2B]',
  },
  emerald: {
    pill: 'bg-[#FFA586] text-[#161E2F] border-[#ffb89e]',
    card: 'border-[#FFA586]/45 bg-[#1B2438]',
    text: 'text-[#FFA586]',
    bar: 'bg-[#FFA586]',
  },
  sky: {
    pill: 'bg-[#384358] text-[#FFA586] border-[#FFA586]/50',
    card: 'border-[#384358] bg-[#1B2438]',
    text: 'text-[#FFA586]',
    bar: 'bg-[#FFA586]',
  },
  amber: {
    pill: 'bg-[#541A2E] text-[#FFA586] border-[#FFA586]/35',
    card: 'border-[#FFA586]/40 bg-[#541A2E]',
    text: 'text-[#FFA586]',
    bar: 'bg-[#FFA586]',
  },
  blue: {
    pill: 'bg-[#384358] text-slate-100 border-[#4a5771]',
    card: 'border-[#384358] bg-[#1B2438]',
    text: 'text-slate-100',
    bar: 'bg-[#FFA586]',
  },
  slate: {
    pill: 'bg-[#384358] text-slate-100 border-[#4a5771]',
    card: 'border-[#384358] bg-[#1B2438]',
    text: 'text-slate-100',
    bar: 'bg-[#384358]',
  },
};

/**
 * Stylized articulated toy cricket umpire SVG with authentic Framer Motion arm/hand signals.
 */
export function UmpireToyFigure({ kind = 'idle', size = 64, animKey = 'idle' }) {
  // Arm pivot rotation (0deg = hanging straight down; negative rotates right arm outward/up!)
  // Right arm (viewer's LEFT side, pivot at x=30, y=46):
  //   0 = down | +75..+90 = out to viewer's left | +165..+175 = straight overhead
  // Left arm (viewer's RIGHT side, pivot at x=50, y=46):
  //   0 = down | -85..-90 = out to viewer's right | -165..-175 = straight overhead
  let leftArmAnim = { rotate: -6 };
  let rightArmAnim = { rotate: 6 };
  let bodyAnim = { y: [0, -1.5, 0] };
  let bodyTransition = { duration: 2.6, repeat: Infinity, ease: 'easeInOut' };
  let showFinger = false;
  let showFootCrease = false;
  let showLbwPadRipple = false;
  let showFourSweep = false;
  let showCatchBall = false;
  let showDropBall = false;
  let showAirArc = false;
  let headAnim = { rotate: 0 };

  switch (kind) {
    case 'lbw':
      rightArmAnim = { rotate: [10, 174, 168, 172] };
      leftArmAnim = { rotate: [-8, -14, -10] };
      bodyAnim = { y: [6, -6, 0], scale: [0.96, 1.05, 1] };
      bodyTransition = { duration: 0.55, ease: BROADCAST_EASE };
      headAnim = { rotate: [0, -4, 0] };
      showFinger = true;
      showLbwPadRipple = true;
      break;
    case 'catch':
      rightArmAnim = { rotate: [10, 174, 168, 172] };
      leftArmAnim = { rotate: [-8, -32, -20] };
      bodyAnim = { y: [5, -7, 0], scale: [0.96, 1.06, 1] };
      bodyTransition = { duration: 0.55, ease: BROADCAST_EASE };
      showFinger = true;
      showCatchBall = true;
      break;
    case 'catch_drop':
      rightArmAnim = { rotate: [12, 138, 118, 132] };
      leftArmAnim = { rotate: [-12, -138, -118, -132] };
      bodyAnim = { y: [0, 3, -2, 0], x: [0, -2, 2, 0] };
      bodyTransition = { duration: 0.75, ease: 'easeInOut' };
      headAnim = { rotate: [0, -6, 6, -4, 0] };
      showDropBall = true;
      break;
    case 'in_the_air':
      rightArmAnim = { rotate: [10, 148, 135, 145] };
      leftArmAnim = { rotate: [-8, -16, -12] };
      bodyAnim = { y: [0, -3, 0] };
      bodyTransition = { duration: 0.8, ease: 'easeInOut' };
      headAnim = { rotate: [0, -6, -3, 0] };
      showAirArc = true;
      break;
    case 'wicket':
      rightArmAnim = { rotate: [8, 172, 164, 170] };
      leftArmAnim = { rotate: [-8, -16, -12] };
      bodyAnim = { y: [5, -7, 0], scale: [0.96, 1.06, 1] };
      bodyTransition = { duration: 0.5, ease: BROADCAST_EASE };
      showFinger = true;
      break;
    case 'six':
      rightArmAnim = { rotate: [12, 168, 160, 168] };
      leftArmAnim = { rotate: [-12, -168, -160, -168] };
      bodyAnim = { y: [0, -8, 0, -4, 0] };
      bodyTransition = { duration: 0.9, ease: BROADCAST_EASE };
      break;
    case 'four':
      rightArmAnim = { rotate: [78, 108, 72, 106, 86] };
      leftArmAnim = { rotate: -10 };
      bodyAnim = { y: [0, -2, 0] };
      bodyTransition = { duration: 0.9, repeat: 1, ease: 'easeInOut' };
      showFourSweep = true;
      break;
    case 'wide':
      rightArmAnim = { rotate: [15, 92, 88, 92] };
      leftArmAnim = { rotate: [-15, -92, -88, -92] };
      bodyAnim = { y: [0, -2, 0] };
      bodyTransition = { duration: 0.6, ease: BROADCAST_EASE };
      break;
    case 'no-ball':
      rightArmAnim = { rotate: [10, 92, 88, 90] };
      leftArmAnim = { rotate: -8 };
      bodyAnim = { x: [0, -2, 0] };
      bodyTransition = { duration: 0.5, ease: BROADCAST_EASE };
      showFootCrease = true;
      break;
    case 'bye':
      rightArmAnim = { rotate: [10, 166, 162, 166] };
      leftArmAnim = { rotate: -6 };
      bodyAnim = { y: [0, -3, 0] };
      bodyTransition = { duration: 0.55, ease: BROADCAST_EASE };
      break;
    case 'leg-bye':
      rightArmAnim = { rotate: [12, 42, 22, 42, 26] };
      leftArmAnim = { rotate: -8 };
      bodyAnim = { y: [0, 2, 0] };
      bodyTransition = { duration: 0.75, ease: 'easeInOut' };
      showLbwPadRipple = true;
      break;
    case 'runs':
      rightArmAnim = { rotate: [10, 118, 108] };
      leftArmAnim = { rotate: [-8, -18, -12] };
      bodyAnim = { y: [0, -3, 0] };
      bodyTransition = { duration: 0.45, ease: BROADCAST_EASE };
      break;
    case 'over_break':
      rightArmAnim = { rotate: [12, 145, 95, 140] };
      leftArmAnim = { rotate: [-10, -22, -12] };
      bodyAnim = { y: [0, -2, 0] };
      bodyTransition = { duration: 0.85, ease: 'easeInOut' };
      break;
    case 'innings_break':
      rightArmAnim = { rotate: 24 };
      leftArmAnim = { rotate: -24 };
      headAnim = { rotate: [0, 5, -5, 0] };
      bodyTransition = { duration: 1.6, repeat: Infinity, ease: 'easeInOut' };
      break;
    case 'dot':
      rightArmAnim = { rotate: 8 };
      leftArmAnim = { rotate: -8 };
      headAnim = { rotate: [0, -4, 4, 0] };
      bodyTransition = { duration: 0.7, ease: 'easeInOut' };
      break;
    default:
      break;
  }

  return (
    <motion.svg
      key={animKey}
      viewBox="0 0 80 104"
      width={size}
      height={Math.round(size * 1.3)}
      className="shrink-0 select-none"
      role="img"
      aria-label={`Animated cricket umpire signalling ${kind}`}
      animate={bodyAnim}
      transition={bodyTransition}
    >
      {/* Subtle ground disc shadow */}
      <ellipse cx="40" cy="98" rx="18" ry="4" fill="#000000" opacity="0.35" />

      {/* No-ball crease line */}
      {showFootCrease && (
        <motion.line
          x1="14"
          y1="95"
          x2="66"
          y2="95"
          stroke="#FFA586"
          strokeWidth="2.5"
          strokeDasharray="4 3"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 0.7, 1] }}
          transition={{ duration: 0.6 }}
        />
      )}

      {/* Four wave motion arcs */}
      {showFourSweep && (
        <motion.path
          d="M6 34 Q14 24 22 34"
          fill="none"
          stroke="#FFA586"
          strokeWidth="2"
          strokeLinecap="round"
          initial={{ opacity: 0, pathLength: 0 }}
          animate={{ opacity: [0, 0.9, 0.2, 0.9], pathLength: [0, 1, 1, 1] }}
          transition={{ duration: 0.85, repeat: 1 }}
        />
      )}

      {/* Caught cricket ball animation */}
      {showCatchBall && (
        <motion.g
          initial={{ y: -22, x: 10, opacity: 0, scale: 0.7 }}
          animate={{ y: 0, x: 0, opacity: 1, scale: [0.85, 1.15, 1] }}
          transition={{ duration: 0.55, ease: BROADCAST_EASE }}
        >
          <circle cx="62" cy="40" r="5" fill="#B51A2B" stroke="#f8fafc" strokeWidth="1.1" />
          <path d="M58.5 38 Q62 40 65.5 38" fill="none" stroke="#f8fafc" strokeWidth="0.9" />
        </motion.g>
      )}

      {/* Dropped catch ball falling & bouncing */}
      {showDropBall && (
        <motion.g
          initial={{ y: 0, opacity: 1 }}
          animate={{ y: [0, 26, 18, 28], opacity: [1, 1, 0.9, 0.75] }}
          transition={{ duration: 0.95, ease: 'easeInOut' }}
        >
          <circle cx="64" cy="54" r="5" fill="#B51A2B" stroke="#FFA586" strokeWidth="1.2" />
          <path d="M60.5 52 Q64 54 67.5 52" fill="none" stroke="#f8fafc" strokeWidth="0.9" />
        </motion.g>
      )}

      {/* Lofted 'in the air' ball arc overhead */}
      {showAirArc && (
        <>
          <motion.path
            d="M8 22 Q40 -4 72 22"
            fill="none"
            stroke="#FFA586"
            strokeWidth="1.6"
            strokeDasharray="3 3"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 0.85 }}
            transition={{ duration: 0.75, ease: BROADCAST_EASE }}
          />
          <motion.circle
            r="4.2"
            fill="#B51A2B"
            stroke="#f8fafc"
            strokeWidth="1"
            initial={{ cx: 10, cy: 20, opacity: 0 }}
            animate={{ cx: [10, 40, 70], cy: [20, 6, 20], opacity: [0, 1, 0.9] }}
            transition={{ duration: 0.95, ease: 'easeInOut' }}
          />
        </>
      )}

      {/* Dark umpire trousers & shoes */}
      <rect x="30" y="69" width="9" height="23" rx="4" fill="#1e293b" />
      <rect x="41" y="69" width="9" height="23" rx="4" fill="#1e293b" />
      <ellipse cx="34" cy="93" rx="6" ry="3.2" fill="#0f172a" />
      <ellipse cx="46" cy="93" rx="6" ry="3.2" fill="#0f172a" />

      {/* LBW / Leg-Bye pad ripple */}
      {showLbwPadRipple && (
        <motion.circle
          cx="34"
          cy="80"
          r="5"
          fill="none"
          stroke={kind === 'lbw' ? '#B51A2B' : '#FFA586'}
          strokeWidth="2"
          initial={{ scale: 0.5, opacity: 0.95 }}
          animate={{ scale: 2.1, opacity: 0 }}
          transition={{ duration: 0.75, repeat: 2, ease: 'easeOut' }}
        />
      )}

      {/* Articulated RIGHT arm (viewer's LEFT) */}
      <motion.g
        style={{ originX: '29px', originY: '45px' }}
        initial={{ rotate: 8 }}
        animate={rightArmAnim}
        transition={{ duration: 0.55, ease: BROADCAST_EASE }}
      >
        <rect x="24" y="42" width="8.5" height="24" rx="4.2" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="1" />
        {/* Toy hand */}
        <circle cx="28.2" cy="67" r="4" fill="#f1c29b" />
        {/* Raised finger for Wicket / LBW */}
        {showFinger && (
          <rect x="26.8" y="69.5" width="2.8" height="9" rx="1.4" fill="#f1c29b" stroke="#d9a176" strokeWidth="0.6" />
        )}
      </motion.g>

      {/* Articulated LEFT arm (viewer's RIGHT) */}
      <motion.g
        style={{ originX: '51px', originY: '45px' }}
        initial={{ rotate: -8 }}
        animate={leftArmAnim}
        transition={{ duration: 0.55, ease: BROADCAST_EASE }}
      >
        <rect x="47.5" y="42" width="8.5" height="24" rx="4.2" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="1" />
        <circle cx="51.8" cy="67" r="4" fill="#f1c29b" />
      </motion.g>

      {/* Classic white cricket umpire jersey torso */}
      <rect
        x="28"
        y="40"
        width="24"
        height="31"
        rx="8"
        fill="#f8fafc"
        stroke="#cbd5e1"
        strokeWidth="1.2"
      />
      {/* Shirt collar & dark green piping */}
      <path d="M35 40 L40 46 L45 40 Z" fill="#B51A2B" />
      <circle cx="40" cy="52" r="1.1" fill="#64748b" />
      <circle cx="40" cy="58" r="1.1" fill="#64748b" />
      <rect x="28" y="67" width="24" height="3.5" rx="1" fill="#0f172a" />

      {/* Cute rounded toy head + sun hat */}
      <motion.g
        style={{ originX: '40px', originY: '38px' }}
        animate={headAnim}
        transition={{ duration: 0.6, ease: 'easeInOut' }}
      >
        {/* Neck */}
        <rect x="36.5" y="35" width="7" height="6" rx="2" fill="#e5b087" />
        {/* Head */}
        <circle cx="40" cy="28" r="11" fill="#f1c29b" stroke="#dba67d" strokeWidth="0.9" />
        {/* Rosy cheeks */}
        <circle cx="34.5" cy="30.5" r="1.7" fill="#e89a8b" opacity="0.45" />
        <circle cx="45.5" cy="30.5" r="1.7" fill="#e89a8b" opacity="0.45" />
        {/* Eyes */}
        <circle cx="36.2" cy="27.5" r="1.5" fill="#0f172a" />
        <circle cx="43.8" cy="27.5" r="1.5" fill="#0f172a" />
        {/* Expressive mouth matching the umpire call */}
        {kind === 'wicket' || kind === 'lbw' || kind === 'catch' ? (
          <path d="M36.5 33 Q40 31.2 43.5 33" fill="none" stroke="#475569" strokeWidth="1.4" strokeLinecap="round" />
        ) : kind === 'catch_drop' || kind === 'in_the_air' ? (
          <circle cx="40" cy="33" r="1.9" fill="#475569" />
        ) : kind === 'six' || kind === 'four' ? (
          <path d="M35.5 31.8 Q40 36 44.5 31.8" fill="none" stroke="#0f172a" strokeWidth="1.5" strokeLinecap="round" />
        ) : (
          <path d="M37 32.5 Q40 34.4 43 32.5" fill="none" stroke="#475569" strokeWidth="1.3" strokeLinecap="round" />
        )}
        {/* Iconic wide-brimmed cream umpire sun hat */}
        <ellipse cx="40" cy="19.5" rx="16.5" ry="4" fill="#e7e5d8" stroke="#c8c5b4" strokeWidth="1" />
        <path d="M29.5 19.5 C29.5 10.5 50.5 10.5 50.5 19.5 Z" fill="#f5f3e7" stroke="#c8c5b4" strokeWidth="1" />
        <rect x="29.8" y="16.6" width="20.4" height="2.6" rx="1" fill="#541A2E" />
      </motion.g>
    </motion.svg>
  );
}

/**
 * Compact inline Umpire Signal strip embedded inside ScoreboardCard so fans always
 * see the toy umpire animate for every delivery (runs, dot, wides, no-balls, byes, boundaries, wickets, LBW).
 */
export function UmpireDockBar({ signal }) {
  if (!signal) return null;
  const tone = TONE_CLASSES[signal.tone] || TONE_CLASSES.slate;

  return (
    <div
      className={`mt-4 flex items-center gap-3 rounded-lg border px-3 py-2 transition-colors duration-300 ${tone.card}`}
      aria-live="polite"
    >
      <UmpireToyFigure kind={signal.kind} size={44} animKey={signal.key} />

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[9px] font-bold tracking-[0.14em] text-slate-400 uppercase">
            Umpire Call
          </span>
          <span
            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider uppercase ${tone.pill}`}
          >
            {signal.badge}
          </span>
        </div>
        <p className={`font-display truncate text-sm font-bold leading-snug ${tone.text}`}>
          {signal.title}
        </p>
        {signal.subtitle && (
          <p className="truncate text-[11px] text-slate-400">{signal.subtitle}</p>
        )}
      </div>
    </div>
  );
}

/**
 * Animated pop-in Toy Umpire callout overlay on incoming deliveries.
 */
export function UmpireEventOverlay({ signal }) {
  const tone = signal ? TONE_CLASSES[signal.tone] || TONE_CLASSES.slate : null;
  const durationSec = (signal?.durationMs || 2800) / 1000;

  return (
    <AnimatePresence>
      {signal && tone && signal.kind !== 'idle' && (
        <motion.div
          key={signal.key}
          initial={{ opacity: 0, y: 24, scale: signal.isMajor ? 0.88 : 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 14, scale: 0.95 }}
          transition={SPRING_SNAPPY}
          aria-live={signal.isMajor ? 'assertive' : 'polite'}
          className="pointer-events-none fixed bottom-24 left-1/2 z-50 w-max max-w-[92vw] -translate-x-1/2 sm:right-6 sm:bottom-6 sm:left-auto sm:translate-x-0"
        >
          <div
            className={`relative flex items-center gap-3 overflow-hidden rounded-xl border px-4 py-2.5 shadow-xl shadow-black/50 ${tone.card}`}
          >
            <UmpireToyFigure
              kind={signal.kind}
              size={signal.isMajor ? 58 : 44}
              animKey={`ov-${signal.key}`}
            />
            <div className="pr-1">
              <span
                className={`inline-block rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider uppercase ${tone.pill}`}
              >
                {signal.badge}
              </span>
              <p
                className={`font-score mt-0.5 leading-none font-extrabold tracking-wide uppercase ${
                  signal.isMajor ? 'text-2xl sm:text-3xl' : 'text-xl'
                } ${tone.text}`}
              >
                {signal.title}
              </p>
              {signal.subtitle && (
                <p className="mt-0.5 max-w-[200px] truncate text-[11px] text-slate-300">
                  {signal.subtitle}
                </p>
              )}
            </div>
            <motion.div
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: durationSec, ease: 'linear' }}
              className={`absolute right-0 bottom-0 left-0 h-[3px] origin-left ${tone.bar}`}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
