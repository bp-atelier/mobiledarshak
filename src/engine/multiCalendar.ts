import type { DayPanchangSummary, LunarSystem, Paksha } from '../types';

export interface HijriDateResult {
  year: number;
  month: number; // 1..12
  monthEn: string;
  monthHi: string;
  day: number; // 1..30
}

export interface ShakaSamvatDateResult {
  year: number;
  month: number; // 1..12
  monthEn: string;
  monthHi: string;
  day: number; // 1..31
}

export interface HinduMonthResult {
  masaEn: string;
  masaHi: string;
  index: number; // 0 (Chaitra) .. 11 (Phalguna)
}

export const HIJRI_MONTHS_EN: readonly string[] = [
  'Muharram',
  'Safar',
  "Rabi' al-Awwal",
  "Rabi' al-Thani",
  'Jumada al-Ula',
  'Jumada al-Thani',
  'Rajab',
  "Sha'ban",
  'Ramadan',
  'Shawwal',
  "Dhu al-Qi'dah",
  'Dhu al-Hijjah',
];

export const HIJRI_MONTHS_HI: readonly string[] = [
  'मुहर्रम',
  'सफ़र',
  'रबीउल अव्वल',
  'रबीउल सानी',
  'जुमादा अल-ऊला',
  'जुमादा अल-सानी',
  'रजब',
  'शाबान',
  'रमज़ान',
  'शव्वाल',
  'ज़ुल-क़ादा',
  'ज़ुल-हिज्जा',
];

export const SHAKA_MONTHS_EN: readonly string[] = [
  'Chaitra',
  'Vaishakha',
  'Jyeshtha',
  'Ashadha',
  'Shravana',
  'Bhadra',
  'Ashwin',
  'Kartika',
  'Agrahayana',
  'Pausha',
  'Magha',
  'Phalguna',
];

export const SHAKA_MONTHS_HI: readonly string[] = [
  'चैत्र',
  'वैशाख',
  'ज्येष्ठ',
  'आषाढ़',
  'श्रावण',
  'भाद्र',
  'आश्विन',
  'कार्तिक',
  'अग्रहायण',
  'पौष',
  'माघ',
  'फाल्गुन',
];

export const HINDU_MONTHS_EN: readonly string[] = [
  'Chaitra',
  'Vaishakha',
  'Jyeshtha',
  'Ashadha',
  'Shravana',
  'Bhadrapada',
  'Ashwina',
  'Kartika',
  'Margashirsha',
  'Pausha',
  'Magha',
  'Phalguna',
];

export const HINDU_MONTHS_HI: readonly string[] = [
  'चैत्र',
  'वैशाख',
  'ज्येष्ठ',
  'आषाढ़',
  'श्रावण',
  'भाद्रपद',
  'आश्विन',
  'कार्तिक',
  'मार्गशीर्ष',
  'पौष',
  'माघ',
  'फाल्गुन',
];

export const RASHI_NAMES_EN: readonly string[] = [
  'Mesha',
  'Vrishabha',
  'Mithuna',
  'Karka',
  'Simha',
  'Kanya',
  'Tula',
  'Vrishchika',
  'Dhanu',
  'Makara',
  'Kumbha',
  'Meena',
];

export const RASHI_NAMES_HI: readonly string[] = [
  'मेष',
  'वृषभ',
  'मिथुन',
  'कर्क',
  'सिंह',
  'कन्या',
  'तुला',
  'वृश्चिक',
  'धनु',
  'मकर',
  'कुम्भ',
  'मीन',
];

const MS_PER_DAY = 86_400_000;

let cachedHijriFormatter: Intl.DateTimeFormat | null | undefined;
let cachedIndianFormatter: Intl.DateTimeFormat | null | undefined;

function getHijriFormatter(): Intl.DateTimeFormat | null {
  if (cachedHijriFormatter !== undefined) return cachedHijriFormatter;
  const candidates = [
    'en-u-ca-islamic-umalqura-nu-latn',
    'en-u-ca-islamic-civil-nu-latn',
    'en-u-ca-islamic-nu-latn',
  ];
  for (const locale of candidates) {
    try {
      const fmt = new Intl.DateTimeFormat(locale, {
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        timeZone: 'UTC',
      });
      const resolved = fmt.resolvedOptions().calendar;
      if (resolved && resolved.startsWith('islamic')) {
        cachedHijriFormatter = fmt;
        return fmt;
      }
    } catch {
      // Try next candidate
    }
  }
  cachedHijriFormatter = null;
  return null;
}

function getIndianFormatter(): Intl.DateTimeFormat | null {
  if (cachedIndianFormatter !== undefined) return cachedIndianFormatter;
  try {
    const fmt = new Intl.DateTimeFormat('en-u-ca-indian-nu-latn', {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      timeZone: 'UTC',
    });
    if (fmt.resolvedOptions().calendar === 'indian') {
      cachedIndianFormatter = fmt;
      return fmt;
    }
  } catch {
    // Fallback below
  }
  cachedIndianFormatter = null;
  return null;
}

