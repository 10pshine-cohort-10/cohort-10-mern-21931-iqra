import { useState } from 'react';
import { getApiErrorMessage } from '../api/authApi';
import { useAuth } from '../context/auth-context';
import { FolioLogo } from '../components/FolioLogo';

export function DashboardPage({ onNavigate }) {
  const { user, logout, sessionNotice } = useAuth();
  const [logoutError, setLogoutError] = useState('');
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    if (isLoggingOut) {
      return;
    }

    setIsLoggingOut(true);
    setLogoutError('');

    try {
      await logout();
      onNavigate('/', {
        notice: 'You have been signed out.',
        replace: true,
      });
    } catch (error) {
      setLogoutError(
        getApiErrorMessage(error, 'Unable to sign out right now. Please retry.')
      );
    } finally {
      setIsLoggingOut(false);
    }
  }

  function handleNavClick(event, path) {
    if (
      event.defaultPrevented ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    onNavigate(path);
  }

  return (
    <div className="home-shell">
      <header className="topbar">
        <div className="brand-mark">
          <FolioLogo className="brand-logo" />
        </div>

        <nav className="topbar-actions" aria-label="Account navigation">
          <a
            href="/"
            className="btn btn-ghost"
            onClick={(event) => handleNavClick(event, '/')}
          >
            Home
          </a>
          <div className="user-pill">
            <span className="user-pill-name">{user.fullName}</span>
            <span className="user-pill-email">{user.email}</span>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleLogout}
            disabled={isLoggingOut}
          >
            {isLoggingOut ? 'Signing out...' : 'Sign out'}
          </button>
        </nav>
      </header>

      <main className="home-main">
        {(logoutError || sessionNotice) && (
          <div className="alert alert-error" role="alert">
            {logoutError || sessionNotice}
          </div>
        )}

        <section className="workspace-card">
          <p className="auth-eyebrow">Dashboard</p>
          <h1 className="workspace-title">Welcome, {user.fullName}</h1>
          <p className="workspace-copy">
            Your session is active for <strong>{user.email}</strong>. Your
            personal Notes workspace is connected and ready for the next stage.
          </p>
        </section>
      </main>
    </div>
  );
}
