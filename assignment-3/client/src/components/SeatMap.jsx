import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useApi } from '../hooks.js';
import { useAuth } from '../auth.jsx';
import { seatGrid, seatLabel } from '../seats.js';
import { useAction } from './SessionActions.jsx';
import { ErrorState, Loading } from './ui.jsx';
import { Frame, Rosette } from './Ornament.jsx';

/** A theatre proscenium: draped curtains, a scalloped valance and the stage floor. */
function Proscenium({ label }) {
  const swags = Array.from({ length: 12 }, (_, i) => `M${(40 + i * 43.3).toFixed(1)} 14 q21.65 20 43.3 0 Z`).join(' ');
  return (
    <svg className="proscenium" viewBox="0 0 600 130" aria-hidden="true" focusable="false">
      <path className="arch" d="M14 130 V40 Q14 6 60 6 H540 Q586 6 586 40 V130" />
      <rect className="backwall" x="24" y="10" width="552" height="96" />
      <path className="curtain" d="M24 10 H112 Q90 52 104 90 Q86 100 92 126 H24 Z" />
      <path className="curtain" d="M576 10 H488 Q510 52 496 90 Q514 100 508 126 H576 Z" />
      <path className="fold" d="M46 12 Q40 70 48 126 M68 12 Q60 70 70 126 M90 12 Q78 60 86 92" />
      <path className="fold" d="M554 12 Q560 70 552 126 M532 12 Q540 70 530 126 M510 12 Q522 60 514 92" />
      <circle className="tieback" cx="101" cy="92" r="4" />
      <circle className="tieback" cx="499" cy="92" r="4" />
      <rect className="valance" x="24" y="6" width="552" height="9" />
      <path className="valance" d={swags} />
      <path className="swag-line" d={swags.replace(/ Z/g, '')} />
      <path className="floor" d="M104 104 H496 L540 128 H60 Z" />
      <text x="300" y="122" textAnchor="middle">{label}</text>
    </svg>
  );
}

/** One chair, drawn once and reused by every seat. */
function ChairSymbol() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <symbol id="chair" viewBox="0 0 24 24">
        <path className="chair-back" d="M5 13 V5 Q5 1.5 12 1.5 Q19 1.5 19 5 V13 Z" />
        <rect className="chair-seat" x="3.5" y="12.5" width="17" height="6.5" rx="2" />
        <rect className="chair-arm" x="1" y="10" width="3.2" height="11.5" rx="1.4" />
        <rect className="chair-arm" x="19.8" y="10" width="3.2" height="11.5" rx="1.4" />
      </symbol>
    </svg>
  );
}

/**
 * Interactive seat plan of the session's room. Attendees pick a free seat and book it,
 * or move to another seat later. Arrow keys move between seats, Enter or Space picks one.
 */
