import { Component, Suspense, lazy, useCallback, useEffect, useMemo, useState, useTransition, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { BottomNav } from './components/layout/BottomNav';
import { SettingsDrawer } from './components/layout/SettingsDrawer';
import { TopBar } from './components/layout/TopBar';
import { InstallPromptSheet } from './components/pwa/InstallPromptSheet';
import { UpdateToast } from './components/pwa/UpdateToast';
import { AboutModal } from './components/shared/AboutModal';
import { CelestialModal } from './components/shared/CelestialModal';
import { LocationPickerModal } from './components/shared/LocationPickerModal';
import { ShareCardModal } from './components/shared/ShareCardModal';
import { getDayPanchang, getMonthPanchang } from './engine/panchangService';
import { CalendarTab } from './features/calendar/CalendarTab';
import { getSettingsSnapshot, useSettings } from './store/useSettingsStore';
import type { AppTab, DayPanchangSummary } from './types';

// Lazy-load secondary tabs so first load on low-end phones parses far less JS upfront.
const AajTab = lazy(() => import('./features/today/AajTab').then((m) => ({ default: m.AajTab })));
const KhojTab = lazy(() => import('./features/finder/KhojTab').then((m) => ({ default: m.KhojTab })));
const ApneDinTab = lazy(() =>
  import('./features/personal/ApneDinTab').then((m) => ({ default: m.ApneDinTab })),
);

function TabLoadingFallback({ isHi }: { isHi: boolean }) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-12 text-center" role="status" aria-live="polite">
      <div
        className="mx-auto h-1.5 w-40 overflow-hidden rounded-full"
        style={{ backgroundColor: 'var(--border)' }}
      >
        <div
          className="md-tab-progress h-full w-1/2 rounded-full"
          style={{ backgroundColor: 'var(--accent)' }}
        />
      </div>
      <p className="mt-3 text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
        {isHi ? 'खुल रहा है…' : 'Loading view…'}
      </p>
    </div>
  );
}

