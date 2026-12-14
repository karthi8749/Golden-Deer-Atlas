import React, { useEffect, useId, useRef } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export const ConfirmModal: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, message, confirmLabel = 'Confirm', danger = true, onConfirm, onCancel }) => {
  const titleId = useId();
  const descId = useId();
  const cancelBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    cancelBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px] gd-dialog-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className="w-full max-w-md rounded-2xl border p-5 shadow-xl space-y-4 gd-dialog-panel"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: danger ? 'rgba(185,28,28,0.12)' : 'var(--gd-gold-soft)',
                color: danger ? 'var(--gd-danger)' : 'var(--gd-gold-strong)',
              }}
            >
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h3 id={titleId} className="text-base font-semibold">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl hover:opacity-75 cursor-pointer shrink-0 -mr-2 -mt-2"
            style={{ color: 'var(--gd-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p id={descId} className="text-sm leading-relaxed" style={{ color: 'var(--gd-muted)' }}>
          {message}
        </p>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-4 py-2 rounded-xl border text-xs font-medium cursor-pointer"
            style={{ borderColor: 'var(--gd-border)' }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
            style={{ backgroundColor: danger ? '#B91C1C' : 'var(--gd-navy)' }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