export default function SeatMap({ session: s, onChanged }) {
  const { user } = useAuth();
  const seats = useApi(`/sessions/${s.id}/seats?t=${s.taken}`);
  const [picked, setPicked] = useState(null);
  const [draft, setDraft] = useState(null);   // organiser's unsaved held seats
  const [note, setNote] = useState(null);
  const refs = useRef([]);
  const [busy, run] = useAction(() => { setPicked(null); setDraft(null); setNote(null); seats.reload(); onChanged?.(); });

  if (seats.error) return <ErrorState error={seats.error} onRetry={seats.reload} />;
  if (!seats.data) return <Loading label="Loading the seat plan..." rows={1} />;

  const { capacity, taken, mine, reserved = [], reservedFor } = seats.data;
  const takenSet = new Set(taken);
  const holding = s.canManage && !s.cancelled;
  const heldSet = new Set(holding && draft ? draft : reserved);
  const heldChanged = holding && draft !== null
    && (draft.length !== reserved.length || draft.some((n) => !reserved.includes(n)) || (note ?? reservedFor ?? '') !== (reservedFor ?? ''));
  const { cols, rows, aisleAfter } = seatGrid(capacity);
  const stage = capacity > 30 ? 'Stage' : capacity > 16 ? 'Lectern' : 'Screen';
  const canPick = !!user && !s.canManage && !s.cancelled;
  const free = capacity - taken.length - reserved.length;
  const focusable = picked ?? mine ?? Array.from({ length: capacity }, (_, i) => i + 1).find((n) => !takenSet.has(n) && (holding || !heldSet.has(n))) ?? 1;

  function onKey(e, n) {
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = n + step;
    if (next >= 1 && next <= capacity) refs.current[next]?.focus();
  }
  function choose(n) {
    if (holding) {
      if (takenSet.has(n)) return;
      const now = draft ?? reserved;
      setDraft(now.includes(n) ? now.filter((x) => x !== n) : [...now, n].sort((a, b) => a - b));
      return;
    }
    if (!canPick || heldSet.has(n) || (takenSet.has(n) && n !== mine)) return;
    setPicked(n === mine ? null : n);
  }

  const status = (n) => (n === mine ? 'yours' : takenSet.has(n) ? 'taken' : heldSet.has(n) ? 'held' : n === picked ? 'picked' : 'free');
  const saidAs = { yours: 'your seat', taken: 'taken', held: `held${reservedFor ? ` for ${reservedFor}` : ' for guests'}`, picked: 'picked', free: 'free' };
  const arc = capacity > 30;   // the auditorium curves around the stage

  const shown = picked ?? mine;
  let stubNote;
  let actions = null;
  if (!user) {
    stubNote = <>Seats are chosen by attendees. <Link to="/login" state={{ from: `/sessions/${s.id}` }}>Sign in</Link> or <Link to="/signup">create an account</Link> to pick yours.</>;
  } else if (holding) {
    const count = heldSet.size;
    stubNote = count
      ? `${count} seat${count === 1 ? '' : 's'} held. Click free seats to hold more, or a held seat to release it.`
      : 'Click free seats to hold them for guests. Attendees cannot book held seats.';
    actions = (
      <>
        <label className="stub-field">
          <span>Held for</span>
          <input type="text" maxLength={60} placeholder="Guest speakers" value={note ?? reservedFor ?? ''}
            onChange={(e) => { setNote(e.target.value); if (draft === null) setDraft(reserved); }} />
        </label>
        <button type="button" disabled={!!busy || !heldChanged}
          onClick={() => run('hold', () => api(`/sessions/${s.id}/reserved`, { method: 'PUT', body: { seats: [...heldSet], note: (note ?? reservedFor ?? '').trim() } }))}>
          {busy === 'hold' ? 'Saving...' : 'Save held seats'}
        </button>
        {heldChanged && <button type="button" className="quiet" onClick={() => { setDraft(null); setNote(null); }}>Undo changes</button>}
      </>
    );
  } else if (s.canManage) {
    stubNote = 'This session is cancelled, so the plan is for viewing.';
  } else if (mine) {
    stubNote = picked ? `Move from ${seatLabel(mine, capacity)} to ${seatLabel(picked, capacity)}?` : 'Your seat is marked in orange. Pick another free seat to move.';
    actions = (
      <>
        {picked && (
          <button type="button" disabled={!!busy} onClick={() => run('move', () => api(`/sessions/${s.id}/registrations/me`, { method: 'PATCH', body: { seat: picked } }))}>
            {busy === 'move' ? 'Moving...' : `Move to ${seatLabel(picked, capacity)}`}
          </button>
        )}
        <button type="button" className="quiet" disabled={!!busy}
          onClick={() => run('leave', () => api(`/sessions/${s.id}/registrations/me`, { method: 'DELETE' }), `You left "${s.title}".`)}>
          {busy === 'leave' ? 'Leaving...' : 'Give up my seat'}
        </button>
      </>
    );
  } else if (!free) {
    stubNote = 'Every seat is taken or held.';
  } else {
    stubNote = picked ? 'Seat kept for you until you book or pick another.' : `${free} of ${capacity} seats are free. Pick one on the plan.`;
    actions = (
      <button type="button" disabled={!!busy} onClick={() => run('book', () => api(`/sessions/${s.id}/registrations`, { method: 'POST', body: picked ? { seat: picked } : {} }))}>
        {busy ? 'Booking...' : picked ? `Book seat ${seatLabel(picked, capacity)}` : 'Book any free seat'}
      </button>
    );
  }

  return (
    <div className="seatmap">
      <ChairSymbol />
      <div className="theatre" data-track={s.track}>
        <Frame />
        <Proscenium label={stage} />
        <div role="group" aria-label={`Seats in ${seats.data.room}. ${free} of ${capacity} free.${reserved.length ? ` ${reserved.length} held for guests.` : ''}`} className="seat-rows">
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
                    aria-label={`Seat ${label}, ${saidAs[st]}`}
                    aria-pressed={holding ? st === 'held' : st === 'picked' || st === 'yours'}
                    aria-disabled={st === 'taken' || (!holding && (st === 'held' || !canPick)) || undefined}
                    title={st === 'held' ? `${label}, ${saidAs.held}` : label}
                    onClick={() => choose(n)} onKeyDown={(e) => onKey(e, n)}
                  >
                    <svg aria-hidden="true" focusable="false"><use href="#chair" /></svg>
                    <span aria-hidden="true">{c + 1}</span>
                  </button>
                );
              })}
              <span className="row-name" aria-hidden="true">{String.fromCharCode(65 + r)}</span>
            </div>
          ))}
          <div className="seat-row seat-nums" aria-hidden="true">
            <span className="row-name" />
            {Array.from({ length: cols }, (_, c) => (
              <span key={c} className={`seat-num${c === aisleAfter - 1 ? ' before-aisle' : ''}`}>{c + 1}</span>
            ))}
            <span className="row-name" />
          </div>
        </div>
        <ul className="seat-key" aria-label="Key">
          {[['free', 'Free'], ['taken', 'Taken'], (holding || heldSet.size > 0) && ['held', reservedFor ? `Held for ${reservedFor}` : 'Held for guests'], canPick && ['picked', 'Picked'], mine && ['yours', 'Yours']].filter(Boolean).map(([k, t]) => (
            <li key={k}><span className={`seat ${k}`}><svg aria-hidden="true"><use href="#chair" /></svg></span>{t}</li>
          ))}
        </ul>
      </div>

      <div className="seat-stub" data-track={s.track} aria-live="polite">
        <Rosette variant={1} className="stub-rosette" />
        <p className="admit">{holding ? 'Held for guests' : mine && !picked ? 'Your seat' : 'Admit one'}</p>
        <p className="stub-seat">{holding ? heldSet.size : shown ? seatLabel(shown, capacity) : 'Any'}</p>
        <p className="stub-room">{seats.data.room}</p>
        <p className="stub-note">{stubNote}</p>
        {actions && <div className="stub-actions">{actions}</div>}
      </div>
    </div>
  );
}
