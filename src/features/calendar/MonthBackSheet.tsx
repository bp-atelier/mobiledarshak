import { useMemo } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  ChevronRight,
  RotateCcw,
  Sparkles,
  Star,
} from 'lucide-react';
import { JargonTooltip } from '../../components/shared/JargonTooltip';
import { formatNumeral, getDict } from '../../data/i18n';
import { getMuhuratsForMonth } from '../../engine/muhuratEngine';
import { getPlanetaryTransitsForMonth } from '../../engine/panchangService';
import type {
  AppLanguage,
  DayPanchangSummary,
  FestivalItem,
  HolidayItem,
  LocationEntry,
  MuhuratCategory,
  NumeralSystem,
} from '../../types';

export interface MonthBackSheetProps {
  year: number;
  month: number; // 1..12
  days: DayPanchangSummary[];
  holidaysByDate: Map<string, HolidayItem[]>;
  festivalsByDate: Map<string, FestivalItem[]>;
  location: LocationEntry;
  lang: AppLanguage;
  numerals: NumeralSystem;
  onSelectDate: (isoDate: string) => void;
  onFlipToFront: () => void;
}

function formatDayBadge(isoDate: string, lang: AppLanguage, numerals: NumeralSystem): string {
  const parts = isoDate.split('-');
  const d = Number(parts[2] ?? 1);
  const m = Number(parts[1] ?? 1);
  const dict = getDict(lang);
  return `${formatNumeral(d, numerals)} ${dict.months.gregorianShort[m - 1] ?? ''}`;
}

/**
 * Back side of the tactile 3D Kaaldarshak flip sheet indexing:
 *  1. Vrat & Tyohar list
 *  2. Auspicious Muhurats (with honest Pandit/Kundli disclaimer)
 *  3. Inauspicious / Caution Windows (Panchak, Bhadra, Kharmas)
 *  4. Eclipses (Grahan) & Planetary Transits (Grah Gochar — pure astronomy, zero rashifal)
 *  5. Government, Bank & Filtered State Holidays
 */
