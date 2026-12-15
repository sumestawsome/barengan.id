import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import apiClient, { TOKEN_STORAGE_KEY } from '@/lib/apiClient';
import { useGuestCheckoutStore } from '@/store/useGuestCheckoutStore';

const AuthContext = createContext(null);

const PRIVATE_QUERY_KEY_PREFIXES = [
  ['auth'],
  ['orders'],
  ['order'],
  ['wallet'],
  ['vault'],
  ['complaints'],
  ['admin-master'],
  ['admin-groups'],
  ['admin-verifications'],
  ['admin-complaints'],
  ['admin-audit-logs'],
  ['admin-dashboard'],
];

function clearPrivateSessionCaches(queryClient) {
  PRIVATE_QUERY_KEY_PREFIXES.forEach((queryKey) => {
    queryClient.removeQueries({ queryKey });
  });
}

/**
 * Menyediakan state autentikasi Sanctum (token, user, login, logout, refreshMe).
 */
export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)));

  const refreshMe = useCallback(async ({ blocking = false } = {}) => {
    const activeToken = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!activeToken) {
      setToken(null);
      setUser(null);
      setIsLoading(false);
      return null;
    }

    setToken(activeToken);
    if (blocking) {
      setIsLoading(true);
    }
    try {
      const response = await apiClient.get('/auth/me');
      const userData = response.data?.data ?? null;
      setUser(userData);
      return userData;
    } catch {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      setToken(null);
      setUser(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function bootstrapSession() {
      const activeToken = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (!activeToken) return;

      try {
        const response = await apiClient.get('/auth/me');
        if (!cancelled) {
          setUser(response.data?.data ?? null);
        }
      } catch {
        if (!cancelled) {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
          setToken(null);
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    if (token) {
      bootstrapSession();
    }

    const handleUnauthorized = () => {
      clearPrivateSessionCaches(queryClient);
      useGuestCheckoutStore.getState().clearPendingIntent();
      setToken(null);
      setUser(null);
      setIsLoading(false);
    };

    window.addEventListener('barengan:unauthorized', handleUnauthorized);
    return () => {
      cancelled = true;
      window.removeEventListener('barengan:unauthorized', handleUnauthorized);
    };
  }, [token, queryClient]);

  const login = useCallback(async (credentials) => {
    clearPrivateSessionCaches(queryClient);
    const response = await apiClient.post('/auth/login', credentials);
    const payload = response.data?.data || {};
    const newToken = payload.token;
    const userData = payload.user || null;

    if (newToken) {
      localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
      setToken(newToken);
    }
    setUser(userData);
    setIsLoading(false);
    return userData;
  }, [queryClient]);

  const register = useCallback(async (payloadInput) => {
    clearPrivateSessionCaches(queryClient);
    const response = await apiClient.post('/auth/register', payloadInput);
    const payload = response.data?.data || {};
    const newToken = payload.token || response.data?.token;
    const userData = payload.user || null;

    if (newToken) {
      localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
      setToken(newToken);
    }
    setUser(userData);
    setIsLoading(false);
    return userData;
  }, [queryClient]);

  const logout = useCallback(async () => {
    try {
      if (localStorage.getItem(TOKEN_STORAGE_KEY)) {
        await apiClient.post('/auth/logout');
      }
    } catch {
      // Tetap lanjutkan pembersihan sesi lokal meski token sudah tidak valid di server
    } finally {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      clearPrivateSessionCaches(queryClient);
      useGuestCheckoutStore.getState().clearPendingIntent();
      setToken(null);
      setUser(null);
      setIsLoading(false);
    }
  }, [queryClient]);

  const value = useMemo(
    () => ({
      token,
      user,
      isAuthenticated: Boolean(token && user),
      isLoading,
      login,
      register,
      logout,
      refreshMe,
    }),
    [token, user, isLoading, login, register, logout, refreshMe]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * Mengakses sesi autentikasi pengguna saat ini.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }
  return ctx;
}
