import assert from 'node:assert/strict';
import { test } from '@jest/globals';
import {
  draftMatchesPayload,
  getLogicalSaveKey,
  isSaveSessionCurrent,
  removeCreatedDraftMapping,
  shareSavePromise,
  shouldIgnoreCloseEscape,
} from './notebookSave.js';

test('overlapping saves for one draft share the in-flight create request', async () => {
  try {
  const registry = new Map();
  let resolveCreate;
  let createCalls = 0;
  const pendingCreate = new Promise((resolve) => {
    resolveCreate = resolve;
  });
  const first = shareSavePromise(registry, 'draft-7', 'same-payload', () => {
    createCalls += 1;
    return pendingCreate;
  });
  const second = shareSavePromise(registry, 'draft-7', 'same-payload', () => {
    createCalls += 1;
    return { id: 99 };
  });

  assert.equal(first, second);
  resolveCreate({ id: 99 });
  assert.deepEqual(await second, { id: 99 });
  assert.equal(createCalls, 1);
  assert.equal(registry.size, 0);
  } catch (error) {
    if (error instanceof assert.AssertionError) throw error;
    throw new Error('Overlapping save test failed.', { cause: error });
  }
});

test('a changed payload queues an update after the shared create completes', async () => {
  try {
  const registry = new Map();
  let resolveCreate;
  const writes = [];
  const createPromise = new Promise((resolve) => {
    resolveCreate = resolve;
  });
  const first = shareSavePromise(registry, 'draft-8', 'first', () => {
    writes.push('create');
    return createPromise;
  });
  const second = shareSavePromise(registry, 'draft-8', 'newer', (created) => {
    writes.push(`update:${created.id}`);
    return { id: created.id, updated: true };
  });

  resolveCreate({ id: 100 });
  assert.deepEqual(await first, { id: 100 });
  assert.deepEqual(await second, { id: 100, updated: true });
  assert.deepEqual(writes, ['create', 'update:100']);
  } catch (error) {
    if (error instanceof assert.AssertionError) throw error;
    throw new Error('Queued save test failed.', { cause: error });
  }
});

test('draft and backend IDs resolve to one logical save key after creation', () => {
  const aliases = new Map([['draft-11', 'draft-11'], ['211', 'draft-11']]);

  assert.equal(getLogicalSaveKey(aliases, 'draft-11'), 'draft-11');
  assert.equal(getLogicalSaveKey(aliases, 211), 'draft-11');
});

test('stale completions do not match a newer draft or overwrite its baseline', () => {
  const submitted = { title: 'First title', content: '<p>First text</p>' };
  const restoredDraft = { title: 'First title', html: '<p>First text</p>' };
  const newerDraft = { title: 'Second title', html: '<p>Second text</p>' };

  assert.equal(draftMatchesPayload(restoredDraft, submitted), true);
  assert.equal(draftMatchesPayload(newerDraft, submitted), false);
});

test('save session guard rejects unmounted notebooks and changed auth generations', () => {
  assert.equal(isSaveSessionCurrent(true, 12, 12), true);
  assert.equal(isSaveSessionCurrent(false, 12, 12), false);
  assert.equal(isSaveSessionCurrent(true, 12, 13), false);
});

test('discarding a created local draft removes its backend ID mapping', () => {
  const mapping = new Map([['draft-9', 109], ['draft-10', 110]]);

  assert.deepEqual(
    [...removeCreatedDraftMapping(mapping, 'draft-9')],
    [['draft-10', 110]]
  );
  assert.deepEqual([...mapping], [['draft-9', 109], ['draft-10', 110]]);
});

test('Escape cannot dismiss the close prompt while save resolution is active', () => {
  assert.equal(shouldIgnoreCloseEscape(true), true);
  assert.equal(shouldIgnoreCloseEscape(false), false);
});
