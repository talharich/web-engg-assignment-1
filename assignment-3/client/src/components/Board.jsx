import { Link, useNavigate } from 'react-router-dom';
import { DAY_NAME, minutes, clock } from '../hooks.js';

const FIRST = 8 * 60;      // 08:00
const LAST = 18 * 60;      // 18:00
const STEP = 15;           // one grid row per quarter hour
const row = (t) => 2 + (minutes(t) - FIRST) / STEP;   // row 1 is the room header

/**
 * Timetable board: one column per room, time running down, like the sign outside a lecture hall.
 * Organisers and the chair can click an empty half hour to propose a session there.
 */
export default function Board({ sessions, rooms, day, onDayChange, canPropose }) {
  const navigate = useNavigate();
  const daySessions = sessions.filter((s) => s.day === day);
  const hours = Array.from({ length: (LAST - FIRST) / 60 }, (_, i) => FIRST + i * 60);
  const halfHours = Array.from({ length: (LAST - FIRST) / 30 }, (_, i) => FIRST + i * 30);

  const busy = (roomId, start) => daySessions.some((s) => !s.cancelled && s.room?.id === roomId
    && minutes(s.start) < start + 30 && minutes(s.end) > start);

  return (
    <div className="board">
      <div className="board-tabs" role="tablist" aria-label="Day">
        {[1, 2].map((d) => (
          <button key={d} type="button" role="tab" id={`tab-${d}`} aria-selected={day === d} aria-controls="board-panel"
            className={day === d ? 'on' : ''} onClick={() => onDayChange(d)}>
            <span className="tab-day">{DAY_NAME[d][0]}</span> {DAY_NAME[d][1]}
          </button>
        ))}
      </div>

      <div className="board-scroll" id="board-panel" role="tabpanel" aria-labelledby={`tab-${day}`} tabIndex={0}>
        <div className="board-grid" style={{ '--rooms': rooms.length }}>
          <div className="board-corner" aria-hidden="true" />
          {rooms.map((r, i) => (
            <div key={r.id} className="board-room" style={{ gridColumn: i + 2 }}>
              <strong>{r.name}</strong><span>{r.capacity} seats</span>
            </div>
          ))}

          {hours.map((h) => (
            <div key={h} className="board-hour" style={{ gridRow: `${row(clock(h))} / span 4` }} aria-hidden="true">
              <span>{clock(h)}</span>
            </div>
          ))}
          {hours.map((h) => (
            <div key={`line-${h}`} className="board-line" style={{ gridRow: `${row(clock(h))} / span 4` }} aria-hidden="true" />
          ))}

          {canPropose && rooms.map((r, i) => halfHours.filter((m) => !busy(r.id, m)).map((m) => (
            <button
              key={`${r.id}-${m}`} type="button" className="board-slot" tabIndex={-1} aria-hidden="true"
              style={{ gridColumn: i + 2, gridRow: `${row(clock(m))} / span 2` }}
              onClick={() => navigate(`/sessions/new?day=${day}&room=${r.id}&start=${clock(m)}`)}
            >
              <span>Propose {clock(m)}</span>
            </button>
          )))}

          {daySessions.map((s) => {
            const col = rooms.findIndex((r) => r.id === s.room?.id) + 2;
            const short = minutes(s.end) - minutes(s.start) <= 45;
            return (
              <Link
                key={s.id} to={`/sessions/${s.id}`} data-track={s.track}
                className={`board-session${s.cancelled ? ' cancelled' : ''}${s.full ? ' full' : ''}${s.registered ? ' booked' : ''}${short ? ' short' : ''}`}
                style={{ gridColumn: col, gridRow: `${row(s.start)} / ${row(s.end)}` }}
                aria-label={`${s.title}, ${s.speaker}, ${s.start} to ${s.end}, ${s.room?.name}${s.cancelled ? ', cancelled' : ''}${s.registered ? ', you are booked' : ''}`}
              >
                <span className="bs-time">{s.start} to {s.end}</span>
                <span className="bs-title">{s.title}</span>
                {!short && <span className="bs-speaker">{s.speaker}</span>}
                <span className="bs-seats">{s.cancelled ? 'Cancelled' : `${s.taken}/${s.room?.capacity}`}</span>
              </Link>
            );
          })}
        </div>
      </div>
      {canPropose && <p className="board-hint">Click an empty half hour to propose a session in that room and time.</p>}
    </div>
  );
}
