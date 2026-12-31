import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { formatNumeral, getDict } from '../../data/i18n';
import type { AppLanguage, NumeralSystem } from '../../types';

export interface MonthYearPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedYear: number;
  selectedMonth: number; // 1..12
  todayYear: number;
  todayMonth: number; // 1..12
  lang: AppLanguage;
  numerals: NumeralSystem;
  minYear?: number;
  maxYear?: number;
  onSelect: (year: number, month: number) => void;
}

export function MonthYearPickerModal({
  isOpen,
  onClose,
  selectedYear,
  selectedMonth,
  todayYear,
  todayMonth,
  lang,
  numerals,
  minYear = 1950,
  maxYear = 2100,
  onSelect,
}: MonthYearPickerModalProps) {
  const [draftYear, setDraftYear] = useState(selectedYear);
  const dict = getDict(lang);
  const isHi = lang === 'hi';
  const fmt = (v: string | number) => formatNumeral(v, numerals);

  useEffect(() => {
    if (isOpen) {
      setDraftYear(selectedYear);
    }
  }, [isOpen, selectedYear]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const canDec = draftYear > minYear;
  const canInc = draftYear < maxYear;

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isHi ? 'महीना और वर्ष चुनें' : 'Select Month and Year'}
      onClick={onClose}
    >
      {/* Blurred backdrop — tap anywhere outside to close */}
      <div className="absolute inset-0 bg-black/45 backdrop-blur-[2px]" />

      {/* Centered picker card */}
      <div
        className="relative z-10 w-full max-w-xs sm:max-w-sm rounded-3xl border p-4"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border-strong)',
          color: 'var(--ink)',
          boxShadow: 'var(--shadow-sheet)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <h3 className="m-0 text-sm font-bold" style={{ color: 'var(--ink)' }}>
            {isHi ? 'महीना व वर्ष चुनें' : 'Jump to Month'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={dict.app.close}
            className="flex h-8 w-8 items-center justify-center rounded-full cursor-pointer"
            style={{
              backgroundColor: 'var(--surface-muted)',
              color: 'var(--ink-muted)',
              minHeight: 'auto',
            }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Year selector */}
        <div
          className="flex items-center justify-between rounded-2xl border p-1.5 mb-3"
          style={{
            backgroundColor: 'var(--surface-muted)',
            borderColor: 'var(--border)',
          }}
        >
          <button
            type="button"
            disabled={!canDec}
            onClick={() => setDraftYear((y) => Math.max(minYear, y - 1))}
            aria-label={isHi ? 'पिछला वर्ष' : 'Previous year'}
            className="flex h-9 w-9 items-center justify-center rounded-xl border disabled:opacity-40 cursor-pointer"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--ink)',
              minHeight: 'auto',
            }}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <select
            aria-label={isHi ? 'वर्ष चुनें' : 'Select year'}
            value={String(draftYear)}
            onChange={(e) => setDraftYear(Number(e.target.value))}
            className="h-9 rounded-xl border px-4 text-center text-base font-bold tabular-nums cursor-pointer"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--ink)',
              minHeight: 'auto',
            }}
          >
            {Array.from({ length: maxYear - minYear + 1 }, (_, i) => minYear + i).map((yr) => (
              <option key={yr} value={String(yr)}>
                {fmt(yr)}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={!canInc}
            onClick={() => setDraftYear((y) => Math.min(maxYear, y + 1))}
            aria-label={isHi ? 'अगला वर्ष' : 'Next year'}
            className="flex h-9 w-9 items-center justify-center rounded-xl border disabled:opacity-40 cursor-pointer"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--ink)',
              minHeight: 'auto',
            }}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* 12 Months Grid */}
        <div className="grid grid-cols-3 gap-2">
          {dict.months.gregorianShort.map((shortName, idx) => {
            const monthNum = idx + 1;
            const isSelected = draftYear === selectedYear && monthNum === selectedMonth;
            const isTodayMonth = draftYear === todayYear && monthNum === todayMonth;

            return (
              <button
                key={shortName}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  onSelect(draftYear, monthNum);
                  onClose();
                }}
                className="flex h-11 items-center justify-center rounded-xl border text-xs font-bold transition-transform active:scale-95 cursor-pointer"
                style={{
                  backgroundColor: isSelected
                    ? 'var(--accent)'
                    : isTodayMonth
                      ? 'var(--accent-soft)'
                      : 'var(--surface-muted)',
                  borderColor: isSelected
                    ? 'var(--accent)'
                    : isTodayMonth
                      ? 'var(--accent)'
                      : 'var(--border)',
                  color: isSelected
                    ? '#FFFFFF'
                    : isTodayMonth
                      ? 'var(--accent)'
                      : 'var(--ink)',
                  minHeight: 'auto',
                }}
              >
                {shortName}
              </button>
            );
          })}
        </div>

        {/* Quick Today Jump */}
        {(draftYear !== todayYear || selectedMonth !== todayMonth) && (
          <button
            type="button"
            onClick={() => {
              onSelect(todayYear, todayMonth);
              onClose();
            }}
            className="mt-3 flex h-10 w-full items-center justify-center rounded-xl border text-xs font-bold cursor-pointer"
            style={{
              backgroundColor: 'var(--surface-muted)',
              borderColor: 'var(--border-strong)',
              color: 'var(--ink-secondary)',
              minHeight: 'auto',
            }}
          >
            {isHi
              ? `वर्तमान माह पर जाएँ (${dict.months.gregorianShort[todayMonth - 1]} ${fmt(todayYear)})`
              : `Jump to current (${dict.months.gregorianShort[todayMonth - 1]} ${todayYear})`}
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}
