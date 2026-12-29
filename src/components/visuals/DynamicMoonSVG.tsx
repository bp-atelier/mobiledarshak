import { useId } from 'react';

export interface DynamicMoonSVGProps {
  /** Illumination percentage from 0 (New Moon / Amavasya) to 100 (Full Moon / Purnima) */
  illumination: number;
  /** True for waxing (Shukla Paksha), false for waning (Krishna Paksha) */
  isWaxing?: boolean;
  /** Pixel width & height of the square SVG */
  size?: number;
  /** Optional custom accessible label */
  label?: string;
  className?: string;
}

/**
 * Renders an accurate waxing/waning moon phase using SVG arc/ellipse terminator math,
 * subtle crater shading, and a soft celestial glow that looks balanced in Light & Dark themes.
 */
export function DynamicMoonSVG({
  illumination,
  isWaxing = true,
  size = 56,
  label,
  className = '',
}: DynamicMoonSVGProps) {
  const uid = useId().replace(/:/g, '');
  const glowId = `md-moon-glow-${uid}`;
  const litId = `md-moon-lit-${uid}`;
  const darkId = `md-moon-dark-${uid}`;
  const clipId = `md-moon-clip-${uid}`;

  const pct = Math.max(0, Math.min(100, Number.isFinite(illumination) ? illumination : 50));
  const f = pct / 100;

  const cx = 50;
  const cy = 50;
  const r = 34;

  // Build exact SVG path for the illuminated region
  const buildLitPath = (): string => {
    if (f >= 0.985) {
      return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx} ${cy + r} A ${r} ${r} 0 1 1 ${cx} ${cy - r} Z`;
    }
    if (f <= 0.015) {
      return '';
    }

    // Terminator horizontal radius varies from r (at new/full) -> 0 (at quarter) -> r
    const rx = Math.max(0.2, Math.abs(1 - 2 * f) * r);
    const outerSweep = isWaxing ? 1 : 0;
    const innerSweep = isWaxing ? (f >= 0.5 ? 1 : 0) : f >= 0.5 ? 0 : 1;

    return [
      `M ${cx} ${cy - r}`,
      `A ${r} ${r} 0 0 ${outerSweep} ${cx} ${cy + r}`,
      `A ${rx} ${r} 0 0 ${innerSweep} ${cx} ${cy - r}`,
      'Z',
    ].join(' ');
  };

  const litPath = buildLitPath();
  const phaseName =
    pct >= 97
      ? 'Full Moon'
      : pct <= 3
      ? 'New Moon'
      : pct > 45 && pct < 55
      ? isWaxing
        ? 'First Quarter Moon'
        : 'Last Quarter Moon'
      : isWaxing
      ? pct < 50
        ? 'Waxing Crescent Moon'
        : 'Waxing Gibbous Moon'
      : pct < 50
      ? 'Waning Crescent Moon'
      : 'Waning Gibbous Moon';

  const ariaLabel = label ?? `${phaseName}, ${Math.round(pct)}% illuminated`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label={ariaLabel}
      className={className}
      style={{ overflow: 'visible', flexShrink: 0 }}
    >
      <defs>
        <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
          <stop offset="52%" stopColor="#F5D37A" stopOpacity={0.18 + f * 0.28} />
          <stop offset="100%" stopColor="#F5D37A" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={litId} cx="38%" cy="34%" r="68%">
          <stop offset="0%" stopColor="#FFF9E6" />
          <stop offset="68%" stopColor="#F5DF9D" />
          <stop offset="100%" stopColor="#D9B664" />
        </radialGradient>
        <radialGradient id={darkId} cx="62%" cy="62%" r="72%">
          <stop offset="0%" stopColor="#3B4259" />
          <stop offset="100%" stopColor="#1E2438" />
        </radialGradient>
        <clipPath id={clipId}>
          <circle cx={cx} cy={cy} r={r} />
        </clipPath>
      </defs>

      {/* Soft ambient halo */}
      <circle cx={cx} cy={cy} r={48} fill={`url(#${glowId})`} />

      {/* Shadow side base disc */}
      <circle cx={cx} cy={cy} r={r} fill={`url(#${darkId})`} />

      {/* Illuminated crescent/gibbous/full portion */}
      {litPath && <path d={litPath} fill={`url(#${litId})`} />}

      {/* Subtle clipped crater shading */}
      <g clipPath={`url(#${clipId})`} opacity="0.18">
        <circle cx="38" cy="36" r="5.5" fill="#7D6840" />
        <circle cx="59" cy="31" r="3.4" fill="#7D6840" />
        <circle cx="56" cy="56" r="6.8" fill="#7D6840" />
        <circle cx="36" cy="61" r="4.0" fill="#7D6840" />
        <circle cx="48" cy="46" r="2.6" fill="#7D6840" />
        <circle cx="67" cy="45" r="3.0" fill="#7D6840" />
      </g>

      {/* Delicate lunar limb rim */}
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke="var(--border-strong)"
        strokeOpacity="0.45"
        strokeWidth="1.2"
      />
    </svg>
  );
}

export interface MiniMoonBadgeProps {
  kind: 'purnima' | 'amavasya' | 'ekadashi';
  size?: number;
  title?: string;
  className?: string;
}

/**
 * Compact lunar marker badge for Calendar grid cells:
 *  - purnima: glowing full circle
 *  - amavasya: hollow / dark circle
 *  - ekadashi: glowing crescent
 */
export function MiniMoonBadge({
  kind,
  size = 13,
  title,
  className = '',
}: MiniMoonBadgeProps) {
  const defaultTitle =
    kind === 'purnima'
      ? 'Purnima (Full Moon)'
      : kind === 'amavasya'
      ? 'Amavasya (New Moon)'
      : 'Ekadashi';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      role="img"
      aria-label={title ?? defaultTitle}
      className={className}
      style={{ flexShrink: 0 }}
    >
      {title && <title>{title}</title>}
      {kind === 'purnima' && (
        <>
          <circle cx="12" cy="12" r="10" fill="#F2C94C" fillOpacity="0.28" />
          <circle
            cx="12"
            cy="12"
            r="6.6"
            fill="#F6D56E"
            stroke="#C98A1A"
            strokeWidth="1.5"
          />
        </>
      )}
      {kind === 'amavasya' && (
        <>
          <circle
            cx="12"
            cy="12"
            r="6.6"
            fill="var(--ink)"
            fillOpacity="0.82"
            stroke="var(--border-strong)"
            strokeWidth="1.5"
          />
        </>
      )}
      {kind === 'ekadashi' && (
        <>
          <circle cx="12" cy="12" r="9.5" fill="var(--auspicious)" fillOpacity="0.16" />
          <path
            d="M14.8 5.2a7 7 0 1 0 3.7 11.4A5.7 5.7 0 1 1 14.8 5.2Z"
            fill="var(--auspicious)"
          />
        </>
      )}
    </svg>
  );
}
