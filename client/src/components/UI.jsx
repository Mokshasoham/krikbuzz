export function Card({ children, className = '' }) {
  return (
    <div
      className={`rounded-2xl border border-slate-800/80 bg-[#0b1220]/85 backdrop-blur-md shadow-[0_12px_36px_rgba(0,0,0,0.32)] ${className}`}
    >
      {children}
    </div>
  );
}

export function SectionTitle({ icon: Icon, title, subtitle, action }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        {Icon && (
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-400 border border-emerald-500/20">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </div>
        )}
        <div>
          <h2 className="font-display text-base font-semibold tracking-tight text-white">
            {title}
          </h2>
          {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

export function LoadingSpinner({ label = 'Loading live feed...' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-slate-400" role="status">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-700 border-t-emerald-400" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-800 bg-slate-900/30 px-6 py-10 text-center">
      {Icon && <Icon className="h-8 w-8 text-slate-600" aria-hidden="true" />}
      <p className="text-sm font-medium text-slate-200">{title}</p>
      {description && <p className="max-w-sm text-xs text-slate-400">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
    >
      <span>{message}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-lg border border-rose-400/40 bg-rose-500/20 px-3 py-1 text-xs font-medium text-rose-100 hover:bg-rose-500/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400"
        >
          Retry
        </button>
      )}
    </div>
  );
}
