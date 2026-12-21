import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useApi, TIMES, minutes } from '../hooks.js';
import { useAuth } from '../auth.jsx';
import { useToast } from '../components/Toast.jsx';
import SessionForm from '../components/SessionForm.jsx';
import { ErrorState, Loading, PageHead } from '../components/ui.jsx';

/** /sessions/new and /sessions/:id/edit share this page. A timetable click fills in day, room and start. */
export default function SessionEditorPage() {
  const { id } = useParams();
  const [query] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { is } = useAuth();
  const meta = useApi('/rooms');
  const existing = useApi(id ? `/sessions/${id}` : null);

  const error = meta.error ?? existing.error;
  if (error) return <ErrorState error={error} onRetry={() => { meta.reload(); existing.reload(); }} />;
  if (!meta.data || (id && !existing.data)) return <Loading label="Loading the form..." rows={1} />;

  const s = existing.data?.session;
  if (s && !s.canManage) return <ErrorState error={{ message: 'Only the organiser who owns this session, or the chair, can edit it.' }} />;

  let initial = null;
  if (s) {
    initial = { title: s.title, speaker: s.speaker, track: s.track, room: s.room.id, day: s.day, expected: String(s.expected), start: s.start, end: s.end };
  } else if (query.get('start') && TIMES.includes(query.get('start'))) {
    const start = query.get('start');
    const end = TIMES.find((t) => minutes(t) === Math.min(minutes(start) + 60, 1080));
    initial = { day: Number(query.get('day')) === 2 ? 2 : 1, room: query.get('room') ?? undefined, start, end };
  }

  async function save(values) {
    const res = id
      ? await api(`/sessions/${id}`, { method: 'PUT', body: values })
      : await api('/sessions', { method: 'POST', body: values });
    toast({ ok: true, text: res.message });
    navigate(res.session.status === 'approved' ? `/sessions/${res.session.id}` : '/my-sessions');
  }

  const intro = id
    ? (s.status === 'rejected' ? 'Saving sends this proposal back to the programme chair for another look.' : 'Changes to time or room are announced in the latest changes feed.')
    : (is('chair') ? 'As programme chair, your session goes straight into the programme.' : 'The programme chair reviews your proposal before it appears in the programme.');

  return (
    <div className="editor">
      <PageHead title={id ? 'Edit session' : 'Propose a session'} intro={intro} />
      <SessionForm
        rooms={meta.data.rooms} tracks={meta.data.tracks} initial={initial} seed={id ?? 'new-session'}
        afterNote={id ? null : is('chair') ? 'It goes straight into the programme.' : 'It appears once the programme chair approves it. You can follow it under My sessions.'}
        submitLabel={id ? 'Save changes' : is('chair') ? 'Add to programme' : 'Send for review'}
        busyLabel="Saving..." onSubmit={save} onCancel={() => navigate(-1)} />
    </div>
  );
}
