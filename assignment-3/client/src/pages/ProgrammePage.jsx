import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { useApi, useDebounced, useStoredState, DAY_NAME } from '../hooks.js';
import Select from '../components/Select.jsx';
import Board from '../components/Board.jsx';
import RunningOrder from '../components/RunningOrder.jsx';
import { ManageActions, AttendActions } from '../components/SessionActions.jsx';
import { ChangesLine } from '../components/Layout.jsx';
import { Empty, ErrorState, Loading } from '../components/ui.jsx';

const NO_FILTERS = { track: '', room: '', available: false };
const WEEKDAY = { 1: 'Thursday', 2: 'Friday' };
const DATE = { 1: '12', 2: '13' };

export default function ProgrammePage() {
  const { user, is } = useAuth();
  const [search, setSearch] = useState('');
  // Remembered in localStorage: filters, view and day (harmless preferences, nothing personal)
  const [filters, setFilters] = useStoredState('ccs.filters', NO_FILTERS);
  const [view, setView] = useStoredState('ccs.view', 'order');
  const [day, setDay] = useStoredState('ccs.day', 1);
  const [flashId, setFlashId] = useState(null);
  const [changes, setChanges] = useState(0);

  const q = useDebounced(search.trim(), 300);
  const params = new URLSearchParams(Object.entries({ q, track: filters.track, room: filters.room, available: filters.available ? 'true' : '' }).filter(([, v]) => v));
  // user?.id in the address reloads the list after sign-in, so "Yours" and seats are right
  const { data, error, reload } = useApi(`/sessions?${params}&u=${user?.id ?? ''}`);
  const { data: meta } = useApi('/rooms');

  const setFilter = (key) => (value) => setFilters((f) => ({ ...f, [key]: value }));
  const clearAll = () => { setSearch(''); setFilters(NO_FILTERS); };
  const filtered = !!(q || filters.track || filters.room || filters.available);
  const changed = (id) => () => { setFlashId(id); reload(); setChanges((c) => c + 1); };
  const perDay = { 1: [], 2: [] };
  data?.sessions.forEach((s) => perDay[s.day]?.push(s));
  const today = perDay[day] ?? [];
  const other = day === 1 ? 2 : 1;

  let body;
  if (error && !data) body = <ErrorState error={{ message: `Could not load the programme. ${error.message}` }} onRetry={reload} />;
  else if (!data || !meta) body = <Loading label="Loading the programme..." />;
  else if (view === 'board') body = <Board sessions={today} rooms={filters.room ? meta.rooms.filter((r) => r.id === filters.room) : meta.rooms} day={day} canPropose={is('organiser', 'chair')} />;
  else if (!today.length) {
    body = (
      <Empty
        title={filtered ? `Nothing on ${WEEKDAY[day]} matches` : `Nothing is scheduled on ${WEEKDAY[day]} yet`}
        action={perDay[other].length > 0
          ? <button type="button" className="quiet" onClick={() => setDay(other)}>See {perDay[other].length} on {WEEKDAY[other]}</button>
          : filtered && <button type="button" className="quiet" onClick={clearAll}>Clear filters</button>}
      >
        {filtered ? 'Try another track or room, or clear the search.' : 'Sessions appear here once the programme chair approves them.'}
      </Empty>
    );
  } else {
    body = (
      <RunningOrder sessions={today} flashId={flashId} renderActions={(s) => (s.canManage
        ? <ManageActions session={s} rooms={meta.rooms} onChanged={changed(s.id)} />
        : <AttendActions session={s} onChanged={changed(s.id)} />)} />
    );
  }

  const options = (all, list) => [{ value: '', label: all }, ...list];
  return (
    <div className="programme">
      <header className="prog-head">
        <div className="prog-title">
          <h1>Programme</h1>
          <ChangesLine refreshKey={changes} />
        </div>
        <div className="day-switch" role="group" aria-label="Day">
          {[1, 2].map((d) => (
            <button key={d} type="button" aria-pressed={day === d} onClick={() => setDay(d)}>
              <span className="ds-num">{DATE[d]}</span>
              <span className="ds-name">{WEEKDAY[d]}</span>
              <span className="ds-count">{data ? `${perDay[d].length} session${perDay[d].length === 1 ? '' : 's'}` : '\u00a0'}</span>
            </button>
          ))}
        </div>
      </header>

      <form className="prog-controls" role="search" aria-label="Filter sessions" onSubmit={(e) => e.preventDefault()}>
        <p className="sentence">
          <span>Showing</span>
          <Select id="f-track" label="Track" className="inline" value={filters.track} onChange={setFilter('track')}
            options={options('every track', (meta?.tracks ?? []).map((t) => ({ value: t, label: `the ${t} track` })))} />
          <span>in</span>
          <Select id="f-room" label="Room" className="inline" value={filters.room} onChange={setFilter('room')}
            options={options('every room', (meta?.rooms ?? []).map((r) => ({ value: r.id, label: r.name })))} />
          <label className="check">
            <input type="checkbox" checked={filters.available} onChange={(e) => setFilter('available')(e.target.checked)} />
            with free seats only
          </label>
          {filtered && <button type="button" className="link-button" onClick={clearAll}>Reset</button>}
        </p>
        <div className="prog-tools">
          <div className="search-box">
            <label htmlFor="search" className="sr-only">Search titles and speakers</label>
            <input id="search" type="search" placeholder="Search talks or speakers" value={search} onChange={(e) => setSearch(e.target.value)} maxLength={60} />
          </div>
          <div className="view-switch" role="group" aria-label="View">
            <button type="button" aria-pressed={view === 'order'} onClick={() => setView('order')}>
              <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M4 1v14M4 4h9M4 9h7" /><rect x="2.5" y="2.5" width="3" height="3" /><rect x="2.5" y="7.5" width="3" height="3" /></svg>
              Timeline
            </button>
            <button type="button" aria-pressed={view === 'board'} onClick={() => setView('board')}>
              <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><rect x="1.5" y="1.5" width="13" height="13" /><path d="M1.5 5.5h13M6 1.5v13M10.5 1.5v13" /></svg>
              Timetable
            </button>
          </div>
        </div>
      </form>

      {!user && (
        <p className="join-line">
          Booking a seat needs a free attendee account. <Link to="/signup">Create one</Link> or <Link to="/login">sign in</Link>.
        </p>
      )}

      <h2 className="sr-only">{DAY_NAME[day][1]}</h2>
      {body}
    </div>
  );
}
