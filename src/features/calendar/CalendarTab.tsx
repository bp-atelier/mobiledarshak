import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  FlipHorizontal2,
  MapPin,
} from 'lucide-react';
import { SeasonalBannerSVG, getRituForMonth } from '../../components/visuals/SeasonalBannerSVG';
import { formatNumeral, getDict } from '../../data/i18n';
import { getHolidaysForDay } from '../../engine/holidayEngine';
import { getCurrentLunarMonthLabel } from '../../engine/multiCalendar';
import {
  getDayFestivals,
  getDayPanchang,
  getLiveStatus,
  getMonthPanchang,
} from '../../engine/panchangService';
import { resolveFamilyTithiNextDates } from '../../engine/tithiMatcher';
import { getAllDateNotes, getAllFamilyTithis } from '../../store/db';
import { useSettings } from '../../store/useSettingsStore';
import type {
  DayPanchangSummary,
  FamilyTithiEntry,
  FestivalItem,
  HolidayItem,
} from '../../types';
import { playPaperFlip, playTapTick, triggerHaptic } from '../../utils/soundHaptics';
import { DayDetailSheet } from './DayDetailSheet';
import { MonthBackSheet } from './MonthBackSheet';
import { MonthGrid } from './MonthGrid';
import { MonthYearPickerModal } from './MonthYearPickerModal';

export interface CalendarTabProps {
  /** Controlled selected ISO date from App shell */
  selectedDate?: string;
  onSelectDate?: (isoDate: string) => void;
  /** Optional external date jump request (e.g. from Khoj or Apne Din tabs) */
  jumpToIsoDate?: string | null;
  onJumpConsumed?: () => void;
  refreshTick?: number;
  onDataChanged?: () => void;
  onOpenLocationPicker?: () => void;
  onOpenShareCard?: (
    summary: DayPanchangSummary,
    festivalNameEn?: string,
    festivalNameHi?: string
  ) => void;
}

