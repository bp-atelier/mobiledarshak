import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Globe,
  Loader2,
  MapPin,
  Navigation,
  Plus,
  Search,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import type { LocationEntry } from '../../types';
import { SafeAreaBottomSheet } from '../layout/SafeAreaBottomSheet';
import {
  findNearestLocation,
  formatCoordinates,
  getCurrentGpsPosition,
  isStateShardLoaded,
  loadStateShard,
  searchLocations,
} from '../../engine/locationService';
import { INDIAN_STATES_AND_UTS } from '../../data/holidays';
import {
  deleteCustomLocation,
  getAllCustomLocations,
  putCustomLocation,
} from '../../store/db';
import { useSettings } from '../../store/useSettingsStore';
import { getDict } from '../../data/i18n';
import { playTapTick, triggerHaptic } from '../../utils/soundHaptics';

export interface LocationPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLocationSelected?: (location: LocationEntry) => void;
}

interface GpsSnapDraft {
  lat: number;
  lon: number;
  accuracy: number;
  nearest: LocationEntry;
  distanceKm: number;
  customName: string;
}

const COMMON_TIMEZONES = [
  { label: 'IST (UTC+5:30) — India', offset: 330, iana: 'Asia/Kolkata' },
  { label: 'NPT (UTC+5:45) — Nepal', offset: 345, iana: 'Asia/Kathmandu' },
  { label: 'GST (UTC+4:00) — Dubai / Muscat', offset: 240, iana: 'Asia/Dubai' },
  { label: 'AST (UTC+3:00) — Riyadh / Doha', offset: 180, iana: 'Asia/Riyadh' },
  { label: 'GMT (UTC+0:00) — London', offset: 0, iana: 'Europe/London' },
  { label: 'CET (UTC+1:00) — Berlin / Paris', offset: 60, iana: 'Europe/Berlin' },
  { label: 'EST (UTC-5:00) — New York / Toronto', offset: -300, iana: 'America/New_York' },
  { label: 'CST (UTC-6:00) — Chicago / Dallas', offset: -360, iana: 'America/Chicago' },
  { label: 'MST (UTC-7:00) — Denver / Phoenix', offset: -420, iana: 'America/Denver' },
  { label: 'PST (UTC-8:00) — San Jose / Vancouver', offset: -480, iana: 'America/Los_Angeles' },
  { label: 'SGT (UTC+8:00) — Singapore / KL', offset: 480, iana: 'Asia/Singapore' },
  { label: 'AEST (UTC+10:00) — Sydney / Melbourne', offset: 600, iana: 'Australia/Sydney' },
  { label: 'NZST (UTC+12:00) — Auckland / Fiji', offset: 720, iana: 'Pacific/Auckland' },
  { label: 'JST (UTC+9:00) — Tokyo', offset: 540, iana: 'Asia/Tokyo' },
];

