import { useEffect } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useApi, DAY_NAME, duration } from '../hooks.js';
import { toICS, toCSV, download, slug } from '../calendar.js';
import { ManageActions } from '../components/SessionActions.jsx';
import SeatMap from '../components/SeatMap.jsx';
import { PatternSwatch } from '../components/Ornament.jsx';
import { ErrorState, Loading, NotFound, SeatBar, Tag, TrackChip } from '../components/ui.jsx';

/** One session in full: when and where, seats, registering, and the attendee list for its organiser. */
export default function SessionPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, error, reload } = useApi(`/sessions/${id}`);
  const meta = useApi('/rooms');
  const s = data?.session;
  const people = useApi(s?.canManage ? `/sessions/${id}/registrations?n=${s.taken}` : null);
  const { hash } = useLocation();
  const loaded = !!s;
  // Arriving from "Change seat" on a ticket: jump to the seat plan once the page has loaded
  useEffect(() => {
    if (loaded && hash === '#seats') document.getElementById('seats')?.scrollIntoView({ block: 'start' });
  }, [loaded, hash]);

  if (error?.status === 404) return <NotFound />;
  if (error && !data) return <ErrorState error={error} onRetry={reload} />;
  if (!s) return <Loading label="Loading the session..." rows={1} />;

  const onChanged = (action) => (action === 'delete' ? navigate(s.mine ? '/my-sessions' : '/') : reload());
  const exportPeople = () => download(
    `${slug(s.title)}-attendees.csv`,
    toCSV([['Seat', 'Name', 'Email', 'Registered at'], ...people.data.registrations.map((r) => [r.seat ?? '', r.name, r.email, new Date(r.registeredAt).toLocaleString()])]),
    'text/csv;charset=utf-8',
  );

  return (
    <article className={`poster${s.cancelled ? ' cancelled' : ''}`} data-track={s.track}>
      <p className="crumbs"><Link to="/">Programme</Link> / {DAY_NAME[s.day][0]}</p>

      <div className="poster-grid">
        <div className="poster-when">
          <PatternSwatch seed={s.id} className="poster-band" />
          <p className="poster-day">{DAY_NAME[s.day][1]}</p>
          <p className="poster-time">{s.start}<span>to {s.end}</span></p>
          <p className="poster-length">{duration(s.start, s.end)} in {s.room?.name}</p>
        </div>

        <div className="poster-main">
          <p className="tags">
            <TrackChip track={s.track} />
            {s.status === 'pending' && <Tag tone="pending">Awaiting review</Tag>}
            {s.status === 'rejected' && <Tag tone="warn">Sent back</Tag>}
            {s.cancelled && <Tag tone="warn">Cancelled</Tag>}
            {s.registered && <Tag tone="booked">{s.mySeatLabel ? `Seat ${s.mySeatLabel}` : 'Booked'}</Tag>}
          </p>
          <h1>{s.title}</h1>
          <p className="poster-speaker">{s.speaker}</p>
          <p className="poster-owner">Organised by {s.owner?.name}</p>
          {s.status === 'rejected' && s.reviewNote && <p className="review-note">Chair&apos;s note. {s.reviewNote}</p>}

          {!s.cancelled && s.status === 'approved' && (
            <>
              <SeatBar taken={s.taken} capacity={s.room.capacity} large />
              {s.reserved > 0 && <p className="held-line">{s.reserved} more held for {s.reservedFor ?? 'guests'}.</p>}
              <div className="actions">
                {s.registered && <p className="booked-line">You are booked{s.mySeatLabel ? ` into seat ${s.mySeatLabel}` : ''}.</p>}
                <button type="button" className="small quiet" onClick={() => download(`${slug(s.title)}.ics`, toICS([s]), 'text/calendar;charset=utf-8')}>
                  Add to calendar
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {!s.cancelled && s.status === 'approved' && (
        <section className="poster-seats" aria-labelledby="seats-h" id="seats">
          <h2 id="seats-h">Seats in {s.room?.name}</h2>
          <SeatMap session={s} onChanged={reload} />
        </section>
      )}

      {s.canManage && (
        <section className="poster-manage" aria-labelledby="manage-h">
          <h2 id="manage-h">{s.mine ? 'Manage your session' : 'Manage as programme chair'}</h2>
          <div className="actions"><ManageActions session={s} rooms={meta.data?.rooms} onChanged={onChanged} /></div>

          {s.status === 'approved' && (
            <div className="attendees">
              <div className="attendees-head">
                <h3>Attendees <span className="muted">{s.taken}</span></h3>
                {people.data?.registrations.length > 0 && <button type="button" className="small quiet" onClick={exportPeople}>Download CSV</button>}
              </div>
              {people.error && <ErrorState error={people.error} onRetry={people.reload} />}
              {!people.data && !people.error && <Loading rows={1} label="Loading attendees..." />}
              {people.data && (people.data.registrations.length ? (
                <div className="table-wrap">
                  <table>
                    <thead><tr><th scope="col">Seat</th><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Registered</th></tr></thead>
                    <tbody>
                      {people.data.registrations.map((r) => (
                        <tr key={r.email}><td>{r.seat ?? 'None'}</td><td>{r.name}</td><td>{r.email}</td><td>{new Date(r.registeredAt).toLocaleDateString([], { day: 'numeric', month: 'short' })}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className="muted">Nobody has registered yet.</p>)}
            </div>
          )}
        </section>
      )}
    </article>
  );
}
