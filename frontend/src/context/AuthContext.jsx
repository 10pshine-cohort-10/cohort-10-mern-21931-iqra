import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import apiClient, {
  advanceAuthSessionVersion,
  configureAuthInterceptor,
  logoutAfterPendingRefresh,
} from '../api/apiClient';
import { getApiErrorMessage, loginUser, logoutUser } from '../api/authApi';
import { createAuthOperationTracker } from './authOperation';
import { AuthContext } from './auth-context';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionNotice, setSessionNotice] = useState('');
  const userRef = useRef(null);
  const authOperation = useRef(null);
  if (authOperation.current === null) {
    authOperation.current = createAuthOperationTracker();
  }

  const clearSessionNotice = useCallback(() => {
    setSessionNotice('');
  }, []);

  const login = useCallback(async (credentials) => {
    const operation = authOperation.current.begin();
    try {
      const data = await loginUser(credentials);
      if (authOperation.current.isCurrent(operation)) {
        advanceAuthSessionVersion();
        const nextUser = data?.user ?? null;
        userRef.current = nextUser;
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
  }, []);

  const logout = useCallback(async () => {
    authOperation.current.begin();
    userRef.current = null;
    setSessionNotice('');
    setUser(null);
    setIsLoading(false);
    try {
      await logoutAfterPendingRefresh(logoutUser);
    } catch (error) {
      setSessionNotice(
        `Unable to complete sign out. Your session may still be active. ${getApiErrorMessage(error, 'Please try again.')}`
      );
      throw error;
    }
  }, []);

  const handleSessionRefreshed = useCallback((refreshedUser) => {
    if (refreshedUser) {
      userRef.current = refreshedUser;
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
          userRef.current = null;
          setUser(null);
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
  }, []);

  const value = useMemo(
    () => ({
      user,
      isLoading,
      sessionNotice,
      clearSessionNotice,
      login,
      logout,
    }),
    [
      user,
      isLoading,
      sessionNotice,
      clearSessionNotice,
      login,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
