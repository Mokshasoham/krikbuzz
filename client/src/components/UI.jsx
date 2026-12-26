import { AlertCircle, RotateCw } from 'lucide-react';

export function Card({ children, className = '' }) {
  return (
    <div
      className={`surface-card rounded-xl border border-slate-800/90 transition-colors duration-200 ${className}`}
    >
      {children}
    </div>
  );
}

export function SectionTitle({ icon: Icon, title, subtitle, action, tone = 'emerald' }) {
  const toneClasses = {
    lime: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    emerald: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    cyan: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
    sky: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
    amber: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    red: 'bg-red-500/10 text-red-400 border-red-500/20',
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        {Icon && (
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
              toneClasses[tone] || toneClasses.emerald
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </div>
        )}
        <div className="min-w-0">
          <h2 className="font-display truncate text-[15px] font-semibold tracking-tight text-white">
            {title}
          </h2>
          {subtitle && <p className="text-[11px] leading-snug text-slate-400">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

export function LoadingSpinner({ label = 'Loading live feed...' }) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-3 py-10 text-slate-400"
      role="status"
    >
      <div className="relative h-7 w-7">
        <div className="absolute inset-0 rounded-full border-2 border-slate-700" />
        <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-emerald-500" />
      </div>
      <p className="text-xs font-medium tracking-wide text-slate-400">{label}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-800 bg-[#0f131b] px-6 py-9 text-center">
      {Icon && (
        <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-500">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      )}
      <p className="text-sm font-medium text-slate-200">{title}</p>
      {description && <p className="max-w-xs text-xs leading-relaxed text-slate-400">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs text-red-200"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <AlertCircle className="h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
        <span className="font-medium">{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/15 px-3 py-1.5 text-[11px] font-semibold text-red-100 transition hover:bg-red-500/25"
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
    emerald: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
    sky: 'border-sky-500/30 bg-sky-500/10 text-sky-400',
    amber: 'border-amber-500/30 bg-amber-500/10 text-amber-400',
    red: 'border-red-500/30 bg-red-500/10 text-red-400',
    neutral: 'border-slate-700 bg-slate-800/70 text-slate-300',
  };
  const dotColors = {
    emerald: 'bg-emerald-500',
    sky: 'bg-sky-400',
    amber: 'bg-amber-400',
    red: 'bg-red-500',
    neutral: 'bg-slate-400',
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
