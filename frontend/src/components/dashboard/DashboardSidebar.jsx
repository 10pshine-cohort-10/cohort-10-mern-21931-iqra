import {
  CloseIcon,
  HomeIcon,
  NotebookIcon,
  UserIcon,
} from './DashboardIcons';
import { LogoRibbon } from './LogoRibbon';

export function DashboardSidebar({
  isDrawerOpen,
  setIsDrawerOpen,
  onNavigate,
  activeNav,
  selectedNotebook,
  selectSidebarDestination,
}) {
  return (
    <>
      <div
        className={`sidebar-backdrop ${isDrawerOpen ? 'is-open' : ''}`}
        onClick={() => setIsDrawerOpen(false)}
        aria-hidden="true"
      />

      <aside
        className={`scrapbook-sidebar ${isDrawerOpen ? 'is-drawer-open' : ''}`}
        aria-label="Primary navigation"
      >
        <div className="sidebar-top-row">
          <button
            type="button"
            className="sidebar-brand-btn"
            onClick={() => onNavigate('/')}
            aria-label="Go to Folio Notes home page"
          >
            <LogoRibbon />
          </button>

          <button
            type="button"
            className="sidebar-close-btn"
            aria-label="Close navigation menu"
            onClick={() => setIsDrawerOpen(false)}
          >
            <CloseIcon width={18} height={18} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main">
          <button
            type="button"
            className={`sidebar-nav-btn ${
              activeNav === 'home' && !selectedNotebook ? 'is-active' : ''
            }`}
            aria-current={
              activeNav === 'home' && !selectedNotebook ? 'page' : undefined
            }
            onClick={() => selectSidebarDestination('home')}
          >
            <HomeIcon />
            <span>Home</span>
          </button>

          <button
            type="button"
            className={`sidebar-nav-btn ${
              activeNav === 'notebooks' || selectedNotebook ? 'is-active' : ''
            }`}
            aria-current={
              activeNav === 'notebooks' || selectedNotebook ? 'page' : undefined
            }
            onClick={() => selectSidebarDestination('notebooks')}
          >
            <NotebookIcon />
            <span>My Notebooks</span>
          </button>

          <button
            type="button"
            className={`sidebar-nav-btn ${
              activeNav === 'profile' ? 'is-active' : ''
            }`}
            aria-current={activeNav === 'profile' ? 'page' : undefined}
            onClick={() => selectSidebarDestination('profile')}
          >
            <UserIcon />
            <span>Profile</span>
          </button>
        </nav>

        <div className="sidebar-footer-decor">
          <p className="sidebar-motto">Dream &middot; Plan &middot; Write</p>
          <svg
            className="sidebar-heart-line"
            viewBox="0 0 150 16"
            fill="none"
            stroke="#e79aa9"
            strokeWidth="1.3"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M2 9c14-8 28 6 44 0 10-4 18-4 24 0" />
            <path d="M80 9c6-4 14-4 24 0 16 6 30-8 44 0" />
            <path
              d="M75 12.5c-5-3.5-6.5-5-6.5-7a3.2 3.2 0 0 1 6.5-.8 3.2 3.2 0 0 1 6.5.8c0 2-1.5 3.5-6.5 7Z"
              fill="#f2a3b3"
              stroke="none"
            />
          </svg>
        </div>
      </aside>
    </>
  );
}
