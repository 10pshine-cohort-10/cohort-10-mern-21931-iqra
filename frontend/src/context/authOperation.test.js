import assert from 'node:assert/strict';
import test from 'node:test';
import { createAuthOperationTracker } from './authOperation.js';

test('a newer login or logout owns auth state over an older restoration', () => {
  const operations = createAuthOperationTracker();
  const restoration = operations.begin();

  const login = operations.begin();
  assert.equal(operations.isCurrent(restoration), false);
  assert.equal(operations.isCurrent(login), true);

  const logout = operations.begin();
  assert.equal(operations.isCurrent(login), false);
  assert.equal(operations.isCurrent(logout), true);
});
