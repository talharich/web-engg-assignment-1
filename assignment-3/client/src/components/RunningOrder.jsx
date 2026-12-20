import { Link } from 'react-router-dom';
import { duration, minutes } from '../hooks.js';
import { PatternSwatch } from './Ornament.jsx';
import { SeatBar, Tag, TrackChip } from './ui.jsx';

/**
 * The day as a running order. Start times run down a spine; sessions that start together sit side by side,
 * so you can see what you would choose between. Each card carries its session's own pattern.
 */
export default function RunningOrder({ sessions, renderActions, flashId }) {
  const starts = [...new Set(sessions.map((s) => s.start))].sort();
  const items = [];
  let busyUntil = null;
  for (const start of starts) {
    const group = sessions.filter((s) => s.start === start);
    if (busyUntil && start > busyUntil && minutes(start) - minutes(busyUntil) >= 30) items.push({ gap: [busyUntil, start] });
    items.push({ start, group });
    const ends = group.filter((s) => !s.cancelled).map((s) => s.end);
    if (ends.length) busyUntil = [busyUntil, ...ends].filter(Boolean).sort().at(-1);
  }

  return (
    <ol className="run">
      {items.map((item) => (item.gap ? (
        <li key={`gap-${item.gap[0]}`} className="break">
          <span className="break-spine" aria-hidden="true" />
          <p>Break from {item.gap[0]} to {item.gap[1]}</p>
        </li>
      ) : (
        <li key={item.start} className="stop">
          <div className="stop-time">
            <span className="stop-clock">{item.start}</span>
            {item.group.length > 1 && <span className="stop-par">{item.group.length} at once</span>}
          </div>
          <div className="stop-cards" data-count={Math.min(item.group.length, 4)}>
            {item.group.map((s) => (
              <article key={s.id} data-track={s.track}
                className={`scard${s.cancelled ? ' cancelled' : ''}${s.id === flashId ? ' flash' : ''}${s.registered ? ' booked' : ''}`}>
                <PatternSwatch seed={s.id} className="scard-swatch" />
                <div className="scard-body">
                  <p className="scard-meta"><TrackChip track={s.track} /><span>Until {s.end}, {duration(s.start, s.end)}</span></p>
                  <h3><Link to={`/sessions/${s.id}`}>{s.title}</Link></h3>
                  <p className="scard-who">{s.speaker} in {s.room?.name}</p>
                  {(s.cancelled || s.full || s.mine || s.registered) && (
                    <p className="tags">
                      {s.cancelled && <Tag tone="warn">Cancelled</Tag>}
                      {!s.cancelled && s.full && <Tag tone="warn">Full</Tag>}
                      {s.mine && <Tag tone="mine">Yours</Tag>}
                      {s.registered && <Tag tone="booked">{s.mySeatLabel ? `Your seat ${s.mySeatLabel}` : 'Booked'}</Tag>}
                    </p>
                  )}
                  {!s.cancelled && s.room && <SeatBar taken={s.taken} capacity={s.room.capacity} />}
                  <p className="scard-owner">Organised by {s.owner?.name}</p>
                  {renderActions && <div className="actions">{renderActions(s)}</div>}
                </div>
              </article>
            ))}
          </div>
        </li>
      )))}
    </ol>
  );
}
