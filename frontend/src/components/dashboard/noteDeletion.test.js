import assert from 'node:assert/strict';
import { test } from '@jest/globals';
import { getMatchingNotes } from './notebookHelpers.js';
import { removeDeletedNote, runDeleteOnce } from './noteDeletion.js';

test('successful note deletion invokes delete action once and removes only that note from notebook and search data', async () => {
  let notes = [
    { id: 1, title: 'Remove this', content: 'needle text' },
    { id: 2, title: 'Keep this', content: 'needle remains' },
    { id: 3, title: 'Other note', content: 'unrelated' },
  ];
  const inFlightRef = { current: false };
  const deletedIds = [];

  const didDelete = await runDeleteOnce(inFlightRef, async () => {
    await Promise.resolve();
    deletedIds.push(1);
    notes = removeDeletedNote(notes, 1);
  });

  assert.equal(didDelete, true);
  assert.deepEqual(deletedIds, [1]);
  assert.deepEqual(notes.map((note) => note.id), [2, 3]);
  assert.deepEqual(
    getMatchingNotes(notes, 'needle', [{ id: 'notes', name: 'Notes' }], {}, new Set(['notes']))
      .map((note) => note.id),
    [2]
  );
  assert.equal(inFlightRef.current, false);
});

test('removeDeletedNote handles numeric and string BIGINT IDs without deleting siblings', () => {
  const notes = [
    { id: '9007199254740993', title: 'Bigint Note' },
    { id: 42, title: 'Numeric Note' },
    { id: 420, title: 'Sibling Note' },
  ];

  const afterStringDelete = removeDeletedNote(notes, '9007199254740993');
  assert.deepEqual(afterStringDelete.map((note) => note.id), [42, 420]);

  const afterMixedTypeDelete = removeDeletedNote(afterStringDelete, '42');
  assert.deepEqual(afterMixedTypeDelete.map((note) => note.id), [420]);
});

test('canceling deletion leaves notes and search results untouched without invoking delete API', async () => {
  const notes = [{ id: 1, title: 'Keep this note', content: 'preserved text' }];
  let deleteCalls = 0;
  const inFlightRef = { current: false };
  const didDelete = await runDeleteOnce(
    inFlightRef,
    async () => {
      deleteCalls += 1;
    },
    { confirmed: false }
  );

  assert.equal(didDelete, false);
  assert.equal(deleteCalls, 0);
  assert.equal(notes.length, 1);
  assert.equal(notes[0].title, 'Keep this note');
  assert.deepEqual(
    getMatchingNotes(notes, 'preserved', [{ id: 'notes', name: 'Notes' }], {}, new Set(['notes']))
      .map((note) => note.id),
    [1]
  );
});

test('failed deletion keeps the note visible in notebook and search results and allows retry', async () => {
  let notes = [
    { id: 1, title: 'Keep on failure', content: 'searchable body' },
    { id: 2, title: 'Second note', content: 'other body' },
  ];
  const inFlightRef = { current: false };
  const failure = new Error('request failed');

  await assert.rejects(
    runDeleteOnce(inFlightRef, async () => {
      throw failure;
    }),
    (actualError) => actualError === failure
  );

  assert.equal(inFlightRef.current, false);
  assert.deepEqual(notes.map((note) => note.id), [1, 2]);
  assert.deepEqual(
    getMatchingNotes(notes, 'searchable', [{ id: 'notes', name: 'Notes' }], {}, new Set(['notes']))
      .map((note) => note.id),
    [1]
  );

  const retrySucceeded = await runDeleteOnce(inFlightRef, async () => {
    notes = removeDeletedNote(notes, 1);
  });
  assert.equal(retrySucceeded, true);
  assert.deepEqual(notes.map((note) => note.id), [2]);
});

test('duplicate delete requests are blocked while the first request is pending', async () => {
  const inFlightRef = { current: false };
  let resolveFirst;
  let requestCount = 0;
  const firstRequest = runDeleteOnce(inFlightRef, () => {
    requestCount += 1;
    return new Promise((resolve) => {
      resolveFirst = resolve;
    });
  });

  const duplicateRequest = await runDeleteOnce(inFlightRef, async () => {
    requestCount += 1;
  });
  resolveFirst();

  assert.equal(duplicateRequest, false);
  assert.equal(await firstRequest, true);
  assert.equal(requestCount, 1);
  assert.equal(inFlightRef.current, false);
});
