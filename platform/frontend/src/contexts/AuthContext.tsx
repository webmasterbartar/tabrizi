import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  clearSession,
  fetchMe,
  getStoredUser,
  isLoggedIn,
  logoutApi,
  refreshSessionSilently,
  requestOtp,
  verifyOtp,
  loginWithPhone,
  type User,
} from '../api';

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  sendOtp: (phone: string) => Promise<{ message: string; expiresInSeconds: number }>;
  loginWithOtp: (phone: string, code: string) => Promise<void>;
  loginWithPhone: (phone: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => getStoredUser());
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    if (!isLoggedIn()) {
      setUser(null);
      return;
    }
    try {
      const me = await fetchMe();
      setUser(me);
    } catch {
      const ok = await refreshSessionSilently();
      if (ok) {
        const me = await fetchMe();
        setUser(me);
        return;
      }
      clearSession();
      setUser(null);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      if (!isLoggedIn()) {
        setLoading(false);
        return;
      }
      await refreshUser();
      setLoading(false);
    })();
  }, [refreshUser]);

  const sendOtp = useCallback(async (phone: string) => {
    const res = await requestOtp(phone);
    return { message: res.message, expiresInSeconds: res.expiresInSeconds };
  }, []);

  const loginWithOtp = useCallback(async (phone: string, code: string) => {
    const session = await verifyOtp(phone, code);
    setUser(session.user);
  }, []);

  const loginWithPhoneDirect = useCallback(async (phone: string) => {
    const session = await loginWithPhone(phone);
    setUser(session.user);
  }, []);

  const logout = useCallback(async () => {
    await logoutApi();
    setUser(null);
  }, []);

  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';

  const value = useMemo(
    () => ({ user, loading, isAdmin, sendOtp, loginWithOtp, loginWithPhone: loginWithPhoneDirect, logout, refreshUser }),
    [user, loading, isAdmin, sendOtp, loginWithOtp, loginWithPhoneDirect, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
