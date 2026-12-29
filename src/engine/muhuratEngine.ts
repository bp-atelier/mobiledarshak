import {
  Observer,
  findMuhurtaDates,
  getAyanamsa,
  getGrahana,
  getLocaleDictionary,
  getTithi,
  getPlanetaryPosition,
  type MuhurtaActivity,
  type GrahanaInfo,
  type GrahanaSubtype,
} from '@ishubhamx/panchangam-js';
import type {
  GrahanEntry,
  LocationEntry,
  MuhuratCategory,
  MuhuratDate,
  TimingWindow,
} from '../types';

// ---------------------------------------------------------------------------
// Constants & mappings
// ---------------------------------------------------------------------------

const MUHURAT_ACTIVITY_MAP: Record<MuhuratCategory, MuhurtaActivity> = {
  vivah: 'vivah',
  griha_pravesh: 'griha_pravesh',
  vehicle: 'vehicle_purchase',
  naamkaran: 'namkaran',
};

const ALL_MUHURAT_CATEGORIES: readonly MuhuratCategory[] = [
  'vivah',
  'griha_pravesh',
  'vehicle',
  'naamkaran',
];

const CLASSICAL_DISCLAIMER_EN =
  'General panchanga shuddhi date. Always confirm final lagna & Kundli matching with your family priest.';
const CLASSICAL_DISCLAIMER_HI =
  'सामान्य पंचांग शुद्धि तिथि। अंतिम लग्न व कुंडली मिलान के लिए अपने पारिवारिक पंडित जी से परामर्श लें।';

const GRAHAN_SUBTYPE_MAP: Record<GrahanaSubtype, GrahanEntry['kind']> = {
  Total: 'total',
  Partial: 'partial',
  Annular: 'annular',
  Penumbral: 'penumbral',
};

const GRAHAN_SUBTYPE_HI: Record<GrahanEntry['kind'], string> = {
  total: 'पूर्ण',
  partial: 'आंशिक',
  annular: 'वलयाकार',
  penumbral: 'उपच्छाया',
};

// In-memory caches to keep tab switches instantaneous
const muhuratRangeCache = new Map<string, MuhuratDate[]>();
const eclipseYearCache = new Map<string, GrahanEntry[]>();

// ---------------------------------------------------------------------------
// Date / timezone formatting helpers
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

function getTzArg(location: LocationEntry): string | number {
  if (location.ianaTz && location.ianaTz.trim().length > 0) {
    return location.ianaTz;
  }
  return Number.isFinite(location.tzOffsetMin) ? location.tzOffsetMin : 330;
}

