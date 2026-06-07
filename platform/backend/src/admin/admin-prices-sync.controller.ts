import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { PriceIntegrationService } from '../integrations/price/price-integration.service';
import { PricesService } from '../prices/prices.service';

@Controller('admin/prices')
@UseGuards(RolesGuard)
@Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
export class AdminPricesSyncController {
  constructor(
    private readonly priceSync: PriceIntegrationService,
    private readonly prices: PricesService,
  ) {}

  /** وضعیت اتصال به price-updater + آخرین محصولات دریافتی */
  @Get('sync')
  syncStatus() {
    return this.priceSync.getStatus();
  }

  /** همگام‌سازی دستی فوری */
  @Post('sync')
  async triggerSync() {
    const updated = await this.priceSync.fetchAndSync();
    return {
      ok: true,
      updated,
      status: this.priceSync.getStatus(),
    };
  }

  /** محصولات فعال سایت با منبع آخرین quote */
  @Get('sources')
  async listSources() {
    const items = await this.prices.listPublic(false);
    return items.map((row) => ({
      slug: row.slug,
      nameFa: row.nameFa,
      isActive: row.isActive,
      price: row.price,
      sourceHint: row.price?.updatedAt ? 'database' : 'none',
    }));
  }
}
