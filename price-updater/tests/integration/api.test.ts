import request from 'supertest';
import { createApp } from '../../src/api/server';
import { AnaGoldClient } from '../../src/ana/client';
import * as cacheModule from '../../src/cache/prices-store';
import {
  recordSyncSuccess,
  updateCollectorState,
} from '../../src/state/collector-state';
import type { PricesMap } from '../../src/types';

jest.mock('../../src/cache/prices-store', () => ({
  initCache: jest.fn().mockResolvedValue(true),
  isCacheReady: jest.fn().mockReturnValue(true),
  loadPrices: jest.fn(),
  savePrices: jest.fn(),
  closeCache: jest.fn(),
}));

describe('Internal API integration', () => {
  const client = new AnaGoldClient();
  const app = createApp(client);

  beforeEach(() => {
    jest.clearAllMocks();
    (cacheModule.isCacheReady as jest.Mock).mockReturnValue(true);
    updateCollectorState({
      lastSync: null,
      apiConnected: false,
      consecutiveFailures: 0,
      authBlockedUntil: null,
      lastAuthError: null,
    });
  });

  it('GET /api/prices returns cached products', async () => {
    const products: PricesMap = {
      abshode_farda: {
        buy_price: 77960000,
        sell_price: 77760000,
        updated_at: '08:59:57',
      },
    };

    (cacheModule.loadPrices as jest.Mock).mockResolvedValue(products);
    recordSyncSuccess(10_000);

    const res = await request(app).get('/api/prices');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.products).toEqual(products);
    expect(res.body.updated_at).toBeTruthy();
  });

  it('GET /health returns healthy when cache and api ok', async () => {
    recordSyncSuccess(10_000);
    updateCollectorState({ apiConnected: true, lastSync: new Date() });

    jest.spyOn(client, 'healthCheck').mockResolvedValue(true);

    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('healthy');
    expect(res.body.cache_connected).toBe(true);
    expect(res.body.api_connected).toBe(true);
    expect(res.body.last_sync).toBeTruthy();
  });

  it('GET /health returns degraded when cache fails', async () => {
    (cacheModule.isCacheReady as jest.Mock).mockReturnValue(false);
    jest.spyOn(client, 'healthCheck').mockResolvedValue(true);

    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('degraded');
    expect(res.body.cache_connected).toBe(false);
  });
});
