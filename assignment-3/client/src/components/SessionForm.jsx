import { useState } from 'react';
import Select from './Select.jsx';
import { Alert, Field } from './ui.jsx';
import { TIMES, duration } from '../hooks.js';

const EMPTY = { title: '', speaker: '', track: '', room: '', day: 1, expected: '', start: '', end: '' };

/** Create / edit form for a session. onSubmit(values) must return a promise; field errors come from the server. */
export default function SessionForm({ initial, rooms, tracks, submitLabel, busyLabel, onSubmit, onCancel }) {
  const given = Object.fromEntries(Object.entries(initial ?? {}).filter(([, v]) => v !== undefined && v !== null));
  const [values, setValues] = useState({ ...EMPTY, track: tracks[0], room: rooms[0]?.id ?? '', ...given });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  const set = (key) => (value) => {
    setValues((v) => {
      const next = { ...v, [key]: value };
      if (key === 'start' && next.end && next.end <= value) next.end = '';   // keep end after start
      return next;
    });
    setErrors((e) => ({ ...e, [key]: undefined }));
  };
  const input = (key) => ({
    id: key, name: key, value: values[key],
    onChange: (e) => set(key)(e.target.value),
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': errors[key] ? `${key}-err` : undefined,
  });

  async function submit(e) {
    e.preventDefault();
    setMessage(null);
    setBusy(true);
    try {
      await onSubmit({ ...values, day: Number(values.day), expected: Number(values.expected) });
    } catch (err) {
      setErrors(err.fields ?? {});
      setMessage({ ok: false, text: err.message });
      setBusy(false);
    }
  }

  const ends = TIMES.filter((t) => !values.start || t > values.start);
  return (
    <form className="session-form" onSubmit={submit}>
      <Field id="title" label="Session title" error={errors.title}>
        <input {...input('title')} required minLength={5} maxLength={80} />
      </Field>
      <Field id="speaker" label="Speaker" error={errors.speaker}>
        <input {...input('speaker')} required minLength={3} maxLength={50} />
      </Field>
      <div className="row">
        <Field id="track" label="Track" error={errors.track}>
          <Select id="track" label="Track" value={values.track} onChange={set('track')} invalid={!!errors.track}
            describedBy={errors.track && 'track-err'} options={tracks.map((t) => ({ value: t, label: t }))} />
        </Field>
        <Field id="room" label="Room" error={errors.room}>
          <Select id="room" label="Room" value={values.room} onChange={set('room')} invalid={!!errors.room}
            describedBy={errors.room && 'room-err'} options={rooms.map((r) => ({ value: r.id, label: `${r.name} (${r.capacity})` }))} />
        </Field>
      </div>
      <div className="row">
        <Field id="day" label="Day" error={errors.day}>
          <Select id="day" label="Day" value={values.day} onChange={set('day')}
            options={[{ value: 1, label: 'Thu 12 Nov' }, { value: 2, label: 'Fri 13 Nov' }]} />
        </Field>
        <Field id="expected" label="Expected attendees" error={errors.expected}>
          <input {...input('expected')} type="number" min={1} max={500} required />
        </Field>
      </div>
      <div className="row">
        <Field id="start" label="Start" error={errors.start}>
          <Select id="start" label="Start" value={values.start} onChange={set('start')} invalid={!!errors.start}
            describedBy={errors.start && 'start-err'}
            options={[{ value: '', label: 'Pick a time' }, ...TIMES.slice(0, -1).map((t) => ({ value: t, label: t }))]} />
        </Field>
        <Field id="end" label="End" error={errors.end}>
          <Select id="end" label="End" value={values.end} onChange={set('end')} invalid={!!errors.end}
            describedBy={errors.end && 'end-err'}
            options={[{ value: '', label: 'Pick a time' }, ...ends.map((t) => ({ value: t, label: values.start ? `${t} (${duration(values.start, t)})` : t }))]} />
        </Field>
      </div>
      <div className="form-actions">
        <button type="submit" disabled={busy} aria-busy={busy || undefined}>{busy ? busyLabel : submitLabel}</button>
        {onCancel && <button type="button" className="quiet" onClick={onCancel}>Back</button>}
      </div>
      <Alert message={message} />
    </form>
  );
}
