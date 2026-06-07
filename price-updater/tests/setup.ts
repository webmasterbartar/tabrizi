process.env.ANA_GOLD_BASE_URL = process.env.ANA_GOLD_BASE_URL ?? 'https://api.ana-gold.com';
process.env.ANA_GOLD_ACCESS_TOKEN = process.env.ANA_GOLD_ACCESS_TOKEN ?? 'test-token';
process.env.ANA_GOLD_X_VERIFY = process.env.ANA_GOLD_X_VERIFY ?? '000000000';
process.env.CACHE_FILE = process.env.CACHE_FILE ?? './data/test-prices.json';
process.env.POLL_INTERVAL_SECONDS = '10';
process.env.NODE_ENV = 'test';
