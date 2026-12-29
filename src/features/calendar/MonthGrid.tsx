import { useRef, type TouchEvent } from 'react';
import { MiniMoonBadge } from '../../components/visuals/DynamicMoonSVG';
import { formatNumeral, getDict } from '../../data/i18n';
import type {
  AppLanguage,
  DayPanchangSummary,
  FestivalItem,
  HolidayItem,
  NumeralSystem,
} from '../../types';
import { playTapTick, triggerHaptic } from '../../utils/soundHaptics';

export interface MonthGridProps {
  year: number;
  month: number; // 1..12
  days: DayPanchangSummary[];
  holidaysByDate: Map<string, HolidayItem[]>;
  festivalsByDate: Map<string, FestivalItem[]>;
  noteDates: Set<string>;
  familyTithiDates: Set<string>;
  todayIso: string;
  selectedIso: string | null;
  weekStart: 0 | 1; // 0 = Sun, 1 = Mon
  lang: AppLanguage;
  numerals: NumeralSystem;
  soundHapticsEnabled?: boolean;
  onSelectDate: (isoDate: string) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
}

function getCompactTithiLabel(
  day: DayPanchangSummary,
  lang: AppLanguage,
  numerals: NumeralSystem
): string {
  const num = day.tithiInPaksha;
  if (day.isPurnima || (day.paksha === 'shukla' && num === 15)) {
    return lang === 'hi' ? 'पूर्णि.' : 'P';
  }
  if (day.isAmavasya || (day.paksha === 'krishna' && num === 15)) {
    return lang === 'hi' ? 'अमा.' : 'A';
  }
  const prefix =
    lang === 'hi'
      ? day.paksha === 'shukla'
        ? 'शु.'
        : 'कृ.'
      : day.paksha === 'shukla'
        ? 'S.'
        : 'K.';
  return `${prefix}${formatNumeral(num, numerals)}`;
}

/**
 * Ultra-clean 7-column Kaaldarshak dual-date month grid with horizontal swipe support.
 * Strict cell density: Gregorian numeral, compact Hindu tithi label, micro lunar badge / dots.
 */
