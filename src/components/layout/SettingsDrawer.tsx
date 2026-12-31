import { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  Info,
  MapPin,
  Moon,
  Search,
  Sun,
  Volume2,
  X,
} from 'lucide-react';
import { INDIAN_STATES_AND_UTS } from '../../data/holidays';
import { getDict } from '../../data/i18n';
import { useSettings } from '../../store/useSettingsStore';
import { isStandaloneMode } from '../../utils/pwaInstall';
import { playTapTick, triggerHaptic } from '../../utils/soundHaptics';
import { JargonTooltip } from '../shared/JargonTooltip';

export interface SettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenLocationPicker?: () => void;
  onOpenInstallPrompt?: () => void;
  onOpenAbout?: () => void;
}

interface ToggleRowProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  tooltipKey?: string;
}

function ToggleRow({ label, description, checked, onChange, tooltipKey }: ToggleRowProps) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-medium leading-snug" style={{ color: 'var(--ink)' }}>
            {label}
          </span>
          {tooltipKey && <JargonTooltip termKey={tooltipKey} />}
        </div>
        {description && (
          <p className="mt-0.5 text-xs leading-snug" style={{ color: 'var(--ink-muted)' }}>
            {description}
          </p>
        )}
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className="relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors"
        style={{
          backgroundColor: checked ? 'var(--accent)' : 'var(--surface-muted)',
          borderColor: checked ? 'var(--accent)' : 'var(--border-strong)',
          minHeight: '28px',
        }}
      >
        <span
          className="inline-block h-5 w-5 rounded-full shadow-sm transition-transform"
          style={{
            backgroundColor: checked ? 'var(--surface)' : 'var(--ink-muted)',
            transform: checked ? 'translateX(24px)' : 'translateX(3px)',
          }}
        />
      </button>
    </div>
  );
}

interface SegmentedOption<T extends string | number> {
  value: T;
  label: string;
}

