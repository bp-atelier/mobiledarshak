import { Component, type ReactNode } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useSettings } from '../../store/useSettingsStore';

interface ErrorBoundaryState {
  hasError: boolean;
}

class SwErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Gracefully suppress SW registration errors in dev or test environments.
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function UpdateToastInner() {
  const { settings } = useSettings();
  const isHi = settings.lang === 'hi';

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError() {
      // Ignore registration issues silently when running without SW support.
    },
  });

  if (!needRefresh) return null;

  const message = isHi
    ? 'नया अपडेट तैयार है • रीफ़्रेश के लिए टैप करें'
    : 'New update ready • Tap to refresh';

  const handleRefresh = () => {
    void updateServiceWorker(true);
  };

  const handleDismiss = () => {
    setNeedRefresh(false);
  };

  return (
    <div
      className="fixed right-0 left-0 z-40 flex justify-center px-4 pointer-events-none"
      style={{ bottom: 'calc(76px + env(safe-area-inset-bottom, 0px))' }}
      role="status"
      aria-live="polite"
    >
      <div
        className="pointer-events-auto flex w-full max-w-sm items-center gap-2 rounded-2xl border p-1.5 pl-3"
        style={{
          backgroundColor: 'var(--surface-elevated)',
          borderColor: 'var(--accent)',
          color: 'var(--ink)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <button
          type="button"
          onClick={handleRefresh}
          className="flex min-h-[40px] flex-1 items-center gap-2.5 text-left text-xs font-semibold sm:text-sm"
          style={{ color: 'var(--ink)' }}
        >
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </span>
          <span className="leading-tight">{message}</span>
        </button>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label={isHi ? 'बंद करें' : 'Dismiss'}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors"
          style={{ color: 'var(--ink-muted)', backgroundColor: 'var(--surface-muted)' }}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

/**
 * Non-blocking PWA update notification toast backed by `virtual:pwa-register/react`.
 * Safely becomes a no-op if Service Workers are inactive in dev or test environments.
 */
export function UpdateToast() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  return (
    <SwErrorBoundary>
      <UpdateToastInner />
    </SwErrorBoundary>
  );
}
