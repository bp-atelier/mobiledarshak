import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarHeart,
  Clock,
  MapPin,
  Share2,
  Sparkles,
  Sunrise,
  Sunset,
} from 'lucide-react';
import type { DayPanchangSummary, FamilyTithiEntry, HolidayItem } from '../../types';
import { useSettings } from '../../store/useSettingsStore';
import { getAllFamilyTithis } from '../../store/db';
import { formatNumeral, getDict } from '../../data/i18n';
import {
  getDayFestivals,
  getDayPanchang,
  getLiveStatus,
  isChandrashtamaDay,
} from '../../engine/panchangService';
import { getHolidaysForDay } from '../../engine/holidayEngine';
import {
  getUpcomingVratsAndFestivals,
  resolveFamilyTithiNextDates,
} from '../../engine/tithiMatcher';
import { playTapTick, triggerHaptic } from '../../utils/soundHaptics';
import { DynamicMoonSVG } from '../../components/visuals/DynamicMoonSVG';
import { JargonTooltip } from '../../components/shared/JargonTooltip';

export interface AajTabProps {
  onOpenShareCard: (
    summary: DayPanchangSummary,
    festivalNameEn?: string,
    festivalNameHi?: string
  ) => void;
  onSelectDate?: (isoDate: string) => void;
  onOpenLocationPicker?: () => void;
  refreshTick?: number;
}

