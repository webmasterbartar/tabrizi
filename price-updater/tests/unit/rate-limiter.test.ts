import {
  computeRateLimitDelay,
  parseRateLimitHeaders,
} from '../../src/collector/rate-limiter';

describe('rate-limiter', () => {
  it('parses x-ratelimit headers case-insensitively', () => {
    const info = parseRateLimitHeaders({
      'X-RateLimit-Limit': '100',
      'X-RateLimit-Remaining': '25',
    });
    expect(info).toEqual({ limit: 100, remaining: 25 });
  });

  it('returns null when headers missing', () => {
    expect(parseRateLimitHeaders({})).toBeNull();
  });

  it('blocks when remaining is 0', () => {
    expect(computeRateLimitDelay({ limit: 100, remaining: 0 })).toBe(60_000);
  });

  it('slows down when remaining is low', () => {
    expect(computeRateLimitDelay({ limit: 100, remaining: 5 })).toBe(30_000);
    expect(computeRateLimitDelay({ limit: 100, remaining: 20 })).toBe(10_000);
  });

  it('no delay when plenty remaining', () => {
    expect(computeRateLimitDelay({ limit: 100, remaining: 80 })).toBe(0);
  });

  it('strict delay for Ana Gold limit 7', () => {
    expect(computeRateLimitDelay({ limit: 7, remaining: 1 })).toBe(45_000);
    expect(computeRateLimitDelay({ limit: 7, remaining: 2 })).toBe(25_000);
    expect(computeRateLimitDelay({ limit: 7, remaining: 4 })).toBe(0);
  });
});
