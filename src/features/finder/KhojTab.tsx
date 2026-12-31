import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowLeftRight,
  BookmarkPlus,
  Building2,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Eclipse,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { JargonTooltip } from '../../components/shared/JargonTooltip';
import { getDict, formatNumeral } from '../../data/i18n';
import { getBankHolidaysForYear, getLongWeekends } from '../../engine/holidayEngine';
import { getEclipsesForYear, getMuhuratsForRange } from '../../engine/muhuratEngine';
import {
  findGregorianDatesForTithi,
  getUpcomingVratsAndFestivals,
  gregorianToHinduCoords,
} from '../../engine/tithiMatcher';
import { putFamilyTithi } from '../../store/db';
import { useSettings } from '../../store/useSettingsStore';
import type {
  FamilyTithiCategory,
  FamilyTithiEntry,
  LunarSystem,
  MuhuratCategory,
  Paksha,
} from '../../types';
import { downloadIcsFile, generateSingleEventIcs } from '../../utils/icsExporter';
import { playFestivalBell, playTapTick, triggerHaptic } from '../../utils/soundHaptics';

export interface KhojTabProps {
  onSelectDate?: (isoDate: string) => void;
  onDataChanged?: () => void;
}

type FinderSubView = 'vrats' | 'converter' | 'muhurat' | 'weekends';
type VratFilter =
  | 'all'
  | 'festival'
  | 'ekadashi'
  | 'pradosh'
  | 'sankashti'
  | 'purnima_amavasya'
  | 'sankranti';

function normalizeSearchText(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/\u093C/g, '') // Strip Devanagari nukta
    .replace(/\u0901/g, '\u0902') // Normalize chandrabindu -> anusvara
    .replace(/\s+/g, ' ');
}

// Common Hindi / Hinglish festival & vrat search synonyms so users always find matches
const SEARCH_SYNONYMS: ReadonlyArray<ReadonlyArray<string>> = [
  ['diwali', 'deepavali', 'dipawali', 'दीवाली', 'दिवाली', 'दीपावली', 'लक्ष्मी'],
  ['ekadashi', 'ekadasi', 'gyaras', 'एकादशी', 'ग्यारस'],
  ['pradosh', 'pradosham', 'प्रदोष'],
  ['sankashti', 'chaturthi', 'chauth', 'संकष्टी', 'चतुर्थी', 'चौथ', 'गणेश'],
  ['purnima', 'poornima', 'punam', 'पूर्णिमा', 'पूनम'],
  ['amavasya', 'amavas', 'amawashya', 'अमावस्या', 'अमावस'],
  ['sankranti', 'makar', 'संक्रांति', 'संक्रान्त', 'मकर'],
  ['holi', 'holika', 'dhulandi', 'होली', 'होलिका', 'धुलंडी'],
  ['navratri', 'navaratri', 'durga', 'नवरात्रि', 'नवरात्र', 'दुर्गा'],
  ['shivratri', 'mahashivratri', 'shivaratri', 'शिवरात्रि', 'महाशिवरात्रि', 'शिव'],
  ['janmashtami', 'krishna', 'जन्माष्टमी', 'कृष्ण'],
  ['raksha', 'rakhi', 'रक्षाबंधन', 'राखी'],
  ['dussehra', 'vijayadashami', 'dashami', 'दशहरा', 'विजयादशमी'],
  ['chhath', 'chath', 'छठ'],
  ['karwa', 'karva', 'करवा', 'करवाचौथ'],
  ['teej', 'तीज'],
  ['ram navami', 'ramnavami', 'राम नवमी', 'रामनवमी'],
  ['hanuman', 'हनुमान'],
  ['ganesh', 'ganpati', 'vinayaka', 'गणेश', 'गणपति', 'विनायक'],
  ['pongal', 'पोंगल'],
  ['onam', 'ओणम'],
  ['baisakhi', 'vaisakhi', 'बैसाखी', 'वैसाखी'],
  ['guru', 'गुरु', 'पूर्णिमा'],
  ['dhanteras', 'धनतेरस'],
  ['bhai dooj', 'bhaidooj', 'भाई दूज', 'भाईदूज'],
];

