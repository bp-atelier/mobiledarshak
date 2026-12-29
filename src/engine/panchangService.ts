import {
  Observer,
  getLocalizedNames,
  getPanchangam,
  isValidTimeZone,
  translateName,
  zonedTimeToUtc,
  type GrahanaInfo,
  type MuhurtaTime,
  type Panchangam,
  type PlanetaryPosition,
} from '@ishubhamx/panchangam-js';
import { LUNAR_FESTIVAL_STATE_MAP, type FestivalArtworkKey } from '../data/holidays';
import type {
  DayPanchangSummary,
  EclipseInfo,
  FestivalItem,
  GocharEntry,
  LocationEntry,
  LunarSystem,
  Paksha,
  PanchangElementInfo,
  SettingsState,
  TimingWindow,
} from '../types';
import { getHijriDate, getHinduMonthName, getRashiName } from './multiCalendar';

export interface PanchangQueryOptions {
  lunarSystem?: LunarSystem;
  hijriOffset?: -1 | 0 | 1;
  enabledStates?: string[];
  holidayLayers?: SettingsState['holidayLayers'];
  userMoonRashi?: number | null;
}

export interface LiveStatusResult {
  status: 'auspicious' | 'neutral' | 'inauspicious';
  titleEn: string;
  titleHi: string;
  remainingMinutes: number;
  activeWindow: TimingWindow | null;
}

interface CacheEntry {
  summary: DayPanchangSummary;
  festivals: FestivalItem[];
}

const MAX_CACHE_SIZE = 1800;
const panchangCache = new Map<string, CacheEntry>();

const CHOGHADIYA_HI: Record<string, string> = {
  Amrit: 'अमृत',
  Shubh: 'शुभ',
  Labh: 'लाभ',
  Chal: 'चर',
  Char: 'चर',
  Udveg: 'उद्वेग',
  Rog: 'रोग',
  Kaal: 'काल',
};

const CHOGHADIYA_DESC: Record<string, { en: string; hi: string }> = {
  Amrit: {
    en: 'Most auspicious window — ideal for prayers, journeys, and starting important work.',
    hi: 'सर्वोत्तम शुभ समय — पूजा, यात्रा और महत्वपूर्ण कार्य आरंभ करने के लिए उत्तम।',
  },
  Shubh: {
    en: 'Auspicious period favored for ceremonies, learning, and family milestones.',
    hi: 'शुभ कार्य, अध्ययन और पारिवारिक आयोजनों के लिए अनुकूल समय।',
  },
  Labh: {
    en: 'Beneficial window for business, financial decisions, and productive gains.',
    hi: 'व्यापार, धन संबंधी निर्णय और लाभकारी कार्यों के लिए उत्तम समय।',
  },
  Chal: {
    en: 'Dynamic, neutral-good period best suited for travel and routine movement.',
    hi: 'यात्रा और चलायमान कार्यों के लिए उपयुक्त समय।',
  },
  Char: {
    en: 'Dynamic, neutral-good period best suited for travel and routine movement.',
    hi: 'यात्रा और चलायमान कार्यों के लिए उपयुक्त समय।',
  },
  Udveg: {
    en: 'Mildly unsettled period — avoid rushing major commitments if avoidable.',
    hi: 'अस्थिर समय — बड़े नए निर्णयों को यथासंभव टालना बेहतर है।',
  },
  Rog: {
    en: 'Challenging period — stick to gentle routine work or rest.',
    hi: 'प्रतिकूल समय — केवल सामान्य दैनिक कार्य या विश्राम रखें।',
  },
  Kaal: {
    en: 'Inauspicious period — pause new ventures or auspicious ceremonies.',
    hi: 'अशुभ समय — नए शुभ कार्य शुरू करने से बचें।',
  },
};

const DIRECTION_HI: Record<string, string> = {
  East: 'पूर्व',
  West: 'पश्चिम',
  North: 'उत्तर',
  South: 'दक्षिण',
};

const DIRECTION_REMEDY: Record<string, { en: string; hi: string }> = {
  East: {
    en: 'If travel is urgent, look in a mirror or take a small step after prayer.',
    hi: 'यात्रा अनिवार्य हो तो दर्पण देखकर या ईश्वर स्मरण कर प्रस्थान करें।',
  },
  West: {
    en: 'If travel is urgent, have a small spoon of dalia or jaggery water before leaving.',
    hi: 'यात्रा अनिवार्य हो तो दलिया या गुड़-जल लेकर प्रस्थान करें।',
  },
  North: {
    en: 'If travel is urgent, eat a pinch of coriander seeds or jaggery before leaving.',
    hi: 'यात्रा अनिवार्य हो तो थोड़ा धनिया या गुड़ खाकर प्रस्थान करें।',
  },
  South: {
    en: 'If travel is urgent, take a spoon of curd before leaving.',
    hi: 'यात्रा अनिवार्य हो तो थोड़ा दही खाकर प्रस्थान करें।',
  },
};

const PLANET_META: ReadonlyArray<{
  key: keyof Panchangam['planetaryPositions'];
  en: string;
  hi: string;
}> = [
  { key: 'sun', en: 'Sun (Surya)', hi: 'सूर्य' },
  { key: 'moon', en: 'Moon (Chandra)', hi: 'चन्द्र' },
  { key: 'mars', en: 'Mars (Mangal)', hi: 'मंगल' },
  { key: 'mercury', en: 'Mercury (Budh)', hi: 'बुध' },
  { key: 'jupiter', en: 'Jupiter (Guru)', hi: 'गुरु' },
  { key: 'venus', en: 'Venus (Shukra)', hi: 'शुक्र' },
  { key: 'saturn', en: 'Saturn (Shani)', hi: 'शनि' },
  { key: 'rahu', en: 'Rahu', hi: 'राहु' },
  { key: 'ketu', en: 'Ketu', hi: 'केतु' },
];

