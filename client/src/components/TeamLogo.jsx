import { useState } from 'react';

const TEAM_LOGOS = {
  IND: '/logos/ind.svg',
  AUS: '/logos/aus.svg',
};

function resolveTeamKey(code = '', name = '') {
  const raw = String(code || name || '').trim().toUpperCase();
  if (raw === 'IND' || raw.includes('INDIA')) return 'IND';
  if (raw === 'AUS' || raw.includes('AUSTRALIA')) return 'AUS';
  return raw.slice(0, 3) || 'TM';
}

/**
 * Renders the current bundled official vector crest for India (BCCI 2024 emblem)
 * and Australia (Cricket Australia emblem), with a clean fallback badge for other teams.
 */
export function TeamLogo({ code = '', name = '', size = 'md', className = '' }) {
  const [imgFailed, setImgFailed] = useState(false);
  const key = resolveTeamKey(code, name);
  const src = TEAM_LOGOS[key];
  const alt = key === 'IND' ? 'India cricket team logo' : key === 'AUS' ? 'Australia cricket team logo' : `${name || code || 'Team'} logo`;

  const sizes = {
    xs: 'h-6 w-6',
    sm: 'h-8 w-8',
    md: 'h-10 w-10',
    lg: 'h-12 w-12',
    xl: 'h-16 w-16',
  };

  if (src && !imgFailed) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-full bg-slate-100/95 p-0.5 ring-1 ring-white/15 ${
          sizes[size] || sizes.md
        } ${className}`}
      >
        <img
          src={src}
          alt={alt}
          loading="eager"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-contain"
        />
      </span>
    );
  }

  return (
    <span
      role="img"
      aria-label={alt}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-slate-700 bg-slate-800 font-score text-[11px] font-bold tracking-wide text-slate-100 ${
        sizes[size] || sizes.md
      } ${className}`}
    >
      {key}
    </span>
  );
}
