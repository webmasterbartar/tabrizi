import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { User } from '@prisma/client';
import { TransfersService } from './transfers.service';

@Controller('transfers')
export class TransfersController {
  constructor(private readonly transfers: TransfersService) {}

  @Post()
  create(
    @CurrentUser() user: User,
    @Body()
    body: {
      recipientPhone: string;
      recipientNationalCode: string;
      recipientFullName: string;
      amountGrams: string;
      feeGrams?: string;
      note?: string;
      productNameFa?: string;
    },
  ) {
    return this.transfers.create(user.id, body);
  }

  @Get()
  list(@CurrentUser() user: User, @Query('limit') limit?: string) {
    const n = limit ? parseInt(limit, 10) : 30;
    return this.transfers.listForUser(
      user.id,
      Number.isFinite(n) ? n : 30,
    );
  }
}
