import { Module } from '@nestjs/common';
import { PublicPricesController } from './public-prices.controller';
import { PricesService } from './prices.service';

@Module({
  controllers: [PublicPricesController],
  providers: [PricesService],
  exports: [PricesService],
})
export class PricesModule {}
