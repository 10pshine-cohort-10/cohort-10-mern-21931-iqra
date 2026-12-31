import { useCallback, useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import { EDITOR_EXTENSIONS } from './noteEditorExtensions';
import { BookSparkles, NotebookThemeArt, PolaroidArt } from './NotebookDecor';
import {
  prepareHtmlForTipTap,
  serializeTipTapHtml,
  validateNoteDraft,
} from './noteRichText';
import { formatFullNoteDate, readPolaroidImageFile } from './notebooks';
import styles from './NotebookBook.module.css';
import { shouldClearSubmittedDraft } from './notebookHelpers';
import { draftMatchesPayload } from './notebookSave';

function SvgIcon({ children, on = false }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="17"
      height="17"
      fill={on ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const HeartIcon = ({ on }) => (
  <SvgIcon on={on}>
    <path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10Z" />
  </SvgIcon>
);

const PinIcon = ({ on }) => (
  <SvgIcon on={on}>
    <path d="m14 3 7 7-3 1-3 3 .5 4-1.5 1.5L10 14l-6 6M9 8l7 7" />
  </SvgIcon>
);

const CameraIcon = () => (
  <SvgIcon>
    <path d="M4 8h3l1.5-2h7L17 8h3v11H4Z" />
    <circle cx="12" cy="13" r="3.5" />
  </SvgIcon>
);

const TrashIcon = () => (
  <SvgIcon>
    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />
  </SvgIcon>
);

/**
 * One interactive paper page matching Claude's NotePage.jsx.
 * - `dirty` starts false even on a blank page — "Save ✓" only appears after the user actually types or edits!
 * - Pin, Favourite, Polaroid photo (add/change/remove) are persisted per-user in client metadata (no DB schema change).
 * - Saving an existing backend note updates that exact note ID via PATCH /api/notes/:id.
 * - Saving a blank draft or starter page creates a real note via POST /api/notes.
 */
export function NotebookBookPage({
  note,
  notebookId,
  theme,
  look,
  pageNumber,
  showPolaroid,
  focusOn,
  fresh,
  deletingNoteId,
  onFocusEditor,
  onSavePage,
  onToggleMeta,
  onDiscardDraft,
  onDirtyChange,
  onAskDelete,
  draft,
  onDraftChange,
  getDraftForNote,
  persistedBaseline,
  onBaselineConsumed,
}) {
  const initialTitle = draft?.title ?? note.title ?? '';
  const initialHtml = draft?.html ?? prepareHtmlForTipTap(note.content || '');
  const [title, setTitle] = useState(initialTitle);
  const [dirty, setDirty] = useState(() =>
    initialTitle.trim() !== (note.title || '').trim() ||
    serializeTipTapHtml(initialHtml) !==
      serializeTipTapHtml(prepareHtmlForTipTap(note.content || ''))
  );
  const [isEmptyBody, setIsEmptyBody] = useState(
    () => !serializeTipTapHtml(initialHtml)
  );
  const [isSaving, setIsSaving] = useState(false);
  const [pageError, setPageError] = useState('');

  const initialSerializedRef = useRef(
    serializeTipTapHtml(prepareHtmlForTipTap(note.content || ''))
  );
  const initialTitleRef = useRef(note.title || '');
  const draftRef = useRef({
    title: initialTitle,
    html: initialHtml,
  });
  const dirtyRef = useRef(dirty);
  const draftRevisionRef = useRef(0);
  const draftKeyRef = useRef(note.id);
  const fileRef = useRef(null);

  const setDirtyFlag = useCallback((value, noteId = draftKeyRef.current) => {
    dirtyRef.current = value;
    setDirty(value);
    onDirtyChange?.(noteId, value);
  }, [onDirtyChange]);

  const editor = useEditor(
    {
      extensions: EDITOR_EXTENSIONS,
      content: initialHtml,
      immediatelyRender: false,
      editorProps: {
        attributes: {
          class: styles.pm,
          spellcheck: 'true',
          'aria-label': `Page ${pageNumber} text`,
        },
      },
      onFocus: ({ editor: activeEditor }) => {
        onFocusEditor?.(activeEditor, note.id);
      },
      onUpdate: ({ editor: activeEditor }) => {
        const nextHtml = activeEditor.getHTML();
        draftRef.current.html = nextHtml;
        draftRevisionRef.current += 1;
        onDraftChange?.(draftKeyRef.current, { ...draftRef.current });
        if (pageError) setPageError('');

        const serialized = serializeTipTapHtml(nextHtml);
        setIsEmptyBody(!serialized);

        const nextDirty =
          draftRef.current.title.trim() !== initialTitleRef.current.trim() ||
          serialized !== initialSerializedRef.current;
        if (dirtyRef.current !== nextDirty) setDirtyFlag(nextDirty);
      },
    },
    [note.id]
  );

  useEffect(() => {
    onDirtyChange?.(note.id, dirtyRef.current);
  }, [note.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!persistedBaseline) return;
    initialTitleRef.current = persistedBaseline.title;
    initialSerializedRef.current = persistedBaseline.content;
    const currentParentDraft = getDraftForNote?.(note.id);
    const currentTitle = draftRef.current.title.trim();
    const currentContent = serializeTipTapHtml(draftRef.current.html);
    const localMatchesBaseline =
      currentTitle === persistedBaseline.title.trim() &&
      currentContent === persistedBaseline.content;
    const parentMatchesBaseline = draftMatchesPayload(currentParentDraft, persistedBaseline);

    if (persistedBaseline.deferDraftCleanup) return;

    if (localMatchesBaseline && parentMatchesBaseline) {
      onDraftChange?.(note.id, null);
      setDirtyFlag(false, note.id);
      onBaselineConsumed?.(note.id, persistedBaseline.version);
      return;
    }
    setDirtyFlag(true, note.id);
    onBaselineConsumed?.(note.id, persistedBaseline.version);
  }, [
    persistedBaseline,
    note.id,
    getDraftForNote,
    onDraftChange,
    onBaselineConsumed,
    setDirtyFlag,
  ]);

  useEffect(() => {
    if (focusOn && editor) {
      const timer = window.setTimeout(() => editor.commands.focus('start'), 60);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [focusOn, editor]);

  const handleSave = async () => {
    if (isSaving || !editor) return;
    const validation = validateNoteDraft({
      title: draftRef.current.title,
      content: draftRef.current.html,
    });
    if (!validation.ok) {
      setPageError(validation.error);
      return;
    }

    const submittedRevision = draftRevisionRef.current;
    const submittedDraftKey = String(draftKeyRef.current);
    setIsSaving(true);
    setPageError('');
    try {
      const saveResult = await onSavePage(note, validation.payload);
      if (saveResult?.id !== undefined) draftKeyRef.current = saveResult.id;
      initialSerializedRef.current = validation.payload.content;
      initialTitleRef.current = validation.payload.title;
      const migratedDraftKey = String(draftKeyRef.current);
      const migratedParentDraft = getDraftForNote?.(migratedDraftKey);
      const originalParentDraft = getDraftForNote?.(submittedDraftKey);
      const parentKey = migratedParentDraft
        ? migratedDraftKey
        : submittedDraftKey;
      const parentDraft = migratedParentDraft || originalParentDraft;
      const parentMatchesSubmitted = draftMatchesPayload(parentDraft, validation.payload);
      if (
        shouldClearSubmittedDraft(draftRevisionRef.current, submittedRevision) &&
        parentMatchesSubmitted
      ) {
        onDraftChange?.(parentKey, null);
        setDirtyFlag(false, parentKey);
      } else {
        const currentDraft = draftRef.current;
        const stillDirty = !parentMatchesSubmitted ||
          currentDraft.title.trim() !== initialTitleRef.current.trim() ||
          serializeTipTapHtml(currentDraft.html) !== initialSerializedRef.current;
        setDirtyFlag(stillDirty, parentKey);
      }
    } catch (err) {
      setPageError(err?.message || 'Unable to save this page right now.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    if (note.isDraft) {
      onDiscardDraft?.(note.id);
      return;
    }
    const restoredHtml = prepareHtmlForTipTap(note.content || '');
    draftRef.current = {
      title: note.title || '',
      html: restoredHtml,
    };
    draftRevisionRef.current += 1;
    onDraftChange?.(draftKeyRef.current, null);
    setTitle(note.title || '');
    setIsEmptyBody(!serializeTipTapHtml(restoredHtml));
    setPageError('');
    editor?.commands.setContent(restoredHtml, { emitUpdate: false });
    setDirtyFlag(false);
  };

  const pickPhoto = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await readPolaroidImageFile(file, 520);
      onToggleMeta?.(note.id, 'photo', dataUrl);
    } catch {
      setPageError('Could not read that image file.');
    }
  };

  const createdIso = (() => {
    const parsed =
      note.updatedAt || note.createdAt
        ? new Date(note.updatedAt || note.createdAt)
        : new Date();
    return Number.isNaN(parsed.getTime())
      ? new Date().toISOString()
      : parsed.toISOString();
  })();

  const hasPolaroid = Boolean(note.photo) || showPolaroid;

  return (
    <article
      className={`${styles.paper} ${look === 'left' ? styles.pl : styles.pr} ${
        fresh ? styles.fresh : ''
      }`}
      data-rule={theme.rule}
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
          e.preventDefault();
          if (dirtyRef.current) {
            handleSave();
          }
        }
      }}
    >
      <header className={styles.head}>
        <div className={styles.dateRow}>
          <span className={styles.dateLeft}>
            <time dateTime={createdIso}>{formatFullNoteDate(createdIso)}</time>
          </span>

          <span className={`${styles.acts} ${note.pinned || note.fav ? styles.hasActive : ''}`}>
            <button
              type="button"
              aria-label={note.pinned ? 'Unpin page' : 'Pin page'}
              aria-pressed={Boolean(note.pinned)}
              className={note.pinned ? styles.actOn : ''}
              title={note.pinned ? 'Unpin page' : 'Pin page'}
              onClick={() => onToggleMeta?.(note.id, 'pinned')}
            >
              <PinIcon on={Boolean(note.pinned)} />
            </button>
            <button
              type="button"
              aria-label={
                note.fav ? 'Remove from favorites' : 'Add to favorites'
              }
              aria-pressed={Boolean(note.fav)}
              className={note.fav ? styles.actOn : ''}
              title={note.fav ? 'Remove from favorites' : 'Add to favorites'}
              onClick={() => onToggleMeta?.(note.id, 'fav')}
            >
              <HeartIcon on={Boolean(note.fav)} />
            </button>
            <button
              type="button"
              aria-label="Change page photo"
              title="Change photo"
              onClick={() => fileRef.current?.click()}
            >
              <CameraIcon />
            </button>
            <button
              type="button"
              aria-label={`Delete ${title || 'Untitled page'}`}
              title="Delete page"
              disabled={Boolean(deletingNoteId) || isSaving}
              onClick={(event) =>
                onAskDelete(note, draftRef.current.title, event.currentTarget)
              }
            >
              <TrashIcon />
            </button>
          </span>

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={pickPhoto}
          />
        </div>

        <div className={styles.titleRow}>
          {hasPolaroid && (
            <span className={styles.polWrap}>
              <button
                type="button"
                className={styles.polBtn}
                aria-label="Change photo"
                onClick={() => fileRef.current?.click()}
              >
                <PolaroidArt
                  className={styles.polaroid}
                  photo={note.photo}
                  tape={notebookId === 'personal' ? '#f4b9c6' : '#f2b8c4'}
                />
                <em>
                  <CameraIcon /> Change
                </em>
              </button>
              {note.photo && (
                <button
                  type="button"
                  className={styles.polX}
                  aria-label="Remove photo"
                  onClick={() => onToggleMeta?.(note.id, 'photo', null)}
                >
                  ×
                </button>
              )}
            </span>
          )}

          <textarea
            className={styles.title}
            rows={2}
            value={title}
            placeholder="Untitled page"
            maxLength={200}
            aria-label={`Page ${pageNumber} title`}
            onFocus={() => onFocusEditor?.(editor, note.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                editor?.commands.focus('start');
              }
            }}
            onChange={(e) => {
              const nextTitle = e.target.value.replace(/\n/g, ' ');
              setTitle(nextTitle);
              draftRef.current.title = nextTitle;
              draftRevisionRef.current += 1;
              onDraftChange?.(draftKeyRef.current, { ...draftRef.current });
              if (pageError) setPageError('');

              const nextDirty =
                nextTitle.trim() !== initialTitleRef.current.trim() ||
                serializeTipTapHtml(draftRef.current.html) !==
                  initialSerializedRef.current;
              if (dirtyRef.current !== nextDirty) setDirtyFlag(nextDirty);
            }}
          />

          <NotebookThemeArt decor={theme.decor} className={styles.art} />
          {notebookId === 'magical' && (
            <BookSparkles className={styles.sparkles} color={theme.accent} />
          )}
        </div>
      </header>

      <div
        className={styles.body}
        onClick={(event) => {
          if (!event.target.closest('.ProseMirror')) {
            editor?.chain().focus('end').run();
          }
        }}
      >
        {isEmptyBody && (
          <span className={styles.pmPlaceholder} aria-hidden="true">
            {look === 'left' ? 'Start writing…' : 'Write something lovely…'}
          </span>
        )}
        <EditorContent editor={editor} className={styles.prose} />
      </div>

      {pageError && (
        <p className={styles.pageErr} role="alert">
          {pageError}
        </p>
      )}

      <footer className={styles.foot}>
        {dirty ? (
          <span
            className={styles.unsaved}
            role="group"
            aria-label="Unsaved changes"
          >
            <i>Unsaved changes</i>
            <button
              type="button"
              className={styles.cancelBtn}
              disabled={isSaving}
              onClick={handleCancel}
            >
              Cancel
            </button>
            <button
              type="button"
              className={styles.saveBtn}
              disabled={isSaving}
              onClick={handleSave}
            >
              {isSaving ? 'Saving…' : 'Save ✓'}
            </button>
          </span>
        ) : (
          <span>{pageNumber}</span>
        )}
      </footer>
    </article>
  );
}
