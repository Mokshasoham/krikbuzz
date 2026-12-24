import { RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';

const STATUS_STYLES = {
  live: {
    label: 'LIVE WS',
    dot: 'bg-[#c6ff00] live-dot',
    pill: 'border-[#c6ff00]/30 bg-[#c6ff00]/[0.08] text-[#d6ff4d]',
    Icon: Wifi,
  },
  syncing: {
    label: 'SYNCING',
    dot: 'bg-[#00e5ff] animate-pulse',
    pill: 'border-[#00e5ff]/30 bg-[#00e5ff]/[0.09] text-[#66f0ff]',
    Icon: RefreshCw,
  },
  connecting: {
    label: 'CONNECTING',
    dot: 'bg-[#ffb800] animate-pulse',
    pill: 'border-[#ffb800]/30 bg-[#ffb800]/[0.09] text-[#ffd15c]',
    Icon: RefreshCw,
  },
  reconnecting: {
    label: 'RECONNECTING',
    dot: 'bg-[#ffb800] animate-pulse',
    pill: 'border-[#ffb800]/30 bg-[#ffb800]/[0.09] text-[#ffd15c]',
    Icon: RefreshCw,
  },
  offline: {
    label: 'OFFLINE',
    dot: 'bg-[#ff3b5c]',
    pill: 'border-[#ff3b5c]/35 bg-[#ff3b5c]/10 text-[#ff7a92]',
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
          ? `Connected to native WebSocket. Last sequence: #${lastSeq}`
          : 'Click to reconnect WebSocket'
      }
      aria-label={`WebSocket status ${cfg.label}, sequence ${lastSeq}`}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold tracking-[0.1em] uppercase transition ${cfg.pill} ${
        connectionStatus !== 'live' ? 'cursor-pointer hover:brightness-115' : 'cursor-default'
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
        <span className="hidden border-l border-white/10 pl-1.5 font-mono text-[10px] opacity-85 sm:inline tabular-nums">
          #{lastSeq}
        </span>
      )}
    </button>
  );
}
