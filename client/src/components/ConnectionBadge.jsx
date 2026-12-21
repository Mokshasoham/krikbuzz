import { RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';

const STATUS_STYLES = {
  live: {
    label: 'LIVE WS',
    dot: 'bg-emerald-400 live-dot',
    pill: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300',
    Icon: Wifi,
  },
  syncing: {
    label: 'SYNCING',
    dot: 'bg-sky-400 animate-pulse',
    pill: 'border-sky-500/35 bg-sky-500/12 text-sky-300',
    Icon: RefreshCw,
  },
  connecting: {
    label: 'CONNECTING',
    dot: 'bg-amber-400 animate-pulse',
    pill: 'border-amber-500/35 bg-amber-500/12 text-amber-300',
    Icon: RefreshCw,
  },
  reconnecting: {
    label: 'RECONNECTING',
    dot: 'bg-amber-400 animate-pulse',
    pill: 'border-amber-500/35 bg-amber-500/12 text-amber-300',
    Icon: RefreshCw,
  },
  offline: {
    label: 'OFFLINE',
    dot: 'bg-rose-400',
    pill: 'border-rose-500/35 bg-rose-500/12 text-rose-300',
    Icon: WifiOff,
  },
};

export function ConnectionBadge({ showSeq = true, compact = false }) {
  const { connectionStatus, lastSeq, forceReconnect } = useMatchSocket();
  const cfg = STATUS_STYLES[connectionStatus] || STATUS_STYLES.connecting;
  const Icon = cfg.Icon;

  return (
    <button
      type="button"
      onClick={connectionStatus !== 'live' ? forceReconnect : undefined}
      title={
        connectionStatus === 'live'
          ? `Connected to native WebSocket. Last sequence: ${lastSeq}`
          : 'Click to reconnect WebSocket'
      }
      aria-label={`WebSocket status ${cfg.label}, sequence ${lastSeq}`}
      className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-wider uppercase transition ${cfg.pill} ${
        connectionStatus !== 'live' ? 'cursor-pointer hover:brightness-110' : 'cursor-default'
      }`}
    >
      <span className={`h-2 w-2 rounded-full ${cfg.dot}`} />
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
        <span className="hidden font-mono text-[10px] opacity-80 sm:inline tabular-nums">
          #{lastSeq}
        </span>
      )}
    </button>
  );
}
