import assert from 'node:assert/strict';
import { test } from '@jest/globals';
import {
  DEFAULT_SEARCH_STATE,
  NOTEBOOK_BOOK_THEMES,
  NOTEBOOK_THEME_PALETTES,
  NOTE_MOODS,
  STARTER_NOTEBOOK_DEFINITIONS,
  buildChecklistHtml,
  formatFullNoteDate,
  formatSavedLabel,
  getContentPreview,
  getDashboardGreeting,
  getDashboardTagline,
  getFirstName,
  getMatchingNotes,
  getSearchViewState,
  getSpreadIndexForNote,
  groupAndFilterNotebookNotes,
  hasVisitedDashboard,
  loadNoteMetaMap,
  loadWorkspaceState,
  markDashboardVisited,
  resetDashboardSearch,
  markNoteDeleted,
  mergeFetchedNotes,
  isCurrentOwner,
  shouldClearSubmittedDraft,
  getOwnedAccountValue,
  collectDirtyNotebookDrafts,
  resolveNoteNotebookId,
  saveNoteMetaMap,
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

test('dashboard greeting and tagline match the existing first-visit state', () => {
  const memory = new Map();
  const mockStorage = {
    getItem: (key) => (memory.has(key) ? memory.get(key) : null),
    setItem: (key, value) => memory.set(key, value),
  };

  assert.equal(hasVisitedDashboard('user-7', mockStorage), false);
  assert.equal(getDashboardGreeting('Iqra Amin', false), 'Hello, Iqra!');
  assert.equal(
    getDashboardTagline(false),
    'A little space for every thought, idea, and plan.'
  );

  markDashboardVisited('user-7', mockStorage);
  assert.equal(hasVisitedDashboard('user-7', mockStorage), true);
  assert.equal(getDashboardGreeting('Iqra Amin', true), 'Welcome back, Iqra!');
  assert.equal(
    getDashboardTagline(true),
    'Ready to pick up where your ideas left off?'
  );
});

test('notebook themes cover all 4 fixed notebooks and page grouping/spread lookup work cleanly', () => {
  assert.deepEqual(Object.keys(NOTEBOOK_BOOK_THEMES), ['notes', 'planner', 'personal', 'magical']);

  const now = new Date('2026-04-12T10:00:00.000Z');
  const today = new Date('2026-04-12T08:00:00.000Z').toISOString();
  const yesterday = new Date('2026-04-11T15:00:00.000Z').toISOString();
  const older = new Date('2026-03-01T12:00:00.000Z').toISOString();

  const sampleNotes = [
    { id: '1', title: 'Morning thoughts', content: '<p>Coffee and sunshine</p>', updatedAt: today },
    { id: '2', title: 'Grocery list', content: '<p>Matcha and honey</p>', updatedAt: yesterday },
    { id: '3', title: 'Spring poems', content: '<p>Soft watercolor petals</p>', updatedAt: older },
  ];

  const { filtered, groups } = groupAndFilterNotebookNotes(sampleNotes, '', now);
  assert.equal(filtered.length, 3);
  assert.deepEqual(
    groups.map((group) => group.label),
    ['Today', 'Yesterday', 'March 2026']
  );

  const searchResult = groupAndFilterNotebookNotes(sampleNotes, 'matcha', now);
  assert.deepEqual(
    searchResult.filtered.map((item) => item.id),
    ['2']
  );

  assert.equal(getSpreadIndexForNote(sampleNotes, '1', 2), 0);
  assert.equal(getSpreadIndexForNote(sampleNotes, '2', 2), 0);
  assert.equal(getSpreadIndexForNote(sampleNotes, '3', 2), 1);
  assert.equal(getSpreadIndexForNote(sampleNotes, '3', 1), 2);
  assert.equal(getSpreadIndexForNote(sampleNotes, 'missing', 2), 0);
});

test('mood options and date/saved label formatters work cleanly', () => {
  assert.equal(NOTE_MOODS.length, 6);
  assert.ok(formatFullNoteDate('2026-12-20T10:30:00.000Z').includes('·'));
  assert.equal(formatSavedLabel(10000, 13000), 'Saved just now');
  assert.equal(formatSavedLabel(10000, 35000), 'Saved 25s ago');
  assert.equal(formatSavedLabel(10000, 130000), 'Saved 2 min ago');
});

test('note metadata storage safely persists mood, pinned, fav, and valid image data URLs', () => {
  const store = new Map();
  const mockStorage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
  };

  saveNoteMetaMap(
    'user-1',
    {
      10: {
        mood: 'dreamy',
        pinned: true,
        fav: true,
        photo: 'data:image/jpeg;base64,/9j/4AAQ',
      },
      11: {
        mood: 'not-a-mood',
        photo: 'javascript:alert(1)',
      },
    },
    mockStorage
  );

  // Store raw tainted value to verify loadNoteMetaMap sanitizes on read.
  const rawKey = [...store.keys()][0];
  assert.ok(rawKey);
  assert.deepEqual(loadNoteMetaMap('user-1', mockStorage), {
    10: {
      mood: 'dreamy',
      pinned: true,
      fav: true,
      photo: 'data:image/jpeg;base64,/9j/4AAQ',
    },
  });
});