function getTodayIso(tzOffsetMin: number): string {
  const shifted = new Date(Date.now() + tzOffsetMin * 60_000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseIsoYearMonth(iso: string): { year: number; month: number } {
  const [y, m] = iso.split('-').map(Number);
  return {
    year: Number.isFinite(y) ? y : new Date().getFullYear(),
    month: Number.isFinite(m) && m >= 1 && m <= 12 ? m : new Date().getMonth() + 1,
  };
}

export function CalendarTab({
  selectedDate,
  onSelectDate,
  jumpToIsoDate,
  onJumpConsumed,
  refreshTick = 0,
  onDataChanged,
  onOpenLocationPicker,
  onOpenShareCard,
}: CalendarTabProps) {
  const { settings } = useSettings();
  const lang = settings.lang;
  const numerals = settings.numerals;
  const isHi = lang === 'hi';
  const dict = getDict(lang);
  const fmt = (v: string | number) => formatNumeral(v, numerals);
  const soundOn = settings.soundHapticsEnabled;

  const todayIso = useMemo(
    () => getTodayIso(settings.location.tzOffsetMin),
    [settings.location.tzOffsetMin]
  );

  const initialYM = parseIsoYearMonth(selectedDate || todayIso);
  const [viewYear, setViewYear] = useState(initialYM.year);
  const [viewMonth, setViewMonth] = useState(initialYM.month);
  const [isFlipped, setIsFlipped] = useState(false);
  const [selectedIso, setSelectedIso] = useState<string>(selectedDate || todayIso);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [localRefresh, setLocalRefresh] = useState(0);
  const [nowTick, setNowTick] = useState(() => new Date());

  // Sync when parent App updates controlled selectedDate (e.g. jumping from Khoj/Aaj/Apne Din)
  useEffect(() => {
    if (!selectedDate) return;
    if (selectedDate !== selectedIso) {
      const { year, month } = parseIsoYearMonth(selectedDate);
      setViewYear(year);
      setViewMonth(month);
      setSelectedIso(selectedDate);
      setIsFlipped(false);
    }
  }, [selectedDate]); // eslint-disable-line react-hooks/exhaustive-deps

  const [noteDates, setNoteDates] = useState<Set<string>>(() => new Set());
  const [familyEntries, setFamilyEntries] = useState<FamilyTithiEntry[]>([]);

  // Refresh live status pill every 60 seconds
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Load saved margin notes & family tithis
  useEffect(() => {
    let active = true;
    Promise.all([getAllDateNotes(), getAllFamilyTithis()])
      .then(([notes, tithis]) => {
        if (!active) return;
        setNoteDates(new Set(notes.filter((n) => n.text.trim().length > 0).map((n) => n.isoDate)));
        setFamilyEntries(tithis);
      })
      .catch(() => {
        if (!active) return;
        setNoteDates(new Set());
        setFamilyEntries([]);
      });
    return () => {
      active = false;
    };
  }, [refreshTick, localRefresh]);

  // Honor external jump-to-date requests
  useEffect(() => {
    if (!jumpToIsoDate) return;
    const { year, month } = parseIsoYearMonth(jumpToIsoDate);
    setViewYear(year);
    setViewMonth(month);
    setSelectedIso(jumpToIsoDate);
    setIsFlipped(false);
    setSheetOpen(true);
    onJumpConsumed?.();
  }, [jumpToIsoDate, onJumpConsumed]);

  // Compute full month Panchang
  const monthDays = useMemo(() => {
    return getMonthPanchang(viewYear, viewMonth, settings.location, {
      lunarSystem: settings.lunarSystem,
      hijriOffset: settings.hijriOffset,
      enabledStates: settings.enabledStates,
      holidayLayers: settings.holidayLayers,
    });
  }, [
    viewYear,
    viewMonth,
    settings.location,
    settings.lunarSystem,
    settings.hijriOffset,
    settings.enabledStates,
    settings.holidayLayers,
  ]);

  // Today summary for Live Status Pill
  const todaySummary = useMemo(() => {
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

  const liveStatus = useMemo(
    () => getLiveStatus(todaySummary, nowTick),
    [todaySummary, nowTick]
  );

  // Build holiday & festival lookup maps for this month
  const { holidaysByDate, festivalsByDate } = useMemo(() => {
    const hMap = new Map<string, HolidayItem[]>();
    const fMap = new Map<string, FestivalItem[]>();
    const queryOpts = {
      lunarSystem: settings.lunarSystem,
      hijriOffset: settings.hijriOffset,
      enabledStates: settings.enabledStates,
      holidayLayers: settings.holidayLayers,
    };
    for (const day of monthDays) {
      const hs = getHolidaysForDay(day, {
        enabledStates: settings.enabledStates,
        holidayLayers: settings.holidayLayers,
        hijriOffset: settings.hijriOffset,
      });
      if (hs.length > 0) hMap.set(day.isoDate, hs);

      const fests = getDayFestivals(day.isoDate, settings.location, queryOpts);
      if (fests.length > 0) {
        fMap.set(day.isoDate, fests);
      }
    }
    return { holidaysByDate: hMap, festivalsByDate: fMap };
  }, [monthDays, settings.location, settings.lunarSystem, settings.enabledStates, settings.holidayLayers, settings.hijriOffset]);

  // Resolve family tithis falling inside the viewed year/month
  const { familyTithiDates, familyTithisByDate } = useMemo(() => {
    const dateSet = new Set<string>();
    const map = new Map<string, FamilyTithiEntry[]>();
    const monthPrefix = `${viewYear}-${String(viewMonth).padStart(2, '0')}-`;
    const fromIso = `${viewYear}-01-01`;

    for (const entry of familyEntries) {
      try {
        const occurrences = resolveFamilyTithiNextDates(entry, fromIso, settings.location, 1);
        for (const occ of occurrences) {
          if (occ.isoDate.startsWith(monthPrefix)) {
            dateSet.add(occ.isoDate);
            const existing = map.get(occ.isoDate) ?? [];
            existing.push(entry);
            map.set(occ.isoDate, existing);
          }
        }
      } catch {
        // Skip invalid entry gracefully
      }
    }
    return { familyTithiDates: dateSet, familyTithisByDate: map };
  }, [familyEntries, viewYear, viewMonth, settings.location]);

  // Multi-era subheader labels
  const lunarMonthLabel = useMemo(
    () => getCurrentLunarMonthLabel(monthDays, lang),
    [monthDays, lang]
  );

  const eraLabel = useMemo(() => {
    if (monthDays.length === 0) return '';
    const first = monthDays[0];
    const last = monthDays[monthDays.length - 1];
    const vs =
      first.vikramSamvat === last.vikramSamvat
        ? `${fmt(first.vikramSamvat)}`
        : `${fmt(first.vikramSamvat)}–${fmt(last.vikramSamvat)}`;
    const ss =
      first.shakaSamvat === last.shakaSamvat
        ? `${fmt(first.shakaSamvat)}`
        : `${fmt(first.shakaSamvat)}–${fmt(last.shakaSamvat)}`;

    let hijriPart = '';
    if (first.hijri && last.hijri) {
      const m1 = isHi ? first.hijri.monthNameHi : first.hijri.monthName;
      const m2 = isHi ? last.hijri.monthNameHi : last.hijri.monthName;
      hijriPart =
        first.hijri.month === last.hijri.month
          ? `${m1} ${fmt(first.hijri.year)}`
          : `${m1}–${m2} ${fmt(last.hijri.year)}`;
    }
    return { vs, ss, hijriPart };
  }, [monthDays, isHi, numerals]);

  const rituInfo = getRituForMonth(viewMonth);

  const selectedSummary = useMemo(() => {
    const inMonth = monthDays.find((d) => d.isoDate === selectedIso);
    if (inMonth) return inMonth;
    if (selectedIso === todayIso) return todaySummary;
    return monthDays[0] ?? null;
  }, [monthDays, selectedIso, todayIso, todaySummary]);

  const goPrevMonth = () => {
    playPaperFlip(soundOn);
    triggerHaptic(8, soundOn);
    setIsFlipped(false);
    setViewMonth((m) => {
      if (m === 1) {
        setViewYear((y) => Math.max(1950, y - 1));
        return 12;
      }
      return m - 1;
    });
  };

  const goNextMonth = () => {
    playPaperFlip(soundOn);
    triggerHaptic(8, soundOn);
    setIsFlipped(false);
    setViewMonth((m) => {
      if (m === 12) {
        setViewYear((y) => Math.min(2100, y + 1));
        return 1;
      }
      return m + 1;
    });
  };

  const goToday = () => {
    playTapTick(soundOn);
    triggerHaptic(8, soundOn);
    const { year, month } = parseIsoYearMonth(todayIso);
    setViewYear(year);
    setViewMonth(month);
    setSelectedIso(todayIso);
    setIsFlipped(false);
  };

  const toggleFlip = () => {
    playPaperFlip(soundOn);
    triggerHaptic(12, soundOn);
    setIsFlipped((prev) => !prev);
  };

  const handleSelectDate = (isoDate: string) => {
    setSelectedIso(isoDate);
    onSelectDate?.(isoDate);
    // On mobile viewports open the bottom sheet; on desktop (`lg:`) the right pane updates live
    if (typeof window === 'undefined' || window.innerWidth < 1024) {
      setSheetOpen(true);
    }
  };

  const handleBackSelectDate = (isoDate: string) => {
    setSelectedIso(isoDate);
    onSelectDate?.(isoDate);
    setSheetOpen(true);
  };

  const handleNoteChanged = () => {
    setLocalRefresh((n) => n + 1);
    onDataChanged?.();
  };

  const isViewingCurrentMonth =
    viewYear === Number(todayIso.slice(0, 4)) &&
    viewMonth === Number(todayIso.slice(5, 7));

  const liveColor =
    liveStatus.status === 'auspicious'
      ? 'var(--auspicious)'
      : liveStatus.status === 'inauspicious'
        ? 'var(--caution)'
        : 'var(--marigold)';
  const liveBg =
    liveStatus.status === 'auspicious'
      ? 'var(--auspicious-soft)'
      : liveStatus.status === 'inauspicious'
        ? 'var(--caution-soft)'
        : 'var(--marigold-soft)';

  return (
    <div className="px-3 sm:px-4 pb-6 pt-2 max-w-6xl mx-auto">
      {/* Right Now Live Status Pill */}
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <button
          type="button"
          onClick={() => {
            goToday();
            setSheetOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold min-w-0 max-w-full cursor-pointer transition-transform active:scale-95"
          style={{
            backgroundColor: liveBg,
            borderColor: liveColor,
            color: liveColor,
            minHeight: 'auto',
          }}
        >
          <span
            className="w-2 h-2 rounded-full shrink-0 animate-pulse"
            style={{ backgroundColor: liveColor }}
          />
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            {isHi ? liveStatus.titleHi : liveStatus.titleEn}
          </span>
          {liveStatus.remainingMinutes > 0 && (
            <span className="tabular-nums opacity-85 shrink-0">
              • {fmt(liveStatus.remainingMinutes)}{isHi ? ' मि.' : 'm'}
            </span>
          )}
        </button>

        {!isViewingCurrentMonth && (
          <button
            type="button"
            onClick={goToday}
            className="shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold cursor-pointer"
            style={{
              backgroundColor: 'var(--accent)',
              borderColor: 'var(--accent)',
              color: '#FFFFFF',
              minHeight: 'auto',
            }}
          >
            {dict.calendar.today}
          </button>
        )}
      </div>

      {/* Responsive Desktop Two-Pane Layout */}
      <div className="lg:grid lg:grid-cols-[minmax(0,1.25fr)_420px] xl:grid-cols-[minmax(0,1.35fr)_440px] lg:gap-6 items-start">
        {/* Left Pane: Kaaldarshak Flip Sheet */}
        <div className="space-y-3 min-w-0">
          {/* Multi-Era Wall Calendar Header Card with Seasonal SVG Banner */}
          <div
            className="relative rounded-2xl border overflow-hidden"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div className="relative">
              <SeasonalBannerSVG month={viewMonth} compact theme={settings.theme} />
              <div
                className="absolute inset-0 flex items-center justify-between px-3 sm:px-4"
                style={{
                  background:
                    settings.theme === 'dark'
                      ? 'linear-gradient(90deg, rgba(11,16,32,0.72) 0%, rgba(11,16,32,0.38) 60%, rgba(11,16,32,0.68) 100%)'
                      : 'linear-gradient(90deg, rgba(250,246,238,0.82) 0%, rgba(250,246,238,0.45) 60%, rgba(250,246,238,0.76) 100%)',
                }}
              >
                <button
                  type="button"
                  onClick={goPrevMonth}
                  aria-label={dict.calendar.prevMonth}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full border shrink-0 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--ink)',
                    minHeight: 'auto',
                  }}
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playTapTick(soundOn);
                    triggerHaptic(6, soundOn);
                    setMonthPickerOpen(true);
                  }}
                  aria-label={
                    isHi
                      ? 'महीना और वर्ष चुनने के लिए टैप करें'
                      : 'Tap to jump to any month and year'
                  }
                  className="text-center min-w-0 px-3 py-1 rounded-xl transition-transform active:scale-95 cursor-pointer"
                  style={{ minHeight: 'auto', backgroundColor: 'transparent' }}
                >
                  <h2 className="m-0 text-xl sm:text-2xl font-bold leading-tight truncate tabular-nums" style={{ color: 'var(--ink)' }}>
                    {dict.months.gregorian[viewMonth - 1]} {fmt(viewYear)}
                  </h2>
                  <p className="m-0 text-xs font-bold truncate" style={{ color: 'var(--accent)' }}>
                    {lunarMonthLabel} • {isHi ? rituInfo.nameHi : rituInfo.nameEn}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={goNextMonth}
                  aria-label={dict.calendar.nextMonth}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full border shrink-0 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--ink)',
                    minHeight: 'auto',
                  }}
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Multi-Era Subheader Strip */}
            <div
              className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3.5 py-2 border-t text-[11px]"
              style={{
                borderColor: 'var(--border)',
                color: 'var(--ink-secondary)',
              }}
            >
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 tabular-nums">
                {eraLabel && typeof eraLabel !== 'string' && (
                  <>
                    <span>
                      <strong>{isHi ? 'वि.सं.' : 'VS'}</strong> {eraLabel.vs}
                    </span>
                    <span>•</span>
                    <span>
                      <strong>{isHi ? 'शक' : 'Shaka'}</strong> {eraLabel.ss}
                    </span>
                    {eraLabel.hijriPart && (
                      <>
                        <span>•</span>
                        <span>{eraLabel.hijriPart}</span>
                      </>
                    )}
                  </>
                )}
              </div>

              {onOpenLocationPicker && (
                <button
                  type="button"
                  onClick={onOpenLocationPicker}
                  className="inline-flex items-center gap-1 font-semibold cursor-pointer"
                  style={{ color: 'var(--accent)', minHeight: 'auto' }}
                >
                  <MapPin className="w-3 h-3" />
                  <span className="truncate max-w-[120px]">
                    {isHi && settings.location.nameHi
                      ? settings.location.nameHi
                      : settings.location.name}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* 3D Flip-the-Sheet Container */}
          <div className="flip-scene">
            <div className={`flip-card ${isFlipped ? 'is-flipped' : ''}`}>
              {/* Front: Dual-Date Month Grid */}
              <div className="flip-face flip-front relative">
                <MonthGrid
                  year={viewYear}
                  month={viewMonth}
                  days={monthDays}
                  holidaysByDate={holidaysByDate}
                  festivalsByDate={festivalsByDate}
                  noteDates={noteDates}
                  familyTithiDates={familyTithiDates}
                  todayIso={todayIso}
                  selectedIso={selectedIso}
                  weekStart={settings.weekStart}
                  lang={lang}
                  numerals={numerals}
                  soundHapticsEnabled={soundOn}
                  onSelectDate={handleSelectDate}
                  onPrevMonth={goPrevMonth}
                  onNextMonth={goNextMonth}
                />

                {/* Bottom-right curled paper corner "Flip Sheet" button */}
                <button
                  type="button"
                  onClick={toggleFlip}
                  aria-label={dict.calendar.flipToBack}
                  className="mt-2.5 ml-auto flex items-center gap-2 rounded-full border pl-3.5 pr-4 py-2 text-xs font-bold shadow-sm transition-transform active:scale-95 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--accent)',
                    color: 'var(--accent)',
                    boxShadow: 'var(--shadow-card)',
                  }}
                >
                  <FlipHorizontal2 className="w-4 h-4" />
                  <span>{isHi ? 'पन्ना पलटें' : 'Flip Sheet'}</span>
                </button>
              </div>

              {/* Back: Month Almanac Index */}
              <div className="flip-face flip-back">
                <MonthBackSheet
                  year={viewYear}
                  month={viewMonth}
                  days={monthDays}
                  holidaysByDate={holidaysByDate}
                  festivalsByDate={festivalsByDate}
                  location={settings.location}
                  lang={lang}
                  numerals={numerals}
                  onSelectDate={handleBackSelectDate}
                  onFlipToFront={toggleFlip}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Pane (Desktop `lg:`): Inline live Day Detail */}
        <div className="hidden lg:block min-w-0">
          <DayDetailSheet
            isOpen
            inline
            onClose={() => {}}
            summary={selectedSummary}
            holidays={selectedSummary ? holidaysByDate.get(selectedSummary.isoDate) ?? [] : []}
            festivals={selectedSummary ? festivalsByDate.get(selectedSummary.isoDate) ?? [] : []}
            familyTithis={
              selectedSummary ? familyTithisByDate.get(selectedSummary.isoDate) ?? [] : []
            }
            todayIso={todayIso}
            onOpenShareCard={onOpenShareCard}
            onNoteChanged={handleNoteChanged}
          />
        </div>
      </div>

      {/* Mobile / Narrow Viewport Day Detail Bottom Sheet */}
      <div className="lg:hidden">
        <DayDetailSheet
          isOpen={sheetOpen}
          onClose={() => setSheetOpen(false)}
          summary={selectedSummary}
          holidays={selectedSummary ? holidaysByDate.get(selectedSummary.isoDate) ?? [] : []}
          festivals={selectedSummary ? festivalsByDate.get(selectedSummary.isoDate) ?? [] : []}
          familyTithis={
            selectedSummary ? familyTithisByDate.get(selectedSummary.isoDate) ?? [] : []
          }
          todayIso={todayIso}
          onOpenShareCard={onOpenShareCard}
          onNoteChanged={handleNoteChanged}
        />
      </div>

      {/* Quick Month & Year Jump Modal */}
      <MonthYearPickerModal
        isOpen={monthPickerOpen}
        onClose={() => setMonthPickerOpen(false)}
        selectedYear={viewYear}
        selectedMonth={viewMonth}
        todayYear={Number(todayIso.slice(0, 4))}
        todayMonth={Number(todayIso.slice(5, 7))}
        lang={lang}
        numerals={numerals}
        onSelect={(yr, mo) => {
          playPaperFlip(soundOn);
          triggerHaptic(8, soundOn);
          setViewYear(yr);
          setViewMonth(mo);
          setIsFlipped(false);
        }}
      />
    </div>
  );
}
