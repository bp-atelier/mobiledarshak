import { useEffect, useId, type ReactNode } from 'react';
import { X } from 'lucide-react';

// Ref-counted scroll lock so nested sheets/modals never unlock scroll prematurely.
let activeSheetCount = 0;
let previousBodyOverflow = '';

function lockBodyScroll(): void {
  if (typeof document === 'undefined') return;
  if (activeSheetCount === 0) {
    previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  activeSheetCount += 1;
}

function unlockBodyScroll(): void {
  if (typeof document === 'undefined') return;
  activeSheetCount = Math.max(0, activeSheetCount - 1);
  if (activeSheetCount === 0) {
    document.body.style.overflow = previousBodyOverflow;
  }
}

export interface SafeAreaBottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  maxWidthClass?: string;
  noPadding?: boolean;
  headerRight?: ReactNode;
  children: ReactNode;
  /** Optional aria-label when no visible title is supplied */
  ariaLabel?: string;
}

/**
 * Reusable accessible bottom sheet on mobile (`< md`) and centered modal on desktop (`>= md`).
 * Includes backdrop tap-to-close, Escape close, ref-counted body scroll lock,
 * drag handle indicator, and safe-area bottom inset padding.
 */
export function SafeAreaBottomSheet({
  isOpen,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'md:max-w-lg',
  noPadding = false,
  headerRight,
  children,
  ariaLabel,
}: SafeAreaBottomSheetProps) {
  const titleId = useId();

  useEffect(() => {
    if (!isOpen) return;
    lockBodyScroll();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      unlockBodyScroll();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
      aria-label={!title ? ariaLabel ?? 'Sheet dialog' : undefined}
    >
      {/* Dimmed backdrop */}
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="fixed inset-0 border-0 p-0 cursor-pointer"
        style={{
          backgroundColor: 'rgba(11, 16, 32, 0.56)',
          backdropFilter: 'blur(3px)',
          WebkitBackdropFilter: 'blur(3px)',
          minHeight: 'auto',
        }}
      />

      {/* Sheet / Modal surface */}
      <div
        className={`relative z-10 flex flex-col w-full ${maxWidthClass} max-h-[90dvh] rounded-t-3xl md:rounded-3xl border overflow-hidden`}
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
          color: 'var(--ink)',
          boxShadow: 'var(--shadow-sheet)',
          overscrollBehaviorY: 'contain',
        }}
      >
        {/* Subtle drag handle on mobile */}
        <div className="flex justify-center pt-2.5 pb-1 md:hidden shrink-0" aria-hidden="true">
          <span
            className="h-1.5 w-11 rounded-full"
            style={{ backgroundColor: 'var(--border-strong)' }}
          />
        </div>

        {/* Optional header */}
        {(title || headerRight) && (
          <div
            className="flex items-start justify-between gap-3 px-5 pt-2 pb-3.5 md:pt-4 border-b shrink-0"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="min-w-0 flex-1">
              {title && (
                <h2
                  id={titleId}
                  className="m-0 text-lg font-bold leading-snug truncate"
                  style={{ color: 'var(--ink)' }}
                >
                  {title}
                </h2>
              )}
              {subtitle && (
                <p
                  className="m-0 mt-0.5 text-xs truncate"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {subtitle}
                </p>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {headerRight}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="inline-flex items-center justify-center rounded-full w-9 h-9 border transition-colors cursor-pointer"
                style={{
                  backgroundColor: 'var(--surface-muted)',
                  borderColor: 'var(--border)',
                  color: 'var(--ink-secondary)',
                  minHeight: 'auto',
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Scrollable body with safe-area bottom inset */}
        <div
          className={`flex-1 overflow-y-auto ${noPadding ? '' : 'px-5 pt-4'}`}
          style={{
            overscrollBehaviorY: 'contain',
            WebkitOverflowScrolling: 'touch',
            paddingBottom: noPadding
              ? 'env(safe-area-inset-bottom, 0px)'
              : 'max(1.25rem, env(safe-area-inset-bottom, 0px))',
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
