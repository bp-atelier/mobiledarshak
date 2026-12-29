import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  CalendarPlus,
  Check,
  Download,
  Heart,
  NotebookPen,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  DateMarginNote,
  FamilyTithiCategory,
  FamilyTithiEntry,
  LunarSystem,
  Paksha,
} from '../../types';
import {
  deleteDateNote,
  deleteFamilyTithi,
  exportBackupData,
  getAllDateNotes,
  getAllFamilyTithis,
  importBackupData,
  putDateNote,
  putFamilyTithi,
} from '../../store/db';
import { useSettings } from '../../store/useSettingsStore';
import { formatNumeral, getDict } from '../../data/i18n';
import { resolveFamilyTithiNextDates } from '../../engine/tithiMatcher';
import {
  downloadIcsFile,
  generateBatchIcs,
  generateSingleEventIcs,
} from '../../utils/icsExporter';
import { playTapTick, triggerHaptic } from '../../utils/soundHaptics';
import { SafeAreaBottomSheet } from '../../components/layout/SafeAreaBottomSheet';
import { JargonTooltip } from '../../components/shared/JargonTooltip';

export interface ApneDinTabProps {
  onSelectDate?: (isoDate: string) => void;
  onDataChanged?: () => void;
  refreshTick?: number;
}

const CATEGORIES: FamilyTithiCategory[] = [
  'birthday',
  'anniversary',
  'shraddha',
  'puja',
  'other',
];

