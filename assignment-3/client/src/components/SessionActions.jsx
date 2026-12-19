import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useConfirm } from './ConfirmDialog.jsx';
import { useToast } from './Toast.jsx';
import Select from './Select.jsx';

/** Runs one request with a busy flag, shows the result as a toast, then calls onChanged. */
export function useAction(onChanged) {
  const toast = useToast();
  const [busy, setBusy] = useState(null);
  async function run(label, request, successText) {
    setBusy(label);
    try {
      const res = await request();
      toast({ ok: true, text: res?.message ?? successText });
      onChanged?.(label);
      return true;
    } catch (err) {
      toast({ ok: false, text: err.message });
      return false;
    } finally {
      setBusy(null);
    }
  }
  return [busy, run];
}

/** Move, Edit, Cancel and Delete for the session's owner and the chair. */
export function ManageActions({ session: s, rooms, onChanged, compact }) {
  const confirm = useConfirm();
  const [room, setRoom] = useState(s.room?.id);
  const [busy, run] = useAction(onChanged);

  if (s.cancelled) {
    return (
      <button type="button" className="small ghost" disabled={!!busy} aria-label={`Delete ${s.title}`}
        onClick={async () => {
          const { ok } = await confirm({ title: 'Delete this session?', text: `"${s.title}" and its registrations will be removed for good.`, okLabel: 'Delete session' });
          if (ok) run('delete', () => api(`/sessions/${s.id}`, { method: 'DELETE' }), `"${s.title}" deleted.`);
        }}>
        {busy === 'delete' ? 'Deleting...' : 'Delete'}
      </button>
    );
  }
  return (
    <>
      {!compact && s.status === 'approved' && rooms?.length > 0 && (
        <span className="move-group">
          <Select id={`room-${s.id}`} label={`Room for ${s.title}`} value={room} onChange={setRoom}
            options={rooms.map((r) => ({ value: r.id, label: r.name }))} />
          <button type="button" className="small quiet" disabled={!!busy || room === s.room?.id} aria-label={`Move ${s.title} to the selected room`}
            onClick={() => run('move', () => api(`/sessions/${s.id}`, { method: 'PATCH', body: { room } }))}>
            {busy === 'move' ? 'Moving...' : 'Move'}
          </button>
        </span>
      )}
      <Link className="button small quiet" to={`/sessions/${s.id}/edit`} aria-label={`Edit ${s.title}`}>Edit</Link>
      <button type="button" className="small ghost" disabled={!!busy} aria-label={`Cancel ${s.title}`}
        onClick={async () => {
          const { ok } = await confirm({
            title: 'Cancel this session?', okLabel: 'Cancel session',
            text: s.status === 'approved'
              ? `"${s.title}" stays in the programme marked as cancelled, and its ${s.taken} registered attendee(s) are notified.`
              : `"${s.title}" is withdrawn from review.`,
          });
          if (ok) run('cancel', () => api(`/sessions/${s.id}`, { method: 'PATCH', body: { cancelled: true } }));
        }}>
        {busy === 'cancel' ? 'Cancelling...' : 'Cancel'}
      </button>
    </>
  );
}

/** Register or leave, for signed-in users. Signed-out visitors get a sign-in link. */
export function AttendActions({ session: s, onChanged }) {
  const { user } = useAuth();
  const [busy, run] = useAction(onChanged);
  if (s.cancelled) return null;
  if (!user) return <Link className="button small quiet" to="/login" state={{ from: `/sessions/${s.id}` }}>Sign in to register</Link>;
  if (s.registered) {
    return (
      <button type="button" className="small quiet" disabled={!!busy} aria-label={`Leave ${s.title}`}
        onClick={() => run('leave', () => api(`/sessions/${s.id}/registrations/me`, { method: 'DELETE' }), `You left "${s.title}".`)}>
        {busy ? 'Leaving...' : 'Leave session'}
      </button>
    );
  }
  return (
    <button type="button" className="small" disabled={!!busy || s.full} aria-label={`Register for ${s.title}`}
      onClick={() => run('join', () => api(`/sessions/${s.id}/registrations`, { method: 'POST' }))}>
      {busy ? 'Registering...' : s.full ? 'Full' : 'Register'}
    </button>
  );
}
