/**
 * PWA installation detection, deferred beforeinstallprompt capture,
 * 14-day dismissal cooldown, and reactive React hook for Mobiledarshak.
 */

import { useSyncExternalStore } from 'react';
import { APP_CONFIG } from '../config/app.config';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms?: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

export interface PwaInstallSnapshot {
  isStandalone: boolean;
  isAlreadyInstalled: boolean;
  isIos: boolean;
  canPromptNative: boolean;
  isDismissed: boolean;
  dismissedAt: number | null;
}

const COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000;
const INSTALLED_STORAGE_KEY = 'mobiledarshak_pwa_installed';

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let listenerInitialized = false;
let relatedAppInstalled = false;
let cachedSnapshot: PwaInstallSnapshot | null = null;
const listeners = new Set<() => void>();

function readInstalledFlag(): boolean {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return false;
  try {
    return localStorage.getItem(INSTALLED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeInstalledFlag(): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(INSTALLED_STORAGE_KEY, '1');
  } catch {
    // Ignore storage errors.
  }
}

function readDismissedAt(): number | null {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return null;
  }
  try {
    const raw = localStorage.getItem(APP_CONFIG.storageKeys.installDismissed);
    if (!raw) return null;
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? num : null;
  } catch {
    return null;
  }
}

function writeDismissedAt(ts: number | null): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return;
  }
  try {
    if (ts === null) {
      localStorage.removeItem(APP_CONFIG.storageKeys.installDismissed);
    } else {
      localStorage.setItem(APP_CONFIG.storageKeys.installDismissed, String(ts));
    }
  } catch {
    // Ignore storage quota/access errors.
  }
}

/**
 * Returns true if the app is currently running as an installed standalone PWA.
 */
export function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const matchesStandalone =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches;
    const navStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
    return Boolean(matchesStandalone || navStandalone);
  } catch {
    return false;
  }
}

/**
 * Returns true on iOS/iPadOS Safari when NOT already running standalone.
 */
export function isIosSafari(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  if (isStandaloneMode()) return false;

  const ua = navigator.userAgent || '';
  const platform = navigator.platform || '';
  const maxTouchPoints = navigator.maxTouchPoints || 0;

  const isIosDevice =
    /iPhone|iPad|iPod/i.test(ua) || (platform === 'MacIntel' && maxTouchPoints > 1);
  if (!isIosDevice) return false;

  const isOtherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua);
  const isSafari = /Safari/i.test(ua);
  return isSafari && !isOtherBrowser;
}

/**
 * Checks whether the install prompt was dismissed within the cooldown window (default 14 days).
 */
export function isDismissedRecently(
  ts: number | null | undefined,
  cooldownDays = 14
): boolean {
  if (typeof ts !== 'number' || !Number.isFinite(ts) || ts <= 0) {
    return false;
  }
  const windowMs = cooldownDays === 14 ? COOLDOWN_MS : cooldownDays * 24 * 60 * 60 * 1000;
  return Date.now() - ts < windowMs;
}

function computeSnapshot(): PwaInstallSnapshot {
  const isStandalone = isStandaloneMode();
  const isAlreadyInstalled = isStandalone || relatedAppInstalled || readInstalledFlag();
  const isIos = isIosSafari();
  const dismissedAt = readDismissedAt();
  const isDismissed = isDismissedRecently(dismissedAt);
  const canPromptNative = !isStandalone && !isAlreadyInstalled && deferredPrompt !== null;

  return {
    isStandalone,
    isAlreadyInstalled,
    isIos,
    canPromptNative,
    isDismissed,
    dismissedAt,
  };
}

function emitChange(): void {
  cachedSnapshot = computeSnapshot();
  listeners.forEach((cb) => cb());
}

/**
 * Attaches `beforeinstallprompt`, `appinstalled`, and display-mode change listeners.
 * Safe to call multiple times — listeners attach only once.
 */
export function initPwaInstallListener(): void {
  if (listenerInitialized || typeof window === 'undefined') return;
  listenerInitialized = true;

  window.addEventListener('beforeinstallprompt', (event: Event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    emitChange();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    relatedAppInstalled = true;
    writeInstalledFlag();
    emitChange();
  });

  // Best-effort check for already-installed related web apps on Chromium browsers.
  try {
    const nav = navigator as Navigator & {
      getInstalledRelatedApps?: () => Promise<Array<{ platform?: string; url?: string }>>;
    };
    if (typeof nav.getInstalledRelatedApps === 'function') {
      nav
        .getInstalledRelatedApps()
        .then((apps) => {
          if (Array.isArray(apps) && apps.length > 0) {
            relatedAppInstalled = true;
            writeInstalledFlag();
            emitChange();
          }
        })
        .catch(() => {
          // Silently ignore unsupported or denied calls.
        });
    }
  } catch {
    // Ignore errors.
  }

  try {
    const mq = window.matchMedia?.('(display-mode: standalone)');
    if (mq && typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', () => emitChange());
    }
  } catch {
    // Ignore unsupported matchMedia listeners.
  }

  emitChange();
}

/**
 * Persists a dismissal timestamp starting the 14-day cooldown.
 */
export function dismissInstallPrompt(): number {
  const now = Date.now();
  writeDismissedAt(now);
  emitChange();
  return now;
}

/**
 * Clears the install prompt dismissal cooldown.
 */
export function resetInstallCooldown(): void {
  writeDismissedAt(null);
  emitChange();
}

/**
 * Triggers the native browser install prompt if a deferred event is captured.
 */
export async function triggerNativeInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferredPrompt) return 'unavailable';
  const promptEvent = deferredPrompt;
  deferredPrompt = null;

  try {
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice.outcome === 'dismissed') {
      dismissInstallPrompt();
    } else {
      emitChange();
    }
    return choice.outcome;
  } catch {
    emitChange();
    return 'unavailable';
  }
}

function subscribe(listener: () => void): () => void {
  if (!listenerInitialized && typeof window !== 'undefined') {
    initPwaInstallListener();
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): PwaInstallSnapshot {
  if (!cachedSnapshot) {
    cachedSnapshot = computeSnapshot();
  }
  return cachedSnapshot;
}

/**
 * React hook exposing live PWA install state and actions.
 */
export function usePwaInstall() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return {
    ...snapshot,
    promptInstall: triggerNativeInstall,
    dismiss: dismissInstallPrompt,
    resetCooldown: resetInstallCooldown,
  };
}
