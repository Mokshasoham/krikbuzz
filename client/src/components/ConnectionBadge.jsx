import { RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';

const STATUS_STYLES = {
  live: {
    label: 'LIVE',
    dot: 'bg-[#B51A2B] live-dot',
    pill: 'border-[#FFA586]/40 bg-[#FFA586]/12 text-[#FFA586]',
    Icon: Wifi,
  },
  syncing: {
    label: 'SYNCING',
    dot: 'bg-[#FFA586] animate-pulse',
    pill: 'border-[#384358] bg-[#384358]/60 text-[#FFA586]',
    Icon: RefreshCw,
  },
  connecting: {
    label: 'CONNECTING',
    dot: 'bg-[#FFA586] animate-pulse',
    pill: 'border-[#FFA586]/35 bg-[#541A2E]/60 text-[#FFA586]',
    Icon: RefreshCw,
  },
  reconnecting: {
    label: 'RECONNECTING',
    dot: 'bg-[#FFA586] animate-pulse',
    pill: 'border-[#FFA586]/35 bg-[#541A2E]/60 text-[#FFA586]',
    Icon: RefreshCw,
  },
  offline: {
    label: 'OFFLINE',
    dot: 'bg-[#B51A2B]',
    pill: 'border-[#B51A2B]/65 bg-[#541A2E]/75 text-[#FFA586]',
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
        <span className="hidden border-l border-[#384358] pl-1.5 font-mono text-[10px] opacity-85 sm:inline tabular-nums">
          #{lastSeq}
        </span>
      )}
    </button>
  );
}
