import { useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import Underline from '@tiptap/extension-underline';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import { FontFamily, FontSize, TextStyle } from '@tiptap/extension-text-style';
import { ArrowLeftIcon } from './DashboardIcons';
import {
  cancelNoteDraft,
  NOTE_EDITOR_FONT_FAMILIES,
  NOTE_EDITOR_FONT_SIZES,
  normalizeSafeLinkUrl,
  prepareHtmlForTipTap,
  saveNewNoteDraft,
  saveExistingNoteDraft,
  serializeTipTapHtml,
} from './noteRichText';

const EDITOR_EXTENSIONS = [
  StarterKit.configure({ link: false, underline: false }),
  Link.configure({
    openOnClick: false,
    autolink: false,
    protocols: ['http', 'https'],
    HTMLAttributes: { rel: 'noopener noreferrer' },
  }),
  Underline,
  TextStyle,
  FontFamily.configure({ types: ['textStyle'] }),
  FontSize.configure({ types: ['textStyle'] }),
  TaskList.configure({ HTMLAttributes: { 'data-checklist': 'true' } }),
  TaskItem.configure({
    nested: false,
    HTMLAttributes: { 'data-checklist-item': 'true' },
  }),
];

function ToolbarIcon({ name }) {
  const shared = {
    viewBox: '0 0 20 20',
    width: 16,
    height: 16,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
    focusable: false,
  };

  if (name === 'bold') return <svg {...shared}><path d="M6 3.5h4.8a3 3 0 0 1 0 6H6zm0 6h5.4a3.5 3.5 0 0 1 0 7H6z" /></svg>;
  if (name === 'italic') return <svg {...shared}><path d="M11.5 3.5h5M3.5 16.5h5M12.5 3.5l-5 13" /></svg>;
  if (name === 'underline') return <svg {...shared}><path d="M5 3.5v5a5 5 0 0 0 10 0v-5M3.5 16.5h13" /></svg>;
  if (name === 'strike') return <svg {...shared}><path d="M3 10h14M6 6a4 4 0 0 1 7-2M14 14a4 4 0 0 1-7 2" /></svg>;
  if (name === 'bullet') return <svg {...shared}><circle cx="4" cy="5" r=".8" fill="currentColor"/><circle cx="4" cy="10" r=".8" fill="currentColor"/><circle cx="4" cy="15" r=".8" fill="currentColor"/><path d="M8 5h8M8 10h8M8 15h8" /></svg>;
  if (name === 'number') return <svg {...shared}><path d="M8 5h9M8 10h9M8 15h9M3 4h1v3M3 9h1l-1 2h1M3 14h2l-2 2h2" /></svg>;
  if (name === 'checklist') return <svg {...shared}><rect x="2.5" y="3" width="5" height="5" rx="1"/><path d="m3.5 5.5 1 1 2-2M10 5.5h7M2.5 12h5v5h-5zM10 14.5h7" /></svg>;
  return <svg {...shared}><path d="M8.5 11.5 11 9a3 3 0 0 1 4.2 4.2l-2 2a3 3 0 0 1-4.2 0M11.5 8.5 9 11a3 3 0 0 1-4.2-4.2l2-2a3 3 0 0 1 4.2 0" /></svg>;
}

function ToolbarButton({ editor, command, icon, label, active = false, pressed = active }) {
  return (
    <button
      type="button"
      className={`note-toolbar-btn ${active ? 'is-active' : ''}`}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => command(editor.chain().focus())}
      disabled={!editor.isEditable}
    >
      <ToolbarIcon name={icon} />
    </button>
  );
}

