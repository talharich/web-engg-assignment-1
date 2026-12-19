import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useApi } from '../hooks.js';
import { useAuth } from '../auth.jsx';
import SessionForm from '../components/SessionForm.jsx';
import { ErrorState, Loading, PageHead } from '../components/ui.jsx';

/** /sessions/new and /sessions/:id/edit share this page and the same form component. */
export default function SessionEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { is } = useAuth();
  const meta = useApi('/rooms');
  const existing = useApi(id ? `/sessions/${id}` : null);

  const error = meta.error ?? existing.error;
  if (error) return <ErrorState error={error} onRetry={() => { meta.reload(); existing.reload(); }} />;
  if (!meta.data || (id && !existing.data)) return <Loading label="Loading the form..." rows={1} />;

  const s = existing.data?.session;
  if (s && !s.canManage) return <ErrorState error={{ message: 'Only the organiser who owns this session, or the chair, can edit it.' }} />;

  async function save(values) {
    const res = id
      ? await api(`/sessions/${id}`, { method: 'PUT', body: values })
      : await api('/sessions', { method: 'POST', body: values });
    const goTo = res.session.status === 'approved' ? '/' : '/my-sessions';
    navigate(goTo, { state: { flash: { ok: true, text: res.message } } });
  }

  return (
    <div className="narrow">
      <PageHead title={id ? 'Edit session' : 'Propose a session'} />
      <p className="hint">
        {id && s?.status === 'rejected' && 'Saving sends this proposal back to the programme chair for another review. '}
        {!id && (is('chair') ? 'As programme chair, your session is added to the programme straight away.'
          : 'Your proposal goes to the programme chair. It appears in the programme once approved.')}
      </p>
      <section className="panel">
        <SessionForm
          rooms={meta.data.rooms} tracks={meta.data.tracks}
          initial={s && { title: s.title, speaker: s.speaker, track: s.track, room: s.room.id, day: s.day, expected: String(s.expected), start: s.start, end: s.end }}
          submitLabel={id ? 'Save changes' : is('chair') ? 'Add to programme' : 'Send for review'}
          busyLabel="Saving..." onSubmit={save} onCancel={() => navigate(-1)} />
      </section>
    </div>
  );
}
