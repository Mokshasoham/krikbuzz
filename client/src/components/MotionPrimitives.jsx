import { animate, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';

export const BROADCAST_EASE = [0.22, 1, 0.36, 1];
export const SPRING_SNAPPY = { type: 'spring', stiffness: 420, damping: 32, mass: 0.8 };
export const SPRING_GENTLE = { type: 'spring', stiffness: 280, damping: 28 };

export function PageTransition({ children, className = '' }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: BROADCAST_EASE }}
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
            staggerChildren: 0.04,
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
        hidden: { opacity: 0, y: 10 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.28, ease: BROADCAST_EASE },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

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
      duration: Math.min(0.5, 0.2 + Math.abs(to - from) * 0.03),
      ease: BROADCAST_EASE,
      onUpdate: (latest) => setDisplay(latest),
    });

    return () => controls.stop();
  }, [numeric]);

  const formatted = decimals > 0 ? display.toFixed(decimals) : Math.round(display);
  return <span className={`tabular-nums ${className}`}>{formatted}</span>;
}

export function TypingDots({ className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1 ${className}`} aria-label="Thinking">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="h-1.5 w-1.5 rounded-full bg-emerald-400"
          animate={{ opacity: [0.3, 1, 0.3], y: [0, -2, 0] }}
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
      className="surface-card rounded-xl border border-slate-800 p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex gap-2">
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-5 w-24 rounded-full" />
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
      <div className="mt-5">
        <Skeleton className="h-14 w-full" />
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
          className="flex items-start gap-3 rounded-xl border border-slate-800 bg-[#131821] p-3.5"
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
