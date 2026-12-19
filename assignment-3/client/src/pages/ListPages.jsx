import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../api.js';
import { useApi, DAY_NAME } from '../hooks.js';
import { useConfirm } from '../components/ConfirmDialog.jsx';
import SessionCard, { SessionList } from '../components/SessionCard.jsx';
import { ManageActions, AttendActions } from '../components/SessionActions.jsx';
import { Alert, Empty, ErrorState, Loading, PageHead } from '../components/ui.jsx';

/** Shared shell: loading, error and empty states around a list of session cards. */
function SessionsView({ state, emptyText, renderCard }) {
  const { data, error, reload } = state;
  if (error && !data) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Loading />;
  if (!data.sessions.length) return <Empty>{emptyText}</Empty>;
  return <SessionList sessions={data.sessions} dayNames={DAY_NAME} renderCard={renderCard} />;
}

function useMessages() {
  const location = useLocation();
  const [message, setMessage] = useState(location.state?.flash ?? null);
  const [flashId, setFlashId] = useState(null);
  return { message, setMessage, flashId, setFlashId };
}

/** Organisers (and the chair): every session they own, in any status. */
export function MySessionsPage() {
  const state = useApi('/sessions/mine');
  const meta = useApi('/rooms');
  const { message, setMessage, flashId, setFlashId } = useMessages();
  const onDone = (msg, id) => { setMessage(msg); if (msg.ok) { setFlashId(id); state.reload(); } };
  return (
    <>
      <PageHead title="My sessions"><Link className="button" to="/sessions/new">Propose a session</Link></PageHead>
      <p className="hint">Proposals marked "Awaiting review" are only visible to you and the programme chair.</p>
      <Alert message={message} />
      <SessionsView state={state} emptyText="You have not proposed any sessions yet."
        renderCard={(s, i) => (
          <SessionCard key={s.id} session={s} index={i} showStatus flash={s.id === flashId}>
            <ManageActions session={s} rooms={meta.data?.rooms} onDone={onDone} />
          </SessionCard>
        )} />
    </>
  );
}

/** Any signed-in user: the sessions they registered for. */
export function SchedulePage() {
  const state = useApi('/me/registrations');
  const { message, setMessage } = useMessages();
  const onDone = (msg) => { setMessage(msg); if (msg.ok) state.reload(); };
  return (
    <>
      <PageHead title="My schedule" />
      <Alert message={message} />
      <SessionsView state={state}
        emptyText={<>You are not registered for any sessions yet. <Link to="/">Browse the programme</Link>.</>}
        renderCard={(s, i) => (
          <SessionCard key={s.id} session={s} index={i}>
            <AttendActions session={s} onDone={onDone} />
          </SessionCard>
        )} />
    </>
  );
}

/** Programme chair: approve or reject organisers' proposals. */
export function ReviewPage() {
  const state = useApi('/sessions/pending');
  const confirm = useConfirm();
  const [busy, setBusy] = useState(null);
  const { message, setMessage } = useMessages();

  async function decide(s, decision) {
    let note = '';
    if (decision === 'reject') {
      const answer = await confirm({
        title: 'Reject this proposal?', text: `Tell the organiser why "${s.title}" was not accepted. They can edit it and send it again.`,
        askNote: 'Reason for the organiser', okLabel: 'Reject proposal',
      });
      if (!answer.ok) return;
      note = answer.note;
    }
    setBusy(s.id);
    try {
      const res = await api(`/sessions/${s.id}/review`, { method: 'PATCH', body: { decision, note } });
      setMessage({ ok: true, text: res.message });
      state.reload();
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <PageHead title="Review queue" />
      <p className="hint">Approving runs the room and speaker clash checks again, in case the slot was taken after the proposal was sent.</p>
      <Alert message={message} />
      <SessionsView state={state} emptyText="Nothing to review. New proposals from organisers will appear here."
        renderCard={(s, i) => (
          <SessionCard key={s.id} session={s} index={i}>
            <button type="button" className="small" disabled={busy === s.id} onClick={() => decide(s, 'approve')}>
              {busy === s.id ? 'Saving...' : 'Approve'}
            </button>
            <button type="button" className="small ghost" disabled={busy === s.id} onClick={() => decide(s, 'reject')}>Reject</button>
          </SessionCard>
        )} />
    </>
  );
}
