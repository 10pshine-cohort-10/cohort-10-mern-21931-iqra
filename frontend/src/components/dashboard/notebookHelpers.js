export const NOTEBOOK_THEME_PALETTES = {
  sage: { accent: '#5a7852', surface: '#eef3ea' },
  butter: { accent: '#9a712d', surface: '#fbf2dc' },
  peach: { accent: '#b0565d', surface: '#fcedea' },
  lavender: { accent: '#715399', surface: '#f1ecf9' },
};

export const NOTEBOOK_BOOK_THEMES = {
  notes: {
    leather: ['#efc3bd', '#d99e99'],
    edge: '#c88883',
    page: '#fdf6ea',
    gutter: '#efdcc8',
    rule: 'lines',
    line: 'rgba(170,132,112,0.30)',
    accent: '#e58aa3',
    soft: '#fbe1e5',
    ink: '#3a2a27',
    font: "'Inter', system-ui, sans-serif",
    decor: 'tulip',
  },
  planner: {
    leather: ['#f4e6ad', '#e2c873'],
    edge: '#cfae52',
    page: '#fffaf0',
    gutter: '#f1e4bd',
    rule: 'dots',
    line: 'rgba(196,160,70,0.42)',
    accent: '#d6a22f',
    soft: '#fbefc7',
    ink: '#3b3122',
    font: "'Inter', system-ui, sans-serif",
    decor: 'daisy',
  },
  personal: {
    leather: ['#f3bdb4', '#dd9890'],
    edge: '#c97d78',
    page: '#fff4ee',
    gutter: '#f3d8cf',
    rule: 'lines',
    line: 'rgba(205,130,125,0.30)',
    accent: '#e0788a',
    soft: '#fcdde0',
    ink: '#43292b',
    font: "'Caveat', 'Segoe Script', cursive",
    decor: 'bow',
  },
  magical: {
    leather: ['#d3c6ec', '#ab98d6'],
    edge: '#9783c4',
    page: '#f8f3ff',
    gutter: '#e5dbf5',
    rule: 'stars',
    line: 'rgba(150,126,205,0.38)',
    accent: '#8d75c9',
    soft: '#e8defa',
    ink: '#33284a',
    font: "'Lora', Georgia, serif",
    decor: 'moon',
  },
};

export const NOTEBOOK_TAB_COLORS = [
  '#f4b9c6',
  '#f8dca0',
  '#cfe0b5',
  '#f7c9b4',
  '#bfe0e0',
  '#d3c4ec',
  '#f1b8c8',
];

export const STARTER_NOTEBOOK_DEFINITIONS = [
  {
    id: 'notes',
    name: 'Notes',
    theme: 'sage',
    description: 'Everyday notes, snippets, and fresh ideas.',
  },
  {
    id: 'planner',
    name: 'Planner',
    theme: 'butter',
    description: 'Daily plans, schedules, and focus lists.',
  },
  {
    id: 'personal',
    name: 'Personal',
    theme: 'peach',
    description: 'Quiet reflections and personal memories.',
  },
  {
    id: 'magical',
    name: 'Magical',
    theme: 'lavender',
    description: 'Creative sparks, sketches, and daydreams.',
  },
];

const STORAGE_PREFIX = 'folio.dashboard.notebooks.v1';
const VISIT_STORAGE_PREFIX = 'folio.dashboard.visited.v1';

function getStorageKey(userId) {
  return `${STORAGE_PREFIX}.${userId ?? 'guest'}`;
}

function getVisitStorageKey(userId) {
  return `${VISIT_STORAGE_PREFIX}.${userId ?? 'guest'}`;
}

function resolveStorage(injectedStorage) {
  if (injectedStorage !== undefined) return injectedStorage;

  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export function hasVisitedDashboard(userId, injectedStorage) {
  const storage = resolveStorage(injectedStorage);

  try {
    if (!storage || typeof storage.getItem !== 'function') return false;
    return storage.getItem(getVisitStorageKey(userId)) === '1';
  } catch {
    return false;
  }
}

export function markDashboardVisited(userId, injectedStorage) {
  const storage = resolveStorage(injectedStorage);

  try {
    if (!storage || typeof storage.setItem !== 'function') return;
    storage.setItem(getVisitStorageKey(userId), '1');
  } catch {
    // Ignore storage quota or private-browsing write errors cleanly.
  }
}

export function loadWorkspaceState(userId, injectedStorage) {
  const storage = resolveStorage(injectedStorage);
  const empty = { noteNotebookMap: {} };

  try {
    if (!storage || typeof storage.getItem !== 'function') return empty;
    const raw = storage.getItem(getStorageKey(userId));
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return empty;
    }
    const noteNotebookMap = {};
    if (
      parsed.noteNotebookMap &&
      typeof parsed.noteNotebookMap === 'object' &&
      !Array.isArray(parsed.noteNotebookMap)
    ) {
      for (const [noteId, notebookId] of Object.entries(parsed.noteNotebookMap)) {
        if (/^[1-9]\d*$/.test(noteId) && typeof notebookId === 'string') {
          noteNotebookMap[noteId] = notebookId;
        }
      }
    }
    return { noteNotebookMap };
  } catch {
    return empty;
  }
}