function getTodayIsoForOffset(tzOffsetMin: number): string {
  const shifted = new Date(Date.now() + tzOffsetMin * 60_000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

interface ShareCardState {
  summary: DayPanchangSummary;
  festivalNameEn?: string;
  festivalNameHi?: string;
}

interface TabErrorBoundaryProps {
  resetKey: string;
  lang: 'en' | 'hi';
  children: ReactNode;
}

interface TabErrorBoundaryState {
  hasError: boolean;
}

class TabErrorBoundary extends Component<TabErrorBoundaryProps, TabErrorBoundaryState> {
  state: TabErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): TabErrorBoundaryState {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: TabErrorBoundaryProps): void {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch(): void {
    // Error handled gracefully by fallback UI.
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    const isHi = this.props.lang === 'hi';
    return (
      <div className="mx-auto flex max-w-md flex-col items-center justify-center px-6 py-16 text-center">
        <span
          className="flex h-12 w-12 items-center justify-center rounded-full"
          style={{ backgroundColor: 'var(--caution-soft)', color: 'var(--caution)' }}
        >
          <AlertTriangle className="h-6 w-6" />
        </span>
        <h2 className="mt-4 text-base font-bold" style={{ color: 'var(--ink)' }}>
          {isHi ? 'इस दृश्य को लोड करने में समस्या हुई' : 'Unable to load this view'}
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
          {isHi
            ? 'आपका सहेजा गया डेटा सुरक्षित है। कृपया पुनः प्रयास करें।'
            : 'Your saved data is safe on this device. Please try again.'}
        </p>
        <button
          type="button"
          onClick={() => this.setState({ hasError: false })}
          className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-sm font-semibold"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--surface)' }}
        >
          <RotateCcw className="h-4 w-4" />
          <span>{isHi ? 'पुनः प्रयास करें' : 'Try again'}</span>
        </button>
      </div>
    );
  }
}

export default function App() {
  const { settings } = useSettings();
  const todayIso = useMemo(
    () => getTodayIsoForOffset(settings.location.tzOffsetMin),
    [settings.location.tzOffsetMin],
  );

  // State-based tab routing (100% static-host & subpath safe, zero pushState).
  const [activeTab, setActiveTab] = useState<AppTab>(() =>
    getSettingsSnapshot().startOnToday ? 'today' : 'calendar',
  );
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [refreshTick, setRefreshTick] = useState<number>(0);

  // Global overlays & sheets
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [locationPickerOpen, setLocationPickerOpen] = useState(false);
  const [celestialOpen, setCelestialOpen] = useState(false);
  const [installPromptOpen, setInstallPromptOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [shareState, setShareState] = useState<ShareCardState | null>(null);
  const [isPending, startTransition] = useTransition();

  const bumpRefresh = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  const handleSelectTab = useCallback((nextTab: AppTab) => {
    startTransition(() => {
      setActiveTab(nextTab);
    });
  }, []);

  const jumpToCalendarDate = useCallback((isoDate: string) => {
    startTransition(() => {
      setSelectedDate(isoDate);
      setActiveTab('calendar');
    });
  }, []);

  const handleOpenShareCard = useCallback(
    (summary: DayPanchangSummary, festivalNameEn?: string, festivalNameHi?: string) => {
      setShareState({ summary, festivalNameEn, festivalNameHi });
    },
    [],
  );

  // Preload secondary tab chunks + gently warm Panchang cache in idle time:
  // current year first, then previous year, then next year.
  useEffect(() => {
    let cancelled = false;
    const baseYear = Number(todayIso.slice(0, 4));
    const currentMonth = Number(todayIso.slice(5, 7));

    // Order months: current month's neighbors first, then rest of current year, prev year, next year.
    const queue: Array<{ year: number; month: number }> = [];
    for (let d = 1; d <= 12; d++) {
      const m = ((currentMonth - 1 + d) % 12) + 1;
      queue.push({ year: baseYear, month: m });
    }
    for (let m = 12; m >= 1; m--) {
      queue.push({ year: baseYear - 1, month: m });
    }
    for (let m = 1; m <= 12; m++) {
      queue.push({ year: baseYear + 1, month: m });
    }

    let timerId: number | null = null;
    let idleId: number | null = null;

    const scheduleNext = (fn: () => void, delayMs = 120) => {
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        const win = window as Window & {
          requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        };
        if (typeof win.requestIdleCallback === 'function') {
          idleId = win.requestIdleCallback(fn, { timeout: 1500 });
        } else {
          fn();
        }
      }, delayMs);
    };

    const runStep = () => {
      if (cancelled || queue.length === 0) return;
      const next = queue.shift()!;
      try {
        getMonthPanchang(next.year, next.month, settings.location, {
          lunarSystem: settings.lunarSystem,
          hijriOffset: settings.hijriOffset,
        });
      } catch {
        // Ignore background preload errors.
      }
      if (!cancelled && queue.length > 0) {
        scheduleNext(runStep, 180);
      }
    };

    // Prefetch KhojTab chunk early so switching to Khoj feels instant.
    scheduleNext(() => {
      if (cancelled) return;
      void import('./features/finder/KhojTab');
      void import('./features/today/AajTab');
      void import('./features/personal/ApneDinTab');
      scheduleNext(runStep, 400);
    }, 600);

    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
      const win = window as Window & { cancelIdleCallback?: (id: number) => void };
      if (idleId !== null && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleId);
      }
    };
  }, [todayIso, settings.location, settings.lunarSystem, settings.hijriOffset]);

  // Today's summary powers the live lunar icon in the persistent TopBar.
  const todaySummary = useMemo(() => {
    try {
      return getDayPanchang(todayIso, settings.location, {
        lunarSystem: settings.lunarSystem,
        hijriOffset: settings.hijriOffset,
      });
    } catch {
      return null;
    }
  }, [todayIso, settings.location, settings.lunarSystem, settings.hijriOffset]);

  const rawIllum = todaySummary?.moonIllumination;
  const moonIllumination =
    typeof rawIllum === 'number' && Number.isFinite(rawIllum)
      ? rawIllum <= 1
        ? Math.round(rawIllum * 100)
        : Math.round(rawIllum)
      : 52;
  const isWaxing = todaySummary ? todaySummary.paksha === 'shukla' : true;
  const moonLabel = todaySummary
    ? `${settings.lang === 'hi' ? todaySummary.tithi.nameHi : todaySummary.tithi.name} (${moonIllumination}%)`
    : undefined;

  return (
    <div
      className="flex min-h-[100dvh] flex-col"
      style={{
        backgroundColor: 'var(--bg)',
        color: 'var(--ink)',
      }}
    >
      {/* Persistent Top Header */}
      <TopBar
        onOpenLocationPicker={() => setLocationPickerOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenCelestial={() => setCelestialOpen(true)}
        moonIllumination={moonIllumination}
        isWaxing={isWaxing}
        moonLabel={moonLabel}
      />

      {/* Non-blocking thin progress bar during tab transitions */}
      {isPending && (
        <div
          className="fixed top-0 left-0 right-0 z-40 h-0.5 overflow-hidden pointer-events-none"
          style={{ backgroundColor: 'var(--border)' }}
        >
          <div
            className="md-tab-progress h-full w-1/2"
            style={{ backgroundColor: 'var(--accent)' }}
          />
        </div>
      )}

      {/* Responsive Main Shell */}
      <main
        className={`mx-auto w-full flex-1 px-safe ${
          activeTab === 'calendar' ? 'max-w-2xl lg:max-w-6xl' : 'max-w-2xl'
        }`}
        style={{
          paddingBottom: 'calc(76px + env(safe-area-inset-bottom, 0px))',
        }}
      >
        <TabErrorBoundary resetKey={`${activeTab}-${selectedDate}-${refreshTick}`} lang={settings.lang}>
          <Suspense fallback={<TabLoadingFallback isHi={settings.lang === 'hi'} />}>
            {activeTab === 'calendar' && (
              <CalendarTab
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                onOpenShareCard={handleOpenShareCard}
                onOpenLocationPicker={() => setLocationPickerOpen(true)}
                onDataChanged={bumpRefresh}
                refreshTick={refreshTick}
              />
            )}

            {activeTab === 'today' && (
              <AajTab
                onOpenShareCard={handleOpenShareCard}
                onSelectDate={jumpToCalendarDate}
                onOpenLocationPicker={() => setLocationPickerOpen(true)}
                refreshTick={refreshTick}
              />
            )}

            {activeTab === 'finder' && (
              <KhojTab onSelectDate={jumpToCalendarDate} onDataChanged={bumpRefresh} />
            )}

            {activeTab === 'personal' && (
              <ApneDinTab
                onSelectDate={jumpToCalendarDate}
                onDataChanged={bumpRefresh}
                refreshTick={refreshTick}
              />
            )}
          </Suspense>
        </TabErrorBoundary>
      </main>

      {/* Persistent 4-Tab Bottom Navigation */}
      <BottomNav activeTab={activeTab} onSelectTab={handleSelectTab} />

      {/* Global Drawers, Modals & PWA Overlays */}
      <SettingsDrawer
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onOpenLocationPicker={() => setLocationPickerOpen(true)}
        onOpenInstallPrompt={() => setInstallPromptOpen(true)}
        onOpenAbout={() => setAboutOpen(true)}
      />

      <LocationPickerModal
        isOpen={locationPickerOpen}
        onClose={() => setLocationPickerOpen(false)}
        onLocationSelected={bumpRefresh}
      />

      <CelestialModal
        isOpen={celestialOpen}
        onClose={() => setCelestialOpen(false)}
        summary={todaySummary}
        todayIso={todayIso}
      />

      {shareState && (
        <ShareCardModal
          isOpen={true}
          onClose={() => setShareState(null)}
          summary={shareState.summary}
          festivalNameEn={shareState.festivalNameEn}
          festivalNameHi={shareState.festivalNameHi}
        />
      )}

      <InstallPromptSheet
        forceOpen={installPromptOpen}
        onClose={() => setInstallPromptOpen(false)}
      />

      <AboutModal isOpen={aboutOpen} onClose={() => setAboutOpen(false)} />

      <UpdateToast />
    </div>
  );
}
