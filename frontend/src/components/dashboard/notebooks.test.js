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
  resolveNoteNotebookId,
  saveWorkspaceState,
} from './notebookHelpers.js';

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

test('getFirstName extracts first name and avoids falling back to email', () => {
  assert.equal(getFirstName('Iqra Amin'), 'Iqra');
  assert.equal(getFirstName('  Ada  Lovelace '), 'Ada');
  assert.equal(getFirstName(''), 'Friend');
  assert.equal(getFirstName(undefined), 'Friend');
});

test('workspace storage persists note mappings and ignores legacy custom notebooks', () => {
  const memory = new Map();
  const mockStorage = {
    getItem: (key) => (memory.has(key) ? memory.get(key) : null),
    setItem: (key, value) => memory.set(key, value),
  };

  const initial = loadWorkspaceState('user-42', mockStorage);
  assert.deepEqual(initial, { noteNotebookMap: {} });

  saveWorkspaceState(
    'user-42',
    {
      noteNotebookMap: { 101: 'planner', 102: 'reading-log' },
    },
    mockStorage
  );

  const loaded = loadWorkspaceState('user-42', mockStorage);
  const validIds = new Set(STARTER_NOTEBOOK_DEFINITIONS.map((notebook) => notebook.id));
  assert.deepEqual(loaded, {
    noteNotebookMap: { 101: 'planner', 102: 'reading-log' },
  });
  assert.equal(resolveNoteNotebookId(101, loaded.noteNotebookMap, validIds), 'planner');
  assert.equal(
    resolveNoteNotebookId(102, loaded.noteNotebookMap, validIds),
    'notes'
  );
  assert.equal(resolveNoteNotebookId(999, loaded.noteNotebookMap, validIds), 'notes');
  assert.equal(
    JSON.parse(mockStorage.getItem('folio.dashboard.notebooks.v1.user-42')).customNotebooks,
    undefined
  );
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
    noteNotebookMap: { 55: 'reading-log' },
  });
  assert.deepEqual(loadWorkspaceState('user-10', mockStorage), {
    noteNotebookMap: {},
  });
});

test('storage helpers safely handle throwing localStorage access and honor injected storage', () => {
  const previousDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new Error('localStorage access is blocked');
    },
  });

  try {
    assert.equal(hasVisitedDashboard('blocked-user'), false);
    assert.doesNotThrow(() => markDashboardVisited('blocked-user'));
    assert.deepEqual(loadWorkspaceState('blocked-user'), { noteNotebookMap: {} });
    assert.doesNotThrow(() =>
      saveWorkspaceState('blocked-user', { noteNotebookMap: { 101: 'planner' } })
    );

    const throwingStorage = {
      getItem() {
        throw new Error('storage read failed');
      },
      setItem() {
        throw new Error('storage write failed');
      },
    };
    assert.equal(hasVisitedDashboard('throwing-user', throwingStorage), false);
    assert.doesNotThrow(() => markDashboardVisited('throwing-user', throwingStorage));
    assert.deepEqual(loadWorkspaceState('throwing-user', throwingStorage), {
      noteNotebookMap: {},
    });
    assert.doesNotThrow(() =>
      saveWorkspaceState(
        'throwing-user',
        { noteNotebookMap: { 101: 'planner' } },
        throwingStorage
      )
    );

    const values = new Map();
    const injectedStorage = {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    };

    markDashboardVisited('injected-user', injectedStorage);
    assert.equal(hasVisitedDashboard('injected-user', injectedStorage), true);
    saveWorkspaceState(
      'injected-user',
      { noteNotebookMap: { 101: 'planner' } },
      injectedStorage
    );
    assert.deepEqual(loadWorkspaceState('injected-user', injectedStorage), {
      noteNotebookMap: { 101: 'planner' },
    });
  } finally {
    if (previousDescriptor) {
      Object.defineProperty(globalThis, 'localStorage', previousDescriptor);
    } else {
      delete globalThis.localStorage;
    }
  }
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
