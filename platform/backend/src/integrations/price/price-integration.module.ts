import { Module } from '@nestjs/common';
import { PriceIntegrationService } from './price-integration.service';

@Module({
  providers: [PriceIntegrationService],
  exports: [PriceIntegrationService],
})
export class PriceIntegrationModule {}
