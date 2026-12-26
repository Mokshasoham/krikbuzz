import { useState } from 'react';

/**
 * Stored local team crest registry (`client/public/logos/`).
 * Keeping logos bundled locally guarantees instant, flicker-free rendering
 * across live, upcoming, and completed international & BBL fixtures.
 */
export const TEAM_LOGOS = {
  IND: '/logos/ind.svg',
  AUS: '/logos/aus.svg',
  NZ: '/logos/nz.png',
  SA: '/logos/sa.svg',
  ENG: '/logos/eng.svg',
  SL: '/logos/sl.svg',
  ZIM: '/logos/zim.svg',
  PAK: '/logos/pak.svg',
  WI: '/logos/wi.png',
  BAN: '/logos/ban.png',
  THU: '/logos/thu.png',
  REN: '/logos/ren.svg',
  HEA: '/logos/hea.svg',
  STR: '/logos/str.png',
  HUR: '/logos/hur.svg',
  STA: '/logos/sta.svg',
  SCO: '/logos/sco.png',
  SIX: '/logos/six.svg',
};

const TEAM_LABELS = {
  IND: 'India',
  AUS: 'Australia',
  NZ: 'New Zealand',
  SA: 'South Africa',
  ENG: 'England',
  SL: 'Sri Lanka',
  ZIM: 'Zimbabwe',
  PAK: 'Pakistan',
  WI: 'West Indies',
  BAN: 'Bangladesh',
  THU: 'Sydney Thunder',
  REN: 'Melbourne Renegades',
  HEA: 'Brisbane Heat',
  STR: 'Adelaide Strikers',
  HUR: 'Hobart Hurricanes',
  STA: 'Melbourne Stars',
  SCO: 'Perth Scorchers',
  SIX: 'Sydney Sixers',
};

const TEAM_FALLBACK_COLORS = {
  AFG: 'bg-[#1f3d7a] border-[#385da8] text-white',
  IRE: 'bg-[#1d5e3b] border-[#2c8a56] text-white',
  SCO: 'bg-[#5a2b0d] border-[#c2591a] text-white',
  NED: 'bg-[#8a3c0e] border-[#c95f1e] text-white',
  NAM: 'bg-[#1d3266] border-[#325199] text-white',
};

function resolveTeamKey(code = '', name = '') {
  const c = String(code || '').trim().toUpperCase();
  const n = String(name || '').trim().toUpperCase();

  // Direct short-code & common cricket alias lookup
  if (TEAM_LOGOS[c]) return c;
  if (c === 'RSA' || c === 'SAF') return 'SA';
  if (c === 'NZL' || c === 'BC') return 'NZ';
  if (c === 'SRI' || c === 'LKA') return 'SL';
  if (c === 'WIN' || c === 'CWI') return 'WI';
  if (c === 'BGD') return 'BAN';
  if (c === 'ST' || c === 'SYT') return 'THU';
  if (c === 'MR' || c === 'MLR') return 'REN';
  if (c === 'BH' || c === 'BRH') return 'HEA';
  if (c === 'AS' || c === 'ADS') return 'STR';
  if (c === 'HH' || c === 'HBH') return 'HUR';
  if (c === 'MS' || c === 'MLS') return 'STA';
  if (c === 'PS' || c === 'PRS') return 'SCO';
  if (c === 'SS' || c === 'SYS') return 'SIX';

  // Full-name match fallback
  const hay = `${n} ${c}`;
  if (hay.includes('INDIA')) return 'IND';
  if (hay.includes('AUSTRALIA')) return 'AUS';
  if (hay.includes('NEW ZEALAND') || hay.includes('BLACK CAPS')) return 'NZ';
  if (hay.includes('SOUTH AFRICA') || hay.includes('PROTEAS')) return 'SA';
  if (hay.includes('ENGLAND')) return 'ENG';
  if (hay.includes('SRI LANKA')) return 'SL';
  if (hay.includes('ZIMBABWE')) return 'ZIM';
  if (hay.includes('PAKISTAN')) return 'PAK';
  if (hay.includes('WEST INDIES') || hay.includes('WINDIES')) return 'WI';
  if (hay.includes('BANGLADESH')) return 'BAN';
  if (hay.includes('THUNDER')) return 'THU';
  if (hay.includes('RENEGADES')) return 'REN';
  if (hay.includes('HEAT')) return 'HEA';
  if (hay.includes('STRIKERS')) return 'STR';
  if (hay.includes('HURRICANES')) return 'HUR';
  if (hay.includes('STARS')) return 'STA';
  if (hay.includes('SCORCHERS')) return 'SCO';
  if (hay.includes('SIXERS')) return 'SIX';

  return c.slice(0, 3) || n.slice(0, 3) || 'TM';
}

/**
 * Renders the locally stored official team crest SVG/PNG for international and BBL teams,
 * with a clean styled monogram badge for any other team.
 */
export function TeamLogo({ code = '', name = '', size = 'md', className = '' }) {
  const [imgFailed, setImgFailed] = useState(false);
  const key = resolveTeamKey(code, name);
  const src = TEAM_LOGOS[key];
  const label = TEAM_LABELS[key] || name || code || 'Team';
  const alt = `${label} cricket team logo`;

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
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100/95 p-0.5 ring-1 ring-white/15 ${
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

  const fallbackTone =
    TEAM_FALLBACK_COLORS[key] || 'border-[#384358] bg-[#1B2438] text-[#FFA586]';

  return (
    <span
      role="img"
      aria-label={alt}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border font-score text-[11px] font-bold tracking-wide ${fallbackTone} ${
        sizes[size] || sizes.md
      } ${className}`}
    >
      {key}
    </span>
  );
}
