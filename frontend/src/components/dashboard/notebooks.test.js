import assert from 'node:assert/strict';
import test from 'node:test';
import {
  NOTEBOOK_THEME_PALETTES,
  STARTER_NOTEBOOK_DEFINITIONS,
  buildChecklistHtml,
  getContentPreview,
  getDashboardGreeting,
  getFirstName,
  getMatchingNotes,
  hasVisitedDashboard,
  loadWorkspaceState,
  markDashboardVisited,
  mergeFetchedNotes,
  markNoteDeleted,
  mergeNotebooks,
  resolveNoteNotebookId,
  saveWorkspaceState,
} from './notebookHelpers.js';

const MOCK_COVER_THEMES = {
  sage: { cover: 'cover-notes.png', ...NOTEBOOK_THEME_PALETTES.sage },
  butter: { cover: 'cover-planner.png', ...NOTEBOOK_THEME_PALETTES.butter },
  peach: { cover: 'cover-personal.png', ...NOTEBOOK_THEME_PALETTES.peach },
  lavender: { cover: 'cover-magical.png', ...NOTEBOOK_THEME_PALETTES.lavender },
};

test('starter notebooks include Notes, Planner, Personal, and Magical', () => {
  assert.deepEqual(
    STARTER_NOTEBOOK_DEFINITIONS.map((n) => n.name),
    ['Notes', 'Planner', 'Personal', 'Magical']
  );
  assert.ok(NOTEBOOK_THEME_PALETTES.sage.accent);
  assert.ok(NOTEBOOK_THEME_PALETTES.butter.accent);
  assert.ok(NOTEBOOK_THEME_PALETTES.peach.accent);
  assert.ok(NOTEBOOK_THEME_PALETTES.lavender.accent);
});

test('global note search matches titles and content case-insensitively across notebooks', () => {
  const notebooks = [
    { id: 'notes', name: 'Notes' },
    { id: 'planner', name: 'Planner' },
    { id: 'reading-log', name: 'Reading Log' },
  ];
  const notes = [
    { id: '1', title: 'Garden ideas', content: '<p>planting calendar</p>' },
    { id: '2', title: 'Weekly plan notes', content: '<p>Remember the BLUE flowers</p>' },
    { id: '3', title: 'Book notes', content: '<p>chapter summary</p>' },
  ];
  const mapping = { 1: 'notes', 2: 'planner', 3: 'reading-log' };
  const validIds = new Set(notebooks.map((notebook) => notebook.id));

  const titleMatches = getMatchingNotes(notes, 'GARDEN', notebooks, mapping, validIds);
  assert.equal(titleMatches.length, 1);
  assert.equal(titleMatches[0].title, 'Garden ideas');
  assert.equal(titleMatches[0].notebookName, 'Notes');

  const contentMatches = getMatchingNotes(notes, 'blue flowers', notebooks, mapping, validIds);
  assert.equal(contentMatches.length, 1);
  assert.equal(contentMatches[0].notebookName, 'Planner');

  const crossNotebookMatches = getMatchingNotes(notes, 'notes', notebooks, mapping, validIds);
  assert.deepEqual(
    crossNotebookMatches.map((note) => note.notebookName),
    ['Planner', 'Reading Log']
  );
  assert.deepEqual(getMatchingNotes(notes, 'absent', notebooks, mapping, validIds), []);
});

test('fetched notes preserve current notes, normalize IDs, deduplicate pages, and omit deleted notes', () => {
  const notesBeforeDelete = [
    { id: 1, title: 'Existing' },
    { id: 3, title: 'Kept current note' },
    { id: 4, title: 'Deleted while loading' },
  ];
  const fetchedNotes = [
    { id: '1', title: 'Duplicate of existing' },
    { id: 2, title: 'First page copy' },
    { id: '2', title: 'Later page duplicate' },
    { id: '4', title: 'Stale GET copy of deleted note' },
  ];
  const deletedNoteIds = new Set();
  markNoteDeleted(deletedNoteIds, '4');
  const currentNotes = notesBeforeDelete.filter(
    (note) => String(note.id) !== '4'
  );

  assert.deepEqual(
    mergeFetchedNotes(currentNotes, fetchedNotes, deletedNoteIds),
    [currentNotes[0], currentNotes[1], fetchedNotes[1]]
  );
});

test('getFirstName extracts first name and avoids falling back to email', () => {
  assert.equal(getFirstName('Iqra Amin'), 'Iqra');
  assert.equal(getFirstName('  Ada  Lovelace '), 'Ada');
  assert.equal(getFirstName(''), 'Friend');
  assert.equal(getFirstName(undefined), 'Friend');
});

