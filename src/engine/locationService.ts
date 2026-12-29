import type { LocationEntry, LocationShardEntry } from '../types';
import { getStateByCode } from '../data/holidays';

interface LocationsCorePayload {
  version: number;
  generatedAt: string;
  source: string;
  count: number;
  indianCount: number;
  globalCount: number;
  aliases: Record<string, string>;
  cities: LocationEntry[];
}

export interface SearchLocationsOptions {
  /** Optional ISO state/UT code (e.g. 'IN-UP' or 'UP') to also load & search its Tier 2 village/town shard. */
  stateCode?: string;
  /** User-saved custom GPS locations to include and rank near the top. */
  customLocations?: LocationEntry[];
  /** Maximum results to return (default: 40). */
  limit?: number;
}

export interface GpsPosition {
  lat: number;
  lon: number;
  accuracy: number;
}

export interface NearestLocationResult {
  location: LocationEntry;
  distanceKm: number;
}

const CORE_DATA_URL = './data/locations-core.json';
const SHARD_BASE_URL = './data/loc';
const DEFAULT_SEARCH_LIMIT = 40;
const EARTH_RADIUS_KM = 6371;

// In-memory singleton caches
let corePayload: LocationsCorePayload | null = null;
let coreLoadPromise: Promise<LocationsCorePayload> | null = null;
let lowerAliasMap: Map<string, string> | null = null;

const shardCache = new Map<string, LocationEntry[]>();
const shardLoadPromises = new Map<string, Promise<LocationEntry[]>>();

function normalizeStateCode(code: string): string {
  const upper = code.trim().toUpperCase();
  if (!upper) return '';
  return upper.startsWith('IN-') ? upper : `IN-${upper}`;
}

function normalizeQuery(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/\u093C/g, '') // Strip Devanagari nukta (e.g. ज़ -> ज, फ़ -> फ)
    .replace(/\u0901/g, '\u0902') // Normalize chandrabindu to anusvara
    .replace(/\s+/g, ' ');
}

// Common Hindi & Hinglish city aliases so Devanagari searches always find the right city
// even if a city's core row doesn't carry a Hindi spelling variant.
const EXTRA_HINDI_CITY_ALIASES: Record<string, string> = {
  'दिल्ली': 'Delhi',
  'नई दिल्ली': 'New Delhi',
  'दिलली': 'Delhi',
  'मुंबई': 'Mumbai',
  'बम्बई': 'Mumbai',
  'बंबई': 'Mumbai',
  'बंगलौर': 'Bengaluru',
  'बेंगलुरु': 'Bengaluru',
  'बैंगलोर': 'Bengaluru',
  'बेंगलोर': 'Bengaluru',
  'कलकत्ता': 'Kolkata',
  'कोलकाता': 'Kolkata',
  'मद्रास': 'Chennai',
  'चेन्नई': 'Chennai',
  'हैदराबाद': 'Hyderabad',
  'अहमदाबाद': 'Ahmedabad',
  'पुणे': 'Pune',
  'पूना': 'Pune',
  'सूरत': 'Surat',
  'जयपुर': 'Jaipur',
  'लखनऊ': 'Lucknow',
  'कानपुर': 'Kanpur',
  'नागपुर': 'Nagpur',
  'इंदौर': 'Indore',
  'इन्दौर': 'Indore',
  'भोपाल': 'Bhopal',
  'पटना': 'Patna',
  'वडोदरा': 'Vadodara',
  'बड़ौदा': 'Vadodara',
  'वाराणसी': 'Varanasi',
  'बनारस': 'Varanasi',
  'काशी': 'Varanasi',
  'प्रयागराज': 'Prayagraj',
  'इलाहाबाद': 'Prayagraj',
  'आगरा': 'Agra',
  'मथुरा': 'Mathura',
  'वृंदावन': 'Vrindavan',
  'अयोध्या': 'Ayodhya',
  'हरिद्वार': 'Haridwar',
  'ऋषिकेश': 'Rishikesh',
  'देहरादून': 'Dehradun',
  'चंडीगढ़': 'Chandigarh',
  'अमृतसर': 'Amritsar',
  'लुधियाना': 'Ludhiana',
  'जोधपुर': 'Jodhpur',
  'उदयपुर': 'Udaipur',
  'बीकानेर': 'Bikaner',
  'बाड़मेर': 'Barmer',
  'अजमेर': 'Ajmer',
  'कोटा': 'Kota',
  'अलवर': 'Alwar',
  'नोएडा': 'Noida',
  'गुरुग्राम': 'Gurugram',
  'गुड़गांव': 'Gurugram',
  'गाजियाबाद': 'Ghaziabad',
  'फरीदाबाद': 'Faridabad',
  'मेरठ': 'Meerut',
  'ग्वालियर': 'Gwalior',
  'जबलपुर': 'Jabalpur',
  'उज्जैन': 'Ujjain',
  'नासिक': 'Nashik',
  'शिमला': 'Shimla',
  'जम्मू': 'Jammu',
  'श्रीनगर': 'Srinagar',
  'रांची': 'Ranchi',
  'रायपुर': 'Raipur',
  'भुवनेश्वर': 'Bhubaneswar',
  'गुवाहाटी': 'Guwahati',
  'पुरी': 'Puri',
  'द्वारका': 'Dwarka',
  'सोमनाथ': 'Somnath',
  'कोच्चि': 'Kochi',
  'तिरुवनंतपुरम': 'Thiruvananthapuram',
  'गोवा': 'Panaji',
  'पणजी': 'Panaji',
  'मैसूर': 'Mysuru',
  'मदुरै': 'Madurai',
  'विशाखापत्तनम': 'Visakhapatnam',
  'तिरुपति': 'Tirupati',
  'शिरडी': 'Shirdi',
  'नांदेड': 'Nanded',
  'गया': 'Gaya',
  'बद्रीनाथ': 'Badrinath',
  'केदारनाथ': 'Kedarnath',
};

