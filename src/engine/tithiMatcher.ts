import {
  Observer,
  findTithiTransitions,
  getAyanamsa,
  getLocaleDictionary,
  getMasa,
  getPlanetaryPosition,
  getSunrise,
  getTithi,
  getUpcomingFestivals,
  type Festival,
} from '@ishubhamx/panchangam-js';
import { LUNAR_FESTIVAL_STATE_MAP } from '../data/holidays';
import type {
  DayPanchangSummary,
  FamilyTithiEntry,
  LocationEntry,
  LunarSystem,
  Paksha,
} from '../types';
import { getDayPanchang } from './panchangService';

// ---------------------------------------------------------------------------
// Exported result types
// ---------------------------------------------------------------------------

export interface HinduCoordinates {
  masaIndex: number; // 0 (Chaitra) .. 11 (Phalguna)
  masaEn: string;
  masaHi: string;
  isAdhikMasa: boolean;
  paksha: Paksha;
  tithiInPaksha: number; // 1..15
  tithiNumber: number; // 1..30
  tithiEn: string;
  tithiHi: string;
  nakshatraEn: string;
  nakshatraHi: string;
  moonRashiIndex: number; // 0..11
  vikramSamvat: number;
  shakaSamvat: number;
}

export interface TithiMatchResult {
  isoDate: string;
  isAdhikMasa: boolean;
  noteEn?: string;
  noteHi?: string;
  summary: DayPanchangSummary;
}

export interface ResolvedFamilyTithiDate {
  year: number;
  isoDate: string;
  daysUntil: number;
  isAdhikMasa: boolean;
  noteEn?: string;
  noteHi?: string;
}

export type UpcomingVratCategory =
  | 'festival'
  | 'ekadashi'
  | 'pradosh'
  | 'sankashti'
  | 'purnima'
  | 'amavasya'
  | 'sankranti';

export interface UpcomingVratItem {
  isoDate: string;
  daysUntil: number;
  nameEn: string;
  nameHi: string;
  category: UpcomingVratCategory;
  artworkKey?: string;
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function parseIsoParts(isoDate: string): { year: number; month: number; day: number } {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!m) {
    throw new Error(`Invalid ISO date: "${isoDate}"`);
  }
  return {
    year: Number(m[1]),
    month: Number(m[2]),
    day: Number(m[3]),
  };
}

function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function daysBetweenIso(fromIso: string, toIso: string): number {
  const a = parseIsoParts(fromIso);
  const b = parseIsoParts(toIso);
  const msA = Date.UTC(a.year, a.month - 1, a.day);
  const msB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((msB - msA) / 86400000);
}

function daysInYear(year: number): number {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 366 : 365;
}

function getTzArg(location: LocationEntry): string | number {
  if (location.ianaTz && location.ianaTz.trim().length > 0) {
    return location.ianaTz;
  }
  return Number.isFinite(location.tzOffsetMin) ? location.tzOffsetMin : 330;
}

function formatIsoInLocation(date: Date, location: LocationEntry): string {
  if (location.ianaTz) {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: location.ianaTz,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(date);
      const y = parts.find((p) => p.type === 'year')?.value;
      const m = parts.find((p) => p.type === 'month')?.value;
      const d = parts.find((p) => p.type === 'day')?.value;
      if (y && m && d) return `${y}-${m}-${d}`;
    } catch {
      // Fall back to fixed offset
    }
  }
  const shifted = new Date(date.getTime() + (location.tzOffsetMin ?? 330) * 60000);
  return toIsoDate(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, shifted.getUTCDate());
}

/**
 * Returns the sunrise anchor instant for a civil date (falling back to local noon
 * at high latitudes where sunrise may be null).
 */
function getDayAnchor(
  year: number,
  month: number,
  day: number,
  observer: Observer,
  location: LocationEntry,
): { anchor: Date; nextSunrise: Date } {
  const tzOffsetMin = Number.isFinite(location.tzOffsetMin) ? location.tzOffsetMin : 330;
  const approxMorningUtc = new Date(Date.UTC(year, month - 1, day, 6, 0, 0) - tzOffsetMin * 60000);
  const nextMorningUtc = new Date(approxMorningUtc.getTime() + 86400000);

  const riseOpts =
    location.ianaTz && location.ianaTz.trim().length > 0
      ? { timeZone: location.ianaTz }
      : { timezoneOffset: tzOffsetMin };

  const sr = getSunrise(approxMorningUtc, observer, riseOpts);
  const nsr = getSunrise(nextMorningUtc, observer, riseOpts);

  const anchor = sr ?? new Date(Date.UTC(year, month - 1, day, 12, 0, 0) - tzOffsetMin * 60000);
  const nextSunrise = nsr ?? new Date(anchor.getTime() + 86400000);
  return { anchor, nextSunrise };
}

