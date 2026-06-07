import { config } from '../config/env';

/** 10s → 20s → 30s → 60s; first step follows POLL_INTERVAL_SECONDS (min 5s). */
export function buildAdaptiveStepsMs(): number[] {
  const base = config.polling.defaultIntervalMs;
  const spec: number[] = [...config.polling.adaptiveStepsMs];
  spec[0] = base;
  for (let i = 1; i < spec.length; i++) {
    spec[i] = Math.max(spec[i], spec[i - 1] + 5_000);
  }
  return spec;
}

export class AdaptivePolling {
  private stepIndex = 0;
  private currentIntervalMs: number;
  private readonly stepsMs: number[];

  constructor(initialMs?: number) {
    this.stepsMs = buildAdaptiveStepsMs();
    this.currentIntervalMs =
      initialMs ?? config.polling.defaultIntervalMs;
  }

  get intervalMs(): number {
    return this.currentIntervalMs;
  }

  /** Call when API response is slow (e.g. duration > threshold). */
  slowDown(): void {
    if (this.stepIndex < this.stepsMs.length - 1) {
      this.stepIndex += 1;
      this.currentIntervalMs = this.stepsMs[this.stepIndex];
    } else {
      this.currentIntervalMs = this.stepsMs[this.stepsMs.length - 1];
    }
  }

  /** Call after successful fast responses to recover toward default. */
  speedUp(): void {
    if (this.stepIndex > 0) {
      this.stepIndex -= 1;
      this.currentIntervalMs = this.stepsMs[this.stepIndex];
    } else {
      this.currentIntervalMs = config.polling.defaultIntervalMs;
    }
  }

  reset(): void {
    this.stepIndex = 0;
    this.currentIntervalMs = config.polling.defaultIntervalMs;
  }
}

/** Threshold above which a response is considered "slow". */
export const SLOW_RESPONSE_THRESHOLD_MS = 5_000;
