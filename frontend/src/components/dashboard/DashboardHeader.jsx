import avatarImg from '../../assets/dashboard/avatar.jpg';
import logoMainImg from '../../assets/dashboard/logo-main.png';
import logoRibbonImg from '../../assets/dashboard/logo-ribbon.png';
import {
  BellIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  MenuIcon,
} from './DashboardIcons';
import { HeaderLife } from './HeaderLife';

export function DashboardHeader({
  greetingText,
  avatarInitial,
  user,
  notes,
  isLoadingNotes,
  openMenu,
  setOpenMenu,
  onOpenNewNote,
  onOpenProfile,
  onLogout,
  isLoggingOut,
  isDrawerOpen,
  setIsDrawerOpen,
}) {
  const isLongGreeting = greetingText.length > 16;

  const renderUtilityControls = (extraClass = '') => (
    <div
      className={`header-utility-row ${extraClass}`}
      data-popover-container="true"
    >
      <div className="popover-anchor">
        <button
          type="button"
          className="utility-icon-btn has-bell-ring"
          aria-label="Notifications"
          aria-expanded={openMenu === 'notifications'}
          onClick={() =>
            setOpenMenu((previous) =>
              previous === 'notifications' ? null : 'notifications'
            )
          }
        >
          <BellIcon />
          <span className="bell-indicator-dot" aria-hidden="true" />
        </button>
        {openMenu === 'notifications' && (
          <div className="scrapbook-popover" role="region" aria-label="Activity">
            <div className="scrapbook-popover-header">
              <p className="scrapbook-popover-name">Workspace Status</p>
              <p className="scrapbook-popover-sub">
                {isLoadingNotes
                  ? 'Syncing your notes…'
                  : notes.length === 1
                    ? '1 synced note in your workspace.'
                    : `${notes.length} synced notes in your workspace.`}
              </p>
            </div>
            <button
              type="button"
              className="scrapbook-popover-item"
              onClick={() => {
                setOpenMenu(null);
                onOpenNewNote();
              }}
            >
              <span>Write a new note</span>
              <ChevronRightIcon width={15} height={15} />
            </button>
          </div>
        )}
      </div>

      <span className="utility-icon-btn settings-visual" aria-hidden="true">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
        </svg>
      </span>

      <div className="popover-anchor">
        <button
          type="button"
          className="profile-menu-trigger"
          aria-label="Account menu"
          aria-expanded={openMenu === 'profile'}
          onClick={() =>
            setOpenMenu((previous) => (previous === 'profile' ? null : 'profile'))
          }
        >
          <img
            src={avatarImg}
            alt=""
            className="profile-avatar-img"
            aria-hidden="true"
          />
          <span className="sr-only">{avatarInitial}</span>
          <ChevronDownIcon />
        </button>
        {openMenu === 'profile' && (
          <div className="scrapbook-popover">
            <div className="scrapbook-popover-header">
              <p className="scrapbook-popover-name">{user?.fullName}</p>
              <p className="scrapbook-popover-sub">{user?.email}</p>
            </div>
            <button
              type="button"
              className="scrapbook-popover-item"
              onClick={() => {
                setOpenMenu(null);
                onOpenProfile();
              }}
            >
              <span>My Profile</span>
            </button>
            <div className="scrapbook-popover-divider" />
            <button
              type="button"
              className="scrapbook-popover-item is-danger"
              onClick={onLogout}
              disabled={isLoggingOut}
            >
              <span>{isLoggingOut ? 'Logging out…' : 'Log Out'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <header className="mobile-topbar">
        <div className="mobile-topbar-left">
          <button
            type="button"
            className="mobile-menu-btn"
            aria-label="Open navigation menu"
            aria-expanded={isDrawerOpen}
            onClick={() => setIsDrawerOpen(true)}
          >
            <MenuIcon />
          </button>
          <span className="mobile-logo-stack">
            <img
              src={logoMainImg}
              alt="Folio Notes"
              className="mobile-folio-logo"
              draggable="false"
            />
            <img
              src={logoRibbonImg}
              alt=""
              className="mobile-folio-logo mobile-folio-ribbon"
              aria-hidden="true"
              draggable="false"
            />
          </span>
        </div>
        {renderUtilityControls()}
      </header>

      <header className="dashboard-header">
        <HeaderLife />
        {renderUtilityControls('desktop-only-utility header-top-actions')}

        <h1
          className={`greeting-title ${isLongGreeting ? 'is-compact' : ''}`}
          aria-label={greetingText}
        >
          {Array.from(greetingText).map((ch, index) => (
            <span key={index} aria-hidden="true" style={{ '--i': index }}>
              {ch === ' ' ? '\u00a0' : ch}
            </span>
          ))}
        </h1>
        <p className="greeting-subtitle">
          Let&rsquo;s capture your thoughts today.
        </p>
        <svg
          className="greeting-dash"
          viewBox="0 0 120 36"
          fill="none"
          stroke="#ee9aa8"
          strokeWidth="2.2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path pathLength="1" d="M3 30c22-6 56-14 112-22" />
        </svg>
      </header>
    </>
  );
}
