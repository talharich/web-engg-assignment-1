import { useEffect, useRef } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, ROLE_LABEL } from '../auth.jsx';
import { useApi } from '../hooks.js';
import { Loading } from './ui.jsx';

/** Masthead with role-aware navigation, then the current page. */
export function Layout() {
  const { user, logout, is } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const main = useRef(null);
  // The chair sees how many proposals are waiting; refreshed on every page change
  const pending = useApi(is('chair') ? `/sessions/pending?at=${pathname}` : null);
  const waiting = pending.data?.sessions.length ?? 0;

  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="masthead">
        <div className="masthead-inner">
          <div className="brand">
            <Link to="/" className="wordmark" aria-label="Campus Conference Scheduler, programme">
              <span className="wm-line">Campus Conference</span>
              <span className="wm-line">Scheduler</span>
            </Link>
            <p className="brand-dates">Thursday 12 and Friday 13 November 2026</p>
          </div>
          <div className="account">
            {user ? (
              <>
                <p><span className="who">{user.name}</span><span className="role">{ROLE_LABEL[user.role]}</span></p>
                <button type="button" className="small on-dark" onClick={async () => { await logout(); navigate('/'); }}>Sign out</button>
              </>
            ) : (
              <>
                <Link className="button small on-dark" to="/login">Sign in</Link>
                <Link className="button small" to="/signup">Create account</Link>
              </>
            )}
          </div>
        </div>
        <nav className="nav" aria-label="Main">
          <div className="nav-inner">
            <NavLink to="/" end>Programme</NavLink>
            <NavLink to="/summary">Summary</NavLink>
            {user && <NavLink to="/schedule">My schedule</NavLink>}
            {is('organiser', 'chair') && <NavLink to="/my-sessions">My sessions</NavLink>}
            {is('chair') && (
              <NavLink to="/review">
                Review queue{waiting > 0 && <span className="count-badge" aria-label={`${waiting} waiting`}>{waiting}</span>}
              </NavLink>
            )}
            {is('organiser', 'chair') && <Link className="button small nav-cta" to="/sessions/new">Propose a session</Link>}
          </div>
        </nav>
      </header>
      <main id="main" ref={main} className="page" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="site-footer">
        <p>Campus Conference Scheduler. CS344 Web Engineering, Assignment 3, idea 32.</p>
      </footer>
    </>
  );
}

/** Route guard: sends signed-out visitors to sign in, and blocks the wrong role. */
export function RequireRole({ roles, children }) {
  const { user, checking } = useAuth();
  const location = useLocation();
  if (checking) return <Loading label="Checking your account..." rows={0} />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role)) {
    return (
      <div className="state error" role="alert">
        <p>This page needs a {roles.map((r) => ROLE_LABEL[r].toLowerCase()).join(' or ')} account. You are signed in as {ROLE_LABEL[user.role].toLowerCase()}.</p>
      </div>
    );
  }
  return children;
}

/** Latest change as one line; opens to show the last 15. Refreshed every 30 seconds and after your own changes. */
export function ChangesLine({ refreshKey }) {
  const { data, error, reload } = useApi('/notices');
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    reload();
  }, [refreshKey, reload]);
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) reload(); }, 30000);
    return () => clearInterval(t);
  }, [reload]);
  const when = (at) => {
    const d = new Date(at);
    return d.toDateString() === new Date().toDateString()
      ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : d.toLocaleDateString([], { day: 'numeric', month: 'short' });
  };
  if (error) return <p className="changes-error">Could not load the latest changes. {error.message}</p>;
  const [latest, ...older] = data?.notices ?? [];
  if (!latest) return null;
  return (
    <details className="changes" aria-live="polite">
      <summary><span className="changes-label">Latest change, {when(latest.at)}</span> {latest.message}</summary>
      {older.length > 0 && (
        <ol>{older.map((n) => <li key={n.id}><time dateTime={n.at}>{when(n.at)}</time> {n.message}</li>)}</ol>
      )}
    </details>
  );
}
