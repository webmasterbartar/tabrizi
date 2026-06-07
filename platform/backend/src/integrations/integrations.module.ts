import { Module } from '@nestjs/common';
import { AccountingIntegrationModule } from './accounting/accounting-integration.module';
import { PriceIntegrationModule } from './price/price-integration.module';

/** اتصال به APIهای خارجی (قیمت طلا + حسابداری) — نه API عمومی برای دیگران */
@Module({
  imports: [PriceIntegrationModule, AccountingIntegrationModule],
  exports: [PriceIntegrationModule, AccountingIntegrationModule],
})
export class IntegrationsModule {}