export function MonthBackSheet({
  year,
  month,
  days,
  holidaysByDate,
  festivalsByDate,
  location,
  lang,
  numerals,
  onSelectDate,
  onFlipToFront,
}: MonthBackSheetProps) {
  const isHi = lang === 'hi';
  const dict = getDict(lang);
  const fmt = (v: string | number) => formatNumeral(v, numerals);

  // 1. Vrat & Tyohar entries across month
  const vratAndFestivals = useMemo(() => {
    const items: Array<{ isoDate: string; title: string; badge: string; isMajor?: boolean }> = [];
    for (const day of days) {
      const fests = festivalsByDate.get(day.isoDate) ?? [];
      for (const f of fests) {
        items.push({
          isoDate: day.isoDate,
          title: isHi ? f.nameHi : f.name,
          badge: f.isVrat ? dict.calendar.vrat : dict.calendar.festival,
          isMajor: f.isMajor,
        });
      }
      const alreadyHasEk = fests.some((f) => /ekadashi|एकादशी/i.test(`${f.name} ${f.nameHi}`));
      if (day.isEkadashi && !alreadyHasEk) {
        items.push({
          isoDate: day.isoDate,
          title: isHi ? 'एकादशी व्रत' : 'Ekadashi Vrat',
          badge: dict.calendar.vrat,
        });
      }
      if (day.isPradosh) {
        items.push({
          isoDate: day.isoDate,
          title: isHi ? 'प्रदोष व्रत' : 'Pradosh Vrat',
          badge: dict.calendar.vrat,
        });
      }
      if (day.isSankashti) {
        items.push({
          isoDate: day.isoDate,
          title: isHi ? 'संकष्टी चतुर्थी' : 'Sankashti Chaturthi',
          badge: dict.calendar.vrat,
        });
      }
      if (day.isPurnima) {
        items.push({
          isoDate: day.isoDate,
          title: isHi ? 'पूर्णिमा' : 'Purnima (Full Moon)',
          badge: isHi ? 'पूर्णिमा' : 'Lunar',
        });
      }
      if (day.isAmavasya) {
        items.push({
          isoDate: day.isoDate,
          title: isHi ? 'अमावस्या' : 'Amavasya (New Moon)',
          badge: isHi ? 'अमावस्या' : 'Lunar',
        });
      }
    }
    return items;
  }, [days, festivalsByDate, isHi, dict.calendar.festival, dict.calendar.vrat]);

  // 2. Muhurats
  const muhuratsByCat = useMemo(() => {
    try {
      return getMuhuratsForMonth(year, month, location);
    } catch {
      return {
        vivah: [],
        griha_pravesh: [],
        vehicle: [],
        naamkaran: [],
      };
    }
  }, [year, month, location]);

  // 3. Panchak / Bhadra / Kharmas days
  const cautionWindows = useMemo(() => {
    const panchakDates = days.filter((d) => d.panchakActive).map((d) => d.isoDate);
    const bhadraDates = days.filter((d) => d.bhadraActive).map((d) => d.isoDate);
    const kharmasDays = days.filter((d) => d.isKharmas).map((d) => d.isoDate);
    return { panchakDates, bhadraDates, kharmasDays };
  }, [days]);

  // 4. Eclipses & Gochar
  const eclipses = useMemo(
    () => days.filter((d) => d.eclipse).map((d) => ({ isoDate: d.isoDate, eclipse: d.eclipse! })),
    [days]
  );

  const gochars = useMemo(() => {
    try {
      return getPlanetaryTransitsForMonth(year, month, location);
    } catch {
      return [];
    }
  }, [year, month, location]);

  // 5. Holidays across month
  const allHolidays = useMemo(() => {
    const list: HolidayItem[] = [];
    for (const day of days) {
      const hs = holidaysByDate.get(day.isoDate) ?? [];
      list.push(...hs);
    }
    return list;
  }, [days, holidaysByDate]);

  const categories: MuhuratCategory[] = ['vivah', 'griha_pravesh', 'vehicle', 'naamkaran'];

  return (
    <div
      className="rounded-2xl border p-4 space-y-5"
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--border)',
        color: 'var(--ink)',
      }}
    >
      {/* Header with flip-back button */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
        <div className="min-w-0">
          <h3 className="m-0 text-base font-bold truncate">
            {dict.months.gregorian[month - 1]} {fmt(year)} —{' '}
            {isHi ? 'मास विवरण' : 'Month Almanac'}
          </h3>
          <p className="m-0 text-xs" style={{ color: 'var(--ink-muted)' }}>
            {isHi ? 'किसी भी तिथि पर टैप कर पूरा पंचांग देखें' : 'Tap any row to open Day Detail'}
          </p>
        </div>

        <button
          type="button"
          onClick={onFlipToFront}
          className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold shrink-0 cursor-pointer"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--accent)',
            color: 'var(--accent)',
            minHeight: 'auto',
          }}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {isHi ? 'कैलेंडर' : 'Front'}
        </button>
      </div>

      {/* 1. Vrat & Tyohar */}
      <section>
        <h4 className="m-0 mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
          <Sparkles className="w-3.5 h-3.5" />
          <span>{isHi ? 'व्रत एवं त्योहार' : 'Vrats & Festivals'}</span>
        </h4>
        {vratAndFestivals.length === 0 ? (
          <p className="m-0 text-xs" style={{ color: 'var(--ink-muted)' }}>
            {dict.calendar.noEvents}
          </p>
        ) : (
          <div className="space-y-1.5">
            {vratAndFestivals.map((item, idx) => (
              <button
                key={`${item.isoDate}-${item.title}-${idx}`}
                type="button"
                onClick={() => onSelectDate(item.isoDate)}
                className="w-full flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer"
                style={{
                  backgroundColor: item.isMajor ? 'var(--accent-soft)' : 'var(--surface-muted)',
                  borderColor: 'var(--border)',
                  minHeight: 'auto',
                }}
              >
                <span className="text-xs font-bold tabular-nums w-16 shrink-0" style={{ color: 'var(--accent)' }}>
                  {formatDayBadge(item.isoDate, lang, numerals)}
                </span>
                <span className="flex-1 text-xs font-semibold truncate" style={{ color: 'var(--ink)' }}>
                  {item.title}
                </span>
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0" style={{ backgroundColor: 'var(--surface)', color: 'var(--ink-muted)' }}>
                  {item.badge}
                </span>
                <ChevronRight className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ink-muted)' }} />
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 2. Auspicious Muhurats */}
      <section>
        <h4 className="m-0 mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--auspicious)' }}>
          <Star className="w-3.5 h-3.5" />
          <span>{isHi ? 'शुभ मुहूर्त' : 'Auspicious Muhurats'}</span>
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {categories.map((cat) => {
            const list = muhuratsByCat[cat] ?? [];
            return (
              <div
                key={cat}
                className="rounded-xl border p-2.5"
                style={{ backgroundColor: 'var(--surface-muted)', borderColor: 'var(--border)' }}
              >
                <p className="m-0 text-xs font-bold mb-1.5" style={{ color: 'var(--ink)' }}>
                  {dict.finder.muhuratTypes[cat]}
                </p>
                {list.length === 0 ? (
                  <p className="m-0 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    {isHi ? 'इस माह कोई प्रमुख तिथि नहीं' : 'No dates this month'}
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {list.slice(0, 12).map((m) => (
                      <button
                        key={`${cat}-${m.isoDate}`}
                        type="button"
                        onClick={() => onSelectDate(m.isoDate)}
                        className="rounded-lg border px-2 py-0.5 text-[11px] font-semibold tabular-nums cursor-pointer"
                        style={{
                          backgroundColor: 'var(--surface)',
                          borderColor: 'var(--auspicious)',
                          color: 'var(--auspicious)',
                          minHeight: 'auto',
                        }}
                      >
                        {formatDayBadge(m.isoDate, lang, numerals)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <p className="m-0 mt-2 text-[11px] leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
          {isHi
            ? 'अस्वीकरण: ये तिथियाँ पंचांग शुद्धि पर आधारित सामान्य मार्गदर्शन हैं। विवाह व गृह प्रवेश के लिए कृपया अपनी कुंडली के अनुसार स्थानीय पुरोहित/पंडित से परामर्श लें।'
            : 'Disclaimer: These dates are general Panchang-based guidance. Please consult a family priest/pandit with your Kundli before finalizing Vivah or Griha Pravesh.'}
        </p>
      </section>

      {/* 3. Inauspicious / Caution Windows */}
      {(cautionWindows.panchakDates.length > 0 ||
        cautionWindows.bhadraDates.length > 0 ||
        cautionWindows.kharmasDays.length > 0) && (
        <section>
          <h4 className="m-0 mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--caution)' }}>
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{isHi ? 'सावधानी काल (पंचक / भद्रा)' : 'Caution Windows'}</span>
          </h4>
          <div className="space-y-2 text-xs">
            {cautionWindows.panchakDates.length > 0 && (
              <div className="rounded-xl border p-2.5" style={{ backgroundColor: 'var(--caution-soft)', borderColor: 'var(--border)' }}>
                <div className="flex items-center gap-1 font-bold mb-1" style={{ color: 'var(--caution)' }}>
                  <span>{isHi ? 'पंचक' : 'Panchak'}</span>
                  <JargonTooltip termKey="panchak" iconSize={12} />
                </div>
                <div className="flex flex-wrap gap-1">
                  {cautionWindows.panchakDates.map((d) => (
                    <button
                      key={`pk-${d}`}
                      type="button"
                      onClick={() => onSelectDate(d)}
                      className="rounded px-1.5 py-0.5 text-[11px] font-semibold tabular-nums cursor-pointer"
                      style={{ backgroundColor: 'var(--surface)', color: 'var(--ink)', minHeight: 'auto' }}
                    >
                      {formatDayBadge(d, lang, numerals)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {cautionWindows.bhadraDates.length > 0 && (
              <div className="rounded-xl border p-2.5" style={{ backgroundColor: 'var(--surface-muted)', borderColor: 'var(--border)' }}>
                <div className="flex items-center gap-1 font-bold mb-1" style={{ color: 'var(--ink)' }}>
                  <span>{isHi ? 'भद्रा (विष्टि करण)' : 'Bhadra (Vishti Karana)'}</span>
                  <JargonTooltip termKey="vishti_bhadra" iconSize={12} />
                </div>
                <div className="flex flex-wrap gap-1">
                  {cautionWindows.bhadraDates.map((d) => (
                    <button
                      key={`bh-${d}`}
                      type="button"
                      onClick={() => onSelectDate(d)}
                      className="rounded px-1.5 py-0.5 text-[11px] font-semibold tabular-nums cursor-pointer"
                      style={{ backgroundColor: 'var(--surface)', color: 'var(--ink-secondary)', minHeight: 'auto' }}
                    >
                      {formatDayBadge(d, lang, numerals)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {cautionWindows.kharmasDays.length > 0 && (
              <div className="rounded-xl border p-2.5" style={{ backgroundColor: 'var(--marigold-soft)', borderColor: 'var(--border)' }}>
                <div className="flex items-center gap-1 font-bold" style={{ color: 'var(--marigold)' }}>
                  <span>
                    {isHi
                      ? `खरमास सक्रिय (${fmt(cautionWindows.kharmasDays.length)} दिन)`
                      : `Kharmas active (${fmt(cautionWindows.kharmasDays.length)} days)`}
                  </span>
                  <JargonTooltip termKey="kharmas" iconSize={12} />
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 4. Eclipses (Grahan) & Planetary Transits (Grah Gochar) */}
      {(eclipses.length > 0 || gochars.length > 0) && (
        <section>
          <h4 className="m-0 mb-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
            {isHi ? 'ग्रहण एवं ग्रह गोचर (खगोल विज्ञान)' : 'Eclipses & Planetary Transits'}
          </h4>
          <div className="space-y-1.5">
            {eclipses.map(({ isoDate, eclipse }) => (
              <button
                key={`ec-${isoDate}`}
                type="button"
                onClick={() => onSelectDate(isoDate)}
                className="w-full flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left cursor-pointer"
                style={{
                  backgroundColor: 'var(--caution-soft)',
                  borderColor: 'var(--caution)',
                  minHeight: 'auto',
                }}
              >
                <span className="text-xs font-bold tabular-nums w-16 shrink-0" style={{ color: 'var(--caution)' }}>
                  {formatDayBadge(isoDate, lang, numerals)}
                </span>
                <span className="flex-1 text-xs font-semibold truncate">
                  {isHi ? eclipse.nameHi ?? eclipse.name : eclipse.name}
                </span>
                <ChevronRight className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--caution)' }} />
              </button>
            ))}

            {gochars.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => onSelectDate(g.isoDate)}
                className="w-full flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left cursor-pointer"
                style={{
                  backgroundColor: 'var(--surface-muted)',
                  borderColor: 'var(--border)',
                  minHeight: 'auto',
                }}
              >
                <span className="text-xs font-bold tabular-nums w-16 shrink-0" style={{ color: 'var(--accent)' }}>
                  {formatDayBadge(g.isoDate, lang, numerals)}
                </span>
                <span className="flex-1 text-xs truncate">
                  <strong>{isHi ? g.planetHi : g.planet}</strong>:{' '}
                  {isHi ? `${g.fromRashiHi} → ${g.toRashiHi}` : `${g.fromRashi} → ${g.toRashi}`}
                </span>
                <ChevronRight className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ink-muted)' }} />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 5. Holidays */}
      <section>
        <h4 className="m-0 mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
          <CalendarDays className="w-3.5 h-3.5" />
          <span>{isHi ? 'शासकीय, बैंक एवं राज्य अवकाश' : 'Government, Bank & State Holidays'}</span>
        </h4>
        {allHolidays.length === 0 ? (
          <p className="m-0 text-xs" style={{ color: 'var(--ink-muted)' }}>
            {isHi ? 'इस माह कोई अवकाश दर्ज नहीं।' : 'No holidays in this month for selected filters.'}
          </p>
        ) : (
          <div className="space-y-1.5">
            {allHolidays.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => onSelectDate(h.isoDate)}
                className="w-full flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left cursor-pointer"
                style={{
                  backgroundColor: 'var(--surface-muted)',
                  borderColor: 'var(--border)',
                  minHeight: 'auto',
                }}
              >
                <span className="text-xs font-bold tabular-nums w-16 shrink-0" style={{ color: 'var(--auspicious)' }}>
                  {formatDayBadge(h.isoDate, lang, numerals)}
                </span>
                <span className="flex-1 text-xs font-semibold truncate">{isHi ? h.nameHi : h.name}</span>
                <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded-full shrink-0" style={{ backgroundColor: 'var(--surface)', color: 'var(--ink-muted)' }}>
                  {h.scope}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Bottom flip-back button */}
      <button
        type="button"
        onClick={onFlipToFront}
        className="w-full inline-flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-bold cursor-pointer"
        style={{
          backgroundColor: 'var(--accent-soft)',
          borderColor: 'var(--accent)',
          color: 'var(--accent)',
        }}
      >
        <RotateCcw className="w-4 h-4" />
        {dict.calendar.flipToFront}
      </button>
    </div>
  );
}