type CelestialBodyArg = Parameters<typeof getPlanetaryPosition>[0];
const SUN_BODY = 'Sun' as CelestialBodyArg;
const MOON_BODY = 'Moon' as CelestialBodyArg;

function getFastDayCoords(
  year: number,
  month: number,
  day: number,
  observer: Observer,
  location: LocationEntry,
  lunarSystem: LunarSystem,
): { tithi0: number; masaIndex: number; isAdhik: boolean; anchor: Date; nextSunrise: Date } {
  const { anchor, nextSunrise } = getDayAnchor(year, month, day, observer, location);
  const ayanamsa = getAyanamsa(anchor);
  const sunLon = getPlanetaryPosition(SUN_BODY, anchor, ayanamsa).longitude;
  const moonLon = getPlanetaryPosition(MOON_BODY, anchor, ayanamsa).longitude;
  const tithi0 = getTithi(sunLon, moonLon); // 0..29
  const masa = getMasa(sunLon, moonLon, anchor, lunarSystem);
  return {
    tithi0,
    masaIndex: masa.index,
    isAdhik: masa.isAdhika,
    anchor,
    nextSunrise,
  };
}

// ---------------------------------------------------------------------------
// Public: gregorianToHinduCoords
// ---------------------------------------------------------------------------

/**
 * Converts a Gregorian date (`YYYY-MM-DD`) into full Hindu lunar coordinates
 * anchored at local sunrise (Udaya Tithi rule) for the chosen lunar system.
 */
export function gregorianToHinduCoords(
  isoDate: string,
  location: LocationEntry,
  lunarSystem: LunarSystem,
): HinduCoordinates {
  const summary = getDayPanchang(isoDate, location, { lunarSystem });
  const tithiNumber =
    summary.paksha === 'shukla' ? summary.tithiInPaksha : 15 + summary.tithiInPaksha;

  return {
    masaIndex: summary.masaIndex,
    masaEn: summary.masaName,
    masaHi: summary.masaNameHi,
    isAdhikMasa: Boolean(summary.isAdhikMasa),
    paksha: summary.paksha,
    tithiInPaksha: summary.tithiInPaksha,
    tithiNumber,
    tithiEn: summary.tithi.name,
    tithiHi: summary.tithi.nameHi,
    nakshatraEn: summary.nakshatra.name,
    nakshatraHi: summary.nakshatra.nameHi,
    moonRashiIndex: summary.moonRashiIndex ?? 0,
    vikramSamvat: summary.vikramSamvat,
    shakaSamvat: summary.shakaSamvat,
  };
}

// ---------------------------------------------------------------------------
// Public: findGregorianDatesForTithi
// ---------------------------------------------------------------------------

/**
 * Finds all Gregorian dates in `year` matching `(masaIndex, paksha, tithiInPaksha)`
 * under `lunarSystem` for `location`.
 *
 * Uses smart 10-day lunar-month sampling to locate candidate windows (including
 * Adhik Maas!) so lookups are fast, then scans candidate windows day-by-day and
 * detects both **Adhik Maas** (secondary intercalary month occurrence) and
 * **Kshaya Tithi** (a short tithi starting after sunrise and ending before next sunrise).
 */
