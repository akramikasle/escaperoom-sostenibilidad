import { useRoom } from '../store';

export function Toasts() {
  const toasts = useRoom((state) => state.toasts);
  const removeToast = useRoom((state) => state.removeToast);
  if (!toasts.length) return null;
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <button
          key={toast.id}
          className={`toast toast-${toast.kind}`}
          onClick={() => removeToast(toast.id)}
          title="Cerrar aviso"
        >
          <span className="toast-icon">
            {toast.kind === 'success' ? '✓' : toast.kind === 'error' ? '!' : 'i'}
          </span>
          <span>{toast.text}</span>
        </button>
      ))}
    </div>
  );
}
