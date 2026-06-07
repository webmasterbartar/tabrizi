import { Router, type Request, type Response } from 'express';
import type { AnaGoldClient } from '../../ana/client';
import { authHelpMessage, getAuthMode } from '../../auth/auth-status';
import { isCacheReady } from '../../cache/prices-store';
import {
  authBlockedRemainingMs,
  getCollectorState,
  isAuthBlocked,
} from '../../state/collector-state';
import type { HealthResponse } from '../../types';

export function createHealthRouter(client: AnaGoldClient): Router {
  const router = Router();

  router.get('/', async (_req: Request, res: Response) => {
    const state = getCollectorState();
    const cacheOk = isCacheReady();
    const authMode = getAuthMode();
    const authBlocked = isAuthBlocked();

    let apiOk = state.apiConnected;
    if (!apiOk && !authBlocked) {
      apiOk = await client.healthCheck();
    }

    let status: HealthResponse['status'] = 'healthy';
    if (!cacheOk || !apiOk) {
      status = !cacheOk && !apiOk ? 'unhealthy' : 'degraded';
    }
    if (authMode === 'none' || authBlocked) {
      status = status === 'healthy' ? 'degraded' : status;
    }

    const authMessage =
      state.lastAuthError ??
      (authMode === 'none'
        ? authHelpMessage('none')
        : authBlocked
          ? authHelpMessage(authMode)
          : '');

    const body: HealthResponse = {
      status,
      last_sync: state.lastSync?.toISOString() ?? null,
      api_connected: apiOk && !authBlocked,
      cache_connected: cacheOk,
      auth: {
        mode: authMode,
        ok: authMode !== 'none' && !authBlocked && apiOk,
        message_fa: authMessage.split('\n')[0] ?? '',
        blocked_until: authBlocked
          ? new Date(Date.now() + authBlockedRemainingMs()).toISOString()
          : null,
      },
    };

    const httpStatus = status === 'unhealthy' ? 503 : 200;
    res.status(httpStatus).json(body);
  });

  return router;
}
