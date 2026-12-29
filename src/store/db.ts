/**
 * Lightweight IndexedDB wrapper using `idb` for Mobiledarshak.
 * Stores:
 *  - familyTithis (keyPath: 'id')
 *  - dateNotes (keyPath: 'isoDate')
 *  - customLocations (keyPath: 'id')
 *
 * Gracefully falls back to localStorage / in-memory storage when IndexedDB is
 * unavailable (restricted private mode or Node/Vitest environments).
 */

import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  BackupPayload,
  DateMarginNote,
  FamilyTithiEntry,
  LocationEntry,
  SettingsState,
} from '../types';

const DB_NAME = 'mobiledarshak_db';
const DB_VERSION = 1;
const FALLBACK_STORAGE_PREFIX = 'mobiledarshak_fallback_';

interface MobiledarshakDB extends DBSchema {
  familyTithis: {
    key: string;
    value: FamilyTithiEntry;
  };
  dateNotes: {
    key: string;
    value: DateMarginNote;
  };
  customLocations: {
    key: string;
    value: LocationEntry;
  };
}

type StoreName = 'familyTithis' | 'dateNotes' | 'customLocations';

// In-memory fallback backing store (mirrored to localStorage when available).
const memoryStores: Record<StoreName, Map<string, unknown>> = {
  familyTithis: new Map(),
  dateNotes: new Map(),
  customLocations: new Map(),
};

let fallbackHydrated = false;
let dbPromise: Promise<IDBPDatabase<MobiledarshakDB> | null> | null = null;

function hydrateFallback(): void {
  if (fallbackHydrated) return;
  fallbackHydrated = true;
  if (typeof localStorage === 'undefined') return;

  (['familyTithis', 'dateNotes', 'customLocations'] as StoreName[]).forEach((storeName) => {
    try {
      const raw = localStorage.getItem(`${FALLBACK_STORAGE_PREFIX}${storeName}`);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const keyField = storeName === 'dateNotes' ? 'isoDate' : 'id';
        for (const item of parsed) {
          if (item && typeof item === 'object' && typeof item[keyField] === 'string') {
            memoryStores[storeName].set(item[keyField], item);
          }
        }
      }
    } catch {
      // Ignore corrupt fallback cache.
    }
  });
}

function persistFallback(storeName: StoreName): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const items = Array.from(memoryStores[storeName].values());
    localStorage.setItem(`${FALLBACK_STORAGE_PREFIX}${storeName}`, JSON.stringify(items));
  } catch {
    // Ignore storage quota or security errors.
  }
}

function canUseIndexedDB(): boolean {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null;
  } catch {
    return false;
  }
}

async function getDb(): Promise<IDBPDatabase<MobiledarshakDB> | null> {
  if (!canUseIndexedDB()) {
    hydrateFallback();
    return null;
  }

  if (!dbPromise) {
    dbPromise = openDB<MobiledarshakDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('familyTithis')) {
          db.createObjectStore('familyTithis', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('dateNotes')) {
          db.createObjectStore('dateNotes', { keyPath: 'isoDate' });
        }
        if (!db.objectStoreNames.contains('customLocations')) {
          db.createObjectStore('customLocations', { keyPath: 'id' });
        }
      },
    }).catch(() => {
      hydrateFallback();
      return null;
    });
  }

  return dbPromise;
}

// ---------------------------------------------------------------------------
// Family Tithis CRUD
// ---------------------------------------------------------------------------

export async function getAllFamilyTithis(): Promise<FamilyTithiEntry[]> {
  const db = await getDb();
  if (db) {
    try {
      return await db.getAll('familyTithis');
    } catch {
      hydrateFallback();
    }
  }
  return Array.from(memoryStores.familyTithis.values()) as FamilyTithiEntry[];
}

export async function putFamilyTithi(entry: FamilyTithiEntry): Promise<void> {
  const db = await getDb();
  if (db) {
    try {
      await db.put('familyTithis', entry);
      return;
    } catch {
      hydrateFallback();
    }
  }
  memoryStores.familyTithis.set(entry.id, entry);
  persistFallback('familyTithis');
}

export async function deleteFamilyTithi(id: string): Promise<void> {
  const db = await getDb();
  if (db) {
    try {
      await db.delete('familyTithis', id);
      return;
    } catch {
      hydrateFallback();
    }
  }
  memoryStores.familyTithis.delete(id);
  persistFallback('familyTithis');
}

// ---------------------------------------------------------------------------
// Date Margin Notes CRUD
// ---------------------------------------------------------------------------

export async function getAllDateNotes(): Promise<DateMarginNote[]> {
  const db = await getDb();
  if (db) {
    try {
      return await db.getAll('dateNotes');
    } catch {
      hydrateFallback();
    }
  }
  return Array.from(memoryStores.dateNotes.values()) as DateMarginNote[];
}

export async function getDateNote(isoDate: string): Promise<DateMarginNote | undefined> {
  const db = await getDb();
  if (db) {
    try {
      return await db.get('dateNotes', isoDate);
    } catch {
      hydrateFallback();
    }
  }
  return memoryStores.dateNotes.get(isoDate) as DateMarginNote | undefined;
}

export async function putDateNote(note: DateMarginNote): Promise<void> {
  const db = await getDb();
  if (db) {
    try {
      await db.put('dateNotes', note);
      return;
    } catch {
      hydrateFallback();
    }
  }
  memoryStores.dateNotes.set(note.isoDate, note);
  persistFallback('dateNotes');
}

export async function deleteDateNote(isoDate: string): Promise<void> {
  const db = await getDb();
  if (db) {
    try {
      await db.delete('dateNotes', isoDate);
      return;
    } catch {
      hydrateFallback();
    }
  }
  memoryStores.dateNotes.delete(isoDate);
  persistFallback('dateNotes');
}

