export function AuthLayout({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
}) {
  return (
    <div className="auth-shell">
      <div className="auth-grid">
        <aside className="auth-aside" aria-label="Workspace overview">
          <div className="brand-mark">
            <span className="brand-dot" aria-hidden="true" />
            <span className="brand-name">Folio Notes</span>
          </div>
          <h1 className="aside-headline">
            A calm desk for thoughts worth keeping.
          </h1>
          <p className="aside-copy">
            Write clearly, organize your drafts, and keep your notes private to
            your account.
          </p>
          <ul className="aside-highlights">
            <li>Private per-account workspace</li>
            <li>Structured rich-text drafting</li>
            <li>Cookie-backed session security</li>
          </ul>
        </aside>

        <main className="auth-card">
          <div className="auth-card-header">
            {eyebrow && <p className="auth-eyebrow">{eyebrow}</p>}
            <h2 className="auth-title">{title}</h2>
            {subtitle && <p className="auth-subtitle">{subtitle}</p>}
          </div>

          {children}

          {footer && <div className="auth-footer">{footer}</div>}
        </main>
      </div>
    </div>
  );
}