const SAMVATSARA_HI: Record<string, string> = {
  Prabhava: 'प्रभव',
  Vibhava: 'विभव',
  Shukla: 'शुक्ल',
  Pramodoota: 'प्रमोदूत',
  Pramoda: 'प्रमोद',
  Prajothpatti: 'प्रजोत्पत्ति',
  Prajapati: 'प्रजापति',
  Angirasa: 'आंगिरस',
  Srimukha: 'श्रीमुख',
  Shrimukha: 'श्रीमुख',
  Bhava: 'भाव',
  Yuva: 'युवा',
  Dhatu: 'धातु',
  Ishvara: 'ईश्वर',
  Bahudhanya: 'बहुधान्य',
  Pramathi: 'प्रमाथी',
  Vikrama: 'विक्रम',
  Vrisha: 'वृष',
  Chitrabhanu: 'चित्रभानु',
  Svabhanu: 'स्वभानु',
  Tarana: 'तारण',
  Parthiva: 'पार्थिव',
  Vyaya: 'व्यय',
  Sarvajit: 'सर्वजित्',
  Sarvadhari: 'सर्वधारी',
  Virodhi: 'विरोधी',
  Vikrita: 'विकृत',
  Khara: 'खर',
  Nandana: 'नन्दन',
  Vijaya: 'विजय',
  Jaya: 'जय',
  Manmatha: 'मन्मथ',
  Durmukhi: 'दुर्मुखी',
  Hevilambi: 'हेविलम्बी',
  Vilambi: 'विलम्बी',
  Vikari: 'विकारी',
  Sharvari: 'शार्वरी',
  Plava: 'प्लव',
  Shubhakrit: 'शुभकृत',
  Shobhakrit: 'शोभकृत',
  Krodhi: 'क्रोधी',
  Vishvavasu: 'विश्वावसु',
  Parabhava: 'पराभव',
  Plavanga: 'प्लवंग',
  Kilaka: 'कीलक',
  Saumya: 'सौम्य',
  Sadharana: 'साधारण',
  Virodhikrit: 'विरोधकृत',
  Paridhavi: 'परिधावी',
  Pramadi: 'प्रमादी',
  Ananda: 'आनन्द',
  Rakshasa: 'राक्षस',
  Nala: 'नल',
  Pingala: 'पिंगल',
  Kalayukta: 'कालयुक्त',
  Siddharthi: 'सिद्धार्थी',
  Raudri: 'रौद्रि',
  Durmathi: 'दुर्मति',
  Dundubhi: 'दुन्दुभी',
  Rudhirodgari: 'रुधिरोद्गारी',
  Raktakshi: 'रक्ताक्षी',
  Krodhana: 'क्रोधन',
  Akshaya: 'अक्षय',
};

const timeFormatterCache = new Map<string, Intl.DateTimeFormat>();

function getTimeFormatter(ianaTz: string): Intl.DateTimeFormat | null {
  if (!ianaTz || !isValidTimeZone(ianaTz)) return null;
  let fmt = timeFormatterCache.get(ianaTz);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: ianaTz,
    });
    timeFormatterCache.set(ianaTz, fmt);
  }
  return fmt;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/**
 * Strictly parses `YYYY-MM-DD` without UTC/local Date drift.
 */
export function parseIsoDateParts(isoDate: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) {
    throw new Error(`Invalid ISO date "${isoDate}" (expected YYYY-MM-DD)`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    throw new Error(`Out-of-range ISO date "${isoDate}"`);
  }
  return { year, month, day };
}

/**
 * Builds an ISO date string (`YYYY-MM-DD`) from numeric calendar parts.
 */
export function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/**
 * Anchors a calendar day strictly at local noon in the target city timezone.
 * DST-safe via `zonedTimeToUtc` when IANA zone is valid, falling back to fixed `tzOffsetMin`.
 */
function createLocalNoonDate(isoDate: string, location: LocationEntry): Date {
  const { year, month, day } = parseIsoDateParts(isoDate);
  if (location.ianaTz && isValidTimeZone(location.ianaTz)) {
    return zonedTimeToUtc({ year, month, day, hour: 12, minute: 0, second: 0 }, location.ianaTz);
  }
  const offsetMin = Number.isFinite(location.tzOffsetMin) ? location.tzOffsetMin : 330;
  return new Date(Date.UTC(year, month - 1, day, 12, 0, 0) - offsetMin * 60_000);
}

function getTzOptions(
  location: LocationEntry
): { timeZone: string; timezoneOffset?: undefined } | { timezoneOffset: number; timeZone?: undefined } {
  if (location.ianaTz && isValidTimeZone(location.ianaTz)) {
    return { timeZone: location.ianaTz };
  }
  return { timezoneOffset: Number.isFinite(location.tzOffsetMin) ? location.tzOffsetMin : 330 };
}

