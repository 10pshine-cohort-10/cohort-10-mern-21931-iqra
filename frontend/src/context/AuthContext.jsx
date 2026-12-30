import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import apiClient, {
  advanceAuthSessionVersion,
  configureAuthInterceptor,
  logoutAfterPendingRefresh,
} from '../api/apiClient';
import {
  getApiErrorMessage,
  loginUserWithAuthLock,
  logoutUser,
} from '../api/authApi';
import {
  clearSessionOnUnauthenticatedError,
  createAuthOperationTracker,
  createSerialOperationQueue,
  runLogoutOperation,
  shouldShowSessionCheckError,
} from './authOperation';
import { AuthContext } from './auth-context';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionNotice, setSessionNotice] = useState('');
  const [sessionCheckError, setSessionCheckError] = useState(false);
  const [sessionCheckAttempt, setSessionCheckAttempt] = useState(0);
  const userRef = useRef(null);
  const loginQueue = useRef(null);
  const authOperation = useRef(null);
  if (loginQueue.current === null) {
    loginQueue.current = createSerialOperationQueue();
  }
  if (authOperation.current === null) {
    authOperation.current = createAuthOperationTracker();
  }

  const clearSessionNotice = useCallback(() => {
    setSessionNotice('');
  }, []);

  const login = useCallback(
    (credentials) =>
      loginQueue.current(async () => {
        const operation = authOperation.current.begin();
        try {
          const data = await loginUserWithAuthLock(credentials);
          if (authOperation.current.isCurrent(operation)) {
            advanceAuthSessionVersion();
            const nextUser = data?.user ?? null;
            userRef.current = nextUser;
            if (nextUser) {
              setSessionCheckError(false);
            }
            setSessionNotice('');
            setUser(nextUser);
            setIsLoading(false);
          }
          return data;
        } catch (error) {
          if (authOperation.current.isCurrent(operation)) {
            setIsLoading(false);
          }
          throw error;
        }
      }),
    []
  );

  const logout = useCallback(async () => {
    let operation;
    setSessionNotice('');
    setIsLoading(false);
    try {
      await loginQueue.current(async () => {
        operation = authOperation.current.begin();
        await runLogoutOperation(
          () => logoutAfterPendingRefresh(logoutUser),
          () => authOperation.current.isCurrent(operation),
          () => {
            userRef.current = null;
            setUser(null);
          }
        );
      });
    } catch (error) {
      if (authOperation.current.isCurrent(operation)) {
        setSessionNotice(
          `Unable to complete sign out. Your session may still be active. ${getApiErrorMessage(error, 'Please try again.')}`
        );
      }
      throw error;
    }
  }, []);

  const handleSessionRefreshed = useCallback((refreshedUser) => {
    if (refreshedUser) {
      userRef.current = refreshedUser;
      setSessionCheckError(false);
      setSessionNotice('');
      setUser(refreshedUser);
    }
  }, []);

  const handleSessionExpired = useCallback(() => {
    if (userRef.current !== null) {
      setSessionNotice('Your session has expired. Please sign in again.');
    }
    userRef.current = null;
    setUser(null);
  }, []);

  useEffect(() => {
    return configureAuthInterceptor({
      onSessionRefreshed: handleSessionRefreshed,
      onSessionExpired: handleSessionExpired,
    });
  }, [handleSessionRefreshed, handleSessionExpired]);

  const retrySessionCheck = useCallback(() => {
    setSessionCheckError(false);
    setIsLoading(true);
    setSessionCheckAttempt((attempt) => attempt + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function restoreSession() {
      const operation = authOperation.current.begin();
      try {
        const response = await apiClient.get('/api/auth/me', {
          signal: controller.signal,
        });
        if (
          !controller.signal.aborted &&
          authOperation.current.isCurrent(operation)
        ) {
          const restoredUser = response.data?.user ?? null;
          userRef.current = restoredUser;
          setUser(restoredUser);
        }
      } catch (error) {
        if (
          !axios.isCancel(error) &&
          !controller.signal.aborted &&
          authOperation.current.isCurrent(operation)
        ) {
          if (error?.response?.status === 401) {
            clearSessionOnUnauthenticatedError(error, () => {
              userRef.current = null;
              setUser(null);
            });
          } else if (
            shouldShowSessionCheckError(error, userRef.current !== null)
          ) {
            setSessionCheckError(true);
          }
        }
      } finally {
        if (
          !controller.signal.aborted &&
          authOperation.current.isCurrent(operation)
        ) {
          setIsLoading(false);
        }
      }
    }

    restoreSession();

    return () => {
      controller.abort();
    };
  }, [sessionCheckAttempt]);

  const value = useMemo(
    () => ({
      user,
      isLoading,
      sessionNotice,
      sessionCheckError,
      retrySessionCheck,
      clearSessionNotice,
      login,
      logout,
    }),
    [
      user,
      isLoading,
      sessionNotice,
      sessionCheckError,
      retrySessionCheck,
      clearSessionNotice,
      login,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
