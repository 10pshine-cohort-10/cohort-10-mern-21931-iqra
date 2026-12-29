import { useState } from 'react';
import {
  ArrowLeftIcon,
  ChecklistIcon,
  EditIcon,
  NotePageIcon,
  PlusIcon,
  TrashIcon,
} from './DashboardIcons';
import { getContentPreview} from './notebooks';

function formatNoteDate(dateValue) {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function NotebookDetailView({
  notebook,
  notes,
  isLoadingNotes,
  onBack,
  onOpenNewNote,
  onOpenNewChecklist,
  onUpdateNote,
  onDeleteNote,
}) {
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editError, setEditError] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [deletingNoteId, setDeletingNoteId] = useState(null);
  const [actionError, setActionError] = useState('');

  function startEditing(note) {
    setEditingNoteId(note.id);
    setEditTitle(note.title || '');
    setEditContent(note.content ?? '');
    setEditError('');
    setActionError('');
  }

  function cancelEditing() {
    setEditingNoteId(null);
    setEditTitle('');
    setEditContent('');
    setEditError('');
  }

  async function handleSaveEdit(event, noteId) {
    event.preventDefault();
    if (isSavingEdit) return;

    const trimmedTitle = editTitle.trim();
    if (!trimmedTitle) {
      setEditError('Please enter a title.');
      return;
    }
    if (trimmedTitle.length > 200) {
      setEditError('Title must be 200 characters or fewer.');
      return;
    }

    setIsSavingEdit(true);
    setEditError('');

    try {
      await onUpdateNote(noteId, {
        title: trimmedTitle,
        content: editContent,
      });
      cancelEditing();
    } catch (error) {
      setEditError(error.message || 'Unable to save changes right now.');
    } finally {
      setIsSavingEdit(false);
    }
  }

  async function handleDelete(noteId) {
    if (deletingNoteId) return;
    setDeletingNoteId(noteId);
    setActionError('');

    try {
      await onDeleteNote(noteId);
      if (editingNoteId === noteId) {
        cancelEditing();
      }
    } catch (error) {
      setActionError(error.message || 'Unable to delete this note right now.');
    } finally {
      setDeletingNoteId(null);
    }
  }

  const entryLabel = notes.length === 1 ? '1 note' : `${notes.length} notes`;

  return (
    <section
      className="notebook-detail-view"
      aria-labelledby="opened-notebook-title"
      style={{
        '--nb-accent': notebook.accent,
        '--nb-surface': notebook.surface,
      }}
    >
      <div className="notebook-detail-topbar">
        <button
          type="button"
          className="scrapbook-back-btn"
          onClick={onBack}
        >
          <ArrowLeftIcon width={18} height={18} />
          <span>Back to Dashboard</span>
        </button>

        <div className="notebook-detail-actions">
          <button
            type="button"
            className="scrapbook-pill-btn scrapbook-pill-btn-peach"
            onClick={() => onOpenNewChecklist(notebook.id)}
          >
            <ChecklistIcon width={17} height={17} />
            <span>New Checklist</span>
          </button>
          <button
            type="button"
            className="scrapbook-pill-btn scrapbook-pill-btn-pink"
            onClick={() => onOpenNewNote(notebook.id)}
          >
            <PlusIcon width={17} height={17} />
            <span>New Note</span>
          </button>
        </div>
      </div>

      <div className="notebook-hero-sheet">
        <div className="notebook-hero-cover-wrap">
          <img
            src={notebook.cover}
            alt=""
            className="notebook-hero-cover-img"
          />
          {!notebook.isStarter && (
            <div className="notebook-hero-label">
              <span className="notebook-hero-label-name">{notebook.name}</span>
            </div>
          )}
        </div>

        <div className="notebook-hero-meta">
          <span className="notebook-hero-badge">{entryLabel}</span>
          <h1 id="opened-notebook-title" className="notebook-hero-title">
            {notebook.name}
          </h1>
          <p className="notebook-hero-desc">
            {notebook.description ||
              'A quiet notebook for capturing your structured thoughts and drafts.'}
          </p>
        </div>
      </div>

      {actionError && (
        <div className="scrapbook-alert" role="alert">
          {actionError}
        </div>
      )}

      {isLoadingNotes ? (
        <div className="notebook-loading-card" role="status">
          Opening pages and loading your saved notes…
        </div>
      ) : notes.length === 0 ? (
        <div className="notebook-empty-card">
          <div className="notebook-empty-illustration" aria-hidden="true">
            <img
              src={notebook.cover}
              alt=""
              className="notebook-empty-cover-mini"
            />
          </div>
          <h2 className="notebook-empty-title">
            Your {notebook.name} notebook is waiting
          </h2>
          <p className="notebook-empty-copy">
            No pages have been written here yet. Capture a thought, outline, or
            checklist to begin.
          </p>
          <button
            type="button"
            className="scrapbook-pill-btn scrapbook-pill-btn-pink"
            onClick={() => onOpenNewNote(notebook.id)}
          >
            <NotePageIcon width={18} height={18} />
            <span>Create Your First Note</span>
          </button>
        </div>
      ) : (
        <div className="notebook-entries-grid">
          {notes.map((note) => {
            const isEditing = editingNoteId === note.id;
            const dateLabel = formatNoteDate(note.updatedAt || note.createdAt);

            return (
              <article className="notebook-entry-card" key={note.id}>
                {isEditing ? (
                  <form
                    className="notebook-edit-form"
                    onSubmit={(event) => handleSaveEdit(event, note.id)}
                  >
                    {editError && (
                      <div className="scrapbook-alert" role="alert">
                        {editError}
                      </div>
                    )}
                    <div className="scrapbook-field">
                      <label
                        className="scrapbook-field-label"
                        htmlFor={`edit-title-${note.id}`}
                      >
                        Title
                      </label>
                      <input
                        id={`edit-title-${note.id}`}
                        className="scrapbook-input"
                        value={editTitle}
                        onChange={(event) => setEditTitle(event.target.value)}
                        maxLength={200}
                        disabled={isSavingEdit}
                      />
                    </div>
                    <div className="scrapbook-field">
                      <label
                        className="scrapbook-field-label"
                        htmlFor={`edit-content-${note.id}`}
                      >
                        Note Content
                      </label>
                      <textarea
                        id={`edit-content-${note.id}`}
                        className="scrapbook-textarea"
                        value={editContent}
                        onChange={(event) => setEditContent(event.target.value)}
                        rows={4}
                        disabled={isSavingEdit}
                      />
                    </div>
                    <div className="notebook-edit-actions">
                      <button
                        type="submit"
                        className="scrapbook-pill-btn scrapbook-pill-btn-pink"
                        disabled={isSavingEdit}
                      >
                        {isSavingEdit ? 'Saving…' : 'Save Changes'}
                      </button>
                      <button
                        type="button"
                        className="scrapbook-back-btn"
                        onClick={cancelEditing}
                        disabled={isSavingEdit}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="notebook-entry-header">
                      <h3 className="notebook-entry-title">{note.title}</h3>
                      <div className="notebook-entry-controls">
                        <button
                          type="button"
                          className="notebook-icon-btn"
                          onClick={() => startEditing(note)}
                          aria-label={`Edit ${note.title}`}
                          disabled={isSavingEdit}
                        >
                          <EditIcon />
                        </button>
                        <button
                          type="button"
                          className="notebook-icon-btn notebook-icon-btn-danger"
                          onClick={() => handleDelete(note.id)}
                          disabled={deletingNoteId === note.id}
                          aria-label={`Delete ${note.title}`}
                        >
                          <TrashIcon />
                        </button>
                      </div>
                    </div>
                    <p className="notebook-entry-preview">
                      {getContentPreview(note.content, 220)}
                    </p>
                    {dateLabel && (
                      <p className="notebook-entry-meta">Updated {dateLabel}</p>
                    )}
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
