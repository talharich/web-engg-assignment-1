import { Link } from 'react-router-dom';
import { rosette, waveBand } from '../guilloche.js';
import { DAY_SHORT, duration } from '../hooks.js';
import { seatRow, seatNumber } from '../seats.js';

/** A stable five-digit serial number for a booking, from the session id. */
const serial = (id) => String([...String(id)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 100000, 7)).padStart(5, '0');

function Rosette({ variant, className }) {
  return (
    <svg className={className} viewBox="-125 -125 250 250" aria-hidden="true" focusable="false">
      {rosette(variant).map((d, i) => <path key={i} d={d} />)}
    </svg>
  );
}

/**
 * An engraved admission ticket: guilloché rosette and band, an illuminated initial,
 * the seat in a printed grid, and a perforated stub.
 */
export default function Ticket({ session: s }) {
  const [first, ...rest] = s.title;
  const seat = s.mySeatLabel;
  const no = serial(s.id);

  return (
    <div className="ticket-wrap">
      <article className={`ticket${s.cancelled ? ' void' : ''}`} data-track={s.track} aria-label={`Ticket for ${s.title}${seat ? `, seat ${seat}` : ''}`}>
        <div className="ticket-main">
          <div className="ticket-frame" aria-hidden="true"><i /><i /><i /><i /></div>
          <Rosette variant={0} className="ticket-rosette" />
          <p className="microprint" aria-hidden="true">{'campus conference scheduler twelve and thirteen november two thousand twenty six '.repeat(4)}</p>

          <header className="ticket-head">
            <span>Campus Conference</span>
            <span className="ticket-no">No. {no}</span>
          </header>

          <h2 className="ticket-title">
            <Link to={`/sessions/${s.id}`} aria-label={s.title}>
              <span className="initial" aria-hidden="true">{first}</span>{rest.join('')}
            </Link>
          </h2>
          <p className="ticket-with">with {s.speaker}</p>

          <dl className="ticket-grid">
            <div><dt>Day</dt><dd>{DAY_SHORT[s.day]}</dd></div>
            <div><dt>Doors</dt><dd>{s.start}</dd></div>
            <div><dt>Length</dt><dd>{duration(s.start, s.end)}</dd></div>
            <div className="wide"><dt>Room</dt><dd>{s.room?.name}</dd></div>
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
