import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { netopsApi } from '@/lib/api';
import {
  AUTH_TOKEN_STORAGE_KEY,
  clearAuthToken,
  getAuthToken,
  onUnauthorized,
  setAuthToken,
} from '@/lib/auth';
import type { AuthUser } from '@/types/netops';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [token, setToken] = useState<string | null>(() => getAuthToken());
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(getAuthToken()));

  const resetSession = useCallback(() => {
    clearAuthToken();
    setToken(null);
    setUser(null);
    setIsLoading(false);
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    let active = true;
    const initialToken = getAuthToken();

    if (!initialToken) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    netopsApi
      .getMe()
      .then((res) => {
        if (!active) return;
        setToken(initialToken);
        setUser(res.user);
      })
      .catch(() => {
        if (!active) return;
        clearAuthToken();
        setToken(null);
        setUser(null);
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const unsubscribe = onUnauthorized(() => {
      resetSession();
    });

    const handleStorage = (event: StorageEvent) => {
      if (event.key === AUTH_TOKEN_STORAGE_KEY && !event.newValue) {
        resetSession();
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => {
      unsubscribe();
      window.removeEventListener('storage', handleStorage);
    };
  }, [resetSession]);

  const login = useCallback(async (username: string, password: string): Promise<AuthUser> => {
    const res = await netopsApi.login({ username, password });
    setAuthToken(res.token);
    setToken(res.token);
    setUser(res.user);
    setIsLoading(false);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    const currentToken = getAuthToken();
    if (currentToken) {
      await netopsApi.logout().catch(() => undefined);
    }
    resetSession();
  }, [resetSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(user && token),
      isLoading,
      login,
      logout,
    }),
    [user, token, isLoading, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }
  return context;
}
