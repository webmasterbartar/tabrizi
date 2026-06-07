import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ConvertDirection, WalletFundingMethod } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { User } from '@prisma/client';
import { TestConvertRialToGoldDto } from './dto/test-convert-rial-to-gold.dto';
import { TestDepositDto } from './dto/test-deposit.dto';
import { TestWithdrawDto } from './dto/test-withdraw.dto';
import { WalletFundingService } from './wallet-funding.service';
import { WalletService } from './wallet.service';
import { WalletTestModeGuard } from './guards/wallet-test-mode.guard';

@Controller('wallet')
export class WalletController {
  constructor(
    private readonly wallet: WalletService,
    private readonly funding: WalletFundingService,
  ) {}

  @Get()
  summary(@CurrentUser() user: User) {
    return this.wallet.getSummary(user.id);
  }

  @Get('transactions')
  transactions(
    @CurrentUser() user: User,
    @Query('limit') limit?: string,
  ) {
    const n = limit ? parseInt(limit, 10) : 20;
    return this.wallet.listTransactions(user.id, Number.isFinite(n) ? n : 20);
  }

  /** واریز واقعی — درخواست + فیش (تأیید توسط مدیر). درگاه پرداخت آنلاین فاز بعدی */
  @Post('deposit')
  deposit(
    @CurrentUser() user: User,
    @Body()
    body: {
      amountRial: string;
      method?: WalletFundingMethod;
      receiptFileId?: string;
      platformReceivingAccountId?: string;
    },
  ) {
    return this.funding.createDeposit(user.id, body);
  }

  @Get('deposits')
  myDeposits(@CurrentUser() user: User, @Query('limit') limit?: string) {
    const n = limit ? parseInt(limit, 10) : 20;
    return this.funding.listMyDeposits(
      user.id,
      Number.isFinite(n) ? n : 20,
    );
  }

  @Post('withdraw')
  withdraw(
    @CurrentUser() user: User,
    @Body() body: { amountRial: string; bankAccountId: string },
  ) {
    return this.funding.createWithdrawal(user.id, body);
  }

  @Post('convert')
  convert(
    @CurrentUser() user: User,
    @Body()
    body: {
      direction: ConvertDirection;
      amountRial?: string;
      amountGoldGrams?: string;
    },
  ) {
    return this.funding.createConvert(user.id, body);
  }

  @Get('bank-accounts')
  bankAccounts(@CurrentUser() user: User) {
    return this.funding.listBankAccounts(user.id);
  }

  @Post('bank-accounts')
  addBankAccount(
    @CurrentUser() user: User,
    @Body() body: { bankName: string; iban: string },
  ) {
    return this.funding.addBankAccount(user.id, body);
  }

  /** واریز فوری برای تست UI — فقط WALLET_TEST_MODE */
  @UseGuards(WalletTestModeGuard)
  @Post('deposit-test')
  depositTest(@CurrentUser() user: User, @Body() dto: TestDepositDto) {
    return this.wallet.testDeposit(user.id, dto.amountRial);
  }

  @UseGuards(WalletTestModeGuard)
  @Post('withdraw-test')
  withdrawTest(@CurrentUser() user: User, @Body() dto: TestWithdrawDto) {
    return this.wallet.testWithdraw(user.id, dto.amountRial);
  }

  @UseGuards(WalletTestModeGuard)
  @Post('convert-rial-to-gold-test')
  convertRialToGoldTest(
    @CurrentUser() user: User,
    @Body() dto: TestConvertRialToGoldDto,
  ) {
    return this.wallet.testConvertRialToGold(user.id, dto.amountRial);
  }
}
