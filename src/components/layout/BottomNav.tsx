import { CalendarDays, Heart, Search, SunMedium } from 'lucide-react';
import { getDict } from '../../data/i18n';
import { useSettings } from '../../store/useSettingsStore';
import type { AppTab } from '../../types';
import { playTapTick, triggerHaptic } from '../../utils/soundHaptics';

export interface BottomNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
}

const NAV_ITEMS: Array<{ id: AppTab; Icon: typeof CalendarDays }> = [
  { id: 'calendar', Icon: CalendarDays },
  { id: 'today', Icon: SunMedium },
  { id: 'finder', Icon: Search },
  { id: 'personal', Icon: Heart },
];

export function BottomNav({ activeTab, onSelectTab }: BottomNavProps) {
  const { settings } = useSettings();
  const dict = getDict(settings.lang);

  const handleSelect = (tab: AppTab) => {
    if (tab !== activeTab) {
      playTapTick(settings.soundHapticsEnabled);
      triggerHaptic(8, settings.soundHapticsEnabled);
    }
    onSelectTab(tab);
  };

  return (
    <nav
      aria-label={settings.lang === 'hi' ? 'मुख्य नेविगेशन' : 'Primary navigation'}
      className="fixed inset-x-0 bottom-0 z-30 border-t px-safe backdrop-blur-md"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--surface) 94%, transparent)',
        borderColor: 'var(--border)',
        boxShadow: '0 -2px 12px rgba(0, 0, 0, 0.05)',
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
      }}
    >
      <div className="mx-auto grid max-w-lg grid-cols-4 gap-1 px-2 pt-1.5">
        {NAV_ITEMS.map(({ id, Icon }) => {
          const isActive = activeTab === id;
          const label = dict.tabs[id];
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSelect(id)}
              aria-current={isActive ? 'page' : undefined}
              className="group relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 transition-colors active:scale-[0.97]"
              style={{
                color: isActive ? 'var(--accent)' : 'var(--ink-muted)',
              }}
            >
              {/* Tactile active pill behind icon */}
              <span
                className="flex h-7 w-12 items-center justify-center rounded-full transition-colors"
                style={{
                  backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
                }}
              >
                <Icon
                  className="h-5 w-5 transition-transform"
                  strokeWidth={isActive ? 2.3 : 1.9}
                />
              </span>
              <span
                className={`text-[11px] leading-tight tracking-tight ${
                  isActive ? 'font-bold' : 'font-medium'
                }`}
              >
                {label}
              </span>
              {/* Subtle top active bar */}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 h-0.5 w-6 rounded-full"
                  style={{ backgroundColor: 'var(--accent)' }}
                />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
