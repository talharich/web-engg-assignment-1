import { createContext, useCallback, useContext, useState } from 'react';

const ToastContext = createContext(() => {});

/** Short confirmations and problems after an action, announced to screen readers. */
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback(({ ok, text }) => {
    const id = Date.now() + Math.random();
    setItems((list) => [...list.slice(-2), { id, ok, text }]);
    setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), ok ? 4500 : 8000);
  }, []);
  const dismiss = (id) => setItems((list) => list.filter((t) => t.id !== id));

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast ${t.ok ? 'ok' : 'error'}`}>
            <p>{t.text}</p>
            <button type="button" className="toast-close" aria-label="Dismiss" onClick={() => dismiss(t.id)}>×</button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
