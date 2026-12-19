import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { useApi, useDebounced, useStoredState, DAY_NAME } from '../hooks.js';
import Select from '../components/Select.jsx';
import SessionCard, { SessionList } from '../components/SessionCard.jsx';
import { ManageActions, AttendActions } from '../components/SessionActions.jsx';
import { NoticesPanel } from '../components/Layout.jsx';
import { Alert, Empty, ErrorState, Loading } from '../components/ui.jsx';

const NO_FILTERS = { track: '', day: '', room: '', available: false };

export default function ProgrammePage() {
  const { user, is } = useAuth();
  const location = useLocation();
  const [search, setSearch] = useState('');
  // Track, day, room and "seats left" are remembered in localStorage (a harmless preference)
  const [filters, setFilters] = useStoredState('ccs.filters', NO_FILTERS);
  const [message, setMessage] = useState(location.state?.flash ?? null);
  const [flashId, setFlashId] = useState(null);
  const [changes, setChanges] = useState(0);

  const q = useDebounced(search.trim(), 300);
  const params = new URLSearchParams(Object.entries({ q, ...filters, available: filters.available ? 'true' : '' }).filter(([, v]) => v));
  // user?.id in the key reloads the list after sign-in, so "Yours" and "Booked" are right
  const { data, error, loading, reload } = useApi(`/sessions?${params}&_u=${user?.id ?? ''}`);
  const { data: meta } = useApi('/rooms');

  const setFilter = (key) => (value) => setFilters((f) => ({ ...f, [key]: value }));
  const filtered = q || filters.track || filters.day || filters.room || filters.available;
  const onDone = (msg, id) => {
    setMessage(msg);
    if (msg.ok) { setFlashId(id); reload(); setChanges((c) => c + 1); }
  };

  let body;
  if (error && !data) body = <ErrorState error={{ message: `Could not load the programme. ${error.message}` }} onRetry={reload} />;
  else if (!data) body = <Loading label="Loading the programme..." />;
  else if (!data.sessions.length) {
    body = filtered
      ? <Empty>No sessions match those filters. Clear the search or choose another track.</Empty>
      : <Empty>The programme is empty. Organisers can propose the first session.</Empty>;
  } else {
    body = (
      <SessionList sessions={data.sessions} dayNames={DAY_NAME} renderCard={(s, i) => (
        <SessionCard key={s.id} session={s} index={i} flash={s.id === flashId}>
          {s.canManage
            ? <ManageActions session={s} rooms={meta?.rooms} onDone={onDone} />
            : <AttendActions session={s} onDone={onDone} />}
        </SessionCard>
      )} />
    );
  }

  return (
    <div className="layout">
      <section aria-labelledby="schedule-h">
        <h2 id="schedule-h">Conference programme</h2>
        <form className="filters" role="search" aria-label="Filter sessions" onSubmit={(e) => e.preventDefault()}>
          <div className="field">
            <label htmlFor="search">Search title or speaker</label>
            <input id="search" type="search" placeholder="e.g. security" value={search} onChange={(e) => setSearch(e.target.value)} maxLength={60} />
          </div>
          <div className="field">
            <label htmlFor="f-track">Track</label>
            <Select id="f-track" label="Track" value={filters.track} onChange={setFilter('track')}
              options={[{ value: '', label: 'All tracks' }, ...(meta?.tracks ?? []).map((t) => ({ value: t, label: t }))]} />
          </div>
          <div className="field">
            <label htmlFor="f-day">Day</label>
            <Select id="f-day" label="Day" value={filters.day} onChange={setFilter('day')}
              options={[{ value: '', label: 'Both days' }, { value: '1', label: 'Thu 12 Nov' }, { value: '2', label: 'Fri 13 Nov' }]} />
          </div>
          <div className="field">
            <label htmlFor="f-room">Room</label>
            <Select id="f-room" label="Room" value={filters.room} onChange={setFilter('room')}
              options={[{ value: '', label: 'All rooms' }, ...(meta?.rooms ?? []).map((r) => ({ value: r.id, label: r.name }))]} />
          </div>
          <label className="check">
            <input type="checkbox" checked={filters.available} onChange={(e) => setFilter('available')(e.target.checked)} />
            Only sessions with free seats
          </label>
          {filtered && (
            <button type="button" className="small quiet clear-filters" onClick={() => { setSearch(''); setFilters(NO_FILTERS); }}>
              Clear filters
            </button>
          )}
        </form>
        <p className="count" aria-live="polite">
          {data && `Showing ${data.sessions.length} session${data.sessions.length === 1 ? '' : 's'}`}
          {loading && data && ' (updating...)'}
        </p>
        <Alert message={message} />
        {body}
      </section>

      <aside className="side" aria-label="Updates">
        {!user && (
          <section className="panel">
            <h2>Join the conference</h2>
            <p className="hint">Sign in or create a free attendee account to register for sessions and build your own schedule.</p>
            <div className="form-actions">
              <Link className="button" to="/login">Sign in</Link>
              <Link className="button quiet" to="/signup">Create account</Link>
            </div>
          </section>
        )}
        {is('organiser', 'chair') && (
          <section className="panel">
            <h2>Organiser tools</h2>
            <p className="hint">{is('chair')
              ? 'Your own sessions go straight into the programme. Proposals from organisers wait in the review queue.'
              : 'New proposals go to the programme chair for review before they appear here.'}</p>
            <div className="form-actions">
              <Link className="button" to="/sessions/new">Propose a session</Link>
              {is('chair') && <Link className="button quiet" to="/review">Review queue</Link>}
            </div>
          </section>
        )}
        <NoticesPanel refreshKey={changes} />
      </aside>
    </div>
  );
}
