import { RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';

const STATUS_STYLES = {
  live: {
    label: 'LIVE',
    dot: 'bg-emerald-500 live-dot',
    pill: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
    Icon: Wifi,
  },
  syncing: {
    label: 'SYNCING',
    dot: 'bg-sky-400 animate-pulse',
    pill: 'border-sky-500/30 bg-sky-500/10 text-sky-400',
    Icon: RefreshCw,
  },
  connecting: {
    label: 'CONNECTING',
    dot: 'bg-amber-400 animate-pulse',
    pill: 'border-amber-500/30 bg-amber-500/10 text-amber-400',
    Icon: RefreshCw,
  },
  reconnecting: {
    label: 'RECONNECTING',
    dot: 'bg-amber-400 animate-pulse',
    pill: 'border-amber-500/30 bg-amber-500/10 text-amber-400',
    Icon: RefreshCw,
  },
  offline: {
    label: 'OFFLINE',
    dot: 'bg-red-500',
    pill: 'border-red-500/30 bg-red-500/10 text-red-400',
    Icon: WifiOff,
  },
};

export function ConnectionBadge({ showSeq = false, compact = false }) {
  const { connectionStatus, lastSeq, forceReconnect } = useMatchSocket();
  const cfg = STATUS_STYLES[connectionStatus] || STATUS_STYLES.connecting;
  const Icon = cfg.Icon;

  return (
    <button
      type="button"
      onClick={connectionStatus !== 'live' ? forceReconnect : undefined}
      title={
        connectionStatus === 'live'
          ? 'Connected to live match updates'
          : 'Click to reconnect to live match updates'
      }
      aria-label={`Match feed status ${cfg.label}`}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold tracking-[0.1em] uppercase transition ${cfg.pill} ${
        connectionStatus !== 'live' ? 'cursor-pointer hover:brightness-110' : 'cursor-default'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      <Icon
        className={`h-3 w-3 ${
          connectionStatus === 'reconnecting' || connectionStatus === 'syncing'
            ? 'animate-spin'
            : ''
        }`}
        aria-hidden="true"
      />
      <span>{compact && connectionStatus === 'live' ? 'LIVE' : cfg.label}</span>
      {showSeq && (
        <span className="hidden border-l border-slate-700 pl-1.5 font-mono text-[10px] opacity-85 sm:inline tabular-nums">
          #{lastSeq}
        </span>
      )}
    </button>
  );
}