function formatTimeForLocation(date: Date | null | undefined, location: LocationEntry): string | undefined {
  if (!date || Number.isNaN(date.getTime())) return undefined;
  if (location.ianaTz) {
    try {
      return new Intl.DateTimeFormat('en-IN', {
        timeZone: location.ianaTz,
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      })
        .format(date)
        .toUpperCase();
    } catch {
      // Fall back to fixed offset below.
    }
  }
  const shifted = new Date(date.getTime() + (location.tzOffsetMin ?? 330) * 60000);
  let hours = shifted.getUTCHours();
  const minutes = shifted.getUTCMinutes();
  const suffix = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${pad2(hours)}:${pad2(minutes)} ${suffix}`;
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
      // Fall back to offset
    }
  }
  const shifted = new Date(date.getTime() + (location.tzOffsetMin ?? 330) * 60000);
  return `${shifted.getUTCFullYear()}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(shifted.getUTCDate())}`;
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function daysInYear(year: number): number {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 366 : 365;
}

function getSafeDicts(): {
  en: ReturnType<typeof getLocaleDictionary>;
  hi: ReturnType<typeof getLocaleDictionary>;
} {
  return {
    en: getLocaleDictionary('en'),
    hi: getLocaleDictionary('hi'),
  };
}

function weekdayFromIso(isoDate: string): number {
  const { year, month, day } = parseIsoParts(isoDate);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

// ---------------------------------------------------------------------------
// Public: Muhurat engines
// ---------------------------------------------------------------------------

/**
 * Finds auspicious Muhurat dates for a given category and inclusive ISO date range.
 * Maps app categories (`vivah`, `griha_pravesh`, `vehicle`, `naamkaran`) to the
 * exact `@ishubhamx/panchangam-js` activity keys (`vehicle_purchase`, `namkaran`, etc.).
 */
export function getMuhuratsForRange(
  category: MuhuratCategory,
  startIso: string,
  endIso: string,
  location: LocationEntry,
): MuhuratDate[] {
  const cacheKey = `${category}|${startIso}|${endIso}|${location.lat.toFixed(2)}|${location.lon.toFixed(2)}|${location.ianaTz || location.tzOffsetMin}`;
  const cached = muhuratRangeCache.get(cacheKey);
  if (cached) return cached;

  const activity = MUHURAT_ACTIVITY_MAP[category];
  if (!activity) return [];

  const s = parseIsoParts(startIso);
  const e = parseIsoParts(endIso);
  const startDate = new Date(Date.UTC(s.year, s.month - 1, s.day, 12, 0, 0));
  const endDate = new Date(Date.UTC(e.year, e.month - 1, e.day, 12, 0, 0));
  if (endDate.getTime() < startDate.getTime()) return [];

  const observer = new Observer(location.lat, location.lon, 0);
  const tz = getTzArg(location);
  const dicts = getSafeDicts();

  try {
    const raw = findMuhurtaDates({
      activity,
      ruleSet: 'drik',
      start: startDate,
      end: endDate,
      observer,
      ...(typeof tz === 'string' ? { timeZone: tz } : { timezoneOffset: tz }),
    });

    const mapped: MuhuratDate[] = raw.map((entry) => {
      const firstWin = entry.windows[0];
      const tithiIdx = firstWin ? ((firstWin.tithi % 30) + 30) % 30 : 0;
      const nakIdx = firstWin ? ((firstWin.nakshatra % 27) + 27) % 27 : 0;
      const wd = weekdayFromIso(entry.date);

      const windows: TimingWindow[] = entry.windows.map((w, idx) => {
        const wTithi = ((w.tithi % 30) + 30) % 30;
        const wNak = ((w.nakshatra % 27) + 27) % 27;
        return {
          name: `Window ${idx + 1}`,
          nameHi: `मुहूर्त ${idx + 1}`,
          start: formatTimeForLocation(w.start, location) ?? null,
          end: formatTimeForLocation(w.end, location) ?? null,
          startIso: w.start.toISOString(),
          endIso: w.end.toISOString(),
          quality: 'auspicious',
          label: `${dicts.en.tithi[wTithi] ?? ''} • ${dicts.en.nakshatra[wNak] ?? ''}`,
          labelHi: `${dicts.hi.tithi[wTithi] ?? ''} • ${dicts.hi.nakshatra[wNak] ?? ''}`,
        };
      });

      // Simple heuristic score (1..3 stars) based on window count & duration
      const maxDurationMin = entry.windows.reduce((best, w) => {
        const min = (w.end.getTime() - w.start.getTime()) / 60000;
        return Math.max(best, min);
      }, 0);
      const score = maxDurationMin >= 360 ? 3 : maxDurationMin >= 120 ? 2 : 1;

      const reasonSummary = entry.reasons.slice(0, 3).join(' • ');
      const notesEn = reasonSummary
        ? `${reasonSummary}. ${CLASSICAL_DISCLAIMER_EN}`
        : CLASSICAL_DISCLAIMER_EN;

      return {
        isoDate: entry.date,
        category,
        score,
        tithiName: dicts.en.tithi[tithiIdx] ?? '',
        tithiNameHi: dicts.hi.tithi[tithiIdx] ?? '',
        nakshatraName: dicts.en.nakshatra[nakIdx] ?? '',
        nakshatraNameHi: dicts.hi.nakshatra[nakIdx] ?? '',
        vara: dicts.en.vara[wd] ?? '',
        varaHi: dicts.hi.vara[wd] ?? '',
        windows,
        notes: notesEn,
        notesHi: CLASSICAL_DISCLAIMER_HI,
      };
    });

    if (muhuratRangeCache.size > 64) {
      const firstKey = muhuratRangeCache.keys().next().value;
      if (firstKey) muhuratRangeCache.delete(firstKey);
    }
    muhuratRangeCache.set(cacheKey, mapped);
    return mapped;
  } catch {
    return [];
  }
}

/**
 * Computes auspicious Muhurat dates for all 4 categories in a single Gregorian month (1..12).
 */
export function getMuhuratsForMonth(
  year: number,
  month: number,
  location: LocationEntry,
): Record<MuhuratCategory, MuhuratDate[]> {
  const safeMonth = Math.max(1, Math.min(12, Math.floor(month)));
  const lastDay = daysInMonth(year, safeMonth);
  const startIso = `${year}-${pad2(safeMonth)}-01`;
  const endIso = `${year}-${pad2(safeMonth)}-${pad2(lastDay)}`;

  const result = {} as Record<MuhuratCategory, MuhuratDate[]>;
  for (const cat of ALL_MUHURAT_CATEGORIES) {
    result[cat] = getMuhuratsForRange(cat, startIso, endIso, location);
  }
  return result;
}

// ---------------------------------------------------------------------------
// Public: Eclipses (Grahan) for full year
// ---------------------------------------------------------------------------

function buildGrahanEntry(info: GrahanaInfo, location: LocationEntry): GrahanEntry {
  const isSolar = info.type === 'Surya Grahan';
  const type: GrahanEntry['type'] = isSolar ? 'solar' : 'lunar';
  const effectiveSubtype: GrahanaSubtype = info.localSubtype ?? info.subtype;
  const kind: GrahanEntry['kind'] = GRAHAN_SUBTYPE_MAP[effectiveSubtype] ?? 'partial';
  const peakDate = info.contact.peak;
  const isoDate = formatIsoInLocation(peakDate, location);
  const typeEn = isSolar ? 'Solar Eclipse (Surya Grahan)' : 'Lunar Eclipse (Chandra Grahan)';
  const typeHi = isSolar ? 'सूर्य ग्रहण' : 'चंद्र ग्रहण';
  const kindEn = effectiveSubtype;
  const kindHi = GRAHAN_SUBTYPE_HI[kind];

  const visibleLocally = Boolean(info.isVisible);
  // Critical safety rule: NEVER emit sutakStart/sutakEnd when eclipse is not locally visible
  // (or when it is purely penumbral).
  const hasSutak = visibleLocally && info.sutakKaal !== null && kind !== 'penumbral';

  const startDate = visibleLocally && info.visible ? info.visible.start : info.contact.firstContact;
  const endDate = visibleLocally && info.visible ? info.visible.end : info.contact.lastContact;

  return {
    id: `grahan_${type}_${isoDate}`,
    isoDate,
    type,
    kind,
    name: `${kindEn} ${typeEn}`,
    nameHi: `${kindHi} ${typeHi}`,
    startTime: formatTimeForLocation(startDate, location),
    peakTime: formatTimeForLocation(peakDate, location),
    endTime: formatTimeForLocation(endDate, location),
    sutakStart: hasSutak ? formatTimeForLocation(info.sutakKaal?.start, location) : undefined,
    sutakEnd: hasSutak ? formatTimeForLocation(info.sutakKaal?.end, location) : undefined,
    visibleInIndia: visibleLocally,
    regions: visibleLocally
      ? `Visible from ${location.name}`
      : `Not visible from ${location.name}`,
    regionsHi: visibleLocally
      ? `${location.nameHi ?? location.name} से दृश्यमान`
      : `${location.nameHi ?? location.name} से अदृश्य (सूतक मान्य नहीं)`,
    notes: visibleLocally
      ? kind === 'penumbral'
        ? 'Penumbral lunar eclipse — traditionally Sutak Kaal is not observed.'
        : info.description
      : `This eclipse is not visible from ${location.name}; Sutak Kaal does not apply locally.`,
    notesHi: visibleLocally
      ? kind === 'penumbral'
        ? 'उपच्छाया चंद्र ग्रहण — परंपरागत रूप से सूतक काल मान्य नहीं होता।'
        : `${location.nameHi ?? location.name} में सूतक काल लागू रहेगा।`
      : `${location.nameHi ?? location.name} से ग्रहण दिखाई नहीं देगा, इसलिए यहाँ सूतक काल मान्य नहीं है।`,
  };
}

/**
 * Scans all Purnima (full moon) and Amavasya (new moon) windows of a Gregorian year
 * to detect Solar & Lunar eclipses (Grahan) for the given observer location.
 * Automatically deduplicates eclipses whose peak falls within 2 days and suppresses
 * Sutak Kaal whenever the eclipse is not locally visible.
 */
export function getEclipsesForYear(year: number, location: LocationEntry): GrahanEntry[] {
  const cacheKey = `${year}|${location.lat.toFixed(2)}|${location.lon.toFixed(2)}|${location.ianaTz || location.tzOffsetMin}`;
  const cached = eclipseYearCache.get(cacheKey);
  if (cached) return cached;

  const observer = new Observer(location.lat, location.lon, 0);
  const tz = getTzArg(location);
  const totalDays = daysInYear(year);
  const found: Array<{ peakMs: number; entry: GrahanEntry }> = [];

  for (let i = 0; i < totalDays; i++) {
    const dt = new Date(Date.UTC(year, 0, 1 + i, 12, 0, 0));
    const ayanamsa = getAyanamsa(dt);
    const sunPos = getPlanetaryPosition('Sun' as Parameters<typeof getPlanetaryPosition>[0], dt, ayanamsa);
    const moonPos = getPlanetaryPosition('Moon' as Parameters<typeof getPlanetaryPosition>[0], dt, ayanamsa);
    const tithi = getTithi(sunPos.longitude, moonPos.longitude);

    // Check only days near Purnima (13..15) or Amavasya (28..29, 0)
    const isNearFull = tithi === 13 || tithi === 14 || tithi === 15;
    const isNearNew = tithi === 28 || tithi === 29 || tithi === 0;
    if (!isNearFull && !isNearNew) continue;

    const gateTithi = isNearFull ? 14 : 29;
    const info = getGrahana(gateTithi, dt, observer, tz);
    if (!info) continue;

    const peakMs = info.contact.peak.getTime();
    const peakIso = formatIsoInLocation(info.contact.peak, location);
    if (!peakIso.startsWith(`${year}-`)) continue;

    // Deduplicate by eclipse peak within 2 days (172,800,000 ms)
    const isDuplicate = found.some(
      (prev) => prev.entry.type === (info.type === 'Surya Grahan' ? 'solar' : 'lunar') && Math.abs(prev.peakMs - peakMs) < 2 * 86400000,
    );
    if (isDuplicate) continue;

    found.push({
      peakMs,
      entry: buildGrahanEntry(info, location),
    });
  }

  found.sort((a, b) => a.peakMs - b.peakMs);
  const result = found.map((f) => f.entry);

  if (eclipseYearCache.size > 32) {
    const firstKey = eclipseYearCache.keys().next().value;
    if (firstKey) eclipseYearCache.delete(firstKey);
  }
  eclipseYearCache.set(cacheKey, result);
  return result;
}
