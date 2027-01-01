import assert from 'node:assert/strict';
import { test } from '@jest/globals';
import axios from 'axios';
import apiClient, {
  AUTH_REFRESH_LOCK_NAME,
  logoutAfterPendingRefresh,
  runWithAuthRefreshLock,
} from './apiClient.js';
import { loginUserWithAuthLock } from './authApi.js';

/**
 * @typedef {Object} LockManagerFixture
 * @property {<T>(name: string, options: { mode: 'exclusive' }, callback: () => T | Promise<T>) => Promise<T>} request
 */

/**
 * @typedef {Object} NavigatorFixture
 * @property {{ request?: LockManagerFixture['request'] }} locks
 */

/** @returns {LockManagerFixture} */
function createLockManager() {
  let lockTail = Promise.resolve();

  return {
    request(name, options, callback) {
      assert.equal(name, AUTH_REFRESH_LOCK_NAME);
      assert.deepEqual(options, { mode: 'exclusive' });
      const result = lockTail.then(callback);
      lockTail = result.catch(() => {});
      return result;
    },
  };
}

/**
 * @param {NavigatorFixture['locks']} locks
 * @returns {() => void}
 */
function installLockManager(locks) {
  const previousNavigator = Object.getOwnPropertyDescriptor(
    globalThis,
    'navigator'
  );
  /** @type {NavigatorFixture} */
  const navigatorFixture = { locks };
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: navigatorFixture,
  });

  return () => {
    if (previousNavigator) {
      Object.defineProperty(globalThis, 'navigator', previousNavigator);
    } else {
      delete globalThis.navigator;
    }
  };
}

/**
 * @template T
 * @param {import('axios').InternalAxiosRequestConfig} config
 * @param {T} [data={}]
 * @returns {import('axios').AxiosResponse<T>}
 */
function makeResponse(config, data = {}) {
  return {
    config,
    data,
    headers: {},
    status: 200,
    statusText: 'OK',
  };
}

test('login waits for a refresh holding the shared authentication lock', async () => {
  const events = [];
  let releaseRefresh;
  let markRefreshStarted;
  const refreshStarted = new Promise((resolve) => {
    markRefreshStarted = resolve;
  });
  const refreshGate = new Promise((resolve) => {
    releaseRefresh = resolve;
  });
  const restoreLockManager = installLockManager(createLockManager());
  const previousAdapter = apiClient.defaults.adapter;
  apiClient.defaults.adapter = async (config) => {
    events.push('login-request');
    return makeResponse(config, { user: { id: 'account-b' } });
  };

  try {
    const refresh = runWithAuthRefreshLock(async () => {
      events.push('refresh-start');
      markRefreshStarted();
      await refreshGate;
      events.push('refresh-finish');
    });
    await refreshStarted;

    const login = loginUserWithAuthLock({
      email: 'b@example.com',
      password: 'password',
    });
    await Promise.resolve();
    assert.deepEqual(events, ['refresh-start']);

    releaseRefresh();
    await Promise.all([refresh, login]);
    assert.deepEqual(events, [
      'refresh-start',
      'refresh-finish',
      'login-request',
    ]);
  } finally {
    apiClient.defaults.adapter = previousAdapter;
    restoreLockManager();
  }
});

test('login waits for a logout holding the shared authentication lock', async () => {
  const events = [];
  let releaseLogout;
  let markLogoutStarted;
  const logoutStarted = new Promise((resolve) => {
    markLogoutStarted = resolve;
  });
  const logoutGate = new Promise((resolve) => {
    releaseLogout = resolve;
  });
  const restoreLockManager = installLockManager(createLockManager());
  const previousAdapter = apiClient.defaults.adapter;
  apiClient.defaults.adapter = async (config) => {
    events.push('login-request');
    return makeResponse(config, { user: { id: 'account-b' } });
  };

  try {
    const logout = logoutAfterPendingRefresh(async () => {
      events.push('logout-start');
      markLogoutStarted();
      await logoutGate;
      events.push('logout-finish');
    });
    await logoutStarted;

    const login = loginUserWithAuthLock({
      email: 'b@example.com',
      password: 'password',
    });
    await Promise.resolve();
    assert.deepEqual(events, ['logout-start']);

    releaseLogout();
    await Promise.all([logout, login]);
    assert.deepEqual(events, [
      'logout-start',
      'logout-finish',
      'login-request',
    ]);
  } finally {
    apiClient.defaults.adapter = previousAdapter;
    restoreLockManager();
  }
});

test('login fails closed without Web Locks and does not send credentials', async () => {
  const restoreLockManager = installLockManager({});
  const previousAdapter = apiClient.defaults.adapter;
  let requestCount = 0;
  apiClient.defaults.adapter = async (config) => {
    requestCount += 1;
    return makeResponse(config);
  };

  try {
    await assert.rejects(
      loginUserWithAuthLock({
        email: 'b@example.com',
        password: 'password',
      }),
      { code: 'AUTH_REFRESH_LOCK_UNAVAILABLE' }
    );
    assert.equal(requestCount, 0);
  } finally {
    apiClient.defaults.adapter = previousAdapter;
    restoreLockManager();
  }
});

test('login 401 does not reacquire the shared lock through auth refresh', async () => {
  const previousAdapter = apiClient.defaults.adapter;
  const requests = [];
  let lockRequests = 0;
  const locks = {
    request(name, options, callback) {
      lockRequests += 1;
      return createLockManager().request(name, options, callback);
    },
  };
  const restoreCountingLockManager = installLockManager(locks);
  apiClient.defaults.adapter = async (config) => {
    requests.push(config.url);
    throw new axios.AxiosError(
      'Unauthorized',
      'ERR_BAD_REQUEST',
      config,
      {},
      {
        config,
        data: {},
        headers: {},
        status: 401,
        statusText: 'Unauthorized',
      }
    );
  };

  try {
    await assert.rejects(
      loginUserWithAuthLock({
        email: 'b@example.com',
        password: 'wrong-password',
      }),
      (error) => axios.isAxiosError(error)
    );
    assert.equal(lockRequests, 1);
    assert.deepEqual(requests, ['/api/auth/login']);
  } finally {
    apiClient.defaults.adapter = previousAdapter;
    restoreCountingLockManager();
  }
});
