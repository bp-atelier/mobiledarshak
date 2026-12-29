import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarPlus,
  ChevronDown,
  ChevronUp,
  Compass,
  Heart,
  Moon,
  NotebookPen,
  Share2,
  Sun,
  Trash2,
} from 'lucide-react';
import { SafeAreaBottomSheet } from '../../components/layout/SafeAreaBottomSheet';
import { JargonTooltip } from '../../components/shared/JargonTooltip';
import { DynamicMoonSVG } from '../../components/visuals/DynamicMoonSVG';
import { FestivalArtwork } from '../../components/visuals/FestivalArtwork';
import { TimelineBar } from '../../components/visuals/TimelineBar';
import { formatNumeral, getDict } from '../../data/i18n';
import { formatCoordinates } from '../../engine/locationService';
import { isChandrashtamaDay } from '../../engine/panchangService';
import { deleteDateNote, getDateNote, putDateNote } from '../../store/db';
import { useSettings } from '../../store/useSettingsStore';
import type {
  DayPanchangSummary,
  FamilyTithiEntry,
  FestivalItem,
  HolidayItem,
} from '../../types';
import { downloadIcsFile, generateSingleEventIcs } from '../../utils/icsExporter';
import { playTapTick, triggerHaptic } from '../../utils/soundHaptics';

export interface DayDetailSheetProps {
  isOpen: boolean;
  onClose: () => void;
  summary: DayPanchangSummary | null;
  holidays?: HolidayItem[];
  festivals?: FestivalItem[];
  familyTithis?: FamilyTithiEntry[];
  todayIso: string;
  /** Render directly inline inside a desktop side pane instead of a bottom sheet */
  inline?: boolean;
  onOpenShareCard?: (
    summary: DayPanchangSummary,
    festivalNameEn?: string,
    festivalNameHi?: string
  ) => void;
  onNoteChanged?: () => void;
}

