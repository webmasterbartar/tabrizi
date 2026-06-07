import type { AuthSession } from './types';

const STORAGE_ACCESS = 'tabrizi_access_token';
const STORAGE_REFRESH = 'tabrizi_refresh_token';
const STORAGE_USER = 'tabrizi_user';

export function getApiBase(): string {
  const env = import.meta.env.VITE_API_BASE as string | undefined;
  if (env) return env.replace(/\/$/, '');
  if (typeof location !== 'undefined' && location.protocol.startsWith('http')) {
    return `${location.origin}/api/v1`;
  }
  return 'http://127.0.0.1:3000/api/v1';
}

export function getAccessToken(): string {
  try {
    return localStorage.getItem(STORAGE_ACCESS) ?? '';
  } catch {
    return '';
  }
}

export function getRefreshToken(): string {
  try {
    return localStorage.getItem(STORAGE_REFRESH) ?? '';
  } catch {
    return '';
  }
}

export function saveSession(data: AuthSession): void {
  localStorage.setItem(STORAGE_ACCESS, data.accessToken);
  localStorage.setItem(STORAGE_REFRESH, data.refreshToken);
  if (data.user) {
    localStorage.setItem(STORAGE_USER, JSON.stringify(data.user));
  }
}

export function clearSession(): void {
  localStorage.removeItem(STORAGE_ACCESS);
  localStorage.removeItem(STORAGE_REFRESH);
  localStorage.removeItem(STORAGE_USER);
}

export function isLoggedIn(): boolean {
  return Boolean(getAccessToken());
}

function formatServerError(status: number, json: unknown): string {
  if (!json || typeof json !== 'object') {
    return `خطا در ارتباط با سرور (${status})`;
  }
  const m = (json as { message?: unknown }).message;
  if (typeof m === 'string' && m.trim()) return m.trim();
  if (Array.isArray(m) && m.length) {
    return m
      .map((row) => (typeof row === 'string' ? row : JSON.stringify(row)))
      .join(' — ');
  }
  return `خطا در ارتباط با سرور (${status})`;
}

export class ApiError extends Error {
  status: number;
  body: unknown;

  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

type FetchOptions = {
  method?: string;
  body?: unknown;
  skipAuth?: boolean;
};

let refreshInFlight: Promise<boolean> | null = null;

async function tryRefreshTokenOnce(): Promise<boolean> {
  const rt = getRefreshToken();
  if (!rt) return false;

  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const res = await fetch(`${getApiBase()}/auth/refresh`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refreshToken: rt }),
      });
      const text = await res.text();
      let json: unknown = null;
      if (text) {
        try {
          json = JSON.parse(text);
        } catch {
          json = null;
        }
      }
      if (!res.ok || !json || typeof json !== 'object') return false;
      const data = json as AuthSession;
      if (!data.accessToken) return false;
      saveSession(data);
      return true;
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

async function parseResponse<T>(res: Response): Promise<T> {
  let json: unknown = null;
  const text = await res.text();
  if (text) {
    const trimmed = text.trimStart();
    if (trimmed.startsWith('<!') || trimmed.startsWith('<html')) {
      throw new ApiError(
        'پاسخ سرور HTML است — احتمالاً backend درست اجرا نشده یا مسیر API اشتباه است.',
        res.status,
        text,
      );
    }
    try {
      json = JSON.parse(text);
    } catch {
      json = { message: text };
    }
  }

  if (!res.ok) {
    throw new ApiError(formatServerError(res.status, json), res.status, json);
  }

  return json as T;
}

export async function apiFetch<T>(
  path: string,
  options: FetchOptions = {},
): Promise<T> {
  const url = `${getApiBase()}${path.startsWith('/') ? path : `/${path}`}`;

  async function doFetch(): Promise<Response> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (!options.skipAuth) {
      const token = getAccessToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    }
    return fetch(url, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  }

  let res = await doFetch();

  if (res.status === 401 && !options.skipAuth) {
    const refreshed = await tryRefreshTokenOnce();
    if (refreshed) {
      res = await doFetch();
    }
  }

  return parseResponse<T>(res);
}

export async function uploadFile(
  endpoint: '/files/deposit-receipt' | '/files/receipt',
  file: File,
) {
  async function doUpload(): Promise<Response> {
    const headers: Record<string, string> = {};
    const token = getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    const fd = new FormData();
    fd.append('file', file);

    return fetch(`${getApiBase()}${endpoint}`, {
      method: 'POST',
      headers,
      body: fd,
    });
  }

  let res = await doUpload();
  if (res.status === 401) {
    const refreshed = await tryRefreshTokenOnce();
    if (refreshed) res = await doUpload();
  }

  return parseResponse<{ id: string; originalName: string }>(res);
}
