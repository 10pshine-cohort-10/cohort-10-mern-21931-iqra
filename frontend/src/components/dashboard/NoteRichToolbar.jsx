import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  EMOJI_GROUPS,
  NOTE_EDITOR_FONT_FAMILIES,
  NOTE_EDITOR_FONT_SIZES,
  NOTE_EDITOR_HIGHLIGHT_COLORS,
  NOTE_EDITOR_INK_COLORS,
  filterEmojis,
  normalizeSafeLinkUrl,
} from './noteRichText';
import styles from './NoteRichToolbar.module.css';

const BLOCK_OPTIONS = [
  { id: 'p', label: 'Normal text' },
  { id: 'h1', label: 'Title' },
  { id: 'h2', label: 'Heading' },
  { id: 'h3', label: 'Subheading' },
];

function Ico({ children }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const ICONS = {
  undo: (
    <Ico>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
    </Ico>
  ),
  redo: (
    <Ico>
      <path d="m15 14 5-5-5-5" />
      <path d="M20 9H10a6 6 0 0 0 0 12h3" />
    </Ico>
  ),
  bullets: (
    <Ico>
      <path d="M9 6h11M9 12h11M9 18h11" />
      <circle cx="4.5" cy="6" r="1" fill="currentColor" />
      <circle cx="4.5" cy="12" r="1" fill="currentColor" />
      <circle cx="4.5" cy="18" r="1" fill="currentColor" />
    </Ico>
  ),
  numbers: (
    <Ico>
      <path d="M10 6h10M10 12h10M10 18h10" />
      <path d="M4 5l1.5-1v4M3.8 14h2.4l-2.4 3h2.6" />
    </Ico>
  ),
  check: (
    <Ico>
      <path d="m3.5 6 1.7 1.7L8 4.5M3.5 13l1.7 1.7L8 11.5M3.5 20l1.7 1.7L8 18.5" />
      <path d="M12 6h8M12 13h8M12 20h8" />
    </Ico>
  ),
  quote: (
    <Ico>
      <path d="M7 7h4v5a4 4 0 0 1-4 4M15 7h4v5a4 4 0 0 1-4 4" />
    </Ico>
  ),
  link: (
    <Ico>
      <path d="M10 13.5 13 10.5a3.5 3.5 0 0 1 5 5l-2.5 2.5a3.5 3.5 0 0 1-5 0M14 10.5 11 13.5a3.5 3.5 0 0 1-5-5L8.5 6a3.5 3.5 0 0 1 5 0" />
    </Ico>
  ),
  left: (
    <Ico>
      <path d="M4 6h16M4 12h10M4 18h14" />
    </Ico>
  ),
  center: (
    <Ico>
      <path d="M4 6h16M7 12h10M5 18h14" />
    </Ico>
  ),
  right: (
    <Ico>
      <path d="M4 6h16M10 12h10M6 18h14" />
    </Ico>
  ),
  clear: (
    <Ico>
      <path d="M5 7h9l-4 12" />
      <path d="m15 15 5 5m0-5-5 5" />
    </Ico>
  ),
  marker: (
    <Ico>
      <path d="m4 20 4-1 10-10-3-3L5 16l-1 4Z" />
      <path d="m13 7 3 3" />
    </Ico>
  ),
  ink: (
    <Ico>
      <path d="M6 17 12 4l6 13M8.5 12h7" />
      <path d="M5 21h14" strokeWidth="3" />
    </Ico>
  ),
};

function useEditorTick(editor) {
  const [, bump] = useReducer((n) => n + 1, 0);
  useEffect(() => {
    if (!editor) return undefined;
    editor.on('transaction', bump);
    return () => editor.off('transaction', bump);
  }, [editor]);
}

function Swatches({ colors, activeColor, onPick, onClear, label, style }) {
  return (
    <div className={`${styles.pop} ${styles.portalPop}`} style={style} data-toolbar-popup="true" role="menu" aria-label={label}>
      {colors.map((item) => {
        const value = typeof item === 'string' ? item : item.value;
        const name = typeof item === 'string' ? item : item.label;
        const isSelected = activeColor?.toLowerCase() === value.toLowerCase();
        return (
          <button
            key={value}
            type="button"
            className={`${styles.sw} ${isSelected ? styles.swOn : ''}`}
            style={{ background: value }}
            aria-label={name}
            title={name}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onPick(value)}
          />
        );
      })}
      <button
        type="button"
        className={styles.swClear}
        onMouseDown={(e) => e.preventDefault()}
        onClick={onClear}
      >
        None
      </button>
    </div>
  );
}

