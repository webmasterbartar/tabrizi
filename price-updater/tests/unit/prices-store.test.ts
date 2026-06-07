import fs from 'fs/promises';
import path from 'path';
import {
  closeCache,
  initCache,
  loadPrices,
  savePrices,
} from '../../src/cache/prices-store';
import { config } from '../../src/config/env';

describe('prices-store', () => {
  beforeEach(async () => {
    await closeCache();
    await fs.mkdir(path.dirname(config.cache.filePath), { recursive: true });
    try {
      await fs.unlink(config.cache.filePath);
    } catch {
      // no file yet
    }
    await initCache();
  });

  it('saves and loads prices from file', async () => {
    await savePrices({
      abshode_farda: {
        buy_price: 77960000,
        sell_price: 77760000,
        updated_at: '08:59:57',
      },
    });

    await closeCache();
    const loaded = await loadPrices();
    expect(loaded?.abshode_farda.buy_price).toBe(77960000);
  });
});