export function saveWorkspaceState(
  userId,
  state,
  injectedStorage
) {
  const storage = resolveStorage(injectedStorage);

  try {
    if (!storage || typeof storage.setItem !== 'function' || !state) return;
    storage.setItem(
      getStorageKey(userId),
      JSON.stringify({
        noteNotebookMap: state.noteNotebookMap,
      })
    );
  } catch {
    // Ignore storage quota or private-browsing write errors cleanly.
  }
}

export const NOTE_MOODS = [
  { id: 'calm', label: 'Calm', emoji: '😊' },
  { id: 'happy', label: 'Happy', emoji: '🥰' },
  { id: 'inspired', label: 'Inspired', emoji: '✨' },
  { id: 'cozy', label: 'Cozy', emoji: '☕' },
  { id: 'dreamy', label: 'Dreamy', emoji: '🌙' },
  { id: 'sleepy', label: 'Sleepy', emoji: '😴' },
];

const VALID_MOOD_IDS = new Set(NOTE_MOODS.map((m) => m.id));
const NOTE_META_STORAGE_PREFIX = 'folio.dashboard.notemeta.v1';

function getNoteMetaStorageKey(userId) {
  return `${NOTE_META_STORAGE_PREFIX}.${userId ?? 'guest'}`;
}

export function loadNoteMetaMap(userId, injectedStorage) {
  const storage = resolveStorage(injectedStorage);
  const out = {};

  try {
    if (!storage || typeof storage.getItem !== 'function') return out;
    const raw = storage.getItem(getNoteMetaStorageKey(userId));
    if (!raw) return out;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return out;

    for (const [id, entry] of Object.entries(parsed)) {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
      const clean = {};
      if (typeof entry.mood === 'string' && VALID_MOOD_IDS.has(entry.mood)) {
        clean.mood = entry.mood;
      }
      if (typeof entry.pinned === 'boolean') clean.pinned = entry.pinned;
      if (typeof entry.fav === 'boolean') clean.fav = entry.fav;
      if (
        typeof entry.photo === 'string' &&
        (entry.photo === '' || /^data:image\/(jpeg|png|webp);base64,/i.test(entry.photo))
      ) {
        clean.photo = entry.photo || null;
      }
      if (Object.keys(clean).length > 0) {
        out[id] = clean;
      }
    }
    return out;
  } catch {
    return out;
  }
}

export function saveNoteMetaMap(userId, metaMap, injectedStorage) {
  const storage = resolveStorage(injectedStorage);

  try {
    if (!storage || typeof storage.setItem !== 'function' || !metaMap) return;
    storage.setItem(getNoteMetaStorageKey(userId), JSON.stringify(metaMap));
  } catch {
    // Ignore storage quota or private-browsing write errors cleanly.
  }
}

/** Downscale a chosen Polaroid image so it stays compact in browser storage. */
export function readPolaroidImageFile(file, max = 520) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = reject;
    fr.onload = () => {
      const img = new window.Image();
      img.onerror = reject;
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * k));
        canvas.height = Math.max(1, Math.round(img.height * k));
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

export function resolveNoteNotebookId(noteId, noteNotebookMap, validIds) {
  const mappedId = noteNotebookMap?.[String(noteId)];
  if (mappedId && validIds.has(mappedId)) {
    return mappedId;
  }
  return 'notes';
}

export function getMatchingNotes(notes, query, notebooks, noteNotebookMap, validNotebookIds) {
  const normalizedQuery = typeof query === 'string' ? query.trim().toLowerCase() : '';
  if (!normalizedQuery) return [];

  const notebookNameById = new Map(notebooks.map((notebook) => [notebook.id, notebook.name]));
  return notes
    .filter((note) => {
      const title = typeof note.title === 'string' ? note.title : '';
      const content = getReadableText(note.content);
      return `${title} ${content}`.toLowerCase().includes(normalizedQuery);
    })
    .map((note) => {
      const notebookId = resolveNoteNotebookId(note.id, noteNotebookMap, validNotebookIds);
      return {
        ...note,
        notebookId,
        notebookName: notebookNameById.get(notebookId) || 'Notes',
      };
    });
}

