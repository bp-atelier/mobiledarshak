import type { LocationEntry, ThemeMode } from '../types';

export const APP_CONFIG = {
  appName: 'Mobiledarshak',
  appNameHi: 'मोबाइलदर्शक',
  tagline: 'Offline Indian Almanac & Kaaldarshak',
  taglineHi: 'ऑफ़लाइन भारतीय पंचांग एवं कालदर्शक',
  version: '1.0.0',
  buildChannel: 'production',
  defaultYearRange: {
    min: 1950,
    max: 2100,
  },
  themeColors: {
    light: '#FAF6EE',
    dark: '#0B1020',
  } satisfies Record<ThemeMode, string>,
  storageKeys: {
    theme: 'mobiledarshak_theme',
    settings: 'mobiledarshak_settings',
    elder: 'mobiledarshak_elder',
    installDismissed: 'mobiledarshak_install_dismissed_at',
    dbName: 'mobiledarshak_db',
    dbVersion: 1,
  },
  installCooldownDays: 14,
  defaultLocation: {
    id: 'in-varanasi',
    name: 'Varanasi',
    nameHi: 'वाराणसी',
    district: 'Varanasi',
    state: 'Uttar Pradesh',
    stateCode: 'IN-UP',
    country: 'IN',
    lat: 25.3176,
    lon: 82.9739,
    tzOffsetMin: 330,
    ianaTz: 'Asia/Kolkata',
  } satisfies LocationEntry,
  credits: {
    author: 'Mobiledarshak Contributors',
    panchangEngine: '@ishubhamx/panchangam-js (Lahiri / Chitrapaksha Ayanamsa)',
    fonts: 'Plus Jakarta Sans & Noto Sans Devanagari (OFL)',
    license: 'Offline-first, Ad-free, Zero Telemetry',
  },
} as const;
