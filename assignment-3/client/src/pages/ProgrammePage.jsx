import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { useApi, useDebounced, useStoredState, DAY_NAME } from '../hooks.js';
import Select from '../components/Select.jsx';
import Board from '../components/Board.jsx';
import SessionCard, { SessionList } from '../components/SessionCard.jsx';
import { ManageActions, AttendActions } from '../components/SessionActions.jsx';
import { NoticesPanel } from '../components/Layout.jsx';
import { Empty, ErrorState, Loading } from '../components/ui.jsx';

const NO_FILTERS = { track: '', day: '', room: '', available: false };

export default function ProgrammePage() {
  const { user, is } = useAuth();
  const [search, setSearch] = useState('');
  // Remembered in localStorage: filters, list or timetable view, and the timetable day (harmless preferences)
  const [filters, setFilters] = useStoredState('ccs.filters', NO_FILTERS);
  const [view, setView] = useStoredState('ccs.view', 'list');
  const [boardDay, setBoardDay] = useStoredState('ccs.boardDay', 1);
  const [flashId, setFlashId] = useState(null);
  const [changes, setChanges] = useState(0);

  const q = useDebounced(search.trim(), 300);
  const params = new URLSearchParams(Object.entries({ q, ...filters, available: filters.available ? 'true' : '' }).filter(([, v]) => v));
  // user?.id in the address reloads the list after sign-in, so "Yours" and "Booked" are right
  const { data, error, reload } = useApi(`/sessions?${params}&u=${user?.id ?? ''}`);
  const { data: meta } = useApi('/rooms');

  const setFilter = (key) => (value) => setFilters((f) => ({ ...f, [key]: value }));
  const clearAll = () => { setSearch(''); setFilters(NO_FILTERS); };
  const filtered = !!(q || filters.track || filters.day || filters.room || filters.available);
  const changed = (id) => () => { setFlashId(id); reload(); setChanges((c) => c + 1); };
  const day = filters.day ? Number(filters.day) : boardDay;

  let body;
  if (error && !data) body = <ErrorState error={{ message: `Could not load the programme. ${error.message}` }} onRetry={reload} />;
  else if (!data || !meta) body = <Loading label="Loading the programme..." />;
  else if (!data.sessions.length && view === 'list') {
    body = filtered
      ? <Empty title="No sessions match">Try another track or day, or <button type="button" className="link-button" onClick={clearAll}>clear all filters</button>.</Empty>
      : <Empty title="The programme is empty" action={is('organiser', 'chair') && <Link className="button" to="/sessions/new">Propose the first session</Link>}>Sessions appear here once the programme chair approves them.</Empty>;
  } else if (view === 'board') {
    body = (
      <Board sessions={data.sessions} rooms={meta.rooms} day={day} canPropose={is('organiser', 'chair')}
        onDayChange={(d) => { setBoardDay(d); if (filters.day) setFilter('day')(String(d)); }} />
    );
  } else {
    body = (
      <SessionList sessions={data.sessions} dayNames={DAY_NAME} renderCard={(s) => (
        <SessionCard key={s.id} session={s} flash={s.id === flashId}>
          {s.canManage
            ? <ManageActions session={s} rooms={meta.rooms} onChanged={changed(s.id)} />
            : <AttendActions session={s} onChanged={changed(s.id)} />}
        </SessionCard>
      )} />
    );
  }

  return (
    <div className={`programme${view === 'board' ? ' wide' : ''}`}>
      <div className="programme-main">
        <div className="programme-head">
          <h1>Programme</h1>
          <div className="view-switch" role="group" aria-label="View">
            <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}>List</button>
            <button type="button" aria-pressed={view === 'board'} onClick={() => setView('board')}>Timetable</button>
          </div>
        </div>

        <form className="filters" role="search" aria-label="Filter sessions" onSubmit={(e) => e.preventDefault()}>
          <div className="field search">
            <label htmlFor="search">Search titles and speakers</label>
            <input id="search" type="search" placeholder="Try security or Omar" value={search} onChange={(e) => setSearch(e.target.value)} maxLength={60} />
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
          <div className="filter-foot">
            <label className="check">
              <input type="checkbox" checked={filters.available} onChange={(e) => setFilter('available')(e.target.checked)} />
              Only sessions with free seats
            </label>
            <p className="count" aria-live="polite">
              {data && `${data.sessions.length} session${data.sessions.length === 1 ? '' : 's'}${filtered ? ' match' : ''}`}
            </p>
            {filtered && <button type="button" className="link-button" onClick={clearAll}>Clear filters</button>}
          </div>
        </form>

        {body}
      </div>

      {view === 'list' && (
        <aside className="programme-side" aria-label="Updates">
          {!user && (
            <section className="join">
              <h2>Want a seat?</h2>
              <p>Create a free attendee account to register for talks and keep your own schedule.</p>
              <Link className="button" to="/signup">Create account</Link>
              <p className="small-print">Already have one? <Link to="/login">Sign in</Link></p>
            </section>
          )}
          <NoticesPanel refreshKey={changes} />
        </aside>
      )}
    </div>
  );
}
