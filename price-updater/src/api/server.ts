import express from 'express';
import type { AnaGoldClient } from '../ana/client';
import { config } from '../config/env';
import { logger } from '../logger';
import { createHealthRouter } from './routes/health';
import { pricesRouter } from './routes/prices';
import { productsRouter } from './routes/products';

export function createApp(client: AnaGoldClient): express.Application {
  const app = express();

  app.use(express.json());
  app.use('/api/prices', pricesRouter);
  app.use('/api/products', productsRouter);
  app.use('/health', createHealthRouter(client));

  app.use(
    (
      err: Error,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      logger.error('Unhandled API error', { error: err.message });
      res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
  );

  return app;
}

export function startServer(
  app: express.Application,
  port: number = config.port
): ReturnType<express.Application['listen']> {
  return app.listen(port, () => {
    logger.info(`Internal API listening on port ${port}`);
  });
}