export function findGregorianDatesForTithi(params: {
  year: number;
  masaIndex: number; // 0 (Chaitra) .. 11 (Phalguna)
  paksha: Paksha;
  tithiInPaksha: number; // 1..15
  lunarSystem: LunarSystem;
  location: LocationEntry;
}): TithiMatchResult[] {
  const { year, masaIndex, paksha, tithiInPaksha, lunarSystem, location } = params;
  const targetMasa = ((masaIndex % 12) + 12) % 12;
  const clampedTithiInPaksha = Math.max(1, Math.min(15, Math.floor(tithiInPaksha)));
  const targetTithi0 = paksha === 'shukla' ? clampedTithiInPaksha - 1 : 14 + clampedTithiInPaksha; // 0..29

  const observer = new Observer(location.lat, location.lon, 0);
  const totalDays = daysInYear(year);

  // Step 1: Coarse scan every 10 days to find candidate windows whose masaIndex
  // is within ±1 of targetMasa (guaranteed never to miss a ~29.5-day lunar month or Adhik Maas).
  const candidateDayIndices = new Set<number>();
  const sampleStep = 10;
  for (let i = 0; i < totalDays; i += sampleStep) {
    const dt = new Date(Date.UTC(year, 0, 1 + i));
    const coords = getFastDayCoords(
      dt.getUTCFullYear(),
      dt.getUTCMonth() + 1,
      dt.getUTCDate(),
      observer,
      location,
      lunarSystem,
    );
    const diff = (coords.masaIndex - targetMasa + 12) % 12;
    if (diff === 0 || diff === 11 || diff === 1) {
      const start = Math.max(0, i - 14);
      const end = Math.min(totalDays - 1, i + 14);
      for (let d = start; d <= end; d++) {
        candidateDayIndices.add(d);
      }
    }
  }

  // Fallback safeguard: if coarse sampling somehow found nothing, scan full year
  const indicesToScan =
    candidateDayIndices.size > 0
      ? Array.from(candidateDayIndices).sort((a, b) => a - b)
      : Array.from({ length: totalDays }, (_, idx) => idx);

  // Step 2: Scan candidate days for exact Udaya Tithi matches AND Kshaya Tithi intraday matches
  const matches: Array<{ isoDate: string; isAdhikMasa: boolean; isKshaya: boolean }> = [];
  const seenKeys = new Set<string>();

  for (const i of indicesToScan) {
    const dt = new Date(Date.UTC(year, 0, 1 + i));
    const y = dt.getUTCFullYear();
    const m = dt.getUTCMonth() + 1;
    const d = dt.getUTCDate();
    const isoDate = toIsoDate(y, m, d);

    const coords = getFastDayCoords(y, m, d, observer, location, lunarSystem);

    // Direct Udaya (sunrise) match
    if (coords.masaIndex === targetMasa && coords.tithi0 === targetTithi0) {
      const adhikKey = coords.isAdhik ? 'adhik' : 'nija';
      // Avoid emitting two consecutive days for a Vriddhi tithi in the same month:
      // keep the FIRST sunrise day (classical convention for birthdays/observances).
      const prevMatch = matches[matches.length - 1];
      if (
        prevMatch &&
        prevMatch.isAdhikMasa === coords.isAdhik &&
        !prevMatch.isKshaya &&
        daysBetweenIso(prevMatch.isoDate, isoDate) === 1
      ) {
        continue;
      }
      const dedupeKey = `${isoDate}|${adhikKey}`;
      if (!seenKeys.has(dedupeKey)) {
        seenKeys.add(dedupeKey);
        matches.push({ isoDate, isAdhikMasa: coords.isAdhik, isKshaya: false });
      }
      continue;
    }

    // Kshaya Tithi check: if sunrise tithi is 1 step BEFORE targetTithi0 (or masa is adjacent),
    // check intraday transitions from today's sunrise → tomorrow's sunrise.
    const prevTithi0 = (targetTithi0 + 29) % 30;
    const isAdjacentMasa =
      coords.masaIndex === targetMasa ||
      (targetTithi0 === 0 && ((coords.masaIndex + 1) % 12 === targetMasa)) ||
      (targetTithi0 === 15 &&
        lunarSystem === 'purnimanta' &&
        (coords.masaIndex + 1) % 12 === targetMasa);

    if (coords.tithi0 === prevTithi0 && isAdjacentMasa) {
      const transitions = findTithiTransitions(coords.anchor, coords.nextSunrise);
      const targetSpan = transitions.find((tr) => tr.index === targetTithi0);
      if (targetSpan) {
        // Verify this tithi actually ends BEFORE next sunrise (true Kshaya Tithi)
        if (targetSpan.endTime.getTime() < coords.nextSunrise.getTime()) {
          const checkInstant = new Date(
            (targetSpan.startTime.getTime() + targetSpan.endTime.getTime()) / 2,
          );
          const midAyanamsa = getAyanamsa(checkInstant);
          const midSunLon = getPlanetaryPosition(SUN_BODY, checkInstant, midAyanamsa).longitude;
          const midMoonLon = getPlanetaryPosition(MOON_BODY, checkInstant, midAyanamsa).longitude;
          const midMasa = getMasa(midSunLon, midMoonLon, checkInstant, lunarSystem);
          if (midMasa.index === targetMasa) {
            const dedupeKey = `${isoDate}|${midMasa.isAdhika ? 'adhik' : 'nija'}`;
            if (!seenKeys.has(dedupeKey)) {
              seenKeys.add(dedupeKey);
              matches.push({
                isoDate,
                isAdhikMasa: midMasa.isAdhika,
                isKshaya: true,
              });
            }
          }
        }
      }
    }
  }

  // Step 3: Hydrate matched dates with full DayPanchangSummary + helpful bilingual notes
  const hasBothAdhikAndRegular =
    matches.some((m) => m.isAdhikMasa) && matches.some((m) => !m.isAdhikMasa);

  return matches.map((match) => {
    const summary = getDayPanchang(match.isoDate, location, { lunarSystem });
    const notePartsEn: string[] = [];
    const notePartsHi: string[] = [];

    if (match.isAdhikMasa) {
      notePartsEn.push(
        hasBothAdhikAndRegular
          ? 'Adhik Maas (intercalary month — secondary occurrence)'
          : 'Adhik Maas (intercalary leap month)',
      );
      notePartsHi.push(
        hasBothAdhikAndRegular
          ? 'अधिक मास (मलमास — दूसरी तिथि)'
          : 'अधिक मास (मलमास)',
      );
    }

    if (match.isKshaya) {
      notePartsEn.push('Kshaya Tithi (begins after sunrise and ends before next sunrise)');
      notePartsHi.push('क्षय तिथि (सूर्योदय के बाद प्रारंभ होकर अगले सूर्योदय से पूर्व समाप्त)');
    }

    return {
      isoDate: match.isoDate,
      isAdhikMasa: match.isAdhikMasa,
      noteEn: notePartsEn.length > 0 ? notePartsEn.join(' • ') : undefined,
      noteHi: notePartsHi.length > 0 ? notePartsHi.join(' • ') : undefined,
      summary,
    };
  });
}