/** @param {{ editor: import('@tiptap/core').Editor | null }} props */
export function NoteRichToolbar({ editor }) {
  useEditorTick(editor);
  const [open, setOpen] = useState(null); // 'ink' | 'marker' | 'emoji' | 'link' | null
  const [groupIndex, setGroupIndex] = useState(0);
  const [emojiQuery, setEmojiQuery] = useState('');
  const [popupPos, setPopupPos] = useState({ left: 8, top: 40 });
  const [linkUrl, setLinkUrl] = useState('https://');
  const [linkText, setLinkText] = useState('');
  const [linkError, setLinkError] = useState('');

  const barRef = useRef(null);
  const emojiBtnRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event) => {
      if (
        barRef.current &&
        !barRef.current.contains(event.target) &&
        !event.target.closest?.('[data-toolbar-popup="true"]')
      ) {
        setOpen(null);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        const wasEmoji = open === 'emoji';
        setOpen(null);
        if (wasEmoji) {
          emojiBtnRef.current?.focus();
        } else {
          editor?.chain().focus().run();
        }
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, editor]);

  const searchResults = useMemo(() => {
    if (!emojiQuery.trim()) return null;
    return filterEmojis(emojiQuery, 'all').map((item) => item.emoji);
  }, [emojiQuery]);

  const off = !editor;
  const attr = editor?.getAttributes('textStyle') || {};
  const activeFontValue =
    NOTE_EDITOR_FONT_FAMILIES.find(
      (f) =>
        f.value.toLowerCase() === (attr.fontFamily || '').toLowerCase() ||
        f.value.split(',')[0].trim().toLowerCase() ===
          (attr.fontFamily || '').replace(/['"]/g, '').split(',')[0].trim().toLowerCase()
    )?.value || '';

  const block = editor
    ? BLOCK_OPTIONS.find(
        (b) => b.id !== 'p' && editor.isActive('heading', { level: Number(b.id[1]) })
      )?.id || 'p'
    : 'p';

  const is = (...args) => Boolean(editor) && editor.isActive(...args);
  const run = (fn) => () => {
    if (!editor) return;
    fn(editor.chain().focus()).run();
  };

  const setBlock = (id) => {
    if (!editor) return;
    const chain = editor.chain().focus();
    if (id === 'p') chain.setParagraph().run();
    else chain.setHeading({ level: Number(id[1]) }).run();
  };

  const setPopup = (kind, event, width, height) => {
    if (open === kind) {
      setOpen(null);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const left = Math.max(8, Math.min(rect.left + rect.width / 2 - width / 2, window.innerWidth - width - 8));
    const below = rect.bottom + 8;
    const top = below + height <= window.innerHeight - 8
      ? below
      : Math.max(8, rect.top - height - 8);
    setPopupPos({ left, top });
    setOpen(kind);
  };

  const toggleEmoji = (event) => setPopup('emoji', event, 312, 310);

  const toggleLink = (event) => {
    if (!editor) return;
    if (open === 'link') {
      setOpen(null);
      return;
    }
    setLinkUrl(editor.getAttributes('link').href || 'https://');
    setLinkText(
      editor.state.selection.empty
        ? ''
        : editor.state.doc.textBetween(
            editor.state.selection.from,
            editor.state.selection.to,
            ' '
          )
    );
    setLinkError('');
    setPopup('link', event, 296, 170);
  };

  const applyLink = (event) => {
    event.preventDefault();
    if (!editor) return;
    const safeUrl = normalizeSafeLinkUrl(linkUrl);
    if (!safeUrl) {
      setLinkError('Enter a valid http:// or https:// web address.');
      return;
    }
    const selectionEmpty = editor.state.selection.empty;
    const selectedText = selectionEmpty
      ? ''
      : editor.state.doc.textBetween(
          editor.state.selection.from,
          editor.state.selection.to,
          ' '
        );
    const trimmedText = linkText.trim();
    if ((selectionEmpty || (trimmedText && trimmedText !== selectedText)) && trimmedText) {
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'text',
          text: trimmedText,
          marks: [{ type: 'link', attrs: { href: safeUrl } }],
        })
        .run();
    } else {
      editor.chain().focus().extendMarkRange('link').setLink({ href: safeUrl }).run();
    }
    setLinkError('');
    setOpen(null);
  };

  const btn = (key, label, icon, action, active = false, extra = {}) => (
    <button
      key={key}
      type="button"
      disabled={off || extra.disabled}
      aria-label={label}
      title={label}
      aria-pressed={Boolean(active)}
      className={`${styles.btn} ${active ? styles.on : ''}`}
      onMouseDown={(e) => e.preventDefault()}
      onClick={action}
      {...extra}
    >
      {icon}
    </button>
  );

  const emojiList = searchResults ?? EMOJI_GROUPS[groupIndex].list;

  return (
    <div
      ref={barRef}
      className={styles.bar}
      role="toolbar"
      aria-label="Text formatting"
    >
      {btn('undo', 'Undo', ICONS.undo, run((c) => c.undo()), false, {
        disabled: off || !editor?.can().undo(),
      })}
      {btn('redo', 'Redo', ICONS.redo, run((c) => c.redo()), false, {
        disabled: off || !editor?.can().redo(),
      })}

      <i className={styles.sep} aria-hidden="true" />

      <select
        className={`${styles.sel} ${styles.block}`}
        disabled={off}
        aria-label="Text style"
        value={block}
        onChange={(e) => setBlock(e.target.value)}
      >
        {BLOCK_OPTIONS.map((b) => (
          <option key={b.id} value={b.id}>
            {b.label}
          </option>
        ))}
      </select>

      <select
        className={styles.sel}
        disabled={off}
        aria-label="Font"
        value={activeFontValue}
        onChange={(e) => {
          if (!editor) return;
          const next = e.target.value;
          if (next) editor.chain().focus().setFontFamily(next).run();
          else editor.chain().focus().unsetFontFamily().run();
        }}
      >
        <option value="">Font</option>
        {NOTE_EDITOR_FONT_FAMILIES.map((f) => (
          <option key={f.label} value={f.value} style={{ fontFamily: f.value }}>
            {f.label}
          </option>
        ))}
      </select>

      <select
        className={`${styles.sel} ${styles.size}`}
        disabled={off}
        aria-label="Font size"
        value={attr.fontSize || ''}
        onChange={(e) => {
          if (!editor) return;
          const next = e.target.value;
          if (next) editor.chain().focus().setFontSize(next).run();
          else editor.chain().focus().unsetFontSize().run();
        }}
      >
        <option value="">Size</option>
        {NOTE_EDITOR_FONT_SIZES.map((sz) => (
          <option key={sz} value={sz}>
            {parseInt(sz, 10)} px
          </option>
        ))}
      </select>

      <i className={styles.sep} aria-hidden="true" />

      {btn('b', 'Bold (Ctrl+B)', <b>B</b>, run((c) => c.toggleBold()), is('bold'))}
      {btn('i', 'Italic (Ctrl+I)', <em>I</em>, run((c) => c.toggleItalic()), is('italic'))}
      {btn('u', 'Underline (Ctrl+U)', <u>U</u>, run((c) => c.toggleUnderline()), is('underline'))}
      {btn('s', 'Strikethrough', <s>S</s>, run((c) => c.toggleStrike()), is('strike'))}

      <span className={styles.wrap}>
        {btn(
          'mk',
          'Highlight',
          ICONS.marker,
          (event) => setPopup('marker', event, 250, 50),
          Boolean(attr.backgroundColor) || open === 'marker',
          { 'aria-expanded': open === 'marker' }
        )}
        {open === 'marker' && createPortal(<Swatches
            label="Highlight colour"
            colors={NOTE_EDITOR_HIGHLIGHT_COLORS}
            activeColor={attr.backgroundColor}
            onPick={(c) => {
              editor?.chain().focus().setBackgroundColor(c).run();
              setOpen(null);
            }}
            onClear={() => {
              editor?.chain().focus().unsetBackgroundColor().run();
              setOpen(null);
            }}
            style={popupPos}
          />, document.body)}
      </span>

      <span className={styles.wrap}>
        {btn(
          'ink',
          'Text colour',
          ICONS.ink,
          (event) => setPopup('ink', event, 250, 50),
          Boolean(attr.color) || open === 'ink',
          { 'aria-expanded': open === 'ink' }
        )}
        {open === 'ink' && createPortal(<Swatches
            label="Text colour"
            colors={NOTE_EDITOR_INK_COLORS}
            activeColor={attr.color}
            onPick={(c) => {
              editor?.chain().focus().setColor(c).run();
              setOpen(null);
            }}
            onClear={() => {
              editor?.chain().focus().unsetColor().run();
              setOpen(null);
            }}
            style={popupPos}
          />, document.body)}
      </span>

      <i className={styles.sep} aria-hidden="true" />

      {btn('ul', 'Bullet list', ICONS.bullets, run((c) => c.toggleBulletList()), is('bulletList'))}
      {btn('ol', 'Numbered list', ICONS.numbers, run((c) => c.toggleOrderedList()), is('orderedList'))}
      {btn(
        'tl',
        'Checklist',
        ICONS.check,
        run((c) => c.toggleList('taskList', 'taskItem')),
        is('taskList')
      )}
      {btn('q', 'Quote', ICONS.quote, run((c) => c.toggleBlockquote()), is('blockquote'))}

      <span className={styles.wrap}>
        {btn('lnk', is('link') ? 'Edit link' : 'Insert link', ICONS.link, toggleLink, is('link') || open === 'link', {
          'aria-expanded': open === 'link',
        })}
        {open === 'link' && createPortal(<div
            className={`${styles.pop} ${styles.linkPop} ${styles.portalPop}`}
            data-toolbar-popup="true"
            style={popupPos}
            role="dialog"
            aria-label="Insert or edit link"
            onKeyDown={(e) => {
              if (e.key === 'Enter') applyLink(e);
            }}
          >
            <input
              type="url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://example.com"
              aria-label="Link URL"
            />
            <input
              type="text"
              value={linkText}
              onChange={(e) => setLinkText(e.target.value)}
              placeholder="Link text (optional)"
              aria-label="Link text"
            />
            {linkError && (
              <p className={styles.linkErr} role="alert">
                {linkError}
              </p>
            )}
            <div className={styles.linkBtns}>
              <button type="button" className={styles.linkApply} onClick={applyLink}>
                Apply link
              </button>
              {is('link') && (
                <button
                  type="button"
                  className={styles.linkGhost}
                  onClick={() => {
                    editor?.chain().focus().extendMarkRange('link').unsetLink().run();
                    setOpen(null);
                  }}
                >
                  Remove
                </button>
              )}
              <button type="button" className={styles.linkGhost} onClick={() => setOpen(null)}>
                Cancel
              </button>
            </div>
          </div>, document.body)}
      </span>

      <i className={styles.sep} aria-hidden="true" />

      {btn('al', 'Align left', ICONS.left, run((c) => c.setTextAlign('left')), is({ textAlign: 'left' }))}
      {btn('ac', 'Align centre', ICONS.center, run((c) => c.setTextAlign('center')), is({ textAlign: 'center' }))}
      {btn('ar', 'Align right', ICONS.right, run((c) => c.setTextAlign('right')), is({ textAlign: 'right' }))}

      <i className={styles.sep} aria-hidden="true" />

      <span className={styles.wrap}>
        <button
          ref={emojiBtnRef}
          type="button"
          disabled={off}
          aria-label="Insert emoji"
          title="Insert emoji"
          aria-pressed={open === 'emoji'}
          aria-expanded={open === 'emoji'}
          className={`${styles.btn} ${open === 'emoji' ? styles.on : ''}`}
          onMouseDown={(e) => e.preventDefault()}
          onClick={toggleEmoji}
        >
          <span className={styles.emojiIcon} aria-hidden="true">
            😊
          </span>
        </button>
        {open === 'emoji' && createPortal(<div
            className={`${styles.pop} ${styles.emojiPop} ${styles.portalPop}`}
            data-toolbar-popup="true"
            style={popupPos}
            role="dialog"
            aria-label="Emoji picker"
          >
            <input
              type="search"
              className={styles.emojiSearch}
              value={emojiQuery}
              onChange={(e) => setEmojiQuery(e.target.value)}
              placeholder="Search emojis…"
              aria-label="Search emojis"
            />
            {!emojiQuery.trim() && (
              <div className={styles.emojiTabs} role="tablist" aria-label="Emoji categories">
                {EMOJI_GROUPS.map((g, i) => (
                  <button
                    key={g.id}
                    type="button"
                    role="tab"
                    aria-selected={groupIndex === i}
                    aria-label={g.label}
                    title={g.label}
                    className={groupIndex === i ? styles.tabOn : ''}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setGroupIndex(i)}
                  >
                    {g.icon}
                  </button>
                ))}
              </div>
            )}
            <div className={styles.emojiGrid}>
              {emojiList.length === 0 ? (
                <p className={styles.emojiEmpty}>No matching emojis.</p>
              ) : (
                emojiList.map((em, i) => (
                  <button
                    key={`${em}-${i}`}
                    type="button"
                    aria-label={`Insert ${em}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      editor?.chain().focus().insertContent(em).run();
                    }}
                  >
                    {em}
                  </button>
                ))
              )}
            </div>
          </div>, document.body)}
      </span>

      {btn('clr', 'Clear formatting', ICONS.clear, run((c) => c.unsetAllMarks().clearNodes()))}
    </div>
  );
}

export default NoteRichToolbar;
