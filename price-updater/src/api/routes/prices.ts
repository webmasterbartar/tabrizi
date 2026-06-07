import { Router, type Request, type Response } from 'express';
import { loadPrices } from '../../cache/prices-store';
import type { PricesApiResponse } from '../../types';
import { getCollectorState } from '../../state/collector-state';

export const pricesRouter = Router();

pricesRouter.get('/', async (_req: Request, res: Response) => {
  try {
    const products = (await loadPrices()) ?? {};
    const state = getCollectorState();

    const updatedAt =
      state.lastSync?.toISOString() ??
      latestProductTimestamp(products) ??
      null;

    const body: PricesApiResponse = {
      status: 'ok',
      updated_at: updatedAt,
      products,
    };

    res.json(body);
  } catch {
    const body: PricesApiResponse = {
      status: 'error',
      updated_at: null,
      products: {},
    };
    res.status(503).json(body);
  }
});

function latestProductTimestamp(
  products: Record<string, { updated_at?: string }>
): string | null {
  let latest: string | null = null;
  for (const product of Object.values(products)) {
    if (!product.updated_at) continue;
    if (!latest || product.updated_at > latest) {
      latest = product.updated_at;
    }
  }
  return latest;
}