// ---------------------------------------------------------------------------
// Public: resolveFamilyTithiNextDates
// ---------------------------------------------------------------------------

/**
 * Resolves upcoming Gregorian dates for a saved `FamilyTithiEntry` starting from
 * `fromIsoDate` across the next `yearsAhead` years (default: 3).
 */
export function resolveFamilyTithiNextDates(
  entry: FamilyTithiEntry,
  fromIsoDate: string,
  location: LocationEntry,
  yearsAhead = 3,
): ResolvedFamilyTithiDate[] {
  const { year: startYear } = parseIsoParts(fromIsoDate);
  const safeYearsAhead = Math.max(1, Math.min(10, Math.floor(yearsAhead)));
  const resolved: ResolvedFamilyTithiDate[] = [];

  for (let y = startYear; y <= startYear + safeYearsAhead; y++) {
    const yearMatches = findGregorianDatesForTithi({
      year: y,
      masaIndex: entry.masaIndex,
      paksha: entry.paksha,
      tithiInPaksha: entry.tithiInPaksha,
      lunarSystem: entry.lunarSystem,
      location,
    });

    for (const match of yearMatches) {
      const daysUntil = daysBetweenIso(fromIsoDate, match.isoDate);
      if (daysUntil < 0) continue;
      resolved.push({
        year: y,
        isoDate: match.isoDate,
        daysUntil,
        isAdhikMasa: match.isAdhikMasa,
        noteEn: match.noteEn,
        noteHi: match.noteHi,
      });
    }
  }

  return resolved.sort((a, b) => a.daysUntil - b.daysUntil);
}

// ---------------------------------------------------------------------------
// Public: getUpcomingVratsAndFestivals
// ---------------------------------------------------------------------------

