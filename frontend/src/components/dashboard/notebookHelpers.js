export const NOTEBOOK_THEME_PALETTES = {
  sage: { accent: '#5a7852', surface: '#eef3ea' },
  butter: { accent: '#9a712d', surface: '#fbf2dc' },
  peach: { accent: '#b0565d', surface: '#fcedea' },
  lavender: { accent: '#715399', surface: '#f1ecf9' },
};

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
