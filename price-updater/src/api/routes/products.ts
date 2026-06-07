import { Router, type Request, type Response } from 'express';
import { loadPrices } from '../../cache/prices-store';
import { getCollectorState } from '../../state/collector-state';
import type { PricesMap } from '../../types';

export const productsRouter = Router();

/** فهرست محصولات واقعی Ana Gold (از cache ربات) */
productsRouter.get('/', async (_req: Request, res: Response) => {
  try {
    const products: PricesMap = (await loadPrices()) ?? {};
    const state = getCollectorState();

    const list = Object.entries(products).map(([slug, row]) => ({
      slug,
      name_fa: row.title ?? slug,
      buy_price: row.buy_price,
      sell_price: row.sell_price,
      updated_at: row.updated_at,
      ana_id: row.id ?? null,
    }));

    res.json({
      status: 'ok',
      updated_at: state.lastSync?.toISOString() ?? null,
      count: list.length,
      products: list,
      raw: products,
    });
  } catch {
    res.status(503).json({
      status: 'error',
      count: 0,
      products: [],
    });
  }
});
