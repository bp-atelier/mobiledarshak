import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { Info, X } from 'lucide-react';
import { getGlossaryEntry, type GlossaryTermKey } from '../../data/jargonGlossary';
import { useSettings } from '../../store/useSettingsStore';

export interface JargonTooltipProps {
  termKey: GlossaryTermKey | string;
  /** Optional custom accessible label */
  label?: string;
  className?: string;
  iconSize?: number;
}

const CATEGORY_LABELS: Record<string, { en: string; hi: string }> = {
  core: { en: 'Panchang Limb', hi: 'पंचांग अंग' },
  timing: { en: 'Daily Timing', hi: 'दैनिक समय' },
  choghadiya: { en: 'Choghadiya', hi: 'चौघड़िया' },
  calendar: { en: 'Calendar System', hi: 'कैलेंडर नियम' },
  vrat: { en: 'Vrat & Observance', hi: 'व्रत व पर्व' },
  astro: { en: 'Astronomy', hi: 'खगोल विज्ञान' },
};

/**
 * Subtle info-dot button opening a crisp, plain-language 1-sentence EN/HI
 * explanation for any Panchang term from `jargonGlossary.ts`.
 */
export function JargonTooltip({
  termKey,
  label,
  className = '',
  iconSize = 14,
}: JargonTooltipProps) {
  const { settings } = useSettings();
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const entry = getGlossaryEntry(termKey);

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open]);

  if (!entry) return null;

  const isHi = settings.lang === 'hi';
  const primaryTerm = isHi ? entry.termHi : entry.termEn;
  const secondaryTerm = isHi ? entry.termEn : entry.termHi;
  const summary = isHi ? entry.summaryHi : entry.summaryEn;
  const category = CATEGORY_LABELS[entry.category];

  return (
    <>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          setOpen(true);
        }}
        aria-label={label ?? (isHi ? `${primaryTerm} का अर्थ जानें` : `What is ${primaryTerm}?`)}
        aria-expanded={open}
        className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full align-middle transition-colors focus-visible:outline-2 ${className}`}
        style={{
          color: 'var(--ink-muted)',
          backgroundColor: 'var(--surface-muted)',
          minHeight: '20px',
          minWidth: '20px',
        }}
      >
        <Info style={{ width: iconSize, height: iconSize }} />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            onClick={(event) => {
              event.stopPropagation();
              setOpen(false);
            }}
          >
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/45 backdrop-blur-[2px]" />

            {/* Crisp explanation card */}
            <div
              className="relative z-10 w-full max-w-xs rounded-2xl border p-4 sm:max-w-sm"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border-strong)',
                color: 'var(--ink)',
                boxShadow: 'var(--shadow-card)',
              }}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  {category && (
                    <span
                      className="inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--accent)',
                      }}
                    >
                      {isHi ? category.hi : category.en}
                    </span>
                  )}
                  <h3 id={titleId} className="mt-1.5 text-base font-bold leading-snug">
                    {primaryTerm}
                    <span className="ml-2 text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
                      {secondaryTerm}
                    </span>
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={isHi ? 'बंद करें' : 'Close'}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full cursor-pointer"
                  style={{
                    backgroundColor: 'var(--surface-muted)',
                    color: 'var(--ink-muted)',
                    minHeight: '28px',
                    minWidth: '28px',
                  }}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <p className="mt-2.5 text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                {summary}
              </p>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
