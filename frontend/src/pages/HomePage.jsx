import { useState } from 'react';
import { getApiErrorMessage } from '../api/authApi';
import { useAuth } from '../context/auth-context';
import { FolioLogo } from '../components/FolioLogo';

export function HomePage({ onNavigate, notice = '' }) {
  const { user, isLoading, logout, sessionNotice } = useAuth();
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
          {!isLoading &&
            (user ? (
              <>
                <a
                  href="/dashboard"
                  className="btn btn-primary"
                  onClick={(event) => handleNavClick(event, '/dashboard')}
                >
                  Dashboard
                </a>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                >
                  {isLoggingOut ? 'Signing out...' : 'Sign out'}
                </button>
              </>
            ) : (
              <>
                <a
                  href="/login"
                  className="btn btn-ghost"
                  onClick={(event) => handleNavClick(event, '/login')}
                >
                  Sign in
                </a>
                <a
                  href="/register"
                  className="btn btn-primary"
                  onClick={(event) => handleNavClick(event, '/register')}
                >
                  Create account
                </a>
              </>
            ))}
        </nav>
      </header>

      <main className="home-main">
        {notice && (
          <div className="alert alert-success" role="status">
            {notice}
          </div>
        )}

        {(logoutError || sessionNotice) && (
          <div className="alert alert-error" role="alert">
            {logoutError || sessionNotice}
          </div>
        )}

        {sessionNotice && sessionNotice !== notice && sessionNotice !== logoutError && (
          <div className="alert alert-error" role="alert">
            {sessionNotice}
          </div>
        )}

        <section className="workspace-card">
          <p className="auth-eyebrow">Personal Notes</p>
          <h1 className="workspace-title">
            Organize your ideas in one quiet place.
          </h1>
          <p className="workspace-copy">
            Keep structured drafts, rich-text notes, and private ideas synced
            under your account.
          </p>

          {!isLoading && (
            <div className="workspace-actions">
              {user ? (
                <a
                  href="/dashboard"
                  className="btn btn-primary"
                  onClick={(event) => handleNavClick(event, '/dashboard')}
                >
                  Dashboard
                </a>
              ) : (
                <>
                  <a
                    href="/login"
                    className="btn btn-primary"
                    onClick={(event) => handleNavClick(event, '/login')}
                  >
                    Sign in
                  </a>
                  <a
                    href="/register"
                    className="btn btn-secondary"
                    onClick={(event) => handleNavClick(event, '/register')}
                  >
                    Create account
                  </a>
                </>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
