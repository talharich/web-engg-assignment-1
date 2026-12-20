import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { Alert, Field, PageHead } from '../components/ui.jsx';
import { useToast } from '../components/Toast.jsx';
import { Carpet } from '../components/Ornament.jsx';

function Corners() {
  return ['tl', 'tr', 'bl', 'br'].map((c) => <Carpet key={c} name="lachak" className={`corner ${c}`} />);
}

/** The panel beside the form: what the account is for, in a few lines. */
function AuthAside({ title, points, foot }) {
  return (
    <aside className="auth-aside" aria-label="About accounts">
      <h2>{title}</h2>
      <ul>{points.map((p) => <li key={p}>{p}</li>)}</ul>
      <p className="auth-foot">{foot}</p>
    </aside>
  );
}

function useForm(initial) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const bind = (key) => ({
    id: key, name: key, value: values[key],
    onChange: (e) => { setValues((v) => ({ ...v, [key]: e.target.value })); setErrors((x) => ({ ...x, [key]: undefined })); },
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': errors[key] ? `${key}-err` : undefined,
  });
  async function run(task) {
    setBusy(true);
    setMessage(null);
    try {
      await task();
    } catch (err) {
      setErrors(err.fields ?? {});
      setMessage({ ok: false, text: err.message });
      setBusy(false);
    }
  }
  return { values, errors, message, busy, bind, run };
}

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const from = useLocation().state?.from ?? '/';
  const f = useForm({ email: '', password: '' });
  if (user) return <Navigate to={from} replace />;

  return (
    <div className="auth">
      <div className="auth-main">
      <PageHead title="Sign in" />
      <div className="auth-card">
        <Corners />
        <form onSubmit={(e) => { e.preventDefault(); f.run(async () => { await login(f.values.email, f.values.password); navigate(from, { replace: true }); }); }}>
          <Field id="email" label="Email" error={f.errors.email}>
            <input {...f.bind('email')} type="email" required autoComplete="email" maxLength={120} />
          </Field>
          <Field id="password" label="Password" error={f.errors.password}>
            <input {...f.bind('password')} type="password" required autoComplete="current-password" maxLength={100} />
          </Field>
          <button type="submit" disabled={f.busy}>{f.busy ? 'Signing in...' : 'Sign in'}</button>
          <Alert message={f.message} />
        </form>
      </div>
      <p className="hint">New here? <Link to="/signup">Create an attendee account</Link>.</p>
      </div>
      <AuthAside
        title="One sign-in for the whole conference"
        points={['Book a numbered seat in any session.', 'Your tickets, in the order you need them.', 'Changes to the sessions you booked, as they happen.']}
        foot="Organisers and the programme chair sign in here too. Their accounts are set up by the chair." />
    </div>
  );
}

export function SignupPage() {
  const { user, signup } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const f = useForm({ name: '', email: '', password: '' });
  if (user) return <Navigate to="/" replace />;

  return (
    <div className="auth">
      <div className="auth-main">
      <PageHead title="Create an account" intro="Attendee accounts can register for sessions and keep a personal schedule." />
      <div className="auth-card">
        <Corners />
        <form onSubmit={(e) => { e.preventDefault(); f.run(async () => { await signup(f.values); toast({ ok: true, text: 'Account created. You can now register for sessions.' }); navigate('/'); }); }}>
          <Field id="name" label="Full name" error={f.errors.name}>
            <input {...f.bind('name')} required minLength={3} maxLength={60} autoComplete="name" />
          </Field>
          <Field id="email" label="Email" error={f.errors.email}>
            <input {...f.bind('email')} type="email" required maxLength={120} autoComplete="email" />
          </Field>
          <Field id="password" label="Password" error={f.errors.password} hint="At least 8 characters, with a letter and a number.">
            <input {...f.bind('password')} type="password" required minLength={8} maxLength={100} autoComplete="new-password" />
          </Field>
          <button type="submit" disabled={f.busy}>{f.busy ? 'Creating account...' : 'Create account'}</button>
          <Alert message={f.message} />
        </form>
      </div>
      <p className="hint">Already registered? <Link to="/login">Sign in</Link>.</p>
      </div>
      <AuthAside
        title="Free for everyone on campus"
        points={['Pick your own seat, and move it later if you change your mind.', 'Two sessions at the same time cannot both be booked, so your day never clashes.', 'Add one session or your whole day to your calendar.']}
        foot="Want to run a session? Ask the programme chair for an organiser account." />
    </div>
  );
}
