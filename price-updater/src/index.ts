import { AnaGoldClient } from './ana/client';
import { createApp, startServer } from './api/server';
import { authHelpMessage, getAuthMode } from './auth/auth-status';
import { buildAnaGoldCookie } from './config/ana-cookie';
import { config } from './config/env';
import { closeCache, initCache } from './cache/prices-store';
import { PriceCollector } from './collector/price-collector';
import { logger } from './logger';

async function main(): Promise<void> {
  logger.info('Starting Ana Gold Price Sync Service', {
    pollIntervalSeconds: config.polling.defaultIntervalMs / 1000,
    cacheFile: config.cache.filePath,
  });

  await initCache();

  const cookie = buildAnaGoldCookie();
  const authMode = getAuthMode();

  if (authMode === 'none') {
    logger.error(authHelpMessage('none'));
  } else {
    logger.info('Ana Gold auth configured', {
      mode: authMode,
      hasCookie: Boolean(cookie),
      hasCredentials: Boolean(
        config.anaGold.username || config.anaGold.phone,
      ),
    });
  }

  const client = new AnaGoldClient();
  const collector = new PriceCollector(client);
  const app = createApp(client);

  const server = startServer(app);
  collector.start();

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down...`);
    collector.stop();
    server.close();
    await closeCache();
    process.exit(0);
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

main().catch((err) => {
  logger.error('Fatal startup error', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