const VRAT_NAME_HI_PATTERNS: Array<{ test: RegExp; hi: string; artworkKey?: string }> = [
  { test: /\bmakar\s*sankranti\b/i, hi: 'मकर संक्रांति', artworkKey: 'sankranti' },
  { test: /\bmattu\s*pongal\b/i, hi: 'मट्टू पोंगल', artworkKey: 'pongal' },
  { test: /\bkaanum\s*pongal\b/i, hi: 'कानुम पोंगल', artworkKey: 'pongal' },
  { test: /\bpongal\b/i, hi: 'पोंगल', artworkKey: 'pongal' },
  { test: /\blohri\b/i, hi: 'लोहड़ी', artworkKey: 'sankranti' },
  { test: /\bvasant\s*panchami\b/i, hi: 'वसंत पंचमी', artworkKey: 'navratri' },
  { test: /\bmaha\s*shivarat?ri\b/i, hi: 'महाशिवरात्रि', artworkKey: 'shivratri' },
  { test: /\bholika\s*dahan\b/i, hi: 'होलिका दहन', artworkKey: 'holi' },
  { test: /\bholi\b/i, hi: 'होली', artworkKey: 'holi' },
  { test: /\bugadi\s*\/\s*gudi\s*padwa\b/i, hi: 'उगादि / गुड़ी पड़वा', artworkKey: 'ugadi' },
  { test: /\bgudi\s*padwa\b/i, hi: 'गुड़ी पड़वा', artworkKey: 'ugadi' },
  { test: /\bugadi\b/i, hi: 'उगादि', artworkKey: 'ugadi' },
  { test: /\bchaitra\s*navarat?ri\s*ghatasthapana\b/i, hi: 'चैत्र नवरात्रि प्रारंभ', artworkKey: 'navratri' },
  { test: /\brama?\s*navami\b/i, hi: 'राम नवमी', artworkKey: 'navratri' },
  { test: /\bhanuman\s*jayanti\b/i, hi: 'हनुमान जयंती', artworkKey: 'navratri' },
  { test: /\bakshaya\s*tritiya\b/i, hi: 'अक्षय तृतीया', artworkKey: 'diwali' },
  { test: /\bbuddha\s*purnima\b/i, hi: 'बुद्ध पूर्णिमा', artworkKey: 'buddha' },
  { test: /\bmahavir\s*jayanti\b/i, hi: 'महावीर जयंती', artworkKey: 'mahavir' },
  { test: /\bvat\s*savitri\b/i, hi: 'वट सावित्री व्रत', artworkKey: 'navratri' },
  { test: /\brath\s*yatra\b|\brathyatra\b/i, hi: 'जगन्नाथ रथ यात्रा', artworkKey: 'ugadi' },
  { test: /\bguru\s*purnima\b/i, hi: 'गुरु पूर्णिमा', artworkKey: 'buddha' },
  { test: /\bhariyali\s*teej\b/i, hi: 'हरियाली तीज', artworkKey: 'navratri' },
  { test: /\bnag\s*panchami\b/i, hi: 'नाग पंचमी', artworkKey: 'shivratri' },
  { test: /\braksha\s*bandhan\b/i, hi: 'रक्षाबंधन', artworkKey: 'rakhi' },
  { test: /\bjanmashtami\b/i, hi: 'श्रीकृष्ण जन्माष्टमी', artworkKey: 'janmashtami' },
  { test: /\bonam\s*\(thiruvonam\)\b/i, hi: 'ओणम (थिरुवोणम)', artworkKey: 'onam' },
  { test: /\bhartalika\s*teej\b/i, hi: 'हरतालिका तीज', artworkKey: 'shivratri' },
  { test: /\bganesh\s*chaturthi\b/i, hi: 'गणेश चतुर्थी', artworkKey: 'ganesh' },
  { test: /\bganesh\s*visarjan\b/i, hi: 'गणेश विसर्जन', artworkKey: 'ganesh' },
  { test: /\banant\s*chaturdashi\b/i, hi: 'अनंत चतुर्दशी', artworkKey: 'ganesh' },
  { test: /\bsarva\s*pitru\s*amavasya\b|\bmahalaya\b/i, hi: 'सर्वपितृ अमावस्या (महालया)', artworkKey: 'navratri' },
  { test: /^navarat?ri\s*ghatasthapana\b/i, hi: 'शारदीय नवरात्रि प्रारंभ', artworkKey: 'navratri' },
  { test: /\bmaha\s*ashtami\b/i, hi: 'महा अष्टमी (दुर्गा अष्टमी)', artworkKey: 'navratri' },
  { test: /\bmaha\s*navami\b/i, hi: 'महा नवमी', artworkKey: 'navratri' },
  { test: /\bdussehra\b|\bvijaya\s*dashami\b/i, hi: 'दशहरा (विजयादशमी)', artworkKey: 'dussehra' },
  { test: /\bsharad\s*purnima\b/i, hi: 'शरद पूर्णिमा', artworkKey: 'diwali' },
  { test: /\bkar[vw]a\s*chauth\b/i, hi: 'करवा चौथ', artworkKey: 'rakhi' },
  { test: /\bdhanteras\b/i, hi: 'धनतेरस', artworkKey: 'diwali' },
  { test: /\bnaraka?\s*chaturdashi\b/i, hi: 'नरक चतुर्दशी (छोटी दिवाली)', artworkKey: 'diwali' },
  { test: /\bdiwali\b|\bdeepavali\b/i, hi: 'दीपावली (लक्ष्मी पूजा)', artworkKey: 'diwali' },
  { test: /\bgovardhan\s*puja\b/i, hi: 'गोवर्धन पूजा', artworkKey: 'diwali' },
  { test: /\bbhai\s*dooj\b/i, hi: 'भाई दूज', artworkKey: 'rakhi' },
  { test: /\bchhath\s*puja/i, hi: 'छठ पूजा', artworkKey: 'chhath' },
  { test: /\bdev\s*diwali\b/i, hi: 'देव दीपावली', artworkKey: 'diwali' },
  { test: /\bkartik\s*purnima\b/i, hi: 'कार्तिक पूर्णिमा', artworkKey: 'diwali' },
  { test: /\bguru\s*nanak\s*jayanti\b/i, hi: 'गुरु नानक जयंती (गुरुपर्व)', artworkKey: 'gurunanak' },
  { test: /\bpradosham\s*\(shukla\)/i, hi: 'शुक्ल प्रदोष व्रत', artworkKey: 'shivratri' },
  { test: /\bpradosham\s*\(krishna\)/i, hi: 'कृष्ण प्रदोष व्रत', artworkKey: 'shivratri' },
  { test: /\bpradosh/i, hi: 'प्रदोष व्रत', artworkKey: 'shivratri' },
  { test: /\bmasik\s*shivarat?ri\b/i, hi: 'मासिक शिवरात्रि', artworkKey: 'shivratri' },
  { test: /\bmauni\s*amavasya\b/i, hi: 'मौनी अमावस्या' },
  { test: /\bshakambhari\s*purnima\b/i, hi: 'शाकंभरी पूर्णिमा' },
  { test: /\bbhogi\b/i, hi: 'भोगी', artworkKey: 'pongal' },
  { test: /\bsakat\s*chauth\b/i, hi: 'सकट चौथ (संकष्टी चतुर्थी)', artworkKey: 'ganesh' },
  { test: /\bsankashti\s*chaturthi\b/i, hi: 'संकष्टी चतुर्थी', artworkKey: 'ganesh' },
  { test: /\bekadashi\s*parana\b/i, hi: 'एकादशी पारण' },
  { test: /\bekadashi\b/i, hi: 'एकादशी व्रत' },
  { test: /\bpurnima\b/i, hi: 'पूर्णिमा' },
  { test: /\bamavasya\b/i, hi: 'अमावस्या' },
  { test: /\bsankranti\b/i, hi: 'संक्रांति', artworkKey: 'sankranti' },
];

