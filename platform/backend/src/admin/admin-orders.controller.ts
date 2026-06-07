import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  OrderPaymentMethod,
  OrderSide,
  OrderStatus,
  UserRole,
} from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { AdminOrdersService } from './admin-orders.service';

@Controller('admin/orders')
@UseGuards(RolesGuard)
@Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
export class AdminOrdersController {
  constructor(private readonly orders: AdminOrdersService) {}

  @Get()
  list(
    @Query('status') status?: OrderStatus,
    @Query('side') side?: OrderSide,
    @Query('paymentMethod') paymentMethod?: OrderPaymentMethod,
    @Query('needsAction') needsAction?: string,
    @Query('hasReceipt') hasReceipt?: string,
    @Query('search') search?: string,
    @Query('limit') limit?: string,
  ) {
    const n = limit ? parseInt(limit, 10) : 100;
    let receiptFilter: boolean | undefined;
    if (hasReceipt === 'true') receiptFilter = true;
    if (hasReceipt === 'false') receiptFilter = false;
    return this.orders.list({
      status,
      side,
      paymentMethod,
      needsAction: needsAction === 'true' || needsAction === '1',
      hasReceipt: receiptFilter,
      search,
      limit: Number.isFinite(n) ? n : 100,
    });
  }

  @Get(':id')
  one(@Param('id') id: string) {
    return this.orders.getOne(id);
  }

  @Post(':id/approve')
  approve(@Param('id') id: string) {
    return this.orders.approve(id);
  }

  @Post(':id/settle')
  settle(@Param('id') id: string) {
    return this.orders.settle(id);
  }

  @Post(':id/complete')
  complete(@Param('id') id: string) {
    return this.orders.complete(id);
  }

  @Post(':id/reject')
  reject(@Param('id') id: string, @Body('message') message?: string) {
    return this.orders.reject(id, message);
  }
}
