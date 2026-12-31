import {
  CloseIcon,
  PlusIcon,
  SearchIcon,
  SlidersIcon,
} from './DashboardIcons';
import { getContentPreview, getSearchViewState } from './notebooks';

const FILTER_OPTIONS = [
  { id: 'all', label: 'All notebooks' },
  { id: 'with-entries', label: 'With notes only' },
  { id: 'empty', label: 'Empty notebooks' },
];

const SORT_OPTIONS = [
  { id: 'default', label: 'Starter order' },
  { id: 'name', label: 'Name (A–Z)' },
  { id: 'count', label: 'Most notes' },
];

export function DashboardSearch({
  searchQuery,
  setSearchQuery,
  openMenu,
  setOpenMenu,
  notebookFilter,
  setNotebookFilter,
  notebookSort,
  setNotebookSort,
  onCreateNote,
  normalizedQuery,
  matchingNotes,
  notesError,
  isLoadingNotes,
  onSelectNote,
  onResetSearch,
}) {
  const searchViewState = getSearchViewState({
    normalizedQuery,
    notesError,
    isLoadingNotes,
    matchingCount: matchingNotes.length,
  });

  return (
    <>
      <div className="search-controls-row">
        <div className="scrapbook-search-box fx">
          <SearchIcon className="scrapbook-search-icon" width={18} height={18} />
          <input
            id="notes-search"
            type="search"
            className="scrapbook-search-input"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search your notes..."
            aria-label="Search your notebooks and notes"
          />
          {searchQuery && (
            <button
              type="button"
              className="scrapbook-search-clear"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
            >
              <CloseIcon width={14} height={14} />
            </button>
          )}
        </div>
        <button
          type="button"
          className="scrapbook-pill-btn scrapbook-pill-btn-pink search-new-note-btn fx"
          onClick={onCreateNote}
        >
          <PlusIcon width={16} height={16} />
          <span>New Note</span>
        </button>
        <div className="popover-anchor search-filter-anchor fx" data-popover-container="true">
          <button
            type="button"
            className={`filter-icon-btn ${
              notebookFilter !== 'all' || notebookSort !== 'default'
                ? 'is-filtered'
                : ''
            }`}
            aria-label="Filter and sort notebooks"
            aria-expanded={openMenu === 'filter'}
            onClick={() =>
              setOpenMenu((previous) => (previous === 'filter' ? null : 'filter'))
            }
          >
            <SlidersIcon width={18} height={18} />
          </button>
          {openMenu === 'filter' && (
            <div className="scrapbook-popover" role="menu">
              <p className="scrapbook-popover-section-label">Show</p>
              {FILTER_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={notebookFilter === option.id}
                  className={`scrapbook-popover-item ${notebookFilter === option.id ? 'is-selected' : ''}`}
                  onClick={() => {
                    setNotebookFilter(option.id);
                    setOpenMenu(null);
                  }}
                >
                  <span>{option.label}</span>
                </button>
              ))}
              <div className="scrapbook-popover-divider" />
              <p className="scrapbook-popover-section-label">Sort by</p>
              {SORT_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={notebookSort === option.id}
                  className={`scrapbook-popover-item ${notebookSort === option.id ? 'is-selected' : ''}`}
                  onClick={() => {
                    setNotebookSort(option.id);
                    setOpenMenu(null);
                  }}
                >
                  <span>{option.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {normalizedQuery && (
        <section className="search-results-section" aria-label="Matching notes">
          <div className="section-title-bar section-title-bar-compact">
            <h2 className="section-title-heading search-results-heading">
              Matching Notes
            </h2>
            <i className="section-title-rule" aria-hidden="true" />
          </div>
          {notesError ? (
            <p className="notebook-empty-copy search-status-copy" role="status">
              Search is unavailable until your notes finish loading.
            </p>
          ) : isLoadingNotes ? (
            <p className="notebook-empty-copy search-status-copy" role="status">
              Searching your notes…
            </p>
          ) : searchViewState === 'empty' ? (
            <div className="search-empty-state" role="status">
              <h3 className="search-empty-title">No matching notes found</h3>
              <p className="search-empty-copy">
                Try another search, or reset to see all your notebooks.
              </p>
              <button
                type="button"
                className="search-reset-btn"
                onClick={onResetSearch}
              >
                Reset Search
              </button>
            </div>
          ) : (
            <div className={`search-results-list ${matchingNotes.length === 1 ? 'is-single-result' : ''}`}>
              {matchingNotes.map((note) => (
                <button
                  key={note.id}
                  type="button"
                  className="search-note-hit"
                  onClick={() => onSelectNote(note.notebookId, note.id)}
                >
                  <span className="search-note-nb-badge">{note.notebookName}</span>
                  <span className="search-note-title">{note.title}</span>
                  <span className="search-note-preview">
                    {getContentPreview(note.content, 110)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </>
  );
}
