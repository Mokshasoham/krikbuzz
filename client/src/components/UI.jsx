import { AlertCircle, RotateCw } from 'lucide-react';

export function Card({ children, className = '' }) {
  return (
    <div
      className={`surface-card rounded-xl border border-[#384358]/85 transition-colors duration-200 ${className}`}
    >
      {children}
    </div>
  );
}

export function SectionTitle({ icon: Icon, title, subtitle, action, tone = 'peach' }) {
  const toneClasses = {
    lime: 'bg-[#FFA586]/15 text-[#FFA586] border-[#FFA586]/35',
    emerald: 'bg-[#FFA586]/15 text-[#FFA586] border-[#FFA586]/35',
    peach: 'bg-[#FFA586]/15 text-[#FFA586] border-[#FFA586]/35',
    cyan: 'bg-[#384358]/80 text-[#FFA586] border-[#384358]',
    sky: 'bg-[#384358]/80 text-[#FFA586] border-[#384358]',
    steel: 'bg-[#384358]/80 text-slate-200 border-[#4a5771]',
    amber: 'bg-[#541A2E]/75 text-[#FFA586] border-[#FFA586]/30',
    burgundy: 'bg-[#541A2E]/75 text-[#FFA586] border-[#FFA586]/30',
    red: 'bg-[#B51A2B]/20 text-[#FFA586] border-[#B51A2B]/50',
    crimson: 'bg-[#B51A2B]/20 text-[#FFA586] border-[#B51A2B]/50',
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        {Icon && (
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
              toneClasses[tone] || toneClasses.peach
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
        <div className="absolute inset-0 rounded-full border-2 border-[#384358]" />
        <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-[#FFA586]" />
      </div>
      <p className="text-xs font-medium tracking-wide text-slate-400">{label}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#384358] bg-[#1B2438] px-6 py-9 text-center">
      {Icon && (
        <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-xl border border-[#384358] bg-[#1B2438] text-slate-500">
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
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#B51A2B]/65 bg-[#541A2E]/75 px-4 py-3 text-xs text-rose-100"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <AlertCircle className="h-4 w-4 shrink-0 text-[#FFA586]" aria-hidden="true" />
        <span className="font-medium">{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#B51A2B]/65 bg-[#541A2E]/75 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#541A2E]"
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
    peach: 'border-[#FFA586]/40 bg-[#FFA586]/12 text-[#FFA586]',
    crimson: 'border-[#B51A2B]/60 bg-[#B51A2B]/20 text-white',
    burgundy: 'border-[#FFA586]/30 bg-[#541A2E]/70 text-[#FFA586]',
    neutral: 'border-[#384358] bg-[#384358]/60 text-slate-200',
  };
  const dotColors = {
    peach: 'bg-[#FFA586]',
    crimson: 'bg-[#B51A2B]',
    burgundy: 'bg-[#FFA586]',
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
