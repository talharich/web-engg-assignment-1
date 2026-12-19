import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const ConfirmContext = createContext(null);

/**
 * One themed <dialog> for the whole app.
 * const confirm = useConfirm();
 * const { ok, note } = await confirm({ title, text, okLabel, askNote: 'Reason' });
 */
export function ConfirmProvider({ children }) {
  const ref = useRef(null);
  const [opts, setOpts] = useState(null);
  const [note, setNote] = useState('');
  const resolver = useRef(null);

  const confirm = useCallback((options) => new Promise((resolve) => {
    resolver.current = resolve;
    setNote('');
    setOpts(options);
  }), []);

  useEffect(() => {
    if (opts && !ref.current.open) ref.current.showModal();
  }, [opts]);

  const finish = (ok) => {
    ref.current.close();
    resolver.current?.({ ok, note: note.trim() });
    resolver.current = null;
    setOpts(null);
  };

  const noteTooShort = opts?.askNote && note.trim().length < 5;

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <dialog ref={ref} aria-labelledby="confirm-h" onCancel={(e) => { e.preventDefault(); finish(false); }}>
        {opts && (
          <form method="dialog" onSubmit={(e) => { e.preventDefault(); if (!noteTooShort) finish(true); }}>
            <h2 id="confirm-h">{opts.title}</h2>
            <p>{opts.text}</p>
            {opts.askNote && (
              <div className="field">
                <label htmlFor="confirm-note">{opts.askNote}</label>
                <textarea id="confirm-note" rows="3" maxLength="200" value={note} onChange={(e) => setNote(e.target.value)} required minLength="5" />
              </div>
            )}
            <div className="dlg-actions">
              <button type="button" className="quiet" autoFocus onClick={() => finish(false)}>{opts.keepLabel ?? 'Keep it'}</button>
              <button type="submit" className="ghost" disabled={noteTooShort}>{opts.okLabel ?? 'Confirm'}</button>
            </div>
          </form>
        )}
      </dialog>
    </ConfirmContext.Provider>
  );
}

export const useConfirm = () => useContext(ConfirmContext);
