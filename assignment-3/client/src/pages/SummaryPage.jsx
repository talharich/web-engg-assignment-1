import { useApi } from '../hooks.js';
import { ErrorState, Loading, PageHead } from '../components/ui.jsx';

function Meter({ percent, label }) {
  return (
    <div className="meter" role="img" aria-label={label}>
      <i className={percent >= 100 ? 'full' : ''} style={{ '--w': `${Math.min(100, percent)}%` }} />
      <span>{percent}%</span>
    </div>
  );
}

/** Summary view: how full each room is per day, seats per track, and the fullest sessions. */
export default function SummaryPage() {
  const { data, error, reload } = useApi('/stats');
  if (error && !data) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Loading label="Working out the summary..." rows={2} />;
  const { totals, roomUse, tracks, fullest } = data;

  return (
    <>
      <PageHead title="Programme summary" />
      <dl className="totals">
        <div><dt>Live sessions</dt><dd>{totals.sessions}</dd></div>
        <div><dt>Seats booked</dt><dd>{totals.registrations}</dd></div>
        <div><dt>Awaiting review</dt><dd>{totals.pending}</dd></div>
        <div><dt>Cancelled</dt><dd>{totals.cancelled}</dd></div>
      </dl>

      <div className="summary-grid">
        <section className="panel">
          <h3>Room use per day</h3>
          <p className="hint">Share of the 08:00 to 18:00 day each room is booked.</p>
          <table>
            <thead><tr><th scope="col">Room</th><th scope="col">Day 1</th><th scope="col">Day 2</th></tr></thead>
            <tbody>
              {roomUse.map((r) => (
                <tr key={r.room}>
                  <th scope="row">{r.room}<small>{r.capacity} seats</small></th>
                  {r.days.map((d) => (
                    <td key={d.day}>
                      <Meter percent={d.percent} label={`${r.room} day ${d.day}: ${d.percent}% booked`} />
                      <small>{d.sessions} session{d.sessions === 1 ? '' : 's'}</small>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="panel">
          <h3>Seats taken per track</h3>
          <table>
            <thead><tr><th scope="col">Track</th><th scope="col">Sessions</th><th scope="col">Seats taken</th></tr></thead>
            <tbody>
              {tracks.map((t) => (
                <tr key={t.track}>
                  <th scope="row">{t.track}</th>
                  <td>{t.sessions}</td>
                  <td><Meter percent={t.percent} label={`${t.track}: ${t.taken} of ${t.seats} seats`} /><small>{t.taken} of {t.seats}</small></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="panel span-2">
          <h3>Fullest sessions</h3>
          {fullest.length ? (
            <ol className="fullest">
              {fullest.map((s) => (
                <li key={s.id}>
                  <span>{s.title}</span>
                  <Meter percent={s.percent} label={`${s.title}: ${s.taken} of ${s.capacity} seats`} />
                  <small>{s.taken} of {s.capacity}</small>
                </li>
              ))}
            </ol>
          ) : <p className="empty">No live sessions yet.</p>}
        </section>
      </div>
    </>
  );
}
