import axios from 'axios';

const API_BASE_URL = (
  import.meta.env?.VITE_API_BASE_URL || 'http://localhost:5000'
).replace(/\/+$/, '');

const REFRESH_ENDPOINT = '/api/auth/refresh';
const AUTH_REFRESH_EXCLUDED_PATHS = new Set([
  '/api/auth/login',
  '/api/auth/register',
  REFRESH_ENDPOINT,
  '/api/auth/logout',
]);

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

let refreshPromise = null;
let logoutPromise = null;
let authSessionVersion = 0;
let authHandlers = {
  onSessionRefreshed: null,
  onSessionExpired: null,
};

function configureAuthInterceptor(handlers = {}) {
  const nextHandlers = {
    onSessionRefreshed:
      typeof handlers.onSessionRefreshed === 'function'
        ? handlers.onSessionRefreshed
        : null,
    onSessionExpired:
      typeof handlers.onSessionExpired === 'function'
        ? handlers.onSessionExpired
        : null,
  };

  authHandlers = nextHandlers;

  return () => {
    if (authHandlers === nextHandlers) {
      authHandlers = {
        onSessionRefreshed: null,
        onSessionExpired: null,
      };
    }
  };
}

function extractRequestPath(config) {
  const rawUrl = config?.url;
  if (typeof rawUrl !== 'string' || rawUrl.length === 0) {
    return '';
  }

  try {
    const base = config?.baseURL || API_BASE_URL || 'http://localhost';
    const basePath = new URL(base, 'http://localhost').pathname.replace(
      /\/+$/,
      ''
    );
    let pathname = new URL(rawUrl, base).pathname.replace(/\/+$/, '') || '/';
    if (basePath && pathname.startsWith(`${basePath}/`)) {
      pathname = pathname.slice(basePath.length);
    }
    return pathname;
  } catch {
    const withoutQuery = rawUrl.split('?')[0].split('#')[0];
    const normalized = withoutQuery.startsWith('/')
      ? withoutQuery
      : `/${withoutQuery}`;
    return normalized.replace(/\/+$/, '') || '/';
  }
}

function isRefreshExcludedRequest(config) {
  if (!config || config._skipAuthRefresh === true) {
    return true;
  }
  return AUTH_REFRESH_EXCLUDED_PATHS.has(extractRequestPath(config));
}

function refreshAccessSession() {
  if (!refreshPromise) {
    const refreshVersion = authSessionVersion;
    refreshPromise = apiClient
      .post(REFRESH_ENDPOINT, undefined, {
        _skipAuthRefresh: true,
      })
      .then((response) => {
        if (refreshVersion === authSessionVersion) {
          authHandlers.onSessionRefreshed?.(response.data?.user ?? null);
        }
        return response.data;
      })
      .catch((refreshError) => {
        if (refreshVersion === authSessionVersion) {
          authHandlers.onSessionExpired?.();
        }
        throw refreshError;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

function advanceAuthSessionVersion() {
  authSessionVersion += 1;
}

function logoutAfterPendingRefresh(logoutRequest) {
  if (logoutPromise) {
    return logoutPromise;
  }

  advanceAuthSessionVersion();
  logoutPromise = (async () => {
    if (refreshPromise) {
      await refreshPromise.catch(() => {});
    }
    return logoutRequest();
  })().finally(() => {
    logoutPromise = null;
  });

  return logoutPromise;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (axios.isCancel(error) || error?.code === 'ERR_CANCELED') {
      return Promise.reject(error);
    }

    const originalRequest = error?.config;
    const status = error?.response?.status;

    if (status !== 401 || !originalRequest) {
      return Promise.reject(error);
    }

    if (originalRequest._retry) {
      if (!isRefreshExcludedRequest(originalRequest)) {
        authHandlers.onSessionExpired?.();
      }
      return Promise.reject(error);
    }

    if (isRefreshExcludedRequest(originalRequest)) {
      return Promise.reject(error);
    }

    if (logoutPromise) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;
    const requestVersion = authSessionVersion;

    try {
      await refreshAccessSession();
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }

    if (requestVersion !== authSessionVersion) {
      return Promise.reject(error);
    }

    return apiClient(originalRequest);
  }
);

export {
  API_BASE_URL,
  advanceAuthSessionVersion,
  configureAuthInterceptor,
  logoutAfterPendingRefresh,
};
export default apiClient;