function buildAliasMap(aliases: Record<string, string>): Map<string, string> {
  const map = new Map<string, string>();
  for (const [key, target] of Object.entries(aliases)) {
    map.set(normalizeQuery(key), target.trim());
  }
  for (const [key, target] of Object.entries(EXTRA_HINDI_CITY_ALIASES)) {
    const normKey = normalizeQuery(key);
    if (!map.has(normKey)) {
      map.set(normKey, target);
    }
  }
  return map;
}

function slugifyIdPart(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'loc';
}

function convertShardTuple(
  tuple: LocationShardEntry,
  stateCode: string,
  index: number
): LocationEntry {
  const [name, district, lat, lon] = tuple;
  const stateInfo = getStateByCode(stateCode);
  return {
    id: `sh-${stateCode.toLowerCase()}-${slugifyIdPart(name)}-${index}`,
    name,
    district: district || stateInfo?.nameEn,
    state: stateInfo?.nameEn ?? stateCode,
    stateCode,
    country: 'IN',
    lat,
    lon,
    tzOffsetMin: 330,
    ianaTz: 'Asia/Kolkata',
  };
}

function dedupeKey(loc: LocationEntry): string {
  const region = loc.stateCode || loc.country || '';
  return `${loc.name.toLowerCase()}|${region}|${Math.round(loc.lat * 10)}|${Math.round(loc.lon * 10)}`;
}

/**
 * Lazy-load and cache Tier 1 offline locations (`./data/locations-core.json`).
 * Safe for subpath deployments via relative `./` URL.
 */
export async function loadCoreLocations(): Promise<LocationEntry[]> {
  const payload = await loadCorePayload();
  return payload.cities;
}

async function loadCorePayload(): Promise<LocationsCorePayload> {
  if (corePayload) return corePayload;
  if (coreLoadPromise) return coreLoadPromise;

  coreLoadPromise = (async () => {
    const res = await fetch(CORE_DATA_URL);
    if (!res.ok) {
      throw new Error(`Failed to load locations core index (HTTP ${res.status})`);
    }
    const data = (await res.json()) as LocationsCorePayload;
    if (!data || !Array.isArray(data.cities)) {
      throw new Error('Invalid locations-core.json structure');
    }
    corePayload = data;
    lowerAliasMap = buildAliasMap(data.aliases ?? {});
    return data;
  })();

  try {
    return await coreLoadPromise;
  } catch (err) {
    coreLoadPromise = null;
    throw err;
  }
}

/**
 * Returns the number of loaded Tier 1 core locations (0 before first load).
 */
export function getCoreLocationsCount(): number {
  return corePayload?.cities.length ?? 0;
}

