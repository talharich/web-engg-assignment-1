import { useEffect } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, ROLE_LABEL } from '../auth.jsx';
import { useApi } from '../hooks.js';
import { Loading } from './ui.jsx';

/** Header with role-aware navigation, then the current page. */
export function Layout() {
  const { user, logout, is } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="site-header">
        <div className="header-top">
          <div>
            <h1><Link to="/">Campus Conference Scheduler</Link></h1>
            <p>Propose sessions, avoid room and speaker clashes, register for talks and see what changed.</p>
          </div>
          <div className="account">
            {user ? (
              <>
                <p><strong>{user.name}</strong><span className="role">{ROLE_LABEL[user.role]}</span></p>
                <button type="button" className="small quiet on-dark" onClick={async () => { await logout(); navigate('/'); }}>Sign out</button>
              </>
            ) : (
              <>
                <Link className="button small" to="/login">Sign in</Link>
                <Link className="button small quiet on-dark" to="/signup">Create account</Link>
              </>
            )}
          </div>
        </div>
        <nav aria-label="Main">
          <NavLink to="/" end>Programme</NavLink>
          <NavLink to="/summary">Summary</NavLink>
          {user && <NavLink to="/schedule">My schedule</NavLink>}
          {is('organiser', 'chair') && <NavLink to="/my-sessions">My sessions</NavLink>}
          {is('organiser', 'chair') && <NavLink to="/sessions/new">Propose</NavLink>}
          {is('chair') && <NavLink to="/review">Review queue</NavLink>}
        </nav>
      </header>
      <main id="main" className="page">
        <Outlet />
      </main>
      <footer className="site-footer">CS344 Assignment 3, idea 32. React, Express and MongoDB.</footer>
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

/** Latest change notifications, refreshed every 30 seconds. */
export function NoticesPanel({ refreshKey }) {
  const { data, error, reload } = useApi('/notices');
  useEffect(() => { reload(); }, [refreshKey, reload]);
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) reload(); }, 30000);
    return () => clearInterval(t);
  }, [reload]);
  const time = (at) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return (
    <section className="panel" aria-labelledby="notice-h">
      <h2 id="notice-h">Change notifications</h2>
      {error && <p className="msg error">Could not load notifications. {error.message}</p>}
      <ul className="notices" aria-live="polite">
        {data?.notices.map((n) => <li key={n.id}><time dateTime={n.at}>{time(n.at)}</time>{n.message}</li>)}
        {data && !data.notices.length && <li>No changes yet.</li>}
      </ul>
    </section>
  );
}
