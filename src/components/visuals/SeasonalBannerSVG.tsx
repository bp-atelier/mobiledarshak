import { useId } from 'react';

export interface RituInfo {
  key: 'vasanta' | 'grishma' | 'varsha' | 'sharad' | 'hemanta' | 'shishira';
  nameEn: string;
  nameHi: string;
}

/**
 * Maps a Gregorian month (1..12) to its corresponding traditional Indian Ritu (season).
 */
export function getRituForMonth(month: number): RituInfo {
  const m = ((Math.round(month) - 1) % 12 + 12) % 12 + 1;
  if (m === 3 || m === 4) {
    return { key: 'vasanta', nameEn: 'Vasanta (Spring)', nameHi: 'वसंत ऋतु' };
  }
  if (m === 5 || m === 6) {
    return { key: 'grishma', nameEn: 'Grishma (Summer)', nameHi: 'ग्रीष्म ऋतु' };
  }
  if (m === 7 || m === 8) {
    return { key: 'varsha', nameEn: 'Varsha (Monsoon)', nameHi: 'वर्षा ऋतु' };
  }
  if (m === 9 || m === 10) {
    return { key: 'sharad', nameEn: 'Sharad (Autumn)', nameHi: 'शरद ऋतु' };
  }
  if (m === 11 || m === 12) {
    return { key: 'hemanta', nameEn: 'Hemanta (Pre-Winter)', nameHi: 'हेमंत ऋतु' };
  }
  return { key: 'shishira', nameEn: 'Shishira (Winter)', nameHi: 'शिशिर ऋतु' };
}

interface MonthPalette {
  skyTop: string;
  skyBottom: string;
  hillBack: string;
  hillFront: string;
  celestial: string;
  accent: string;
  celestialX: number;
  celestialY: number;
  motif: 'winter' | 'blossom' | 'sun' | 'rain' | 'moon' | 'mist';
}

const LIGHT_MONTHS: Record<number, MonthPalette> = {
  1: { skyTop: '#DFE8F5', skyBottom: '#FAF4E8', hillBack: '#C4D0E2', hillFront: '#A4B5CE', celestial: '#F2C166', accent: '#7D92B2', celestialX: 490, celestialY: 62, motif: 'winter' },
  2: { skyTop: '#E4EAF4', skyBottom: '#FBF1E3', hillBack: '#C8D0DF', hillFront: '#ADB9CD', celestial: '#F4C97A', accent: '#D98A4E', celestialX: 470, celestialY: 54, motif: 'winter' },
  3: { skyTop: '#FDE8DC', skyBottom: '#FAF6EE', hillBack: '#ECCBB8', hillFront: '#DFAB8E', celestial: '#E88B44', accent: '#D95D39', celestialX: 498, celestialY: 52, motif: 'blossom' },
  4: { skyTop: '#FDEFD3', skyBottom: '#FAF6EE', hillBack: '#E8CFA6', hillFront: '#D8B37C', celestial: '#E69F2C', accent: '#C84B31', celestialX: 515, celestialY: 46, motif: 'blossom' },
  5: { skyTop: '#FDE3C2', skyBottom: '#FAF1DC', hillBack: '#E8BD88', hillFront: '#D69D5E', celestial: '#EC8A1E', accent: '#C84B31', celestialX: 492, celestialY: 42, motif: 'sun' },
  6: { skyTop: '#FCE0BA', skyBottom: '#F8ECD5', hillBack: '#DCB380', hillFront: '#C69158', celestial: '#E67A1E', accent: '#B85426', celestialX: 468, celestialY: 48, motif: 'sun' },
  7: { skyTop: '#CFDCEB', skyBottom: '#EDF2F6', hillBack: '#9EB8B3', hillFront: '#70948B', celestial: '#E2E9F2', accent: '#4C7C9B', celestialX: 486, celestialY: 46, motif: 'rain' },
  8: { skyTop: '#C9D9D7', skyBottom: '#ECF2EE', hillBack: '#95B5A6', hillFront: '#648F7E', celestial: '#E8EFEA', accent: '#1E7E5A', celestialX: 505, celestialY: 50, motif: 'rain' },
  9: { skyTop: '#DCE7F2', skyBottom: '#FAF3E6', hillBack: '#C9C4B4', hillFront: '#A8A392', celestial: '#FFF2CC', accent: '#D99B26', celestialX: 512, celestialY: 44, motif: 'moon' },
  10: { skyTop: '#EDE0CE', skyBottom: '#FAF5EC', hillBack: '#D8BFA0', hillFront: '#BF9E78', celestial: '#FFE9B5', accent: '#C84B31', celestialX: 485, celestialY: 42, motif: 'moon' },
  11: { skyTop: '#DFE0EE', skyBottom: '#F7EFE3', hillBack: '#C0BBD1', hillFront: '#9F97B3', celestial: '#F5D28A', accent: '#D98A1A', celestialX: 504, celestialY: 50, motif: 'mist' },
  12: { skyTop: '#D4DFEE', skyBottom: '#F4F1EC', hillBack: '#AEBCD0', hillFront: '#889BB5', celestial: '#F7E0A3', accent: '#6B7E9E', celestialX: 478, celestialY: 56, motif: 'mist' },
};

