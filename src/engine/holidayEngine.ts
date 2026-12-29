import { Observer, getUpcomingFestivals, getFestivalsByTithi } from '@ishubhamx/panchangam-js';
import {
  FIXED_INTERNATIONAL_OBSERVANCES,
  FIXED_NATIONAL_HOLIDAYS,
  FIXED_STATE_HOLIDAYS,
  ISLAMIC_HOLIDAY_RULES,
  LUNAR_FESTIVAL_STATE_MAP,
  type FixedHolidayRule,
  type LunarFestivalStateRule,
} from '../data/holidays';
import type {
  DayPanchangSummary,
  FestivalItem,
  HolidayItem,
  LocationEntry,
  LongWeekend,
  SettingsState,
} from '../types';
import { getHijriDate } from './multiCalendar';

export interface HolidaySettingsInput {
  enabledStates: string[];
  holidayLayers: SettingsState['holidayLayers'];
  hijriOffset: -1 | 0 | 1;
}

export interface BankHolidayEntry {
  isoDate: string;
  nameEn: string;
  nameHi: string;
  isSaturday?: boolean;
  isGazetted?: boolean;
  scope: 'national' | 'state' | 'bank';
}

interface YearFestivalMatch {
  isoDate: string;
  ruleId: string;
  rule: LunarFestivalStateRule;
}

// ---------------------------------------------------------------------------
// Internal date helpers (strictly timezone-safe, never shifting civil date)
// ---------------------------------------------------------------------------

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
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

