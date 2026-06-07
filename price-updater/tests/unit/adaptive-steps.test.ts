import { buildAdaptiveStepsMs } from '../../src/collector/adaptive-polling';

describe('buildAdaptiveStepsMs', () => {
  it('uses default poll as first step', () => {
    const steps = buildAdaptiveStepsMs();
    expect(steps[0]).toBeGreaterThanOrEqual(5_000);
    expect(steps).toEqual([10_000, 20_000, 30_000, 60_000]);
  });
});