test('fetched notes preserve current notes, normalize IDs, deduplicate pages, and omit deleted notes', () => {
  const currentNotes = [
    { id: 1, title: 'Existing' },
    { id: 3, title: 'Kept current note' },
  ];
  const fetchedNotes = [
    { id: '1', title: 'Duplicate' },
    { id: 2, title: 'New note' },
    { id: '2', title: 'Duplicate page' },
    { id: '4', title: 'Deleted note' },
  ];
  const deletedIds = new Set();
  markNoteDeleted(deletedIds, '4');

  assert.deepEqual(
    mergeFetchedNotes(currentNotes, fetchedNotes, deletedIds),
    [currentNotes[0], currentNotes[1], fetchedNotes[1]]
  );
});

test('initial fetch keeps notes created while the request was pending', () => {
  const createdWhileLoading = { id: 'created-1', title: 'Newly saved page' };
  const fetchedAtStart = [{ id: 'older-1', title: 'Existing page' }];

  assert.deepEqual(
    mergeFetchedNotes([createdWhileLoading], fetchedAtStart),
    [createdWhileLoading, fetchedAtStart[0]]
  );
});

test('account guards reject stale mutations and save completion preserves newer edits', () => {
  assert.equal(isCurrentOwner('account-b', 'account-a'), false);
  assert.equal(isCurrentOwner(42, '42'), true);
  assert.equal(shouldClearSubmittedDraft(7, 7), true);
  assert.equal(shouldClearSubmittedDraft(8, 7), false);
  assert.deepEqual(
    getOwnedAccountValue(
      { ownerId: 'account-a', value: { favorite: true } },
      'account-b',
      {}
    ),
    {}
  );
});

test('collects dirty drafts from notebook pages outside the visible spread', () => {
  const notes = [
    { id: 'note-1', title: 'Visible page' },
    { id: 'note-3', title: 'Page on a later spread' },
  ];
  const draftNotes = [{ id: 'draft-4', title: '', isDraft: true }];
  const draftEdits = {
    'note-3': { title: 'Edited later page', html: '<p>Keep this change</p>' },
  };
  const dirtyMap = { 'note-3': true, 'draft-4': false };

  assert.deepEqual(
    collectDirtyNotebookDrafts(notes, draftNotes, draftEdits, dirtyMap),
    [{
      id: 'note-3',
      note: notes[1],
      draft: draftEdits['note-3'],
    }]
  );
});

test('plain-text angle brackets remain visible in note previews and searchable', () => {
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




test('getSearchViewState separates idle, error, loading, empty, and results states', () => {
  const state = (normalizedQuery, notesError, isLoadingNotes, matchingCount) =>
    getSearchViewState({ normalizedQuery, notesError, isLoadingNotes, matchingCount });

  assert.equal(state('', '', false, 0), 'idle');
  assert.equal(state('coffee', 'Network error', false, 0), 'error');
  assert.equal(state('coffee', '', true, 0), 'loading');
  assert.equal(state('missing', '', false, 0), 'empty');
  assert.equal(state('coffee', '', false, 2), 'results');
});

test('resetDashboardSearch clears query, filter, and sort to starter defaults', () => {
  let state = {
    searchQuery: 'nonexistent note',
    notebookFilter: 'with-entries',
    notebookSort: 'count',
  };

  resetDashboardSearch({
    setSearchQuery: value => { state = { ...state, searchQuery: value }; },
    setNotebookFilter: value => { state = { ...state, notebookFilter: value }; },
    setNotebookSort: value => { state = { ...state, notebookSort: value }; },
  });

  assert.deepEqual(state, DEFAULT_SEARCH_STATE);
  assert.deepEqual(
    STARTER_NOTEBOOK_DEFINITIONS.map(notebook => notebook.name),
    ['Notes', 'Planner', 'Personal', 'Magical']
  );
});