const MASA_HI_BY_NAME: Record<string, string> = {
  Chaitra: 'चैत्र',
  Vaishakha: 'वैशाख',
  Jyeshtha: 'ज्येष्ठ',
  Ashadha: 'आषाढ़',
  Shravana: 'श्रावण',
  Bhadrapada: 'भाद्रपद',
  Ashwin: 'आश्विन',
  Ashwina: 'आश्विन',
  Kartik: 'कार्तिक',
  Kartika: 'कार्तिक',
  Margashirsha: 'मार्गशीर्ष',
  Pausha: 'पौष',
  Magha: 'माघ',
  Phalguna: 'फाल्गुन',
};

function classifyUpcomingFestival(fest: Festival): UpcomingVratCategory | null {
  const lower = fest.name.toLowerCase();
  if (lower.includes('ekadashi parana')) return null; // Skip parana clutter in countdown list
  if (fest.category === 'ekadashi' || /\bekadashi\b/i.test(fest.name)) return 'ekadashi';
  if (fest.category === 'pradosham' || /\bpradosh/i.test(fest.name)) return 'pradosh';
  if (/\bsankashti\b|\bsakat\s*chauth\b/i.test(fest.name)) return 'sankashti';
  if (fest.category === 'solar' || /\bsankranti\b/i.test(fest.name)) return 'sankranti';
  if (/\bpurnima\b/i.test(fest.name) && fest.category !== 'major') return 'purnima';
  if (/\bamavasya\b/i.test(fest.name) && fest.category !== 'major') return 'amavasya';
  return 'festival';
}