function expandSearchTerms(query: string): string[] {
  const norm = normalizeSearchText(query);
  if (!norm) return [];
  const terms = new Set<string>([norm]);
  for (const group of SEARCH_SYNONYMS) {
    if (group.some((tok) => norm.includes(normalizeSearchText(tok)) || normalizeSearchText(tok).includes(norm))) {
      for (const tok of group) terms.add(normalizeSearchText(tok));
    }
  }
  return Array.from(terms);
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatIsoPretty(
  isoDate: string,
  lang: 'en' | 'hi',
  numerals: 'latin' | 'devanagari',
): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const [y, m, d] = parts;
  const dict = getDict(lang);
  const dt = new Date(y, m - 1, d);
  const wd = dict.weekdays.short[dt.getDay()];
  const mon = dict.months.gregorianShort[m - 1];
  return formatNumeral(`${wd}, ${d} ${mon} ${y}`, numerals);
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

const MUHURAT_CATEGORIES: MuhuratCategory[] = ['vivah', 'griha_pravesh', 'vehicle', 'naamkaran'];
const FAMILY_CATEGORIES: FamilyTithiCategory[] = [
  'birthday',
  'anniversary',
  'shraddha',
  'puja',
  'other',
];

export function KhojTab({ onSelectDate, onDataChanged }: KhojTabProps) {
  const { settings } = useSettings();
  const dict = getDict(settings.lang);
  const isHi = settings.lang === 'hi';
  const todayIso = useMemo(() => getTodayIso(), []);
  const currentYear = Number(todayIso.slice(0, 4));
  const fmt = (val: string | number) => formatNumeral(val, settings.numerals);

  const [subView, setSubView] = useState<FinderSubView>('weekends');
  const [toast, setToast] = useState<string | null>(null);

  // ── 1. Vrats & Festivals state ──────────────────────────────────────────
  const [vratYear, setVratYear] = useState<number>(currentYear);
  const [vratYearModalOpen, setVratYearModalOpen] = useState(false);
  const [vratFilter, setVratFilter] = useState<VratFilter>('all');
  const [vratSearch, setVratSearch] = useState('');

  // ── 2. Tithi Converter state ────────────────────────────────────────────
  const [converterDir, setConverterDir] = useState<'g2h' | 'h2g'>('g2h');
  const [convIsoDate, setConvIsoDate] = useState<string>(todayIso);
  const [saveFormOpen, setSaveFormOpen] = useState(false);
  const [saveTitle, setSaveTitle] = useState('');
  const [saveCategory, setSaveCategory] = useState<FamilyTithiCategory>('birthday');
  const [saveLunarSystem, setSaveLunarSystem] = useState<LunarSystem>(settings.lunarSystem);

  const [h2gMasa, setH2gMasa] = useState<number>(0);
  const [h2gPaksha, setH2gPaksha] = useState<Paksha>('shukla');
  const [h2gTithi, setH2gTithi] = useState<number>(1);
  const [h2gSystem, setH2gSystem] = useState<LunarSystem>(settings.lunarSystem);
  const [h2gYear, setH2gYear] = useState<number>(currentYear);

  // ── 3. Muhurat & Grahan state ───────────────────────────────────────────
  const [mgMode, setMgMode] = useState<'muhurat' | 'grahan'>('muhurat');
  const [muhuratCategory, setMuhuratCategory] = useState<MuhuratCategory>('vivah');
  const [muhuratYear, setMuhuratYear] = useState<number>(currentYear);
  const [muhuratMonth, setMuhuratMonth] = useState<number>(0); // 0 = full year, 1..12 = month
  const [grahanYear, setGrahanYear] = useState<number>(currentYear);

  // ── 4. Long Weekends & Bank Holidays state ──────────────────────────────
  const [holidayYear, setHolidayYear] = useState<number>(currentYear);
  const [bankFilter, setBankFilter] = useState<'all' | 'gazetted' | 'saturday'>('gazetted');

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  };

  const tap = () => {
    playTapTick(settings.soundHapticsEnabled);
    triggerHaptic(8, settings.soundHapticsEnabled);
  };

  const handleExportIcs = (isoDate: string, title: string, description?: string) => {
    tap();
    const ics = generateSingleEventIcs({
      title,
      description,
      isoDate,
      allDay: true,
      location: settings.location.name,
    });
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'event';
    downloadIcsFile(ics, `mobiledarshak-${slug}-${isoDate}.ics`);
    showToast(isHi ? '.ics फ़ाइल डाउनलोड हुई' : '.ics event exported');
  };

  const holidaySettings = useMemo(
    () => ({
      enabledStates: settings.enabledStates,
      holidayLayers: settings.holidayLayers,
      hijriOffset: settings.hijriOffset,
    }),
    [settings.enabledStates, settings.holidayLayers, settings.hijriOffset],
  );

  // ── Computed: Vrats & Festivals ─────────────────────────────────────────
  const vratsList = useMemo(() => {
    if (subView !== 'vrats') return [];
    const startIso = vratYear === currentYear ? todayIso : `${vratYear}-01-01`;
    const isLeap = (vratYear % 4 === 0 && vratYear % 100 !== 0) || vratYear % 400 === 0;
    const daysAhead = vratYear === currentYear ? 365 : isLeap ? 366 : 365;
    const raw = getUpcomingVratsAndFestivals(
      startIso,
      daysAhead,
      settings.location,
      settings.lunarSystem,
    );
    const qNorm = normalizeSearchText(vratSearch);
    const expandedTerms = expandSearchTerms(vratSearch);
    return raw.filter((item) => {
      if (vratFilter === 'purnima_amavasya') {
        if (item.category !== 'purnima' && item.category !== 'amavasya') return false;
      } else if (vratFilter !== 'all' && item.category !== vratFilter) {
        return false;
      }
      if (qNorm) {
        const hay = normalizeSearchText(`${item.nameEn} ${item.nameHi} ${item.category} ${item.isoDate}`);
        return expandedTerms.some((term) => hay.includes(term));
      }
      return true;
    });
  }, [subView, vratYear, currentYear, todayIso, settings.location, settings.lunarSystem, vratFilter, vratSearch]);

  // ── Computed: Converter ─────────────────────────────────────────────────
  const g2hAmanta = useMemo(() => {
    if (subView !== 'converter' || converterDir !== 'g2h' || !convIsoDate) return null;
    try {
      return gregorianToHinduCoords(convIsoDate, settings.location, 'amanta');
    } catch {
      return null;
    }
  }, [subView, converterDir, convIsoDate, settings.location]);

  const g2hPurnimanta = useMemo(() => {
    if (subView !== 'converter' || converterDir !== 'g2h' || !convIsoDate) return null;
    try {
      return gregorianToHinduCoords(convIsoDate, settings.location, 'purnimanta');
    } catch {
      return null;
    }
  }, [subView, converterDir, convIsoDate, settings.location]);

  const h2gMatches = useMemo(() => {
    if (subView !== 'converter' || converterDir !== 'h2g') return [];
    const safeYear = Math.max(1950, Math.min(2100, h2gYear || currentYear));
    try {
      return findGregorianDatesForTithi({
        year: safeYear,
        masaIndex: h2gMasa,
        paksha: h2gPaksha,
        tithiInPaksha: h2gTithi,
        lunarSystem: h2gSystem,
        location: settings.location,
      });
    } catch {
      return [];
    }
  }, [subView, converterDir, h2gYear, currentYear, h2gMasa, h2gPaksha, h2gTithi, h2gSystem, settings.location]);

  // ── Computed: Muhurat & Grahan ──────────────────────────────────────────
  const muhuratList = useMemo(() => {
    if (subView !== 'muhurat' || mgMode !== 'muhurat') return [];
    const startIso =
      muhuratMonth > 0
        ? `${muhuratYear}-${String(muhuratMonth).padStart(2, '0')}-01`
        : `${muhuratYear}-01-01`;
    const endIso =
      muhuratMonth > 0
        ? `${muhuratYear}-${String(muhuratMonth).padStart(2, '0')}-${String(
            lastDayOfMonth(muhuratYear, muhuratMonth),
          ).padStart(2, '0')}`
        : `${muhuratYear}-12-31`;
    try {
      return getMuhuratsForRange(muhuratCategory, startIso, endIso, settings.location);
    } catch {
      return [];
    }
  }, [subView, mgMode, muhuratCategory, muhuratYear, muhuratMonth, settings.location]);

  const grahanList = useMemo(() => {
    if (subView !== 'muhurat' || mgMode !== 'grahan') return [];
    try {
      return getEclipsesForYear(grahanYear, settings.location);
    } catch {
      return [];
    }
  }, [subView, mgMode, grahanYear, settings.location]);

  // ── Computed: Long Weekends & Bank Holidays ─────────────────────────────
  const longWeekends = useMemo(() => {
    if (subView !== 'weekends') return [];
    try {
      return getLongWeekends(holidayYear, settings.location, holidaySettings);
    } catch {
      return [];
    }
  }, [subView, holidayYear, settings.location, holidaySettings]);

  const bankHolidays = useMemo(() => {
    if (subView !== 'weekends') return [];
    try {
      const list = getBankHolidaysForYear(holidayYear, settings.location, holidaySettings);
      if (bankFilter === 'saturday') return list.filter((h) => h.isSaturday);
      if (bankFilter === 'gazetted') return list.filter((h) => !h.isSaturday);
      return list;
    } catch {
      return [];
    }
  }, [subView, holidayYear, settings.location, holidaySettings, bankFilter]);

  const handleSaveFamilyTithi = async () => {
    const activeCoords = saveLunarSystem === 'purnimanta' ? g2hPurnimanta : g2hAmanta;
    if (!activeCoords) return;
    const trimmed = saveTitle.trim();
    if (!trimmed) return;

    const entry: FamilyTithiEntry = {
      id: `ft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: trimmed,
      category: saveCategory,
      lunarSystem: saveLunarSystem,
      masaIndex: activeCoords.masaIndex,
      paksha: activeCoords.paksha,
      tithiInPaksha: activeCoords.tithiInPaksha,
      notes: isHi
        ? `परिवर्तित तारीख़: ${convIsoDate}`
        : `Converted from ${convIsoDate}`,
      createdAt: Date.now(),
    };

    await putFamilyTithi(entry);
    playFestivalBell(settings.soundHapticsEnabled);
    triggerHaptic(14, settings.soundHapticsEnabled);
    setSaveTitle('');
    setSaveFormOpen(false);
    onDataChanged?.();
    showToast(isHi ? 'पारिवारिक तिथि सहेजी गई!' : 'Saved to My Family Tithis!');
  };

  const categoryLabel = (cat: string) => {
    const labels: Record<string, { en: string; hi: string }> = {
      festival: { en: 'Festival', hi: 'त्योहार' },
      ekadashi: { en: 'Ekadashi', hi: 'एकादशी' },
      pradosh: { en: 'Pradosh', hi: 'प्रदोष' },
      sankashti: { en: 'Sankashti', hi: 'संकष्टी' },
      purnima: { en: 'Purnima', hi: 'पूर्णिमा' },
      amavasya: { en: 'Amavasya', hi: 'अमावस्या' },
      sankranti: { en: 'Sankranti', hi: 'संक्रांति' },
    };
    return labels[cat] ? (isHi ? labels[cat].hi : labels[cat].en) : cat;
  };

  const subViews: Array<{ id: FinderSubView; label: string; Icon: typeof Sparkles }> = [
    { id: 'weekends', label: isHi ? 'छुट्टियाँ/बैंक' : 'Holidays', Icon: Building2 },
    { id: 'vrats', label: isHi ? 'व्रत व पर्व' : 'Vrats', Icon: Sparkles },
    { id: 'converter', label: isHi ? 'परिवर्तक' : 'Converter', Icon: ArrowLeftRight },
    { id: 'muhurat', label: isHi ? 'मुहूर्त/ग्रहण' : 'Muhurat', Icon: Sun },
  ];

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 px-3 pt-3 pb-28 sm:px-4">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold leading-tight">{dict.finder.title}</h1>
        <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
          {dict.finder.subtitle}
        </p>
      </div>

      {/* Segmented Sub-View Switcher */}
      <div
        role="tablist"
        aria-label={dict.finder.title}
        className="grid grid-cols-4 gap-1 rounded-2xl border p-1"
        style={{ backgroundColor: 'var(--surface-muted)', borderColor: 'var(--border)' }}
      >
        {subViews.map(({ id, label, Icon }) => {
          const active = subView === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                tap();
                setSubView(id);
              }}
              className="flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-semibold transition-all sm:flex-row sm:gap-1.5 sm:text-xs"
              style={{
                backgroundColor: active ? 'var(--surface-elevated)' : 'transparent',
                color: active ? 'var(--accent)' : 'var(--ink-secondary)',
                boxShadow: active ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
              }}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {/* ─── SUB-VIEW 1: VRATS & FESTIVALS ───────────────────────────────── */}
      {subView === 'vrats' && (
        <div className="space-y-3">
          {/* Search + Year */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
                style={{ color: 'var(--ink-muted)' }}
              />
              <input
                type="text"
                value={vratSearch}
                onChange={(e) => setVratSearch(e.target.value)}
                placeholder={dict.finder.searchPlaceholder}
                className="min-h-[42px] w-full rounded-xl border py-2 pr-3 pl-9 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                  color: 'var(--ink)',
                }}
              />
            </div>

            <div
              className="flex shrink-0 items-center gap-0.5 rounded-xl border px-1"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
              }}
            >
              <button
                type="button"
                disabled={vratYear <= 1950}
                onClick={() => {
                  tap();
                  setVratYear((y) => Math.max(1950, y - 1));
                }}
                aria-label={isHi ? 'पिछला वर्ष' : 'Previous year'}
                className="flex h-8 w-7 items-center justify-center rounded-lg disabled:opacity-35 cursor-pointer"
                style={{ color: 'var(--ink-secondary)', minHeight: 'auto' }}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  tap();
                  setVratYearModalOpen(true);
                }}
                aria-label={dict.finder.yearLabel}
                className="h-9 rounded-lg px-2 text-sm font-bold tabular-nums cursor-pointer"
                style={{ color: 'var(--ink)', minHeight: 'auto' }}
              >
                {fmt(vratYear)}
              </button>
              <button
                type="button"
                disabled={vratYear >= 2100}
                onClick={() => {
                  tap();
                  setVratYear((y) => Math.min(2100, y + 1));
                }}
                aria-label={isHi ? 'अगला वर्ष' : 'Next year'}
                className="flex h-8 w-7 items-center justify-center rounded-lg disabled:opacity-35 cursor-pointer"
                style={{ color: 'var(--ink-secondary)', minHeight: 'auto' }}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Filter Chips */}
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
            {(
              [
                ['all', isHi ? 'सभी' : 'All'],
                ['festival', isHi ? 'त्योहार' : 'Festivals'],
                ['ekadashi', isHi ? 'एकादशी' : 'Ekadashi'],
                ['pradosh', isHi ? 'प्रदोष' : 'Pradosh'],
                ['sankashti', isHi ? 'संकष्टी' : 'Sankashti'],
                ['purnima_amavasya', isHi ? 'पूर्णिमा/अमावस्या' : 'Purnima/Amavasya'],
                ['sankranti', isHi ? 'संक्रांति' : 'Sankranti'],
              ] as Array<[VratFilter, string]>
            ).map(([id, label]) => {
              const active = vratFilter === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    tap();
                    setVratFilter(id);
                  }}
                  className="min-h-[34px] shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'var(--surface)',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    color: active ? 'var(--surface)' : 'var(--ink-secondary)',
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Results List */}
          <div className="space-y-2">
            {vratsList.length === 0 ? (
              <div
                className="rounded-2xl border p-6 text-center text-sm"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                  color: 'var(--ink-muted)',
                }}
              >
                {dict.finder.noResults}
              </div>
            ) : (
              vratsList.map((item, idx) => {
                const name = isHi ? item.nameHi : item.nameEn;
                const altName = isHi ? item.nameEn : item.nameHi;
                const countdown =
                  vratYear === currentYear
                    ? item.daysUntil === 0
                      ? isHi
                        ? 'आज'
                        : 'Today'
                      : `${fmt(item.daysUntil)}${isHi ? ' दि' : 'd'}`
                    : null;

                return (
                  <div
                    key={`${item.isoDate}-${item.nameEn}-${idx}`}
                    className="flex items-center gap-2 rounded-2xl border p-3 transition-colors"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--border)',
                      boxShadow: 'var(--shadow-card)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        tap();
                        onSelectDate?.(item.isoDate);
                      }}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                            style={{
                              backgroundColor:
                                item.category === 'festival'
                                  ? 'var(--marigold-soft)'
                                  : 'var(--auspicious-soft)',
                              color:
                                item.category === 'festival'
                                  ? 'var(--marigold)'
                                  : 'var(--auspicious)',
                            }}
                          >
                            {categoryLabel(item.category)}
                          </span>
                          <span className="text-[11px] font-medium tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                            {formatIsoPretty(item.isoDate, settings.lang, settings.numerals)}
                          </span>
                        </div>
                        <div className="mt-1 truncate text-sm font-bold">{name}</div>
                        <div className="truncate text-xs" style={{ color: 'var(--ink-muted)' }}>
                          {altName}
                        </div>
                      </div>

                      {countdown && (
                        <span
                          className="shrink-0 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums"
                          style={{
                            backgroundColor:
                              item.daysUntil === 0 ? 'var(--accent)' : 'var(--accent-soft)',
                            color: item.daysUntil === 0 ? 'var(--surface)' : 'var(--accent)',
                          }}
                        >
                          {countdown}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleExportIcs(item.isoDate, item.nameEn, item.nameHi)}
                      aria-label={isHi ? `${name} .ics सहेजें` : `Export ${name} as .ics`}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
                      style={{
                        backgroundColor: 'var(--bg)',
                        borderColor: 'var(--border)',
                        color: 'var(--ink-secondary)',
                      }}
                    >
                      <CalendarPlus className="h-4 w-4" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ─── SUB-VIEW 2: TITHI CONVERTER ─────────────────────────────────── */}
      {subView === 'converter' && (
        <div className="space-y-4">
          <div
            className="grid grid-cols-2 gap-1 rounded-xl border p-1"
            style={{ backgroundColor: 'var(--surface-muted)', borderColor: 'var(--border)' }}
          >
            {(
              [
                ['g2h', isHi ? 'अंग्रेज़ी → हिंदू तिथि' : 'Gregorian → Hindu'],
                ['h2g', isHi ? 'हिंदू तिथि → अंग्रेज़ी' : 'Hindu → Gregorian'],
              ] as const
            ).map(([dir, label]) => {
              const active = converterDir === dir;
              return (
                <button
                  key={dir}
                  type="button"
                  onClick={() => {
                    tap();
                    setConverterDir(dir);
                  }}
                  className="min-h-[40px] rounded-lg px-2 text-xs font-bold transition-all"
                  style={{
                    backgroundColor: active ? 'var(--surface-elevated)' : 'transparent',
                    color: active ? 'var(--accent)' : 'var(--ink-secondary)',
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {converterDir === 'g2h' ? (
            <div className="space-y-3">
              <div
                className="rounded-2xl border p-4"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <label
                  htmlFor="conv-iso-date"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {dict.finder.selectDate} ({fmt('1950')}–{fmt('2100')})
                </label>
                <input
                  id="conv-iso-date"
                  type="date"
                  min="1950-01-01"
                  max="2100-12-31"
                  value={convIsoDate}
                  onChange={(e) => {
                    if (e.target.value) setConvIsoDate(e.target.value);
                  }}
                  className="min-h-[44px] w-full rounded-xl border px-3 text-sm font-semibold tabular-nums"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--ink)',
                  }}
                />
              </div>

              {g2hAmanta && g2hPurnimanta && (
                <div
                  className="space-y-3 rounded-2xl border p-4"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    boxShadow: 'var(--shadow-card)',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
                        <span>{isHi ? 'जन्म / सक्रिय तिथि' : 'Janma / Active Tithi'}</span>
                        <JargonTooltip termKey="tithi" />
                      </div>
                      <div className="mt-1 text-lg font-bold" style={{ color: 'var(--accent)' }}>
                        {isHi ? g2hPurnimanta.tithiHi : g2hPurnimanta.tithiEn}
                      </div>
                      <div className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                        {g2hPurnimanta.paksha === 'shukla'
                          ? dict.paksha.shukla
                          : dict.paksha.krishna}
                        {g2hPurnimanta.isAdhikMasa && (
                          <span
                            className="ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold"
                            style={{
                              backgroundColor: 'var(--marigold-soft)',
                              color: 'var(--marigold)',
                            }}
                          >
                            {isHi ? 'अधिक मास' : 'Adhik Masa'}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        tap();
                        onSelectDate?.(convIsoDate);
                      }}
                      className="rounded-xl border px-3 py-1.5 text-xs font-semibold"
                      style={{
                        backgroundColor: 'var(--bg)',
                        borderColor: 'var(--border)',
                        color: 'var(--ink)',
                      }}
                    >
                      {isHi ? 'पूरा दिन देखें' : 'Open Day'}
                    </button>
                  </div>

                  {/* Both Lunar Systems side-by-side */}
                  <div className="grid grid-cols-2 gap-2">
                    <div
                      className="rounded-xl border p-2.5"
                      style={{ backgroundColor: 'var(--surface-muted)', borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-center gap-1 text-[10px] font-bold uppercase" style={{ color: 'var(--ink-muted)' }}>
                        <span>{isHi ? 'पूर्णिमांत मास' : 'Purnimanta'}</span>
                        <JargonTooltip termKey="purnimanta" iconSize={12} />
                      </div>
                      <div className="mt-0.5 text-sm font-bold">
                        {isHi ? g2hPurnimanta.masaHi : g2hPurnimanta.masaEn}
                      </div>
                    </div>

                    <div
                      className="rounded-xl border p-2.5"
                      style={{ backgroundColor: 'var(--surface-muted)', borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-center gap-1 text-[10px] font-bold uppercase" style={{ color: 'var(--ink-muted)' }}>
                        <span>{isHi ? 'अमांत मास' : 'Amanta'}</span>
                        <JargonTooltip termKey="amanta" iconSize={12} />
                      </div>
                      <div className="mt-0.5 text-sm font-bold">
                        {isHi ? g2hAmanta.masaHi : g2hAmanta.masaEn}
                      </div>
                    </div>
                  </div>

                  {/* Extra details */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl border px-3 py-2" style={{ borderColor: 'var(--border)' }}>
                      <span style={{ color: 'var(--ink-muted)' }}>{dict.today.nakshatra}: </span>
                      <strong>{isHi ? g2hPurnimanta.nakshatraHi : g2hPurnimanta.nakshatraEn}</strong>
                    </div>
                    <div className="rounded-xl border px-3 py-2" style={{ borderColor: 'var(--border)' }}>
                      <span style={{ color: 'var(--ink-muted)' }}>{dict.today.moonSign}: </span>
                      <strong>
                        {isHi
                          ? dict.rashis.full[g2hPurnimanta.moonRashiIndex]
                          : `${dict.rashis.full[g2hPurnimanta.moonRashiIndex]} (${dict.rashis.english[g2hPurnimanta.moonRashiIndex]})`}
                      </strong>
                    </div>
                    <div className="rounded-xl border px-3 py-2 tabular-nums" style={{ borderColor: 'var(--border)' }}>
                      <span style={{ color: 'var(--ink-muted)' }}>{dict.calendar.vikramSamvat}: </span>
                      <strong>{fmt(g2hPurnimanta.vikramSamvat)}</strong>
                    </div>
                    <div className="rounded-xl border px-3 py-2 tabular-nums" style={{ borderColor: 'var(--border)' }}>
                      <span style={{ color: 'var(--ink-muted)' }}>{dict.calendar.shakaSamvat}: </span>
                      <strong>{fmt(g2hPurnimanta.shakaSamvat)}</strong>
                    </div>
                  </div>

                  {/* 1-tap Save to My Family Tithis */}
                  {!saveFormOpen ? (
                    <button
                      type="button"
                      onClick={() => {
                        tap();
                        setSaveLunarSystem(settings.lunarSystem);
                        setSaveFormOpen(true);
                      }}
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold"
                      style={{ backgroundColor: 'var(--accent)', color: 'var(--surface)' }}
                    >
                      <BookmarkPlus className="h-4 w-4" />
                      <span>
                        {isHi ? 'मेरी पारिवारिक तिथियों में सहेजें' : 'Save to My Family Tithis'}
                      </span>
                    </button>
                  ) : (
                    <div
                      className="space-y-2.5 rounded-xl border p-3"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border-strong)' }}
                    >
                      <input
                        type="text"
                        value={saveTitle}
                        onChange={(e) => setSaveTitle(e.target.value)}
                        placeholder={dict.personal.formFields.titlePlaceholder}
                        className="min-h-[40px] w-full rounded-xl border px-3 text-sm"
                        style={{
                          backgroundColor: 'var(--surface)',
                          borderColor: 'var(--border)',
                          color: 'var(--ink)',
                        }}
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={saveCategory}
                          onChange={(e) => setSaveCategory(e.target.value as FamilyTithiCategory)}
                          className="min-h-[38px] rounded-xl border px-2 text-xs font-medium"
                          style={{
                            backgroundColor: 'var(--surface)',
                            borderColor: 'var(--border)',
                            color: 'var(--ink)',
                          }}
                        >
                          {FAMILY_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {dict.personal.categories[c]}
                            </option>
                          ))}
                        </select>
                        <select
                          value={saveLunarSystem}
                          onChange={(e) => setSaveLunarSystem(e.target.value as LunarSystem)}
                          className="min-h-[38px] rounded-xl border px-2 text-xs font-medium"
                          style={{
                            backgroundColor: 'var(--surface)',
                            borderColor: 'var(--border)',
                            color: 'var(--ink)',
                          }}
                        >
                          <option value="purnimanta">{dict.calendar.purnimanta}</option>
                          <option value="amanta">{dict.calendar.amanta}</option>
                        </select>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleSaveFamilyTithi}
                          disabled={!saveTitle.trim()}
                          className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-bold disabled:opacity-50"
                          style={{ backgroundColor: 'var(--auspicious)', color: 'var(--surface)' }}
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{dict.app.save}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSaveFormOpen(false)}
                          className="min-h-[40px] rounded-xl border px-3 text-xs font-semibold"
                          style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
                        >
                          {dict.app.cancel}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {/* Hindu -> Gregorian Inputs */}
              <div
                className="grid grid-cols-2 gap-2.5 rounded-2xl border p-4"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <div>
                  <label className="mb-1 block text-[11px] font-bold" style={{ color: 'var(--ink-muted)' }}>
                    {dict.personal.formFields.masa}
                  </label>
                  <select
                    value={String(h2gMasa)}
                    onChange={(e) => setH2gMasa(Number(e.target.value))}
                    className="min-h-[40px] w-full rounded-xl border px-2 text-sm"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border)',
                      color: 'var(--ink)',
                    }}
                  >
                    {dict.months.hindu.map((m, idx) => (
                      <option key={m} value={String(idx)}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold" style={{ color: 'var(--ink-muted)' }}>
                    {dict.personal.formFields.paksha}
                  </label>
                  <select
                    value={h2gPaksha}
                    onChange={(e) => setH2gPaksha(e.target.value as Paksha)}
                    className="min-h-[40px] w-full rounded-xl border px-2 text-sm"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border)',
                      color: 'var(--ink)',
                    }}
                  >
                    <option value="shukla">{dict.paksha.shukla}</option>
                    <option value="krishna">{dict.paksha.krishna}</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold" style={{ color: 'var(--ink-muted)' }}>
                    {dict.personal.formFields.tithi}
                  </label>
                  <select
                    value={String(h2gTithi)}
                    onChange={(e) => setH2gTithi(Number(e.target.value))}
                    className="min-h-[40px] w-full rounded-xl border px-2 text-sm"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border)',
                      color: 'var(--ink)',
                    }}
                  >
                    {dict.tithis.full.map((t, idx) => {
                      const label =
                        idx === 14
                          ? h2gPaksha === 'shukla'
                            ? dict.tithis.purnima
                            : dict.tithis.amavasya
                          : t;
                      return (
                        <option key={idx} value={String(idx + 1)}>
                          {fmt(idx + 1)}. {label}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold" style={{ color: 'var(--ink-muted)' }}>
                    {dict.finder.yearLabel}
                  </label>
                  <input
                    type="number"
                    min={1950}
                    max={2100}
                    value={h2gYear}
                    onChange={(e) => setH2gYear(Number(e.target.value))}
                    className="min-h-[40px] w-full rounded-xl border px-3 text-sm font-semibold tabular-nums"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border)',
                      color: 'var(--ink)',
                    }}
                  />
                </div>

                <div className="col-span-2">
                  <label className="mb-1 flex items-center gap-1 text-[11px] font-bold" style={{ color: 'var(--ink-muted)' }}>
                    <span>{dict.personal.formFields.lunarSystem}</span>
                    <JargonTooltip termKey={h2gSystem} iconSize={12} />
                  </label>
                  <select
                    value={h2gSystem}
                    onChange={(e) => setH2gSystem(e.target.value as LunarSystem)}
                    className="min-h-[40px] w-full rounded-xl border px-2 text-sm"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border)',
                      color: 'var(--ink)',
                    }}
                  >
                    <option value="purnimanta">{dict.settings.purnimanta}</option>
                    <option value="amanta">{dict.settings.amanta}</option>
                  </select>
                </div>
              </div>

              {/* Matching Gregorian Dates */}
              <div className="space-y-2">
                {h2gMatches.length === 0 ? (
                  <div
                    className="rounded-2xl border p-5 text-center text-sm"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--border)',
                      color: 'var(--ink-muted)',
                    }}
                  >
                    {isHi
                      ? 'इस वर्ष में यह तिथि नहीं मिली — अगला या पिछला वर्ष चुनकर देखें।'
                      : 'No matching date found in this year — try the adjacent year.'}
                  </div>
                ) : (
                  h2gMatches.map((m) => {
                    const note = isHi ? m.noteHi : m.noteEn;
                    const tithiTitle = `${dict.months.hindu[h2gMasa]} ${
                      h2gPaksha === 'shukla' ? dict.paksha.shuklaShort : dict.paksha.krishnaShort
                    } ${h2gTithi === 15 ? (h2gPaksha === 'shukla' ? dict.tithis.purnima : dict.tithis.amavasya) : dict.tithis.full[h2gTithi - 1]}`;
                    return (
                      <div
                        key={m.isoDate}
                        className="flex items-center gap-2 rounded-2xl border p-3.5"
                        style={{
                          backgroundColor: 'var(--surface)',
                          borderColor: 'var(--border)',
                          boxShadow: 'var(--shadow-card)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            tap();
                            onSelectDate?.(m.isoDate);
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="text-base font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
                            {formatIsoPretty(m.isoDate, settings.lang, settings.numerals)}
                          </div>
                          <div className="mt-0.5 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                            {tithiTitle}
                            {m.isAdhikMasa && (
                              <span
                                className="ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold"
                                style={{
                                  backgroundColor: 'var(--marigold-soft)',
                                  color: 'var(--marigold)',
                                }}
                              >
                                {isHi ? 'अधिक मास' : 'Adhik Masa'}
                              </span>
                            )}
                          </div>
                          {note && (
                            <p className="mt-1 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                              {note}
                            </p>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportIcs(m.isoDate, tithiTitle, note)}
                          aria-label={dict.personal.addToCalendar}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
                          style={{
                            backgroundColor: 'var(--bg)',
                            borderColor: 'var(--border)',
                            color: 'var(--ink-secondary)',
                          }}
                        >
                          <CalendarPlus className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─── SUB-VIEW 3: MUHURAT & GRAHAN ────────────────────────────────── */}
      {subView === 'muhurat' && (
        <div className="space-y-3">
          <div
            className="grid grid-cols-2 gap-1 rounded-xl border p-1"
            style={{ backgroundColor: 'var(--surface-muted)', borderColor: 'var(--border)' }}
          >
            <button
              type="button"
              onClick={() => {
                tap();
                setMgMode('muhurat');
              }}
              className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold"
              style={{
                backgroundColor: mgMode === 'muhurat' ? 'var(--surface-elevated)' : 'transparent',
                color: mgMode === 'muhurat' ? 'var(--accent)' : 'var(--ink-secondary)',
              }}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>{dict.finder.categories.muhurat}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                tap();
                setMgMode('grahan');
              }}
              className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold"
              style={{
                backgroundColor: mgMode === 'grahan' ? 'var(--surface-elevated)' : 'transparent',
                color: mgMode === 'grahan' ? 'var(--accent)' : 'var(--ink-secondary)',
              }}
            >
              <Eclipse className="h-3.5 w-3.5" />
              <span>{dict.finder.categories.grahan}</span>
            </button>
          </div>

          {mgMode === 'muhurat' ? (
            <div className="space-y-3">
              {/* Category Chips */}
              <div className="grid grid-cols-2 gap-2">
                {MUHURAT_CATEGORIES.map((cat) => {
                  const active = muhuratCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        tap();
                        setMuhuratCategory(cat);
                      }}
                      className="min-h-[40px] rounded-xl border px-3 py-2 text-left text-xs font-bold transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--accent-soft)' : 'var(--surface)',
                        borderColor: active ? 'var(--accent)' : 'var(--border)',
                        color: active ? 'var(--accent)' : 'var(--ink)',
                      }}
                    >
                      {dict.finder.muhuratTypes[cat]}
                    </button>
                  );
                })}
              </div>

              {/* Year & Month */}
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label={dict.finder.yearLabel}
                  value={String(muhuratYear)}
                  onChange={(e) => setMuhuratYear(Number(e.target.value))}
                  className="min-h-[40px] rounded-xl border px-3 text-sm font-semibold tabular-nums"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--ink)',
                  }}
                >
                  {Array.from({ length: 11 }, (_, i) => currentYear - 1 + i).map((yr) => (
                    <option key={yr} value={String(yr)}>
                      {fmt(yr)}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={isHi ? 'महीना' : 'Month'}
                  value={String(muhuratMonth)}
                  onChange={(e) => setMuhuratMonth(Number(e.target.value))}
                  className="min-h-[40px] rounded-xl border px-3 text-sm font-medium"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--ink)',
                  }}
                >
                  <option value="0">{isHi ? 'पूरा वर्ष' : 'Full year'}</option>
                  {dict.months.gregorian.map((m, idx) => (
                    <option key={m} value={String(idx + 1)}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              {/* Kundli / Pandit disclaimer */}
              <div
                className="flex items-start gap-2 rounded-2xl border p-3 text-xs leading-relaxed"
                style={{
                  backgroundColor: 'var(--marigold-soft)',
                  borderColor: 'var(--border)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--marigold)' }} />
                <span>{dict.warnings.muhuratDisclaimer}</span>
              </div>

              {/* Muhurat List */}
              <div className="space-y-2">
                {muhuratList.length === 0 ? (
                  <div
                    className="rounded-2xl border p-5 text-center text-sm"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--border)',
                      color: 'var(--ink-muted)',
                    }}
                  >
                    {dict.finder.noResults}
                  </div>
                ) : (
                  muhuratList.map((m) => (
                    <div
                      key={`${m.category}-${m.isoDate}`}
                      className="flex items-start gap-2 rounded-2xl border p-3.5"
                      style={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--border)',
                        boxShadow: 'var(--shadow-card)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          tap();
                          onSelectDate?.(m.isoDate);
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="text-sm font-bold tabular-nums" style={{ color: 'var(--auspicious)' }}>
                          {formatIsoPretty(m.isoDate, settings.lang, settings.numerals)}
                        </div>
                        <div className="mt-0.5 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                          {[
                            isHi ? m.tithiNameHi ?? m.tithiName : m.tithiName,
                            isHi ? m.nakshatraNameHi ?? m.nakshatraName : m.nakshatraName,
                          ]
                            .filter(Boolean)
                            .join(' • ')}
                        </div>
                        {m.windows && m.windows.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {m.windows.map((w, idx) => (
                              <span
                                key={idx}
                                className="rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums"
                                style={{
                                  backgroundColor: 'var(--auspicious-soft)',
                                  color: 'var(--auspicious)',
                                }}
                              >
                                {fmt(w.start ?? '')} – {fmt(w.end ?? '')}
                              </span>
                            ))}
                          </div>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleExportIcs(
                            m.isoDate,
                            dict.finder.muhuratTypes[m.category],
                            isHi ? m.notesHi : m.notes,
                          )
                        }
                        aria-label={dict.personal.addToCalendar}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
                        style={{
                          backgroundColor: 'var(--bg)',
                          borderColor: 'var(--border)',
                          color: 'var(--ink-secondary)',
                        }}
                      >
                        <CalendarPlus className="h-4 w-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-sm font-bold">
                  <span>{isHi ? 'सूर्य व चंद्र ग्रहण' : 'Solar & Lunar Eclipses'}</span>
                  <JargonTooltip termKey="grahan" />
                </div>
                <select
                  aria-label={dict.finder.yearLabel}
                  value={String(grahanYear)}
                  onChange={(e) => setGrahanYear(Number(e.target.value))}
                  className="min-h-[38px] rounded-xl border px-3 text-sm font-semibold tabular-nums"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--ink)',
                  }}
                >
                  {Array.from({ length: 21 }, (_, i) => currentYear - 5 + i).map((yr) => (
                    <option key={yr} value={String(yr)}>
                      {fmt(yr)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2.5">
                {grahanList.length === 0 ? (
                  <div
                    className="rounded-2xl border p-5 text-center text-sm"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--border)',
                      color: 'var(--ink-muted)',
                    }}
                  >
                    {dict.finder.noResults}
                  </div>
                ) : (
                  grahanList.map((g) => (
                    <div
                      key={g.id}
                      className="rounded-2xl border p-4"
                      style={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--border)',
                        boxShadow: 'var(--shadow-card)',
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold">{isHi ? g.nameHi : g.name}</div>
                          <div className="mt-0.5 text-xs tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                            {formatIsoPretty(g.isoDate, settings.lang, settings.numerals)}
                          </div>
                        </div>
                        <span
                          className="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                          style={{
                            backgroundColor: g.visibleInIndia
                              ? 'var(--caution-soft)'
                              : 'var(--surface-muted)',
                            color: g.visibleInIndia ? 'var(--caution)' : 'var(--ink-muted)',
                          }}
                        >
                          {g.visibleInIndia ? dict.grahan.visible : dict.grahan.notVisible}
                        </span>
                      </div>

                      <div className="mt-2.5 grid grid-cols-3 gap-2 text-center text-xs">
                        <div className="rounded-xl border px-2 py-1.5" style={{ borderColor: 'var(--border)' }}>
                          <div className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                            {isHi ? 'प्रारंभ' : 'Start'}
                          </div>
                          <div className="font-semibold tabular-nums">{fmt(g.startTime ?? '—')}</div>
                        </div>
                        <div className="rounded-xl border px-2 py-1.5" style={{ borderColor: 'var(--border)' }}>
                          <div className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                            {dict.grahan.maxPeak}
                          </div>
                          <div className="font-semibold tabular-nums">{fmt(g.peakTime ?? '—')}</div>
                        </div>
                        <div className="rounded-xl border px-2 py-1.5" style={{ borderColor: 'var(--border)' }}>
                          <div className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                            {isHi ? 'समाप्ति' : 'End'}
                          </div>
                          <div className="font-semibold tabular-nums">{fmt(g.endTime ?? '—')}</div>
                        </div>
                      </div>

                      {/* Sutak ONLY when visible locally */}
                      {g.visibleInIndia && g.sutakStart && (
                        <div
                          className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
                          style={{
                            backgroundColor: 'var(--caution-soft)',
                            borderColor: 'var(--border)',
                            color: 'var(--caution)',
                          }}
                        >
                          <span className="inline-flex items-center gap-1.5 font-semibold">
                            <span>
                              {dict.grahan.sutak}: {fmt(g.sutakStart)} – {fmt(g.sutakEnd ?? g.endTime ?? '—')}
                            </span>
                            <JargonTooltip termKey="sutak" iconSize={12} />
                          </span>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─── SUB-VIEW 4: LONG WEEKENDS & BANK HOLIDAYS ───────────────────── */}
      {subView === 'weekends' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
              {settings.enabledStates.length > 0
                ? isHi
                  ? `${fmt(settings.enabledStates.length)} राज्य सक्रिय`
                  : `${settings.enabledStates.length} state(s) active`
                : isHi
                  ? 'केवल राष्ट्रीय व RBI अवकाश'
                  : 'National & RBI holidays'}
            </div>
            <select
              aria-label={dict.finder.yearLabel}
              value={String(holidayYear)}
              onChange={(e) => setHolidayYear(Number(e.target.value))}
              className="min-h-[38px] rounded-xl border px-3 text-sm font-semibold tabular-nums"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--ink)',
              }}
            >
              {Array.from({ length: 11 }, (_, i) => currentYear - 1 + i).map((yr) => (
                <option key={yr} value={String(yr)}>
                  {fmt(yr)}
                </option>
              ))}
            </select>
          </div>

          {/* Bank Holidays */}
          <section className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold">{dict.bankHoliday.title}</h2>
              <div className="flex gap-1">
                {(
                  [
                    ['all', isHi ? 'सभी' : 'All'],
                    ['gazetted', isHi ? 'त्योहार/राजपत्रित' : 'Holidays'],
                    ['saturday', isHi ? 'शनिवार' : 'Saturdays'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      tap();
                      setBankFilter(id);
                    }}
                    className="rounded-full border px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                    style={{
                      backgroundColor: bankFilter === id ? 'var(--accent)' : 'var(--surface)',
                      borderColor: bankFilter === id ? 'var(--accent)' : 'var(--border)',
                      color: bankFilter === id ? 'var(--surface)' : 'var(--ink-secondary)',
                      minHeight: 'auto',
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              {bankHolidays.map((bh, idx) => (
                <button
                  key={`${bh.isoDate}-${bh.nameEn}-${idx}`}
                  type="button"
                  onClick={() => {
                    tap();
                    onSelectDate?.(bh.isoDate);
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">
                      {isHi ? bh.nameHi : bh.nameEn}
                    </div>
                    <div className="text-xs tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                      {formatIsoPretty(bh.isoDate, settings.lang, settings.numerals)}
                    </div>
                  </div>
                  <span
                    className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold"
                    style={{
                      backgroundColor: bh.isSaturday
                        ? 'var(--surface-muted)'
                        : 'var(--accent-soft)',
                      color: bh.isSaturday ? 'var(--ink-secondary)' : 'var(--accent)',
                    }}
                  >
                    {bh.isSaturday ? (isHi ? 'बैंक शनि' : 'RBI Sat') : isHi ? 'बैंक बंद' : 'Closed'}
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* Long Weekends */}
          <section className="space-y-2">
            <h2 className="text-sm font-bold">{dict.longWeekend.title}</h2>
            {longWeekends.length === 0 ? (
              <div
                className="rounded-2xl border p-4 text-xs"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                  color: 'var(--ink-muted)',
                }}
              >
                {dict.finder.noResults}
              </div>
            ) : (
              longWeekends.map((lw) => {
                const tip = isHi ? lw.tipHi : lw.tip;
                return (
                  <button
                    key={lw.id}
                    type="button"
                    onClick={() => {
                      tap();
                      onSelectDate?.(lw.startIso);
                    }}
                    className="w-full rounded-2xl border p-3.5 text-left"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--border)',
                      boxShadow: 'var(--shadow-card)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold tabular-nums">
                          {formatIsoPretty(lw.startIso, settings.lang, settings.numerals)} –{' '}
                          {formatIsoPretty(lw.endIso, settings.lang, settings.numerals)}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {lw.holidays.map((h) => (
                            <span
                              key={h.id}
                              className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                              style={{
                                backgroundColor: 'var(--surface-muted)',
                                color: 'var(--ink-secondary)',
                              }}
                            >
                              {isHi ? h.nameHi : h.name}
                            </span>
                          ))}
                        </div>
                      </div>
                      <span
                        className="shrink-0 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums"
                        style={{
                          backgroundColor: 'var(--auspicious-soft)',
                          color: 'var(--auspicious)',
                        }}
                      >
                        {fmt(lw.daysCount)} {dict.longWeekend.daysCount}
                      </span>
                    </div>
                    {tip && (
                      <p className="mt-2 text-xs font-medium" style={{ color: 'var(--accent)' }}>
                        {tip}
                      </p>
                    )}
                  </button>
                );
              })
            )}
          </section>
        </div>
      )}

      {/* Clean Year Picker Modal for Vrats (replaces 150-row dropdown) */}
      {vratYearModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={dict.finder.yearLabel}
            onClick={() => setVratYearModalOpen(false)}
          >
            <div className="absolute inset-0 bg-black/45 backdrop-blur-[2px]" />
            <div
              className="relative z-10 w-full max-w-xs rounded-3xl border p-4"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border-strong)',
                color: 'var(--ink)',
                boxShadow: 'var(--shadow-sheet)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-3">
                <h3 className="m-0 text-sm font-bold">{dict.finder.yearLabel}</h3>
                <button
                  type="button"
                  onClick={() => setVratYearModalOpen(false)}
                  aria-label={dict.app.close}
                  className="flex h-8 w-8 items-center justify-center rounded-full cursor-pointer"
                  style={{
                    backgroundColor: 'var(--surface-muted)',
                    color: 'var(--ink-muted)',
                    minHeight: 'auto',
                  }}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 mb-3">
                {Array.from({ length: 12 }, (_, i) => currentYear - 2 + i).map((yr) => {
                  const selected = yr === vratYear;
                  return (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => {
                        tap();
                        setVratYear(yr);
                        setVratYearModalOpen(false);
                      }}
                      className="h-10 rounded-xl border text-xs font-bold tabular-nums cursor-pointer"
                      style={{
                        backgroundColor: selected ? 'var(--accent)' : 'var(--surface-muted)',
                        borderColor: selected ? 'var(--accent)' : 'var(--border)',
                        color: selected ? '#FFFFFF' : 'var(--ink)',
                        minHeight: 'auto',
                      }}
                    >
                      {fmt(yr)}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                <input
                  type="number"
                  min={1950}
                  max={2100}
                  defaultValue={vratYear}
                  aria-label={isHi ? 'कोई वर्ष लिखें (1950–2100)' : 'Custom year (1950–2100)'}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const val = Number((e.target as HTMLInputElement).value);
                      if (Number.isFinite(val) && val >= 1950 && val <= 2100) {
                        setVratYear(Math.round(val));
                        setVratYearModalOpen(false);
                      }
                    }
                  }}
                  id="vrat-custom-year-input"
                  className="h-9 flex-1 rounded-xl border px-3 text-sm font-semibold tabular-nums"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--ink)',
                    minHeight: 'auto',
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById('vrat-custom-year-input') as HTMLInputElement | null;
                    const val = Number(el?.value);
                    if (Number.isFinite(val) && val >= 1950 && val <= 2100) {
                      tap();
                      setVratYear(Math.round(val));
                      setVratYearModalOpen(false);
                    }
                  }}
                  className="h-9 rounded-xl px-3.5 text-xs font-bold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: '#FFFFFF',
                    minHeight: 'auto',
                  }}
                >
                  {isHi ? 'जाएँ' : 'Go'}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Subtle Toast */}
      {toast && (
        <div
          className="fixed inset-x-0 z-50 flex justify-center px-4 pointer-events-none"
          style={{ bottom: 'calc(80px + env(safe-area-inset-bottom, 0px))' }}
          role="status"
          aria-live="polite"
        >
          <div
            className="rounded-full border px-4 py-2 text-xs font-bold"
            style={{
              backgroundColor: 'var(--surface-elevated)',
              borderColor: 'var(--accent)',
              color: 'var(--ink)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}
