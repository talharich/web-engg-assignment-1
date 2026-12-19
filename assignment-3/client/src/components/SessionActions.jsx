import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useConfirm } from './ConfirmDialog.jsx';
import Select from './Select.jsx';

/**
 * Runs one request with a busy flag, then reports success or failure.
 * onDone(message, sessionId) is called after a change so the page can reload and show a message.
 */
function useAction(onDone) {
  const [busy, setBusy] = useState(null);
  async function run(label, sessionId, request, successText) {
    setBusy(label);
    try {
      const res = await request();
      onDone({ ok: true, text: res?.message ?? successText }, sessionId);
    } catch (err) {
      onDone({ ok: false, text: err.message }, null);
    } finally {
      setBusy(null);
    }
  }
  return [busy, run];
}

/** Move, Edit, Cancel and Delete for organisers who own the session, and the chair. */
export function ManageActions({ session: s, rooms, onDone }) {
  const confirm = useConfirm();
  const [room, setRoom] = useState(s.room?.id);
  const [busy, run] = useAction(onDone);

  if (s.cancelled) {
    return (
      <button type="button" className="small ghost" disabled={!!busy} aria-label={`Delete ${s.title}`}
        onClick={async () => {
          const { ok } = await confirm({ title: 'Delete this session?', text: `"${s.title}" and its registrations will be removed permanently.`, okLabel: 'Delete' });
          if (ok) run('delete', null, () => api(`/sessions/${s.id}`, { method: 'DELETE' }), `"${s.title}" deleted.`);
        }}>
        {busy === 'delete' ? 'Deleting...' : 'Delete'}
      </button>
    );
  }
  return (
    <>
      {s.status === 'approved' && rooms?.length > 0 && (
        <>
          <Select id={`room-${s.id}`} label={`New room for ${s.title}`} value={room} onChange={setRoom}
            options={rooms.map((r) => ({ value: r.id, label: r.name }))} />
          <button type="button" className="small quiet" disabled={!!busy} aria-label={`Move ${s.title} to the selected room`}
            onClick={() => run('move', s.id, () => api(`/sessions/${s.id}`, { method: 'PATCH', body: { room } }))}>
            {busy === 'move' ? 'Moving...' : 'Move'}
          </button>
        </>
      )}
      <Link className="button small quiet" to={`/sessions/${s.id}/edit`} aria-label={`Edit ${s.title}`}>Edit</Link>
      <button type="button" className="small ghost" disabled={!!busy} aria-label={`Cancel ${s.title}`}
        onClick={async () => {
          const { ok } = await confirm({
            title: 'Cancel this session?', okLabel: 'Cancel session',
            text: `"${s.title}" will be marked as cancelled and its ${s.taken} registered attendee(s) notified.`,
          });
          if (ok) run('cancel', s.id, () => api(`/sessions/${s.id}`, { method: 'PATCH', body: { cancelled: true } }));
        }}>
        {busy === 'cancel' ? 'Cancelling...' : 'Cancel'}
      </button>
    </>
  );
}

/** Register / Unregister for signed-in users. */
export function AttendActions({ session: s, onDone }) {
  const { user } = useAuth();
  const [busy, run] = useAction(onDone);
  if (!user || s.cancelled) return null;
  if (s.registered) {
    return (
      <button type="button" className="small quiet" disabled={!!busy} aria-label={`Cancel my place in ${s.title}`}
        onClick={() => run('leave', s.id, () => api(`/sessions/${s.id}/registrations/me`, { method: 'DELETE' }), `You left "${s.title}".`)}>
        {busy ? 'Leaving...' : 'Leave session'}
      </button>
    );
  }
  return (
    <button type="button" className="small" disabled={!!busy || s.full} aria-label={`Register for ${s.title}`}
      onClick={() => run('join', s.id, () => api(`/sessions/${s.id}/registrations`, { method: 'POST' }))}>
      {busy ? 'Registering...' : s.full ? 'Full' : 'Register'}
    </button>
  );
}