export function getReadableText(content) {
  if (typeof content !== 'string' || content.trim().length === 0) {
    return '';
  }

  // Only parse markup when it contains tags used by the rich-text editor.
  const containsHtml = /<\/?(?:p|div|br|strong|b|em|i|u|s|ul|ol|li|h[1-6]|a|span|blockquote|pre|code|hr|input|label|mark|sup|sub)(?:\s|\/?>)/i.test(content);

  if (!containsHtml) {
    return content.replace(/\s+/g, ' ').trim();
  }

  if (typeof DOMParser !== 'undefined') {
    const parsedContent = new DOMParser().parseFromString(content, 'text/html');
    return (parsedContent.body.textContent || '').replace(/\s+/g, ' ').trim();
  }

  return content
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getContentPreview(content, maxLength = 150) {
  const preview = getReadableText(content);
  if (!preview) {
    return 'Empty page — open to start writing.';
  }
  return preview.length > maxLength
    ? `${preview.slice(0, maxLength)}…`
    : preview;
}

export function getFirstName(fullName) {
  if (typeof fullName !== 'string') {
    return 'Friend';
  }
  const trimmed = fullName.trim();
  if (!trimmed) {
    return 'Friend';
  }
  return trimmed.split(/\s+/)[0];
}

export function getDashboardGreeting(fullName, isReturningVisitor) {
  const firstName = getFirstName(fullName);
  return isReturningVisitor
    ? `Welcome back, ${firstName}!`
    : `Hello, ${firstName}!`;
}

export function getDashboardTagline(isReturningVisitor) {
  return isReturningVisitor
    ? 'Ready to pick up where your ideas left off?'
    : 'A little space for every thought, idea, and plan.';
}

export function buildChecklistHtml(items) {
  const cleaned = items
    .map((item) => ({
      text: typeof item.text === 'string' ? item.text.trim() : '',
      done: Boolean(item.done),
    }))
    .filter((item) => item.text.length > 0);

  if (cleaned.length === 0) {
    return '';
  }

  const escapeHtml = (value) =>
    value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const listItems = cleaned
    .map((item) => `<li>${item.done ? '☑' : '☐'} ${escapeHtml(item.text)}</li>`)
    .join('');

  return `<ul>${listItems}</ul>`;
}

const MS_PER_DAY = 86400000;

function startOfCalendarDay(dateValue) {
  const d = new Date(dateValue);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function getNoteDateGroupLabel(dateValue, now = Date.now()) {
  const ts = dateValue ? new Date(dateValue).getTime() : NaN;
  if (!Number.isFinite(ts)) return 'Earlier';

  const diffDays = Math.round((startOfCalendarDay(now) - startOfCalendarDay(ts)) / MS_PER_DAY);
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return 'This week';
  return new Date(ts).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

export function formatShortNoteDate(dateValue, now = Date.now()) {
  const ts = dateValue ? new Date(dateValue).getTime() : NaN;
  if (!Number.isFinite(ts)) return '';

  const date = new Date(ts);
  const diffDays = Math.round((startOfCalendarDay(now) - startOfCalendarDay(ts)) / MS_PER_DAY);
  if (diffDays === 0) {
    return `Today, ${date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
  }
  if (diffDays === 1) return 'Yesterday';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function groupAndFilterNotebookNotes(notes = [], query = '', now = Date.now()) {
  const needle = typeof query === 'string' ? query.trim().toLowerCase() : '';
  const filtered = notes
    .filter((note) => {
      if (!needle) return true;
      const title = typeof note.title === 'string' ? note.title : '';
      const text = getReadableText(note.content);
      return `${title} ${text}`.toLowerCase().includes(needle);
    })
    .sort((a, b) => {
      const ta = new Date(a.updatedAt || a.createdAt || 0).getTime() || 0;
      const tb = new Date(b.updatedAt || b.createdAt || 0).getTime() || 0;
      return tb - ta;
    });

  const groups = [];
  for (const note of filtered) {
    const label = getNoteDateGroupLabel(note.updatedAt || note.createdAt, now);
    const currentGroup = groups[groups.length - 1];
    if (currentGroup && currentGroup.label === label) {
      currentGroup.items.push(note);
    } else {
      groups.push({ label, items: [note] });
    }
  }
  return { filtered, groups };
}

export function getSpreadIndexForNote(notes, noteId, pageSize = 2) {
  const idx = notes.findIndex((item) => String(item.id) === String(noteId));
  if (idx < 0) return 0;
  return Math.floor(idx / Math.max(1, pageSize));
}

export function formatFullNoteDate(dateValue) {
  const date = dateValue ? new Date(dateValue) : new Date();
  if (Number.isNaN(date.getTime())) return '';
  const dayPart = date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const timePart = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${dayPart} · ${timePart}`;
}

export function formatSavedLabel(timestamp, now = Date.now()) {
  const seconds = Math.max(0, Math.round((now - timestamp) / 1000));
  if (seconds < 8) return 'Saved just now';
  if (seconds < 60) return `Saved ${seconds}s ago`;
  if (seconds < 3600) return `Saved ${Math.round(seconds / 60)} min ago`;
  return `Saved at ${new Date(timestamp).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  })}`;
}

export function mergeFetchedNotes(currentNotes, fetchedNotes, deletedNoteIds = new Set()) {
  const retainedNotes = currentNotes.filter(
    (note) => !deletedNoteIds.has(String(note.id))
  );
  const knownIds = new Set(retainedNotes.map((note) => String(note.id)));
  const additions = [];

  for (const note of fetchedNotes) {
    const normalizedId = String(note.id);
    if (deletedNoteIds.has(normalizedId) || knownIds.has(normalizedId)) {
      continue;
    }

    knownIds.add(normalizedId);
    additions.push(note);
  }

  return [...retainedNotes, ...additions];
}

/** @param {string | number | null | undefined} currentOwnerId @param {string | number | null | undefined} requestOwnerId */
export function isCurrentOwner(currentOwnerId, requestOwnerId) {
  return currentOwnerId == null || requestOwnerId == null
    ? currentOwnerId == null && requestOwnerId == null
    : String(currentOwnerId) === String(requestOwnerId);
}

/** @param {number} currentRevision @param {number} submittedRevision */
export function shouldClearSubmittedDraft(currentRevision, submittedRevision) {
  return currentRevision === submittedRevision;
}

/** @template T @param {{ ownerId: string | number | null | undefined, value: T } | null} record @param {string | number | null | undefined} ownerId @param {T} fallback @returns {T} */
export function getOwnedAccountValue(record, ownerId, fallback) {
  return record && isCurrentOwner(record.ownerId, ownerId) ? record.value : fallback;
}

/**
 * @param {Array<{id: string | number}>} notes All saved notes in the notebook.
 * @param {Array<{id: string | number}>} draftNotes All local draft pages in the notebook.
 * @param {Record<string, {title: string, html: string}>} draftEdits Draft content keyed by note ID.
 * @param {Record<string, boolean>} dirtyMap Dirty state keyed by note ID.
 * @returns {Array<{id: string, note: {id: string | number} | undefined, draft: {title: string, html: string} | undefined}>}
 */
export function collectDirtyNotebookDrafts(notes, draftNotes, draftEdits, dirtyMap) {
  const notebookNotes = new Map(
    [...notes, ...draftNotes].map((note) => [String(note.id), note])
  );
  return Object.keys(dirtyMap)
    .filter((id) => dirtyMap[id])
    .map((id) => ({
      id,
      note: notebookNotes.get(String(id)),
      draft: draftEdits[String(id)],
    }));
}

export function markNoteDeleted(deletedNoteIds, noteId) {
  const normalizedId = String(noteId);
  deletedNoteIds.add(normalizedId);
  return normalizedId;
}


export const DEFAULT_SEARCH_STATE = {
  searchQuery: '',
  notebookFilter: 'all',
  notebookSort: 'default',
};

export function getSearchViewState({
  normalizedQuery,
  notesError,
  isLoadingNotes,
  matchingCount,
}) {
  if (!normalizedQuery) return 'idle';
  if (notesError) return 'error';
  if (isLoadingNotes) return 'loading';
  return matchingCount === 0 ? 'empty' : 'results';
}

export function resetDashboardSearch({
  setSearchQuery,
  setNotebookFilter,
  setNotebookSort,
}) {
  setSearchQuery(DEFAULT_SEARCH_STATE.searchQuery);
  setNotebookFilter(DEFAULT_SEARCH_STATE.notebookFilter);
  setNotebookSort(DEFAULT_SEARCH_STATE.notebookSort);
}