const DARK_MONTHS: Record<number, MonthPalette> = {
  1: { skyTop: '#0E1730', skyBottom: '#1B2847', hillBack: '#1F2F52', hillFront: '#15203A', celestial: '#E5C57B', accent: '#8FA9D4', celestialX: 490, celestialY: 60, motif: 'winter' },
  2: { skyTop: '#121A34', skyBottom: '#232B4A', hillBack: '#263052', hillFront: '#181F38', celestial: '#ECCB82', accent: '#D99A6C', celestialX: 470, celestialY: 54, motif: 'winter' },
  3: { skyTop: '#24182E', skyBottom: '#352236', hillBack: '#3F283D', hillFront: '#271A2B', celestial: '#F09D67', accent: '#F08A5D', celestialX: 498, celestialY: 52, motif: 'blossom' },
  4: { skyTop: '#261D2C', skyBottom: '#3A2830', hillBack: '#453035', hillFront: '#2A1D22', celestial: '#F2BC61', accent: '#E5B95C', celestialX: 515, celestialY: 46, motif: 'blossom' },
  5: { skyTop: '#2A1D1C', skyBottom: '#422820', hillBack: '#4A2C22', hillFront: '#2E1B16', celestial: '#F29A49', accent: '#F08A5D', celestialX: 492, celestialY: 42, motif: 'sun' },
  6: { skyTop: '#281A1C', skyBottom: '#3B2521', hillBack: '#422A25', hillFront: '#291917', celestial: '#EC8546', accent: '#E5B95C', celestialX: 468, celestialY: 48, motif: 'sun' },
  7: { skyTop: '#0E1C2A', skyBottom: '#162C3B', hillBack: '#1B3642', hillFront: '#11232C', celestial: '#B6D0E0', accent: '#5FA8C4', celestialX: 486, celestialY: 46, motif: 'rain' },
  8: { skyTop: '#0D1E22', skyBottom: '#152F31', hillBack: '#1A3B3A', hillFront: '#102627', celestial: '#C5DDD8', accent: '#3DD598', celestialX: 505, celestialY: 50, motif: 'rain' },
  9: { skyTop: '#121B33', skyBottom: '#222A46', hillBack: '#272F4D', hillFront: '#171D33', celestial: '#F5E3AF', accent: '#E5B95C', celestialX: 512, celestialY: 44, motif: 'moon' },
  10: { skyTop: '#1E1A2E', skyBottom: '#332539', hillBack: '#392A3D', hillFront: '#211828', celestial: '#F7D994', accent: '#F08A5D', celestialX: 485, celestialY: 42, motif: 'moon' },
  11: { skyTop: '#14172E', skyBottom: '#252340', hillBack: '#2B2846', hillFront: '#18162D', celestial: '#E8C57B', accent: '#E5B95C', celestialX: 504, celestialY: 50, motif: 'mist' },
  12: { skyTop: '#0C1428', skyBottom: '#18243E', hillBack: '#1D2B4A', hillFront: '#121B31', celestial: '#EAD090', accent: '#9AB2D9', celestialX: 478, celestialY: 56, motif: 'mist' },
};

export interface SeasonalBannerSVGProps {
  /** Gregorian month number (1–12) */
  month: number;
  /** Compact height variant for Calendar header strips */
  compact?: boolean;
  /** Active visual theme */
  theme?: 'light' | 'dark';
  className?: string;
}

/**
 * 12 lightweight layered SVG seasonal banners mapped to the 6 Indian Ritus
 * (Vasanta, Grishma, Varsha, Sharad, Hemanta, Shishira).
 */