function extractNumericParts(
  fmt: Intl.DateTimeFormat,
  date: Date
): { year: number; month: number; day: number } | null {
  try {
    const parts = fmt.formatToParts(date);
    let year = NaN;
    let month = NaN;
    let day = NaN;
    for (const part of parts) {
      if (part.type === 'year') year = Number.parseInt(part.value, 10);
      else if (part.type === 'month') month = Number.parseInt(part.value, 10);
      else if (part.type === 'day') day = Number.parseInt(part.value, 10);
    }
    if (Number.isFinite(year) && Number.isFinite(month) && Number.isFinite(day)) {
      return { year, month, day };
    }
  } catch {
    // Ignore and trigger fallback
  }
  return null;
}

/**
 * Gregorian date -> integer Julian Day Number (at noon UT, Meeus / Richards).
 */
function gregorianToJdn(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

/**
 * Tabular Islamic (Kuwaiti) calendar fallback used only when the WebView/runtime
 * does not support `Intl.DateTimeFormat` with `islamic-umalqura`.
 */
function gregorianToTabularHijri(
  year: number,
  month: number,
  day: number
): { year: number; month: number; day: number } {
  const jd = gregorianToJdn(year, month, day);
  let l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
    Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l =
    l -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const hMonth = Math.floor((24 * l) / 709);
  const hDay = l - Math.floor((709 * hMonth) / 24);
  const hYear = 30 * n + j - 30;
  return {
    year: hYear,
    month: Math.min(12, Math.max(1, hMonth)),
    day: Math.min(30, Math.max(1, hDay)),
  };
}

function isGregorianLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Pure mathematical Indian National Calendar (Shaka Samvat) fallback.
 * Chaitra 1 falls on March 22 in common years and March 21 in leap years.
 */
function gregorianToShakaMath(
  year: number,
  month: number,
  day: number
): { year: number; month: number; day: number } {
  const leap = isGregorianLeapYear(year);
  const chaitraStartDay = leap ? 21 : 22;
  const isBeforeChaitra = month < 3 || (month === 3 && day < chaitraStartDay);

  const shakaYear = isBeforeChaitra ? year - 79 : year - 78;
  const baseYear = isBeforeChaitra ? year - 1 : year;
  const baseLeap = isGregorianLeapYear(baseYear);
  const baseChaitraStartDay = baseLeap ? 21 : 22;

  const currentUtc = Date.UTC(year, month - 1, day);
  const chaitra1Utc = Date.UTC(baseYear, 2, baseChaitraStartDay);
  let dayOffset = Math.round((currentUtc - chaitra1Utc) / MS_PER_DAY);

  const monthLengths = [
    baseLeap ? 31 : 30, // Chaitra
    31, // Vaishakha
    31, // Jyeshtha
    31, // Ashadha
    31, // Shravana
    31, // Bhadra
    30, // Ashwin
    30, // Kartika
    30, // Agrahayana
    30, // Pausha
    30, // Magha
    30, // Phalguna
  ];

  let shakaMonth = 1;
  for (let i = 0; i < monthLengths.length; i++) {
    if (dayOffset < monthLengths[i]) {
      shakaMonth = i + 1;
      break;
    }
    dayOffset -= monthLengths[i];
  }

  return {
    year: shakaYear,
    month: shakaMonth,
    day: dayOffset + 1,
  };
}

/**
 * Converts a Gregorian civil date to the Islamic (Hijri) Umm al-Qura calendar,
 * shifting the civil date by `offsetDays` (-1 | 0 | 1) before conversion to
 * accommodate regional moon-sighting differences.
 */
export function getHijriDate(date: Date, offsetDays: -1 | 0 | 1 = 0): HijriDateResult {
  const shiftedUtc = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + offsetDays, 12, 0, 0)
  );

  const fmt = getHijriFormatter();
  let parsed = fmt ? extractNumericParts(fmt, shiftedUtc) : null;

  // Reject silent Gregorian fallback in older WebViews
  if (!parsed || parsed.year > 1700 || parsed.month < 1 || parsed.month > 12 || parsed.day < 1 || parsed.day > 30) {
    parsed = gregorianToTabularHijri(
      shiftedUtc.getUTCFullYear(),
      shiftedUtc.getUTCMonth() + 1,
      shiftedUtc.getUTCDate()
    );
  }

  const idx = parsed.month - 1;
  return {
    year: parsed.year,
    month: parsed.month,
    monthEn: HIJRI_MONTHS_EN[idx] ?? 'Muharram',
    monthHi: HIJRI_MONTHS_HI[idx] ?? 'मुहर्रम',
    day: parsed.day,
  };
}

/**
 * Converts a Gregorian civil date to the Indian National Calendar (Shaka Samvat).
 * Uses `Intl.DateTimeFormat('en-u-ca-indian')` when available, with an exact
 * mathematical fallback for WebViews lacking Indian calendar ICU support.
 */
