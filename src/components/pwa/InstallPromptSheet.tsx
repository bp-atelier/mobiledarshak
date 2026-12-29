import { useEffect, useState } from 'react';
import { Download, PlusSquare, Share, ShieldCheck, WifiOff, X, Zap } from 'lucide-react';
import { getDict } from '../../data/i18n';
import { useSettings } from '../../store/useSettingsStore';
import { isDismissedRecently, usePwaInstall } from '../../utils/pwaInstall';

export interface InstallPromptSheetProps {
  /** Force the sheet open (e.g., when triggered manually from Settings). */
  forceOpen?: boolean;
  /** Optional callback fired whenever the sheet closes. */
  onClose?: () => void;
}

export function InstallPromptSheet({ forceOpen = false, onClose }: InstallPromptSheetProps) {
  const { settings, updateSettings } = useSettings();
  const { isStandalone, isIos, canPromptNative, isDismissed, promptInstall, dismiss } =
    usePwaInstall();
  const [autoVisible, setAutoVisible] = useState(false);
  const [installing, setInstalling] = useState(false);

  const dict = getDict(settings.lang);
  const isHi = settings.lang === 'hi';

  const dismissedRecently = isDismissed || isDismissedRecently(settings.installPromptDismissedAt);
  const eligibleForAuto = !isStandalone && !dismissedRecently && (canPromptNative || isIos);

  useEffect(() => {
    if (!eligibleForAuto) {
      setAutoVisible(false);
      return;
    }

    // Never frustrate users immediately on their first visit — wait until at least
    // the 3rd visit and 60s of active browsing before gently suggesting installation.
    const VISIT_KEY = 'mobiledarshak_visit_count';
    let visits = 1;
    try {
      const prev = Number(localStorage.getItem(VISIT_KEY) || '0');
      visits = Number.isFinite(prev) ? prev : 0;
    } catch {
      visits = 0;
    }

    if (visits < 3) {
      return;
    }

    const timer = window.setTimeout(() => {
      setAutoVisible(true);
    }, 60_000);
    return () => {
      window.clearTimeout(timer);
    };
  }, [eligibleForAuto]);

  const isOpen = forceOpen || autoVisible;

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        handleDismiss();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  });

  if (!isOpen) return null;

  const handleDismiss = () => {
    if (!forceOpen) {
      const ts = dismiss();
      updateSettings({ installPromptDismissedAt: ts });
    }
    setAutoVisible(false);
    onClose?.();
  };

  const handleInstall = async () => {
    if (!canPromptNative) return;
    setInstalling(true);
    try {
      const outcome = await promptInstall();
      if (outcome === 'dismissed') {
        updateSettings({ installPromptDismissedAt: Date.now() });
      }
      setAutoVisible(false);
      onClose?.();
    } finally {
      setInstalling(false);
    }
  };

  const showIosGuide = isIos && !canPromptNative;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-prompt-title"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label={dict.app.close}
        onClick={handleDismiss}
        className="absolute inset-0 bg-black/45 backdrop-blur-[2px] transition-opacity"
      />

      {/* Bottom Sheet */}
      <div
        className="relative w-full max-w-md rounded-t-3xl border border-b-0 px-5 pt-3 pb-safe sm:rounded-3xl sm:border-b sm:pb-5"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
          color: 'var(--ink)',
          boxShadow: 'var(--shadow-sheet)',
        }}
      >
        {/* Drag handle */}
        <div className="mx-auto mb-3 h-1 w-10 rounded-full sm:hidden" style={{ backgroundColor: 'var(--border-strong)' }} />

        {/* Close button */}
        <button
          type="button"
          onClick={handleDismiss}
          aria-label={dict.app.close}
          className="absolute top-3.5 right-3.5 flex h-9 w-9 items-center justify-center rounded-full transition-colors"
          style={{
            backgroundColor: 'var(--surface-muted)',
            color: 'var(--ink-muted)',
          }}
        >
          <X className="h-4 w-4" />
        </button>

        <div className="pb-5">
          {/* App Header */}
          <div className="flex items-center gap-3.5 pr-9">
            <img
              src="./icons/icon-192.png"
              alt="Mobiledarshak"
              width={56}
              height={56}
              className="h-14 w-14 shrink-0 rounded-2xl border object-cover"
              style={{ borderColor: 'var(--border)' }}
            />
            <div>
              <h2 id="install-prompt-title" className="text-lg font-bold leading-snug">
                {dict.installPrompt.title}
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                {dict.installPrompt.subtitle}
              </p>
            </div>
          </div>

          {/* 3 Feature Badges */}
          <div className="mt-4 grid grid-cols-3 gap-2">
            <div
              className="flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-center"
              style={{ backgroundColor: 'var(--auspicious-soft)', borderColor: 'var(--border)' }}
            >
              <WifiOff className="h-4 w-4" style={{ color: 'var(--auspicious)' }} />
              <span className="text-[11px] font-semibold leading-tight" style={{ color: 'var(--ink)' }}>
                {isHi ? '100% ऑफ़लाइन' : '100% Offline'}
              </span>
            </div>
            <div
              className="flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-center"
              style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--border)' }}
            >
              <ShieldCheck className="h-4 w-4" style={{ color: 'var(--accent)' }} />
              <span className="text-[11px] font-semibold leading-tight" style={{ color: 'var(--ink)' }}>
                {isHi ? 'शून्य विज्ञापन' : 'Zero Ads'}
              </span>
            </div>
            <div
              className="flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-center"
              style={{ backgroundColor: 'var(--marigold-soft)', borderColor: 'var(--border)' }}
            >
              <Zap className="h-4 w-4" style={{ color: 'var(--marigold)' }} />
              <span className="text-[11px] font-semibold leading-tight" style={{ color: 'var(--ink)' }}>
                {isHi ? 'तुरंत शुरू' : 'Instant Launch'}
              </span>
            </div>
          </div>

          {/* iOS 2-step guide OR native Chromium CTA */}
          {showIosGuide ? (
            <div
              className="mt-4 rounded-2xl border p-3.5"
              style={{ backgroundColor: 'var(--surface-muted)', borderColor: 'var(--border)' }}
            >
              <div className="flex flex-wrap items-center gap-2 text-sm font-medium leading-relaxed">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--surface)' }}
                  >
                    1
                  </span>
                  <span>{isHi ? 'नीचे Share बटन दबाएँ' : 'Tap the Share button below'}</span>
                  <Share className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
                </span>
                <span style={{ color: 'var(--ink-muted)' }}>•</span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--surface)' }}
                  >
                    2
                  </span>
                  <span>
                    {isHi ? "'Add to Home Screen' चुनें" : "Tap 'Add to Home Screen'"}
                  </span>
                  <PlusSquare className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
                </span>
              </div>
            </div>
          ) : isStandalone ? (
            <div
              className="mt-4 rounded-xl border px-3.5 py-2.5 text-center text-sm font-medium"
              style={{
                backgroundColor: 'var(--auspicious-soft)',
                borderColor: 'var(--border)',
                color: 'var(--auspicious)',
              }}
            >
              {dict.installPrompt.alreadyInstalled}
            </div>
          ) : null}

          {/* Action Buttons */}
          <div className="mt-4 flex flex-col gap-2 sm:flex-row-reverse">
            {canPromptNative && (
              <button
                type="button"
                onClick={handleInstall}
                disabled={installing}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-opacity active:opacity-90 disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--surface)',
                }}
              >
                <Download className="h-4 w-4" />
                <span>{installing ? dict.app.loading : dict.installPrompt.installButton}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleDismiss}
              className="flex min-h-[44px] w-full items-center justify-center rounded-xl border px-4 text-sm font-medium transition-colors"
              style={{
                backgroundColor: 'transparent',
                borderColor: 'var(--border-strong)',
                color: 'var(--ink-secondary)',
              }}
            >
              {showIosGuide || !canPromptNative ? dict.app.done : dict.installPrompt.laterButton}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
