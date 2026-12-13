import { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import apiClient from '../api/apiClient';
import { loginUser, logoutUser } from '../api/authApi';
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

  const login = useCallback(async (credentials) => {
    const data = await loginUser(credentials);
    setUser(data?.user ?? null);
    return data;
  }, []);

  const logout = useCallback(async () => {
    await logoutUser();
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
      login,
      logout,
    }),
    [user, isLoading, setAuthUser, clearAuthUser, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
