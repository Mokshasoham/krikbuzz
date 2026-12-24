import { AlertCircle, RotateCw } from 'lucide-react';

export function Card({ children, className = '' }) {
  return (
    <div
      className={`glass-panel rounded-xl border border-white/[0.08] transition-colors duration-200 ${className}`}
    >
      {children}
    </div>
  );
}

export function SectionTitle({ icon: Icon, title, subtitle, action, tone = 'lime' }) {
  const toneClasses = {
    lime: 'bg-[#c6ff00]/10 text-[#c6ff00] border-[#c6ff00]/25',
    cyan: 'bg-[#00e5ff]/10 text-[#00e5ff] border-[#00e5ff]/25',
    amber: 'bg-[#ffb800]/10 text-[#ffb800] border-[#ffb800]/25',
    red: 'bg-[#ff3b5c]/10 text-[#ff6b85] border-[#ff3b5c]/25',
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        {Icon && (
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
              toneClasses[tone] || toneClasses.lime
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </div>
        )}
        <div className="min-w-0">
          <h2 className="font-display truncate text-[15px] font-semibold tracking-tight text-white">
            {title}
          </h2>
          {subtitle && <p className="text-[11px] leading-snug text-zinc-400">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

export function LoadingSpinner({ label = 'Loading live feed...' }) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-3 py-10 text-zinc-400"
      role="status"
    >
      <div className="relative h-7 w-7">
        <div className="absolute inset-0 rounded-full border-2 border-white/10" />
        <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-[#c6ff00]" />
      </div>
      <p className="text-xs font-medium tracking-wide text-zinc-400">{label}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/10 bg-[#090a0d]/70 px-6 py-9 text-center">
      {Icon && (
        <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-xl border border-white/8 bg-white/[0.03] text-zinc-500">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      )}
      <p className="text-sm font-medium text-zinc-200">{title}</p>
      {description && <p className="max-w-xs text-xs leading-relaxed text-zinc-500">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#ff3b5c]/35 bg-[#ff3b5c]/10 px-4 py-3 text-xs text-rose-200"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <AlertCircle className="h-4 w-4 shrink-0 text-[#ff3b5c]" aria-hidden="true" />
        <span className="font-medium">{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#ff3b5c]/40 bg-[#ff3b5c]/15 px-3 py-1.5 text-[11px] font-semibold text-rose-100 transition hover:bg-[#ff3b5c]/25"
        >
          <RotateCw className="h-3 w-3" aria-hidden="true" />
          Retry
        </button>
      )}
    </div>
  );
}

export function StatusPill({ children, tone = 'neutral', dot = false, pulse = false, className = '' }) {
  const tones = {
    lime: 'border-[#c6ff00]/30 bg-[#c6ff00]/10 text-[#d4ff47]',
    cyan: 'border-[#00e5ff]/30 bg-[#00e5ff]/10 text-[#66f0ff]',
    amber: 'border-[#ffb800]/30 bg-[#ffb800]/10 text-[#ffd15c]',
    red: 'border-[#ff3b5c]/35 bg-[#ff3b5c]/12 text-[#ff7a92]',
    neutral: 'border-white/10 bg-white/[0.04] text-zinc-300',
  };
  const dotColors = {
    lime: 'bg-[#c6ff00]',
    cyan: 'bg-[#00e5ff]',
    amber: 'bg-[#ffb800]',
    red: 'bg-[#ff3b5c]',
    neutral: 'bg-zinc-400',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.08em] uppercase ${
        tones[tone] || tones.neutral
      } ${className}`}
    >
      {dot && (
        <span
          className={`h-1.5 w-1.5 rounded-full ${dotColors[tone] || dotColors.neutral} ${
            pulse ? 'live-dot' : ''
          }`}
        />
      )}
      {children}
    </span>
  );
}