export function NoteEditorView({
  notebook,
  note,
  notebooks = [],
  onNotebookChange,
  onCancel,
  onSave,
  isNewNote = false,
}) {
  const [title, setTitle] = useState(note.title || '');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [contentHtml, setContentHtml] = useState(() => prepareHtmlForTipTap(note.content));
  const [toolbarRevision, setToolbarRevision] = useState(0);
  const [isLinkPanelOpen, setIsLinkPanelOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [linkText, setLinkText] = useState('');
  const [linkError, setLinkError] = useState('');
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
    onSelectionUpdate: () => setToolbarRevision((current) => current + 1),
  });

  if (!editor) return null;

  const normalizedContent = serializeTipTapHtml(contentHtml || editor.getHTML());
  const isDirty =
    title.trim() !== (note.title || '').trim() ||
    normalizedContent !== initialContent;
  const activeFontFamily = editor.getAttributes('textStyle').fontFamily || '';
  const activeFontSize = editor.getAttributes('textStyle').fontSize || '';
  const currentHeading = [1, 2, 3].find((level) =>
    editor.isActive('heading', { level })
  );
  const textStyle = currentHeading ? `h${currentHeading}` : 'p';
  const linkIsActive = editor.isActive('link');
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

  function applyLink(event) {
    event.preventDefault();
    const safeUrl = normalizeSafeLinkUrl(linkUrl);
    if (!safeUrl) {
      setLinkError('Enter a valid http:// or https:// web address.');
      return;
    }
    const selectionEmpty = editor.state.selection.empty;
    const selectedText = selectionEmpty
      ? ''
      : editor.state.doc.textBetween(editor.state.selection.from, editor.state.selection.to, ' ');
    const replaceSelectionText = linkText.trim() && linkText.trim() !== selectedText;
    if ((selectionEmpty || replaceSelectionText) && linkText.trim()) {
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'text',
          text: linkText.trim(),
          marks: [{ type: 'link', attrs: { href: safeUrl } }],
        })
        .run();
    } else {
      editor.chain().focus().extendMarkRange('link').setLink({ href: safeUrl }).run();
    }
    setIsLinkPanelOpen(false);
    setLinkError('');
  }

  function openLinkPanel() {
    setLinkUrl(editor.getAttributes('link').href || 'https://');
    setLinkText(editor.state.selection.empty ? '' : editor.state.doc.textBetween(
      editor.state.selection.from,
      editor.state.selection.to,
      ' '
    ));
    setLinkError('');
    setIsLinkPanelOpen(true);
  }

  function handleCancel() {
    cancelNoteDraft(onCancel);
  }

  return (
    <section
      className="note-editor-view"
      aria-labelledby="note-editor-heading"
      style={{ '--nb-accent': notebook.accent, '--nb-surface': notebook.surface }}
    >
      <h1 id="note-editor-heading" className="sr-only">
        {isNewNote ? 'Create a note' : `Editing ${note.title || 'Untitled note'}`} in {notebook.name}
      </h1>

      <header className="notebook-header-bar note-editor-topbar">
        <div className="notebook-header-identity">
          <button type="button" className="scrapbook-back-btn" onClick={handleCancel} disabled={isSaving}>
            <ArrowLeftIcon width={17} height={17} />
            <span>Back to {notebook.name}</span>
          </button>
          <div className="notebook-hero-cover-wrap">
            <img src={notebook.cover} alt="" className="notebook-hero-cover-img" />
          </div>
          <div className="notebook-hero-meta">
            <div className="notebook-hero-title-row">
              <span className="notebook-hero-badge">{notebook.name}</span>
              <span className="note-editor-status-pill">{isDirty ? 'Unsaved edits' : 'Saved'}</span>
            </div>
            <p className="notebook-hero-desc">
              {isNewNote ? 'New rich-text note' : updatedLabel ? `Last updated ${updatedLabel}` : 'Rich-text note page'}
            </p>
          </div>
        </div>
        <div className="notebook-detail-actions">
          <button type="button" className="scrapbook-back-btn" onClick={handleCancel} disabled={isSaving}>
            Cancel
          </button>
          <button
            type="button"
            className="scrapbook-pill-btn scrapbook-pill-btn-pink scrapbook-pill-btn-compact"
            onClick={() => void handleSubmit()}
            disabled={isSaving}
          >
            {isSaving ? 'Saving…' : isNewNote ? 'Save Note' : 'Save Changes'}
          </button>
        </div>
      </header>

      <form className="note-editor-sheet" onSubmit={handleSubmit}>
        {error && <div className="scrapbook-alert" role="alert">{error}</div>}

        <div className="note-editor-context-row">
          <label className="note-editor-context-label" htmlFor="note-editor-notebook">Notebook</label>
          {isNewNote ? (
            <select
              id="note-editor-notebook"
              className="note-toolbar-select note-editor-notebook-select"
              value={notebook.id}
              onChange={(event) => onNotebookChange?.(event.target.value)}
              disabled={isSaving}
            >
              {notebooks.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          ) : (
            <span className="note-editor-context-value">{notebook.name}</span>
          )}
        </div>

        <div className="note-editor-title-wrap">
          <label className="sr-only" htmlFor="note-editor-title">Note title</label>
          <input
            id="note-editor-title"
            type="text"
            className="note-editor-title-input"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Give your note a title…"
            maxLength={200}
            disabled={isSaving}
          />
        </div>

        <div className="note-editor-toolbar" role="toolbar" aria-label="Note formatting options" data-toolbar-revision={toolbarRevision}>
          <div className="note-toolbar-group note-toolbar-select-group">
            <label className="note-toolbar-control-label" htmlFor="note-editor-text-style">Text Style</label>
            <select
              id="note-editor-text-style"
              className="note-toolbar-select note-toolbar-style-select"
              aria-label="Text Style"
              value={textStyle}
              onChange={(event) => {
                if (event.target.value === 'p') editor.chain().focus().setParagraph().run();
                else editor.chain().focus().setHeading({ level: Number(event.target.value[1]) }).run();
              }}
              disabled={isSaving}
            >
              <option value="p">Paragraph</option>
              <option value="h1">Heading 1</option>
              <option value="h2">Heading 2</option>
              <option value="h3">Heading 3</option>
            </select>
            <label className="sr-only" htmlFor="note-editor-font-family">Font family</label>
            <select
              id="note-editor-font-family"
              className="note-toolbar-select note-toolbar-font-select"
              aria-label="Font family"
              value={activeFontFamily}
              onChange={(event) => {
                const chain = editor.chain().focus();
                if (event.target.value) chain.setFontFamily(event.target.value).run();
                else chain.unsetFontFamily().run();
              }}
              disabled={isSaving}
            >
              <option value="">Font</option>
              {NOTE_EDITOR_FONT_FAMILIES.map((font) => <option key={font.value} value={font.value}>{font.label}</option>)}
            </select>
            <label className="sr-only" htmlFor="note-editor-font-size">Font size</label>
            <select
              id="note-editor-font-size"
              className="note-toolbar-select note-toolbar-select-size"
              aria-label="Font size"
              value={activeFontSize}
              onChange={(event) => {
                const chain = editor.chain().focus();
                if (event.target.value) chain.setFontSize(event.target.value).run();
                else chain.unsetFontSize().run();
              }}
              disabled={isSaving}
            >
              <option value="">Size</option>
              {NOTE_EDITOR_FONT_SIZES.map((size) => <option key={size} value={size}>{size.replace('px', '')} px</option>)}
            </select>
          </div>

          <span className="note-toolbar-divider" aria-hidden="true" />
          <div className="note-toolbar-group">
            <ToolbarButton editor={editor} icon="bold" label="Bold" active={editor.isActive('bold')} command={(chain) => chain.toggleBold().run()} />
            <ToolbarButton editor={editor} icon="italic" label="Italic" active={editor.isActive('italic')} command={(chain) => chain.toggleItalic().run()} />
            <ToolbarButton editor={editor} icon="underline" label="Underline" active={editor.isActive('underline')} command={(chain) => chain.toggleUnderline().run()} />
            <ToolbarButton editor={editor} icon="strike" label="Strikethrough" active={editor.isActive('strike')} command={(chain) => chain.toggleStrike().run()} />
          </div>

          <span className="note-toolbar-divider" aria-hidden="true" />
          <div className="note-toolbar-group">
            <ToolbarButton editor={editor} icon="bullet" label="Bulleted list" active={editor.isActive('bulletList')} command={(chain) => chain.toggleBulletList().run()} />
            <ToolbarButton editor={editor} icon="number" label="Numbered list" active={editor.isActive('orderedList')} command={(chain) => chain.toggleOrderedList().run()} />
            <ToolbarButton editor={editor} icon="checklist" label="Checklist" active={editor.isActive('taskList')} command={(chain) => chain.toggleList('taskList', 'taskItem').run()} />
            <ToolbarButton editor={editor} icon="link" label={linkIsActive ? 'Edit link' : 'Insert link'} active={linkIsActive || isLinkPanelOpen} command={() => openLinkPanel()} />
          </div>
        </div>

        {isLinkPanelOpen && (
          <div
            className="note-link-popover"
            aria-label="Insert or edit link"
            onKeyDown={(event) => {
              if (event.key === 'Enter') applyLink(event);
            }}
          >
            <input
              type="url"
              className="scrapbook-input note-link-input"
              value={linkUrl}
              onChange={(event) => setLinkUrl(event.target.value)}
              placeholder="https://example.com"
              aria-label="Link URL"
            />
            <input
              type="text"
              className="scrapbook-input note-link-input"
              value={linkText}
              onChange={(event) => setLinkText(event.target.value)}
              placeholder="Link text for a new link"
              aria-label="Link text"
            />
            {linkError && <p className="note-link-error" role="alert">{linkError}</p>}
            <div className="note-link-actions">
              <button type="button" className="scrapbook-pill-btn scrapbook-pill-btn-pink scrapbook-pill-btn-compact" onClick={applyLink}>Apply link</button>
              {linkIsActive && (
                <button type="button" className="scrapbook-back-btn" onClick={() => {
                  editor.chain().focus().extendMarkRange('link').unsetLink().run();
                  setIsLinkPanelOpen(false);
                }}>Remove link</button>
              )}
              <button type="button" className="scrapbook-back-btn" onClick={() => setIsLinkPanelOpen(false)}>Cancel</button>
            </div>
          </div>
        )}

        <EditorContent editor={editor} />
        <p className="note-editor-hint">Checklist items keep their own checked state. Changes are saved only when you choose Save.</p>
      </form>
    </section>
  );
}

export default NoteEditorView;
