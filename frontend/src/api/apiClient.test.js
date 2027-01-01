import assert from 'node:assert/strict';
import { test } from '@jest/globals';
import axios, { AxiosError } from 'axios';
import apiClient, {
  advanceAuthSessionVersion,
  AUTH_REFRESH_LOCK_NAME,
  configureAuthInterceptor,
  logoutAfterPendingRefresh,
  runWithAuthRefreshLock,
} from './apiClient.js';
import { shouldShowSessionCheckError } from '../context/authOperation.js';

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

function installTestLockManager(lockManager) {
  const previousNavigator = Object.getOwnPropertyDescriptor(
    globalThis,
    'navigator'
  );
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { locks: lockManager },
  });

  return () => {
    if (previousNavigator) {
      Object.defineProperty(globalThis, 'navigator', previousNavigator);
    } else {
      delete globalThis.navigator;
    }
  };
}

function makeResponse(config, data = {}) {
  return {
    config,
    data,
    headers: {},
    status: 200,
    statusText: 'OK',
  };
}

function unauthorized(config) {
  return new AxiosError(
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
}

function httpFailure(config, status) {
  return new AxiosError(
    `HTTP ${status}`,
    'ERR_BAD_REQUEST',
    config,
    {},
    {
      config,
      data: {},
      headers: {},
      status,
      statusText: `HTTP ${status}`,
    }
  );
}

async function checkRefreshFailure(refreshError, shouldExpire) {
  const expiredEvents = [];
  const restoreHandlers = configureAuthInterceptor({
    onSessionExpired: () => expiredEvents.push('expired'),
  });
  const previousAdapter = apiClient.defaults.adapter;
  const restoreLockManager = installTestLockManager(createLockManager());
  let protectedAttempts = 0;
  let refreshAttempts = 0;

  apiClient.defaults.adapter = async (config) => {
    if (config.url === '/api/private') {
      protectedAttempts += 1;
      throw unauthorized(config);
    }
    if (config.url === '/api/auth/refresh') {
      refreshAttempts += 1;
      throw refreshError(config);
    }
    throw new Error(`Unexpected request: ${config.url}`);
  };

  try {
    await assert.rejects(apiClient.get('/api/private'));
    assert.equal(expiredEvents.length, shouldExpire ? 1 : 0);
    assert.equal(protectedAttempts, 1);
    assert.equal(refreshAttempts, 1);
  } finally {
    restoreHandlers();
    apiClient.defaults.adapter = previousAdapter;
    restoreLockManager();
  }
}

test('logout waits for refresh and prevents its response from restoring auth', async () => {
  const events = [];
  let releaseRefresh;
  let markRefreshStarted;
  const refreshStarted = new Promise((resolve) => {
    markRefreshStarted = resolve;
  });
  const refreshGate = new Promise((resolve) => {
    releaseRefresh = resolve;
  });
  const restoredUsers = [];
  const expiredEvents = [];
  const restoreHandlers = configureAuthInterceptor({
    onSessionRefreshed: (user) => restoredUsers.push(user),
    onSessionExpired: () => expiredEvents.push('expired'),
  });
  const previousAdapter = apiClient.defaults.adapter;
  const restoreLockManager = installTestLockManager(createLockManager());
  let protectedAttempts = 0;

  apiClient.defaults.adapter = async (config) => {
    if (config.url === '/api/private') {
      protectedAttempts += 1;
      throw unauthorized(config);
    }

    if (config.url === '/api/auth/refresh') {
      events.push('refresh-start');
      markRefreshStarted();
      await refreshGate;
      events.push('refresh-response');
      return makeResponse(config, { user: { id: 1 } });
    }

    if (config.url === '/api/auth/logout') {
      events.push('logout-cookie-clear-response');
      return makeResponse(config);
    }

    throw new Error(`Unexpected request: ${config.url}`);
  };

  try {
    const protectedRequest = apiClient.get('/api/private');
    await refreshStarted;

    const logout = logoutAfterPendingRefresh(() =>
      apiClient.post('/api/auth/logout')
    );
    releaseRefresh();

    await assert.rejects(protectedRequest, (error) => axios.isAxiosError(error));
    await logout;

    assert.deepEqual(events, [
      'refresh-start',
      'refresh-response',
      'logout-cookie-clear-response',
    ]);
    assert.deepEqual(restoredUsers, []);
    assert.deepEqual(expiredEvents, []);
    assert.equal(protectedAttempts, 1);
  } finally {
    restoreHandlers();
    apiClient.defaults.adapter = previousAdapter;
    restoreLockManager();
  }
});

test('logout waits for a refresh in another tab before clearing cookies', async () => {
  const events = [];
  let releaseRefresh;
  let markRefreshStarted;
  const refreshStarted = new Promise((resolve) => {
    markRefreshStarted = resolve;
  });
  const refreshGate = new Promise((resolve) => {
    releaseRefresh = resolve;
  });
  const restoreLockManager = installTestLockManager(createLockManager());

  try {
    const refresh = runWithAuthRefreshLock(async () => {
      events.push('refresh-start');
      markRefreshStarted();
      await refreshGate;
      events.push('refresh-response-set-cookies');
    });
    await refreshStarted;

    const logout = logoutAfterPendingRefresh(async () => {
      events.push('logout-response-clears-cookies');
    });
    await Promise.resolve();
    assert.deepEqual(events, ['refresh-start']);

    releaseRefresh();
    await Promise.all([refresh, logout]);

    assert.deepEqual(events, [
      'refresh-start',
      'refresh-response-set-cookies',
      'logout-response-clears-cookies',
    ]);
  } finally {
    restoreLockManager();
  }
});

test('a refresh started before successful login cannot replace the new session', async () => {
  const events = [];
  let releaseRefresh;
  let markRefreshStarted;
  const refreshStarted = new Promise((resolve) => {
    markRefreshStarted = resolve;
  });
  const refreshGate = new Promise((resolve) => {
    releaseRefresh = resolve;
  });
  let activeSession;
  const restoreHandlers = configureAuthInterceptor({
    onSessionRefreshed: (user) => {
      events.push(`refresh-updated-session:${user.id}`);
    },
  });
  const previousAdapter = apiClient.defaults.adapter;
  const restoreLockManager = installTestLockManager(createLockManager());
  let protectedAttempts = 0;

  apiClient.defaults.adapter = async (config) => {
    if (config.url === '/api/private') {
      protectedAttempts += 1;
      throw unauthorized(config);
    }

    if (config.url === '/api/auth/refresh') {
      events.push('refresh-start');
      markRefreshStarted();
      await refreshGate;
      events.push('refresh-response');
      return makeResponse(config, { user: { id: 'refreshed-old-session' } });
    }

    throw new Error(`Unexpected request: ${config.url}`);
  };

  try {
    const protectedRequest = apiClient.get('/api/private');
    await refreshStarted;

    advanceAuthSessionVersion();
    activeSession = { id: 'new-login-session' };
    events.push('login-succeeded');
    releaseRefresh();

    await assert.rejects(protectedRequest, (error) => axios.isAxiosError(error));

    assert.deepEqual(events, [
      'refresh-start',
      'login-succeeded',
      'refresh-response',
    ]);
    assert.deepEqual(activeSession, { id: 'new-login-session' });
    assert.equal(protectedAttempts, 1);
  } finally {
    restoreHandlers();
    apiClient.defaults.adapter = previousAdapter;
    restoreLockManager();
  }
});

test('independent refresh operations using one lock manager run serially', async () => {
  const lockManager = createLockManager();
  const events = [];
  let releaseFirst;
  let markFirstStarted;
  const firstStarted = new Promise((resolve) => {
    markFirstStarted = resolve;
  });
  const firstGate = new Promise((resolve) => {
    releaseFirst = resolve;
  });

  const first = runWithAuthRefreshLock(async () => {
    events.push('first-start');
    markFirstStarted();
    await firstGate;
    events.push('first-finish');
  }, lockManager);
  await firstStarted;

  const second = runWithAuthRefreshLock(async () => {
    events.push('second-start');
  }, lockManager);

  await Promise.resolve();
  assert.deepEqual(events, ['first-start']);

  releaseFirst();
  await Promise.all([first, second]);
  assert.deepEqual(events, ['first-start', 'first-finish', 'second-start']);
});

test('refresh locking fails closed when Web Locks are unavailable', async () => {
  await assert.rejects(
    runWithAuthRefreshLock(() => {}, {}),
    { code: 'AUTH_REFRESH_LOCK_UNAVAILABLE' }
  );
});

test('lock acquisition failure does not mark the session expired or send refresh', async () => {
  let markRequestStarted;
  const requestStarted = new Promise((resolve) => {
    markRequestStarted = resolve;
  });
  const expiredEvents = [];
  const restoreHandlers = configureAuthInterceptor({
    onSessionExpired: () => expiredEvents.push('expired'),
  });
  const previousAdapter = apiClient.defaults.adapter;
  const restoreLockManager = installTestLockManager({
    request: () => Promise.reject(new Error('Lock request rejected')),
  });

  apiClient.defaults.adapter = async (config) => {
    if (config.url === '/api/private') {
      markRequestStarted();
      throw unauthorized(config);
    }
    throw new Error(`Unexpected request: ${config.url}`);
  };

  try {
    const request = apiClient.get('/api/private');
    await requestStarted;
    await assert.rejects(
      request,
      (error) => error.code === 'AUTH_REFRESH_LOCK_UNAVAILABLE'
    );
    assert.deepEqual(expiredEvents, []);
  } finally {
    restoreHandlers();
    apiClient.defaults.adapter = previousAdapter;
    restoreLockManager();
  }
});

test('HTTP 401 from refresh expires the session', async () => {
  await checkRefreshFailure((config) => httpFailure(config, 401), true);
});

test('HTTP 429 from refresh does not expire the session', async () => {
  await checkRefreshFailure((config) => httpFailure(config, 429), false);
});

test('HTTP 500 from refresh does not expire the session', async () => {
  await checkRefreshFailure((config) => httpFailure(config, 500), false);
});

test('network failure from refresh does not expire the session', async () => {
  await checkRefreshFailure(
    (config) => new AxiosError('Network Error', 'ERR_NETWORK', config),
    false
  );
});

test('a transient failure on retried /api/auth/me keeps the refreshed session usable', async () => {
  const restoredUsers = [];
  const expiredEvents = [];
  const restoredUser = { id: 'restored-user' };
  const restoreHandlers = configureAuthInterceptor({
    onSessionRefreshed: (user) => restoredUsers.push(user),
    onSessionExpired: () => expiredEvents.push('expired'),
  });
  const previousAdapter = apiClient.defaults.adapter;
  const restoreLockManager = installTestLockManager(createLockManager());
  let meAttempts = 0;

  apiClient.defaults.adapter = async (config) => {
    if (config.url === '/api/auth/me') {
      meAttempts += 1;
      if (meAttempts === 1) throw unauthorized(config);
      throw httpFailure(config, 500);
    }
    if (config.url === '/api/auth/refresh') {
      return makeResponse(config, { user: restoredUser });
    }
    throw new Error(`Unexpected request: ${config.url}`);
  };

  try {
    await assert.rejects(
      apiClient.get('/api/auth/me'),
      (error) => error.response?.status === 500
    );
    assert.equal(meAttempts, 2);
    assert.deepEqual(restoredUsers, [restoredUser]);
    assert.deepEqual(expiredEvents, []);
    assert.equal(
      shouldShowSessionCheckError({ response: { status: 500 } }, restoredUsers[0] !== null),
      false
    );
  } finally {
    restoreHandlers();
    apiClient.defaults.adapter = previousAdapter;
    restoreLockManager();
  }
});

test('a valid /api/auth/me response restores the dashboard session without a loading error', async () => {
  const restoredUser = { id: 'dashboard-user' };
  const previousAdapter = apiClient.defaults.adapter;
  let meAttempts = 0;
  let refreshAttempts = 0;

  apiClient.defaults.adapter = async (config) => {
    if (config.url === '/api/auth/me') {
      meAttempts += 1;
      return makeResponse(config, { user: restoredUser });
    }
    if (config.url === '/api/auth/refresh') {
      refreshAttempts += 1;
      return makeResponse(config, { user: restoredUser });
    }
    throw new Error(`Unexpected request: ${config.url}`);
  };

  try {
    const response = await apiClient.get('/api/auth/me');
    assert.deepEqual(response.data.user, restoredUser);
    assert.equal(meAttempts, 1);
    assert.equal(refreshAttempts, 0);
    assert.equal(shouldShowSessionCheckError(null, response.data.user !== null), false);
  } finally {
    apiClient.defaults.adapter = previousAdapter;
  }
});

test('an expired /api/auth/me and refresh session redirects through session expiry', async () => {
  const expiredEvents = [];
  const restoreHandlers = configureAuthInterceptor({
    onSessionExpired: () => expiredEvents.push('expired'),
  });
  const previousAdapter = apiClient.defaults.adapter;
  const restoreLockManager = installTestLockManager(createLockManager());
  let meAttempts = 0;
  let refreshAttempts = 0;

  apiClient.defaults.adapter = async (config) => {
    if (config.url === '/api/auth/me') {
      meAttempts += 1;
      throw unauthorized(config);
    }
    if (config.url === '/api/auth/refresh') {
      refreshAttempts += 1;
      throw unauthorized(config);
    }
    throw new Error(`Unexpected request: ${config.url}`);
  };

  try {
    await assert.rejects(
      apiClient.get('/api/auth/me'),
      (error) => error.response?.status === 401
    );
    assert.equal(meAttempts, 1);
    assert.equal(refreshAttempts, 1);
    assert.deepEqual(expiredEvents, ['expired']);
  } finally {
    restoreHandlers();
    apiClient.defaults.adapter = previousAdapter;
    restoreLockManager();
  }
});

test('stale requests from a previous session cannot trigger refresh or expire the new session', async () => {
  const expiredEvents = [];
  let protectedAttempts = 0;
  let refreshAttempts = 0;
  let markRequestStarted;
  let releaseResponse;
  const requestStarted = new Promise((resolve) => {
    markRequestStarted = resolve;
  });
  const responseGate = new Promise((resolve) => {
    releaseResponse = resolve;
  });

  const restoreHandlers = configureAuthInterceptor({
    onSessionExpired: () => expiredEvents.push('expired'),
  });

  const previousAdapter = apiClient.defaults.adapter;

  apiClient.defaults.adapter = async (config) => {
    if (config.url === '/api/private') {
      protectedAttempts += 1;
      markRequestStarted();
      await responseGate;
      throw unauthorized(config);
    }

    if (config.url === '/api/auth/refresh') {
      refreshAttempts += 1;
      return makeResponse(config);
    }

    throw new Error(`Unexpected request: ${config.url}`);
  };

  try {
    const staleRequest = apiClient.get('/api/private');

    await requestStarted;
    advanceAuthSessionVersion();
    releaseResponse();

    await assert.rejects(
      staleRequest,
      (error) => axios.isAxiosError(error)
    );

    assert.equal(protectedAttempts, 1);
    assert.equal(refreshAttempts, 0);
    assert.deepEqual(expiredEvents, []);
  } finally {
    restoreHandlers();
    apiClient.defaults.adapter = previousAdapter;
  }
});
