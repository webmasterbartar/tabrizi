import {
  getRetryDelayMs,
  getMaxRetryAttempts,
  sleep,
  withExponentialBackoff,
} from '../../src/collector/retry';

jest.mock('../../src/collector/retry', () => {
  const actual = jest.requireActual('../../src/collector/retry');
  return {
    ...actual,
    sleep: jest.fn().mockResolvedValue(undefined),
  };
});

describe('retry', () => {
  it('returns configured backoff delays', () => {
    expect(getRetryDelayMs(0)).toBe(5_000);
    expect(getRetryDelayMs(1)).toBe(15_000);
    expect(getRetryDelayMs(2)).toBe(30_000);
    expect(getRetryDelayMs(3)).toBe(60_000);
    expect(getRetryDelayMs(4)).toBe(120_000);
    expect(getRetryDelayMs(99)).toBe(120_000);
  });

  it('max attempts is 5', () => {
    expect(getMaxRetryAttempts()).toBe(5);
  });

  it('withExponentialBackoff retries then succeeds', async () => {
    let calls = 0;
    const result = await withExponentialBackoff(
      async () => {
        calls += 1;
        if (calls < 3) throw new Error('fail');
        return 'ok';
      },
      { maxAttempts: 5 }
    );
    expect(result).toBe('ok');
    expect(calls).toBe(3);
  });

  it('withExponentialBackoff throws after max attempts', async () => {
    await expect(
      withExponentialBackoff(async () => {
        throw new Error('always');
      }, { maxAttempts: 2 })
    ).rejects.toThrow('always');
  });

  it('sleep is invoked during backoff', async () => {
    const { sleep: sleepMock } = jest.requireMock('../../src/collector/retry');
    await withExponentialBackoff(
      async () => {
        throw new Error('fail');
      },
      { maxAttempts: 2 }
    ).catch(() => undefined);
    expect(sleepMock).toHaveBeenCalled();
  });
});
