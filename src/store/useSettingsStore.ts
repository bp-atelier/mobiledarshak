/**
 * Lightweight external settings store backed by React's `useSyncExternalStore`
 * and instant localStorage persistence — zero extra state libraries required.
 */

import { useSyncExternalStore } from 'react';
import { APP_CONFIG } from '../config/app.config';
import type { LocationEntry, SettingsState, ThemeMode } from '../types';

const THEME_COLOR_LIGHT = '#FAF6EE';
const THEME_COLOR_DARK = '#0B1020';

function detectInitialTheme(): ThemeMode {
  if (typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem(APP_CONFIG.storageKeys.theme);
      if (saved === 'light' || saved === 'dark') {
        return saved;
      }
      if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
    } catch {
      // Ignore storage/media query errors.
    }
  }
  return 'light';
}

function detectInitialElderMode(): boolean {
  if (typeof window !== 'undefined') {
    try {
      return localStorage.getItem(APP_CONFIG.storageKeys.elder) === 'true';
    } catch {
      return false;
    }
  }
  return false;
}

function detectInitialLang(): 'en' | 'hi' {
  if (typeof navigator !== 'undefined') {
    const candidates = Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language];
    for (const entry of candidates) {
      if (typeof entry === 'string' && entry.trim().toLowerCase().startsWith('hi')) {
        return 'hi';
      }
    }
  }
  return 'en';
}

function createDefaultSettings(): SettingsState {
  return {
    theme: detectInitialTheme(),
    lang: detectInitialLang(),
    numerals: 'latin',
    elderMode: detectInitialElderMode(),
    startOnToday: false,
    lunarSystem: 'purnimanta',
    hijriOffset: 0,
    weekStart: 0,
    location: APP_CONFIG.defaultLocation,
    enabledStates: [],
    holidayLayers: {
      national: true,
      bank: true,
      international: true,
      panIndiaFestivals: true,
    },
    soundHapticsEnabled: true,
    chandrashtamaEnabled: false,
    userMoonRashi: null,
    installPromptDismissedAt: null,
  };
}

function syncThemeToDom(theme: ThemeMode): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme;
    const color = theme === 'dark' ? THEME_COLOR_DARK : THEME_COLOR_LIGHT;
    document.documentElement.style.backgroundColor = color;
    const meta = document.getElementById('meta-theme-color');
    if (meta) {
      meta.setAttribute('content', color);
    }
  }
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(APP_CONFIG.storageKeys.theme, theme);
    } catch {
      // Ignore storage errors.
    }
  }
}

function syncElderModeToDom(elderMode: boolean): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.elder = elderMode ? 'true' : 'false';
  }
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(APP_CONFIG.storageKeys.elder, String(elderMode));
    } catch {
      // Ignore storage errors.
    }
  }
}

function loadPersistedSettings(): SettingsState {
  const defaults = createDefaultSettings();
  if (typeof localStorage === 'undefined') {
    return defaults;
  }

  try {
    const raw = localStorage.getItem(APP_CONFIG.storageKeys.settings);
    if (!raw) {
      return defaults;
    }
    const parsed = JSON.parse(raw) as Partial<SettingsState>;
    if (!parsed || typeof parsed !== 'object') {
      return defaults;
    }

    const merged: SettingsState = {
      ...defaults,
      ...parsed,
      holidayLayers: {
        ...defaults.holidayLayers,
        ...(parsed.holidayLayers ?? {}),
      },
      location: parsed.location ?? defaults.location,
      enabledStates: Array.isArray(parsed.enabledStates) ? parsed.enabledStates : defaults.enabledStates,
    };

    // Dedicated theme/elder keys win if explicitly present (prevents pre-paint mismatch)
    const explicitTheme = localStorage.getItem(APP_CONFIG.storageKeys.theme);
    if (explicitTheme === 'light' || explicitTheme === 'dark') {
      merged.theme = explicitTheme;
    }
    const explicitElder = localStorage.getItem(APP_CONFIG.storageKeys.elder);
    if (explicitElder === 'true' || explicitElder === 'false') {
      merged.elderMode = explicitElder === 'true';
    }

    return merged;
  } catch {
    return defaults;
  }
}

function persistSettings(next: SettingsState): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(APP_CONFIG.storageKeys.settings, JSON.stringify(next));
  } catch {
    // Ignore storage errors.
  }
}

let state: SettingsState = loadPersistedSettings();
const listeners = new Set<() => void>();

// Ensure DOM reflects hydrated theme/elderMode on module load in browser.
if (typeof document !== 'undefined') {
  syncThemeToDom(state.theme);
  syncElderModeToDom(state.elderMode);
}

function emit(): void {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Returns the current immutable settings snapshot.
 */
export function getSettingsSnapshot(): SettingsState {
  return state;
}

/**
 * Updates one or more settings fields, syncing DOM/localStorage immediately.
 */
export function updateSettings(patch: Partial<SettingsState>): void {
  const prev = state;
  const next: SettingsState = {
    ...prev,
    ...patch,
    holidayLayers: patch.holidayLayers
      ? { ...prev.holidayLayers, ...patch.holidayLayers }
      : prev.holidayLayers,
  };

  state = next;
  persistSettings(next);

  if (next.theme !== prev.theme || patch.theme !== undefined) {
    syncThemeToDom(next.theme);
  }
  if (next.elderMode !== prev.elderMode || patch.elderMode !== undefined) {
    syncElderModeToDom(next.elderMode);
  }
  if (patch.installPromptDismissedAt === null && typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(APP_CONFIG.storageKeys.installDismissed);
    } catch {
      // Ignore storage errors.
    }
  } else if (
    typeof patch.installPromptDismissedAt === 'number' &&
    typeof localStorage !== 'undefined'
  ) {
    try {
      localStorage.setItem(
        APP_CONFIG.storageKeys.installDismissed,
        String(patch.installPromptDismissedAt)
      );
    } catch {
      // Ignore storage errors.
    }
  }

  emit();
}

export function toggleTheme(): void {
  updateSettings({ theme: state.theme === 'light' ? 'dark' : 'light' });
}

export function toggleLang(): void {
  updateSettings({ lang: state.lang === 'en' ? 'hi' : 'en' });
}

export function setLocation(location: LocationEntry): void {
  updateSettings({ location });
}

export function toggleState(stateCode: string): void {
  const exists = state.enabledStates.includes(stateCode);
  const nextStates = exists
    ? state.enabledStates.filter((code) => code !== stateCode)
    : [...state.enabledStates, stateCode];
  updateSettings({ enabledStates: nextStates });
}

export function resetInstallCooldown(): void {
  updateSettings({ installPromptDismissedAt: null });
}

/**
 * React hook subscribing to Mobiledarshak settings and returning mutator helpers.
 */
export function useSettings() {
  const settings = useSyncExternalStore(subscribe, getSettingsSnapshot, getSettingsSnapshot);
  return {
    settings,
    updateSettings,
    toggleTheme,
    toggleLang,
    setLocation,
    toggleState,
    resetInstallCooldown,
  };
}