export function MonthGrid({
  year,
  month,
  days,
  holidaysByDate,
  festivalsByDate,
  noteDates,
  familyTithiDates,
  todayIso,
  selectedIso,
  weekStart,
  lang,
  numerals,
  soundHapticsEnabled = true,
  onSelectDate,
  onPrevMonth,
  onNextMonth,
}: MonthGridProps) {
  const dict = getDict(lang);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const dayMap = new Map<string, DayPanchangSummary>();
  for (const d of days) {
    dayMap.set(d.isoDate, d);
  }

  // Build ordered weekday headers respecting weekStart (0=Sun, 1=Mon)
  const weekdayOrder = weekStart === 1 ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];

  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const leadingBlanks = (firstWeekday - weekStart + 7) % 7;
  const daysInMonth = new Date(year, month, 0).getDate();
  const totalCells = Math.ceil((leadingBlanks + daysInMonth) / 7) * 7;
  const trailingBlanks = totalCells - leadingBlanks - daysInMonth;

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0];
    if (!t) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) >= 52 && Math.abs(dx) > Math.abs(dy) * 1.35) {
      playTapTick(soundHapticsEnabled);
      triggerHaptic(8, soundHapticsEnabled);
      if (dx < 0) onNextMonth();
      else onPrevMonth();
    }
  };

  return (
    <div
      className="select-none rounded-2xl border overflow-hidden"
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--border)',
        touchAction: 'pan-y',
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Weekday header row */}
      <div
        className="grid grid-cols-7 border-b"
        style={{
          backgroundColor: 'var(--surface-muted)',
          borderColor: 'var(--border)',
        }}
        role="row"
      >
        {weekdayOrder.map((wd) => {
          const isSunday = wd === 0;
          return (
            <div
              key={wd}
              className="py-2 text-center text-[11px] font-bold uppercase tracking-wide"
              style={{
                color: isSunday ? 'var(--caution)' : 'var(--ink-secondary)',
              }}
              role="columnheader"
            >
              {dict.weekdays.short[wd]}
            </div>
          );
        })}
      </div>

      {/* Date cells grid */}
      <div className="grid grid-cols-7" role="grid" aria-label={`${dict.months.gregorian[month - 1]} ${year}`}>
        {Array.from({ length: leadingBlanks }).map((_, i) => (
          <div
            key={`lead-${i}`}
            className="border-r border-b last:border-r-0"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--surface-muted)',
              opacity: 0.42,
              minHeight: '58px',
            }}
            aria-hidden="true"
          />
        ))}

        {Array.from({ length: daysInMonth }).map((_, idx) => {
          const dayNum = idx + 1;
          const mm = String(month).padStart(2, '0');
          const dd = String(dayNum).padStart(2, '0');
          const isoDate = `${year}-${mm}-${dd}`;
          const summary = dayMap.get(isoDate);
          const weekday = (firstWeekday + idx) % 7;
          const isSunday = weekday === 0;
          const isToday = isoDate === todayIso;
          const isSelected = isoDate === selectedIso;

          const colIndex = (leadingBlanks + idx) % 7;
          const isLastCol = colIndex === 6;

          const dayHolidays = holidaysByDate.get(isoDate) ?? [];
          const dayFestivals = festivalsByDate.get(isoDate) ?? [];
          const hasFestival = dayFestivals.length > 0;
          const hasHoliday = dayHolidays.length > 0;
          const hasNationalOrStateHoliday = dayHolidays.some(
            (h) => h.scope === 'national' || h.scope === 'state'
          );
          const hasBankHoliday = dayHolidays.some((h) => h.scope === 'bank');
          const hasNote = noteDates.has(isoDate);
          const hasFamilyTithi = familyTithiDates.has(isoDate);
          const hasEclipse = Boolean(summary?.eclipse);
          const isPanchak = Boolean(summary?.panchakActive);

          const moonBadgeKind: 'purnima' | 'amavasya' | 'ekadashi' | null = summary?.isPurnima
            ? 'purnima'
            : summary?.isAmavasya
              ? 'amavasya'
              : summary?.isEkadashi
                ? 'ekadashi'
                : null;

          const tithiLabel = summary ? getCompactTithiLabel(summary, lang, numerals) : '';
          const ariaParts = [`${dayNum} ${dict.months.gregorian[month - 1]} ${year}`];
          if (summary) ariaParts.push(lang === 'hi' ? summary.tithi.nameHi : summary.tithi.name);
          if (hasFestival) ariaParts.push(dayFestivals.map((f) => (lang === 'hi' ? f.nameHi : f.name)).join(', '));
          if (hasHoliday) ariaParts.push(dayHolidays.map((h) => (lang === 'hi' ? h.nameHi : h.name)).join(', '));
          if (hasFamilyTithi) ariaParts.push(lang === 'hi' ? 'पारिवारिक तिथि' : 'Family Tithi');

          return (
            <button
              key={isoDate}
              type="button"
              onClick={() => {
                playTapTick(soundHapticsEnabled);
                triggerHaptic(6, soundHapticsEnabled);
                onSelectDate(isoDate);
              }}
              aria-label={ariaParts.join(', ')}
              aria-pressed={isSelected}
              aria-current={isToday ? 'date' : undefined}
              className={`relative flex flex-col items-center justify-between px-0.5 py-1.5 border-b transition-colors cursor-pointer ${
                isLastCol ? '' : 'border-r'
              }`}
              style={{
                minHeight: '62px',
                borderColor: 'var(--border)',
                backgroundColor: isSelected
                  ? 'var(--accent-soft)'
                  : isToday
                    ? 'var(--marigold-soft)'
                    : 'transparent',
                boxShadow: isSelected
                  ? 'inset 0 0 0 2px var(--accent)'
                  : isToday
                    ? 'inset 0 0 0 1.5px var(--marigold)'
                    : 'none',
              }}
            >
              {/* Top corner micro lunar badge (ONLY Purnima, Amavasya, Ekadashi) */}
              {moonBadgeKind && (
                <span className="absolute top-1 right-1 leading-none" aria-hidden="true">
                  <MiniMoonBadge kind={moonBadgeKind} size={10} />
                </span>
              )}

              {/* Eclipse micro ring on top-left */}
              {hasEclipse && (
                <span
                  className="absolute top-1.5 left-1.5 w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: 'var(--caution)' }}
                  aria-hidden="true"
                />
              )}

              {/* 1. Large Gregorian numeral */}
              <span
                className="text-base sm:text-lg font-bold leading-none tabular-nums mt-0.5"
                style={{
                  color: isSelected
                    ? 'var(--accent)'
                    : isSunday || hasNationalOrStateHoliday
                      ? 'var(--caution)'
                      : 'var(--ink)',
                }}
              >
                {formatNumeral(dayNum, numerals)}
              </span>

              {/* 2. Compact Hindu Tithi label */}
              <span
                className="text-[10px] leading-tight font-medium truncate max-w-full tabular-nums mt-0.5"
                style={{
                  color:
                    moonBadgeKind === 'purnima' || moonBadgeKind === 'ekadashi'
                      ? 'var(--accent)'
                      : 'var(--ink-muted)',
                }}
              >
                {tithiLabel}
              </span>

              {/* 3. Subtle micro indicator dots */}
              <span className="flex items-center justify-center gap-0.5 h-2 mt-0.5" aria-hidden="true">
                {hasFestival && (
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: 'var(--accent)' }}
                  />
                )}
                {(hasNationalOrStateHoliday || (hasBankHoliday && !hasFestival)) && (
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{
                      backgroundColor: hasNationalOrStateHoliday
                        ? 'var(--auspicious)'
                        : 'var(--marigold)',
                    }}
                  />
                )}
                {hasFamilyTithi && (
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: '#8B5CF6' }}
                  />
                )}
                {hasNote && (
                  <span
                    className="w-1.5 h-1.5 rounded-full border"
                    style={{
                      borderColor: 'var(--marigold)',
                      backgroundColor: 'var(--surface)',
                    }}
                  />
                )}
                {isPanchak && !hasFestival && !hasFamilyTithi && (
                  <span
                    className="w-1 h-1 rounded-full"
                    style={{ backgroundColor: 'var(--ink-muted)' }}
                  />
                )}
              </span>
            </button>
          );
        })}

        {Array.from({ length: trailingBlanks }).map((_, i) => (
          <div
            key={`trail-${i}`}
            className={`border-b ${i === trailingBlanks - 1 ? '' : 'border-r'}`}
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--surface-muted)',
              opacity: 0.42,
              minHeight: '58px',
            }}
            aria-hidden="true"
          />
        ))}
      </div>

      {/* Subtle compact legend */}
      <div
        className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-3 py-2 border-t text-[10px]"
        style={{
          backgroundColor: 'var(--surface-muted)',
          borderColor: 'var(--border)',
          color: 'var(--ink-muted)',
        }}
      >
        <span className="inline-flex items-center gap-1">
          <MiniMoonBadge kind="purnima" size={9} />
          {lang === 'hi' ? 'पूर्णिमा' : 'Purnima'}
        </span>
        <span className="inline-flex items-center gap-1">
          <MiniMoonBadge kind="amavasya" size={9} />
          {lang === 'hi' ? 'अमावस्या' : 'Amavasya'}
        </span>
        <span className="inline-flex items-center gap-1">
          <MiniMoonBadge kind="ekadashi" size={9} />
          {lang === 'hi' ? 'एकादशी' : 'Ekadashi'}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--accent)' }} />
          {lang === 'hi' ? 'पर्व' : 'Festival'}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--auspicious)' }} />
          {lang === 'hi' ? 'अवकाश' : 'Holiday'}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: '#8B5CF6' }} />
          {lang === 'hi' ? 'मेरी तिथि' : 'Family'}
        </span>
      </div>
    </div>
  );
}
