import { useMemo, useState } from 'react';
import {
  NOTE_MOODS,
  formatShortNoteDate,
  getContentPreview,
  groupAndFilterNotebookNotes,
} from './notebooks';
import styles from './NotebookNotesList.module.css';

const FILTERS = [
  ['all', 'All'],
  ['pinned', 'Pinned'],
  ['fav', 'Favorites'],
];

export function NotebookNotesList({
  notebookName,
  notes,
  visibleNoteIds,
  overlay = false,
  onClose,
  onJumpToNote,
  onEditNote,
  onRequestDelete,
  onCreateNewNote,
  deletingNoteId,
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');

  const { groups } = useMemo(() => {
    const byTab = notes.filter((n) =>
      filter === 'pinned' ? Boolean(n.pinned) : filter === 'fav' ? Boolean(n.fav) : true
    );
    return groupAndFilterNotebookNotes(byTab, query);
  }, [notes, query, filter]);

  return (
    <aside
      className={`${styles.list} ${overlay ? styles.overlay : ''}`}
      aria-label={`Pages in ${notebookName}`}
    >
      <h2 className={styles.h}>
        Pages in {notebookName}
        {overlay && (
          <button
            type="button"
            className={styles.close}
            aria-label="Close pages list"
            onClick={onClose}
          >
            ×
          </button>
        )}
      </h2>

      <label className={styles.search}>
        <svg
          viewBox="0 0 24 24"
          width="17"
          height="17"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="6.5" />
          <path d="m20 20-4-4" />
        </svg>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search pages, tags..."
          aria-label={`Search pages in ${notebookName}`}
        />
        {query && (
          <button
            type="button"
            className={styles.clearBtn}
            aria-label="Clear page search"
            onClick={() => setQuery('')}
          >
            ×
          </button>
        )}
      </label>

      <div className={styles.chips} role="tablist" aria-label="Filter pages">
        {FILTERS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={filter === id}
            className={filter === id ? styles.chipOn : ''}
            onClick={() => setFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className={styles.scroll}>
        {groups.map((group) => (
          <section key={group.label}>
            <h3 className={styles.group}>{group.label}</h3>
            {group.items.map((note) => {
              const isCurrent = visibleNoteIds.some(
                (id) => String(id) === String(note.id)
              );
              const label = note.title || 'Untitled page';
              const mood = NOTE_MOODS.find((m) => m.id === (note.mood || 'calm'));
              return (
                <div
                  key={note.id}
                  className={`${styles.card} ${isCurrent ? styles.cur : ''}`}
                >
                  <button
                    type="button"
                    className={styles.main}
                    aria-label={`Open page ${label}`}
                    aria-current={isCurrent ? 'page' : undefined}
                    onClick={() => onJumpToNote(note.id)}
                  >
                    <strong>
                      {note.pinned && (
                        <i aria-label="Pinned" className={styles.pinBadge}>
                          📌
                        </i>
                      )}
                      <span className={styles.cardTitle}>{label}</span>
                      {note.fav && (
                        <i aria-label="Favorite" className={styles.favBadge}>
                          ♥
                        </i>
                      )}
                    </strong>
                    <span className={styles.snip}>
                      {getContentPreview(note.content, 95)}
                    </span>
                    <span className={styles.meta}>
                      <time>{formatShortNoteDate(note.updatedAt || note.createdAt)}</time>
                      {mood && (
                        <em>
                          {mood.emoji} {mood.label}
                        </em>
                      )}
                    </span>
                  </button>

                  <span className={styles.rowActs}>
                    <button
                      type="button"
                      aria-label={`Edit ${label}`}
                      title="Edit"
                      onClick={() => onEditNote(note)}
                    >
                      <svg
                        viewBox="0 0 24 24"
                        width="16"
                        height="16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="m4 20 1-4L16 5l3 3L8 19l-4 1ZM14 7l3 3" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      className={styles.del}
                      aria-label={`Delete ${label}`}
                      title="Delete"
                      disabled={Boolean(deletingNoteId)}
                      onClick={(event) => onRequestDelete(note, undefined, event.currentTarget)}
                    >
                      <svg
                        viewBox="0 0 24 24"
                        width="16"
                        height="16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />
                      </svg>
                    </button>
                  </span>
                </div>
              );
            })}
          </section>
        ))}

        {!groups.length && (
          <p className={styles.none}>
            {notes.length ? 'No pages match.' : 'No pages yet.'}{' '}
            <button type="button" onClick={onCreateNewNote}>
              Write one ✦
            </button>
          </p>
        )}
      </div>
    </aside>
  );
}