function SegmentedControl<T extends string | number>({
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: T;
  options: SegmentedOption<T>[];
  onChange: (next: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="grid gap-1 rounded-xl border p-1"
      style={{
        gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`,
        backgroundColor: 'var(--surface-muted)',
        borderColor: 'var(--border)',
      }}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={active}
            className="min-h-[38px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-all"
            style={{
              backgroundColor: active ? 'var(--surface-elevated)' : 'transparent',
              color: active ? 'var(--accent)' : 'var(--ink-secondary)',
              boxShadow: active ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
            }}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function SettingsDrawer({
  isOpen,
  onClose,
  onOpenLocationPicker,
  onOpenInstallPrompt,
  onOpenAbout,
}: SettingsDrawerProps) {
  const { settings, updateSettings, toggleState } = useSettings();
  const [statesExpanded, setStatesExpanded] = useState(false);
  const [stateQuery, setStateQuery] = useState('');

  const dict = getDict(settings.lang);
  const isHi = settings.lang === 'hi';
  const standalone = isStandaloneMode();

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, onClose]);

  const filteredStates = useMemo(() => {
    const q = stateQuery.trim().toLowerCase();
    if (!q) return INDIAN_STATES_AND_UTS;
    return INDIAN_STATES_AND_UTS.filter(
      (st) =>
        st.nameEn.toLowerCase().includes(q) ||
        st.nameHi.toLowerCase().includes(q) ||
        st.shortCode.toLowerCase().includes(q),
    );
  }, [stateQuery]);

  if (!isOpen) return null;

  const feedback = () => {
    playTapTick(settings.soundHapticsEnabled);
    triggerHaptic(8, settings.soundHapticsEnabled);
  };

  const patch = (next: Parameters<typeof updateSettings>[0]) => {
    feedback();
    updateSettings(next);
  };

  const cityName =
    isHi && settings.location.nameHi ? settings.location.nameHi : settings.location.name;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-stretch sm:justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-drawer-title"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label={dict.app.close}
        onClick={onClose}
        className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
      />

      {/* Drawer / Sheet */}
      <div
        className="relative flex max-h-[90dvh] w-full max-w-md flex-col rounded-t-3xl border border-b-0 sm:h-[100dvh] sm:max-h-none sm:rounded-none sm:border-y-0 sm:border-l sm:border-r-0"
        style={{
          backgroundColor: 'var(--bg)',
          borderColor: 'var(--border)',
          color: 'var(--ink)',
          boxShadow: 'var(--shadow-sheet)',
        }}
      >
        {/* Header */}
        <div
          className="flex shrink-0 items-center justify-between border-b px-5 py-4"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
            paddingTop: 'max(1rem, env(safe-area-inset-top))',
          }}
        >
          <h2 id="settings-drawer-title" className="text-lg font-bold">
            {dict.settings.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={dict.app.close}
            className="flex h-9 w-9 items-center justify-center rounded-full"
            style={{ backgroundColor: 'var(--surface-muted)', color: 'var(--ink-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div
          className="flex-1 space-y-4 overflow-y-auto px-4 py-4"
          style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}
        >
          {/* Appearance & Language */}
          <section
            className="rounded-2xl border p-4"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <h3
              className="mb-3 text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--ink-muted)' }}
            >
              {dict.settings.appearance}
            </h3>

            {/* Theme */}
            <div className="mb-3">
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                {settings.theme === 'dark' ? (
                  <Moon className="h-3.5 w-3.5" />
                ) : (
                  <Sun className="h-3.5 w-3.5" />
                )}
                <span>{dict.settings.theme}</span>
              </div>
              <SegmentedControl
                ariaLabel={dict.settings.theme}
                value={settings.theme}
                onChange={(theme) => patch({ theme })}
                options={[
                  { value: 'light', label: isHi ? 'काग़ज़ (हल्की)' : 'Paper & Ink' },
                  { value: 'dark', label: isHi ? 'जंतर-मंतर (गहरी)' : 'Jantar Mantar' },
                ]}
              />
            </div>

            {/* Language */}
            <div className="mb-3 grid grid-cols-2 gap-3">
              <div>
                <div className="mb-1.5 text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                  {dict.settings.language}
                </div>
                <SegmentedControl
                  ariaLabel={dict.settings.language}
                  value={settings.lang}
                  onChange={(lang) => patch({ lang })}
                  options={[
                    { value: 'en', label: 'EN' },
                    { value: 'hi', label: 'हिन्दी' },
                  ]}
                />
              </div>

              <div>
                <div className="mb-1.5 text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                  {dict.settings.numerals}
                </div>
                <SegmentedControl
                  ariaLabel={dict.settings.numerals}
                  value={settings.numerals}
                  onChange={(numerals) => patch({ numerals })}
                  options={[
                    { value: 'latin', label: '123' },
                    { value: 'devanagari', label: '१२३' },
                  ]}
                />
              </div>
            </div>

            <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
              <ToggleRow
                label={isHi ? 'बड़ा अक्षर (वरिष्ठ मोड)' : 'Elder Mode (Large Print)'}
                description={dict.settings.elderModeDesc}
                checked={settings.elderMode}
                onChange={(elderMode) => patch({ elderMode })}
              />
              <ToggleRow
                label={dict.settings.startOnToday}
                description={dict.settings.startOnTodayDesc}
                checked={settings.startOnToday}
                onChange={(startOnToday) => patch({ startOnToday })}
              />
            </div>
          </section>

          {/* Location Quick Row */}
          {onOpenLocationPicker && (
            <button
              type="button"
              onClick={() => {
                feedback();
                onClose();
                onOpenLocationPicker();
              }}
              className="flex w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-colors"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  <MapPin className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
                    {dict.settings.location}
                  </div>
                  <div className="truncate text-sm font-bold">{cityName}</div>
                </div>
              </div>
              <span className="shrink-0 text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                {dict.settings.changeLocation}
              </span>
            </button>
          )}

          {/* Calendar & Panchang */}
          <section
            className="space-y-3 rounded-2xl border p-4"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <h3
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--ink-muted)' }}
            >
              {dict.settings.calendarPrefs}
            </h3>

            {/* Lunar System */}
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                <span>{dict.settings.lunarSystem}</span>
                <JargonTooltip termKey={settings.lunarSystem} />
              </div>
              <SegmentedControl
                ariaLabel={dict.settings.lunarSystem}
                value={settings.lunarSystem}
                onChange={(lunarSystem) => patch({ lunarSystem })}
                options={[
                  { value: 'purnimanta', label: isHi ? 'पूर्णिमांत' : 'Purnimanta' },
                  { value: 'amanta', label: isHi ? 'अमांत' : 'Amanta' },
                ]}
              />
            </div>

            {/* Week Start */}
            <div>
              <div className="mb-1.5 text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                {dict.settings.weekStart}
              </div>
              <SegmentedControl
                ariaLabel={dict.settings.weekStart}
                value={settings.weekStart}
                onChange={(weekStart) => patch({ weekStart })}
                options={[
                  { value: 0, label: isHi ? 'रवि–शनि' : 'Sun–Sat' },
                  { value: 1, label: isHi ? 'सोम–रवि' : 'Mon–Sun' },
                ]}
              />
            </div>

            {/* Hijri Offset */}
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                <span>{dict.settings.hijriOffset}</span>
                <JargonTooltip termKey="hijri" />
              </div>
              <SegmentedControl
                ariaLabel={dict.settings.hijriOffset}
                value={settings.hijriOffset}
                onChange={(hijriOffset) => patch({ hijriOffset })}
                options={[
                  { value: -1, label: isHi ? '−1 दिन' : '−1 day' },
                  { value: 0, label: isHi ? '0 (मानक)' : '0 (Auto)' },
                  { value: 1, label: isHi ? '+1 दिन' : '+1 day' },
                ]}
              />
              <p className="mt-1 text-[11px] leading-snug" style={{ color: 'var(--ink-muted)' }}>
                {dict.settings.hijriOffsetDesc}
              </p>
            </div>
          </section>

          {/* Holiday Layers */}
          <section
            className="rounded-2xl border p-4"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <h3
              className="mb-1 text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--ink-muted)' }}
            >
              {dict.settings.holidayLayers}
            </h3>

            <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
              <ToggleRow
                label={dict.settings.layerNational}
                checked={settings.holidayLayers.national}
                onChange={(national) =>
                  patch({ holidayLayers: { ...settings.holidayLayers, national } })
                }
              />
              <ToggleRow
                label={dict.settings.layerPanIndia}
                checked={settings.holidayLayers.panIndiaFestivals}
                onChange={(panIndiaFestivals) =>
                  patch({ holidayLayers: { ...settings.holidayLayers, panIndiaFestivals } })
                }
              />
              <ToggleRow
                label={isHi ? 'RBI बैंक अवकाश' : 'RBI Bank Holidays'}
                checked={settings.holidayLayers.bank}
                onChange={(bank) => patch({ holidayLayers: { ...settings.holidayLayers, bank } })}
              />
              <ToggleRow
                label={dict.settings.layerInternational}
                checked={settings.holidayLayers.international}
                onChange={(international) =>
                  patch({ holidayLayers: { ...settings.holidayLayers, international } })
                }
              />
            </div>

            {/* Collapsible 28 States + 8 UTs selector */}
            <div className="mt-3 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
              <button
                type="button"
                onClick={() => {
                  feedback();
                  setStatesExpanded((prev) => !prev);
                }}
                aria-expanded={statesExpanded}
                className="flex w-full items-center justify-between gap-2 text-left"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">{dict.settings.enabledStates}</span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--accent)',
                      }}
                    >
                      {settings.enabledStates.length}/36
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
                    {dict.settings.enabledStatesDesc}
                  </p>
                </div>
                {statesExpanded ? (
                  <ChevronUp className="h-4 w-4 shrink-0" style={{ color: 'var(--ink-muted)' }} />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0" style={{ color: 'var(--ink-muted)' }} />
                )}
              </button>

              {statesExpanded && (
                <div className="mt-3 space-y-2.5">
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
                      style={{ color: 'var(--ink-muted)' }}
                    />
                    <input
                      type="text"
                      value={stateQuery}
                      onChange={(e) => setStateQuery(e.target.value)}
                      placeholder={
                        isHi ? 'राज्य या UT खोजें…' : 'Search state or UT…'
                      }
                      className="min-h-[40px] w-full rounded-xl border py-1.5 pr-3 pl-9 text-sm outline-none"
                      style={{
                        backgroundColor: 'var(--bg)',
                        borderColor: 'var(--border)',
                        color: 'var(--ink)',
                      }}
                    />
                  </div>

                  {settings.enabledStates.length > 0 && (
                    <button
                      type="button"
                      onClick={() => patch({ enabledStates: [] })}
                      className="text-xs font-semibold"
                      style={{ color: 'var(--accent)' }}
                    >
                      {isHi ? 'सभी चयन हटाएँ' : 'Clear selected states'}
                    </button>
                  )}

                  <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
                    {filteredStates.map((st) => {
                      const selected = settings.enabledStates.includes(st.code);
                      return (
                        <button
                          key={st.code}
                          type="button"
                          onClick={() => {
                            feedback();
                            toggleState(st.code);
                          }}
                          aria-pressed={selected}
                          className="flex min-h-[38px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-left text-xs font-medium transition-colors"
                          style={{
                            backgroundColor: selected ? 'var(--accent-soft)' : 'var(--bg)',
                            borderColor: selected ? 'var(--accent)' : 'var(--border)',
                            color: selected ? 'var(--accent)' : 'var(--ink)',
                          }}
                        >
                          <span className="truncate">
                            {isHi ? st.nameHi : st.nameEn}
                          </span>
                          <span
                            className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase"
                            style={{
                              backgroundColor: 'var(--surface-muted)',
                              color: 'var(--ink-muted)',
                            }}
                          >
                            {st.type === 'ut' ? 'UT' : st.shortCode}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Optional Chandrashtama & Feedback */}
          <section
            className="rounded-2xl border p-4"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <h3
              className="mb-1 text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--ink-muted)' }}
            >
              {dict.settings.personalPrefs}
            </h3>

            <ToggleRow
              label={dict.settings.chandrashtamaToggle}
              description={
                isHi
                  ? 'केवल गोचर सूचक — कोई राशिफल नहीं।'
                  : 'Subtle transit indicator only — no horoscopes.'
              }
              checked={settings.chandrashtamaEnabled}
              onChange={(chandrashtamaEnabled) => patch({ chandrashtamaEnabled })}
              tooltipKey="chandrashtama"
            />

            {settings.chandrashtamaEnabled && (
              <div className="mt-2 pb-2">
                <label
                  htmlFor="moon-rashi-select"
                  className="mb-1.5 block text-xs font-medium"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  {dict.settings.userMoonRashi}
                </label>
                <select
                  id="moon-rashi-select"
                  value={settings.userMoonRashi === null ? '' : String(settings.userMoonRashi)}
                  onChange={(e) => {
                    const val = e.target.value;
                    patch({ userMoonRashi: val === '' ? null : Number(val) });
                  }}
                  className="min-h-[42px] w-full rounded-xl border px-3 text-sm"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--ink)',
                  }}
                >
                  <option value="">{dict.settings.notSelected}</option>
                  {dict.rashis.full.map((name, idx) => (
                    <option key={name} value={String(idx)}>
                      {isHi ? dict.rashis.english[idx] : `${name} (${dict.rashis.english[idx]})`}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="mt-1 border-t pt-1" style={{ borderColor: 'var(--border)' }}>
              <div className="flex items-center gap-1.5 pt-2">
                <Volume2 className="h-3.5 w-3.5" style={{ color: 'var(--ink-muted)' }} />
                <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                  {dict.settings.soundHaptics}
                </span>
              </div>
              <ToggleRow
                label={dict.settings.soundHaptics}
                description={dict.settings.soundHapticsDesc}
                checked={settings.soundHapticsEnabled}
                onChange={(soundHapticsEnabled) => updateSettings({ soundHapticsEnabled })}
              />
            </div>
          </section>

          {/* App Actions: Install & About */}
          <section className="space-y-2">
            {!standalone && onOpenInstallPrompt && (
              <button
                type="button"
                onClick={() => {
                  feedback();
                  onClose();
                  onOpenInstallPrompt();
                }}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold transition-opacity active:opacity-90"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--surface)',
                }}
              >
                <Download className="h-4 w-4" />
                <span>{dict.settings.installApp}</span>
              </button>
            )}

            {onOpenAbout && (
              <button
                type="button"
                onClick={() => {
                  feedback();
                  onClose();
                  onOpenAbout();
                }}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border px-4 text-sm font-semibold transition-colors"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                  color: 'var(--ink)',
                }}
              >
                <Info className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                <span>{isHi ? 'मोबाइलदर्शक के बारे में' : 'About Mobiledarshak'}</span>
              </button>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
