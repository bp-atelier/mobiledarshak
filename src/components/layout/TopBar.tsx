import { MapPin, Settings } from 'lucide-react';
import { useSettings } from '../../store/useSettingsStore';
import { playTapTick, triggerHaptic } from '../../utils/soundHaptics';
import { DynamicMoonSVG } from '../visuals/DynamicMoonSVG';

export interface TopBarProps {
  onOpenLocationPicker: () => void;
  onOpenSettings: () => void;
  onOpenCelestial: () => void;
  /** Moon illumination percentage (0..100) for the live lunar icon */
  moonIllumination?: number;
  /** True during Shukla Paksha (waxing), false during Krishna Paksha (waning) */
  isWaxing?: boolean;
  /** Optional subtitle/brand override */
  moonLabel?: string;
}

export function TopBar({
  onOpenLocationPicker,
  onOpenSettings,
  onOpenCelestial,
  moonIllumination = 52,
  isWaxing = true,
  moonLabel,
}: TopBarProps) {
  const { settings, toggleLang } = useSettings();
  const isHi = settings.lang === 'hi';

  const cityName =
    isHi && settings.location.nameHi ? settings.location.nameHi : settings.location.name;

  const handleLangToggle = () => {
    playTapTick(settings.soundHapticsEnabled);
    triggerHaptic(8, settings.soundHapticsEnabled);
    toggleLang();
  };

  const handleLocationClick = () => {
    playTapTick(settings.soundHapticsEnabled);
    triggerHaptic(6, settings.soundHapticsEnabled);
    onOpenLocationPicker();
  };

  const handleSettingsClick = () => {
    playTapTick(settings.soundHapticsEnabled);
    triggerHaptic(6, settings.soundHapticsEnabled);
    onOpenSettings();
  };

  return (
    <header
      className="sticky top-0 z-20 border-b px-safe backdrop-blur-md"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg) 92%, transparent)',
        borderColor: 'var(--border)',
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
      }}
    >
      <div className="mx-auto flex max-w-2xl lg:max-w-6xl items-center justify-between gap-2 px-3 pb-2.5 sm:px-4">
        {/* Left: Active Location Chip */}
        <button
          type="button"
          onClick={handleLocationClick}
          aria-label={isHi ? `स्थान बदलें: ${cityName}` : `Change location: ${cityName}`}
          className="flex min-h-[40px] max-w-[58%] items-center gap-1.5 rounded-full border px-3 py-1.5 text-left transition-colors active:scale-[0.98]"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
            color: 'var(--ink)',
            boxShadow: '0 1px 2px rgba(0, 0, 0, 0.04)',
          }}
        >
          <MapPin className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
          <span className="truncate text-sm font-semibold leading-tight">{cityName}</span>
        </button>

        {/* Right: Dynamic Moon + EN/HI Toggle + Settings Gear */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              playTapTick(settings.soundHapticsEnabled);
              triggerHaptic(6, settings.soundHapticsEnabled);
              onOpenCelestial();
            }}
            aria-label={isHi ? 'सूर्य व चंद्र आकाश दर्शन खोलें' : 'Open Sun & Moon Sky Watch'}
            className="flex h-9 w-9 items-center justify-center rounded-full border transition-transform active:scale-[0.95] cursor-pointer"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
            }}
            title={moonLabel ?? (isHi ? 'आकाश दर्शन: सूर्य व चंद्र' : 'Sky Watch: Sun & Moon')}
          >
            <DynamicMoonSVG
              illumination={moonIllumination}
              isWaxing={isWaxing}
              size={28}
              label={moonLabel}
            />
          </button>

          <button
            type="button"
            onClick={handleLangToggle}
            aria-label={isHi ? 'Switch language to English' : 'भाषा हिन्दी में बदलें'}
            className="flex min-h-[38px] min-w-[44px] items-center justify-center rounded-full border px-2.5 text-xs font-bold tracking-wide transition-colors active:scale-[0.97]"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--accent)',
            }}
          >
            {isHi ? 'EN' : 'हिं'}
          </button>

          <button
            type="button"
            onClick={handleSettingsClick}
            aria-label={isHi ? 'सेटिंग्स खोलें' : 'Open settings'}
            className="flex h-10 w-10 items-center justify-center rounded-full border transition-colors active:scale-[0.97]"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--ink-secondary)',
            }}
          >
            <Settings className="h-[18px] w-[18px]" />
          </button>
        </div>
      </div>
    </header>
  );
}