function formatLocalTime(date: Date | null | undefined, location: LocationEntry): string | null {
  if (!date || Number.isNaN(date.getTime())) return null;
  const fmt = getTimeFormatter(location.ianaTz);
  if (fmt) {
    return fmt.format(date);
  }
  const offsetMin = Number.isFinite(location.tzOffsetMin) ? location.tzOffsetMin : 330;
  const shifted = new Date(date.getTime() + offsetMin * 60_000);
  const h24 = shifted.getUTCHours();
  const m = shifted.getUTCMinutes();
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${pad2(m)} ${suffix}`;
}

function buildCacheKey(
  isoDate: string,
  location: LocationEntry,
  lunarSystem: LunarSystem,
  hijriOffset: -1 | 0 | 1,
  userMoonRashi: number | null
): string {
  const tzKey = location.ianaTz && isValidTimeZone(location.ianaTz)
    ? location.ianaTz
    : String(location.tzOffsetMin);
  return `${isoDate}|${location.lat.toFixed(4)}|${location.lon.toFixed(4)}|${tzKey}|${lunarSystem}|${hijriOffset}|${userMoonRashi ?? ''}`;
}

function setCacheEntry(key: string, entry: CacheEntry): void {
  if (panchangCache.has(key)) {
    panchangCache.delete(key);
  } else if (panchangCache.size >= MAX_CACHE_SIZE) {
    const oldestKey = panchangCache.keys().next().value;
    if (oldestKey !== undefined) {
      panchangCache.delete(oldestKey);
    }
  }
  panchangCache.set(key, entry);
}

function buildTimingWindow(
  name: string,
  nameHi: string,
  window: MuhurtaTime | null | undefined,
  location: LocationEntry,
  quality: TimingWindow['quality'],
  description?: string,
  descriptionHi?: string
): TimingWindow | null {
  if (!window || !window.start || !window.end) return null;
  return {
    name,
    nameHi,
    start: formatLocalTime(window.start, location),
    end: formatLocalTime(window.end, location),
    startIso: window.start.toISOString(),
    endIso: window.end.toISOString(),
    quality,
    description,
    descriptionHi,
  };
}

function mapChoghadiyaQuality(rating: 'good' | 'bad' | 'neutral', name: string): TimingWindow['quality'] {
  if (name === 'Chal' || name === 'Char' || rating === 'neutral') return 'neutral';
  return rating === 'good' ? 'auspicious' : 'inauspicious';
}

function mapEclipse(grahan: GrahanaInfo | null, isoDate: string, location: LocationEntry): EclipseInfo | null {
  if (!grahan) return null;
  const isLunar = grahan.type === 'Chandra Grahan';
  const kindRaw = (grahan.localSubtype ?? grahan.subtype).toLowerCase();
  const kind: EclipseInfo['kind'] =
    kindRaw === 'total' || kindRaw === 'partial' || kindRaw === 'annular' || kindRaw === 'penumbral'
      ? kindRaw
      : 'partial';

  const typeLabelEn = isLunar ? 'Chandra Grahan (Lunar Eclipse)' : 'Surya Grahan (Solar Eclipse)';
  const typeLabelHi = isLunar ? 'चन्द्र ग्रहण' : 'सूर्य ग्रहण';
  const kindHiMap: Record<NonNullable<EclipseInfo['kind']>, string> = {
    total: 'पूर्ण',
    partial: 'आंशिक',
    annular: 'वलयाकार',
    penumbral: 'उपच्छाया',
  };

  // CRITICAL: Only expose Sutak Kaal when locally visible (and library confirms non-penumbral sutak).
  const visible = Boolean(grahan.isVisible);
  const sutakStart =
    visible && grahan.sutakKaal?.start ? formatLocalTime(grahan.sutakKaal.start, location) ?? undefined : undefined;
  const sutakEnd =
    visible && grahan.sutakKaal?.end ? formatLocalTime(grahan.sutakKaal.end, location) ?? undefined : undefined;

  return {
    type: isLunar ? 'lunar' : 'solar',
    kind,
    name: `${grahan.localSubtype ?? grahan.subtype} ${typeLabelEn}`,
    nameHi: `${kindHiMap[kind]} ${typeLabelHi}`,
    isoDate,
    startTime: formatLocalTime(grahan.visible?.start ?? grahan.contact.firstContact, location) ?? undefined,
    peakTime: formatLocalTime(grahan.contact.peak, location) ?? undefined,
    endTime: formatLocalTime(grahan.visible?.end ?? grahan.contact.lastContact, location) ?? undefined,
    sutakStart,
    sutakEnd,
    visibleInIndia: visible,
    notes: visible
      ? grahan.description
      : `Not visible from ${location.name}; Sutak Kaal does not apply locally.`,
    notesHi: visible
      ? 'स्थानीय रूप से दृश्यमान ग्रहण; सूतक काल मान्य है।'
      : `${location.nameHi ?? location.name} से दृश्यमान नहीं; स्थानीय सूतक मान्य नहीं।`,
  };
}

const GENERIC_FESTIVAL_HI: Record<string, string> = {
  purnima: 'पूर्णिमा',
  amavasya: 'अमावस्या',
  ekadashi: 'एकादशी',
  pradosh: 'प्रदोष व्रत',
  'pradosh vrat': 'प्रदोष व्रत',
  'sankashti chaturthi': 'संकष्टी चतुर्थी',
  'vinayaka chaturthi': 'विनायक चतुर्थी',
  'masik shivratri': 'मासिक शिवरात्रि',
  'dol yatra (dol purnima)': 'डोल यात्रा (डोल पूर्णिमा)',
  'holika dahan': 'होलिका दहन',
  'chhoti holi': 'छोटी होली',
  'dhulandi': 'धुलंडी (होली)',
};

function normalizeFestivalText(value: string): string {
  return value.toLowerCase().replace(/\s*\([^)]*\)/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

function findMatchingFestivalRule(name: string) {
  const norm = normalizeFestivalText(name);
  if (!norm) return undefined;

  // 1. Exact normalized match first
  for (const rule of Object.values(LUNAR_FESTIVAL_STATE_MAP)) {
    const ruleNorm = normalizeFestivalText(rule.nameEn);
    const idNorm = rule.id.replace(/_/g, ' ');
    if (norm === ruleNorm || norm === idNorm) {
      return rule;
    }
  }

  // 2. Festival name contains the full specific rule name (never reverse substring on generic names)
  let best: (typeof LUNAR_FESTIVAL_STATE_MAP)[string] | undefined;
  let bestLen = 0;
  for (const rule of Object.values(LUNAR_FESTIVAL_STATE_MAP)) {
    const ruleNorm = normalizeFestivalText(rule.nameEn);
    const idNorm = rule.id.replace(/_/g, ' ');
    if (ruleNorm.length >= 5 && norm.includes(ruleNorm) && ruleNorm.length > bestLen) {
      best = rule;
      bestLen = ruleNorm.length;
    } else if (idNorm.length >= 5 && norm.includes(idNorm) && idNorm.length > bestLen) {
      best = rule;
      bestLen = idNorm.length;
    }
  }
  return best;
}

function matchFestivalArtwork(name: string): FestivalArtworkKey | undefined {
  const matched = findMatchingFestivalRule(name);
  if (matched?.artworkKey) return matched.artworkKey;
  const lower = name.toLowerCase();
  if (lower.includes('diwali') || lower.includes('deepavali') || lower.includes('dhanteras')) return 'diwali';
  if (lower.includes('holi') || lower.includes('dol')) return 'holi';
  if (lower.includes('navratri') || lower.includes('durga') || lower.includes('ashtami')) return 'navratri';
  if (lower.includes('ganesh') || lower.includes('vinayak') || lower.includes('sankashti')) return 'ganesh';
  if (lower.includes('janmashtami')) return 'janmashtami';
  if (lower.includes('shivratri')) return 'shivratri';
  if (lower.includes('raksha') || lower.includes('rakhi') || lower.includes('bhai dooj')) return 'rakhi';
  if (lower.includes('dussehra') || lower.includes('vijayadashami')) return 'dussehra';
  if (lower.includes('chhath')) return 'chhath';
  if (lower.includes('sankranti') || lower.includes('lohri')) return 'sankranti';
  if (lower.includes('pongal')) return 'pongal';
  if (lower.includes('onam')) return 'onam';
  if (lower.includes('ugadi') || lower.includes('gudi padwa')) return 'ugadi';
  if (lower.includes('guru nanak') || lower.includes('gurpurab') || lower.includes('gobind')) return 'gurunanak';
  if (lower.includes('buddha')) return 'buddha';
  if (lower.includes('mahavir')) return 'mahavir';
  if (lower.includes('christmas')) return 'christmas';
  if (lower.includes('eid') || lower.includes('muharram')) return 'eid';
  return undefined;
}

function mapFestivals(p: Panchangam, isoDate: string): FestivalItem[] {
  if (!Array.isArray(p.festivals) || p.festivals.length === 0) return [];
  const items: FestivalItem[] = [];
  const seen = new Set<string>();

  for (const f of p.festivals) {
    const slug = f.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    const id = `${isoDate}_${slug}`;
    if (seen.has(id)) continue;
    seen.add(id);

    const lower = f.name.toLowerCase();
    const matchedRule = findMatchingFestivalRule(f.name);

    const isVrat =
      Boolean(f.isFastingDay) ||
      lower.includes('ekadashi') ||
      lower.includes('pradosh') ||
      lower.includes('sankashti') ||
      lower.includes('vrat') ||
      lower.includes('purnima') ||
      lower.includes('amavasya');

    const isMajor = f.category === 'major' || Boolean(matchedRule?.isPanIndia);
    const artworkKey = matchedRule?.artworkKey ?? matchFestivalArtwork(f.name);
    const fallbackHi = GENERIC_FESTIVAL_HI[lower.trim()] ?? translateName(f.name, 'hi');

    items.push({
      id,
      isoDate,
      name: f.name,
      nameHi: matchedRule?.nameHi ?? fallbackHi,
      category: f.category === 'major' ? 'major' : isVrat ? 'vrat' : f.regional?.length ? 'regional' : 'lunar',
      isMajor,
      isPanIndia: matchedRule ? matchedRule.isPanIndia : !(f.regional && f.regional.length > 0),
      isVrat,
      stateCodes: matchedRule?.states,
      description: f.description ?? matchedRule?.descriptionEn,
      descriptionHi: matchedRule?.descriptionHi,
      artworkKey,
      tithiNote: f.reason,
    });
  }

  return items;
}

/**
 * Computes astronomical Moon phase (0..1) and illuminated fraction (0..1) from
 * sidereal Sun & Moon longitudes.
 */
function computeMoonOptics(p: Panchangam): { moonPhase: number; moonIllumination: number } {
  const sunLon = p.planetaryPositions?.sun?.longitude;
  const moonLon = p.planetaryPositions?.moon?.longitude;
  if (typeof sunLon === 'number' && typeof moonLon === 'number') {
    const elongDeg = ((moonLon - sunLon) % 360 + 360) % 360;
    const elongRad = (elongDeg * Math.PI) / 180;
    const moonPhase = elongDeg / 360;
    const moonIllumination = Math.max(0, Math.min(1, (1 - Math.cos(elongRad)) / 2));
    return { moonPhase, moonIllumination };
  }
  const fallbackIllum = Math.max(0, Math.min(1, (p.chandrabalam ?? 50) / 100));
  const fallbackPhase = ((p.tithi + 0.5) / 30) % 1;
  return { moonPhase: fallbackPhase, moonIllumination: fallbackIllum };
}

/**
 * Moon in Dhanishta (index 22) 3rd/4th pada through Revati (index 26) is Panchak.
 */
function isPanchakPeriod(nakshatraIndex: number, nakshatraPada: number): boolean {
  if (nakshatraIndex > 22 && nakshatraIndex <= 26) return true;
  if (nakshatraIndex === 22 && nakshatraPada >= 3) return true;
  return false;
}

function isBhadraPeriod(p: Panchangam): boolean {
  if (p.karana.toLowerCase().includes('vishti') || p.karana.toLowerCase().includes('bhadra')) {
    return true;
  }
  return p.karanas.some(
    (k) => k.name.toLowerCase().includes('vishti') || k.name.toLowerCase().includes('bhadra')
  );
}

function isKharmasPeriod(sunRashiIndex: number): boolean {
  // Sun in Dhanu (8) or Meena (11)
  return sunRashiIndex === 8 || sunRashiIndex === 11;
}

function isSankrantiDay(p: Panchangam, isoDate: string, location: LocationEntry): boolean {
  if (p.festivals.some((f) => f.name.toLowerCase().includes('sankranti'))) {
    return true;
  }
  // Check if sun rashi differs from previous day's sun rashi
  const { year, month, day } = parseIsoDateParts(isoDate);
  const prevUtc = new Date(Date.UTC(year, month - 1, day - 1, 12, 0, 0));
  const prevIso = toIsoDate(prevUtc.getUTCFullYear(), prevUtc.getUTCMonth() + 1, prevUtc.getUTCDate());
  const prevNoon = createLocalNoonDate(prevIso, location);
  const observer = new Observer(location.lat, location.lon, 0);
  const prev = getPanchangam(prevNoon, observer, getTzOptions(location));
  return prev.sunRashi.index !== p.sunRashi.index;
}

function computeCacheEntry(
  isoDate: string,
  location: LocationEntry,
  lunarSystem: LunarSystem,
  hijriOffset: -1 | 0 | 1,
  userMoonRashi: number | null
): CacheEntry {
  const { year, month, day } = parseIsoDateParts(isoDate);
  const noonInstant = createLocalNoonDate(isoDate, location);
  const observer = new Observer(location.lat, location.lon, 0);
  const tzOpts = getTzOptions(location);

  const p = getPanchangam(noonInstant, observer, {
    ...tzOpts,
    calendarType: lunarSystem,
    locale: 'en',
  });

  const namesEn = getLocalizedNames(p, 'en');
  const namesHi = getLocalizedNames(p, 'hi');

  // 0-indexed tithi (0..29) -> paksha & tithiInPaksha (1..15)
  const tithiNumber = p.tithi + 1; // 1..30
  const paksha: Paksha = tithiNumber <= 15 ? 'shukla' : 'krishna';
  const tithiInPaksha = tithiNumber <= 15 ? tithiNumber : tithiNumber - 15;

  // CRITICAL: panchangam-js already adjusts p.masa.index for calendarType='purnimanta'.
  // Pass isAlreadyAdjusted=true so we NEVER double-shift!
  const masa = getHinduMonthName(p.masa.index, lunarSystem, paksha, p.masa.isAdhika, true);

  const { moonPhase, moonIllumination } = computeMoonOptics(p);

  const moonRashiInfo = getRashiName(p.moonRashi.index);
  const sunRashiInfo = getRashiName(p.sunRashi.index);

  // Next tithi & nakshatra transitions within sunrise -> next sunrise
  const nextTithiRaw = p.tithis.find((t) => t.index !== p.tithi) ?? null;
  const nextTithi: PanchangElementInfo | null = nextTithiRaw
    ? {
        index: nextTithiRaw.index,
        name: translateName(nextTithiRaw.name, 'en'),
        nameHi: translateName(nextTithiRaw.name, 'hi'),
        endTime: formatLocalTime(nextTithiRaw.endTime, location),
        endIso: nextTithiRaw.endTime.toISOString(),
        paksha: nextTithiRaw.index < 15 ? 'shukla' : 'krishna',
      }
    : null;

  const nextNakshatraRaw = p.nakshatras.find((n) => n.index !== p.nakshatra) ?? null;
  const nextNakshatra: PanchangElementInfo | null = nextNakshatraRaw
    ? {
        index: nextNakshatraRaw.index,
        name: translateName(nextNakshatraRaw.name, 'en'),
        nameHi: translateName(nextNakshatraRaw.name, 'hi'),
        endTime: formatLocalTime(nextNakshatraRaw.endTime, location),
        endIso: nextNakshatraRaw.endTime.toISOString(),
      }
    : null;

  // Check if tithi is kshaya/vriddhi relative to sunrise transitions
  const isKshayaTithi = p.tithis.length >= 3;
  const isVriddhiTithi =
    p.tithis.length === 1 &&
    p.tithiStartTime != null &&
    p.tithiEndTime != null &&
    p.tithiEndTime.getTime() - p.tithiStartTime.getTime() > 24 * 3600_000;

  // Hijri date uses the civil Gregorian date + user offsetDays
  const hijriRaw = getHijriDate(new Date(Date.UTC(year, month - 1, day, 12, 0, 0)), hijriOffset);

  const rahuWindow =
    p.rahuKalamStart && p.rahuKalamEnd
      ? buildTimingWindow(
          'Rahu Kaal',
          'राहु काल',
          { start: p.rahuKalamStart, end: p.rahuKalamEnd },
          location,
          'inauspicious',
          'Traditionally avoided for launching new ventures, contracts, or auspicious rituals.',
          'नए शुभ कार्य, अनुबंध या यात्रा आरंभ करने के लिए परंपरागत रूप से वर्जित।'
        )
      : null;

  const amritFirst = p.amritKalam.find((w) => {
    if (!p.sunrise) return true;
    const nextSunriseMs = p.sunrise.getTime() + 24 * 3600_000;
    return w.end.getTime() > p.sunrise.getTime() && w.start.getTime() < nextSunriseMs;
  });

  const choghadiyaDay: TimingWindow[] = p.choghadiya.day.map((c) => {
    const desc = CHOGHADIYA_DESC[c.name];
    return {
      name: c.name,
      nameHi: CHOGHADIYA_HI[c.name] ?? c.name,
      start: formatLocalTime(c.startTime, location),
      end: formatLocalTime(c.endTime, location),
      startIso: c.startTime.toISOString(),
      endIso: c.endTime.toISOString(),
      quality: mapChoghadiyaQuality(c.rating, c.name),
      description: desc?.en,
      descriptionHi: desc?.hi,
    };
  });

  const choghadiyaNight: TimingWindow[] = p.choghadiya.night.map((c) => {
    const desc = CHOGHADIYA_DESC[c.name];
    return {
      name: c.name,
      nameHi: CHOGHADIYA_HI[c.name] ?? c.name,
      start: formatLocalTime(c.startTime, location),
      end: formatLocalTime(c.endTime, location),
      startIso: c.startTime.toISOString(),
      endIso: c.endTime.toISOString(),
      quality: mapChoghadiyaQuality(c.rating, c.name),
      description: desc?.en,
      descriptionHi: desc?.hi,
    };
  });

  const durMuhurta: TimingWindow[] = (p.durMuhurta ?? [])
    .map((w, idx) =>
      buildTimingWindow(
        `Dur Muhurta ${idx + 1}`,
        `दुर्मुहूर्त ${idx + 1}`,
        w,
        location,
        'inauspicious',
        'Brief inauspicious muhurta avoided for starting important undertakings.',
        'महत्वपूर्ण कार्य आरंभ करने के लिए टाला जाने वाला अशुभ मुहूर्त।'
      )
    )
    .filter((w): w is TimingWindow => w !== null);

  const inauspiciousDir = p.dishaShoola.inauspiciousDirection;
  const remedy = DIRECTION_REMEDY[inauspiciousDir];

  const isEkadashi = tithiInPaksha === 11;
  const isPradosh = tithiInPaksha === 13;
  const isSankashti = paksha === 'krishna' && tithiInPaksha === 4;
  const isPurnima = tithiNumber === 15;
  const isAmavasya = tithiNumber === 30;
  const isSankranti = isSankrantiDay(p, isoDate, location);
  const isKharmas = isKharmasPeriod(p.sunRashi.index);

  const eclipse = mapEclipse(p.grahan, isoDate, location);

  const summary: DayPanchangSummary = {
    isoDate,
    year,
    month,
    day,
    weekday: p.vara,
    weekdayName: namesEn.vara,
    weekdayNameHi: namesHi.vara,

    sunrise: formatLocalTime(p.sunrise, location),
    sunset: formatLocalTime(p.sunset, location),
    moonrise: formatLocalTime(p.moonrise, location),
    moonset: formatLocalTime(p.moonset, location),
    moonPhase,
    moonIllumination,

    tithi: {
      index: p.tithi,
      name: namesEn.tithi,
      nameHi: namesHi.tithi,
      endTime: formatLocalTime(p.tithiEndTime, location),
      endIso: p.tithiEndTime?.toISOString() ?? null,
      paksha,
    },
    nextTithi,
    tithiInPaksha,
    paksha,
    isKshayaTithi,
    isVriddhiTithi,

    nakshatra: {
      index: p.nakshatra,
      name: namesEn.nakshatra,
      nameHi: namesHi.nakshatra,
      endTime: formatLocalTime(p.nakshatraEndTime, location),
      endIso: p.nakshatraEndTime?.toISOString() ?? null,
      pada: p.nakshatraPada,
    },
    nextNakshatra,

    yoga: {
      index: p.yoga,
      name: namesEn.yoga,
      nameHi: namesHi.yoga,
      endTime: formatLocalTime(p.yogaEndTime, location),
      endIso: p.yogaEndTime?.toISOString() ?? null,
    },

    karana: {
      index: 0,
      name: namesEn.karana,
      nameHi: namesHi.karana,
    },

    bhadraActive: isBhadraPeriod(p),
    panchakActive: isPanchakPeriod(p.nakshatra, p.nakshatraPada),

    masaIndex: masa.index,
    masaName: masa.masaEn,
    masaNameHi: masa.masaHi,
    lunarSystem,
    isAdhikMasa: p.masa.isAdhika,

    vikramSamvat: p.samvat.vikram,
    shakaSamvat: p.samvat.shaka,
    samvatsara: p.samvat.samvatsara,
    samvatsaraHi: SAMVATSARA_HI[p.samvat.samvatsara] ?? p.samvat.samvatsara,

    sunRashiIndex: p.sunRashi.index,
    sunRashiName: sunRashiInfo.en,
    sunRashiNameHi: sunRashiInfo.hi,
    moonRashiIndex: p.moonRashi.index,
    moonRashiName: moonRashiInfo.en,
    moonRashiNameHi: moonRashiInfo.hi,

    ayana: namesEn.ayana,
    ayanaHi: namesHi.ayana,
    ritu: namesEn.ritu,
    rituHi: namesHi.ritu,

    hijri: {
      year: hijriRaw.year,
      month: hijriRaw.month,
      day: hijriRaw.day,
      monthName: hijriRaw.monthEn,
      monthNameHi: hijriRaw.monthHi,
    },

    abhijitMuhurta: buildTimingWindow(
      'Abhijit Muhurta',
      'अभिजित मुहूर्त',
      p.abhijitMuhurta,
      location,
      'auspicious',
      'Highly auspicious midday window capable of offsetting mild timing flaws.',
      'मध्याह्न का अत्यंत शुभ मुहूर्त — अधिकांश शुभ कार्यों के लिए उत्तम।'
    ),
    brahmaMuhurta: buildTimingWindow(
      'Brahma Muhurta',
      'ब्रह्म मुहूर्त',
      p.brahmaMuhurta,
      location,
      'auspicious',
      'Pre-sunrise stillness ideal for meditation, study, prayer, and quiet planning.',
      'सूर्योदय से पूर्व का शांत समय — ध्यान, साधना और अध्ययन के लिए सर्वश्रेष्ठ।'
    ),
    amritKaal: buildTimingWindow(
      'Amrit Kaal',
      'अमृत काल',
      amritFirst,
      location,
      'auspicious',
      'Nectarous window favored for starting sacred or important undertakings.',
      'शुभ एवं महत्वपूर्ण कार्यों को आरंभ करने हेतु अत्यन्त शुभ अमृत काल।'
    ),
    rahuKaal: rahuWindow,
    yamaganda: buildTimingWindow(
      'Yamaganda',
      'यमगण्ड',
      p.yamagandaKalam,
      location,
      'caution',
      'Cautionary window — avoid starting journeys or key undertakings.',
      'सावधानी का समय — नई यात्रा या महत्वपूर्ण शुरुआत से बचें।'
    ),
    gulikaKaal: buildTimingWindow(
      'Gulika Kaal',
      'गुलिक काल',
      p.gulikaKalam,
      location,
      'caution',
      'Neutral-caution period; repeating tasks are fine, new starts often avoided.',
      'मिश्रित समय — नियमित कार्य ठीक हैं, नए शुभ आरंभ प्रायः टाले जाते हैं।'
    ),
    durMuhurta,
    choghadiyaDay,
    choghadiyaNight,
    dishaShoola: {
      direction: inauspiciousDir,
      directionHi: DIRECTION_HI[inauspiciousDir] ?? inauspiciousDir,
      remedy: remedy?.en,
      remedyHi: remedy?.hi,
    },

    isEkadashi,
    isPradosh,
    isSankashti,
    isPurnima,
    isAmavasya,
    isSankranti,
    isKharmas,
    isChandrashtama:
      userMoonRashi !== null && Number.isInteger(userMoonRashi)
        ? ((userMoonRashi % 12) + 12 + 7) % 12 === p.moonRashi.index
        : false,
    eclipse,
  };

  const festivals = mapFestivals(p, isoDate);
  return { summary, festivals };
}

function getOrComputeEntry(
  isoDate: string,
  location: LocationEntry,
  options?: PanchangQueryOptions
): CacheEntry {
  const lunarSystem: LunarSystem = options?.lunarSystem ?? 'purnimanta';
  const hijriOffset: -1 | 0 | 1 = options?.hijriOffset ?? 0;
  const userMoonRashi =
    typeof options?.userMoonRashi === 'number' && Number.isInteger(options.userMoonRashi)
      ? options.userMoonRashi
      : null;

  const key = buildCacheKey(isoDate, location, lunarSystem, hijriOffset, userMoonRashi);
  const hit = panchangCache.get(key);
  if (hit) {
    // Refresh insertion order for LRU eviction
    panchangCache.delete(key);
    panchangCache.set(key, hit);
    return hit;
  }

  const entry = computeCacheEntry(isoDate, location, lunarSystem, hijriOffset, userMoonRashi);
  setCacheEntry(key, entry);
  return entry;
}

/**
 * Computes (or returns cached) complete sunrise-anchored Panchang summary for a civil date
 * and observer location.
 */
export function getDayPanchang(
  isoDate: string,
  location: LocationEntry,
  options?: PanchangQueryOptions
): DayPanchangSummary {
  return getOrComputeEntry(isoDate, location, options).summary;
}

/**
 * Returns the astronomical lunar/solar festivals computed by `@ishubhamx/panchangam-js`
 * for the given civil date, reusing the same memoized cache entry as `getDayPanchang`.
 */
export function getDayFestivals(
  isoDate: string,
  location: LocationEntry,
  options?: PanchangQueryOptions
): FestivalItem[] {
  return getOrComputeEntry(isoDate, location, options).festivals;
}

/**
 * Computes `DayPanchangSummary[]` for every civil day of a Gregorian month (month: 1..12).
 */
export function getMonthPanchang(
  year: number,
  month: number,
  location: LocationEntry,
  options?: PanchangQueryOptions
): DayPanchangSummary[] {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const results: DayPanchangSummary[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    results.push(getDayPanchang(toIsoDate(year, month, day), location, options));
  }
  return results;
}

function containsInstant(window: TimingWindow | null | undefined, nowMs: number): number | null {
  if (!window?.startIso || !window?.endIso) return null;
  const startMs = Date.parse(window.startIso);
  const endMs = Date.parse(window.endIso);
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return null;
  if (nowMs >= startMs && nowMs < endMs) {
    return Math.max(1, Math.ceil((endMs - nowMs) / 60_000));
  }
  return null;
}

/**
 * Evaluates the live muhurta status for `now`:
 * 1. Rahu Kaal (highest-priority caution)
 * 2. Abhijit Muhurat (prime auspicious midday)
 * 3. Active Day or Night Choghadiya window
 */
export function getLiveStatus(summary: DayPanchangSummary, now: Date = new Date()): LiveStatusResult {
  const nowMs = now.getTime();

  const rahuRemaining = containsInstant(summary.rahuKaal, nowMs);
  if (rahuRemaining !== null && summary.rahuKaal) {
    return {
      status: 'inauspicious',
      titleEn: 'Rahu Kaal active',
      titleHi: 'राहु काल चल रहा है',
      remainingMinutes: rahuRemaining,
      activeWindow: summary.rahuKaal,
    };
  }

  const abhijitRemaining = containsInstant(summary.abhijitMuhurta, nowMs);
  if (abhijitRemaining !== null && summary.abhijitMuhurta) {
    return {
      status: 'auspicious',
      titleEn: 'Abhijit Muhurat active',
      titleHi: 'अभिजित मुहूर्त चल रहा है',
      remainingMinutes: abhijitRemaining,
      activeWindow: summary.abhijitMuhurta,
    };
  }

  const allChoghadiya = [...(summary.choghadiyaDay ?? []), ...(summary.choghadiyaNight ?? [])];
  for (const window of allChoghadiya) {
    const remaining = containsInstant(window, nowMs);
    if (remaining !== null) {
      const status: LiveStatusResult['status'] =
        window.quality === 'auspicious' || window.quality === 'good'
          ? 'auspicious'
          : window.quality === 'inauspicious' || window.quality === 'caution'
            ? 'inauspicious'
            : 'neutral';
      return {
        status,
        titleEn: `${window.name} Choghadiya`,
        titleHi: `${window.nameHi ?? window.name} चौघड़िया`,
        remainingMinutes: remaining,
        activeWindow: window,
      };
    }
  }

  return {
    status: 'neutral',
    titleEn: 'Routine daytime',
    titleHi: 'सामान्य समय',
    remainingMinutes: 0,
    activeWindow: null,
  };
}

/**
 * Checks whether Moon is in the 8th Rashi from the user's birth/natal Moon Rashi (Chandrashtama).
 */
export function isChandrashtamaDay(summary: DayPanchangSummary, userMoonRashi: number): boolean {
  if (!Number.isInteger(userMoonRashi) || typeof summary.moonRashiIndex !== 'number') {
    return false;
  }
  const normalizedUser = ((userMoonRashi % 12) + 12) % 12;
  return (normalizedUser + 7) % 12 === summary.moonRashiIndex;
}

/**
 * Detects verifiable astronomical Grah Gochar (sidereal Rashi ingress dates) for
 * Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, Rahu, and Ketu across a given month.
 * Pure astronomy — zero horoscope predictions.
 */
export function getPlanetaryTransitsForMonth(
  year: number,
  month: number,
  location: LocationEntry
): GocharEntry[] {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const observer = new Observer(location.lat, location.lon, 0);
  const tzOpts = getTzOptions(location);

  const prevDateUtc = new Date(Date.UTC(year, month - 1, 0, 12, 0, 0));
  const prevIso = toIsoDate(
    prevDateUtc.getUTCFullYear(),
    prevDateUtc.getUTCMonth() + 1,
    prevDateUtc.getUTCDate()
  );

  let prevPositions: Record<string, PlanetaryPosition> = getPanchangam(
    createLocalNoonDate(prevIso, location),
    observer,
    tzOpts
  ).planetaryPositions;

  const entries: GocharEntry[] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const isoDate = toIsoDate(year, month, day);
    const currPositions: Record<string, PlanetaryPosition> = getPanchangam(
      createLocalNoonDate(isoDate, location),
      observer,
      tzOpts
    ).planetaryPositions;

    for (const meta of PLANET_META) {
      const prev = prevPositions[meta.key];
      const curr = currPositions[meta.key];
      if (!prev || !curr || prev.rashi === curr.rashi) continue;

      const fromRashi = getRashiName(prev.rashi);
      const toRashi = getRashiName(curr.rashi);
      entries.push({
        id: `gochar_${isoDate}_${meta.key}_${toRashi.en.toLowerCase()}`,
        isoDate,
        planet: meta.en,
        planetHi: meta.hi,
        fromRashi: fromRashi.en,
        fromRashiHi: fromRashi.hi,
        toRashi: toRashi.en,
        toRashiHi: toRashi.hi,
        isRetrograde: Boolean(curr.isRetrograde),
        notes: `${meta.en} enters ${toRashi.en} from ${fromRashi.en}${curr.isRetrograde ? ' (retrograde)' : ''}.`,
        notesHi: `${meta.hi} ${fromRashi.hi} से ${toRashi.hi} राशि में प्रवेश${curr.isRetrograde ? ' (वक्री)' : ''}।`,
      });
    }

    prevPositions = currPositions;
  }

  return entries;
}

/**
 * Clears the memoized in-memory Panchang cache.
 */
export function clearPanchangCache(): void {
  panchangCache.clear();
}
