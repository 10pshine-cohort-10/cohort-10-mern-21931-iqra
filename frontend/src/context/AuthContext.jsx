import { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import apiClient from '../api/apiClient';
import { AuthContext } from './auth-context';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const setAuthUser = useCallback((nextUser) => {
    setUser(nextUser ?? null);
  }, []);

  const clearAuthUser = useCallback(() => {
    setUser(null);
  }, []);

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
      setAuthUser,
      clearAuthUser,
    }),
    [user, isLoading, setAuthUser, clearAuthUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
