import type { AnaGoldClient } from '../ana/client';
import { config } from '../config/env';
import {
  AdaptivePolling,
  SLOW_RESPONSE_THRESHOLD_MS,
} from './adaptive-polling';
import { sleep } from './retry';
import { logEvents, logger } from '../logger';
import { savePrices } from '../cache/prices-store';
import { isAuthError } from '../auth/auth-status';
import {
  authBlockedRemainingMs,
  isAuthBlocked,
  recordAuthFailure,
  recordSyncFailure,
  recordSyncSuccess,
  updateCollectorState,
} from '../state/collector-state';

export class PriceCollector {
  private running = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly adaptivePolling: AdaptivePolling;
  private lastResponseDurationMs = 0;
  private lastAuthLogAt = 0;

  constructor(private readonly client: AnaGoldClient) {
    this.adaptivePolling = new AdaptivePolling(config.polling.defaultIntervalMs);
  }

  get pollIntervalMs(): number {
    return Math.max(
      config.polling.minIntervalMs,
      this.adaptivePolling.intervalMs
    );
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    logger.info('Price collector started', {
      pollIntervalMs: this.pollIntervalMs,
    });
    void this.scheduleNext(0);
  }

  stop(): void {
    this.running = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    logger.info('Price collector stopped');
  }

  private scheduleNext(delayMs: number): void {
    if (!this.running) return;

    this.timer = setTimeout(() => {
      void this.tick();
    }, delayMs);
  }

  private logAuthFailureOnce(error: unknown): void {
    const now = Date.now();
    if (now - this.lastAuthLogAt < 60_000) return;
    this.lastAuthLogAt = now;

    const message = error instanceof Error ? error.message : String(error);
    logger.error('Ana Gold auth failed — polling paused for 5 minutes', {
      event: 'auth_blocked',
      hint: 'Update ANA_GOLD_ACCESS_TOKEN or ANA_GOLD_USERNAME/PASSWORD in .env',
      error: message,
    });
  }

  private async tick(): Promise<void> {
    if (!this.running) return;

    if (isAuthBlocked()) {
      const waitMs = authBlockedRemainingMs();
      updateCollectorState({ currentPollIntervalMs: waitMs || this.pollIntervalMs });
      this.scheduleNext(Math.max(waitMs, config.polling.minIntervalMs));
      return;
    }

    updateCollectorState({ currentPollIntervalMs: this.pollIntervalMs });

    try {
      const start = Date.now();
      const prices = await this.client.fetchPrices();
      this.lastResponseDurationMs = Date.now() - start;

      await savePrices(prices);
      recordSyncSuccess(this.pollIntervalMs);

      if (this.lastResponseDurationMs > SLOW_RESPONSE_THRESHOLD_MS) {
        this.adaptivePolling.slowDown();
        logger.warn('Slow API response, adaptive polling increased', {
          durationMs: this.lastResponseDurationMs,
          newIntervalMs: this.pollIntervalMs,
        });
      } else if (
        this.adaptivePolling.intervalMs > config.polling.defaultIntervalMs
      ) {
        this.adaptivePolling.speedUp();
      }

      logEvents.requestSuccess({
        productCount: Object.keys(prices).length,
        durationMs: this.lastResponseDurationMs,
      });
    } catch (error) {
      if (isAuthError(error)) {
        const message = error instanceof Error ? error.message : String(error);
        recordAuthFailure(message);
        logEvents.loginFailure(error);
        this.logAuthFailureOnce(error);
      } else {
        recordSyncFailure();
        logEvents.requestFailure(error, { phase: 'collect' });
        this.adaptivePolling.slowDown();
      }
    }

    const interval = isAuthBlocked()
      ? authBlockedRemainingMs()
      : this.pollIntervalMs;
    this.scheduleNext(Math.max(interval, config.polling.minIntervalMs));
  }
}
