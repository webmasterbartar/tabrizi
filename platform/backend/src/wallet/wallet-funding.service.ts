import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  BankAccountStatus,
  ConvertDirection,
  ConvertRequestStatus,
  FundingRequestStatus,
  LedgerEntryStatus,
  LedgerEntryType,
  Prisma,
  WalletFundingMethod,
  WithdrawalRequestStatus,
} from '@prisma/client';
import { FilesService } from '../files/files.service';
import { PlatformService } from '../platform/platform.service';
import { PrismaService } from '../prisma/prisma.service';
import { PricesService } from '../prices/prices.service';
import { WalletService } from './wallet.service';
import { decimalToString } from '../common/utils/decimal.util';

@Injectable()
export class WalletFundingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly files: FilesService,
    private readonly platform: PlatformService,
    private readonly prices: PricesService,
    private readonly wallet: WalletService,
  ) {}

  private requireMvp() {
    if (!this.config.get<boolean>('wallet.mvpEnabled', true)) {
      throw new ForbiddenException('این قابلیت در محیط فعلی غیرفعال است.');
    }
  }

  private async nextTracking(prefix: string) {
    for (let i = 0; i < 12; i++) {
      const code = `${prefix}-${Math.floor(10000 + Math.random() * 90000)}`;
      const exists = await this.prisma.depositRequest.findFirst({
        where: { trackingCode: code },
        select: { id: true },
      });
      if (!exists) return code;
    }
    return `${prefix}-${Date.now().toString().slice(-8)}`;
  }

  async createDeposit(
    userId: string,
    body: {
      amountRial: string;
      method?: WalletFundingMethod;
      receiptFileId?: string;
      platformReceivingAccountId?: string;
    },
  ) {
    this.requireMvp();
    const amount = new Prisma.Decimal(body.amountRial);
    if (amount.lte(0)) {
      throw new BadRequestException('مبلغ باید بزرگ‌تر از صفر باشد.');
    }

    if (body.receiptFileId) {
      await this.files.assertReceiptOwnedByUser(userId, body.receiptFileId);
    }

    let accountId = body.platformReceivingAccountId;
    if (!accountId) {
      const picked = await this.platform.pickNextReceivingAccount();
      accountId = picked?.id;
    }

    const trackingCode = await this.nextTracking('D');

    const row = await this.prisma.depositRequest.create({
      data: {
        userId,
        amountRial: amount,
        method: body.method ?? WalletFundingMethod.CARD_TO_CARD,
        status: FundingRequestStatus.PENDING,
        trackingCode,
        receiptFileId: body.receiptFileId,
        platformReceivingAccountId: accountId,
      },
      include: {
        platformReceivingAccount: true,
        receiptFile: true,
      },
    });

    return this.mapDeposit(row);
  }

  async listMyDeposits(userId: string, limit = 20) {
    const rows = await this.prisma.depositRequest.findMany({
      where: { userId },
      include: { platformReceivingAccount: true, receiptFile: true },
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 50),
    });
    return rows.map((r) => this.mapDeposit(r));
  }

  async createWithdrawal(
    userId: string,
    body: { amountRial: string; bankAccountId: string },
  ) {
    this.requireMvp();
    const amount = new Prisma.Decimal(body.amountRial);
    if (amount.lte(0)) {
      throw new BadRequestException('مبلغ باید بزرگ‌تر از صفر باشد.');
    }

    const bank = await this.prisma.bankAccount.findFirst({
      where: { id: body.bankAccountId, userId },
    });
    if (!bank) throw new NotFoundException('حساب بانکی یافت نشد');
    if (bank.status !== BankAccountStatus.VERIFIED) {
      throw new BadRequestException(
        'حساب بانکی هنوز تأیید نشده است. پس از تأیید مدیر می‌توانید برداشت کنید.',
      );
    }

    const w = await this.wallet.getOrCreateWallet(userId);
    if (w.balanceRial.lt(amount)) {
      throw new BadRequestException('موجودی ریالی کافی نیست.');
    }

    const trackingCode = `W-${Math.floor(10000 + Math.random() * 90000)}`;

    const row = await this.prisma.withdrawalRequest.create({
      data: {
        userId,
        bankAccountId: bank.id,
        amountRial: amount,
        status: WithdrawalRequestStatus.PENDING,
        trackingCode,
      },
      include: { bankAccount: true },
    });

    return {
      id: row.id,
      trackingCode: row.trackingCode,
      status: row.status,
      amountRial: decimalToString(row.amountRial),
      bankAccount: {
        bankName: row.bankAccount.bankName,
        iban: row.bankAccount.iban,
      },
      createdAt: row.createdAt.toISOString(),
    };
  }

  async createConvert(
    userId: string,
    body: { direction: ConvertDirection; amountRial?: string; amountGoldGrams?: string },
  ) {
    this.requireMvp();
    await this.prices.ensureDefaults();
    const quote = await this.prices.getPricesForOrder('gold-18');
    if (!quote?.buy || quote.buy <= 0) {
      throw new BadRequestException('قیمت طلای ۱۸ ثبت نشده است.');
    }
    const rate = new Prisma.Decimal(quote.buy);

    if (body.direction === ConvertDirection.RIAL_TO_GOLD) {
      return this.convertRialToGoldImmediate(userId, body.amountRial!, rate);
    }

    return this.convertGoldToRialRequest(userId, body.amountGoldGrams!, rate);
  }

  private async convertRialToGoldImmediate(
    userId: string,
    amountRialRaw: string,
    rate: Prisma.Decimal,
  ) {
    const amountRial = new Prisma.Decimal(amountRialRaw);
    if (amountRial.lte(0)) {
      throw new BadRequestException('مبلغ باید بزرگ‌تر از صفر باشد.');
    }
    const goldGrams = amountRial
      .div(rate)
      .toDecimalPlaces(6, Prisma.Decimal.ROUND_HALF_UP);
    if (goldGrams.lte(0)) {
      throw new BadRequestException('مبلغ برای حداقل یک گرم کافی نیست.');
    }

    const now = new Date();
    const trackingCode = `C-${Math.floor(10000 + Math.random() * 90000)}`;

    await this.prisma.$transaction(async (tx) => {
      const w = await tx.wallet.findUniqueOrThrow({ where: { userId } });
      if (w.balanceRial.lt(amountRial)) {
        throw new BadRequestException('موجودی ریالی کافی نیست.');
      }

      const updated = await tx.wallet.update({
        where: { userId },
        data: {
          balanceRial: { decrement: amountRial },
          balanceGoldGrams: { increment: goldGrams },
          sellableGoldGrams: { increment: goldGrams },
        },
      });

      const conv = await tx.convertRequest.create({
        data: {
          userId,
          direction: ConvertDirection.RIAL_TO_GOLD,
          amountRial,
          amountGoldGrams: goldGrams,
          rateRialPerGram: rate,
          status: ConvertRequestStatus.POSTED,
          trackingCode,
        },
      });

      await tx.ledgerEntry.create({
        data: {
          userId,
          type: LedgerEntryType.CONVERT_RIAL_TO_GOLD,
          status: LedgerEntryStatus.POSTED,
          amountRial,
          amountGoldGrams: goldGrams,
          balanceRialAfter: updated.balanceRial,
          balanceGoldAfter: updated.balanceGoldGrams,
          referenceType: 'convert_request',
          referenceId: conv.id,
          description: `تبدیل ریال به طلا — ${trackingCode}`,
          postedAt: now,
        },
      });
    });

    const summary = await this.wallet.getSummary(userId);
    return {
      ...summary,
      conversion: {
        direction: ConvertDirection.RIAL_TO_GOLD,
        amountRial: decimalToString(amountRial),
        goldGrams: decimalToString(goldGrams),
        buyPricePerGram: decimalToString(rate),
      },
    };
  }

  private async convertGoldToRialRequest(
    userId: string,
    amountGoldRaw: string,
    rate: Prisma.Decimal,
  ) {
    const gold = new Prisma.Decimal(amountGoldRaw);
    if (gold.lte(0)) {
      throw new BadRequestException('مقدار طلا باید بزرگ‌تر از صفر باشد.');
    }
    const sellRate = await this.prices.getPricesForOrder('gold-18');
    const sell = new Prisma.Decimal(sellRate?.sell ?? rate);
    const amountRial = gold
      .mul(sell)
      .toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP);

    const w = await this.wallet.getOrCreateWallet(userId);
    if (w.sellableGoldGrams.lt(gold)) {
      throw new BadRequestException('طلای قابل فروش کافی نیست.');
    }

    const trackingCode = `C-${Math.floor(10000 + Math.random() * 90000)}`;
    const row = await this.prisma.convertRequest.create({
      data: {
        userId,
        direction: ConvertDirection.GOLD_TO_RIAL,
        amountGoldGrams: gold,
        amountRial,
        rateRialPerGram: sell,
        status: ConvertRequestStatus.PENDING,
        trackingCode,
      },
    });

    return {
      id: row.id,
      trackingCode: row.trackingCode,
      status: row.status,
      direction: row.direction,
      amountGoldGrams: decimalToString(gold),
      amountRial: decimalToString(amountRial),
      message: 'درخواست تبدیل ثبت شد و پس از تأیید مدیر به ریال واریز می‌شود.',
    };
  }

  async listBankAccounts(userId: string) {
    return this.prisma.bankAccount.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async addBankAccount(userId: string, body: { bankName: string; iban: string }) {
    const iban = body.iban.replace(/\s/g, '').toUpperCase();
    if (!iban.startsWith('IR') || iban.length < 24) {
      throw new BadRequestException('شماره شبا معتبر نیست.');
    }
    try {
      return await this.prisma.bankAccount.create({
        data: {
          userId,
          bankName: body.bankName.trim(),
          iban,
          status: BankAccountStatus.PENDING,
        },
      });
    } catch {
      throw new BadRequestException('این شبا قبلاً ثبت شده است.');
    }
  }

  private mapDeposit(
    row: {
      id: string;
      trackingCode: string | null;
      status: FundingRequestStatus;
      method: WalletFundingMethod;
      amountRial: Prisma.Decimal;
      createdAt: Date;
      platformReceivingAccount?: {
        bankName: string;
        ownerName: string;
        cardNumber: string | null;
        accountNo: string | null;
        iban: string;
      } | null;
      receiptFile?: {
        id: string;
        storageKey: string;
        originalName: string;
      } | null;
    },
  ) {
    return {
      id: row.id,
      trackingCode: row.trackingCode,
      status: row.status,
      method: row.method,
      amountRial: decimalToString(row.amountRial),
      receivingAccount: row.platformReceivingAccount
        ? {
            bankName: row.platformReceivingAccount.bankName,
            ownerName: row.platformReceivingAccount.ownerName,
            card: row.platformReceivingAccount.cardNumber,
            account: row.platformReceivingAccount.accountNo,
            iban: row.platformReceivingAccount.iban,
          }
        : null,
      receipt: row.receiptFile
        ? {
            id: row.receiptFile.id,
            url: this.files.createSignedUrl(row.receiptFile.id),
            originalName: row.receiptFile.originalName,
          }
        : null,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
