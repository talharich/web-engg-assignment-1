import { Link } from 'react-router-dom';
import { Carpet } from './Ornament.jsx';

// Small shared building blocks.

export function Field({ id, label, error, children, hint }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && !error && <small className="field-hint">{hint}</small>}
      {error && <small className="field-err" id={`${id}-err`}>{error}</small>}
    </div>
  );
}

/** A form-level problem message under the submit button. */
export function Alert({ message }) {
  if (!message) return null;
  return <p className={`msg ${message.ok ? 'ok' : 'error'}`} role={message.ok ? 'status' : 'alert'}>{message.text}</p>;
}

export function Loading({ label = 'Loading...', rows = 3 }) {
  return (
    <div className="loading" aria-busy="true">
      <p className="state" role="status"><span className="spinner" aria-hidden="true" />{label}</p>
      {Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton" aria-hidden="true" />)}
    </div>
  );
}

/** An empty list, with the next thing to do. */
export function Empty({ title, children, action }) {
  return (
    <div className="empty">
      <Carpet name="nain-medallion" className="empty-art" />
      {title && <p className="empty-title">{title}</p>}
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="state error" role="alert">
      <p>{error?.message ?? 'Something went wrong.'}</p>
      {onRetry && <button type="button" className="small quiet" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function SeatBar({ taken, capacity, large }) {
  const full = taken >= capacity;
  return (
    <div className={`seats${large ? ' large' : ''}`}>
      <p><strong>{taken}</strong> of {capacity} seats taken</p>
      <div className={full ? 'bar full' : 'bar'} aria-hidden="true">
        <i style={{ '--w': `${Math.min(100, (taken / capacity) * 100)}%` }} />
      </div>
    </div>
  );
}

export function Tag({ children, tone = '' }) {
  return <span className={`tag ${tone}`}>{children}</span>;
}

/** Track name in its colour. The colour repeats on cards, the timetable and the summary. */
export function TrackChip({ track }) {
  return <span className="track-chip" data-track={track}>{track}</span>;
}

export function PageHead({ title, intro, children }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {intro && <p className="intro">{intro}</p>}
      </div>
      {children && <div className="page-head-actions">{children}</div>}
    </header>
  );
}

export function NotFound() {
  return (
    <div className="not-found">
      <Carpet name="hex-herati" className="nf-art" />
      <p className="big-404" aria-hidden="true">404</p>
      <h1>No such page</h1>
      <p>The address may be mistyped, or the session was deleted.</p>
      <Link className="button" to="/">Back to the programme</Link>
    </div>
  );
}
