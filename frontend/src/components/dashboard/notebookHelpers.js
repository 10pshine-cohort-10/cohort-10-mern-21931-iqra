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
const NOTE_HTML_TAG_PATTERN = /<\/?(?:p|br|h1|h2|h3|b|strong|i|em|u|s|del|ol|ul|li|a|blockquote|pre|code|hr|sub|sup)\b[^>]*>/i;

function getStorageKey(userId) {
  return `${STORAGE_PREFIX}.${userId ?? 'guest'}`;
}

function getVisitStorageKey(userId) {
  return `${VISIT_STORAGE_PREFIX}.${userId ?? 'guest'}`;
}

function resolveStorage(storage) {
  if (storage !== undefined) return storage;

  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export function hasVisitedDashboard(userId, storage) {
  try {
    const resolvedStorage = resolveStorage(storage);
    return (
      typeof resolvedStorage?.getItem === 'function' &&
      resolvedStorage.getItem(getVisitStorageKey(userId)) === '1'
    );
  } catch {
    return false;
  }
}

export function markDashboardVisited(userId, storage) {
  try {
    const resolvedStorage = resolveStorage(storage);
    if (typeof resolvedStorage?.setItem === 'function') {
      resolvedStorage.setItem(getVisitStorageKey(userId), '1');
    }
  } catch {
    // Ignore storage access and write errors cleanly.
  }
}

export function loadWorkspaceState(userId, storage) {
  const empty = { customNotebooks: [], noteNotebookMap: {} };

  try {
    storage = resolveStorage(storage);
    const raw = storage.getItem(getStorageKey(userId));
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return empty;
    }
    const customNotebooks = Array.isArray(parsed?.customNotebooks)
      ? parsed.customNotebooks.filter(
          (item) =>
            item &&
            typeof item.id === 'string' &&
            item.id.trim().length > 0 &&
            typeof item.name === 'string' &&
            item.name.trim().length > 0
        ).map((item) => ({
          id: item.id.trim(),
          name: item.name.trim(),
          theme:
            typeof item.theme === 'string' &&
            Object.prototype.hasOwnProperty.call(NOTEBOOK_THEME_PALETTES, item.theme)
              ? item.theme
              : 'sage',
          description:
            typeof item.description === 'string'
              ? item.description
              : 'Custom notebook shelf for your notes and lists.',
        }))
      : [];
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
    return { customNotebooks, noteNotebookMap };
  } catch {
    return empty;
  }
}

export function saveWorkspaceState(userId, state, storage) {
  try {
    storage = resolveStorage(storage);

    if (typeof storage?.setItem !== 'function' || !state) return;

    storage.setItem(
      getStorageKey(userId),
      JSON.stringify({
        customNotebooks: state.customNotebooks,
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

export function markNoteDeleted(deletedNoteIds, noteId) {
  const normalizedId = String(noteId);
  deletedNoteIds.add(normalizedId);
  return normalizedId;
}

export function mergeNotebooks(starterNotebooks, customNotebooks, coverThemes) {
  const fallbackTheme = coverThemes.sage || {
    cover: '',
    ...NOTEBOOK_THEME_PALETTES.sage,
  };
  const mappedCustom = (customNotebooks || []).map((notebook) => {
    const style = coverThemes[notebook.theme] || fallbackTheme;
    return {
      ...notebook,
      cover: style.cover,
      accent: style.accent,
      surface: style.surface,
      isStarter: false,
    };
  });

  return [
    ...starterNotebooks.map((notebook) => ({ ...notebook, isStarter: true })),
    ...mappedCustom,
  ];
}

export function getReadableText(content) {
  if (typeof content !== 'string' || content.trim().length === 0) {
    return '';
  }

  if (!NOTE_HTML_TAG_PATTERN.test(content)) {
    return content.replace(/\s+/g, ' ').trim();
  }

  if (typeof DOMParser !== 'undefined') {
    const parsedContent = new DOMParser().parseFromString(content, 'text/html');
    return (parsedContent.body.textContent || '').replace(/\s+/g, ' ').trim();
  }

  return content
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(amp|lt|gt);/g, (entity) => ({
      '&amp;': '&',
      '&lt;': '<',
      '&gt;': '>',
    })[entity])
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