/** Weekday 0 (Sun) .. 6 (Sat) for a Gregorian civil date without local TZ shift. */
function getCivilWeekday(year: number, month: number, day: number): number {
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** Safe Date anchored at UTC noon of the given civil date (never jumps days across timezones). */
function toUtcNoon(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
}

function addDaysIso(isoDate: string, days: number): string {
  const { year, month, day } = parseIsoParts(isoDate);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return toIsoDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

function getTimeZoneArg(location: LocationEntry): string | number {
  if (location.ianaTz && location.ianaTz.trim().length > 0) {
    return location.ianaTz;
  }
  return Number.isFinite(location.tzOffsetMin) ? location.tzOffsetMin : 330;
}

function formatDateInTimeZone(date: Date, location: LocationEntry): string {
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
      if (y && m && d) {
        return `${y}-${m}-${d}`;
      }
    } catch {
      // Fall back to fixed offset below.
    }
  }
  const shifted = new Date(date.getTime() + (location.tzOffsetMin ?? 330) * 60000);
  return toIsoDate(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, shifted.getUTCDate());
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInYear(year: number): number {
  return isLeapYear(year) ? 366 : 365;
}

function getAmantaMasaIndex(summary: DayPanchangSummary): number {
  if (summary.lunarSystem === 'purnimanta' && summary.paksha === 'krishna') {
    return (summary.masaIndex + 11) % 12;
  }
  return summary.masaIndex;
}

function getSaturdayOrdinal(day: number): number {
  return Math.ceil(day / 7);
}

// ---------------------------------------------------------------------------
// Public: 2nd & 4th Saturday RBI bank holiday rule
// ---------------------------------------------------------------------------

/**
 * Returns `true` when `date` falls on the 2nd or 4th Saturday of its month
 * (RBI bank holiday rule across India).
 */
export function isBankHolidaySaturday(date: Date): boolean {
  if (date.getDay() !== 6) return false;
  const ordinal = getSaturdayOrdinal(date.getDate());
  return ordinal === 2 || ordinal === 4;
}

function isBankHolidaySaturdayCivil(year: number, month: number, day: number): {
  isBankSat: boolean;
  ordinal: number;
} {
  if (getCivilWeekday(year, month, day) !== 6) {
    return { isBankSat: false, ordinal: 0 };
  }
  const ordinal = getSaturdayOrdinal(day);
  return { isBankSat: ordinal === 2 || ordinal === 4, ordinal };
}

// ---------------------------------------------------------------------------
// Festival name → LUNAR_FESTIVAL_STATE_MAP rule matcher
// ---------------------------------------------------------------------------

interface PatternRule {
  test: RegExp;
  ruleIds: string[];
  exclude?: RegExp;
}

const FESTIVAL_PATTERN_RULES: PatternRule[] = [
  { test: /\bmakar\s*sankranti\b/i, ruleIds: ['makar_sankranti'] },
  { test: /\bthai\s*pongal\b|\bpongal\b/i, ruleIds: ['pongal'], exclude: /mattu|kaanum|bhogi/i },
  { test: /\blohri\b/i, ruleIds: ['lohri'] },
  { test: /\blosar\b/i, ruleIds: ['losar'] },
  { test: /\bvasant\s*panchami\b|\bbasant\s*panchami\b/i, ruleIds: ['vasant_panchami'] },
  { test: /\bmaha\s*shivarat?ri\b/i, ruleIds: ['maha_shivratri'] },
  { test: /\bholika\s*dahan\b/i, ruleIds: ['holika_dahan'] },
  { test: /\bholi\b/i, ruleIds: ['holi'], exclude: /holika|holashtak|hola\s*mohalla/i },
  { test: /\bgangaur\b/i, ruleIds: ['gangaur'] },
  { test: /\bugadi\s*\/\s*gudi\s*padwa\b/i, ruleIds: ['ugadi', 'gudi_padwa'] },
  { test: /\bgudi\s*padwa\b/i, ruleIds: ['gudi_padwa'] },
  { test: /\bugadi\b/i, ruleIds: ['ugadi'] },
  { test: /\bcheti\s*chand\b/i, ruleIds: ['cheti_chand'] },
  { test: /\bchaitra\s*navarat?ri\s*(ghatasthapana|begins|start)\b/i, ruleIds: ['chaitra_navratri'] },
  { test: /\brama?\s*navami\b/i, ruleIds: ['ram_navami'] },
  { test: /\bmahavir\s*jayanti\b/i, ruleIds: ['mahavir_jayanti'] },
  { test: /\bhanuman\s*jayanti\b/i, ruleIds: ['hanuman_jayanti'] },
  { test: /\bakshaya\s*tritiya\b/i, ruleIds: ['akshaya_tritiya'] },
  { test: /\bbuddha\s*purnima\b/i, ruleIds: ['buddha_purnima'] },
  { test: /\bvat\s*savitri\b/i, ruleIds: ['vat_savitri'] },
  { test: /\brath\s*yatra\b|\brathyatra\b/i, ruleIds: ['rath_yatra'] },
  { test: /\bguru\s*purnima\b/i, ruleIds: ['guru_purnima'] },
  { test: /\bhariyali\s*teej\b/i, ruleIds: ['hariyali_teej'] },
  { test: /\bnag\s*panchami\b/i, ruleIds: ['nag_panchami'] },
  { test: /\braksha\s*bandhan\b/i, ruleIds: ['raksha_bandhan'] },
  { test: /\bjanmashtami\b/i, ruleIds: ['janmashtami'] },
  { test: /\bonam\s*\(thiruvonam\)\b|\bthiruvonam\b/i, ruleIds: ['onam'] },
  { test: /\bhartalika\s*teej\b/i, ruleIds: ['hartalika_teej'] },
  { test: /\bganesh\s*chaturthi\b/i, ruleIds: ['ganesh_chaturthi'] },
  { test: /\bnuakhai\b/i, ruleIds: ['nuakhai'] },
  { test: /\bmahalaya\b|\bsarva\s*pitru\s*amavasya\b/i, ruleIds: ['mahalaya'] },
  { test: /^navarat?ri\s*(ghatasthapana|begins)\b|\bsharad\s*navarat?ri\b/i, ruleIds: ['sharad_navratri'] },
  { test: /\bmaha\s*saptami\b/i, ruleIds: ['durga_puja'] },
  { test: /\bmaha\s*ashtami\b/i, ruleIds: ['maha_ashtami'], exclude: /chaitra/i },
  { test: /\bmaha\s*navami\b/i, ruleIds: ['maha_navami'] },
  { test: /\bdussehra\b|\bvijaya\s*dashami\b/i, ruleIds: ['dussehra'], exclude: /ganga\s*dussehra/i },
  { test: /\bkar[vw]a\s*chauth\b/i, ruleIds: ['karva_chauth'], exclude: /\(kartik\)/i },
  { test: /\bdhanteras\b|\bdhanatrayodashi\b/i, ruleIds: ['dhanteras'] },
  { test: /\bnaraka?\s*chaturdashi\b|\bchh?oti\s*diwali\b/i, ruleIds: ['naraka_chaturdashi'] },
  { test: /\bdiwali\b|\bdeepavali\b/i, ruleIds: ['diwali'], exclude: /chh?oti|naraka?|dev\s*diwali|dev\s*deepavali/i },
  { test: /\bgovardhan\s*puja\b|\bannakut\b/i, ruleIds: ['govardhan_puja'] },
  { test: /\bbhai\s*dooj\b|\byama\s*dwitiya\b/i, ruleIds: ['bhai_dooj'] },
  { test: /\bchhath\s*puja.*sandhya\s*arghya\b|^chhath\s*puja$/i, ruleIds: ['chhath_puja'] },
  { test: /\bdev\s*(uthani|utthana|prabodhini)\s*ekadashi\b/i, ruleIds: ['dev_uthani_ekadashi'] },
  { test: /\bdev\s*(diwali|deepavali)\b/i, ruleIds: ['dev_diwali'] },
  { test: /\bguru\s*nanak\s*jayanti\b/i, ruleIds: ['guru_nanak_jayanti'] },
  { test: /\bguru\s*gobind\s*singh\s*jayanti\b/i, ruleIds: ['guru_gobind_singh_jayanti'] },
];

function matchFestivalNamesToRuleIds(names: string[]): string[] {
  const matched = new Set<string>();
  for (const rawName of names) {
    if (!rawName) continue;
    const normalized = rawName.trim().toLowerCase().replace(/[\s-]+/g, '_');
    if (LUNAR_FESTIVAL_STATE_MAP[normalized]) {
      matched.add(normalized);
      continue;
    }
    for (const pattern of FESTIVAL_PATTERN_RULES) {
      if (pattern.exclude && pattern.exclude.test(rawName)) continue;
      if (pattern.test.test(rawName)) {
        for (const id of pattern.ruleIds) {
          if (LUNAR_FESTIVAL_STATE_MAP[id]) {
            matched.add(id);
          }
        }
      }
    }
  }
  return Array.from(matched);
}

/**
 * Fallback deterministic tithi matcher when no `festivals` list is passed for a single day.
 * Always operates on **amanta** masa index (0 = Chaitra .. 11 = Phalguna).
 */
function matchSummaryTithiToRuleIds(summary: DayPanchangSummary): string[] {
  if (summary.isAdhikMasa) return [];

  const amantaMasa = getAmantaMasaIndex(summary);
  const tithi1to30 = summary.paksha === 'shukla' ? summary.tithiInPaksha : 15 + summary.tithiInPaksha;
  const pakshaTitle = summary.paksha === 'shukla' ? 'Shukla' : 'Krishna';

  const names = getFestivalsByTithi(amantaMasa, false, tithi1to30, pakshaTitle, summary.weekday);
  const ids = new Set<string>(matchFestivalNamesToRuleIds(names));

  // Explicit reliable pan-India / state lunar anchors
  if (amantaMasa === 0 && tithi1to30 === 13) ids.add('mahavir_jayanti');
  if (amantaMasa === 0 && tithi1to30 === 1) {
    ids.add('ugadi');
    ids.add('gudi_padwa');
    ids.add('chaitra_navratri');
  }
  if (amantaMasa === 0 && tithi1to30 === 2) ids.add('cheti_chand');
  if (amantaMasa === 0 && tithi1to30 === 9) ids.add('ram_navami');
  if (amantaMasa === 0 && tithi1to30 === 15) ids.add('hanuman_jayanti');
  if (amantaMasa === 1 && tithi1to30 === 3) ids.add('akshaya_tritiya');
  if (amantaMasa === 1 && tithi1to30 === 15) ids.add('buddha_purnima');
  if (amantaMasa === 3 && tithi1to30 === 2) ids.add('rath_yatra');
  if (amantaMasa === 3 && tithi1to30 === 15) ids.add('guru_purnima');
  if (amantaMasa === 4 && tithi1to30 === 3) ids.add('hariyali_teej');
  if (amantaMasa === 4 && tithi1to30 === 5) ids.add('nag_panchami');
  if (amantaMasa === 4 && tithi1to30 === 15) ids.add('raksha_bandhan');
  if (amantaMasa === 4 && tithi1to30 === 23) ids.add('janmashtami');
  if (amantaMasa === 5 && tithi1to30 === 3) ids.add('hartalika_teej');
  if (amantaMasa === 5 && tithi1to30 === 4) ids.add('ganesh_chaturthi');
  if (amantaMasa === 5 && tithi1to30 === 30) ids.add('mahalaya');
  if (amantaMasa === 6 && tithi1to30 === 1) ids.add('sharad_navratri');
  if (amantaMasa === 6 && tithi1to30 === 7) ids.add('durga_puja');
  if (amantaMasa === 6 && tithi1to30 === 8) ids.add('maha_ashtami');
  if (amantaMasa === 6 && tithi1to30 === 9) ids.add('maha_navami');
  if (amantaMasa === 6 && tithi1to30 === 10) ids.add('dussehra');
  if (amantaMasa === 6 && tithi1to30 === 19) ids.add('karva_chauth');
  if (amantaMasa === 6 && tithi1to30 === 28) ids.add('dhanteras');
  if (amantaMasa === 6 && tithi1to30 === 29) {
    ids.add('naraka_chaturdashi');
    // Pradosh-vyapini Amavasya check: when Krishna Chaturdashi transitions into
    // Amavasya before next sunrise, Lakshmi Puja / Diwali falls on this evening.
    if (summary.nextTithi?.index === 29 || summary.isAmavasya) {
      ids.add('diwali');
    }
  }
  if (amantaMasa === 6 && tithi1to30 === 30) ids.add('diwali');
  if (amantaMasa === 7 && tithi1to30 === 1) ids.add('govardhan_puja');
  if (amantaMasa === 7 && tithi1to30 === 2) ids.add('bhai_dooj');
  if (amantaMasa === 7 && tithi1to30 === 6) ids.add('chhath_puja');
  if (amantaMasa === 7 && tithi1to30 === 11) ids.add('dev_uthani_ekadashi');
  if (amantaMasa === 7 && tithi1to30 === 15) {
    ids.add('dev_diwali');
    ids.add('guru_nanak_jayanti');
  }
  if (amantaMasa === 10 && tithi1to30 === 5) ids.add('vasant_panchami');
  if (amantaMasa === 10 && tithi1to30 === 29) ids.add('maha_shivratri');
  if (amantaMasa === 11 && tithi1to30 === 15) ids.add('holika_dahan');
  if (amantaMasa === 11 && tithi1to30 === 16) ids.add('holi');

  return Array.from(ids);
}

// ---------------------------------------------------------------------------
// Rule → HolidayItem converters
// ---------------------------------------------------------------------------

function fixedRuleToItem(
  rule: FixedHolidayRule,
  isoDate: string,
  overrideScope?: HolidayItem['scope'],
): HolidayItem {
  return {
    id: rule.id,
    isoDate,
    name: rule.nameEn,
    nameHi: rule.nameHi,
    scope: overrideScope ?? rule.scope,
    stateCodes: rule.states,
    isGazetted: rule.isGazetted,
    description: rule.descriptionEn,
    descriptionHi: rule.descriptionHi,
    artworkKey: rule.artworkKey,
  };
}

function lunarRuleToItem(
  rule: LunarFestivalStateRule,
  isoDate: string,
  scope: HolidayItem['scope'],
): HolidayItem {
  return {
    id: rule.id,
    isoDate,
    name: rule.nameEn,
    nameHi: rule.nameHi,
    scope,
    stateCodes: rule.isPanIndia ? undefined : rule.states,
    isGazetted: rule.isPanIndia && rule.bankHolidayStates.length >= 25,
    description: rule.descriptionEn,
    descriptionHi: rule.descriptionHi,
    artworkKey: rule.artworkKey,
  };
}

function hasStateOverlap(ruleStates: string[] | undefined, enabledSet: Set<string>): boolean {
  if (!ruleStates || ruleStates.length === 0 || enabledSet.size === 0) return false;
  for (const s of ruleStates) {
    if (enabledSet.has(s)) return true;
  }
  return false;
}

function dedupeHolidayItems(items: HolidayItem[]): HolidayItem[] {
  const seen = new Map<string, HolidayItem>();
  for (const item of items) {
    const existing = seen.get(item.id);
    if (!existing) {
      seen.set(item.id, item);
      continue;
    }
    // Prefer higher-precedence scope (national > bank > state > international)
    const rank = (s: HolidayItem['scope']) =>
      s === 'national' ? 4 : s === 'bank' ? 3 : s === 'state' ? 2 : 1;
    if (rank(item.scope) > rank(existing.scope)) {
      seen.set(item.id, item);
    }
  }
  return Array.from(seen.values());
}

// ---------------------------------------------------------------------------
// Public: getHolidaysForDay & enrichSummaryWithHolidays
// ---------------------------------------------------------------------------

/**
 * Evaluates all applicable holidays for a single day given user's enabled states,
 * active holiday layers, and Hijri offset (-1 | 0 | +1).
 */
export function getHolidaysForDay(
  summary: DayPanchangSummary,
  settings: HolidaySettingsInput,
  festivals?: FestivalItem[],
): HolidayItem[] {
  const { year, month, day } = parseIsoParts(summary.isoDate);
  const { enabledStates, holidayLayers, hijriOffset } = settings;
  const enabledSet = new Set(enabledStates);
  const items: HolidayItem[] = [];
  const addedCanonicalKeys = new Set<string>();

  // 1. Fixed National / Central Gazetted holidays
  for (const rule of FIXED_NATIONAL_HOLIDAYS) {
    if (rule.month !== month || rule.day !== day) continue;
    if (rule.isGazetted) {
      if (holidayLayers.national) {
        items.push(fixedRuleToItem(rule, summary.isoDate, 'national'));
        addedCanonicalKeys.add(rule.id);
      } else if (holidayLayers.bank && rule.isBankHoliday) {
        items.push(fixedRuleToItem(rule, summary.isoDate, 'bank'));
        addedCanonicalKeys.add(rule.id);
      }
    } else if (holidayLayers.national || holidayLayers.panIndiaFestivals) {
      // e.g. Makar Sankranti fixed fallback (skipped later if dynamic solar entry matches)
      items.push(fixedRuleToItem(rule, summary.isoDate, 'national'));
      addedCanonicalKeys.add('makar_sankranti');
    }
  }

  // 2. Fixed International Observances
  if (holidayLayers.international) {
    for (const rule of FIXED_INTERNATIONAL_OBSERVANCES) {
      if (rule.month !== month || rule.day !== day) continue;
      items.push(fixedRuleToItem(rule, summary.isoDate, 'international'));
    }
  }

  // 3. Fixed State/UT Holidays (all 36 IN-* codes)
  for (const rule of FIXED_STATE_HOLIDAYS) {
    if (rule.month !== month || rule.day !== day) continue;
    const stateMatch = hasStateOverlap(rule.states, enabledSet);
    if (!stateMatch) continue;
    if (rule.scope === 'bank') {
      if (holidayLayers.bank) {
        items.push(fixedRuleToItem(rule, summary.isoDate, 'bank'));
      }
    } else {
      items.push(fixedRuleToItem(rule, summary.isoDate, 'state'));
    }
  }

  // 4. Dynamic Lunar / Solar festival holidays
  const candidateNames = festivals
    ? festivals.flatMap((f) => [f.id, f.name])
    : [];
  const lunarRuleIds =
    festivals && festivals.length > 0
      ? matchFestivalNamesToRuleIds(candidateNames)
      : matchSummaryTithiToRuleIds(summary);

  for (const ruleId of lunarRuleIds) {
    if (ruleId === 'makar_sankranti' && addedCanonicalKeys.has('makar_sankranti')) {
      continue;
    }
    const rule = LUNAR_FESTIVAL_STATE_MAP[ruleId];
    if (!rule) continue;

    const isBankForEnabledState =
      holidayLayers.bank &&
      (rule.bankHolidayStates.length >= 28 || hasStateOverlap(rule.bankHolidayStates, enabledSet));

    if (rule.isPanIndia) {
      if (isBankForEnabledState) {
        items.push(lunarRuleToItem(rule, summary.isoDate, 'bank'));
      } else if (holidayLayers.panIndiaFestivals) {
        items.push(lunarRuleToItem(rule, summary.isoDate, 'national'));
      }
    } else if (hasStateOverlap(rule.states, enabledSet)) {
      items.push(
        lunarRuleToItem(rule, summary.isoDate, isBankForEnabledState ? 'bank' : 'state'),
      );
    }
  }

  // 5. Dynamic Islamic holidays (always honors user's live hijriOffset -1 | 0 | +1)
  const hijri = getHijriDate(toUtcNoon(year, month, day), hijriOffset);
  for (const rule of ISLAMIC_HOLIDAY_RULES) {
    if (rule.hijriMonth !== hijri.month || rule.hijriDay !== hijri.day) continue;

    const isNational = rule.scope === 'national';
    const isBank = holidayLayers.bank && rule.isBankHoliday;
    const stateMatch = rule.isPanIndia || hasStateOverlap(rule.states, enabledSet);

    if (isNational && (holidayLayers.national || isBank)) {
      items.push({
        id: rule.id,
        isoDate: summary.isoDate,
        name: rule.nameEn,
        nameHi: rule.nameHi,
        scope: holidayLayers.national ? 'national' : 'bank',
        isGazetted: isNational && rule.isBankHoliday,
        description: rule.descriptionEn,
        descriptionHi: rule.descriptionHi,
        artworkKey: rule.artworkKey,
      });
    } else if (!isNational && stateMatch && (holidayLayers.panIndiaFestivals || enabledSet.size > 0)) {
      items.push({
        id: rule.id,
        isoDate: summary.isoDate,
        name: rule.nameEn,
        nameHi: rule.nameHi,
        scope: isBank ? 'bank' : 'state',
        description: rule.descriptionEn,
        descriptionHi: rule.descriptionHi,
        artworkKey: rule.artworkKey,
      });
    }
  }

  // 6. RBI Bank Holidays: 2nd & 4th Saturday
  if (holidayLayers.bank) {
    const satInfo = isBankHolidaySaturdayCivil(year, month, day);
    if (satInfo.isBankSat) {
      const ordEn = satInfo.ordinal === 2 ? '2nd' : '4th';
      const ordHi = satInfo.ordinal === 2 ? 'दूसरा' : 'चौथा';
      items.push({
        id: `rbi_sat_${summary.isoDate}`,
        isoDate: summary.isoDate,
        name: `Bank Holiday (${ordEn} Saturday)`,
        nameHi: `बैंक अवकाश (${ordHi} शनिवार)`,
        scope: 'bank',
        description: 'Scheduled RBI bank holiday observed on the 2nd and 4th Saturday of every month.',
        descriptionHi: 'आरबीआई नियम के अनुसार प्रत्येक माह के दूसरे और चौथे शनिवार को बैंक अवकाश।',
      });
    }
  }

  return dedupeHolidayItems(items);
}

/**
 * Returns a copy of `summary` enriched with `holidays` (and updated `hijri` matching `hijriOffset`).
 */
export function enrichSummaryWithHolidays(
  summary: DayPanchangSummary,
  settings: HolidaySettingsInput,
  festivals?: FestivalItem[],
): DayPanchangSummary & { holidays: HolidayItem[] } {
  const { year, month, day } = parseIsoParts(summary.isoDate);
  const hijri = getHijriDate(toUtcNoon(year, month, day), settings.hijriOffset);
  return {
    ...summary,
    hijri: {
      year: hijri.year,
      month: hijri.month,
      day: hijri.day,
      monthName: hijri.monthEn,
      monthNameHi: hijri.monthHi,
    },
    holidays: getHolidaysForDay(summary, settings, festivals),
  };
}

// ---------------------------------------------------------------------------
// Cached yearly lunar/solar festival lookup via panchangam-js
// ---------------------------------------------------------------------------

const yearFestivalCache = new Map<string, Map<string, YearFestivalMatch[]>>();

function getYearFestivalMap(year: number, location: LocationEntry): Map<string, YearFestivalMatch[]> {
  const key = `${year}|${location.lat.toFixed(2)}|${location.lon.toFixed(2)}|${location.ianaTz || location.tzOffsetMin}`;
  const cached = yearFestivalCache.get(key);
  if (cached) return cached;

  const map = new Map<string, YearFestivalMatch[]>();
  const observer = new Observer(location.lat, location.lon, 0);
  const tz = getTimeZoneArg(location);
  const totalDays = daysInYear(year);

  const upcoming = getUpcomingFestivals({
    date: new Date(Date.UTC(year, 0, 1, 6, 0, 0)),
    observer,
    days: totalDays,
    calendarType: 'purnimanta',
    ...(typeof tz === 'string' ? { timeZone: tz } : { timezoneOffset: tz }),
  });

  const pushMatch = (isoDate: string, ruleId: string) => {
    const rule = LUNAR_FESTIVAL_STATE_MAP[ruleId];
    if (!rule) return;
    const list = map.get(isoDate) ?? [];
    if (!list.some((entry) => entry.ruleId === ruleId)) {
      list.push({ isoDate, ruleId, rule });
      map.set(isoDate, list);
    }
  };

  for (const fest of upcoming) {
    const isoDate = formatDateInTimeZone(fest.date, location);
    if (!isoDate.startsWith(`${year}-`)) continue;
    const ids = matchFestivalNamesToRuleIds([fest.name]);
    for (const ruleId of ids) {
      pushMatch(isoDate, ruleId);
    }
  }

  // Ensure Mahavir Jayanti (Chaitra Shukla Trayodashi) is captured if omitted by upstream list
  if (!Array.from(map.values()).some((arr) => arr.some((e) => e.ruleId === 'mahavir_jayanti'))) {
    // Search March 20 .. April 25 using getUpcomingFestivals tithi metadata fallback
    for (const fest of upcoming) {
      const isoDate = formatDateInTimeZone(fest.date, location);
      if (!isoDate.startsWith(`${year}-`)) continue;
      if (fest.masa === 'Chaitra' && fest.tithi === 13 && fest.paksha === 'Shukla') {
        pushMatch(isoDate, 'mahavir_jayanti');
        break;
      }
    }
  }

  if (yearFestivalCache.size > 16) {
    const firstKey = yearFestivalCache.keys().next().value;
    if (firstKey) yearFestivalCache.delete(firstKey);
  }
  yearFestivalCache.set(key, map);
  return map;
}

/**
 * Collects all substantive non-international holidays across an entire Gregorian year
 * (used by both `getLongWeekends` and `getBankHolidaysForYear`).
 */
function collectYearHolidaysByDate(
  year: number,
  location: LocationEntry,
  settings: HolidaySettingsInput,
  bankOnly: boolean,
): Map<string, HolidayItem[]> {
  const byDate = new Map<string, HolidayItem[]>();
  const enabledSet = new Set(settings.enabledStates);
  const festMap = getYearFestivalMap(year, location);
  const totalDays = daysInYear(year);

  const pushItem = (isoDate: string, item: HolidayItem) => {
    const list = byDate.get(isoDate) ?? [];
    if (!list.some((existing) => existing.id === item.id)) {
      list.push(item);
      byDate.set(isoDate, list);
    }
  };

  for (let offset = 0; offset < totalDays; offset++) {
    const dt = new Date(Date.UTC(year, 0, 1 + offset));
    const month = dt.getUTCMonth() + 1;
    const day = dt.getUTCDate();
    const isoDate = toIsoDate(year, month, day);

    // 1. Fixed National Gazetted
    for (const rule of FIXED_NATIONAL_HOLIDAYS) {
      if (rule.month !== month || rule.day !== day) continue;
      if (bankOnly) {
        if (rule.isBankHoliday && rule.isGazetted) {
          pushItem(isoDate, fixedRuleToItem(rule, isoDate, 'national'));
        }
      } else if (rule.isGazetted && (settings.holidayLayers.national || settings.holidayLayers.bank)) {
        pushItem(isoDate, fixedRuleToItem(rule, isoDate, 'national'));
      }
    }

    // 2. Fixed State/UT Holidays
    for (const rule of FIXED_STATE_HOLIDAYS) {
      if (rule.month !== month || rule.day !== day) continue;
      if (!hasStateOverlap(rule.states, enabledSet)) continue;
      if (bankOnly) {
        if (rule.isBankHoliday) {
          pushItem(isoDate, fixedRuleToItem(rule, isoDate, 'bank'));
        }
      } else if (rule.scope === 'bank') {
        if (settings.holidayLayers.bank) {
          pushItem(isoDate, fixedRuleToItem(rule, isoDate, 'bank'));
        }
      } else {
        pushItem(isoDate, fixedRuleToItem(rule, isoDate, 'state'));
      }
    }

    // 3. Dynamic Lunar / Solar Holidays
    const matches = festMap.get(isoDate);
    if (matches) {
      for (const match of matches) {
        const rule = match.rule;
        const isBankForState =
          rule.bankHolidayStates.length >= 28 ||
          hasStateOverlap(rule.bankHolidayStates, enabledSet);

        if (bankOnly) {
          if (isBankForState) {
            pushItem(isoDate, lunarRuleToItem(rule, isoDate, 'bank'));
          }
          continue;
        }

        if (rule.isPanIndia) {
          if (isBankForState && settings.holidayLayers.bank) {
            pushItem(isoDate, lunarRuleToItem(rule, isoDate, 'bank'));
          } else if (settings.holidayLayers.panIndiaFestivals && rule.bankHolidayStates.length > 0) {
            pushItem(isoDate, lunarRuleToItem(rule, isoDate, 'national'));
          }
        } else if (hasStateOverlap(rule.states, enabledSet)) {
          if (isBankForState && settings.holidayLayers.bank) {
            pushItem(isoDate, lunarRuleToItem(rule, isoDate, 'bank'));
          } else if (rule.bankHolidayStates.length > 0) {
            pushItem(isoDate, lunarRuleToItem(rule, isoDate, 'state'));
          }
        }
      }
    }

    // 4. Dynamic Islamic Holidays (shifts with hijriOffset)
    const hijri = getHijriDate(toUtcNoon(year, month, day), settings.hijriOffset);
    for (const rule of ISLAMIC_HOLIDAY_RULES) {
      if (rule.hijriMonth !== hijri.month || rule.hijriDay !== hijri.day) continue;
      if (bankOnly) {
        if (rule.isBankHoliday) {
          pushItem(isoDate, {
            id: rule.id,
            isoDate,
            name: rule.nameEn,
            nameHi: rule.nameHi,
            scope: 'national',
            isGazetted: true,
            description: rule.descriptionEn,
            descriptionHi: rule.descriptionHi,
            artworkKey: rule.artworkKey,
          });
        }
        continue;
      }

      if (rule.scope === 'national' && (settings.holidayLayers.national || settings.holidayLayers.bank)) {
        pushItem(isoDate, {
          id: rule.id,
          isoDate,
          name: rule.nameEn,
          nameHi: rule.nameHi,
          scope: 'national',
          isGazetted: rule.isBankHoliday,
          description: rule.descriptionEn,
          descriptionHi: rule.descriptionHi,
          artworkKey: rule.artworkKey,
        });
      }
    }
  }

  return byDate;
}

// ---------------------------------------------------------------------------
// Public: getLongWeekends
// ---------------------------------------------------------------------------

/**
 * Scans the full Gregorian year for natural 3+ day long weekends (Sat/Sun + holidays)
 * and smart 4-day bridge opportunities (Thursday holiday → take Friday off,
 * Tuesday holiday → take Monday off), returning EN/HI planning tips.
 */
export function getLongWeekends(
  year: number,
  location: LocationEntry,
  settings: HolidaySettingsInput,
): LongWeekend[] {
  const byDate = collectYearHolidaysByDate(year, location, settings, false);
  const totalDays = daysInYear(year);

  const dayMeta: Array<{
    isoDate: string;
    weekday: number;
    isWeekend: boolean;
    holidays: HolidayItem[];
    isOff: boolean;
  }> = [];

  for (let i = 0; i < totalDays; i++) {
    const dt = new Date(Date.UTC(year, 0, 1 + i));
    const y = dt.getUTCFullYear();
    const m = dt.getUTCMonth() + 1;
    const d = dt.getUTCDate();
    const isoDate = toIsoDate(y, m, d);
    const weekday = dt.getUTCDay();
    const isWeekend = weekday === 0 || weekday === 6;
    const holidays = byDate.get(isoDate) ?? [];
    dayMeta.push({
      isoDate,
      weekday,
      isWeekend,
      holidays,
      isOff: isWeekend || holidays.length > 0,
    });
  }

  const results: LongWeekend[] = [];
  const coveredNaturalDates = new Set<string>();

  // 1. Natural consecutive runs (>= 3 days with at least 1 holiday)
  let i = 0;
  while (i < dayMeta.length) {
    if (!dayMeta[i].isOff) {
      i++;
      continue;
    }
    let j = i;
    const holidaysInRun: HolidayItem[] = [];
    while (j < dayMeta.length && dayMeta[j].isOff) {
      holidaysInRun.push(...dayMeta[j].holidays);
      j++;
    }
    const length = j - i;
    if (length >= 3 && holidaysInRun.length > 0) {
      const startIso = dayMeta[i].isoDate;
      const endIso = dayMeta[j - 1].isoDate;
      for (let k = i; k < j; k++) {
        coveredNaturalDates.add(dayMeta[k].isoDate);
      }
      const uniqueHols = dedupeHolidayItems(holidaysInRun);
      results.push({
        id: `lw_${startIso}_${endIso}`,
        startIso,
        endIso,
        daysCount: length,
        holidays: uniqueHols,
        leaveDaysNeeded: 0,
        tip:
          length >= 4
            ? `Enjoy a ${length}-day break with no leave needed.`
            : 'No extra leave needed — enjoy a 3-day weekend.',
        tipHi:
          length >= 4
            ? `बिना अतिरिक्त अवकाश लिए ${length} दिन की छुट्टी का आनंद लें।`
            : 'बिना अतिरिक्त अवकाश लिए 3 दिन का लंबा सप्ताहांत।',
      });
    }
    i = j;
  }

  // 2. Smart 1-day bridge opportunities (Thursday holiday / Tuesday holiday)
  for (let idx = 0; idx < dayMeta.length; idx++) {
    const entry = dayMeta[idx];
    if (entry.holidays.length === 0) continue;
    if (coveredNaturalDates.has(entry.isoDate)) continue;

    // Thursday holiday + Friday working + Sat-Sun
    if (entry.weekday === 4 && idx + 3 < dayMeta.length) {
      const friday = dayMeta[idx + 1];
      if (friday.holidays.length === 0) {
        const endIso = addDaysIso(entry.isoDate, 3);
        results.push({
          id: `lw_bridge_${entry.isoDate}_${endIso}`,
          startIso: entry.isoDate,
          endIso,
          daysCount: 4,
          holidays: dedupeHolidayItems(entry.holidays),
          leaveDaysNeeded: 1,
          tip: 'Take Friday off for a 4-day break',
          tipHi: '4 दिन की छुट्टी के लिए शुक्रवार को अवकाश लें',
        });
      }
    }

    // Sat-Sun + Monday working + Tuesday holiday
    if (entry.weekday === 2 && idx - 3 >= 0) {
      const monday = dayMeta[idx - 1];
      if (monday.holidays.length === 0) {
        const startIso = addDaysIso(entry.isoDate, -3);
        results.push({
          id: `lw_bridge_${startIso}_${entry.isoDate}`,
          startIso,
          endIso: entry.isoDate,
          daysCount: 4,
          holidays: dedupeHolidayItems(entry.holidays),
          leaveDaysNeeded: 1,
          tip: 'Take Monday off for a 4-day break',
          tipHi: '4 दिन की छुट्टी के लिए सोमवार को अवकाश लें',
        });
      }
    }
  }

  return results.sort((a, b) => a.startIso.localeCompare(b.startIso));
}

// ---------------------------------------------------------------------------
// Public: getBankHolidaysForYear
// ---------------------------------------------------------------------------

/**
 * Returns every RBI bank holiday for the given year: all 2nd & 4th Saturdays,
 * National Gazetted bank holidays, enabled State/UT bank holidays, and
 * Islamic bank holidays shifted by `settings.hijriOffset`.
 */
export function getBankHolidaysForYear(
  year: number,
  location: LocationEntry,
  settings: HolidaySettingsInput,
): BankHolidayEntry[] {
  const byDate = collectYearHolidaysByDate(year, location, settings, true);
  const totalDays = daysInYear(year);
  const list: BankHolidayEntry[] = [];

  for (let i = 0; i < totalDays; i++) {
    const dt = new Date(Date.UTC(year, 0, 1 + i));
    const y = dt.getUTCFullYear();
    const m = dt.getUTCMonth() + 1;
    const d = dt.getUTCDate();
    const isoDate = toIsoDate(y, m, d);

    const sat = isBankHolidaySaturdayCivil(y, m, d);
    if (sat.isBankSat) {
      list.push({
        isoDate,
        nameEn: `Bank Holiday (${sat.ordinal === 2 ? '2nd' : '4th'} Saturday)`,
        nameHi: `बैंक अवकाश (${sat.ordinal === 2 ? 'दूसरा' : 'चौथा'} शनिवार)`,
        isSaturday: true,
        scope: 'bank',
      });
    }

    const dayItems = byDate.get(isoDate);
    if (dayItems) {
      for (const item of dayItems) {
        list.push({
          isoDate,
          nameEn: item.name,
          nameHi: item.nameHi,
          isGazetted: item.isGazetted,
          scope: item.scope === 'national' ? 'national' : item.scope === 'state' ? 'state' : 'bank',
        });
      }
    }
  }

  return list;
}
