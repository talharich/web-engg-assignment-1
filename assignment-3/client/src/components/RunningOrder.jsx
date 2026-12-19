import { Link } from 'react-router-dom';
import { duration, minutes } from '../hooks.js';
import { Frame, Initial, Rosette } from './Ornament.jsx';
import { Tag, TrackChip } from './ui.jsx';

/**
 * The day as a running order, printed like a theatre programme. Start times are engraved medallions on a
 * spine; sessions that start together sit side by side as cards, so you can see what you would choose between.
 * Gaps in the day are shown as intervals.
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
        <li key={`gap-${item.gap[0]}`} className="interval">
          <span className="interval-spine" aria-hidden="true" />
          <p><span className="interval-word">Interval</span> {item.gap[0]} to {item.gap[1]}, {duration(item.gap[0], item.gap[1])}</p>
        </li>
      ) : (
        <li key={item.start} className="stop">
          <div className="stop-time">
            <div className="medallion">
              <Rosette variant={1} />
              <span className="stop-clock">{item.start}</span>
            </div>
            {item.group.length > 1 && <span className="stop-par">{item.group.length} at once</span>}
          </div>
          <div className="stop-cards">
            {item.group.map((s) => {
              const left = s.room ? s.room.capacity - s.taken : 0;
              return (
                <article key={s.id} data-track={s.track}
                  className={`pcard${s.cancelled ? ' cancelled' : ''}${s.id === flashId ? ' flash' : ''}${s.registered ? ' booked' : ''}`}>
                  <Frame />
                  <Rosette variant={0} className="pcard-rosette" />
                  <header className="pcard-head">
                    <TrackChip track={s.track} />
                    <span>Until {s.end}, {duration(s.start, s.end)}</span>
                  </header>
                  <h3><Link to={`/sessions/${s.id}`}><Initial text={s.title} /></Link></h3>
                  <p className="pcard-with">with {s.speaker}</p>
                  <dl className="pcard-facts">
                    <div><dt>Room</dt><dd>{s.room?.name}</dd></div>
                    <div><dt>Seats left</dt><dd>{s.cancelled ? 'None' : left > 0 ? `${left} of ${s.room?.capacity}` : 'Full'}</dd></div>
                    <div className="wide"><dt>Organised by</dt><dd>{s.owner?.name}</dd></div>
                  </dl>
                  {!s.cancelled && s.room && (
                    <div className={`pcard-fill${s.full ? ' full' : ''}`} aria-hidden="true">
                      <i style={{ '--w': `${Math.min(100, (s.taken / s.room.capacity) * 100)}%` }} />
                    </div>
                  )}
                  {(s.cancelled || s.mine || s.registered) && (
                    <p className="tags">
                      {s.cancelled && <Tag tone="warn">Cancelled</Tag>}
                      {s.mine && <Tag tone="mine">Yours</Tag>}
                      {s.registered && <Tag tone="booked">{s.mySeatLabel ? `Your seat ${s.mySeatLabel}` : 'Booked'}</Tag>}
                    </p>
                  )}
                  {renderActions && <div className="actions">{renderActions(s)}</div>}
                </article>
              );
            })}
          </div>
        </li>
      )))}
    </ol>
  );
}
