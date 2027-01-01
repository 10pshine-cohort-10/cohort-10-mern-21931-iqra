import assert from 'node:assert/strict';
import { test } from '@jest/globals';
import {
  clearSessionOnUnauthenticatedError,
  createAuthOperationTracker,
  createSerialOperationQueue,
  runLogoutOperation,
  shouldShowSessionCheckError,
} from './authOperation.js';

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

test('login requests invoked while one is pending cannot complete out of order', async () => {
  const runSerially = createSerialOperationQueue();
  const events = [];
  let releaseFirst;
  const firstResponse = new Promise((resolve) => {
    releaseFirst = resolve;
  });
  const firstLogin = runSerially(async () => {
    events.push('first-start');
    await firstResponse;
    events.push('first-response');
    return { user: { id: 'first-user' } };
  });
  const secondLogin = runSerially(async () => {
    events.push('second-start');
    return { user: { id: 'second-user' } };
  });

  await Promise.resolve();
  assert.deepEqual(events, ['first-start']);

  releaseFirst();
  const results = await Promise.all([firstLogin, secondLogin]);

  assert.deepEqual(events, [
    'first-start',
    'first-response',
    'second-start',
  ]);
  assert.equal(results[0].user.id, 'first-user');
  assert.equal(results[1].user.id, 'second-user');
});

test('a pending login finishes before logout starts and logout runs last', async () => {
  const runAuthMutation = createSerialOperationQueue();
  const operations = createAuthOperationTracker();
  const events = [];
  let logoutOperation;
  let cleared = false;
  let releaseLogin;
  const loginGate = new Promise((resolve) => {
    releaseLogin = resolve;
  });
  const login = runAuthMutation(async () => {
    operations.begin();
    events.push('login-start');
    await loginGate;
    events.push('login-finish');
  });
  const queuedLogin = runAuthMutation(async () => {
    operations.begin();
    events.push('queued-login-start');
    events.push('queued-login-finish');
  });
  const logout = runAuthMutation(async () => {
    logoutOperation = operations.begin();
    await runLogoutOperation(
      async () => {
        events.push('logout-start');
        events.push('logout-finish');
      },
      () => operations.isCurrent(logoutOperation),
      () => {
        cleared = true;
        events.push('logout-clears-session');
      }
    );
  });

  await Promise.resolve();
  assert.deepEqual(events, ['login-start']);

  releaseLogin();
  await Promise.all([login, queuedLogin, logout]);

  assert.deepEqual(events, [
    'login-start',
    'login-finish',
    'queued-login-start',
    'queued-login-finish',
    'logout-start',
    'logout-finish',
    'logout-clears-session',
  ]);
  assert.equal(operations.isCurrent(logoutOperation), true);
  assert.equal(cleared, true);
});

test('logout failure leaves the current session intact and propagates the error', async () => {
  const error = new Error('network failure');
  let cleared = false;

  await assert.rejects(
    runLogoutOperation(
      async () => {
        throw error;
      },
      () => true,
      () => {
        cleared = true;
      }
    ),
    (actualError) => actualError === error
  );

  assert.equal(cleared, false);
});

test('logout clears the session only after success and while its operation owns auth state', async () => {
  let cleared = false;
  const result = await runLogoutOperation(
    async () => 'logged out',
    () => true,
    () => {
      cleared = true;
    }
  );
  assert.equal(result, 'logged out');
  assert.equal(cleared, true);

  cleared = false;
  await runLogoutOperation(
    async () => 'logged out',
    () => false,
    () => {
      cleared = true;
    }
  );
  assert.equal(cleared, false);
});

test('transient profile failures preserve a user established by refresh', () => {
  for (const error of [
    { response: { status: 500 } },
    new Error('network failure'),
  ]) {
    const user = { id: 'refreshed-user' };
    clearSessionOnUnauthenticatedError(error, () => {
      user.id = null;
    });
    assert.equal(user.id, 'refreshed-user');
  }

  const user = { id: 'refreshed-user' };
  clearSessionOnUnauthenticatedError({ response: { status: 401 } }, () => {
    user.id = null;
  });
  assert.equal(user.id, null);
});

test('a transient /me retry error does not block a user already restored by refresh', () => {
  const restoredUser = { id: 'refreshed-user' };
  const transientError = { response: { status: 500 } };
  let sessionCheckError = false;

  if (shouldShowSessionCheckError(transientError, restoredUser !== null)) {
    sessionCheckError = true;
  }

  assert.equal(sessionCheckError, false);
  assert.equal(restoredUser.id, 'refreshed-user');
});

test('a transient session check error still offers retry when no user was restored', () => {
  assert.equal(shouldShowSessionCheckError(new Error('network failure'), false), true);
  assert.equal(shouldShowSessionCheckError({ response: { status: 500 } }, false), true);
  assert.equal(shouldShowSessionCheckError({ response: { status: 401 } }, false), false);
});
