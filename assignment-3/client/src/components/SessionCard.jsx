import { Link } from 'react-router-dom';
import { SeatBar, Tag, TrackChip } from './ui.jsx';
import { PatternSwatch } from './Ornament.jsx';
import { DAY_SHORT } from '../hooks.js';

/** One session in a list. Buttons come in as children so every page reuses the same row. */
export default function SessionCard({ session: s, flash, showStatus, showDay, children }) {
  return (
    <li className={`session${s.cancelled ? ' cancelled' : ''}${flash ? ' flash' : ''}`} data-track={s.track} data-id={s.id}>
      <PatternSwatch seed={s.id} className="session-swatch" />
      <div className="time">
        {showDay && <span className="time-day">{DAY_SHORT[s.day]}</span>}
        <span className="time-start">{s.start}</span>
        <span className="time-end">to {s.end}</span>
      </div>
      <div className="body">
        <h3><Link to={`/sessions/${s.id}`}>{s.title}</Link></h3>
        <p className="meta">{s.speaker} in {s.room?.name}</p>
        <p className="tags">
          <TrackChip track={s.track} />
          {showStatus && s.status === 'pending' && <Tag tone="pending">Awaiting review</Tag>}
          {showStatus && s.status === 'rejected' && <Tag tone="warn">Sent back</Tag>}
          {s.cancelled && <Tag tone="warn">Cancelled</Tag>}
          {!s.cancelled && s.full && <Tag tone="warn">Full</Tag>}
          {s.mine && <Tag tone="mine">Yours</Tag>}
          {s.registered && <Tag tone="booked">{s.mySeatLabel ? `Seat ${s.mySeatLabel}` : 'Booked'}</Tag>}
        </p>
        <p className="col-owner">Organised by {s.owner?.name}</p>
        {showStatus && s.status === 'rejected' && s.reviewNote && <p className="review-note">Chair&apos;s note. {s.reviewNote}</p>}
        {children && <div className="actions">{children}</div>}
      </div>
      {!s.cancelled && s.status === 'approved' && s.room && <SeatBar taken={s.taken} capacity={s.room.capacity} />}
    </li>
  );
}

/** Groups sessions under Day 1 / Day 2 headings. */
export function SessionList({ sessions, renderCard, dayNames }) {
  return [1, 2].map((d) => {
    const items = sessions.filter((s) => s.day === d);
    if (!items.length) return null;
    return (
      <section className="day-group" key={d} aria-labelledby={`day-${d}`}>
        <h2 id={`day-${d}`}><span className="day-num">{dayNames[d][0]}</span>{dayNames[d][1]}</h2>
        <ul className="sessions">{items.map((s, i) => renderCard(s, i))}</ul>
      </section>
    );
  });
}