/**
 * Returns whether a given State/UT shard is already loaded in memory.
 */
export function isStateShardLoaded(stateCode: string): boolean {
  const norm = normalizeStateCode(stateCode);
  return shardCache.has(norm);
}

/**
 * Lazy-load and cache a Tier 2 State/UT shard (`./data/loc/IN-XX.json`).
 * Converts compact `[name, district, lat2dp, lon2dp]` tuples into full `LocationEntry` records.
 */
export async function loadStateShard(stateCode: string): Promise<LocationEntry[]> {
  const norm = normalizeStateCode(stateCode);
  if (!norm) return [];

  const cached = shardCache.get(norm);
  if (cached) return cached;

  const inflight = shardLoadPromises.get(norm);
  if (inflight) return inflight;

  const promise = (async () => {
    const res = await fetch(`${SHARD_BASE_URL}/${norm}.json`);
    if (!res.ok) {
      throw new Error(`Failed to load location shard ${norm} (HTTP ${res.status})`);
    }
    const tuples = (await res.json()) as LocationShardEntry[];
    if (!Array.isArray(tuples)) {
      throw new Error(`Invalid shard format for ${norm}`);
    }
    const entries = tuples.map((tuple, idx) => convertShardTuple(tuple, norm, idx));
    shardCache.set(norm, entries);
    return entries;
  })();

  shardLoadPromises.set(norm, promise);
  try {
    return await promise;
  } catch (err) {
    shardLoadPromises.delete(norm);
    throw err;
  }
}

function resolveAliasTargets(queryNorm: string, aliasMap: Map<string, string>): Set<string> {
  const targets = new Set<string>();
  const exact = aliasMap.get(queryNorm);
  if (exact) {
    targets.add(exact.toLowerCase());
  }
  if (queryNorm.length >= 2) {
    for (const [aliasKey, canonical] of aliasMap.entries()) {
      if (aliasKey.startsWith(queryNorm)) {
        targets.add(canonical.toLowerCase());
      }
    }
  }
  return targets;
}

function scoreLocation(
  loc: LocationEntry,
  q: string,
  aliasExactTarget: string | null,
  aliasPrefixTargets: Set<string>,
  isCore: boolean,
  preferredState?: string
): number {
  const nameLower = loc.name.toLowerCase();
  const hiNorm = loc.nameHi ? normalizeQuery(loc.nameHi) : '';
  const districtLower = loc.district?.toLowerCase() ?? '';
  const stateLower = loc.state?.toLowerCase() ?? '';

  let score = 0;

  if (nameLower === q || (hiNorm && hiNorm === q)) {
    score = 1000;
  } else if (aliasExactTarget && nameLower === aliasExactTarget) {
    score = 980;
  } else if (nameLower.startsWith(q) || (hiNorm && hiNorm.startsWith(q))) {
    score = 800;
  } else if (aliasPrefixTargets.has(nameLower)) {
    score = 720;
  } else if (districtLower === q) {
    score = 620;
  } else if (districtLower.startsWith(q)) {
    score = 520;
  } else if (nameLower.includes(q) || (hiNorm && hiNorm.includes(q))) {
    score = 420;
  } else if (districtLower.includes(q)) {
    score = 320;
  } else if (stateLower.startsWith(q)) {
    score = 220;
  } else if (stateLower.includes(q)) {
    score = 160;
  } else {
    return 0;
  }

  // Prefer core major cities, custom locations, and shorter exact-feeling names
  if (loc.isCustom) score += 120;
  if (isCore) score += 60;
  if (preferredState && loc.stateCode === preferredState) score += 45;
  score -= Math.min(loc.name.length, 40) * 0.25;

  return score;
}

/**
 * Search Tier 1 core locations, legacy/Hindi aliases, user custom locations,
 * and (when provided or already cached) Tier 2 State/UT village shards.
 */
