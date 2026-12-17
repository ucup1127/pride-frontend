import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const ToastContext = createContext({
  success: () => {},
  error: () => {},
  info: () => {},
});

export function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  const dismiss = useCallback((id) => {
    const t = timersRef.current.get(id);
    if (t) {
      window.clearTimeout(t);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const push = useCallback(
    (message, variant = 'success') => {
      if (!message) return;
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, variant }]);
      const timerId = window.setTimeout(() => dismiss(id), 4500);
      timersRef.current.set(id, timerId);
    },
    [dismiss],
  );

  useEffect(() => () => {
    timersRef.current.forEach((timerId) => window.clearTimeout(timerId));
    timersRef.current.clear();
  }, []);

  const api = useMemo(
    () => ({
      success: (msg) => push(msg, 'success'),
      error: (msg) => push(msg, 'error'),
      info: (msg) => push(msg, 'info'),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toasts.length > 0 && (
        <div className="pride-toast-stack" role="region" aria-live="polite" aria-label="Notifikasi">
          {toasts.map((item) => (
            <div key={item.id} className={`pride-toast pride-toast--${item.variant}`}>
              <span className="pride-toast__icon" aria-hidden="true">
                {item.variant === 'error' ? '!' : item.variant === 'info' ? 'i' : '✓'}
              </span>
              <span className="pride-toast__text">{item.message}</span>
              <button
                type="button"
                className="pride-toast__close"
                aria-label="Tutup notifikasi"
                onClick={() => dismiss(item.id)}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

export function ConfirmDialog({
  open,
  eyebrow = 'KONFIRMASI',
  title,
  description,
  confirmLabel = 'Ya, lanjutkan',
  cancelLabel = 'Batal',
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}) {
  const cancelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    cancelRef.current?.focus();
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !busy) onCancel?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="pride-modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel?.();
      }}
    >
      <section
        className="pride-modal-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="pride-confirm-title"
        aria-describedby="pride-confirm-desc"
      >
        <div className="pride-modal-eyebrow">{eyebrow}</div>
        <h2 id="pride-confirm-title">{title}</h2>
        <p id="pride-confirm-desc">{description}</p>
        <div className="pride-modal-actions">
          <button
            ref={cancelRef}
            type="button"
            className="pride-modal-btn pride-modal-btn--cancel"
            disabled={busy}
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`pride-modal-btn ${danger ? 'pride-modal-btn--danger' : 'pride-modal-btn--primary'}`}
            disabled={busy}
            onClick={onConfirm}
          >
            {busy ? 'Memproses…' : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
