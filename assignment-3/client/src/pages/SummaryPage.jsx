import { Link } from 'react-router-dom';
import { useApi, DAY_SHORT, minutes } from '../hooks.js';
import { ErrorState, Loading, PageHead, TrackChip } from '../components/ui.jsx';

const DAY_START = 480, DAY_LEN = 600;   // 08:00, ten hours
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function Meter({ percent, label, track }) {
  return (
    <span className="meter" role="img" aria-label={label} data-track={track}>
      <i className={percent >= 100 ? 'full' : ''} style={{ '--w': `${Math.min(100, percent)}%` }} />
    </span>
  );
}

/** A room's day drawn as a strip from 08:00 to 18:00, with each booked session as a block. */
function DayStrip({ sessions }) {
  return (
    <span className="strip" aria-hidden="true">
      {sessions.map((s) => (
        <i key={s.id} data-track={s.track} title={`${s.start} to ${s.end} ${s.title}`}
          style={{ left: `${((minutes(s.start) - DAY_START) / DAY_LEN) * 100}%`, width: `${((minutes(s.end) - minutes(s.start)) / DAY_LEN) * 100}%` }} />
      ))}
    </span>
  );
}

/** Summary view: how the programme fills up, worked out on the server. */
export default function SummaryPage() {
  const stats = useApi('/stats');
  const list = useApi('/sessions');
  if (stats.error && !stats.data) return <ErrorState error={stats.error} onRetry={stats.reload} />;
  if (!stats.data || !list.data) return <Loading label="Working out the summary..." rows={2} />;
  const { totals, roomUse, tracks, fullest } = stats.data;
  const live = list.data.sessions.filter((s) => !s.cancelled);

  return (
    <div className="summary">
      <PageHead title="Summary" />
      <p className="lede">
        {plural(totals.sessions, 'session')} {totals.sessions === 1 ? 'is' : 'are'} running across {plural(totals.rooms, 'room')}, with {plural(totals.registrations, 'seat')} booked.
        {' '}{totals.pending ? `${plural(totals.pending, 'proposal')} ${totals.pending === 1 ? 'is' : 'are'} waiting for review` : 'No proposals are waiting'}
        {' '}and {totals.cancelled ? `${plural(totals.cancelled, 'session')} ${totals.cancelled === 1 ? 'was' : 'were'} cancelled` : 'nothing has been cancelled'}.
      </p>

      <section className="summary-block" aria-labelledby="rooms-h">
        <h2 id="rooms-h">How full each room is</h2>
        <p className="muted">Each strip runs from 08:00 to 18:00. Percentages are the share of that day the room is booked.</p>
        <div className="room-strips">
          <div className="strip-scale" aria-hidden="true"><span>08:00</span><span>13:00</span><span>18:00</span></div>
          {roomUse.map((r) => {
            const room = list.data.sessions.find((s) => s.room?.name === r.room)?.room;
            return (
              <div key={r.room} className="room-row">
                <p className="room-name"><strong>{r.room}</strong><span>{r.capacity} seats</span></p>
                {r.days.map((d) => (
                  <div key={d.day} className="room-day">
                    <span className="room-day-label">{DAY_SHORT[d.day]}</span>
                    <DayStrip sessions={live.filter((s) => s.day === d.day && s.room?.id === room?.id)} />
                    <span className="pct">{d.percent}%</span>
                    <span className="sr-only">{r.room} on {DAY_SHORT[d.day]} is {d.percent}% booked with {plural(d.sessions, 'session')}.</span>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </section>

      <div className="summary-two">
        <section className="summary-block" aria-labelledby="tracks-h">
          <h2 id="tracks-h">Seats taken per track</h2>
          <table className="plain">
            <thead><tr><th scope="col">Track</th><th scope="col">Sessions</th><th scope="col">Seats taken</th></tr></thead>
            <tbody>
              {tracks.map((t) => (
                <tr key={t.track}>
                  <th scope="row"><TrackChip track={t.track} /></th>
                  <td>{t.sessions}</td>
                  <td className="meter-cell"><Meter percent={t.percent} label={`${t.percent}%`} track={t.track} /><span>{t.taken} of {t.seats}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="summary-block" aria-labelledby="fullest-h">
          <h2 id="fullest-h">Closest to full</h2>
          {fullest.length ? (
            <ol className="fullest">
              {fullest.map((s) => (
                <li key={s.id}>
                  <Link to={`/sessions/${s.id}`}>{s.title}</Link>
                  <span className="meter-cell"><Meter percent={s.percent} label={`${s.percent}% full`} /><span>{s.taken} of {s.capacity}</span></span>
                </li>
              ))}
            </ol>
          ) : <p className="muted">No live sessions yet.</p>}
        </section>
      </div>
    </div>
  );
}
