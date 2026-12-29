import { useEffect, useMemo, useState } from 'react';
import { Moon, Sun, Sunrise, Sunset, X } from 'lucide-react';
import { formatNumeral, getDict } from '../../data/i18n';
import { getDayPanchang } from '../../engine/panchangService';
import { useSettings } from '../../store/useSettingsStore';
import type { DayPanchangSummary } from '../../types';
import { playTapTick, triggerHaptic } from '../../utils/soundHaptics';
import { DynamicMoonSVG } from '../visuals/DynamicMoonSVG';

export interface CelestialModalProps {
  isOpen: boolean;
  onClose: () => void;
  summary: DayPanchangSummary | null;
  todayIso: string;
}

function parseClockMinutes(clock: string | null | undefined): number | null {
  if (!clock) return null;
  const match = /(\d{1,2}):(\d{2})\s*(AM|PM)/i.exec(clock.trim());
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const period = match[3].toUpperCase();
  if (period === 'PM' && hours !== 12) hours += 12;
  if (period === 'AM' && hours === 12) hours = 0;
  return hours * 60 + minutes;
}

function formatClockFromMinutes(totalMin: number): string {
  const norm = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  const h24 = Math.floor(norm / 60);
  const m = norm % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

function formatDuration(minutes: number, isHi: boolean, fmt: (v: string | number) => string): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (isHi) return `${fmt(h)} घं ${fmt(m)} मि`;
  return `${fmt(h)}h ${fmt(m)}m`;
}

function addDaysIso(iso: string, offset: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offset));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

function formatShortDate(iso: string, lang: 'en' | 'hi', numerals: 'latin' | 'devanagari'): string {
  const [, m, d] = iso.split('-').map(Number);
  const dict = getDict(lang);
  return formatNumeral(`${d} ${dict.months.gregorianShort[m - 1] ?? ''}`, numerals);
}

