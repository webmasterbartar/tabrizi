import { config } from '../config/env';

export function getRetryDelayMs(attemptIndex: number): number {
  const delays = config.retry.delaysMs;
  const index = Math.min(attemptIndex, delays.length - 1);
  return delays[index];
}

export function getMaxRetryAttempts(): number {
  return config.retry.maxAttempts;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function withExponentialBackoff<T>(
  fn: () => Promise<T>,
  options?: {
    maxAttempts?: number;
    onRetry?: (attempt: number, error: unknown) => void;
  }
): Promise<T> {
  const maxAttempts = options?.maxAttempts ?? getMaxRetryAttempts();
  let lastError: unknown;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt === maxAttempts - 1) break;

      options?.onRetry?.(attempt + 1, error);
      await sleep(getRetryDelayMs(attempt));
    }
  }

  throw lastError;
}
