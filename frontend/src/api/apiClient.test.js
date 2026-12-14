import assert from 'node:assert/strict';
import test from 'node:test';
import axios, { AxiosError } from 'axios';
import apiClient, {
  advanceAuthSessionVersion,
  configureAuthInterceptor,
  logoutAfterPendingRefresh,
} from './apiClient.js';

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
  }
});
