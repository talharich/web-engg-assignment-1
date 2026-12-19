import { Link } from 'react-router-dom';
import { waveBand } from '../guilloche.js';
import { DAY_SHORT, duration } from '../hooks.js';
import { seatRow, seatNumber } from '../seats.js';
import { Frame, Initial, Rosette } from './Ornament.jsx';

/** A stable five-digit serial number for a booking, from the session id. */
export const serial = (id) => String([...String(id)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 100000, 7)).padStart(5, '0');

/**
 * An engraved admission ticket: guilloché rosette and band, an illuminated initial,
 * the seat in a printed grid, and a perforated stub (at the side, or along the bottom on phones).
 */
export default function Ticket({ session: s }) {
  const seat = s.mySeatLabel;
  const no = serial(s.id);

  return (
    <div className="ticket-wrap">
      <article className={`ticket${s.cancelled ? ' void' : ''}`} data-track={s.track} aria-label={`Ticket for ${s.title}${seat ? `, seat ${seat}` : ''}`}>
        <div className="ticket-main">
          <Frame />
          <Rosette variant={0} className="ticket-rosette" />
          <p className="microprint" aria-hidden="true">{'campus conference scheduler twelve and thirteen november two thousand twenty six '.repeat(4)}</p>

          <header className="ticket-head">
            <span>Campus Conference</span>
            <span className="ticket-no">No. {no}</span>
          </header>

          <h2 className="ticket-title"><Link to={`/sessions/${s.id}`}><Initial text={s.title} /></Link></h2>
          <p className="ticket-with">with {s.speaker}</p>

          <dl className="ticket-grid">
            <div><dt>Day</dt><dd>{DAY_SHORT[s.day]}</dd></div>
            <div><dt>Doors</dt><dd>{s.start}</dd></div>
            <div><dt>Length</dt><dd>{duration(s.start, s.end)}</dd></div>
            <div><dt>Room</dt><dd>{s.room?.name}</dd></div>
            <div><dt>Row</dt><dd>{seat ? seatRow(seat) : 'Any'}</dd></div>
            <div><dt>Seat</dt><dd>{seat ? seatNumber(seat) : 'Free'}</dd></div>
          </dl>

          <svg className="ticket-band" viewBox="0 0 600 36" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            {waveBand().map((d, i) => <path key={i} d={d} />)}
          </svg>
          {s.cancelled && <p className="void-stamp">Cancelled</p>}
        </div>

        <div className="ticket-stub">
          <Rosette variant={1} className="stub-rosette" />
          <p className="admit">Admit one</p>
          <p className="stub-seat">{seat ?? 'Free seating'}</p>
          <p className="stub-time">{DAY_SHORT[s.day]}, {s.start}</p>
          <p className="stub-no">No. {no}</p>
        </div>
      </article>
    </div>
  );
}