function getLocalIsoDate(tzOffsetMin: number): string {
  const nowUtcMs = Date.now();
  const shifted = new Date(nowUtcMs + tzOffsetMin * 60_000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function AajTab({
  onOpenShareCard,
  onSelectDate,
  onOpenLocationPicker,
  refreshTick = 0,
}: AajTabProps) {
  const { settings } = useSettings();
  const dict = getDict(settings.lang);
  const fmt = (v: string | number) => formatNumeral(v, settings.numerals);

  const [now, setNow] = useState<Date>(() => new Date());
  const [familyTithis, setFamilyTithis] = useState<FamilyTithiEntry[]>([]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let active = true;
    getAllFamilyTithis()
      .then((list) => {
        if (active) setFamilyTithis(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [refreshTick]);

  const todayIso = useMemo(
    () => getLocalIsoDate(settings.location.tzOffsetMin),
    [settings.location.tzOffsetMin, now]
  );

  const summary = useMemo(() => {
    return getDayPanchang(todayIso, settings.location, {
      lunarSystem: settings.lunarSystem,
      hijriOffset: settings.hijriOffset,
      enabledStates: settings.enabledStates,
      holidayLayers: settings.holidayLayers,
    });
  }, [
    todayIso,
    settings.location,
    settings.lunarSystem,
    settings.hijriOffset,
    settings.enabledStates,
    settings.holidayLayers,
  ]);

  const holidays: HolidayItem[] = useMemo(() => {
    try {
      return getHolidaysForDay(summary, {
        enabledStates: settings.enabledStates,
        holidayLayers: settings.holidayLayers,
        hijriOffset: settings.hijriOffset,
      });
    } catch {
      return [];
    }
  }, [summary, settings.enabledStates, settings.holidayLayers, settings.hijriOffset]);

  const festivals = useMemo(() => {
    try {
      return getDayFestivals(todayIso, settings.location, {
        lunarSystem: settings.lunarSystem,
        hijriOffset: settings.hijriOffset,
      });
    } catch {
      return [];
    }
  }, [todayIso, settings.location, settings.lunarSystem, settings.hijriOffset]);

  const liveStatus = useMemo(() => getLiveStatus(summary, now), [summary, now]);

  const todayFamilyMatches = useMemo(() => {
    return familyTithis.filter((entry) => {
      try {
        const hits = resolveFamilyTithiNextDates(entry, todayIso, settings.location, 1);
        return hits.some((h) => h.isoDate === todayIso || h.daysUntil === 0);
      } catch {
        return false;
      }
    });
  }, [familyTithis, todayIso, settings.location]);

  const upcomingItems = useMemo(() => {
    try {
      return getUpcomingVratsAndFestivals(todayIso, 60, settings.location, settings.lunarSystem)
        .filter((item) => item.daysUntil > 0)
        .slice(0, 2);
    } catch {
      return [];
    }
  }, [todayIso, settings.location, settings.lunarSystem]);

  const isChandrashtama = useMemo(() => {
    if (!settings.chandrashtamaEnabled || settings.userMoonRashi === null) return false;
    try {
      return isChandrashtamaDay(summary, settings.userMoonRashi);
    } catch {
      return false;
    }
  }, [summary, settings.chandrashtamaEnabled, settings.userMoonRashi]);

  const gregMonth = dict.months.gregorian[summary.month - 1] ?? '';
  const weekdayLabel = settings.lang === 'hi' ? summary.weekdayNameHi : summary.weekdayName;
  const masaLabel = settings.lang === 'hi' ? summary.masaNameHi : summary.masaName;
  const pakshaLabel =
    summary.paksha === 'shukla' ? dict.paksha.shukla : dict.paksha.krishna;
  const tithiLabel = settings.lang === 'hi' ? summary.tithi.nameHi : summary.tithi.name;
  const nakshatraLabel =
    settings.lang === 'hi' ? summary.nakshatra.nameHi : summary.nakshatra.name;

  const moonPhase = summary.moonPhase ?? 0.5;
  const moonIlluminationPct =
    typeof summary.moonIllumination === 'number'
      ? Math.round(summary.moonIllumination * 100)
      : Math.round(Math.max(0, Math.min(1, 1 - Math.abs(moonPhase - 0.5) * 2)) * 100);

  const statusTone =
    liveStatus.status === 'auspicious'
      ? {
          bg: 'var(--auspicious-soft)',
          color: 'var(--auspicious)',
          label: dict.today.auspicious,
        }
      : liveStatus.status === 'inauspicious'
      ? {
          bg: 'var(--caution-soft)',
          color: 'var(--caution)',
          label: dict.today.caution,
        }
      : {
          bg: 'var(--marigold-soft)',
          color: 'var(--marigold)',
          label: dict.today.neutral,
        };

  const observanceChips: Array<{ key: string; label: string; tone: 'accent' | 'auspicious' | 'caution' }> = [];
  if (summary.isEkadashi) {
    observanceChips.push({
      key: 'ekadashi',
      label: dict.today.ekadashiToday,
      tone: 'auspicious',
    });
  }
  if (summary.isPradosh) {
    observanceChips.push({
      key: 'pradosh',
      label: dict.today.pradoshToday,
      tone: 'auspicious',
    });
  }
  if (summary.isPurnima) {
    observanceChips.push({
      key: 'purnima',
      label: dict.tithis.purnima,
      tone: 'accent',
    });
  }
  if (summary.isAmavasya) {
    observanceChips.push({
      key: 'amavasya',
      label: dict.tithis.amavasya,
      tone: 'accent',
    });
  }
  if (summary.panchakActive) {
    observanceChips.push({
      key: 'panchak',
      label: dict.today.panchakActive,
      tone: 'caution',
    });
  }
  if (summary.bhadraActive) {
    observanceChips.push({
      key: 'bhadra',
      label: dict.today.bhadraActive,
      tone: 'caution',
    });
  }

  const hasSpecialToday =
    holidays.length > 0 ||
    festivals.length > 0 ||
    observanceChips.length > 0 ||
    todayFamilyMatches.length > 0 ||
    Boolean(summary.eclipse);

  const topFestival = festivals[0];
  const topHoliday = holidays[0];
  const shareTitleEn = topFestival?.name || topHoliday?.name;
  const shareTitleHi = topFestival?.nameHi || topHoliday?.nameHi;

  return (
    <div className="mx-auto w-full max-w-xl px-4 py-4 space-y-4">
      {/* 1. Hero Date & Tithi Card */}
      <section
        className="relative overflow-hidden rounded-3xl border p-5"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p
              className="m-0 text-xs font-semibold uppercase tracking-wide"
              style={{ color: 'var(--accent)' }}
            >
              {weekdayLabel}
            </p>
            <h1
              className="m-0 mt-1 text-3xl sm:text-4xl font-bold leading-tight tabular-nums"
              style={{ color: 'var(--ink)' }}
            >
              {fmt(summary.day)} {gregMonth}
            </h1>
            <p
              className="m-0 mt-0.5 text-sm font-medium tabular-nums"
              style={{ color: 'var(--ink-muted)' }}
            >
              {fmt(summary.year)} • {dict.calendar.vikramSamvat} {fmt(summary.vikramSamvat)}
            </p>

            {/* Primary Tithi headline */}
            <div className="mt-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                <span>{dict.today.heroTithi}</span>
                <JargonTooltip termKey="tithi" />
              </div>
              <p
                className="m-0 mt-0.5 text-lg font-bold leading-snug"
                style={{ color: 'var(--ink)' }}
              >
                {masaLabel} • {pakshaLabel} {tithiLabel}
              </p>
              {summary.tithi.endTime && (
                <p
                  className="m-0 mt-0.5 text-xs tabular-nums"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {dict.today.heroEndsAt} {fmt(summary.tithi.endTime)}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col items-center gap-2 shrink-0">
            <DynamicMoonSVG
              illumination={moonIlluminationPct}
              isWaxing={summary.paksha === 'shukla'}
              size={76}
            />
            <span
              className="text-[11px] font-semibold tabular-nums px-2 py-0.5 rounded-full"
              style={{
                backgroundColor: 'var(--surface-muted)',
                color: 'var(--ink-secondary)',
              }}
            >
              {fmt(moonIlluminationPct)}%
            </span>
          </div>
        </div>

        {/* Multi-era & Location footer strip */}
        <div
          className="mt-4 pt-3 border-t flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
            <span>
              {dict.calendar.shakaSamvat} {fmt(summary.shakaSamvat)}
            </span>
            {summary.hijri && (
              <span>
                • {fmt(summary.hijri.day)}{' '}
                {settings.lang === 'hi' ? summary.hijri.monthNameHi : summary.hijri.monthName}{' '}
                {fmt(summary.hijri.year)}
              </span>
            )}
          </div>

          {onOpenLocationPicker && (
            <button
              type="button"
              onClick={onOpenLocationPicker}
              className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer"
              style={{ color: 'var(--accent)', minHeight: 'auto' }}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span className="max-w-[130px] truncate">{settings.location.name}</span>
            </button>
          )}
        </div>
      </section>

      {/* 2. Live Auspiciousness Card */}
      <section
        className="rounded-3xl border p-4 sm:p-5 space-y-4"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
              <Clock className="w-3.5 h-3.5" />
              <span>{dict.today.liveNow}</span>
            </div>
            <h2
              className="m-0 mt-1 text-lg font-bold leading-snug"
              style={{ color: 'var(--ink)' }}
            >
              {settings.lang === 'hi' ? liveStatus.titleHi : liveStatus.titleEn}
            </h2>
            {liveStatus.remainingMinutes > 0 && (
              <p
                className="m-0 mt-0.5 text-xs tabular-nums"
                style={{ color: 'var(--ink-secondary)' }}
              >
                {dict.today.endsIn} {fmt(liveStatus.remainingMinutes)} {dict.today.minutes}
              </p>
            )}
          </div>

          <span
            className="shrink-0 px-3 py-1 rounded-full text-xs font-bold"
            style={{ backgroundColor: statusTone.bg, color: statusTone.color }}
          >
            {statusTone.label}
          </span>
        </div>

        {/* Crisp 2×2 key timings grid */}
        <div className="grid grid-cols-2 gap-2.5">
          <div
            className="rounded-2xl border p-3"
            style={{ backgroundColor: 'var(--surface-muted)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: 'var(--ink-muted)' }}>
              <Sunrise className="w-3.5 h-3.5" style={{ color: 'var(--marigold)' }} />
              <span>{dict.today.sunrise}</span>
            </div>
            <p className="m-0 mt-1 text-sm font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
              {fmt(summary.sunrise ?? '—')}
            </p>
          </div>

          <div
            className="rounded-2xl border p-3"
            style={{ backgroundColor: 'var(--surface-muted)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: 'var(--ink-muted)' }}>
              <Sunset className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              <span>{dict.today.sunset}</span>
            </div>
            <p className="m-0 mt-1 text-sm font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
              {fmt(summary.sunset ?? '—')}
            </p>
          </div>

          <div
            className="rounded-2xl border p-3"
            style={{ backgroundColor: 'var(--auspicious-soft)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between gap-1 text-[11px] font-semibold" style={{ color: 'var(--auspicious)' }}>
              <span>{dict.today.abhijitMuhurat}</span>
              <JargonTooltip termKey="abhijit" />
            </div>
            <p className="m-0 mt-1 text-xs sm:text-sm font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
              {summary.abhijitMuhurta?.start && summary.abhijitMuhurta?.end
                ? `${fmt(summary.abhijitMuhurta.start)} – ${fmt(summary.abhijitMuhurta.end)}`
                : '—'}
            </p>
          </div>

          <div
            className="rounded-2xl border p-3"
            style={{ backgroundColor: 'var(--caution-soft)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between gap-1 text-[11px] font-semibold" style={{ color: 'var(--caution)' }}>
              <span>{dict.today.rahuKaal}</span>
              <JargonTooltip termKey="rahu_kaal" />
            </div>
            <p className="m-0 mt-1 text-xs sm:text-sm font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
              {summary.rahuKaal?.start && summary.rahuKaal?.end
                ? `${fmt(summary.rahuKaal.start)} – ${fmt(summary.rahuKaal.end)}`
                : '—'}
            </p>
          </div>
        </div>

        {/* Nakshatra quick row */}
        <div
          className="flex items-center justify-between gap-2 text-xs pt-2 border-t"
          style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
        >
          <span className="flex items-center gap-1">
            {dict.today.nakshatra}: <strong style={{ color: 'var(--ink)' }}>{nakshatraLabel}</strong>
            <JargonTooltip termKey="nakshatra" />
          </span>
          {summary.nakshatra.endTime && (
            <span className="tabular-nums" style={{ color: 'var(--ink-muted)' }}>
              {dict.today.endsAt} {fmt(summary.nakshatra.endTime)}
            </span>
          )}
        </div>

        {/* Opt-in Chandrashtama indicator */}
        {isChandrashtama && (
          <div
            className="flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-medium"
            style={{
              backgroundColor: 'var(--caution-soft)',
              borderColor: 'var(--caution)',
              color: 'var(--caution)',
            }}
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className="flex-1">{dict.dayDetail.chandrashtamaWarning}</span>
            <JargonTooltip termKey="chandrashtama" />
          </div>
        )}
      </section>

      {/* 3. Today's Special Observance Card (or upcoming countdown) */}
      <section
        className="rounded-3xl border p-4 sm:p-5 space-y-3"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--ink-muted)' }}>
          <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--marigold)' }} />
          <span>
            {hasSpecialToday
              ? settings.lang === 'hi'
                ? 'आज के विशेष अवसर'
                : "Today's Observances"
              : settings.lang === 'hi'
              ? 'आगामी व्रत एवं त्योहार'
              : 'Coming Up Next'}
          </span>
        </div>

        {hasSpecialToday ? (
          <div className="space-y-2.5">
            {observanceChips.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {observanceChips.map((chip) => {
                  const bg =
                    chip.tone === 'auspicious'
                      ? 'var(--auspicious-soft)'
                      : chip.tone === 'caution'
                      ? 'var(--caution-soft)'
                      : 'var(--accent-soft)';
                  const fg =
                    chip.tone === 'auspicious'
                      ? 'var(--auspicious)'
                      : chip.tone === 'caution'
                      ? 'var(--caution)'
                      : 'var(--accent)';
                  return (
                    <span
                      key={chip.key}
                      className="px-3 py-1 rounded-full text-xs font-semibold"
                      style={{ backgroundColor: bg, color: fg }}
                    >
                      {chip.label}
                    </span>
                  );
                })}
              </div>
            )}

            {festivals.map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5"
                style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--border)' }}
              >
                <span className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>
                  {settings.lang === 'hi' ? f.nameHi : f.name}
                </span>
                <span
                  className="text-[11px] font-semibold uppercase"
                  style={{ color: 'var(--accent)' }}
                >
                  {dict.calendar.festival}
                </span>
              </div>
            ))}

            {holidays.map((h) => (
              <div
                key={h.id}
                className="flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5"
                style={{ backgroundColor: 'var(--surface-muted)', borderColor: 'var(--border)' }}
              >
                <span className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>
                  {settings.lang === 'hi' ? h.nameHi : h.name}
                </span>
                <span
                  className="text-[11px] font-semibold uppercase"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {h.scope}
                </span>
              </div>
            ))}

            {todayFamilyMatches.map((ft) => (
              <div
                key={ft.id}
                className="flex items-center gap-2.5 rounded-2xl border px-3.5 py-2.5"
                style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--border)' }}
              >
                <CalendarHeart className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                <span className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>
                  {ft.title}
                </span>
              </div>
            ))}

            {summary.eclipse && (
              <div
                className="rounded-2xl border px-3.5 py-2.5 text-xs font-semibold"
                style={{ backgroundColor: 'var(--caution-soft)', borderColor: 'var(--caution)', color: 'var(--caution)' }}
              >
                {settings.lang === 'hi' ? summary.eclipse.nameHi || summary.eclipse.name : summary.eclipse.name}
              </div>
            )}
          </div>
        ) : upcomingItems.length > 0 ? (
          <div className="space-y-2">
            {upcomingItems.map((item) => (
              <button
                key={`${item.isoDate}-${item.nameEn}`}
                type="button"
                onClick={() => onSelectDate?.(item.isoDate)}
                className="w-full flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 text-left transition-colors cursor-pointer"
                style={{ backgroundColor: 'var(--surface-muted)', borderColor: 'var(--border)', minHeight: 'auto' }}
              >
                <div className="min-w-0">
                  <p className="m-0 text-sm font-semibold truncate" style={{ color: 'var(--ink)' }}>
                    {settings.lang === 'hi' ? item.nameHi : item.nameEn}
                  </p>
                  <p className="m-0 mt-0.5 text-xs tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                    {fmt(item.isoDate)}
                  </p>
                </div>
                <span
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold tabular-nums"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  {fmt(item.daysUntil)}d
                  <ArrowRight className="w-3 h-3" />
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="m-0 text-xs" style={{ color: 'var(--ink-muted)' }}>
            {dict.today.noneToday}
          </p>
        )}
      </section>

      {/* 4. Primary Share Card CTA */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <button
          type="button"
          onClick={() => {
            playTapTick(settings.soundHapticsEnabled);
            triggerHaptic(12, settings.soundHapticsEnabled);
            onOpenShareCard(summary, shareTitleEn, shareTitleHi);
          }}
          className="flex-1 flex items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-bold transition-transform active:scale-[0.98] cursor-pointer"
          style={{
            backgroundColor: 'var(--accent)',
            color: '#FFFFFF',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <Share2 className="w-4 h-4" />
          <span>{dict.today.shareTodayCard}</span>
        </button>

        {onSelectDate && (
          <button
            type="button"
            onClick={() => onSelectDate(todayIso)}
            className="flex items-center justify-center gap-1.5 rounded-2xl border px-4 py-3.5 text-sm font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--ink)',
            }}
          >
            <span>{dict.today.viewFullDay}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Subtle Astronomy Footer */}
      <p
        className="m-0 pb-2 text-center text-[11px] leading-relaxed"
        style={{ color: 'var(--ink-muted)' }}
      >
        {settings.location.name} • Lahiri Ayanamsa • Udaya Tithi (Sunrise) Rule
      </p>
    </div>
  );
}
