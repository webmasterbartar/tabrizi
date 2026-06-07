import { Module } from '@nestjs/common';
import { AccountingIntegrationService } from './accounting-integration.service';

@Module({
  providers: [AccountingIntegrationService],
  exports: [AccountingIntegrationService],
})
export class AccountingIntegrationModule {}
