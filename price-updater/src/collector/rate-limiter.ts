import type { AxiosResponseHeaders, RawAxiosResponseHeaders } from 'axios';
import { logEvents } from '../logger';
import type { RateLimitInfo } from '../types';

function headerValue(
  headers: RawAxiosResponseHeaders | AxiosResponseHeaders,
  name: string
): string | undefined {
  const key = Object.keys(headers).find(
    (k) => k.toLowerCase() === name.toLowerCase()
  );
  if (!key) return undefined;
  const value = headers[key];
  return Array.isArray(value) ? value[0] : String(value);
}

export function parseRateLimitHeaders(
  headers: RawAxiosResponseHeaders | AxiosResponseHeaders
): RateLimitInfo | null {
  const limitRaw = headerValue(headers, 'x-ratelimit-limit');
  const remainingRaw = headerValue(headers, 'x-ratelimit-remaining');

  if (limitRaw === undefined || remainingRaw === undefined) {
    return null;
  }

  const limit = Number.parseInt(limitRaw, 10);
  const remaining = Number.parseInt(remainingRaw, 10);

  if (Number.isNaN(limit) || Number.isNaN(remaining)) {
    return null;
  }

  return { limit, remaining };
}

/**
 * Returns delay in ms before next request when rate limit is low.
 * Returns 0 when no throttling is needed.
 */
export function computeRateLimitDelay(info: RateLimitInfo): number {
  // Ana Gold: x-ratelimit-limit is often 7/min — stay conservative
  if (info.limit > 0 && info.limit <= 10) {
    if (info.remaining <= 0) {
      logEvents.rateLimitWarning({
        limit: info.limit,
        remaining: info.remaining,
        action: 'block_until_reset',
      });
      return 60_000;
    }
    if (info.remaining <= 1) {
      logEvents.rateLimitWarning({
        limit: info.limit,
        remaining: info.remaining,
        action: 'ana_gold_critical',
      });
      return 45_000;
    }
    if (info.remaining <= 2) {
      logEvents.rateLimitWarning({
        limit: info.limit,
        remaining: info.remaining,
        action: 'ana_gold_low',
      });
      return 25_000;
    }
    return 0;
  }

  if (info.remaining <= 0) {
    logEvents.rateLimitWarning({
      limit: info.limit,
      remaining: info.remaining,
      action: 'block_until_reset',
    });
    return 60_000;
  }

  const ratio = info.remaining / info.limit;

  if (ratio <= 0.1) {
    logEvents.rateLimitWarning({
      limit: info.limit,
      remaining: info.remaining,
      action: 'slow_down_heavy',
    });
    return 30_000;
  }

  if (ratio <= 0.25) {
    logEvents.rateLimitWarning({
      limit: info.limit,
      remaining: info.remaining,
      action: 'slow_down',
    });
    return 10_000;
  }

  return 0;
}
