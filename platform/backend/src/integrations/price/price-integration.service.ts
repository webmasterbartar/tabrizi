import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PricesService } from '../../prices/prices.service';
import { resolveInstrumentSlug } from '../../prices/external-slug-map';

type PriceApiProduct = {
  buy_price: number;
  sell_price: number;
  updated_at?: string;
  title?: string;
};

type PriceApiResponse = {
  status: 'ok' | 'error';
  updated_at: string | null;
  products: Record<string, PriceApiProduct>;
};

export type ExternalPriceSnapshot = {
  externalSlug: string;
  instrumentSlug: string;
  buy_price: number;
  sell_price: number;
  updated_at?: string;
  title?: string;
  mapped: boolean;
};

@Injectable()
export class PriceIntegrationService implements OnModuleInit {
  private readonly logger = new Logger(PriceIntegrationService.name);
  private lastSyncAt: string | null = null;
  private lastUpdatedCount = 0;
  private lastError: string | null = null;
  private lastExternalAt: string | null = null;
  private lastProducts: ExternalPriceSnapshot[] = [];

  constructor(
    private readonly config: ConfigService,
    private readonly prices: PricesService,
  ) {}

  getStatus() {
    return {
      configured: this.isConfigured(),
      apiUrl: this.config.get<string>('integrations.price.apiUrl') ?? '',
      fetchIntervalMs: this.fetchIntervalMs(),
      lastSyncAt: this.lastSyncAt,
      lastExternalAt: this.lastExternalAt,
      lastUpdatedCount: this.lastUpdatedCount,
      lastError: this.lastError,
      productCount: this.lastProducts.length,
      products: this.lastProducts,
    };
  }

  isConfigured(): boolean {
    return Boolean(this.config.get<string>('integrations.price.apiUrl'));
  }

  private fetchIntervalMs(): number {
    const ms = this.config.get<number>('integrations.price.fetchIntervalMs');
    return Number.isFinite(ms) && ms! >= 3_000 ? ms! : 12_000;
  }

  onModuleInit(): void {
    if (!this.isConfigured()) {
      this.logger.warn(
        'PRICE_API_URL تنظیم نشده — همگام‌سازی خودکار price-updater غیرفعال است',
      );
      return;
    }
    const ms = this.fetchIntervalMs();
    this.logger.log(`همگام‌سازی قیمت از price-updater هر ${ms}ms`);
    setInterval(() => {
      void this.scheduledFetch();
    }, ms);
    void this.scheduledFetch();
  }

  async fetchAndSync(): Promise<number> {
    const apiUrl = this.config.get<string>('integrations.price.apiUrl');
    if (!apiUrl) return 0;

    const apiKey = this.config.get<string>('integrations.price.apiKey');
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

    const res = await fetch(apiUrl, { headers });
    if (!res.ok) {
      throw new Error(`Price API HTTP ${res.status}`);
    }

    const body = (await res.json()) as PriceApiResponse;
    if (body.status !== 'ok' || !body.products) {
      throw new Error('Price API returned error status');
    }

    this.lastExternalAt = body.updated_at;
    this.lastProducts = Object.entries(body.products).map(
      ([externalSlug, price]) => {
        const instrumentSlug = resolveInstrumentSlug(externalSlug);
        return {
          externalSlug,
          instrumentSlug,
          buy_price: price.buy_price,
          sell_price: price.sell_price,
          updated_at: price.updated_at,
          title: price.title,
          mapped: true,
        };
      },
    );

    const updated = await this.prices.syncFromExternalProducts(body.products);
    this.lastSyncAt = new Date().toISOString();
    this.lastUpdatedCount = updated;
    this.lastError = null;

    if (updated > 0) {
      this.logger.log(`قیمت ${updated} محصول از price-updater به‌روز شد`);
    }

    return updated;
  }

  async scheduledFetch(): Promise<void> {
    if (!this.isConfigured()) return;
    try {
      await this.fetchAndSync();
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err);
      this.logger.warn(`خطا در دریافت قیمت از price-updater: ${this.lastError}`);
    }
  }
}
