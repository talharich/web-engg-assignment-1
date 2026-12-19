import { Link } from 'react-router-dom';
import { duration, minutes } from '../hooks.js';
import { SeatBar, Tag, TrackChip } from './ui.jsx';

/**
 * The day as a running order. Time runs down a spine; sessions that start together sit side by side
 * as columns, so you can see what you would have to choose between. Gaps in the day are labelled.
 */
export default function RunningOrder({ sessions, renderActions, flashId }) {
  const starts = [...new Set(sessions.map((s) => s.start))].sort();
  const items = [];
  let busyUntil = null;
  for (const start of starts) {
    const group = sessions.filter((s) => s.start === start);
    if (busyUntil && start > busyUntil && minutes(start) - minutes(busyUntil) >= 30) {
      items.push({ gap: [busyUntil, start] });
    }
    items.push({ start, group });
    const ends = group.filter((s) => !s.cancelled).map((s) => s.end);
    if (ends.length) busyUntil = [busyUntil, ...ends].filter(Boolean).sort().at(-1);
  }

  return (
    <ol className="run">
      {items.map((item) => (item.gap ? (
        <li key={`gap-${item.gap[0]}`} className="run-gap">
          <span className="gap-time" aria-hidden="true" />
          <p>Nothing on from {item.gap[0]} to {item.gap[1]}, a {duration(item.gap[0], item.gap[1])} break.</p>
        </li>
      ) : (
        <li key={item.start} className="stop">
          <div className="stop-time">
            <span className="stop-clock">{item.start}</span>
            {item.group.length > 1 && <span className="stop-par">{item.group.length} at once</span>}
          </div>
          <div className="stop-cols">
            {item.group.map((s) => (
              <article key={s.id} className={`col${s.cancelled ? ' cancelled' : ''}${s.id === flashId ? ' flash' : ''}`} data-track={s.track}>
                <p className="col-until">Until {s.end}, {duration(s.start, s.end)}</p>
                <h3><Link to={`/sessions/${s.id}`}>{s.title}</Link></h3>
                <p className="col-who">{s.speaker} in {s.room?.name}</p>
                <p className="tags">
                  <TrackChip track={s.track} />
                  {s.cancelled && <Tag tone="warn">Cancelled</Tag>}
                  {!s.cancelled && s.full && <Tag tone="warn">Full</Tag>}
                  {s.mine && <Tag tone="mine">Yours</Tag>}
                  {s.registered && <Tag tone="booked">{s.mySeatLabel ? `Seat ${s.mySeatLabel}` : 'Booked'}</Tag>}
                </p>
                <p className="col-owner">Organised by {s.owner?.name}</p>
                {!s.cancelled && s.room && <SeatBar taken={s.taken} capacity={s.room.capacity} />}
                {renderActions && <div className="actions">{renderActions(s)}</div>}
              </article>
            ))}
          </div>
        </li>
      )))}
    </ol>
  );
}
