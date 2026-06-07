import { apiFetch, clearSession, saveSession } from './http';
import type { AuthSession, User } from './types';

export function getStoredUser(): User | null {
  try {
    const raw = localStorage.getItem('tabrizi_user');
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export async function refreshSessionSilently(): Promise<boolean> {
  const rt = localStorage.getItem('tabrizi_refresh_token');
  if (!rt) return false;
  try {
    const data = await apiFetch<AuthSession>('/auth/refresh', {
      method: 'POST',
      body: { refreshToken: rt },
      skipAuth: true,
    });
    if (data?.accessToken) {
      saveSession(data);
      return true;
    }
  } catch {
    /* ignore */
  }
  return false;
}

export async function fetchMe(): Promise<User> {
  const user = await apiFetch<User>('/auth/me');
  localStorage.setItem('tabrizi_user', JSON.stringify(user));
  return user;
}

export async function requestOtp(phone: string) {
  return apiFetch<{ ok: boolean; message: string; expiresInSeconds: number }>(
    '/auth/request-otp',
    { method: 'POST', body: { phone }, skipAuth: true },
  );
}

export async function verifyOtp(phone: string, code: string): Promise<AuthSession> {
  const data = await apiFetch<AuthSession>('/auth/verify-otp', {
    method: 'POST',
    body: { phone, code: String(code) },
    skipAuth: true,
  });
  saveSession(data);
  return data;
}

/** ورود مستقیم با شماره — فقط وقتی AUTH_SIMPLE_LOGIN=true روی backend */
export async function loginWithPhone(phone: string): Promise<AuthSession> {
  const data = await apiFetch<AuthSession>('/auth/login', {
    method: 'POST',
    body: { phone },
    skipAuth: true,
  });
  saveSession(data);
  return data;
}

export async function logoutApi(): Promise<void> {
  const refresh = localStorage.getItem('tabrizi_refresh_token');
  if (refresh) {
    try {
      await apiFetch('/auth/logout', {
        method: 'POST',
        body: { refreshToken: refresh },
        skipAuth: true,
      });
    } catch {
      /* ok */
    }
  }
  clearSession();
}

export async function updateProfile(body: {
  fullName?: string;
  nationalCode?: string;
  email?: string;
  username?: string;
}) {
  return apiFetch<User>('/auth/me', { method: 'PATCH', body });
}

export { clearSession, isLoggedIn } from './http';
