import { AnimatePresence, animate, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';

export const BROADCAST_EASE = [0.22, 1, 0.36, 1];
export const SPRING_SNAPPY = { type: 'spring', stiffness: 420, damping: 32, mass: 0.8 };
export const SPRING_GENTLE = { type: 'spring', stiffness: 280, damping: 28 };

export function PageTransition({ children, className = '' }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.24, ease: BROADCAST_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerGroup({ children, className = '', delay = 0 }) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            delayChildren: delay,
            staggerChildren: 0.045,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className = '' }) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 12 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.32, ease: BROADCAST_EASE },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Smooth numeric count-up without layout shifts (tabular-nums).
 */
export function AnimatedNumber({ value, decimals = 0, className = '' }) {
  const numeric = Number.isFinite(Number(value)) ? Number(value) : 0;
  const [display, setDisplay] = useState(numeric);
  const prevRef = useRef(numeric);

  useEffect(() => {
    const from = prevRef.current;
    const to = numeric;
    prevRef.current = to;
    if (from === to) {
      setDisplay(to);
      return undefined;
    }

    const controls = animate(from, to, {
      duration: Math.min(0.55, 0.22 + Math.abs(to - from) * 0.03),
      ease: BROADCAST_EASE,
      onUpdate: (latest) => setDisplay(latest),
    });

    return () => controls.stop();
  }, [numeric]);

  const formatted = decimals > 0 ? display.toFixed(decimals) : Math.round(display);
  return <span className={`tabular-nums ${className}`}>{formatted}</span>;
}

/**
 * Non-blocking broadcast celebration overlay for FOUR / SIX / WICKET.
 */
export function BroadcastEventOverlay({ event }) {
  const configs = {
    four: {
      label: 'FOUR',
      sub: 'BOUNDARY • +4 RUNS',
      accent: 'from-[#00e5ff] via-[#9cf8ff] to-[#00b4d8]',
      border: 'border-[#00e5ff]/60',
      glow: 'shadow-[0_0_40px_rgba(0,229,255,0.34)]',
      bar: 'bg-[#00e5ff]',
      ring: 'bg-[#00e5ff]/18',
      durationSec: 3.2,
      scaleClass: 'px-5 py-3',
      textClass: 'text-3xl sm:text-4xl',
      hasPulse: false,
    },
    six: {
      label: 'SIX!',
      sub: 'MAXIMUM • INTO THE STANDS',
      accent: 'from-[#c6ff00] via-[#eeff9e] to-[#8ae600]',
      border: 'border-[#c6ff00]/75',
      glow: 'shadow-[0_0_58px_rgba(198,255,0,0.48)]',
      bar: 'bg-[#c6ff00]',
      ring: 'bg-[#c6ff00]/22',
      durationSec: 4.2,
      scaleClass: 'px-6 py-4',
      textClass: 'text-4xl sm:text-5xl',
      hasPulse: true,
    },
    wicket: {
      label: 'WICKET!',
      sub: 'BIG BREAKTHROUGH',
      accent: 'from-[#ff3b5c] via-[#ff9eb0] to-[#e11d48]',
      border: 'border-[#ff3b5c]/80',
      glow: 'shadow-[0_0_62px_rgba(255,59,92,0.5)]',
      bar: 'bg-[#ff3b5c]',
      ring: 'bg-[#ff3b5c]/24',
      durationSec: 5.2,
      scaleClass: 'px-6 py-4',
      textClass: 'text-4xl sm:text-5xl',
      hasPulse: true,
    },
  };

  const cfg = event ? configs[event.kind] : null;
  const durationSec = (event?.durationMs ? event.durationMs / 1000 : cfg?.durationSec) || 3.2;

  return (
    <AnimatePresence>
      {event && cfg && (
        <motion.div
          key={event.id}
          initial={{ opacity: 0, x: 42, scale: cfg.hasPulse ? 0.86 : 0.94 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: 24, scale: 0.95 }}
          transition={cfg.hasPulse ? SPRING_SNAPPY : { duration: 0.28, ease: BROADCAST_EASE }}
          aria-live="assertive"
          className="pointer-events-none fixed bottom-24 left-1/2 z-50 w-max max-w-[92vw] -translate-x-1/2 sm:top-20 sm:right-6 sm:bottom-auto sm:left-auto sm:translate-x-0"
        >
          <div
            className={`relative overflow-hidden rounded-xl border bg-[#07080b]/96 backdrop-blur-xl ${cfg.scaleClass} ${cfg.border} ${cfg.glow}`}
          >
            {cfg.hasPulse && (
              <motion.span
                aria-hidden="true"
                initial={{ opacity: 0.65, scale: 0.6 }}
                animate={{ opacity: 0, scale: 2.3 }}
                transition={{ duration: 0.95, ease: BROADCAST_EASE }}
                className={`pointer-events-none absolute -left-6 top-1/2 h-24 w-24 -translate-y-1/2 rounded-full blur-xl ${cfg.ring}`}
              />
            )}
            <motion.div
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: durationSec, ease: 'linear' }}
              className={`absolute right-0 bottom-0 left-0 h-[3px] origin-left ${cfg.bar}`}
            />
            <div className="relative flex items-center gap-3.5">
              <motion.span
                animate={cfg.hasPulse ? { scale: [1, 1.09, 1] } : undefined}
                transition={{ duration: 0.45, ease: BROADCAST_EASE }}
                className={`font-score bg-gradient-to-r bg-clip-text font-extrabold tracking-wide text-transparent ${cfg.textClass} ${cfg.accent}`}
              >
                {cfg.label}
              </motion.span>
              <div className="border-l border-white/12 pl-3">
                <p className="text-[10px] font-bold tracking-[0.16em] text-zinc-200 uppercase">
                  {cfg.sub}
                </p>
                {event.detail && (
                  <p className="mt-0.5 text-xs font-medium text-zinc-400">{event.detail}</p>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function TypingDots({ className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1 ${className}`} aria-label="Thinking">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="h-1.5 w-1.5 rounded-full bg-[#c6ff00]"
          animate={{ opacity: [0.3, 1, 0.3], y: [0, -3, 0] }}
          transition={{
            duration: 0.9,
            repeat: Infinity,
            delay: i * 0.16,
            ease: 'easeInOut',
          }}
        />
      ))}
    </span>
  );
}

export function Skeleton({ className = '' }) {
  return <div className={`skeleton-shimmer rounded-lg ${className}`} aria-hidden="true" />;
}

export function ScoreboardSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading live scoreboard"
      className="glass-panel rounded-xl border border-white/8 p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex gap-2">
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-5 w-24 rounded-full" />
          <Skeleton className="h-5 w-28 rounded-full" />
        </div>
        <Skeleton className="h-4 w-32" />
      </div>
      <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-3">
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-14 w-64" />
          <Skeleton className="h-4 w-56" />
        </div>
        <div className="grid grid-cols-3 gap-2.5 sm:min-w-[280px]">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3 border-t border-white/8 pt-4 sm:grid-cols-3">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="hidden h-12 w-full sm:block" />
      </div>
    </div>
  );
}

export function FeedSkeleton({ rows = 4 }) {
  return (
    <div className="space-y-2.5" role="status" aria-label="Loading deliveries">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="flex items-start gap-3 rounded-xl border border-white/6 bg-[#0b0d10] p-3.5"
        >
          <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="flex justify-between">
              <Skeleton className="h-3.5 w-36" />
              <Skeleton className="h-3 w-16" />
            </div>
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-4 w-20 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}
