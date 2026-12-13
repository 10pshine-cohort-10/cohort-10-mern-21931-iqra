import { useState } from 'react';
import { getApiErrorMessage } from '../api/authApi';
import { useAuth } from '../context/auth-context';

export function HomePage({ onNavigate }) {
  const { user, isLoading, logout } = useAuth();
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
      onNavigate('/login', {
        notice: 'You have been signed out.',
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
          <span className="brand-dot" aria-hidden="true" />
          <span className="brand-name">Folio Notes</span>
        </div>

        <nav className="topbar-actions" aria-label="Account navigation">
          {user ? (
            <>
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
            </>
          ) : (
            !isLoading && (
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
            )
          )}
        </nav>
      </header>

      <main className="home-main">
        {logoutError && (
          <div className="alert alert-error" role="alert">
            {logoutError}
          </div>
        )}

        {isLoading ? (
          <section className="workspace-card" aria-busy="true">
            <p className="auth-eyebrow">Restoring session</p>
            <h1 className="workspace-title">Checking your account...</h1>
            <p className="workspace-copy">
              Verifying your active session with the server.
            </p>
          </section>
        ) : user ? (
          <section className="workspace-card">
            <p className="auth-eyebrow">Signed in</p>
            <h1 className="workspace-title">
              Welcome, {user.fullName}
            </h1>
            <p className="workspace-copy">
              Your session is active for <strong>{user.email}</strong>. Your
              personal Notes workspace is connected and ready for the next stage.
            </p>
          </section>
        ) : (
          <section className="workspace-card">
            <p className="auth-eyebrow">Personal Notes</p>
            <h1 className="workspace-title">
              Organize your ideas in one quiet place.
            </h1>
            <p className="workspace-copy">
              Sign in to continue to your notes or create a new account to get
              started.
            </p>
            <div className="workspace-actions">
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
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