export async function searchLocations(
  query: string,
  options: SearchLocationsOptions = {}
): Promise<LocationEntry[]> {
  const { customLocations = [], limit = DEFAULT_SEARCH_LIMIT } = options;
  const preferredState = options.stateCode ? normalizeStateCode(options.stateCode) : undefined;

  const payload = await loadCorePayload();
  const aliasMap = lowerAliasMap ?? buildAliasMap(payload.aliases ?? {});

  // Load requested state shard in parallel if provided
  if (preferredState && !shardCache.has(preferredState)) {
    try {
      await loadStateShard(preferredState);
    } catch {
      // Gracefully continue with Tier 1 core data if shard fails
    }
  }

  const q = normalizeQuery(query);

  // Empty query -> return custom saved locations + top featured core cities
  if (!q) {
    const out: LocationEntry[] = [];
    const seen = new Set<string>();
    for (const loc of [...customLocations, ...payload.cities]) {
      if (preferredState && !loc.isCustom && loc.stateCode !== preferredState) continue;
      const key = dedupeKey(loc);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(loc);
      if (out.length >= limit) break;
    }
    return out;
  }

  const aliasExactTarget = aliasMap.get(q)?.toLowerCase() ?? null;
  const aliasPrefixTargets = resolveAliasTargets(q, aliasMap);

  const scored: Array<{ loc: LocationEntry; score: number }> = [];
  const seen = new Set<string>();

  const consider = (loc: LocationEntry, isCore: boolean) => {
    const score = scoreLocation(loc, q, aliasExactTarget, aliasPrefixTargets, isCore, preferredState);
    if (score <= 0) return;
    const key = dedupeKey(loc);
    if (seen.has(key)) return;
    seen.add(key);
    scored.push({ loc, score });
  };

  for (const loc of customLocations) {
    consider(loc, true);
  }
  for (const loc of payload.cities) {
    consider(loc, true);
  }

  // Include requested shard and any previously loaded shards
  if (preferredState) {
    const entries = shardCache.get(preferredState);
    if (entries) {
      for (const loc of entries) consider(loc, false);
    }
  }
  for (const [code, entries] of shardCache.entries()) {
    if (code === preferredState) continue;
    for (const loc of entries) consider(loc, false);
  }

  scored.sort((a, b) => b.score - a.score || a.loc.name.localeCompare(b.loc.name));
  return scored.slice(0, limit).map((item) => item.loc);
}

/**
 * Calculate great-circle distance in kilometers between two lat/lon points (Haversine formula).
 */
function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

/**
 * Find the nearest location to given coordinates using offline Haversine distance.
 * Uses `pool` if supplied; otherwise searches Tier 1 core locations plus any cached shards.
 */
export async function findNearestLocation(
  lat: number,
  lon: number,
  pool?: LocationEntry[]
): Promise<NearestLocationResult | null> {
  let candidates: LocationEntry[];
  if (pool) {
    candidates = pool;
  } else {
    const payload = await loadCorePayload();
    candidates = [...payload.cities];
    for (const entries of shardCache.values()) {
      candidates.push(...entries);
    }
  }

  if (candidates.length === 0) return null;

  let best: LocationEntry = candidates[0];
  let bestDist = haversineKm(lat, lon, best.lat, best.lon);

  for (let i = 1; i < candidates.length; i++) {
    const loc = candidates[i];
    const dist = haversineKm(lat, lon, loc.lat, loc.lon);
    if (dist < bestDist) {
      bestDist = dist;
      best = loc;
    }
  }

  return {
    location: best,
    distanceKm: Math.round(bestDist * 10) / 10,
  };
}

/**
 * Wrap the device's offline GPS radio (`navigator.geolocation.getCurrentPosition`).
 * Works completely without internet once permission is granted.
 */
export function getCurrentGpsPosition(timeoutMs = 10000): Promise<GpsPosition> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Geolocation is not supported on this device.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: position.coords.latitude,
          lon: position.coords.longitude,
          accuracy: position.coords.accuracy,
        });
      },
      (err) => {
        switch (err.code) {
          case err.PERMISSION_DENIED:
            reject(new Error('Location permission was denied.'));
            break;
          case err.POSITION_UNAVAILABLE:
            reject(new Error('Location signal is currently unavailable.'));
            break;
          case err.TIMEOUT:
            reject(new Error('Location request timed out.'));
            break;
          default:
            reject(new Error(err.message || 'Unable to determine GPS position.'));
        }
      },
      {
        enableHighAccuracy: false,
        timeout: timeoutMs,
        maximumAge: 300000,
      }
    );
  });
}

/**
 * Format latitude & longitude into a compact human-readable string (e.g. `25.32°N, 83.01°E`).
 */
export function formatCoordinates(lat: number, lon: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}°${latDir}, ${Math.abs(lon).toFixed(2)}°${lonDir}`;
}