function getTodayIso(tzOffsetMin: number): string {
  const shifted = new Date(Date.now() + tzOffsetMin * 60_000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function ApneDinTab({
  onSelectDate,
  onDataChanged,
  refreshTick = 0,
}: ApneDinTabProps) {
  const { settings, updateSettings } = useSettings();
  const dict = getDict(settings.lang);
  const fmt = (v: string | number) => formatNumeral(v, settings.numerals);

  const [tithis, setTithis] = useState<FamilyTithiEntry[]>([]);
  const [notes, setNotes] = useState<DateMarginNote[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  // Add/Edit Family Tithi modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<FamilyTithiCategory>('birthday');
  const [lunarSystem, setLunarSystem] = useState<LunarSystem>(settings.lunarSystem);
  const [masaIndex, setMasaIndex] = useState(0);
  const [paksha, setPaksha] = useState<Paksha>('shukla');
  const [tithiInPaksha, setTithiInPaksha] = useState(1);
  const [entryNotes, setEntryNotes] = useState('');

  // Edit Margin Note modal state
  const [editingNote, setEditingNote] = useState<DateMarginNote | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  // Backup import state
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const todayIso = useMemo(
    () => getTodayIso(settings.location.tzOffsetMin),
    [settings.location.tzOffsetMin]
  );

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  const loadData = useCallback(async () => {
    const [tithiList, noteList] = await Promise.all([
      getAllFamilyTithis(),
      getAllDateNotes(),
    ]);
    tithiList.sort((a, b) => a.createdAt - b.createdAt);
    noteList.sort((a, b) => b.isoDate.localeCompare(a.isoDate));
    setTithis(tithiList);
    setNotes(noteList);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshTick]);

  const resolvedMap = useMemo(() => {
    const map = new Map<
      string,
      ReturnType<typeof resolveFamilyTithiNextDates>[number] | null
    >();
    for (const entry of tithis) {
      try {
        const list = resolveFamilyTithiNextDates(entry, todayIso, settings.location, 2);
        map.set(entry.id, list[0] ?? null);
      } catch {
        map.set(entry.id, null);
      }
    }
    return map;
  }, [tithis, todayIso, settings.location]);

  const openAddForm = () => {
    playTapTick(settings.soundHapticsEnabled);
    setEditingId(null);
    setTitle('');
    setCategory('birthday');
    setLunarSystem(settings.lunarSystem);
    setMasaIndex(0);
    setPaksha('shukla');
    setTithiInPaksha(1);
    setEntryNotes('');
    setFormOpen(true);
  };

  const openEditForm = (entry: FamilyTithiEntry) => {
    playTapTick(settings.soundHapticsEnabled);
    setEditingId(entry.id);
    setTitle(entry.title);
    setCategory(entry.category);
    setLunarSystem(entry.lunarSystem);
    setMasaIndex(entry.masaIndex);
    setPaksha(entry.paksha);
    setTithiInPaksha(entry.tithiInPaksha);
    setEntryNotes(entry.notes ?? '');
    setFormOpen(true);
  };

  const handleSaveTithi = async () => {
    const trimmed = title.trim();
    if (!trimmed) return;

    playTapTick(settings.soundHapticsEnabled);
    triggerHaptic(10, settings.soundHapticsEnabled);

    const entry: FamilyTithiEntry = {
      id: editingId ?? `ft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: trimmed,
      category,
      lunarSystem,
      masaIndex,
      paksha,
      tithiInPaksha,
      notes: entryNotes.trim() || undefined,
      createdAt: editingId
        ? tithis.find((t) => t.id === editingId)?.createdAt ?? Date.now()
        : Date.now(),
    };

    await putFamilyTithi(entry);
    setFormOpen(false);
    await loadData();
    onDataChanged?.();
  };

  const handleDeleteTithi = async (entry: FamilyTithiEntry) => {
    if (!window.confirm(dict.warnings.deleteConfirmMessage)) return;
    playTapTick(settings.soundHapticsEnabled);
    await deleteFamilyTithi(entry.id);
    await loadData();
    onDataChanged?.();
  };

  const formatLunarCoords = (entry: FamilyTithiEntry): string => {
    const masa = dict.months.hindu[entry.masaIndex] ?? '';
    const pakshaLabel =
      entry.paksha === 'shukla' ? dict.paksha.shukla : dict.paksha.krishna;
    const tithiLabel =
      entry.tithiInPaksha === 15
        ? entry.paksha === 'shukla'
          ? dict.tithis.purnima
          : dict.tithis.amavasya
        : dict.tithis.full[entry.tithiInPaksha - 1] ?? fmt(entry.tithiInPaksha);
    return `${masa} • ${pakshaLabel} ${tithiLabel}`;
  };

  const handleExportSingleIcs = (entry: FamilyTithiEntry) => {
    const next = resolvedMap.get(entry.id);
    if (!next) return;
    playTapTick(settings.soundHapticsEnabled);
    const ics = generateSingleEventIcs({
      uid: `mobiledarshak-ft-${entry.id}-${next.isoDate}@mobiledarshak.local`,
      title: entry.title,
      description: `${formatLunarCoords(entry)} (${entry.lunarSystem})${
        entry.notes ? `\n${entry.notes}` : ''
      }`,
      location: settings.location.name,
      isoDate: next.isoDate,
      allDay: true,
    });
    downloadIcsFile(ics, `mobiledarshak-${entry.title.toLowerCase().replace(/\s+/g, '-')}.ics`);
  };

  const handleExportAllIcs = () => {
    const events = tithis
      .map((entry) => {
        const next = resolvedMap.get(entry.id);
        if (!next) return null;
        return {
          uid: `mobiledarshak-ft-${entry.id}-${next.isoDate}@mobiledarshak.local`,
          title: entry.title,
          description: `${formatLunarCoords(entry)} (${entry.lunarSystem})${
            entry.notes ? `\n${entry.notes}` : ''
          }`,
          location: settings.location.name,
          isoDate: next.isoDate,
          allDay: true,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    if (events.length === 0) return;
    playTapTick(settings.soundHapticsEnabled);
    const ics = generateBatchIcs(events, 'Mobiledarshak Family Tithis');
    downloadIcsFile(ics, 'mobiledarshak-family-tithis.ics');
  };

  const handleSaveNoteEdit = async () => {
    if (!editingNote) return;
    const trimmed = noteDraft.trim();
    if (!trimmed) {
      await deleteDateNote(editingNote.isoDate);
    } else {
      await putDateNote({
        isoDate: editingNote.isoDate,
        text: trimmed,
        updatedAt: Date.now(),
      });
    }
    setEditingNote(null);
    await loadData();
    onDataChanged?.();
  };

  const handleDeleteNote = async (isoDate: string) => {
    if (!window.confirm(dict.warnings.deleteConfirmMessage)) return;
    await deleteDateNote(isoDate);
    await loadData();
    onDataChanged?.();
  };

  const handleExportBackup = async () => {
    playTapTick(settings.soundHapticsEnabled);
    const payload = await exportBackupData(settings);
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mobiledarshak-backup-${todayIso}.json`;
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }, 1500);
    notify(dict.personal.backupSuccess);
  };

  const handleImportBackup = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (importMode === 'replace' && !window.confirm(dict.warnings.overwriteBackupWarning)) {
      return;
    }

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const result = await importBackupData(parsed, { mode: importMode });
      if (result.settings) {
        updateSettings(result.settings);
      }
      await loadData();
      onDataChanged?.();
      notify(dict.personal.restoreSuccess);
    } catch {
      notify(dict.personal.restoreError);
    }
  };

  return (
    <div className="mx-auto w-full max-w-xl px-4 py-4 space-y-5">
      {/* Header */}
      <div>
        <h1 className="m-0 text-2xl font-bold" style={{ color: 'var(--ink)' }}>
          {dict.personal.title}
        </h1>
        <p className="m-0 mt-0.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
          {dict.personal.subtitle}
        </p>
      </div>

      {/* Inline status toast */}
      {toast && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--auspicious-soft)',
            color: 'var(--auspicious)',
          }}
        >
          <Check className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* 1. Family Tithi Tracker */}
      <section
        className="rounded-3xl border p-4 space-y-3"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Heart className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h2 className="m-0 text-base font-bold" style={{ color: 'var(--ink)' }}>
              {dict.personal.familyTithis}
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            {tithis.length > 0 && (
              <button
                type="button"
                onClick={handleExportAllIcs}
                className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--surface-muted)',
                  borderColor: 'var(--border)',
                  color: 'var(--ink-secondary)',
                  minHeight: 'auto',
                }}
              >
                <Download className="w-3.5 h-3.5" />
                <span>{dict.personal.exportAllIcs}</span>
              </button>
            )}
            <button
              type="button"
              onClick={openAddForm}
              className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: '#FFFFFF',
                minHeight: 'auto',
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{dict.app.add}</span>
            </button>
          </div>
        </div>

        {tithis.length === 0 ? (
          <div
            className="rounded-2xl border border-dashed p-5 text-center space-y-1.5"
            style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg)' }}
          >
            <p className="m-0 text-sm font-semibold" style={{ color: 'var(--ink)' }}>
              {dict.personal.emptyFamilyTithis}
            </p>
            <p className="m-0 text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
              {dict.personal.emptyFamilyTithisHint}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {tithis.map((entry) => {
              const next = resolvedMap.get(entry.id);
              const catLabel = dict.personal.categories[entry.category];
              return (
                <div
                  key={entry.id}
                  className="rounded-2xl border p-3.5 space-y-2"
                  style={{
                    backgroundColor: 'var(--surface-muted)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full"
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent)',
                          }}
                        >
                          {catLabel}
                        </span>
                        {next && (
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full tabular-nums"
                            style={{
                              backgroundColor: 'var(--auspicious-soft)',
                              color: 'var(--auspicious)',
                            }}
                          >
                            {next.daysUntil === 0
                              ? dict.app.today
                              : `${fmt(next.daysUntil)}d`}
                          </span>
                        )}
                      </div>
                      <h3 className="m-0 mt-1 text-sm font-bold" style={{ color: 'var(--ink)' }}>
                        {entry.title}
                      </h3>
                      <p className="m-0 mt-0.5 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                        {formatLunarCoords(entry)} ({entry.lunarSystem})
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {next && (
                        <button
                          type="button"
                          onClick={() => handleExportSingleIcs(entry)}
                          title={dict.personal.addToCalendar}
                          aria-label={dict.personal.addToCalendar}
                          className="p-2 rounded-lg border cursor-pointer"
                          style={{
                            backgroundColor: 'var(--surface)',
                            borderColor: 'var(--border)',
                            color: 'var(--ink-secondary)',
                            minHeight: 'auto',
                          }}
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditForm(entry)}
                        aria-label={dict.app.edit}
                        className="p-2 rounded-lg border cursor-pointer"
                        style={{
                          backgroundColor: 'var(--surface)',
                          borderColor: 'var(--border)',
                          color: 'var(--ink-secondary)',
                          minHeight: 'auto',
                        }}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteTithi(entry)}
                        aria-label={dict.app.delete}
                        className="p-2 rounded-lg border cursor-pointer"
                        style={{
                          backgroundColor: 'var(--surface)',
                          borderColor: 'var(--border)',
                          color: 'var(--caution)',
                          minHeight: 'auto',
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {next && (
                    <button
                      type="button"
                      onClick={() => onSelectDate?.(next.isoDate)}
                      className="w-full flex items-center justify-between text-xs pt-2 border-t text-left cursor-pointer"
                      style={{
                        borderColor: 'var(--border)',
                        color: 'var(--ink-secondary)',
                        minHeight: 'auto',
                      }}
                    >
                      <span className="tabular-nums">
                        {dict.personal.nextOccurrence}:{' '}
                        <strong style={{ color: 'var(--ink)' }}>{fmt(next.isoDate)}</strong>
                      </span>
                      {(next.noteEn || next.noteHi || next.isAdhikMasa) && (
                        <span style={{ color: 'var(--marigold)' }}>
                          {settings.lang === 'hi'
                            ? next.noteHi || (next.isAdhikMasa ? 'अधिक मास' : '')
                            : next.noteEn || (next.isAdhikMasa ? 'Adhik Masa' : '')}
                        </span>
                      )}
                    </button>
                  )}

                  {entry.notes && (
                    <p
                      className="m-0 text-xs italic"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {entry.notes}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. Saved Date Margin Notes */}
      <section
        className="rounded-3xl border p-4 space-y-3"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div className="flex items-center gap-2">
          <NotebookPen className="w-4 h-4" style={{ color: 'var(--marigold)' }} />
          <h2 className="m-0 text-base font-bold" style={{ color: 'var(--ink)' }}>
            {dict.personal.dateNotes}
          </h2>
        </div>

        {notes.length === 0 ? (
          <p className="m-0 text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
            {dict.personal.noNotes}
          </p>
        ) : (
          <div className="space-y-2">
            {notes.map((note) => (
              <div
                key={note.isoDate}
                className="flex items-start justify-between gap-2 rounded-2xl border p-3"
                style={{
                  backgroundColor: 'var(--surface-muted)',
                  borderColor: 'var(--border)',
                }}
              >
                <button
                  type="button"
                  onClick={() => onSelectDate?.(note.isoDate)}
                  className="min-w-0 flex-1 text-left cursor-pointer"
                  style={{ minHeight: 'auto' }}
                >
                  <p
                    className="m-0 text-xs font-bold tabular-nums"
                    style={{ color: 'var(--accent)' }}
                  >
                    {fmt(note.isoDate)}
                  </p>
                  <p
                    className="m-0 mt-0.5 text-sm leading-snug break-words"
                    style={{ color: 'var(--ink)' }}
                  >
                    {note.text}
                  </p>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingNote(note);
                      setNoteDraft(note.text);
                    }}
                    aria-label={dict.app.edit}
                    className="p-2 rounded-lg border cursor-pointer"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--border)',
                      color: 'var(--ink-secondary)',
                      minHeight: 'auto',
                    }}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteNote(note.isoDate)}
                    aria-label={dict.app.delete}
                    className="p-2 rounded-lg border cursor-pointer"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--border)',
                      color: 'var(--caution)',
                      minHeight: 'auto',
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Zero Lock-In JSON Backup / Restore */}
      <section
        className="rounded-3xl border p-4 space-y-3"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div>
          <h2 className="m-0 text-base font-bold" style={{ color: 'var(--ink)' }}>
            {dict.personal.backupTitle}
          </h2>
          <p className="m-0 mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
            {dict.personal.backupDesc}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setImportMode('merge')}
            className="rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor:
                importMode === 'merge' ? 'var(--accent-soft)' : 'var(--surface-muted)',
              borderColor: importMode === 'merge' ? 'var(--accent)' : 'var(--border)',
              color: importMode === 'merge' ? 'var(--accent)' : 'var(--ink-secondary)',
              minHeight: 'auto',
            }}
          >
            {dict.personal.mergeMode}
          </button>
          <button
            type="button"
            onClick={() => setImportMode('replace')}
            className="rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor:
                importMode === 'replace' ? 'var(--caution-soft)' : 'var(--surface-muted)',
              borderColor: importMode === 'replace' ? 'var(--caution)' : 'var(--border)',
              color: importMode === 'replace' ? 'var(--caution)' : 'var(--ink-secondary)',
              minHeight: 'auto',
            }}
          >
            {dict.personal.replaceMode}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => void handleExportBackup()}
            className="flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-xs font-bold cursor-pointer"
            style={{
              backgroundColor: 'var(--surface-muted)',
              borderColor: 'var(--border)',
              color: 'var(--ink)',
            }}
          >
            <Download className="w-4 h-4" />
            <span>{dict.personal.exportBackup}</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-xs font-bold cursor-pointer"
            style={{
              backgroundColor: 'var(--accent)',
              color: '#FFFFFF',
            }}
          >
            <Upload className="w-4 h-4" />
            <span>{dict.personal.importBackup}</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleImportBackup(e)}
            className="hidden"
          />
        </div>
      </section>

      {/* Add/Edit Family Tithi Bottom Sheet */}
      <SafeAreaBottomSheet
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={
          editingId ? dict.personal.editFamilyTithi : dict.personal.addFamilyTithi
        }
      >
        <div className="space-y-3.5">
          <div>
            <label
              htmlFor="md-ft-title"
              className="block text-xs font-semibold mb-1"
              style={{ color: 'var(--ink-secondary)' }}
            >
              {dict.personal.formFields.title}
            </label>
            <input
              id="md-ft-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={dict.personal.formFields.titlePlaceholder}
              className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--ink)',
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="md-ft-cat"
                className="block text-xs font-semibold mb-1"
                style={{ color: 'var(--ink-secondary)' }}
              >
                {dict.personal.formFields.category}
              </label>
              <select
                id="md-ft-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as FamilyTithiCategory)}
                className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--ink)',
                }}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {dict.personal.categories[c]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="md-ft-sys"
                className="flex items-center gap-1 text-xs font-semibold mb-1"
                style={{ color: 'var(--ink-secondary)' }}
              >
                <span>{dict.personal.formFields.lunarSystem}</span>
                <JargonTooltip termKey={lunarSystem} />
              </label>
              <select
                id="md-ft-sys"
                value={lunarSystem}
                onChange={(e) => setLunarSystem(e.target.value as LunarSystem)}
                className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--ink)',
                }}
              >
                <option value="purnimanta">{dict.calendar.purnimanta}</option>
                <option value="amanta">{dict.calendar.amanta}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label
                htmlFor="md-ft-masa"
                className="block text-xs font-semibold mb-1"
                style={{ color: 'var(--ink-secondary)' }}
              >
                {dict.personal.formFields.masa}
              </label>
              <select
                id="md-ft-masa"
                value={masaIndex}
                onChange={(e) => setMasaIndex(Number(e.target.value))}
                className="w-full rounded-xl border px-2.5 py-2.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--ink)',
                }}
              >
                {dict.months.hindu.map((m, idx) => (
                  <option key={m} value={idx}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="md-ft-paksha"
                className="block text-xs font-semibold mb-1"
                style={{ color: 'var(--ink-secondary)' }}
              >
                {dict.personal.formFields.paksha}
              </label>
              <select
                id="md-ft-paksha"
                value={paksha}
                onChange={(e) => setPaksha(e.target.value as Paksha)}
                className="w-full rounded-xl border px-2.5 py-2.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--ink)',
                }}
              >
                <option value="shukla">{dict.paksha.shukla}</option>
                <option value="krishna">{dict.paksha.krishna}</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="md-ft-tithi"
                className="block text-xs font-semibold mb-1"
                style={{ color: 'var(--ink-secondary)' }}
              >
                {dict.personal.formFields.tithi}
              </label>
              <select
                id="md-ft-tithi"
                value={tithiInPaksha}
                onChange={(e) => setTithiInPaksha(Number(e.target.value))}
                className="w-full rounded-xl border px-2.5 py-2.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--ink)',
                }}
              >
                {Array.from({ length: 15 }, (_, i) => i + 1).map((num) => (
                  <option key={num} value={num}>
                    {num === 15
                      ? paksha === 'shukla'
                        ? dict.tithis.purnima
                        : dict.tithis.amavasya
                      : `${fmt(num)} · ${dict.tithis.full[num - 1] ?? num}`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="md-ft-notes"
              className="block text-xs font-semibold mb-1"
              style={{ color: 'var(--ink-secondary)' }}
            >
              {dict.personal.formFields.notes}
            </label>
            <textarea
              id="md-ft-notes"
              rows={2}
              value={entryNotes}
              onChange={(e) => setEntryNotes(e.target.value)}
              placeholder={dict.personal.formFields.notesPlaceholder}
              className="w-full rounded-xl border px-3 py-2 text-sm outline-none resize-none"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--ink)',
              }}
            />
          </div>

          <button
            type="button"
            disabled={!title.trim()}
            onClick={() => void handleSaveTithi()}
            className="w-full rounded-2xl px-4 py-3 text-sm font-bold disabled:opacity-50 cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: '#FFFFFF' }}
          >
            {dict.app.save}
          </button>
        </div>
      </SafeAreaBottomSheet>

      {/* Edit Margin Note Sheet */}
      <SafeAreaBottomSheet
        isOpen={Boolean(editingNote)}
        onClose={() => setEditingNote(null)}
        title={dict.calendar.marginNote}
        subtitle={editingNote ? fmt(editingNote.isoDate) : undefined}
      >
        <div className="space-y-3">
          <textarea
            rows={4}
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            placeholder={dict.dayDetail.marginNotePlaceholder}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none resize-none"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--ink)',
            }}
          />
          <button
            type="button"
            onClick={() => void handleSaveNoteEdit()}
            className="w-full rounded-2xl px-4 py-3 text-sm font-bold cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: '#FFFFFF' }}
          >
            {dict.app.save}
          </button>
        </div>
      </SafeAreaBottomSheet>
    </div>
  );
}
