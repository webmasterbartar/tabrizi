import { Controller, Get } from '@nestjs/common';
import { Public } from '../common/decorators/public.decorator';
import { PricesService } from './prices.service';

@Controller('prices')
export class PublicPricesController {
  constructor(private readonly prices: PricesService) {}

  @Public()
  @Get()
  list() {
    return this.prices.listPublic(true);
  }
}