export function getShakaSamvatDate(date: Date): ShakaSamvatDateResult {
  const noonUtc = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 12, 0, 0)
  );

  const fmt = getIndianFormatter();
  let parsed = fmt ? extractNumericParts(fmt, noonUtc) : null;

  if (
    !parsed ||
    parsed.year >= noonUtc.getUTCFullYear() ||
    parsed.month < 1 ||
    parsed.month > 12 ||
    parsed.day < 1 ||
    parsed.day > 31
  ) {
    parsed = gregorianToShakaMath(
      noonUtc.getUTCFullYear(),
      noonUtc.getUTCMonth() + 1,
      noonUtc.getUTCDate()
    );
  }

  const idx = parsed.month - 1;
  return {
    year: parsed.year,
    month: parsed.month,
    monthEn: SHAKA_MONTHS_EN[idx] ?? 'Chaitra',
    monthHi: SHAKA_MONTHS_HI[idx] ?? 'चैत्र',
    day: parsed.day,
  };
}

/**
 * Resolves the Hindu lunar month name (English & Hindi) for a given `masaIndex` (0=Chaitra..11=Phalguna).
 *
 * CRITICAL: Pass `isAlreadyAdjusted = false` (default) when `masaIndex` comes from the
 * Amanta system — under `purnimanta`, Krishna Paksha belongs to the NEXT lunar month
 * relative to Amanta (e.g., Amanta Pausha Krishna = Purnimanta Magha Krishna), while
 * Shukla Paksha is identical in both systems.
 *
 * NOTE: `@ishubhamx/panchangam-js` v4 already adjusts `masa.index` when called with
 * `calendarType: 'purnimanta'`. Pass `isAlreadyAdjusted = true` in that case to avoid double-shifting!
 */
export function getHinduMonthName(
  masaIndex: number,
  lunarSystem: LunarSystem,
  paksha: Paksha,
  isAdhik: boolean,
  isAlreadyAdjusted = false
): HinduMonthResult {
  const baseIndex = ((masaIndex % 12) + 12) % 12;
  const adjustedIndex =
    !isAlreadyAdjusted && lunarSystem === 'purnimanta' && paksha === 'krishna'
      ? (baseIndex + 1) % 12
      : baseIndex;

  const baseEn = HINDU_MONTHS_EN[adjustedIndex] ?? 'Chaitra';
  const baseHi = HINDU_MONTHS_HI[adjustedIndex] ?? 'चैत्र';

  return {
    masaEn: isAdhik ? `Adhik ${baseEn}` : baseEn,
    masaHi: isAdhik ? `अधिक ${baseHi}` : baseHi,
    index: adjustedIndex,
  };
}

/**
 * Fallback Chaitradi Vikram Samvat calculator cross-checked against panchangam-js.
 * New Vikram Samvat begins on Chaitra Shukla Pratipada (March/April).
 * - Gregorian Jan–Apr during Pausha/Magha/Phalguna (masaIndex 9..11): `year + 56`
 * - In Purnimanta, Chaitra Krishna falls BEFORE Chaitra Shukla 1: `year + 56`
 * - In Amanta, Chaitra Krishna falls AFTER Chaitra Shukla 1: `year + 57`
 * - From Chaitra Shukla 1 onward through December: `year + 57`
 */
export function getVikramSamvat(
  year: number,
  month: number,
  day: number,
  masaIndex: number,
  isShukla: boolean,
  lunarSystem: LunarSystem = 'purnimanta'
): number {
  const normalizedMasa = ((masaIndex % 12) + 12) % 12;
  if (month <= 4) {
    if (normalizedMasa >= 9) return year + 56;
    if (lunarSystem === 'purnimanta' && normalizedMasa === 0 && !isShukla) return year + 56;
    void day;
  }
  return year + 57;
}

/**
 * Builds a concise lunar month span label for a month grid header,
 * e.g. `"Pausha – Magha"` or `"पौष – माघ"`, or just `"Pausha"` when unchanged.
 */
export function getCurrentLunarMonthLabel(
  days: DayPanchangSummary[],
  lang: 'en' | 'hi'
): string {
  if (days.length === 0) return '';
  const seen = new Set<string>();
  const labels: string[] = [];

  for (const day of days) {
    const label = (lang === 'hi' ? day.masaNameHi : day.masaName).trim();
    if (label && !seen.has(label)) {
      seen.add(label);
      labels.push(label);
    }
  }

  if (labels.length === 0) return '';
  if (labels.length === 1) return labels[0];
  return `${labels[0]} – ${labels[labels.length - 1]}`;
}

/**
 * Returns Sanskrit/Hindi names for a sidereal Rashi index (0=Mesha .. 11=Meena).
 */
export function getRashiName(index: number): { en: string; hi: string } {
  const idx = ((Math.trunc(index) % 12) + 12) % 12;
  return {
    en: RASHI_NAMES_EN[idx],
    hi: RASHI_NAMES_HI[idx],
  };
}