export function SeasonalBannerSVG({
  month,
  compact = false,
  theme = 'light',
  className = '',
}: SeasonalBannerSVGProps) {
  const uid = useId().replace(/:/g, '');
  const m = ((Math.round(month) - 1) % 12 + 12) % 12 + 1;
  const p = (theme === 'dark' ? DARK_MONTHS : LIGHT_MONTHS)[m];
  const ritu = getRituForMonth(m);
  const gradId = `md-season-sky-${uid}`;
  const glowId = `md-season-glow-${uid}`;

  return (
    <svg
      viewBox="0 0 640 140"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={`${ritu.nameEn} seasonal banner`}
      className={`block w-full ${compact ? 'h-16' : 'h-28'} ${className}`}
      style={{ display: 'block' }}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={p.skyTop} />
          <stop offset="100%" stopColor={p.skyBottom} />
        </linearGradient>
        <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={p.celestial} stopOpacity="0.48" />
          <stop offset="100%" stopColor={p.celestial} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Sky wash */}
      <rect width="640" height="140" fill={`url(#${gradId})`} />

      {/* Celestial halo & disc */}
      <circle cx={p.celestialX} cy={p.celestialY} r="58" fill={`url(#${glowId})`} />
      {p.motif === 'moon' ? (
        <circle cx={p.celestialX} cy={p.celestialY} r="19" fill={p.celestial} opacity="0.92" />
      ) : p.motif === 'rain' ? (
        <g opacity="0.7">
          <ellipse cx="475" cy="48" rx="46" ry="18" fill={p.celestial} />
          <ellipse cx="515" cy="40" rx="34" ry="16" fill={p.celestial} />
          <ellipse cx="445" cy="46" rx="28" ry="13" fill={p.celestial} />
          <ellipse cx="145" cy="38" rx="38" ry="13" fill={p.celestial} opacity="0.55" />
          <ellipse cx="176" cy="32" rx="26" ry="11" fill={p.celestial} opacity="0.55" />
        </g>
      ) : (
        <circle
          cx={p.celestialX}
          cy={p.celestialY}
          r={p.motif === 'sun' ? 24 : 18}
          fill={p.celestial}
          opacity="0.88"
        />
      )}

      {/* Subtle seasonal atmospheric motif */}
      {p.motif === 'blossom' && (
        <g fill={p.accent} opacity="0.42">
          <circle cx="96" cy="40" r="4" />
          <circle cx="132" cy="64" r="3" />
          <circle cx="210" cy="34" r="2.6" />
          <circle cx="290" cy="52" r="3.5" />
          <circle cx="368" cy="30" r="2.8" />
          <circle cx="426" cy="68" r="3.2" />
          <circle cx="578" cy="38" r="3.6" />
          <circle cx="595" cy="66" r="2.5" />
        </g>
      )}
      {p.motif === 'rain' && (
        <g stroke={p.accent} strokeWidth="1.4" strokeLinecap="round" opacity="0.4">
          <line x1="436" y1="70" x2="426" y2="90" />
          <line x1="458" y1="72" x2="448" y2="92" />
          <line x1="482" y1="68" x2="472" y2="92" />
          <line x1="506" y1="74" x2="496" y2="94" />
          <line x1="530" y1="66" x2="520" y2="88" />
          <line x1="138" y1="54" x2="130" y2="70" />
          <line x1="162" y1="56" x2="154" y2="72" />
        </g>
      )}
      {p.motif === 'sun' && (
        <g stroke={p.celestial} strokeWidth="1.2" opacity="0.3">
          <circle cx={p.celestialX} cy={p.celestialY} r="36" fill="none" strokeDasharray="3 5" />
          <circle cx={p.celestialX} cy={p.celestialY} r="49" fill="none" strokeDasharray="2 7" />
        </g>
      )}
      {(p.motif === 'mist' || p.motif === 'winter') && (
        <g fill={p.accent} opacity="0.32">
          <circle cx="88" cy="28" r="1.8" />
          <circle cx="158" cy="44" r="1.5" />
          <circle cx="242" cy="24" r="1.7" />
          <circle cx="332" cy="36" r="1.4" />
          <circle cx="408" cy="26" r="1.6" />
          <circle cx="576" cy="28" r="1.8" />
        </g>
      )}
      {p.motif === 'moon' && (
        <g fill={p.celestial} opacity="0.36">
          <path d="M90 52 Q125 40 160 52 Q185 45 208 55 L90 55 Z" />
          <path d="M310 42 Q345 30 378 42 Q402 36 420 46 L310 46 Z" />
        </g>
      )}

      {/* Layered horizon hills */}
      <path
        d="M0 102 Q115 74 235 96 T490 88 Q570 76 640 94 L640 140 L0 140 Z"
        fill={p.hillBack}
        opacity="0.72"
      />
      <path
        d="M0 116 Q160 92 315 114 T640 108 L640 140 L0 140 Z"
        fill={p.hillFront}
        opacity="0.78"
      />
    </svg>
  );
}