export function LocationPickerModal({
  isOpen,
  onClose,
  onLocationSelected,
}: LocationPickerModalProps) {
  const { settings, setLocation } = useSettings();
  const dict = useMemo(() => getDict(settings.lang), [settings.lang]);
  const isHi = settings.lang === 'hi';

  const [query, setQuery] = useState('');
  const [selectedState, setSelectedState] = useState<string>('');
  const [results, setResults] = useState<LocationEntry[]>([]);
  const [customLocations, setCustomLocations] = useState<LocationEntry[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [loadingShardCode, setLoadingShardCode] = useState<string | null>(null);
  const [shardError, setShardError] = useState<string | null>(null);
  const [cachedShards, setCachedShards] = useState<Record<string, boolean>>({});

  // GPS state
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [gpsDraft, setGpsDraft] = useState<GpsSnapDraft | null>(null);

  // Manual coordinates form
  const [manualOpen, setManualOpen] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualLat, setManualLat] = useState('');
  const [manualLon, setManualLon] = useState('');
  const [manualTzOffset, setManualTzOffset] = useState(330);
  const [manualIanaTz, setManualIanaTz] = useState('Asia/Kolkata');
  const [manualError, setManualError] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const debounceRef = useRef<number | null>(null);

  const refreshCachedShards = useCallback(() => {
    const map: Record<string, boolean> = {};
    for (const s of INDIAN_STATES_AND_UTS) {
      if (isStateShardLoaded(s.code)) {
        map[s.code] = true;
      }
    }
    setCachedShards(map);
  }, []);

  // Load saved custom locations & initial city list when opened
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setShardError(null);
    setGpsError(null);
    setManualError(null);
    refreshCachedShards();

    (async () => {
      try {
        const saved = await getAllCustomLocations();
        if (!cancelled) {
          setCustomLocations(saved);
        }
      } catch {
        // Ignore storage read error cleanly
      }
    })();

    const focusTimer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(focusTimer);
    };
  }, [isOpen, refreshCachedShards]);

  // Debounced search across Tier 1 core + aliases + custom locations + active state shard
  useEffect(() => {
    if (!isOpen) return;
    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
    }

    let cancelled = false;
    setIsSearching(true);

    debounceRef.current = window.setTimeout(async () => {
      try {
        const found = await searchLocations(query, {
          stateCode: selectedState || undefined,
          customLocations,
          limit: query.trim() ? 50 : 30,
        });
        if (!cancelled) {
          setResults(found);
          refreshCachedShards();
        }
      } catch {
        if (!cancelled) {
          setResults([]);
        }
      } finally {
        if (!cancelled) {
          setIsSearching(false);
        }
      }
    }, query.trim() ? 140 : 0);

    return () => {
      cancelled = true;
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [isOpen, query, selectedState, customLocations, refreshCachedShards]);

  const handleStateChange = async (code: string) => {
    playTapTick(settings.soundHapticsEnabled);
    triggerHaptic(8);
    setSelectedState(code);
    setShardError(null);

    if (!code) return;
    if (isStateShardLoaded(code)) {
      refreshCachedShards();
      return;
    }

    setLoadingShardCode(code);
    try {
      await loadStateShard(code);
      refreshCachedShards();
    } catch {
      setShardError(
        isHi
          ? 'इस राज्य के गाँवों की सूची अभी लोड नहीं हो सकी। आप मुख्य शहरों में खोज सकते हैं।'
          : 'Could not load town list for this state offline. Core cities remain searchable.'
      );
    } finally {
      setLoadingShardCode(null);
    }
  };

  const handlePickLocation = (loc: LocationEntry) => {
    playTapTick(settings.soundHapticsEnabled);
    triggerHaptic(10);
    setLocation(loc);
    onLocationSelected?.(loc);
    onClose();
  };

  const handleDetectGps = async () => {
    playTapTick(settings.soundHapticsEnabled);
    triggerHaptic(12);
    setGpsError(null);
    setGpsDraft(null);
    setGpsLoading(true);

    try {
      const pos = await getCurrentGpsPosition(12000);
      const nearestResult = await findNearestLocation(pos.lat, pos.lon);
      if (!nearestResult) {
        setGpsError(dict.locationPicker.gpsError);
        return;
      }
      setGpsDraft({
        lat: pos.lat,
        lon: pos.lon,
        accuracy: pos.accuracy,
        nearest: nearestResult.location,
        distanceKm: nearestResult.distanceKm,
        customName: nearestResult.location.name,
      });
    } catch (err) {
      setGpsError(err instanceof Error ? err.message : dict.locationPicker.gpsError);
    } finally {
      setGpsLoading(false);
    }
  };

  const handleSaveGpsPin = async () => {
    if (!gpsDraft) return;
    const trimmed = gpsDraft.customName.trim() || gpsDraft.nearest.name;
    const tzOffsetMin =
      gpsDraft.nearest.tzOffsetMin ?? -new Date().getTimezoneOffset();
    const ianaTz =
      gpsDraft.nearest.ianaTz ||
      Intl.DateTimeFormat().resolvedOptions().timeZone ||
      'Asia/Kolkata';

    const customLoc: LocationEntry = {
      id: `gps-${Date.now()}`,
      name: trimmed,
      district: gpsDraft.nearest.district || gpsDraft.nearest.name,
      state: gpsDraft.nearest.state,
      stateCode: gpsDraft.nearest.stateCode,
      country: gpsDraft.nearest.country || 'IN',
      lat: Math.round(gpsDraft.lat * 10000) / 10000,
      lon: Math.round(gpsDraft.lon * 10000) / 10000,
      tzOffsetMin,
      ianaTz,
      isCustom: true,
    };

    try {
      await putCustomLocation(customLoc);
      setCustomLocations((prev) => [customLoc, ...prev.filter((p) => p.id !== customLoc.id)]);
    } catch {
      // Still allow selecting even if storage write failed
    }
    setGpsDraft(null);
    handlePickLocation(customLoc);
  };

  const handleDeleteCustom = async (id: string) => {
    playTapTick(settings.soundHapticsEnabled);
    triggerHaptic(8);
    try {
      await deleteCustomLocation(id);
      setCustomLocations((prev) => prev.filter((item) => item.id !== id));
    } catch {
      // Ignore silently
    }
  };

  const handleSaveManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setManualError(null);

    const name = manualName.trim();
    const lat = parseFloat(manualLat);
    const lon = parseFloat(manualLon);

    if (!name) {
      setManualError(isHi ? 'कृपया स्थान का नाम लिखें।' : 'Please enter a location name.');
      return;
    }
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      setManualError(
        isHi ? 'अक्षांश -90 से 90 के बीच होना चाहिए।' : 'Latitude must be between -90 and 90.'
      );
      return;
    }
    if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
      setManualError(
        isHi ? 'देशांतर -180 से 180 के बीच होना चाहिए।' : 'Longitude must be between -180 and 180.'
      );
      return;
    }

    const customLoc: LocationEntry = {
      id: `manual-${Date.now()}`,
      name,
      country: manualTzOffset === 330 ? 'IN' : undefined,
      lat: Math.round(lat * 10000) / 10000,
      lon: Math.round(lon * 10000) / 10000,
      tzOffsetMin: manualTzOffset,
      ianaTz: manualIanaTz || 'Asia/Kolkata',
      isCustom: true,
    };

    try {
      await putCustomLocation(customLoc);
      setCustomLocations((prev) => [customLoc, ...prev]);
    } catch {
      // Allow selecting anyway
    }
    setManualName('');
    setManualLat('');
    setManualLon('');
    setManualOpen(false);
    handlePickLocation(customLoc);
  };

  const isSelected = (loc: LocationEntry) => {
    const cur = settings.location;
    if (loc.id && cur.id === loc.id) return true;
    return (
      loc.name.toLowerCase() === cur.name.toLowerCase() &&
      Math.abs(loc.lat - cur.lat) < 0.01 &&
      Math.abs(loc.lon - cur.lon) < 0.01
    );
  };

  const hasActiveSearch = query.trim().length > 0;

  return (
    <SafeAreaBottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={dict.locationPicker.title}
      subtitle={`${dict.locationPicker.currentLocation}: ${settings.location.name} (${formatCoordinates(settings.location.lat, settings.location.lon)})`}
      maxWidthClass="md:max-w-xl"
      topAlignedOnMobile
    >
      <div className="space-y-4">
        {/* Search Input */}
        <div className="relative">
          <Search
            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--ink-muted)' }}
          />
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={dict.locationPicker.searchPlaceholder}
            aria-label={dict.locationPicker.searchPlaceholder}
            enterKeyHint="search"
            className="w-full rounded-xl pl-10 pr-10 py-2.5 text-sm border outline-none transition-colors"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--ink)',
            }}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={dict.app.clear}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full border-0 bg-transparent cursor-pointer"
              style={{ color: 'var(--ink-muted)', minHeight: 'auto' }}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* While typing, keep GPS/state controls hidden so results sit right under the search bar above the mobile keyboard */}
        {!hasActiveSearch && (
        <>
        {/* Tier 3: Exact GPS Button */}
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={handleDetectGps}
            disabled={gpsLoading}
            className="w-full flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold border transition-opacity cursor-pointer disabled:opacity-60"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent)',
              color: 'var(--accent)',
            }}
          >
            {gpsLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{dict.locationPicker.gpsDetecting}</span>
              </>
            ) : (
              <>
                <Navigation className="w-4 h-4" />
                <span>{isHi ? 'मेरी सटीक GPS लोकेशन लें' : 'Use My Exact GPS Location'}</span>
              </>
            )}
          </button>

          {gpsError && (
            <p
              className="m-0 text-xs px-3 py-2 rounded-lg border"
              style={{
                backgroundColor: 'var(--caution-soft)',
                borderColor: 'var(--caution)',
                color: 'var(--caution)',
              }}
            >
              {gpsError}
            </p>
          )}

          {/* GPS Pin Rename & Save Card */}
          {gpsDraft && (
            <div
              className="rounded-xl p-3.5 border space-y-2.5"
              style={{
                backgroundColor: 'var(--auspicious-soft)',
                borderColor: 'var(--auspicious)',
              }}
            >
              <div className="flex items-start gap-2.5">
                <Compass
                  className="w-4 h-4 mt-0.5 shrink-0"
                  style={{ color: 'var(--auspicious)' }}
                />
                <div className="min-w-0 flex-1 text-xs">
                  <div className="font-semibold" style={{ color: 'var(--ink)' }}>
                    {isHi ? 'निकटतम स्थान:' : 'Nearest town:'}{' '}
                    {gpsDraft.nearest.name}
                    {gpsDraft.nearest.state ? `, ${gpsDraft.nearest.state}` : ''} (
                    {gpsDraft.distanceKm} km)
                  </div>
                  <div className="mt-0.5 tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
                    {formatCoordinates(gpsDraft.lat, gpsDraft.lon)}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="gps-custom-name"
                  className="block text-xs font-medium"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  {isHi
                    ? 'अपने गाँव/ढाणी या स्थान का नाम रखें'
                    : 'Rename pin to your village / locality'}
                </label>
                <div className="flex gap-2">
                  <input
                    id="gps-custom-name"
                    type="text"
                    value={gpsDraft.customName}
                    onChange={(e) =>
                      setGpsDraft((prev) => (prev ? { ...prev, customName: e.target.value } : null))
                    }
                    className="flex-1 min-w-0 rounded-lg px-3 py-2 text-sm border outline-none"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--border)',
                      color: 'var(--ink)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleSaveGpsPin}
                    className="rounded-lg px-3.5 py-2 text-sm font-semibold border-0 cursor-pointer shrink-0"
                    style={{
                      backgroundColor: 'var(--auspicious)',
                      color: '#FFFFFF',
                    }}
                  >
                    {dict.app.save}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Tier 2: State / UT Shard Selector (All 36) */}
        <div
          className="rounded-xl p-3 border space-y-2"
          style={{
            backgroundColor: 'var(--surface-muted)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="state-shard-select"
              className="text-xs font-semibold flex items-center gap-1.5"
              style={{ color: 'var(--ink-secondary)' }}
            >
              <Globe className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              <span>
                {isHi
                  ? 'राज्य / केंद्रशासित प्रदेश (गाँव व कस्बे)'
                  : 'State / UT Shard (Towns & Villages)'}
              </span>
            </label>

            {selectedState && cachedShards[selectedState] && (
              <span
                className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: 'var(--auspicious-soft)',
                  color: 'var(--auspicious)',
                }}
              >
                <WifiOff className="w-3 h-3" />
                {isHi ? 'ऑफ़लाइन सहेजा' : 'Cached offline'}
              </span>
            )}
            {loadingShardCode && (
              <span
                className="inline-flex items-center gap-1 text-[11px] font-medium"
                style={{ color: 'var(--accent)' }}
              >
                <Loader2 className="w-3 h-3 animate-spin" />
                {dict.locationPicker.loadingShard}
              </span>
            )}
          </div>

          <select
            id="state-shard-select"
            value={selectedState}
            onChange={(e) => handleStateChange(e.target.value)}
            className="w-full rounded-lg px-3 py-2 text-sm border outline-none cursor-pointer"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--ink)',
            }}
          >
            <option value="">
              {isHi ? 'सभी प्रमुख शहर व NRI केंद्र (4,200+)' : 'All Core Cities & Global NRI (4,200+)'}
            </option>
            {INDIAN_STATES_AND_UTS.map((state) => (
              <option key={state.code} value={state.code}>
                {isHi ? `${state.nameHi} (${state.nameEn})` : state.nameEn}
                {cachedShards[state.code] ? ' ✓' : ''}
              </option>
            ))}
          </select>

          {shardError && (
            <p className="m-0 text-xs" style={{ color: 'var(--caution)' }}>
              {shardError}
            </p>
          )}
        </div>
        </>
        )}

        {/* Saved Custom GPS / Manual Locations */}
        {customLocations.length > 0 && !query.trim() && !selectedState && (
          <div className="space-y-2">
            <h3
              className="m-0 text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--ink-muted)' }}
            >
              {dict.locationPicker.savedCustom}
            </h3>
            <div className="space-y-1.5">
              {customLocations.map((loc) => {
                const active = isSelected(loc);
                return (
                  <div
                    key={loc.id}
                    className="flex items-center gap-2 rounded-xl border px-3 py-2"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                      borderColor: active ? 'var(--accent)' : 'var(--border)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => handlePickLocation(loc)}
                      className="flex-1 min-w-0 flex items-center gap-2.5 text-left border-0 bg-transparent p-0 cursor-pointer"
                      style={{ color: 'var(--ink)', minHeight: 'auto' }}
                    >
                      <MapPin
                        className="w-4 h-4 shrink-0"
                        style={{ color: active ? 'var(--accent)' : 'var(--auspicious)' }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold truncate">{loc.name}</div>
                        <div
                          className="text-xs truncate tabular-nums"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          {formatCoordinates(loc.lat, loc.lon)}
                          {loc.state ? ` • ${loc.state}` : ''}
                        </div>
                      </div>
                      {active && (
                        <Check className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteCustom(loc.id)}
                      aria-label={`${dict.app.delete} ${loc.name}`}
                      className="p-1.5 rounded-lg border-0 bg-transparent cursor-pointer shrink-0"
                      style={{ color: 'var(--caution)', minHeight: 'auto' }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Search / Browse Results */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3
              className="m-0 text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--ink-muted)' }}
            >
              {query.trim()
                ? dict.locationPicker.allResults
                : selectedState
                  ? INDIAN_STATES_AND_UTS.find((s) => s.code === selectedState)?.[
                      isHi ? 'nameHi' : 'nameEn'
                    ] || dict.locationPicker.allResults
                  : dict.locationPicker.popularCities}
            </h3>
            {isSearching && (
              <Loader2
                className="w-3.5 h-3.5 animate-spin"
                style={{ color: 'var(--ink-muted)' }}
              />
            )}
          </div>

          {!isSearching && results.length === 0 ? (
            <div
              className="rounded-xl p-4 text-center text-xs border"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--ink-muted)',
              }}
            >
              {dict.locationPicker.noCitiesFound}
            </div>
          ) : (
            <ul className="m-0 p-0 list-none space-y-1.5 max-h-[38vh] overflow-y-auto pr-0.5">
              {results.map((loc) => {
                const active = isSelected(loc);
                const subParts: string[] = [];
                if (loc.district && loc.district.toLowerCase() !== loc.name.toLowerCase()) {
                  subParts.push(loc.district);
                }
                if (loc.state) subParts.push(loc.state);
                if (loc.country && loc.country !== 'IN') subParts.push(loc.country);

                return (
                  <li key={loc.id}>
                    <button
                      type="button"
                      onClick={() => handlePickLocation(loc)}
                      className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left border transition-colors cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                        borderColor: active ? 'var(--accent)' : 'var(--border)',
                        color: 'var(--ink)',
                      }}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-semibold truncate">{loc.name}</span>
                          {loc.nameHi && (
                            <span
                              className="text-xs font-medium"
                              style={{ color: 'var(--ink-secondary)' }}
                            >
                              {loc.nameHi}
                            </span>
                          )}
                        </div>
                        <div
                          className="text-xs mt-0.5 flex items-center gap-1.5 flex-wrap"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          {subParts.length > 0 && (
                            <span className="truncate">{subParts.join(', ')}</span>
                          )}
                          <span className="tabular-nums shrink-0">
                            • {formatCoordinates(loc.lat, loc.lon)}
                          </span>
                        </div>
                      </div>

                      {active ? (
                        <Check
                          className="w-4 h-4 shrink-0"
                          style={{ color: 'var(--accent)' }}
                        />
                      ) : (
                        <MapPin
                          className="w-4 h-4 shrink-0 opacity-45"
                          style={{ color: 'var(--ink-muted)' }}
                        />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Collapsible Manual Coordinates Form */}
        <div
          className="rounded-xl border overflow-hidden"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-muted)' }}
        >
          <button
            type="button"
            onClick={() => setManualOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm font-semibold border-0 bg-transparent cursor-pointer"
            style={{ color: 'var(--ink-secondary)' }}
            aria-expanded={manualOpen}
          >
            <span className="inline-flex items-center gap-2">
              <Plus className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              {isHi ? 'मैन्युअल निर्देशांक जोड़ें (Latitude/Longitude)' : 'Manual Coordinates'}
            </span>
            {manualOpen ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>

          {manualOpen && (
            <form
              onSubmit={handleSaveManual}
              className="px-3.5 pb-3.5 pt-2 border-t space-y-2.5"
              style={{ borderColor: 'var(--border)' }}
            >
              <div>
                <label
                  htmlFor="manual-loc-name"
                  className="block text-xs font-medium mb-1"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  {dict.locationPicker.nameLabel}
                </label>
                <input
                  id="manual-loc-name"
                  type="text"
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder={isHi ? 'जैसे: मेरा गाँव' : 'e.g. Ancestral Village'}
                  className="w-full rounded-lg px-3 py-2 text-sm border outline-none"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--ink)',
                  }}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="manual-loc-lat"
                    className="block text-xs font-medium mb-1"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {dict.locationPicker.latLabel}
                  </label>
                  <input
                    id="manual-loc-lat"
                    type="number"
                    step="0.0001"
                    value={manualLat}
                    onChange={(e) => setManualLat(e.target.value)}
                    placeholder="25.3176"
                    className="w-full rounded-lg px-3 py-2 text-sm border outline-none tabular-nums"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--border)',
                      color: 'var(--ink)',
                    }}
                  />
                </div>
                <div>
                  <label
                    htmlFor="manual-loc-lon"
                    className="block text-xs font-medium mb-1"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {dict.locationPicker.lonLabel}
                  </label>
                  <input
                    id="manual-loc-lon"
                    type="number"
                    step="0.0001"
                    value={manualLon}
                    onChange={(e) => setManualLon(e.target.value)}
                    placeholder="82.9739"
                    className="w-full rounded-lg px-3 py-2 text-sm border outline-none tabular-nums"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--border)',
                      color: 'var(--ink)',
                    }}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="manual-loc-tz"
                  className="block text-xs font-medium mb-1"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  {dict.locationPicker.tzLabel}
                </label>
                <select
                  id="manual-loc-tz"
                  value={manualIanaTz}
                  onChange={(e) => {
                    const match = COMMON_TIMEZONES.find((t) => t.iana === e.target.value);
                    if (match) {
                      setManualTzOffset(match.offset);
                      setManualIanaTz(match.iana);
                    }
                  }}
                  className="w-full rounded-lg px-3 py-2 text-sm border outline-none cursor-pointer"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--ink)',
                  }}
                >
                  {COMMON_TIMEZONES.map((tz) => (
                    <option key={tz.iana} value={tz.iana}>
                      {tz.label}
                    </option>
                  ))}
                </select>
              </div>

              {manualError && (
                <p className="m-0 text-xs" style={{ color: 'var(--caution)' }}>
                  {manualError}
                </p>
              )}

              <button
                type="submit"
                className="w-full rounded-lg px-4 py-2 text-sm font-semibold border-0 cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: '#FFFFFF',
                }}
              >
                {dict.locationPicker.addCustom}
              </button>
            </form>
          )}
        </div>
      </div>
    </SafeAreaBottomSheet>
  );
}
