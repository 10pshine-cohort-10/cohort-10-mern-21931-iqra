import { useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import { ArrowLeftIcon } from './DashboardIcons';
import { EDITOR_EXTENSIONS } from './noteEditorExtensions';
import { NoteRichToolbar } from './NoteRichToolbar';
import {
  cancelNoteDraft,
  prepareHtmlForTipTap,
  saveExistingNoteDraft,
  saveNewNoteDraft,
  serializeTipTapHtml,
} from './noteRichText';

/**
 * @typedef {Object} NoteEditorViewProps
 * @property {{ id: string, name: string, accent?: string, surface?: string, cover?: string }} notebook
 * @property {Array<{ id: string, name: string, cover?: string }>} [notebooks]
 * @property {{ id: string | number, title: string, content?: string, updatedAt?: string }} note
 * @property {boolean} [isNewNote]
 * @property {(notebookId: string) => void} [onNotebookChange]
 * @property {() => void} [onCancel]
 * @property {(payload: { title: string, content: string }) => Promise<unknown>} onSave
 */
/** @param {NoteEditorViewProps} props */
export function NoteEditorView({
  notebook,
  notebooks = [],
  note,
  isNewNote = false,
  onNotebookChange,
  onCancel,
  onSave,
}) {
  const [title, setTitle] = useState(note.title || '');
  const [contentHtml, setContentHtml] = useState(() =>
    prepareHtmlForTipTap(note.content)
  );
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const initialContent = serializeTipTapHtml(prepareHtmlForTipTap(note.content));

  const editor = useEditor({
    extensions: EDITOR_EXTENSIONS,
    content: prepareHtmlForTipTap(note.content),
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: 'note-editor-surface',
        role: 'textbox',
        'aria-label': 'Note content',
        'aria-multiline': 'true',
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      setContentHtml(currentEditor.getHTML());
    },
  });

  if (!editor) return null;

  const normalizedContent = serializeTipTapHtml(contentHtml || editor.getHTML());
  const isDirty =
    title.trim() !== (note.title || '').trim() ||
    normalizedContent !== initialContent;

  const updatedLabel = note.updatedAt
    ? new Date(note.updatedAt).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : '';

  async function handleSubmit(event) {
    event?.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    setError('');
    try {
      const draft = { title, content: editor.getHTML() };
      if (isNewNote) await saveNewNoteDraft(draft, onSave);
      else await saveExistingNoteDraft(note.id, draft, onSave);
    } catch (saveError) {
      setError(saveError.message || 'Unable to save changes right now.');
      setIsSaving(false);
    }
  }

  return (
    <section
      className="note-editor-view"
      style={{
        '--nb-accent': notebook.accent,
        '--nb-surface': notebook.surface,
      }}
      aria-labelledby="note-editor-heading"
    >
      <div className="notebook-header-bar">
        <div className="notebook-header-identity">
          <button
            type="button"
            className="scrapbook-back-btn"
            onClick={() => cancelNoteDraft(onCancel)}
            disabled={isSaving}
          >
            <ArrowLeftIcon width={17} height={17} />
            <span>Back to {notebook.name}</span>
          </button>

          <div className="notebook-hero-cover-wrap" aria-hidden="true">
            <img src={notebook.cover} alt="" className="notebook-hero-cover-img" />
          </div>

          <div className="notebook-hero-meta">
            <div className="notebook-hero-title-row">
              <h2 id="note-editor-heading" className="notebook-hero-title">
                {isNewNote ? 'New Note' : 'Edit Note'}
              </h2>
              <span className="notebook-hero-badge">{notebook.name}</span>
              <span className="note-editor-status-pill" aria-live="polite">
                {isSaving
                  ? 'Saving…'
                  : isDirty
                    ? 'Unsaved changes'
                    : isNewNote
                      ? 'Ready to write'
                      : 'Saved'}
              </span>
            </div>
            <p className="notebook-hero-desc">
              {isNewNote
                ? 'Write a rich-text note with headings, colors, highlights, lists, links, checklists, and emojis.'
                : `Editing existing note${updatedLabel ? ` · Last updated ${updatedLabel}` : ''}`}
            </p>
          </div>
        </div>

        <div className="notebook-detail-actions">
          <button
            type="button"
            className="scrapbook-back-btn"
            onClick={() => cancelNoteDraft(onCancel)}
            disabled={isSaving}
          >
            Cancel
          </button>
          <button
            type="button"
            className="scrapbook-pill-btn scrapbook-pill-btn-pink scrapbook-pill-btn-compact"
            onClick={handleSubmit}
            disabled={isSaving}
          >
            {isSaving ? 'Saving…' : isNewNote ? 'Save Note' : 'Save Changes'}
          </button>
        </div>
      </div>

      <form className="note-editor-sheet" onSubmit={handleSubmit} noValidate>
        {error && (
          <div className="scrapbook-alert" role="alert">
            {error}
          </div>
        )}

        <div className="note-editor-context-row">
          <label className="note-editor-context-label" htmlFor="note-editor-notebook">
            Notebook
          </label>
          {isNewNote && notebooks.length > 0 && onNotebookChange ? (
            <select
              id="note-editor-notebook"
              className="scrapbook-select note-editor-notebook-select"
              value={notebook.id}
              onChange={(event) => onNotebookChange(event.target.value)}
              disabled={isSaving}
            >
              {notebooks.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          ) : (
            <span className="note-editor-context-value">{notebook.name}</span>
          )}
        </div>

        <div className="note-editor-title-wrap">
          <label className="sr-only" htmlFor="note-editor-title">
            Note Title
          </label>
          <input
            id="note-editor-title"
            type="text"
            className="note-editor-title-input"
            value={title}
            maxLength={200}
            placeholder="Untitled note"
            onChange={(event) => setTitle(event.target.value)}
            disabled={isSaving}
          />
        </div>

        <NoteRichToolbar editor={editor} />

        <EditorContent editor={editor} />
        <p className="note-editor-hint">
          Checklist items keep their own checked state. Changes are saved only when you choose Save.
        </p>
      </form>
    </section>
  );
}

export default NoteEditorView;