// ---------------------------------------------------------------------------
// Custom Locations CRUD
// ---------------------------------------------------------------------------

export async function getAllCustomLocations(): Promise<LocationEntry[]> {
  const db = await getDb();
  if (db) {
    try {
      return await db.getAll('customLocations');
    } catch {
      hydrateFallback();
    }
  }
  return Array.from(memoryStores.customLocations.values()) as LocationEntry[];
}

export async function putCustomLocation(location: LocationEntry): Promise<void> {
  const db = await getDb();
  if (db) {
    try {
      await db.put('customLocations', location);
      return;
    } catch {
      hydrateFallback();
    }
  }
  memoryStores.customLocations.set(location.id, location);
  persistFallback('customLocations');
}

export async function deleteCustomLocation(id: string): Promise<void> {
  const db = await getDb();
  if (db) {
    try {
      await db.delete('customLocations', id);
      return;
    } catch {
      hydrateFallback();
    }
  }
  memoryStores.customLocations.delete(id);
  persistFallback('customLocations');
}

// ---------------------------------------------------------------------------
// Backup & Restore
// ---------------------------------------------------------------------------

export async function exportBackupData(
  settings?: Partial<SettingsState>
): Promise<BackupPayload> {
  const [familyTithis, notes, customLocations] = await Promise.all([
    getAllFamilyTithis(),
    getAllDateNotes(),
    getAllCustomLocations(),
  ]);

  return {
    version: DB_VERSION,
    exportedAt: new Date().toISOString(),
    familyTithis,
    notes,
    customLocations,
    ...(settings ? { settings } : {}),
  };
}

export interface ImportBackupOptions {
  mode?: 'merge' | 'replace';
}

export interface ImportBackupResult {
  familyTithisCount: number;
  notesCount: number;
  customLocationsCount: number;
  settings?: Partial<SettingsState>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidFamilyTithi(item: unknown): item is FamilyTithiEntry {
  if (!isRecord(item)) return false;
  return (
    typeof item.id === 'string' &&
    item.id.length > 0 &&
    typeof item.title === 'string' &&
    typeof item.masaIndex === 'number' &&
    typeof item.tithiInPaksha === 'number' &&
    (item.lunarSystem === 'purnimanta' || item.lunarSystem === 'amanta')
  );
}

function isValidDateNote(item: unknown): item is DateMarginNote {
  if (!isRecord(item)) return false;
  return (
    typeof item.isoDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(item.isoDate) &&
    typeof item.text === 'string'
  );
}

function isValidLocation(item: unknown): item is LocationEntry {
  if (!isRecord(item)) return false;
  return (
    typeof item.id === 'string' &&
    item.id.length > 0 &&
    typeof item.name === 'string' &&
    typeof item.lat === 'number' &&
    Number.isFinite(item.lat) &&
    typeof item.lon === 'number' &&
    Number.isFinite(item.lon)
  );
}

/**
 * Validates and imports a Mobiledarshak backup payload in either 'merge' or 'replace' mode.
 */
export async function importBackupData(
  payload: unknown,
  options: ImportBackupOptions = {}
): Promise<ImportBackupResult> {
  if (!isRecord(payload)) {
    throw new Error('Invalid backup file: expected a JSON object.');
  }

  const mode = options.mode ?? 'merge';

  const rawTithis = Array.isArray(payload.familyTithis) ? payload.familyTithis : [];
  const rawNotes = Array.isArray(payload.notes) ? payload.notes : [];
  const rawLocations = Array.isArray(payload.customLocations) ? payload.customLocations : [];

  const validTithis = rawTithis.filter(isValidFamilyTithi);
  const validNotes = rawNotes.filter(isValidDateNote);
  const validLocations = rawLocations.filter(isValidLocation);

  const db = await getDb();
  if (db) {
    try {
      const tx = db.transaction(
        ['familyTithis', 'dateNotes', 'customLocations'],
        'readwrite'
      );

      if (mode === 'replace') {
        await Promise.all([
          tx.objectStore('familyTithis').clear(),
          tx.objectStore('dateNotes').clear(),
          tx.objectStore('customLocations').clear(),
        ]);
      }

      for (const entry of validTithis) {
        await tx.objectStore('familyTithis').put(entry);
      }
      for (const note of validNotes) {
        await tx.objectStore('dateNotes').put(note);
      }
      for (const loc of validLocations) {
        await tx.objectStore('customLocations').put(loc);
      }

      await tx.done;
    } catch {
      hydrateFallback();
      applyFallbackImport(mode, validTithis, validNotes, validLocations);
    }
  } else {
    applyFallbackImport(mode, validTithis, validNotes, validLocations);
  }

  const settings = isRecord(payload.settings)
    ? (payload.settings as Partial<SettingsState>)
    : undefined;

  return {
    familyTithisCount: validTithis.length,
    notesCount: validNotes.length,
    customLocationsCount: validLocations.length,
    settings,
  };
}

function applyFallbackImport(
  mode: 'merge' | 'replace',
  tithis: FamilyTithiEntry[],
  notes: DateMarginNote[],
  locations: LocationEntry[]
): void {
  if (mode === 'replace') {
    memoryStores.familyTithis.clear();
    memoryStores.dateNotes.clear();
    memoryStores.customLocations.clear();
  }
  for (const entry of tithis) {
    memoryStores.familyTithis.set(entry.id, entry);
  }
  for (const note of notes) {
    memoryStores.dateNotes.set(note.isoDate, note);
  }
  for (const loc of locations) {
    memoryStores.customLocations.set(loc.id, loc);
  }
  persistFallback('familyTithis');
  persistFallback('dateNotes');
  persistFallback('customLocations');
}
