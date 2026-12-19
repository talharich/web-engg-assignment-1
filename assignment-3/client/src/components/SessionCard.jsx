import { SeatBar, Tag } from './ui.jsx';

const STATUS_TONE = { pending: 'pending', rejected: 'warn' };

/** One session in a list. Buttons are passed in as children, so every page reuses the same card. */
export default function SessionCard({ session: s, flash, showStatus, children, index = 0 }) {
  return (
    <li className={`session${s.cancelled ? ' cancelled' : ''}${flash ? ' flash' : ''}`} data-id={s.id} style={{ '--i': index }}>
      <div className="time">{s.start}<small>to {s.end}</small></div>
      <div className="body">
        <h4>{s.title}</h4>
        <p className="meta">
          {s.speaker} in {s.room?.name} <Tag>{s.track}</Tag>
          {showStatus && s.status !== 'approved' && <Tag tone={STATUS_TONE[s.status]}>{s.status === 'pending' ? 'Awaiting review' : 'Rejected'}</Tag>}
          {s.cancelled ? <Tag tone="warn">Cancelled</Tag> : s.full && <Tag tone="warn">Full</Tag>}
          {s.mine && <Tag tone="mine">Yours</Tag>}
          {s.registered && <Tag tone="booked">Booked</Tag>}
        </p>
        <p className="owner">Organised by {s.owner?.name}</p>
        {showStatus && s.status === 'rejected' && s.reviewNote && <p className="review-note">Chair&apos;s note: {s.reviewNote}</p>}
        {children && <div className="actions">{children}</div>}
      </div>
      {!s.cancelled && s.room && <SeatBar taken={s.taken} capacity={s.room.capacity} />}
    </li>
  );
}

/** Groups sessions under Day 1 / Day 2 headings. */
export function SessionList({ sessions, renderCard, dayNames }) {
  return [1, 2].map((d) => {
    const items = sessions.filter((s) => s.day === d);
    if (!items.length) return null;
    return (
      <section className="day-group" key={d}>
        <h3>{dayNames[d][0]}<span>{dayNames[d][1]}</span></h3>
        <ul className="sessions">{items.map((s, i) => renderCard(s, i))}</ul>
      </section>
    );
  });
}
