import axios, { type AxiosInstance } from 'axios';
import { authHelpMessage, getAuthMode } from '../auth/auth-status';
import { buildAnaGoldCookie } from '../config/ana-cookie';
import { config } from '../config/env';
import { computeRateLimitDelay, parseRateLimitHeaders } from '../collector/rate-limiter';
import { sleep } from '../collector/retry';
import { SessionManager } from '../session/session-manager';
import type { AnaLoginResponse, PricesMap, ProductPrice } from '../types';
import { resolveProductSlug } from './product-slug';

function parseAnaGoldDataArray(categories: unknown[]): PricesMap {
  const prices: PricesMap = {};

  for (const category of categories) {
    if (!category || typeof category !== 'object') continue;
    const cat = category as Record<string, unknown>;
    if (!Array.isArray(cat.products)) continue;

    for (const item of cat.products) {
      if (!item || typeof item !== 'object') continue;
      const row = item as Record<string, unknown>;
      const product = parseProduct(row);
      if (!product) continue;
      prices[resolveProductSlug(row)] = product;
    }
  }

  return prices;
}

export function normalizeProducts(data: unknown): PricesMap {
  if (!data || typeof data !== 'object') {
    return {};
  }

  const record = data as Record<string, unknown>;

  if (Array.isArray(record.data)) {
    return parseAnaGoldDataArray(record.data);
  }

  if (Array.isArray(record.products)) {
    return arrayToPricesMap(record.products);
  }

  if (record.data && typeof record.data === 'object' && !Array.isArray(record.data)) {
    return normalizeProducts(record.data);
  }

  const prices: PricesMap = {};
  for (const [key, value] of Object.entries(record)) {
    if (key === 'status' || key === 'updated_at' || key === 'message') continue;
    const product = parseProduct(value);
    if (product) prices[key] = product;
  }

  return prices;
}

function arrayToPricesMap(items: unknown[]): PricesMap {
  const prices: PricesMap = {};
  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const product = parseProduct(row);
    if (!product) continue;
    const key =
      (typeof row.slug === 'string' && row.slug) ||
      resolveProductSlug(row);
    prices[key] = product;
  }
  return prices;
}

function parseProduct(value: unknown): ProductPrice | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;

  const buy = toNumber(row.buy_price ?? row.buy ?? row.buyPrice);
  const sell = toNumber(row.sell_price ?? row.sell ?? row.sellPrice);
  if (buy === null || sell === null) return null;

  const updatedAt =
    (typeof row.updated_at === 'string' && row.updated_at) ||
    (typeof row.updatedAt === 'string' && row.updatedAt) ||
    new Date().toISOString();

  return {
    buy_price: buy,
    sell_price: sell,
    updated_at: updatedAt,
    id: typeof row.id === 'string' ? row.id : undefined,
    title: typeof row.title === 'string' ? row.title : undefined,
  };
}

function toNumber(value: unknown): number | null {
  if (typeof value === 'number' && !Number.isNaN(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value.replace(/,/g, ''));
    return Number.isNaN(n) ? null : n;
  }
  return null;
}

export class AnaGoldClient {
  private http: AxiosInstance;
  readonly session: SessionManager;

  constructor(sessionManager?: SessionManager) {
    this.http = axios.create({
      baseURL: config.anaGold.baseUrl,
      timeout: config.http.timeoutMs,
      validateStatus: (status) => status < 500,
    });

    this.session =
      sessionManager ??
      new SessionManager(() => this.login());

    this.http.interceptors.request.use((req) => {
      const { token, cookie } = this.session.getCredentials();

      req.headers.Accept = 'application/json, text/plain, */*';
      req.headers['User-Agent'] = config.anaGold.userAgent;
      req.headers.Origin = config.anaGold.origin;
      req.headers.Referer = config.anaGold.referer;

      if (config.anaGold.xVerify) {
        req.headers['X-Verify'] = config.anaGold.xVerify;
      }

      if (token) {
        req.headers.Authorization = `Bearer ${token}`;
      }
      if (cookie) {
        req.headers.Cookie = cookie;
      }
      return req;
    });
  }

