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

export function DashboardUtilityControls({
  extraClass = '',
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
}) {
  return (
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
          <div className="scrapbook-popover" role="menu">
            <div className="scrapbook-popover-header">
              <p className="scrapbook-popover-name">{user?.fullName}</p>
              <p className="scrapbook-popover-sub">{user?.email}</p>
            </div>
            <button
              type="button"
              role="menuitem"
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
              role="menuitem"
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
}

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
  showBanner = true,
}) {
  const isVeryLongGreeting = greetingText.length > 23;
  const isLongGreeting = greetingText.length > 15;

  const renderUtilityControls = (extraClass = '') => (
    <DashboardUtilityControls
      extraClass={extraClass}
      avatarInitial={avatarInitial}
      user={user}
      notes={notes}
      isLoadingNotes={isLoadingNotes}
      openMenu={openMenu}
      setOpenMenu={setOpenMenu}
      onOpenNewNote={onOpenNewNote}
      onOpenProfile={onOpenProfile}
      onLogout={onLogout}
      isLoggingOut={isLoggingOut}
    />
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

      {showBanner ? (
        <header className="dashboard-header">
          <HeaderLife />
          {renderUtilityControls('desktop-only-utility header-top-actions fx')}

          <h1
            className={`greeting-title fx ${
              isVeryLongGreeting
                ? 'is-very-compact'
                : isLongGreeting
                  ? 'is-compact'
                  : ''
            }`}
            aria-label={greetingText}
          >
            {Array.from(greetingText).map((ch, index) => (
              <span key={index} aria-hidden="true" style={{ '--i': index }}>
                {ch === ' ' ? '\u00a0' : ch}
              </span>
            ))}
          </h1>
          <div className="greeting-subtitle-row fx">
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
          </div>
        </header>
      ) : (
        <div className="detail-utility-bar desktop-only-utility">
          {renderUtilityControls()}
        </div>
      )}
    </>
  );
}