test('workspace storage persists custom notebooks and note mappings safely', () => {
  const memory = new Map();
  const mockStorage = {
    getItem: (key) => (memory.has(key) ? memory.get(key) : null),
    setItem: (key, value) => memory.set(key, value),
  };

  const initial = loadWorkspaceState('user-42', mockStorage);
  assert.deepEqual(initial, { customNotebooks: [], noteNotebookMap: {} });

  saveWorkspaceState(
    'user-42',
    {
      customNotebooks: [
        { id: 'reading-log', name: 'Reading Log', theme: 'butter' },
      ],
      noteNotebookMap: { 101: 'planner', 102: 'reading-log' },
    },
    mockStorage
  );

  const loaded = loadWorkspaceState('user-42', mockStorage);
  const all = mergeNotebooks(
    STARTER_NOTEBOOK_DEFINITIONS,
    loaded.customNotebooks,
    MOCK_COVER_THEMES
  );
  const validIds = new Set(all.map((nb) => nb.id));

  assert.equal(all.length, 5);
  assert.equal(all[4].name, 'Reading Log');
  assert.equal(resolveNoteNotebookId(101, loaded.noteNotebookMap, validIds), 'planner');
  assert.equal(
    resolveNoteNotebookId(102, loaded.noteNotebookMap, validIds),
    'reading-log'
  );
  assert.equal(resolveNoteNotebookId(999, loaded.noteNotebookMap, validIds), 'notes');
});

test('workspace storage validates legacy custom notebooks and note mappings', () => {
  const stored = new Map([
    [
      'folio.dashboard.notebooks.v1.user-9',
      JSON.stringify({
        customNotebooks: [
          { id: 'reading-log', name: ' Reading Log ' },
          { id: '', name: 'Invalid ID' },
          { id: 'blank-name', name: '  ' },
          null,
        ],
        noteNotebookMap: {
          55: 'reading-log',
          invalid: 'planner',
          56: 7,
        },
      }),
    ],
    ['folio.dashboard.notebooks.v1.user-10', '[]'],
  ]);
  const mockStorage = {
    getItem: (key) => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, value),
  };

  assert.deepEqual(loadWorkspaceState('user-9', mockStorage), {
    customNotebooks: [
      {
        id: 'reading-log',
        name: 'Reading Log',
        theme: 'sage',
        description: 'Custom notebook shelf for your notes and lists.',
      },
    ],
    noteNotebookMap: { 55: 'reading-log' },
  });
  assert.deepEqual(loadWorkspaceState('user-10', mockStorage), {
    customNotebooks: [],
    noteNotebookMap: {},
  });
});

test('buildChecklistHtml escapes HTML safely and getContentPreview strips tags', () => {
  const html = buildChecklistHtml([
    { text: 'Buy watercolor paper <A4>', done: false },
    { text: 'Review PR & tests', done: true },
    { text: '   ', done: false },
  ]);

  assert.equal(
    html,
    '<ul><li>☐ Buy watercolor paper &lt;A4&gt;</li><li>☑ Review PR &amp; tests</li></ul>'
  );

  const preview = getContentPreview('<p>Hello <strong>Folio</strong> world</p>');
  assert.equal(preview, 'Hello Folio world');
  assert.equal(getContentPreview(html), '☐ Buy watercolor paper <A4> ☑ Review PR & tests');
});

test('plain-text angle brackets remain visible in note previews and search', () => {
  const content = 'Buy watercolor paper <A4>';

  assert.equal(getContentPreview(content), content);
  assert.equal(
    getMatchingNotes(
      [{ id: '1', title: 'Supplies', content }],
      'A4',
      [{ id: 'notes', name: 'Notes' }],
      {},
      new Set(['notes'])
    ).length,
    1
  );
});

test('dashboard greeting switches from Hello on first visit to Welcome back after visit is recorded', () => {
  const memory = new Map();
  const mockStorage = {
    getItem: (key) => (memory.has(key) ? memory.get(key) : null),
    setItem: (key, value) => memory.set(key, value),
  };

  assert.equal(hasVisitedDashboard('user-7', mockStorage), false);
  assert.equal(getDashboardGreeting('Iqra Amin', false), 'Hello, Iqra!');

  markDashboardVisited('user-7', mockStorage);
  assert.equal(hasVisitedDashboard('user-7', mockStorage), true);
  assert.equal(getDashboardGreeting('Iqra Amin', true), 'Welcome back, Iqra!');
});
