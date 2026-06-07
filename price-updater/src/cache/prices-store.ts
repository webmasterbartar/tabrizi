import fs from 'fs/promises';
import path from 'path';
import { config } from '../config/env';
import { logEvents, logger } from '../logger';
import type { PricesMap } from '../types';

let memoryCache: PricesMap | null = null;
let ready = false;

export async function initCache(): Promise<boolean> {
  try {
    const dir = path.dirname(config.cache.filePath);
    await fs.mkdir(dir, { recursive: true });
    await loadPrices();
    ready = true;
    logger.info('Price cache ready', { file: config.cache.filePath });
    return true;
  } catch (err) {
    logEvents.cacheFailure(err);
    return false;
  }
}

export function isCacheReady(): boolean {
  return ready;
}

export async function savePrices(prices: PricesMap): Promise<void> {
  memoryCache = { ...prices };
  const dir = path.dirname(config.cache.filePath);
  await fs.mkdir(dir, { recursive: true });
  const tmpPath = `${config.cache.filePath}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(prices, null, 2), 'utf-8');
  await fs.rename(tmpPath, config.cache.filePath);
  ready = true;
}

export async function loadPrices(): Promise<PricesMap | null> {
  if (memoryCache) {
    return { ...memoryCache };
  }

  try {
    const raw = await fs.readFile(config.cache.filePath, 'utf-8');
    memoryCache = JSON.parse(raw) as PricesMap;
    ready = true;
    return { ...memoryCache };
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') {
      return null;
    }
    logEvents.cacheFailure(err);
    throw err;
  }
}

export async function closeCache(): Promise<void> {
  memoryCache = null;
  ready = false;
}