  /** Reload cookie from .env or POST login when username/password set. */
  async login(): Promise<{ token: string; cookie: string }> {
    const cookieFromEnv = buildAnaGoldCookie();
    if (cookieFromEnv) {
      this.session.updateFromResponse({}, cookieFromEnv);
      return { token: '', cookie: cookieFromEnv };
    }

    const { username, password, loginPath, phone } = config.anaGold;

    if (!username && !phone) {
      throw new Error(authHelpMessage(getAuthMode()));
    }
    if (!password) {
      throw new Error(
        'ANA_GOLD_PASSWORD در .env خالی است — برای ورود خودکار رمز Ana Gold را بگذارید',
      );
    }

    const loginBody: Record<string, string> = { password };
    if (phone) {
      loginBody.mobile = phone;
      loginBody.phone = phone;
    }
    if (username) {
      loginBody.username = username;
    }

    const response = await this.http.post<AnaLoginResponse>(
      loginPath,
      loginBody,
      { validateStatus: () => true }
    );

    if (response.status >= 400) {
      const detail =
        typeof response.data === 'object' &&
        response.data &&
        'message' in response.data
          ? String((response.data as { message: unknown }).message)
          : '';
      throw new Error(
        `Login failed (${response.status})${detail ? `: ${detail}` : ''}. ${authHelpMessage('credentials')}`,
      );
    }

    const setCookie = response.headers['set-cookie'] as
      | string
      | string[]
      | undefined;
    let cookieStr = '';
    if (Array.isArray(setCookie)) {
      cookieStr = setCookie.map((c) => c.split(';')[0]).join('; ');
    } else if (typeof setCookie === 'string') {
      cookieStr = setCookie.split(';')[0];
    }

    const data = response.data;
    const token =
      (typeof data.token === 'string' && data.token) ||
      (typeof data.access_token === 'string' && data.access_token) ||
      '';

    this.session.updateFromResponse(data, cookieStr);

    return { token, cookie: cookieStr || cookieFromEnv };
  }

  async fetchPrices(authRetry = 0): Promise<PricesMap> {
    const maxAuthRetries = 2;

    await this.session.ensureValidSession();

    const response = await this.http.get(config.anaGold.pricesPath, {
      validateStatus: () => true,
    });

    const rateInfo = parseRateLimitHeaders(response.headers);
    if (rateInfo) {
      const delay = computeRateLimitDelay(rateInfo);
      if (delay > 0) {
        await sleep(delay);
      }
    }

    if (response.status === 401 || response.status === 403) {
      if (authRetry >= maxAuthRetries) {
        throw new Error(
          `Unauthorized (${response.status}). ${authHelpMessage(getAuthMode())}`,
        );
      }
      this.session.invalidate();
      await this.session.relogin();
      return this.fetchPrices(authRetry + 1);
    }

    if (response.status >= 400) {
      throw new Error(`Prices fetch failed with status ${response.status}`);
    }

    return normalizeProducts(response.data);
  }

  isAuthError(error: unknown): boolean {
    if (!axios.isAxiosError(error)) return false;
    const status = error.response?.status;
    return status === 401 || status === 403;
  }

  async healthCheck(): Promise<boolean> {
    try {
      const response = await this.http.get(config.anaGold.pricesPath, {
        timeout: 5_000,
        validateStatus: () => true,
      });

      if (response.status === 401 || response.status === 403) {
        if (!config.anaGold.username && !buildAnaGoldCookie()) {
          return false;
        }
        try {
          await this.session.relogin();
          const retry = await this.http.get(config.anaGold.pricesPath, {
            timeout: 5_000,
            validateStatus: () => true,
          });
          return retry.status >= 200 && retry.status < 400;
        } catch {
          return false;
        }
      }

      return response.status >= 200 && response.status < 400;
    } catch (err) {
      if (this.isAuthError(err)) {
        try {
          await this.session.relogin();
          return true;
        } catch {
          return false;
        }
      }
      return false;
    }
  }
}
