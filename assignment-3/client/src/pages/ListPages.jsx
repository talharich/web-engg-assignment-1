import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useApi, DAY_NAME } from '../hooks.js';
import { toICS, download, slug } from '../calendar.js';
import Ticket from '../components/Ticket.jsx';
import { useConfirm } from '../components/ConfirmDialog.jsx';
import { useToast } from '../components/Toast.jsx';
import SessionCard, { SessionList } from '../components/SessionCard.jsx';
import { ManageActions, AttendActions } from '../components/SessionActions.jsx';
import { Empty, ErrorState, Loading, PageHead } from '../components/ui.jsx';

/** Loading, error and empty states around a list. */
function Guard({ state, empty, children }) {
  const { data, error, reload } = state;
  if (error && !data) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Loading />;
  if (!data.sessions.length) return empty;
  return children(data.sessions);
}

/** Organisers (and the chair): every session they own, grouped by status. */
export function MySessionsPage() {
  const state = useApi('/sessions/mine');
  const meta = useApi('/rooms');
  const groups = [
    ['Waiting for the chair', (s) => s.status === 'pending' && !s.cancelled],
    ['Sent back to you', (s) => s.status === 'rejected' && !s.cancelled],
    ['In the programme', (s) => s.status === 'approved' && !s.cancelled],
    ['Cancelled', (s) => s.cancelled],
  ];
  return (
    <>
      <PageHead title="My sessions" intro="Sessions you proposed, in every state. Proposals are only visible to you and the programme chair until they are approved.">
        <Link className="button" to="/sessions/new">Propose a session</Link>
      </PageHead>
      <Guard state={state} empty={<Empty title="You have not proposed anything yet" action={<Link className="button" to="/sessions/new">Propose a session</Link>}>Pick a room and time on the timetable, or fill in the form.</Empty>}>
        {(sessions) => (
          <>
            <ul className="status-tally">
              {groups.map(([title, match], i) => {
                const n = sessions.filter(match).length;
                return (
                  <li key={title} className={n ? '' : 'none'}>
                    {n ? <a href={`#group-${i}`}><strong>{n}</strong>{title}</a> : <span><strong>0</strong>{title}</span>}
                  </li>
                );
              })}
            </ul>
            {groups.map(([title, match], i) => {
              const list = sessions.filter(match);
              if (!list.length) return null;
              return (
                <section key={title} id={`group-${i}`} className="status-group" aria-labelledby={`group-${i}-h`}>
                  <h2 id={`group-${i}-h`}>{title} <span className="muted">{list.length}</span></h2>
                  <ul className="sessions">
                    {list.map((s) => (
                      <SessionCard key={s.id} session={s} showStatus showDay>
                        <ManageActions session={s} rooms={meta.data?.rooms} onChanged={state.reload} />
                      </SessionCard>
                    ))}
                  </ul>
                </section>
              );
            })}
          </>
        )}
      </Guard>
    </>
  );
}

/** Any signed-in user: the sessions they booked, as engraved admission tickets. */
export function SchedulePage() {
  const state = useApi('/me/registrations');
  return (
    <>
      <PageHead title="My schedule" intro="Your tickets, in the order you will need them. Open a session to change your seat.">
        {state.data?.sessions.length > 0 && (
          <button type="button" className="quiet" onClick={() => download('my-conference-schedule.ics', toICS(state.data.sessions), 'text/calendar;charset=utf-8')}>
            Add all to calendar
          </button>
        )}
      </PageHead>
      <Guard state={state} empty={<Empty title="No tickets yet" action={<Link className="button" to="/">Browse the programme</Link>}>Book a seat in any session and its ticket appears here.</Empty>}>
        {(sessions) => (
          <ol className="tickets">
            {sessions.map((s) => (
              <li key={s.id}>
                <Ticket session={s} />
                <div className="ticket-actions">
                  {!s.cancelled && <Link className="button small quiet" to={`/sessions/${s.id}#seats`}>Change seat</Link>}
                  <button type="button" className="small quiet" onClick={() => download(`${slug(s.title)}.ics`, toICS([s]), 'text/calendar;charset=utf-8')}>Add to calendar</button>
                  <AttendActions session={s} onChanged={state.reload} />
                </div>
              </li>
            ))}
          </ol>
        )}
      </Guard>
    </>
  );
}

/** Programme chair: approve or send back organisers' proposals. */
export function ReviewPage() {
  const state = useApi('/sessions/pending');
  const confirm = useConfirm();
  const toast = useToast();
  const [busy, setBusy] = useState(null);

  async function decide(s, decision) {
    let note = '';
    if (decision === 'reject') {
      const answer = await confirm({
        title: 'Send this proposal back?', text: `Tell the organiser why "${s.title}" was not accepted. They can edit it and send it again.`,
        askNote: 'Note for the organiser', okLabel: 'Send back',
      });
      if (!answer.ok) return;
      note = answer.note;
    }
    setBusy(s.id);
    try {
      const res = await api(`/sessions/${s.id}/review`, { method: 'PATCH', body: { decision, note } });
      toast({ ok: true, text: res.message });
      state.reload();
    } catch (err) {
      toast({ ok: false, text: err.message });
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <PageHead title="Review queue" intro="Approving checks the room and speaker again, in case the slot was taken after the proposal was sent." />
      <Guard state={state} empty={<Empty title="Nothing to review">New proposals from organisers will wait here.</Empty>}>
        {(sessions) => (
          <SessionList sessions={sessions} dayNames={DAY_NAME} renderCard={(s) => (
            <SessionCard key={s.id} session={s}>
              <p className="proposed-by">
                Expects {s.expected} in a room of {s.room?.capacity}{s.expected > s.room?.capacity ? ', which is more than it seats.' : '.'}
              </p>
              <button type="button" className="small" disabled={busy === s.id} onClick={() => decide(s, 'approve')}>
                {busy === s.id ? 'Saving...' : 'Approve'}
              </button>
              <button type="button" className="small ghost" disabled={busy === s.id} onClick={() => decide(s, 'reject')}>Send back</button>
            </SessionCard>
          )} />
        )}
      </Guard>
    </>
  );
}