export function CelestialModal({ isOpen, onClose, summary, todayIso }: CelestialModalProps) {
  const { settings, toggleTheme } = useSettings();
  const isHi = settings.lang === 'hi';
  const numerals = settings.numerals;
  const fmt = (v: string | number) => formatNumeral(v, numerals);
  const [nowMin, setNowMin] = useState<number>(() => {
    const shifted = new Date(Date.now() + settings.location.tzOffsetMin * 60_000);
    return shifted.getUTCHours() * 60 + shifted.getUTCMinutes();
  });

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const updateNow = () => {
      const shifted = new Date(Date.now() + settings.location.tzOffsetMin * 60_000);
      setNowMin(shifted.getUTCHours() * 60 + shifted.getUTCMinutes());
    };
    updateNow();
    const timer = window.setInterval(updateNow, 60_000);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearInterval(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose, settings.location.tzOffsetMin]);

  // Compute upcoming Purnima & Amavasya countdown (only when modal is open so zero startup cost!)
  const lunarMilestones = useMemo(() => {
    if (!isOpen) return null;
    let nextPurnima: { iso: string; days: number } | null = null;
    let nextAmavasya: { iso: string; days: number } | null = null;

    for (let i = 0; i <= 32; i++) {
      const iso = addDaysIso(todayIso, i);
      try {
        const day = getDayPanchang(iso, settings.location, {
          lunarSystem: settings.lunarSystem,
          hijriOffset: settings.hijriOffset,
        });
        if (!nextPurnima && day.isPurnima) nextPurnima = { iso, days: i };
        if (!nextAmavasya && day.isAmavasya) nextAmavasya = { iso, days: i };
        if (nextPurnima && nextAmavasya) break;
      } catch {
        // skip
      }
    }
    return { nextPurnima, nextAmavasya };
  }, [isOpen, todayIso, settings.location, settings.lunarSystem, settings.hijriOffset]);

  if (!isOpen || !summary) return null;

  const sunriseMin = parseClockMinutes(summary.sunrise) ?? 390;
  const sunsetMin = parseClockMinutes(summary.sunset) ?? 1080;
  const dayLengthMin = Math.max(60, sunsetMin - sunriseMin);
  const nightLengthMin = Math.max(60, 1440 - dayLengthMin);
  const solarNoonMin = sunriseMin + dayLengthMin / 2;
  const dayRatioPct = Math.round((dayLengthMin / 1440) * 100);

  const isDaytime = nowMin >= sunriseMin && nowMin <= sunsetMin;
  const sunProgress = isDaytime ? Math.min(1, Math.max(0, (nowMin - sunriseMin) / dayLengthMin)) : 0;

  // Semicircle sky arc coordinates (viewBox 0 0 280 122)
  const arcCx = 140;
  const arcCy = 104;
  const arcR = 96;
  const theta = Math.PI * (1 - sunProgress);
  const sunX = arcCx + arcR * Math.cos(theta);
  const sunY = arcCy - arcR * Math.sin(theta);

  const rawIllum = summary.moonIllumination;
  const moonIllum =
    typeof rawIllum === 'number' && Number.isFinite(rawIllum)
      ? rawIllum <= 1
        ? Math.round(rawIllum * 100)
        : Math.round(rawIllum)
      : 52;
  const isWaxing = summary.paksha === 'shukla';
  const isDark = settings.theme === 'dark';

  const handleToggleTheme = () => {
    playTapTick(settings.soundHapticsEnabled);
    triggerHaptic(8, settings.soundHapticsEnabled);
    toggleTheme();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="celestial-modal-title"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label={isHi ? 'बंद करें' : 'Close'}
        onClick={onClose}
        className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
      />

      {/* Compact Sky & Moon Card */}
      <div
        className="relative w-full max-w-sm overflow-hidden rounded-3xl border"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
          color: 'var(--ink)',
          boxShadow: 'var(--shadow-sheet)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-4 py-3"
          style={{ borderColor: 'var(--border)' }}
        >
          <div>
            <h2 id="celestial-modal-title" className="m-0 text-base font-bold leading-tight">
              {isHi ? 'आकाश दर्शन • सूर्य व चंद्र' : 'Sky Watch • Sun & Moon'}
            </h2>
            <p className="m-0 mt-0.5 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              {isHi && settings.location.nameHi ? settings.location.nameHi : settings.location.name} •{' '}
              {isDaytime ? (isHi ? 'दिन का समय' : 'Daylight active') : isHi ? 'रात्रि आकाश' : 'Night sky'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isHi ? 'बंद करें' : 'Close'}
            className="flex h-8 w-8 items-center justify-center rounded-full"
            style={{ backgroundColor: 'var(--surface-muted)', color: 'var(--ink-muted)', minHeight: 'auto' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3.5 p-4">
          {/* 1. Live Solar Horizon Arc */}
          <div
            className="rounded-2xl border px-3 pt-2.5 pb-3"
            style={{
              background: isDark
                ? 'linear-gradient(180deg, #101936 0%, #172244 100%)'
                : 'linear-gradient(180deg, #FFF5E1 0%, #FAF0DC 100%)',
              borderColor: 'var(--border)',
            }}
          >
            <svg viewBox="0 0 280 120" className="mx-auto block w-full max-w-[280px]" aria-hidden="true">
              {/* Horizon line */}
              <line
                x1="22"
                y1={arcCy}
                x2="258"
                y2={arcCy}
                stroke={isDark ? '#3D4B78' : '#D5C5A9'}
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
              {/* Full daylight arc */}
              <path
                d={`M ${arcCx - arcR} ${arcCy} A ${arcR} ${arcR} 0 0 1 ${arcCx + arcR} ${arcCy}`}
                fill="none"
                stroke={isDark ? 'rgba(229,185,92,0.28)' : 'rgba(217,138,26,0.28)'}
                strokeWidth="3"
                strokeLinecap="round"
              />
              {/* Elapsed daylight arc */}
              {isDaytime && sunProgress > 0.01 && (
                <path
                  d={`M ${arcCx - arcR} ${arcCy} A ${arcR} ${arcR} 0 0 1 ${sunX.toFixed(1)} ${sunY.toFixed(1)}`}
                  fill="none"
                  stroke={isDark ? '#E5B95C' : '#D98A1A'}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
              )}
              {/* Night stars when after sunset */}
              {!isDaytime && (
                <g fill="#F4EFE6" opacity={isDark ? 0.85 : 0.45}>
                  <circle cx="88" cy="48" r="1.5" />
                  <circle cx="140" cy="24" r="2" />
                  <circle cx="186" cy="42" r="1.3" />
                  <circle cx="116" cy="66" r="1.2" />
                  <circle cx="168" cy="68" r="1.4" />
                </g>
              )}
              {/* Current sun marker */}
              {isDaytime && (
                <g>
                  <circle cx={sunX} cy={sunY} r="13" fill={isDark ? '#E5B95C' : '#F59E0B'} opacity="0.22" />
                  <circle cx={sunX} cy={sunY} r="6.5" fill={isDark ? '#FFE29A' : '#F59E0B'} stroke="#FFFDF9" strokeWidth="1.5" />
                </g>
              )}
              {/* Center label */}
              <text
                x={arcCx}
                y="84"
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                fill={isDark ? '#E5B95C' : '#A65D08'}
              >
                {isDaytime
                  ? `${fmt(Math.round(sunProgress * 100))}% ${isHi ? 'दिन पूर्ण' : 'day elapsed'}`
                  : isHi
                    ? 'सूर्यास्त के बाद'
                    : 'After Sunset'}
              </text>
              <text
                x={arcCx}
                y="98"
                textAnchor="middle"
                fontSize="10"
                fill={isDark ? '#C4C9DC' : '#5C5040'}
              >
                {isHi ? 'मध्याह्न:' : 'Solar Noon:'} {fmt(formatClockFromMinutes(solarNoonMin))}
              </text>
            </svg>

            {/* Sunrise / Sunset row */}
            <div className="mt-1 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1 font-semibold tabular-nums">
                <Sunrise className="h-3.5 w-3.5" style={{ color: 'var(--marigold)' }} />
                {fmt(summary.sunrise ?? '--')}
              </span>
              <span className="text-[11px] font-medium tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                {formatDuration(dayLengthMin, isHi, fmt)}
              </span>
              <span className="inline-flex items-center gap-1 font-semibold tabular-nums">
                {fmt(summary.sunset ?? '--')}
                <Sunset className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              </span>
            </div>

            {/* Day vs Night proportion bar */}
            <div className="mt-2.5 flex h-2 overflow-hidden rounded-full" style={{ backgroundColor: 'var(--border)' }}>
              <div
                style={{
                  width: `${dayRatioPct}%`,
                  background: isDark
                    ? 'linear-gradient(90deg, #E5B95C, #F08A5D)'
                    : 'linear-gradient(90deg, #F59E0B, #C84B31)',
                }}
              />
            </div>
            <div className="mt-1 flex justify-between text-[10px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
              <span>{isHi ? 'दिन' : 'Day'}: {formatDuration(dayLengthMin, isHi, fmt)}</span>
              <span>{isHi ? 'रात्रि' : 'Night'}: {formatDuration(nightLengthMin, isHi, fmt)}</span>
            </div>
          </div>

          {/* 2. Moon Phase & Next Purnima / Amavasya Countdown */}
          <div
            className="flex items-center gap-3 rounded-2xl border p-3"
            style={{ backgroundColor: 'var(--surface-muted)', borderColor: 'var(--border)' }}
          >
            <DynamicMoonSVG illumination={moonIllum} isWaxing={isWaxing} size={56} />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-bold">
                  {isHi ? summary.tithi.nameHi : summary.tithi.name}
                </span>
                <span className="shrink-0 text-xs font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
                  {fmt(moonIllum)}%
                </span>
              </div>
              <p className="m-0 text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                {isWaxing
                  ? isHi
                    ? 'शुक्ल पक्ष (बढ़ता चंद्रमा)'
                    : 'Shukla Paksha (Waxing Moon)'
                  : isHi
                    ? 'कृष्ण पक्ष (घटता चंद्रमा)'
                    : 'Krishna Paksha (Waning Moon)'}
              </p>

              {lunarMilestones && (
                <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
                  <div
                    className="rounded-lg border px-2 py-1"
                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                  >
                    <div className="font-semibold" style={{ color: 'var(--ink-muted)' }}>
                      {isHi ? 'अगली पूर्णिमा' : 'Full Moon'}
                    </div>
                    <div className="font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
                      {lunarMilestones.nextPurnima
                        ? lunarMilestones.nextPurnima.days === 0
                          ? isHi
                            ? 'आज'
                            : 'Today'
                          : `${fmt(lunarMilestones.nextPurnima.days)}${isHi ? ' दि' : 'd'} • ${formatShortDate(lunarMilestones.nextPurnima.iso, settings.lang, numerals)}`
                        : '—'}
                    </div>
                  </div>

                  <div
                    className="rounded-lg border px-2 py-1"
                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                  >
                    <div className="font-semibold" style={{ color: 'var(--ink-muted)' }}>
                      {isHi ? 'अगली अमावस्या' : 'New Moon'}
                    </div>
                    <div className="font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
                      {lunarMilestones.nextAmavasya
                        ? lunarMilestones.nextAmavasya.days === 0
                          ? isHi
                            ? 'आज'
                            : 'Today'
                          : `${fmt(lunarMilestones.nextAmavasya.days)}${isHi ? ' दि' : 'd'} • ${formatShortDate(lunarMilestones.nextAmavasya.iso, settings.lang, numerals)}`
                        : '—'}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 3. Quick Day / Night Theme Switch */}
          <button
            type="button"
            onClick={handleToggleTheme}
            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border px-3 text-xs font-bold transition-colors active:scale-[0.99]"
            style={{
              backgroundColor: 'var(--surface-elevated)',
              borderColor: 'var(--border-strong)',
              color: 'var(--ink)',
            }}
          >
            {isDark ? <Sun className="h-4 w-4" style={{ color: 'var(--accent)' }} /> : <Moon className="h-4 w-4" style={{ color: 'var(--accent)' }} />}
            <span>
              {isDark
                ? isHi
                  ? 'कागज़ व स्याही (लाइट थीम) लगाएँ'
                  : 'Switch to Paper & Ink (Light)'
                : isHi
                  ? 'जंतर मंतर (डार्क थीम) लगाएँ'
                  : 'Switch to Jantar Mantar (Dark)'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
