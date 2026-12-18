import { FolioLogo } from './FolioLogo';

export function SessionCheckScreen() {
  return (
    <div className="home-shell">
      <header className="topbar">
        <div className="brand-mark">
          <FolioLogo className="brand-logo" />
        </div>
      </header>

      <main className="home-main">
        <section className="workspace-card" aria-busy="true">
          <p className="auth-eyebrow">Restoring session</p>
          <h1 className="workspace-title">Checking your account...</h1>
          <p className="workspace-copy">
            Verifying your active session with the server.
          </p>
        </section>
      </main>
    </div>
  );
}