export function DayDetailSheet({
  isOpen,
  onClose,
  summary,
  holidays = [],
  festivals = [],
  familyTithis = [],
  todayIso,
  inline = false,
  onOpenShareCard,
  onNoteChanged,
}: DayDetailSheetProps) {
  const { settings } = useSettings();
  const lang = settings.lang;
  const numerals = settings.numerals;
  const dict = getDict(lang);
  const soundOn = settings.soundHapticsEnabled;
  const fmt = (v: string | number) => formatNumeral(v, numerals);

  const [noteText, setNoteText] = useState('');
  const [savedNoteText, setSavedNoteText] = useState('');
  const [noteStatus, setNoteStatus] = useState<string | null>(null);
  const [nightOpen, setNightOpen] = useState(false);
  const noteInputRef = useRef<HTMLTextAreaElement | null>(null);

  const isoDate = summary?.isoDate ?? '';

  useEffect(() => {
    let active = true;
    if (!isoDate) {
      setNoteText('');
      setSavedNoteText('');
      return;
    }
    setNoteStatus(null);
    getDateNote(isoDate)
      .then((note) => {
        if (!active) return;
        const txt = note?.text ?? '';
        setNoteText(txt);
        setSavedNoteText(txt);
      })
      .catch(() => {
        if (!active) return;
        setNoteText('');
        setSavedNoteText('');
      });
    return () => {
      active = false;
    };
  }, [isoDate]);

  if (!summary) {
    if (inline) {
      return (
        <div
          className="rounded-2xl border p-6 text-center text-sm"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
            color: 'var(--ink-muted)',
          }}
        >
          {dict.calendar.tapForDetails}
        </div>
      );
    }
    return null;
  }

  const isToday = summary.isoDate === todayIso;
  const isHi = lang === 'hi';
  const primaryFestival = festivals.find((f) => f.artworkKey) ?? festivals[0];
  const artworkKey = primaryFestival?.artworkKey;

  const moonIllumPct = Math.round((summary.moonIllumination ?? 0.5) * 100);
  const isWaxing = summary.paksha === 'shukla';
  const isChandrashtama =
    settings.chandrashtamaEnabled &&
    settings.userMoonRashi !== null &&
    isChandrashtamaDay(summary, settings.userMoonRashi);

  const displayDateHeader = `${fmt(summary.day)} ${dict.months.gregorian[summary.month - 1]} ${fmt(summary.year)}`;
  const displayWeekday = dict.weekdays.full[summary.weekday] ?? summary.weekdayName;
  const masaLabel = isHi ? summary.masaNameHi : summary.masaName;
  const pakshaLabel = dict.paksha[summary.paksha];
  const tithiLabel = isHi ? summary.tithi.nameHi : summary.tithi.name;
  const nakLabel = isHi ? summary.nakshatra.nameHi : summary.nakshatra.name;
  const yogaLabel = isHi ? summary.yoga.nameHi : summary.yoga.name;
  const karanaLabel = isHi ? summary.karana.nameHi : summary.karana.name;

  const handleSaveNote = async () => {
    const trimmed = noteText.trim();
    playTapTick(soundOn);
    triggerHaptic(8, soundOn);
    try {
      if (!trimmed) {
        await deleteDateNote(summary.isoDate);
        setSavedNoteText('');
        setNoteText('');
        setNoteStatus(isHi ? 'नोट हटाया गया' : 'Note cleared');
      } else {
        await putDateNote({
          isoDate: summary.isoDate,
          text: trimmed,
          updatedAt: Date.now(),
        });
        setSavedNoteText(trimmed);
        setNoteStatus(isHi ? 'नोट सहेजा गया' : 'Note saved');
      }
      onNoteChanged?.();
      window.setTimeout(() => setNoteStatus(null), 2000);
    } catch {
      setNoteStatus(isHi ? 'सहेजने में त्रुटि' : 'Failed to save');
    }
  };

  const handleDeleteNote = async () => {
    playTapTick(soundOn);
    try {
      await deleteDateNote(summary.isoDate);
      setNoteText('');
      setSavedNoteText('');
      setNoteStatus(isHi ? 'नोट हटाया गया' : 'Note deleted');
      onNoteChanged?.();
      window.setTimeout(() => setNoteStatus(null), 2000);
    } catch {
      setNoteStatus(isHi ? 'हटाने में त्रुटि' : 'Failed to delete');
    }
  };

  const handleExportIcs = () => {
    playTapTick(soundOn);
    triggerHaptic(8, soundOn);
    const title = primaryFestival
      ? isHi
        ? primaryFestival.nameHi
        : primaryFestival.name
      : `${masaLabel} ${pakshaLabel} ${tithiLabel}`;
    const descParts = [
      `${masaLabel} • ${pakshaLabel} • ${tithiLabel}`,
      `${dict.today.nakshatra}: ${nakLabel}`,
      summary.sunrise ? `${dict.today.sunrise}: ${summary.sunrise}` : '',
      summary.sunset ? `${dict.today.sunset}: ${summary.sunset}` : '',
      noteText.trim() ? `Note: ${noteText.trim()}` : '',
    ].filter(Boolean);

    const ics = generateSingleEventIcs({
      isoDate: summary.isoDate,
      title,
      description: descParts.join('\n'),
      location: settings.location.name,
      allDay: true,
    });
    downloadIcsFile(ics, `mobiledarshak-${summary.isoDate}.ics`);
  };

  const content = (
    <div className="space-y-4">
      {/* Full-bleed festival artwork banner when major festival has artworkKey */}
      {artworkKey && (
        <div className={inline ? 'rounded-t-2xl overflow-hidden -mx-0' : 'overflow-hidden'}>
          <FestivalArtwork
            artworkKey={artworkKey}
            title={isHi ? primaryFestival?.nameHi : primaryFestival?.name}
          />
        </div>
      )}

      <div className={`${inline ? 'px-4 pb-4' : 'px-5 pb-2'} ${artworkKey ? 'pt-1' : 'pt-3'} space-y-4`}>
        {/* Date & Lunar Hero Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="text-xs font-semibold px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: isToday ? 'var(--marigold-soft)' : 'var(--surface-muted)',
                  color: isToday ? 'var(--marigold)' : 'var(--ink-secondary)',
                }}
              >
                {displayWeekday}
                {isToday ? ` • ${dict.app.today}` : ''}
              </span>
              {summary.isAdhikMasa && (
                <span
                  className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                  }}
                >
                  {isHi ? 'अधिक मास' : 'Adhik Masa'}
                </span>
              )}
            </div>

            <h3
              className="m-0 mt-1.5 text-2xl font-bold leading-tight tabular-nums"
              style={{ color: 'var(--ink)' }}
            >
              {displayDateHeader}
            </h3>

            <p className="m-0 mt-1 text-sm font-semibold" style={{ color: 'var(--accent)' }}>
              {masaLabel} • {pakshaLabel} • {tithiLabel}
            </p>

            <p className="m-0 mt-0.5 text-xs tabular-nums" style={{ color: 'var(--ink-muted)' }}>
              {isHi ? 'विक्रम संवत' : 'VS'} {fmt(summary.vikramSamvat)} •{' '}
              {isHi ? 'शक संवत' : 'SS'} {fmt(summary.shakaSamvat)}
              {summary.hijri && (
                <>
                  {' '}
                  • {fmt(summary.hijri.day)}{' '}
                  {isHi ? summary.hijri.monthNameHi : summary.hijri.monthName}{' '}
                  {fmt(summary.hijri.year)}
                </>
              )}
            </p>
          </div>

          <div className="flex flex-col items-center shrink-0">
            <DynamicMoonSVG illumination={moonIllumPct} isWaxing={isWaxing} size={58} />
            <span
              className="text-[11px] font-semibold tabular-nums mt-0.5"
              style={{ color: 'var(--ink-muted)' }}
            >
              {fmt(moonIllumPct)}%
            </span>
          </div>
        </div>

        {/* Action Strip */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => {
              playTapTick(soundOn);
              triggerHaptic(8, soundOn);
              onOpenShareCard?.(summary, primaryFestival?.name, primaryFestival?.nameHi);
            }}
            className="flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 px-2 text-xs font-semibold transition-transform active:scale-95 cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent)',
              color: 'var(--accent)',
            }}
          >
            <Share2 className="w-4 h-4" />
            <span className="truncate">{isHi ? 'कार्ड साझा करें' : 'Share Card'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportIcs}
            className="flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 px-2 text-xs font-semibold transition-transform active:scale-95 cursor-pointer"
            style={{
              backgroundColor: 'var(--surface-muted)',
              borderColor: 'var(--border)',
              color: 'var(--ink)',
            }}
          >
            <CalendarPlus className="w-4 h-4" />
            <span className="truncate">{isHi ? 'कैलेंडर (.ics)' : 'Add (.ics)'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playTapTick(soundOn);
              noteInputRef.current?.focus();
              noteInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }}
            className="flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 px-2 text-xs font-semibold transition-transform active:scale-95 cursor-pointer"
            style={{
              backgroundColor: 'var(--surface-muted)',
              borderColor: 'var(--border)',
              color: 'var(--ink)',
            }}
          >
            <NotebookPen className="w-4 h-4" />
            <span className="truncate">{savedNoteText ? (isHi ? 'नोट बदलें' : 'Edit Note') : (isHi ? 'नोट जोड़ें' : 'Add Note')}</span>
          </button>
        </div>

        {/* Festivals, Holidays & Family Tithis */}
        {(festivals.length > 0 || holidays.length > 0 || familyTithis.length > 0) && (
          <div className="space-y-1.5">
            {festivals.map((f) => (
              <div
                key={f.id}
                className="flex items-start gap-2.5 rounded-xl border px-3 py-2"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--border)',
                }}
              >
                <span
                  className="mt-1 w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: 'var(--accent)' }}
                />
                <div className="min-w-0 flex-1">
                  <p className="m-0 text-sm font-bold" style={{ color: 'var(--ink)' }}>
                    {isHi ? f.nameHi : f.name}
                  </p>
                  {(f.tithiNote || f.tithiNoteHi || f.description || f.descriptionHi) && (
                    <p className="m-0 mt-0.5 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                      {isHi ? f.tithiNoteHi ?? f.descriptionHi : f.tithiNote ?? f.description}
                    </p>
                  )}
                </div>
                {f.isVrat && (
                  <span
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: 'var(--surface)',
                      color: 'var(--accent)',
                    }}
                  >
                    {dict.calendar.vrat}
                  </span>
                )}
              </div>
            ))}

            {holidays.map((h) => (
              <div
                key={h.id}
                className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2"
                style={{
                  backgroundColor: 'var(--auspicious-soft)',
                  borderColor: 'var(--border)',
                }}
              >
                <span className="text-sm font-semibold truncate" style={{ color: 'var(--ink)' }}>
                  {isHi ? h.nameHi : h.name}
                </span>
                <span
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 uppercase"
                  style={{
                    backgroundColor: 'var(--surface)',
                    color: h.scope === 'bank' ? 'var(--marigold)' : 'var(--auspicious)',
                  }}
                >
                  {h.scope === 'bank'
                    ? dict.calendar.bankHoliday
                    : h.scope === 'national'
                      ? dict.calendar.nationalHoliday
                      : h.scope === 'state'
                        ? dict.calendar.stateHoliday
                        : dict.calendar.internationalDay}
                </span>
              </div>
            ))}

            {familyTithis.map((ft) => (
              <div
                key={ft.id}
                className="flex items-center gap-2 rounded-xl border px-3 py-2"
                style={{
                  backgroundColor: 'var(--surface-muted)',
                  borderColor: '#8B5CF6',
                }}
              >
                <Heart className="w-4 h-4 shrink-0" style={{ color: '#8B5CF6' }} />
                <div className="min-w-0 flex-1">
                  <p className="m-0 text-sm font-bold truncate" style={{ color: 'var(--ink)' }}>
                    {ft.title}
                  </p>
                  <p className="m-0 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    {isHi ? 'मेरी पारिवारिक तिथि' : 'Saved Family Tithi'} • {ft.category}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Caution Badges: Eclipse, Panchak, Bhadra, Opt-in Chandrashtama */}
        {(summary.eclipse || summary.panchakActive || summary.bhadraActive || isChandrashtama) && (
          <div className="space-y-2">
            {summary.eclipse && (
              <div
                className="rounded-xl border p-3"
                style={{
                  backgroundColor: 'var(--caution-soft)',
                  borderColor: 'var(--caution)',
                }}
              >
                <div className="flex items-center gap-2 text-sm font-bold" style={{ color: 'var(--caution)' }}>
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{isHi ? summary.eclipse.nameHi ?? summary.eclipse.name : summary.eclipse.name}</span>
                  <JargonTooltip termKey="grahan" />
                </div>
                <p className="m-0 mt-1 text-xs tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
                  {summary.eclipse.startTime && `${fmt(summary.eclipse.startTime)} – ${fmt(summary.eclipse.endTime ?? '')}`}
                  {summary.eclipse.visibleInIndia === false && (
                    <span className="ml-2 font-semibold">
                      ({isHi ? 'भारत में अदृश्य' : 'Not visible locally'})
                    </span>
                  )}
                </p>
                {summary.eclipse.sutakStart && summary.eclipse.visibleInIndia !== false && (
                  <p className="m-0 mt-1 text-xs font-semibold tabular-nums" style={{ color: 'var(--caution)' }}>
                    {isHi ? 'सूतक काल' : 'Sutak Kaal'}: {fmt(summary.eclipse.sutakStart)} –{' '}
                    {fmt(summary.eclipse.sutakEnd ?? '')} <JargonTooltip termKey="sutak" />
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {summary.panchakActive && (
                <span
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border"
                  style={{
                    backgroundColor: 'var(--caution-soft)',
                    borderColor: 'var(--border)',
                    color: 'var(--caution)',
                  }}
                >
                  {dict.today.panchakActive} <JargonTooltip termKey="panchak" iconSize={12} />
                </span>
              )}
              {summary.bhadraActive && (
                <span
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border"
                  style={{
                    backgroundColor: 'var(--caution-soft)',
                    borderColor: 'var(--border)',
                    color: 'var(--caution)',
                  }}
                >
                  {dict.today.bhadraActive} <JargonTooltip termKey="vishti_bhadra" iconSize={12} />
                </span>
              )}
              {isChandrashtama && (
                <span
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border"
                  style={{
                    backgroundColor: 'var(--marigold-soft)',
                    borderColor: 'var(--marigold)',
                    color: 'var(--marigold)',
                  }}
                >
                  {dict.today.chandrashtamaAlert}{' '}
                  <JargonTooltip termKey="chandrashtama" iconSize={12} />
                </span>
              )}
            </div>
          </div>
        )}

        {/* Interactive Sunrise-to-Sunset Timeline */}
        <TimelineBar
          sunrise={summary.sunrise}
          sunset={summary.sunset}
          brahmaMuhurta={summary.brahmaMuhurta}
          abhijitMuhurta={summary.abhijitMuhurta}
          rahuKaal={summary.rahuKaal}
          yamaganda={summary.yamaganda}
          gulikaKaal={summary.gulikaKaal}
          choghadiyaDay={summary.choghadiyaDay}
          isToday={isToday}
          lang={lang}
          formatNum={fmt}
        />

        {/* Core 5 Panchang Limbs */}
        <section
          className="rounded-2xl border p-3.5"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
          }}
        >
          <h4 className="m-0 mb-2.5 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
            {isHi ? 'पंचांग के पाँच अंग' : 'Core 5 Panchang Limbs'}
          </h4>
          <dl className="m-0 divide-y" style={{ borderColor: 'var(--border)' }}>
            {[
              {
                key: 'tithi',
                label: dict.today.heroTithi,
                value: `${pakshaLabel} • ${tithiLabel}`,
                sub: summary.tithi.endTime
                  ? `${isHi ? 'समाप्ति' : 'Ends'} ${fmt(summary.tithi.endTime)}`
                  : undefined,
                jargon: 'tithi',
              },
              {
                key: 'vara',
                label: dict.today.vara,
                value: displayWeekday,
                sub: undefined,
                jargon: 'vara',
              },
              {
                key: 'nakshatra',
                label: dict.today.nakshatra,
                value: `${nakLabel}${summary.nakshatra.pada ? ` (${isHi ? 'पाद' : 'Pada'} ${fmt(summary.nakshatra.pada)})` : ''}`,
                sub: summary.nakshatra.endTime
                  ? `${isHi ? 'समाप्ति' : 'Ends'} ${fmt(summary.nakshatra.endTime)}`
                  : undefined,
                jargon: 'nakshatra',
              },
              {
                key: 'yoga',
                label: dict.today.yoga,
                value: yogaLabel,
                sub: summary.yoga.endTime
                  ? `${isHi ? 'समाप्ति' : 'Ends'} ${fmt(summary.yoga.endTime)}`
                  : undefined,
                jargon: 'yoga',
              },
              {
                key: 'karana',
                label: dict.today.karana,
                value: karanaLabel,
                sub: summary.bhadraActive
                  ? isHi
                    ? 'विष्टि / भद्रा सक्रिय'
                    : 'Vishti / Bhadra active'
                  : summary.karana.endTime
                    ? `${isHi ? 'समाप्ति' : 'Ends'} ${fmt(summary.karana.endTime)}`
                    : undefined,
                jargon: summary.bhadraActive ? 'vishti_bhadra' : 'karana',
                highlightCaution: Boolean(summary.bhadraActive),
              },
            ].map((item) => (
              <div
                key={item.key}
                className="flex items-start justify-between gap-3 py-2 first:pt-0 last:pb-0"
                style={{ borderColor: 'var(--border)' }}
              >
                <dt className="flex items-center gap-1.5 text-xs font-medium shrink-0" style={{ color: 'var(--ink-secondary)' }}>
                  <span>{item.label}</span>
                  <JargonTooltip termKey={item.jargon} iconSize={12} />
                </dt>
                <dd className="m-0 text-right min-w-0">
                  <span
                    className="block text-sm font-bold"
                    style={{ color: item.highlightCaution ? 'var(--caution)' : 'var(--ink)' }}
                  >
                    {item.value}
                  </span>
                  {item.sub && (
                    <span
                      className="block text-[11px] tabular-nums"
                      style={{ color: item.highlightCaution ? 'var(--caution)' : 'var(--ink-muted)' }}
                    >
                      {item.sub}
                    </span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Sun & Moon Timings */}
        <section
          className="grid grid-cols-2 gap-2.5"
          aria-label={isHi ? 'सूर्य एवं चंद्र समय' : 'Sun and Moon timings'}
        >
          <div
            className="rounded-2xl border p-3"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-1.5 text-xs font-bold mb-2" style={{ color: 'var(--marigold)' }}>
              <Sun className="w-4 h-4" />
              <span>{isHi ? 'सूर्य' : 'Sun'}</span>
            </div>
            <div className="flex justify-between text-xs mb-1">
              <span style={{ color: 'var(--ink-muted)' }}>{dict.today.sunrise}</span>
              <strong className="tabular-nums">{fmt(summary.sunrise ?? '—')}</strong>
            </div>
            <div className="flex justify-between text-xs">
              <span style={{ color: 'var(--ink-muted)' }}>{dict.today.sunset}</span>
              <strong className="tabular-nums">{fmt(summary.sunset ?? '—')}</strong>
            </div>
          </div>

          <div
            className="rounded-2xl border p-3"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-1.5 text-xs font-bold mb-2" style={{ color: 'var(--accent)' }}>
              <Moon className="w-4 h-4" />
              <span>{isHi ? 'चंद्र' : 'Moon'}</span>
            </div>
            <div className="flex justify-between text-xs mb-1">
              <span style={{ color: 'var(--ink-muted)' }}>{dict.today.moonrise}</span>
              <strong className="tabular-nums">{fmt(summary.moonrise ?? '—')}</strong>
            </div>
            <div className="flex justify-between text-xs">
              <span style={{ color: 'var(--ink-muted)' }}>{dict.today.moonset}</span>
              <strong className="tabular-nums">{fmt(summary.moonset ?? '—')}</strong>
            </div>
          </div>
        </section>

        {/* Context Cards: Disha Shoola, Moon Rashi, Collapsible Night Choghadiya */}
        <div className="grid grid-cols-2 gap-2.5">
          {summary.dishaShoola && (
            <div
              className="rounded-2xl border p-3"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center gap-1 text-[11px] font-semibold mb-1" style={{ color: 'var(--ink-muted)' }}>
                <Compass className="w-3.5 h-3.5" />
                <span>{dict.today.dishaShoola}</span>
                <JargonTooltip termKey="disha_shoola" iconSize={11} />
              </div>
              <p className="m-0 text-sm font-bold" style={{ color: 'var(--ink)' }}>
                {isHi ? summary.dishaShoola.directionHi : summary.dishaShoola.direction}
              </p>
            </div>
          )}

          {(summary.moonRashiName || summary.moonRashiNameHi) && (
            <div
              className="rounded-2xl border p-3"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <p className="m-0 text-[11px] font-semibold mb-1" style={{ color: 'var(--ink-muted)' }}>
                {dict.today.moonSign}
              </p>
              <p className="m-0 text-sm font-bold" style={{ color: 'var(--ink)' }}>
                {isHi ? summary.moonRashiNameHi ?? summary.moonRashiName : summary.moonRashiName}
              </p>
            </div>
          )}
        </div>

        {/* Collapsible Night Choghadiya */}
        {summary.choghadiyaNight && summary.choghadiyaNight.length > 0 && (
          <div
            className="rounded-2xl border overflow-hidden"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <button
              type="button"
              onClick={() => {
                playTapTick(soundOn);
                setNightOpen((prev) => !prev);
              }}
              aria-expanded={nightOpen}
              className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-bold cursor-pointer"
              style={{ color: 'var(--ink)', minHeight: 'auto' }}
            >
              <span className="inline-flex items-center gap-1.5">
                {dict.today.nightChoghadiya} {dict.today.choghadiya}
                <JargonTooltip termKey="choghadiya" iconSize={12} />
              </span>
              {nightOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {nightOpen && (
              <div className="divide-y border-t px-3.5 pb-2" style={{ borderColor: 'var(--border)' }}>
                {summary.choghadiyaNight.map((seg, i) => {
                  const isGood =
                    seg.quality === 'auspicious' ||
                    seg.quality === 'good' ||
                    /amrit|shubh|labh/i.test(seg.name);
                  const isBad = seg.quality === 'inauspicious' || /kaal|rog/i.test(seg.name);
                  return (
                    <div key={`${seg.name}-${i}`} className="flex items-center justify-between py-2 text-xs">
                      <span
                        className="font-semibold"
                        style={{
                          color: isGood
                            ? 'var(--auspicious)'
                            : isBad
                              ? 'var(--caution)'
                              : 'var(--ink-secondary)',
                        }}
                      >
                        {isHi && seg.nameHi ? seg.nameHi : seg.name}
                      </span>
                      <span className="tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                        {fmt(seg.start ?? '—')} – {fmt(seg.end ?? '—')}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Margin Note Editor */}
        <section
          className="rounded-2xl border p-3.5"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <label
              htmlFor={`margin-note-${summary.isoDate}`}
              className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--ink-muted)' }}
            >
              <NotebookPen className="w-3.5 h-3.5" />
              <span>{dict.calendar.marginNote}</span>
            </label>
            {noteStatus && (
              <span className="text-[11px] font-semibold" style={{ color: 'var(--auspicious)' }}>
                {noteStatus}
              </span>
            )}
          </div>
          <textarea
            ref={noteInputRef}
            id={`margin-note-${summary.isoDate}`}
            rows={2}
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder={
              isHi
                ? 'इस तिथि के लिए व्यक्तिगत नोट लिखें… (ऑफ़लाइन सहेजा जाता है)'
                : 'Write a personal margin note for this date… (saved offline)'
            }
            className="w-full rounded-xl border px-3 py-2 text-sm resize-none"
            style={{
              backgroundColor: 'var(--surface-muted)',
              borderColor: 'var(--border)',
              color: 'var(--ink)',
            }}
          />
          <div className="flex items-center justify-end gap-2 mt-2">
            {savedNoteText && (
              <button
                type="button"
                onClick={handleDeleteNote}
                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                style={{
                  borderColor: 'var(--border)',
                  color: 'var(--caution)',
                  minHeight: 'auto',
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                {dict.app.delete}
              </button>
            )}
            <button
              type="button"
              onClick={handleSaveNote}
              className="rounded-lg px-3.5 py-1.5 text-xs font-bold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: '#FFFFFF',
                minHeight: 'auto',
              }}
            >
              {dict.app.save}
            </button>
          </div>
        </section>

        {/* Transparent Astronomy Footer */}
        <footer
          className="text-center text-[11px] leading-relaxed pt-1"
          style={{ color: 'var(--ink-muted)' }}
        >
          {isHi ? 'गणना स्थान:' : 'Calculated for'}{' '}
          <strong style={{ color: 'var(--ink-secondary)' }}>
            {isHi && settings.location.nameHi ? settings.location.nameHi : settings.location.name}
          </strong>{' '}
          ({formatCoordinates(settings.location.lat, settings.location.lon)}) •{' '}
          {isHi ? 'लाहिड़ी अयनांश' : 'Lahiri Ayanamsa'} •{' '}
          {isHi ? 'उदय तिथि नियम' : 'Udaya Tithi (Sunrise) Rule'}
        </footer>
      </div>
    </div>
  );

  if (inline) {
    return (
      <aside
        className="rounded-2xl border overflow-hidden"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
          boxShadow: 'var(--shadow-card)',
        }}
        aria-label={displayDateHeader}
      >
        {content}
      </aside>
    );
  }

  return (
    <SafeAreaBottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={artworkKey ? undefined : displayDateHeader}
      subtitle={artworkKey ? undefined : `${masaLabel} • ${pakshaLabel} • ${tithiLabel}`}
      noPadding
      maxWidthClass="md:max-w-xl"
      ariaLabel={displayDateHeader}
    >
      {content}
    </SafeAreaBottomSheet>
  );
}
