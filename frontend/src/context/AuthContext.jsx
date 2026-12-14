import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import apiClient, { configureAuthInterceptor } from '../api/apiClient';
import { loginUser, logoutUser } from '../api/authApi';
import { AuthContext } from './auth-context';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionNotice, setSessionNotice] = useState('');
  const userRef = useRef(null);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const clearSessionNotice = useCallback(() => {
    setSessionNotice('');
  }, []);

  const login = useCallback(async (credentials) => {
    const data = await loginUser(credentials);
    setSessionNotice('');
    setUser(data?.user ?? null);
    return data;
  }, []);

  const logout = useCallback(async () => {
    await logoutUser();
    setSessionNotice('');
    setUser(null);
  }, []);

  const handleSessionRefreshed = useCallback((refreshedUser) => {
    if (refreshedUser) {
      setSessionNotice('');
      setUser(refreshedUser);
    }
  }, []);

  const handleSessionExpired = useCallback(() => {
    if (userRef.current !== null) {
      setSessionNotice('Your session has expired. Please sign in again.');
    }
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
      try {
        const response = await apiClient.get('/api/auth/me', {
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setUser(response.data?.user ?? null);
        }
      } catch (error) {
        if (!axios.isCancel(error) && !controller.signal.aborted) {
          setUser(null);
        }
      } finally {
        if (!controller.signal.aborted) {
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
