import type { CollectorState } from '../types';

const AUTH_BACKOFF_MS = 5 * 60 * 1000;

const state: CollectorState = {
  lastSync: null,
  apiConnected: false,
  consecutiveFailures: 0,
  currentPollIntervalMs: 10_000,
  authBlockedUntil: null,
  lastAuthError: null,
};

export function getCollectorState(): Readonly<CollectorState> {
  return { ...state };
}

export function updateCollectorState(partial: Partial<CollectorState>): void {
  Object.assign(state, partial);
}

export function recordSyncSuccess(pollIntervalMs: number): void {
  state.lastSync = new Date();
  state.apiConnected = true;
  state.consecutiveFailures = 0;
  state.currentPollIntervalMs = pollIntervalMs;
  state.authBlockedUntil = null;
  state.lastAuthError = null;
}

export function recordSyncFailure(): void {
  state.apiConnected = false;
  state.consecutiveFailures += 1;
}

export function recordAuthFailure(message: string): void {
  state.apiConnected = false;
  state.consecutiveFailures += 1;
  state.lastAuthError = message;
  state.authBlockedUntil = new Date(Date.now() + AUTH_BACKOFF_MS);
}

export function isAuthBlocked(): boolean {
  if (!state.authBlockedUntil) return false;
  return state.authBlockedUntil.getTime() > Date.now();
}

export function authBlockedRemainingMs(): number {
  if (!state.authBlockedUntil) return 0;
  return Math.max(0, state.authBlockedUntil.getTime() - Date.now());
}
