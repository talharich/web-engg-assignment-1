import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useApi } from '../hooks.js';
import { useAuth } from '../auth.jsx';
import { seatGrid, seatLabel } from '../seats.js';
import { useAction } from './SessionActions.jsx';
import { ErrorState, Loading } from './ui.jsx';

/**
 * Interactive seat plan of the session's room. Attendees pick a free seat and book it,
 * or move to another seat later. Arrow keys move between seats, Enter or Space picks one.
 */
export default function SeatMap({ session: s, onChanged }) {
  const { user } = useAuth();
  const seats = useApi(`/sessions/${s.id}/seats?t=${s.taken}`);
  const [picked, setPicked] = useState(null);
  const refs = useRef([]);
  const [busy, run] = useAction(() => { setPicked(null); seats.reload(); onChanged?.(); });

  if (seats.error) return <ErrorState error={seats.error} onRetry={seats.reload} />;
  if (!seats.data) return <Loading label="Loading the seat plan..." rows={1} />;

  const { capacity, taken, mine } = seats.data;
  const takenSet = new Set(taken);
  const { cols, rows, aisleAfter } = seatGrid(capacity);
  const stage = capacity > 30 ? 'Stage' : capacity > 16 ? 'Front of the room' : 'Screen';
  const canPick = !!user && !s.canManage && !s.cancelled;
  const free = capacity - taken.length;
  const focusable = picked ?? mine ?? Array.from({ length: capacity }, (_, i) => i + 1).find((n) => !takenSet.has(n)) ?? 1;

  function onKey(e, n) {
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = n + step;
    if (next >= 1 && next <= capacity) refs.current[next]?.focus();
  }
  function choose(n) {
    if (!canPick || (takenSet.has(n) && n !== mine)) return;
    setPicked(n === mine ? null : n);
  }

  const status = (n) => (n === mine ? 'yours' : takenSet.has(n) ? 'taken' : n === picked ? 'picked' : 'free');
  const arc = capacity > 30;   // the auditorium curves around the stage

  let panel;
  if (!user) {
    panel = <p>Seats are picked by attendees. <Link to="/login" state={{ from: `/sessions/${s.id}` }}>Sign in</Link> or <Link to="/signup">create an account</Link> to choose yours.</p>;
  } else if (s.canManage) {
    panel = <p>You organise this session, so the plan is read-only. Filled seats are booked.</p>;
  } else if (mine) {
    panel = (
      <>
        <p className="seat-now">Your seat<strong>{seatLabel(mine, capacity)}</strong></p>
        {picked
          ? <button type="button" disabled={!!busy} onClick={() => run('move', () => api(`/sessions/${s.id}/registrations/me`, { method: 'PATCH', body: { seat: picked } }))}>
              {busy ? 'Moving...' : `Move to ${seatLabel(picked, capacity)}`}
            </button>
          : <p className="muted">Pick another free seat to move.</p>}
        <button type="button" className="quiet" disabled={!!busy}
          onClick={() => run('leave', () => api(`/sessions/${s.id}/registrations/me`, { method: 'DELETE' }), `You left "${s.title}".`)}>
          {busy === 'leave' ? 'Leaving...' : 'Leave session'}
        </button>
      </>
    );
  } else if (!free) {
    panel = <p>Every seat is taken.</p>;
  } else {
    panel = (
      <>
        <p className="seat-now">{picked ? <>Seat<strong>{seatLabel(picked, capacity)}</strong></> : <>Pick a seat<span className="muted">{free} free</span></>}</p>
        <button type="button" disabled={!!busy} onClick={() => run('book', () => api(`/sessions/${s.id}/registrations`, { method: 'POST', body: picked ? { seat: picked } : {} }))}>
          {busy ? 'Booking...' : picked ? `Book seat ${seatLabel(picked, capacity)}` : 'Book any free seat'}
        </button>
      </>
    );
  }

  return (
    <div className="seatmap">
      <div className="seat-plan">
        <div className={`stage${arc ? ' arc' : ''}`}>{stage}</div>
        <div role="group" aria-label={`Seats in ${seats.data.room}. ${free} of ${capacity} free.`} className="seat-rows">
          {Array.from({ length: rows }, (_, r) => (
            <div className="seat-row" key={r}>
              <span className="row-name" aria-hidden="true">{String.fromCharCode(65 + r)}</span>
              {Array.from({ length: cols }, (_, c) => {
                const n = r * cols + c + 1;
                if (n > capacity) return <span key={c} className="seat-gap" />;
                const st = status(n);
                const label = seatLabel(n, capacity);
                const lift = arc ? -Math.round(((c - (cols - 1) / 2) ** 2) * 0.5) : 0;
                return (
                  <button
                    key={c} type="button" ref={(el) => { refs.current[n] = el; }}
                    className={`seat ${st}${c === aisleAfter - 1 ? ' before-aisle' : ''}`}
                    style={lift ? { '--lift': `${lift}px` } : undefined}
                    tabIndex={n === focusable ? 0 : -1}
                    aria-label={`Seat ${label}, ${st === 'yours' ? 'your seat' : st === 'taken' ? 'taken' : st === 'picked' ? 'picked' : 'free'}`}
                    aria-pressed={st === 'picked' || st === 'yours'}
                    aria-disabled={st === 'taken' || !canPick || undefined}
                    title={label}
                    onClick={() => choose(n)} onKeyDown={(e) => onKey(e, n)}
                  >
                    <span aria-hidden="true">{c + 1}</span>
                  </button>
                );
              })}
              <span className="row-name" aria-hidden="true">{String.fromCharCode(65 + r)}</span>
            </div>
          ))}
        </div>
        <ul className="seat-key" aria-label="Key">
          <li><i className="seat free" />Free</li>
          <li><i className="seat taken" />Taken</li>
          {canPick && <li><i className="seat picked" />Picked</li>}
          {mine && <li><i className="seat yours" />Yours</li>}
        </ul>
      </div>
      <div className="seat-panel" aria-live="polite">{panel}</div>
    </div>
  );
}
