import { motion } from 'framer-motion';
import { Radio } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useMatchSocket } from '../context/MatchSocketContext.jsx';
import { SPRING_SNAPPY } from './MotionPrimitives.jsx';
import { TeamLogo } from './TeamLogo.jsx';

/**
 * Horizontal switcher strip listing every in-progress live match so fans can hop
 * directly between live rooms (scoreboard, umpire calls, predictions, leaderboard,
 * chat, and Ask the Match) in one click.
 */
export function LiveMatchSwitcher({ className = '', navigateOnSwitch = true }) {
  const { liveMatches, matchId, setActiveMatchId, match: activeMatch } = useMatchSocket();
  const navigate = useNavigate();

  if (!Array.isArray(liveMatches) || liveMatches.length <= 1) {
    return null;
  }

  const handleSelect = (nextId) => {
    setActiveMatchId(nextId);
    if (navigateOnSwitch) {
      navigate(nextId === 'demo' ? '/live' : `/match/${encodeURIComponent(nextId)}`);
    }
  };

  return (
    <section
      aria-label="In-progress live matches"
      className={`overflow-x-auto pb-1 ${className}`}
    >
      <div className="flex w-max min-w-full items-center gap-2">
        <span className="hidden items-center gap-1.5 pr-1 font-mono text-[10px] font-bold tracking-[0.12em] text-[#FFA586] uppercase sm:inline-flex">
          <Radio className="h-3.5 w-3.5" aria-hidden="true" />
          Live Now
        </span>

        {liveMatches.map((item) => {
          const id = item.matchId;
          const isSelected = id === matchId;
          const sb = isSelected && activeMatch?.scoreboard ? activeMatch.scoreboard : item.scoreboard;
          const teamA = item.teams?.teamA;
          const teamB = item.teams?.teamB;

          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSelect(id)}
              aria-pressed={isSelected}
              className={`relative flex shrink-0 items-center gap-2.5 rounded-full border px-3 py-1.5 text-left transition-colors ${
                isSelected
                  ? 'border-[#FFA586]/60 text-white'
                  : 'border-[#384358] bg-[#242F49] text-slate-300 hover:border-[#FFA586]/40 hover:text-white'
              }`}
            >
              {isSelected && (
                <motion.span
                  layoutId="live-match-switcher-active"
                  transition={SPRING_SNAPPY}
                  className="absolute inset-0 rounded-full bg-[#541A2E]"
                />
              )}

              <div className="relative z-10 flex items-center -space-x-1">
                <TeamLogo code={teamA?.shortName} name={teamA?.name} size="xs" />
                <TeamLogo code={teamB?.shortName} name={teamB?.name} size="xs" />
              </div>

              <div className="relative z-10 min-w-0 leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#B51A2B] live-dot" />
                  <span className="font-display text-xs font-bold whitespace-nowrap">
                    {teamA?.shortName || 'A'} vs {teamB?.shortName || 'B'}
                  </span>
                  <span className="rounded bg-[#1B2438] px-1 py-0.5 font-mono text-[8px] font-bold text-[#FFA586] uppercase">
                    {item.format || 'T20'}
                  </span>
                </div>
                <p className="font-mono text-[10px] whitespace-nowrap text-slate-300 tabular-nums">
                  {sb
                    ? `${sb.battingShortName} ${sb.runs}/${sb.wickets} (${sb.overs})`
                    : 'Live now'}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
