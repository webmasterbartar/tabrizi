import { AdaptivePolling } from '../../src/collector/adaptive-polling';

describe('AdaptivePolling', () => {
  it('increases interval on slowDown through steps', () => {
    const polling = new AdaptivePolling(10_000);
    expect(polling.intervalMs).toBe(10_000);

    polling.slowDown();
    expect(polling.intervalMs).toBe(20_000);

    polling.slowDown();
    expect(polling.intervalMs).toBe(30_000);

    polling.slowDown();
    expect(polling.intervalMs).toBe(60_000);

    polling.slowDown();
    expect(polling.intervalMs).toBe(60_000);
  });

  it('decreases interval on speedUp', () => {
    const polling = new AdaptivePolling(10_000);
    polling.slowDown();
    polling.slowDown();
    expect(polling.intervalMs).toBe(30_000);

    polling.speedUp();
    expect(polling.intervalMs).toBe(20_000);
  });

  it('reset returns to default', () => {
    const polling = new AdaptivePolling(10_000);
    polling.slowDown();
    polling.slowDown();
    polling.reset();
    expect(polling.intervalMs).toBe(10_000);
  });
});
