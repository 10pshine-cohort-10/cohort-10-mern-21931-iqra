import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeftIcon,
  ChecklistIcon,
  EditIcon,
  NotePageIcon,
  PlusIcon,
  TrashIcon,
} from './DashboardIcons';
import { getContentPreview, getReadableText } from './notebooks';
import { runDeleteOnce } from './noteDeletion';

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
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const deleteInFlightRef = useRef(false);
  const deleteTriggerRef = useRef(null);
  const backButtonRef = useRef(null);
  const detailViewRef = useRef(null);
  const deleteDialogRef = useRef(null);
  const deleteCancelButtonRef = useRef(null);

  function startEditing(note) {
    setEditingNoteId(note.id);
    setEditTitle(note.title || '');
    setEditContent(getReadableText(note.content));
    setEditError('');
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
    if (deleteInFlightRef.current) return;
    setDeletingNoteId(noteId);
    setDeleteError('');

    try {
      const didDelete = await runDeleteOnce(deleteInFlightRef, () =>
        onDeleteNote(noteId)
      );
      if (!didDelete) return;
      if (editingNoteId === noteId) {
        cancelEditing();
      }
      setDeleteTarget(null);
      requestAnimationFrame(() => {
        if (deleteTriggerRef.current?.isConnected) {
          deleteTriggerRef.current.focus({ preventScroll: true });
        } else {
          backButtonRef.current?.focus({ preventScroll: true });
        }
      });
    } catch (error) {
      setDeleteError(error.message || 'Unable to delete this note right now.');
    } finally {
      setDeletingNoteId(null);
    }
  }

  const closeDeleteDialog = useCallback(() => {
    if (deleteInFlightRef.current) return;
    setDeleteTarget(null);
    setDeleteError('');
    requestAnimationFrame(() =>
      deleteTriggerRef.current?.focus({ preventScroll: true })
    );
  }, []);

  useEffect(() => {
    if (!deleteTarget) return undefined;

    deleteCancelButtonRef.current?.focus();

    function handleDialogKeyDown(event) {
      if (event.key === 'Escape') {
        if (!deleteInFlightRef.current) {
          event.preventDefault();
          event.stopPropagation();
          closeDeleteDialog();
        }
        return;
      }

      if (event.key !== 'Tab') return;

      const dialogEl = deleteDialogRef.current;
      if (!dialogEl) return;

      const focusableButtons = Array.from(
        dialogEl.querySelectorAll('button:not(:disabled)')
      );

      if (focusableButtons.length === 0) {
        event.preventDefault();
        dialogEl.focus();
        return;
      }

      const firstButton = focusableButtons[0];
      const lastButton = focusableButtons[focusableButtons.length - 1];
      const activeInsideDialog = dialogEl.contains(document.activeElement);

      if (!activeInsideDialog) {
        event.preventDefault();
        (event.shiftKey ? lastButton : firstButton).focus();
        return;
      }

      if (event.shiftKey && (document.activeElement === firstButton || document.activeElement === dialogEl)) {
        event.preventDefault();
        lastButton.focus();
      } else if (!event.shiftKey && document.activeElement === lastButton) {
        event.preventDefault();
        firstButton.focus();
      }
    }

    document.addEventListener('keydown', handleDialogKeyDown);
    return () => document.removeEventListener('keydown', handleDialogKeyDown);
  }, [deleteTarget, closeDeleteDialog]);

  useEffect(() => {
    if (!deleteTarget) return undefined;

    const body = document.body;
    const root = document.documentElement;
    const main = detailViewRef.current?.closest('.dashboard-main');
    const previousBodyOverflow = {
      overflow: body.style.overflow,
      overflowX: body.style.overflowX,
      overflowY: body.style.overflowY,
    };
    const previousRootOverflow = {
      overflow: root.style.overflow,
      overflowX: root.style.overflowX,
      overflowY: root.style.overflowY,
    };
    const previousMainOverflow = main
      ? {
          overflow: main.style.overflow,
          overflowX: main.style.overflowX,
          overflowY: main.style.overflowY,
        }
      : null;
    const previousWindowScrollX = window.scrollX;
    const previousWindowScrollY = window.scrollY;
    const previousMainScrollTop = main?.scrollTop;

    body.style.overflow = 'hidden';
    root.style.overflow = 'hidden';
    if (main) main.style.overflow = 'hidden';

    return () => {
      body.style.overflow = previousBodyOverflow.overflow;
      body.style.overflowX = previousBodyOverflow.overflowX;
      body.style.overflowY = previousBodyOverflow.overflowY;
      root.style.overflow = previousRootOverflow.overflow;
      root.style.overflowX = previousRootOverflow.overflowX;
      root.style.overflowY = previousRootOverflow.overflowY;
      if (main && previousMainOverflow) {
        main.style.overflow = previousMainOverflow.overflow;
        main.style.overflowX = previousMainOverflow.overflowX;
        main.style.overflowY = previousMainOverflow.overflowY;
      }
      if (main && previousMainScrollTop !== undefined) {
        main.scrollTop = previousMainScrollTop;
      }
      window.scrollTo(previousWindowScrollX, previousWindowScrollY);
    };
  }, [deleteTarget]);

  const entryLabel = notes.length === 1 ? '1 note' : `${notes.length} notes`;

  return (
    <section
      ref={detailViewRef}
      className="notebook-detail-view"
      aria-labelledby="opened-notebook-title"
      style={{
        '--nb-accent': notebook.accent,
        '--nb-surface': notebook.surface,
      }}
    >
      <header className="notebook-header-bar">
        <div className="notebook-header-identity">
          <button
            ref={backButtonRef}
            type="button"
            className="scrapbook-back-btn"
            onClick={onBack}
          >
            <ArrowLeftIcon width={17} height={17} />
            <span>Back to Dashboard</span>
          </button>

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
            <div className="notebook-hero-title-row">
              <h1 id="opened-notebook-title" className="notebook-hero-title">
                {notebook.name}
              </h1>
              <span className="notebook-hero-badge">{entryLabel}</span>
            </div>
            <p className="notebook-hero-desc">
              {notebook.description ||
                'A quiet notebook for capturing your structured thoughts and drafts.'}
            </p>
          </div>
        </div>

        <div className="notebook-detail-actions">
          <button
            type="button"
            className="scrapbook-pill-btn scrapbook-pill-btn-peach scrapbook-pill-btn-compact"
            onClick={() => onOpenNewChecklist(notebook.id)}
          >
            <ChecklistIcon width={16} height={16} />
            <span>New Checklist</span>
          </button>
          <button
            type="button"
            className="scrapbook-pill-btn scrapbook-pill-btn-pink scrapbook-pill-btn-compact"
            onClick={() => onOpenNewNote(notebook.id)}
          >
            <PlusIcon width={16} height={16} />
            <span>New Note</span>
          </button>
        </div>
      </header>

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
              <article
                className={`notebook-entry-card ${isEditing ? 'is-editing' : ''}`}
                key={note.id}
              >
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
                        className="scrapbook-pill-btn scrapbook-pill-btn-pink scrapbook-pill-btn-compact"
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
                      <h3
                        className="notebook-entry-title"
                        title={note.title || 'Untitled note'}
                      >
                        {note.title || 'Untitled note'}
                      </h3>
                      <div className="notebook-entry-controls">
                        <button
                          type="button"
                          className="notebook-icon-btn"
                          onClick={() => startEditing(note)}
                          aria-label={`Edit ${note.title}`}
                        >
                          <EditIcon />
                        </button>
                        <button
                          type="button"
                          className="notebook-icon-btn notebook-icon-btn-danger"
                          onClick={(event) => {
                            deleteTriggerRef.current = event.currentTarget;
                            setDeleteError('');
                            setDeleteTarget(note);
                          }}
                          disabled={Boolean(deletingNoteId)}
                          aria-label={`Delete ${note.title}`}
                        >
                          <TrashIcon />
                        </button>
                      </div>
                    </div>
                    <p className="notebook-entry-preview">
                      {getContentPreview(note.content, 140)}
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

      {deleteTarget && createPortal(
        <div
          className="scrapbook-modal-backdrop scrapbook-modal-backdrop-soft"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeDeleteDialog();
          }}
        >
          <div
            ref={deleteDialogRef}
            tabIndex={-1}
            className="scrapbook-modal scrapbook-modal-confirm"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-note-dialog-title"
            aria-describedby="delete-note-dialog-description"
          >
            <div className="scrapbook-modal-header">
              <h2 id="delete-note-dialog-title" className="scrapbook-modal-title">
                Delete note?
              </h2>
            </div>
            <p id="delete-note-dialog-description" className="scrapbook-confirm-copy">
              Permanently delete “{deleteTarget.title || 'Untitled note'}”?
              This action cannot be undone.
            </p>
            {deleteError && (
              <div className="scrapbook-alert" role="alert">
                {deleteError}
              </div>
            )}
            <div className="scrapbook-modal-footer">
              <button
                ref={deleteCancelButtonRef}
                type="button"
                className="scrapbook-back-btn"
                onClick={closeDeleteDialog}
                disabled={Boolean(deletingNoteId)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="scrapbook-pill-btn scrapbook-pill-btn-pink scrapbook-pill-btn-compact"
                onClick={() => handleDelete(deleteTarget.id)}
                disabled={Boolean(deletingNoteId)}
              >
                {deletingNoteId === deleteTarget.id ? 'Deleting…' : 'Delete Note'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </section>
  );
}
