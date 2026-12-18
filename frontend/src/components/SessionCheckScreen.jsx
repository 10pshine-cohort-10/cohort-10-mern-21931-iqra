import { FolioLogo } from './FolioLogo';

export function SessionCheckScreen({ hasError = false, onRetry }) {
  return (
    <div className="home-shell">
      <header className="topbar">
        <div className="brand-mark">
          <FolioLogo className="brand-logo" />
        </div>
      </header>

      <main className="home-main">
        <section className="workspace-card" aria-busy={!hasError}>
          <p className="auth-eyebrow">
            {hasError ? 'Connection problem' : 'Restoring session'}
          </p>
          <h1 className="workspace-title">
            {hasError ? 'Unable to check your account' : 'Checking your account...'}
          </h1>
          <p className="workspace-copy">
            {hasError
              ? 'We could not reach the server. Check your connection and try again.'
              : 'Verifying your active session with the server.'}
          </p>
          {hasError && (
            <button type="button" onClick={onRetry}>
              Try again
            </button>
          )}
        </section>
      </main>
    </div>
  );
}
