// Small shared building blocks: form field, messages, loading/empty/error states, seat bar, tags.

export function Field({ id, label, error, children, hint }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && !error && <small className="hint-small">{hint}</small>}
      {error && <small className="field-err" id={`${id}-err`}>{error}</small>}
    </div>
  );
}

/** Success or problem message. Pass null to show nothing. */
export function Alert({ message, tabIndex }) {
  if (!message) return <p className="msg" role="status" tabIndex={tabIndex} />;
  return (
    <p className={`msg ${message.ok ? 'ok' : 'error'}`} role={message.ok ? 'status' : 'alert'} tabIndex={tabIndex}>
      {message.text}
    </p>
  );
}

export function Loading({ label = 'Loading...', rows = 3 }) {
  return (
    <div aria-busy="true">
      <p className="state loading" role="status"><span className="spinner" aria-hidden="true" />{label}</p>
      {Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton" aria-hidden="true" />)}
    </div>
  );
}

export function Empty({ children }) {
  return <p className="empty">{children}</p>;
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="state error" role="alert">
      <p>{error?.message ?? 'Something went wrong.'}</p>
      {onRetry && <button type="button" className="small quiet" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function SeatBar({ taken, capacity }) {
  const full = taken >= capacity;
  return (
    <div className="seat-col">
      <p className="seats"><strong>{taken}</strong> of {capacity} seats taken</p>
      <div className={full ? 'bar full' : 'bar'} aria-hidden="true">
        <i style={{ '--w': `${Math.min(100, (taken / capacity) * 100)}%` }} />
      </div>
    </div>
  );
}

export function Tag({ children, tone = '' }) {
  return <span className={`tag ${tone}`}>{children}</span>;
}

export function PageHead({ title, children }) {
  return (
    <div className="page-head">
      <h2>{title}</h2>
      {children && <div className="page-head-actions">{children}</div>}
    </div>
  );
}