function localizeVratName(fest: Festival): { nameHi: string; artworkKey?: string } {
  const normalizedKey = fest.name.trim().toLowerCase().replace(/[\s-]+/g, '_');
  const mapEntry = LUNAR_FESTIVAL_STATE_MAP[normalizedKey];
  if (mapEntry) {
    return { nameHi: mapEntry.nameHi, artworkKey: mapEntry.artworkKey };
  }

  for (const rule of VRAT_NAME_HI_PATTERNS) {
    if (rule.test.test(fest.name)) {
      // Preserve month prefix for Purnima/Amavasya when available
      if (
        (rule.hi === 'पूर्णिमा' || rule.hi === 'अमावस्या') &&
        fest.masa &&
        MASA_HI_BY_NAME[fest.masa]
      ) {
        return {
          nameHi: `${MASA_HI_BY_NAME[fest.masa]} ${rule.hi}`,
          artworkKey: rule.artworkKey,
        };
      }
      return { nameHi: rule.hi, artworkKey: rule.artworkKey };
    }
  }

  // Fallback: translate masa if present, else return English name
  try {
    const hiDict = getLocaleDictionary('hi');
    const enDict = getLocaleDictionary('en');
    const idx = enDict.masa.findIndex((m) => fest.name.includes(m));
    if (idx >= 0) {
      return { nameHi: fest.name.replace(enDict.masa[idx], hiDict.masa[idx]) };
    }
  } catch {
    // ignore
  }
  return { nameHi: fest.name };
}

/**
 * Returns upcoming festivals, Ekadashi, Pradosh, Sankashti, Purnima, Amavasya,
 * and Sankranti entries for the next `daysAhead` days starting from `fromIsoDate`.
 */
export function getUpcomingVratsAndFestivals(
  fromIsoDate: string,
  daysAhead: number,
  location: LocationEntry,
  lunarSystem: LunarSystem,
): UpcomingVratItem[] {
  const { year, month, day } = parseIsoParts(fromIsoDate);
  const safeDays = Math.max(1, Math.min(400, Math.floor(daysAhead)));
  const observer = new Observer(location.lat, location.lon, 0);
  const tz = getTzArg(location);

  const raw = getUpcomingFestivals({
    date: new Date(Date.UTC(year, month - 1, day, 6, 0, 0)),
    observer,
    days: safeDays,
    calendarType: lunarSystem,
    ...(typeof tz === 'string' ? { timeZone: tz } : { timezoneOffset: tz }),
  });

  const seen = new Set<string>();
  const results: UpcomingVratItem[] = [];

  for (const fest of raw) {
    const category = classifyUpcomingFestival(fest);
    if (!category) continue;

    const isoDate = formatIsoInLocation(fest.date, location);
    const daysUntil = daysBetweenIso(fromIsoDate, isoDate);
    if (daysUntil < 0 || daysUntil > safeDays) continue;

    // Deduplicate identical category+name on the same date (e.g. duplicate Purnima labels)
    const dedupeKey = `${isoDate}|${category}|${fest.name.toLowerCase().trim()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const { nameHi, artworkKey } = localizeVratName(fest);
    results.push({
      isoDate,
      daysUntil,
      nameEn: fest.name,
      nameHi,
      category,
      artworkKey,
    });
  }

  // Drop redundant bare generic labels when a more specific entry exists on the same day
  const specificByDateCat = new Set<string>();
  const GENERIC_NAMES = new Set(['purnima', 'amavasya', 'sankashti chaturthi']);
  for (const item of results) {
    if (!GENERIC_NAMES.has(item.nameEn.toLowerCase().trim())) {
      specificByDateCat.add(`${item.isoDate}|${item.category}`);
    }
  }
  const filtered = results.filter((item) => {
    const isGeneric = GENERIC_NAMES.has(item.nameEn.toLowerCase().trim());
    return !(isGeneric && specificByDateCat.has(`${item.isoDate}|${item.category}`));
  });

  return filtered.sort((a, b) => a.daysUntil - b.daysUntil || a.nameEn.localeCompare(b.nameEn));
}
