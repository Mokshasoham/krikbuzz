import { useId } from 'react';

/**
 * Crisp matte vector cricket team crests (no neon, no external hotlinks).
 */
export function TeamLogo({ code = '', name = '', size = 'md', className = '' }) {
  const uid = useId().replace(/:/g, '');
  const raw = String(code || name || '').trim().toUpperCase();
  const isIndia = raw === 'IND' || raw.includes('INDIA');
  const isAustralia = raw === 'AUS' || raw.includes('AUSTRALIA');
  const label = isIndia ? 'IND' : isAustralia ? 'AUS' : (code || name || 'TM').slice(0, 3).toUpperCase();

  const sizes = {
    xs: 'h-6 w-6',
    sm: 'h-8 w-8',
    md: 'h-10 w-10',
    lg: 'h-12 w-12',
    xl: 'h-16 w-16',
  };

  if (isIndia) {
    const clipId = `ind-shield-${uid}`;
    return (
      <svg
        viewBox="0 0 64 64"
        className={`shrink-0 ${sizes[size] || sizes.md} ${className}`}
        role="img"
        aria-label="India team emblem"
      >
        <defs>
          <clipPath id={clipId}>
            <path d="M32 4 L56 12 V31 C56 46 45 55 32 60 C19 55 8 46 8 31 V12 Z" />
          </clipPath>
        </defs>
        <path
          d="M32 2 L58 11 V31 C58 47.5 46 56.8 32 62 C18 56.8 6 47.5 6 31 V11 Z"
          fill="#0f172a"
          stroke="#cbd5e1"
          strokeWidth="1.5"
          strokeOpacity="0.45"
        />
        <g clipPath={`url(#${clipId})`}>
          {/* Classic Indian cricket navy body */}
          <rect x="6" y="4" width="52" height="58" fill="#1e3a8a" />
          {/* Top saffron band */}
          <rect x="6" y="4" width="52" height="10" fill="#ea580c" />
          {/* Thin white divider */}
          <rect x="6" y="14" width="52" height="3" fill="#f8fafc" />
          {/* Subtle green bottom band */}
          <rect x="6" y="51" width="52" height="12" fill="#15803d" />
          {/* Minimalist wheel motif */}
          <circle cx="32" cy="24" r="5" fill="none" stroke="#f8fafc" strokeWidth="1.4" opacity="0.85" />
          <circle cx="32" cy="24" r="1.4" fill="#f8fafc" opacity="0.9" />
          <line x1="32" y1="19" x2="32" y2="29" stroke="#f8fafc" strokeWidth="0.9" opacity="0.7" />
          <line x1="27" y1="24" x2="37" y2="24" stroke="#f8fafc" strokeWidth="0.9" opacity="0.7" />
          <line x1="28.5" y1="20.5" x2="35.5" y2="27.5" stroke="#f8fafc" strokeWidth="0.9" opacity="0.7" />
          <line x1="35.5" y1="20.5" x2="28.5" y2="27.5" stroke="#f8fafc" strokeWidth="0.9" opacity="0.7" />
        </g>
        <text
          x="32"
          y="45"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="14"
          fontWeight="800"
          fontFamily="Barlow Condensed, Space Grotesk, sans-serif"
          letterSpacing="0.8"
        >
          IND
        </text>
      </svg>
    );
  }

  if (isAustralia) {
    const clipId = `aus-shield-${uid}`;
    return (
      <svg
        viewBox="0 0 64 64"
        className={`shrink-0 ${sizes[size] || sizes.md} ${className}`}
        role="img"
        aria-label="Australia team emblem"
      >
        <defs>
          <clipPath id={clipId}>
            <path d="M32 4 L56 12 V31 C56 46 45 55 32 60 C19 55 8 46 8 31 V12 Z" />
          </clipPath>
        </defs>
        <path
          d="M32 2 L58 11 V31 C58 47.5 46 56.8 32 62 C18 56.8 6 47.5 6 31 V11 Z"
          fill="#0f172a"
          stroke="#eab308"
          strokeWidth="1.5"
          strokeOpacity="0.65"
        />
        <g clipPath={`url(#${clipId})`}>
          {/* Classic baggy green body */}
          <rect x="6" y="4" width="52" height="58" fill="#14532d" />
          {/* Championship gold top band */}
          <rect x="6" y="4" width="52" height="10" fill="#eab308" />
          {/* Subtle gold diagonal sash */}
          <path d="M6 52 L58 44 L58 62 L6 62 Z" fill="#ca8a04" opacity="0.92" />
          {/* Minimal Southern Cross stars */}
          <circle cx="32" cy="20" r="2.2" fill="#fef08a" />
          <circle cx="24" cy="25" r="1.5" fill="#fef08a" />
          <circle cx="40" cy="24" r="1.5" fill="#fef08a" />
          <circle cx="36" cy="29" r="1.3" fill="#fef08a" />
          <circle cx="28" cy="30" r="1.1" fill="#fef08a" />
        </g>
        <text
          x="32"
          y="45"
          textAnchor="middle"
          fill="#fef9c3"
          fontSize="14"
          fontWeight="800"
          fontFamily="Barlow Condensed, Space Grotesk, sans-serif"
          letterSpacing="0.8"
        >
          AUS
        </text>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 64 64"
      className={`shrink-0 ${sizes[size] || sizes.md} ${className}`}
      role="img"
      aria-label={`${name || code || 'Team'} emblem`}
    >
      <path
        d="M32 2 L58 11 V31 C58 47.5 46 56.8 32 62 C18 56.8 6 47.5 6 31 V11 Z"
        fill="#1e293b"
        stroke="#64748b"
        strokeWidth="1.5"
      />
      <rect x="18" y="16" width="28" height="4" rx="2" fill="#16a34a" />
      <text
        x="32"
        y="42"
        textAnchor="middle"
        fill="#f8fafc"
        fontSize="14"
        fontWeight="800"
        fontFamily="Barlow Condensed, Space Grotesk, sans-serif"
        letterSpacing="0.6"
      >
        {label}
      </text>
    </svg>
  );
}
