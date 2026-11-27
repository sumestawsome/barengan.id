import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import apiClient, { TOKEN_STORAGE_KEY } from '@/lib/apiClient';

const AuthContext = createContext(null);

/**
 * Menyediakan state autentikasi Sanctum (token, user, login, logout, refreshMe).
 */
export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)));

  const refreshMe = useCallback(async () => {
    const activeToken = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!activeToken) {
      setUser(null);
      setIsLoading(false);
      return null;
    }

    setIsLoading(true);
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
      setToken(null);
      setUser(null);
      setIsLoading(false);
    };

    window.addEventListener('barengan:unauthorized', handleUnauthorized);
    return () => {
      cancelled = true;
      window.removeEventListener('barengan:unauthorized', handleUnauthorized);
    };
  }, [token]);

  const login = useCallback(async (credentials) => {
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
  }, []);

  const logout = useCallback(async () => {
    try {
      if (localStorage.getItem(TOKEN_STORAGE_KEY)) {
        await apiClient.post('/auth/logout');
      }
    } catch {
      // Tetap lanjutkan pembersihan sesi lokal meski token sudah tidak valid di server
    } finally {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      setToken(null);
      setUser(null);
      setIsLoading(false);
    }
  }, []);

  const value = useMemo(
    () => ({
      token,
      user,
      isAuthenticated: Boolean(token && user),
      isLoading,
      login,
      logout,
      refreshMe,
    }),
    [token, user, isLoading, login, logout, refreshMe]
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
