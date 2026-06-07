import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  BankAccountStatus,
  ConvertRequestStatus,
  FundingRequestStatus,
  TransferStatus,
  UserRole,
  WithdrawalRequestStatus,
} from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { AdminOperationsService } from './admin-operations.service';

@Controller('admin/operations')
@UseGuards(RolesGuard)
@Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
export class AdminOperationsController {
  constructor(private readonly ops: AdminOperationsService) {}

  @Get('stats')
  stats() {
    return this.ops.getStats();
  }

  @Get('transfers')
  transfers(
    @Query('status') status?: TransferStatus,
    @Query('limit') limit?: string,
  ) {
    const n = limit ? parseInt(limit, 10) : 80;
    return this.ops.listTransfers({
      status,
      limit: Number.isFinite(n) ? n : 80,
    });
  }

  @Patch('transfers/:id/status')
  transferStatus(
    @Param('id') id: string,
    @Body('status') status: TransferStatus,
  ) {
    return this.ops.setTransferStatus(id, status);
  }

  @Get('deposits')
  deposits(
    @Query('status') status?: FundingRequestStatus,
    @Query('limit') limit?: string,
  ) {
    const n = limit ? parseInt(limit, 10) : 80;
    return this.ops.listDepositRequests({
      status,
      limit: Number.isFinite(n) ? n : 80,
    });
  }

  @Get('withdrawals')
  withdrawals(
    @Query('status') status?: WithdrawalRequestStatus,
    @Query('limit') limit?: string,
  ) {
    const n = limit ? parseInt(limit, 10) : 80;
    return this.ops.listWithdrawalRequests({
      status,
      limit: Number.isFinite(n) ? n : 80,
    });
  }

  @Patch('deposits/:id/confirm')
  confirmDeposit(@Param('id') id: string) {
    return this.ops.confirmDeposit(id);
  }

  @Patch('deposits/:id/reject')
  rejectDeposit(@Param('id') id: string, @Body('reason') reason?: string) {
    return this.ops.rejectDeposit(id, reason);
  }

  @Patch('withdrawals/:id/confirm')
  confirmWithdrawal(@Param('id') id: string) {
    return this.ops.confirmWithdrawal(id);
  }

  @Patch('withdrawals/:id/reject')
  rejectWithdrawal(@Param('id') id: string) {
    return this.ops.rejectWithdrawal(id);
  }

  @Patch('converts/:id/confirm')
  confirmConvert(@Param('id') id: string) {
    return this.ops.confirmConvert(id);
  }

  @Patch('converts/:id/reject')
  rejectConvert(@Param('id') id: string) {
    return this.ops.rejectConvert(id);
  }

  @Patch('bank-accounts/:id/verify')
  verifyBank(@Param('id') id: string) {
    return this.ops.verifyBankAccount(id);
  }

  @Get('bank-accounts')
  bankAccounts(
    @Query('status') status?: BankAccountStatus,
    @Query('limit') limit?: string,
  ) {
    const n = limit ? parseInt(limit, 10) : 80;
    return this.ops.listBankAccounts({
      status,
      limit: Number.isFinite(n) ? n : 80,
    });
  }

  @Get('converts')
  converts(
    @Query('status') status?: ConvertRequestStatus,
    @Query('limit') limit?: string,
  ) {
    const n = limit ? parseInt(limit, 10) : 80;
    return this.ops.listConvertRequests({
      status,
      limit: Number.isFinite(n) ? n : 80,
    });
  }
}
