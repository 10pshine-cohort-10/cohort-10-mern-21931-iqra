import assert from 'node:assert/strict';
import { test } from '@jest/globals';
import {
  runUserScopedModalSubmission,
  syncUserScope,
} from './modalSubmission.js';

/**
 * @template T
 * @returns {{
 *   promise: Promise<T>,
 *   resolve: (value: T | PromiseLike<T>) => void,
 *   reject: (reason?: unknown) => void,
 * }}
 */
function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

test('syncUserScope updates the user before resetting modal state', () => {
  const userIdRef = { current: 'account-a' };
  let resetCount = 0;

  assert.equal(
    syncUserScope(userIdRef, 'account-a', () => {
      resetCount += 1;
    }),
    false
  );
  assert.equal(resetCount, 0);

  assert.equal(
    syncUserScope(userIdRef, 'account-b', () => {
      assert.equal(userIdRef.current, 'account-b');
      resetCount += 1;
    }),
    true
  );
  assert.equal(resetCount, 1);
});

for (const submissionType of ['note', 'checklist']) {
  for (const outcome of ['success', 'failure']) {
    test(`stale ${submissionType} ${outcome} does not update the new account`, async () => {
      const userIdRef = { current: 'account-a' };
      const request = createDeferred();
      const events = [];
      const modalState = {
        activeModal: submissionType,
        isSubmitting: true,
        error: 'old error',
      };

      const pendingSubmission = runUserScopedModalSubmission({
        userIdRef,
        requestUserId: 'account-a',
        submit: () => request.promise,
        onSuccess: () => events.push('success'),
        onFailure: () => events.push('failure'),
        onSettled: () => events.push('settled'),
      });

      syncUserScope(userIdRef, 'account-b', () => {
        modalState.activeModal = null;
        modalState.isSubmitting = false;
        modalState.error = '';
      });

      assert.deepEqual(modalState, {
        activeModal: null,
        isSubmitting: false,
        error: '',
      });

      if (outcome === 'success') {
        request.resolve({ note: { id: 'account-a-note' } });
      } else {
        request.reject(new Error('account A request failed'));
      }
      await pendingSubmission;

      assert.deepEqual(events, []);
      assert.deepEqual(modalState, {
        activeModal: null,
        isSubmitting: false,
        error: '',
      });
    });
  }
}

test('a stale submission cannot clear the new account submitting state', async () => {
  const userIdRef = { current: 'account-a' };
  const oldRequest = createDeferred();
  const newRequest = createDeferred();
  const events = [];

  const oldSubmission = runUserScopedModalSubmission({
    userIdRef,
    requestUserId: 'account-a',
    submit: () => oldRequest.promise,
    onSuccess: () => events.push('old-success'),
    onFailure: () => events.push('old-failure'),
    onSettled: () => events.push('old-settled'),
  });

  syncUserScope(userIdRef, 'account-b', () => events.push('account-reset'));
  const newSubmission = runUserScopedModalSubmission({
    userIdRef,
    requestUserId: 'account-b',
    submit: () => newRequest.promise,
    onSuccess: () => events.push('new-success'),
    onFailure: () => events.push('new-failure'),
    onSettled: () => events.push('new-settled'),
  });

  oldRequest.resolve({ note: { id: 'old-note' } });
  await oldSubmission;
  assert.deepEqual(events, ['account-reset']);

  newRequest.resolve({ note: { id: 'new-note' } });
  await newSubmission;
  assert.deepEqual(events, [
    'account-reset',
    'new-success',
    'new-settled',
  ]);
});
