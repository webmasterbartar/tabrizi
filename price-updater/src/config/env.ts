import dotenv from 'dotenv';
import path from 'path';
import { buildAnaGoldCookie } from './ana-cookie';

dotenv.config();

const MIN_POLL_SECONDS = 5;

function parseIntEnv(key: string, defaultValue: number): number {
  const raw = process.env[key];
  if (raw === undefined || raw === '') return defaultValue;
  const parsed = Number.parseInt(raw, 10);
  return Number.isNaN(parsed) ? defaultValue : parsed;
}

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

const pollSeconds = Math.max(
  MIN_POLL_SECONDS,
  parseIntEnv('POLL_INTERVAL_SECONDS', 12)
);

const cacheFile =
  process.env.CACHE_FILE?.trim() ||
  path.join(process.cwd(), 'data', 'prices.json');

export const config = {
  port: parseIntEnv('PORT', 3000),
  nodeEnv: process.env.NODE_ENV ?? 'development',

  cache: {
    filePath: cacheFile,
  },

  anaGold: {
    baseUrl: requireEnv('ANA_GOLD_BASE_URL'),
    loginPath: process.env.ANA_GOLD_LOGIN_PATH ?? '/auth/login',
    pricesPath: process.env.ANA_GOLD_PRICES_PATH ?? '/products',
    username: process.env.ANA_GOLD_USERNAME ?? '',
    password: process.env.ANA_GOLD_PASSWORD ?? '',
    phone: process.env.ANA_GOLD_PHONE ?? '',
    token: process.env.ANA_GOLD_TOKEN ?? '',
    cookie: buildAnaGoldCookie(),
    cookieName: process.env.ANA_GOLD_COOKIE_NAME ?? 'access_token_web',
    origin: process.env.ANA_GOLD_ORIGIN ?? 'https://panel.ana-gold.com',
    referer: process.env.ANA_GOLD_REFERER ?? 'https://panel.ana-gold.com/',
    xVerify: process.env.ANA_GOLD_X_VERIFY ?? '',
    userAgent:
      process.env.ANA_GOLD_USER_AGENT ??
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  },

  polling: {
    defaultIntervalMs: pollSeconds * 1000,
    minIntervalMs: MIN_POLL_SECONDS * 1000,
    adaptiveStepsMs: [10_000, 20_000, 30_000, 60_000] as const,
  },

  retry: {
    delaysMs: [5_000, 15_000, 30_000, 60_000, 120_000] as const,
    maxAttempts: 5,
  },

  http: {
    timeoutMs: parseIntEnv('HTTP_TIMEOUT_MS', 30_000),
  },
} as const;

export const isProduction = config.nodeEnv === 'production';
