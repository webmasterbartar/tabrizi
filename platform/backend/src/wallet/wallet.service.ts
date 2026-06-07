import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  LedgerEntryStatus,
  LedgerEntryType,
  Prisma,
  type LedgerEntry,
  type Wallet,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PricesService } from '../prices/prices.service';
import { decimalToNumber, decimalToString } from '../common/utils/decimal.util';

@Injectable()
export class WalletService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly prices: PricesService,
  ) {}

  async getOrCreateWallet(userId: string): Promise<Wallet> {
    const existing = await this.prisma.wallet.findUnique({
      where: { userId },
    });
    if (existing) return existing;
    return this.prisma.wallet.create({ data: { userId } });
  }

  async getSummary(userId: string) {
    const w = await this.getOrCreateWallet(userId);
    const rial = decimalToNumber(w.balanceRial);
    const gold = decimalToNumber(w.balanceGoldGrams);
    const sellable = decimalToNumber(w.sellableGoldGrams);
    const reserved = decimalToNumber(w.reservedGoldGrams);
    const goldBuyPerGram = await this.gold18BuyPricePerGram();
    const estimatedTotalRial = rial + gold * goldBuyPerGram;

    return {
      balanceRial: decimalToString(w.balanceRial),
      balanceGoldGrams: decimalToString(w.balanceGoldGrams),
      sellableGoldGrams: decimalToString(w.sellableGoldGrams),
      reservedGoldGrams: decimalToString(w.reservedGoldGrams),
      estimatedTotalRial: String(Math.round(estimatedTotalRial)),
      goldBuyPricePerGram: String(Math.round(goldBuyPerGram)),
      updatedAt: w.updatedAt.toISOString(),
    };
  }

  /** نرخ خرید طلای ۱۸ برای تبدیل و تخمین ارزش کیف */
  private async gold18BuyPricePerGram(): Promise<number> {
    await this.prices.ensureDefaults();
    const quote = await this.prices.getPricesForOrder('gold-18');
    if (quote?.buy && quote.buy > 0) return quote.buy;
    return 42_850_000;
  }

  async listTransactions(userId: string, limit = 20) {
    await this.getOrCreateWallet(userId);
    const rows = await this.prisma.ledgerEntry.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 50),
    });
    return rows.map((e) => this.mapLedgerEntry(e));
  }

  private mapLedgerEntry(e: LedgerEntry) {
    return {
      id: e.id,
      type: e.type,
      status: e.status,
      amountRial: e.amountRial ? decimalToString(e.amountRial) : null,
      amountGoldGrams: e.amountGoldGrams
        ? decimalToString(e.amountGoldGrams)
        : null,
      description: e.description,
      createdAt: e.createdAt.toISOString(),
      postedAt: e.postedAt?.toISOString() ?? null,
    };
  }

  async requireWallet(userId: string) {
    const w = await this.getOrCreateWallet(userId);
    if (!w) throw new NotFoundException('کیف پول یافت نشد');
    return w;
  }

  /** رزرو طلا برای حواله/سفارش در انتظار — sellable ↓ ، reserved ↑ */
  async reserveGold(
    userId: string,
    amountGrams: Prisma.Decimal,
    description: string,
    referenceType: string,
    referenceId: string,
  ) {
    if (amountGrams.lte(0)) {
      throw new BadRequestException('مقدار رزرو باید بزرگ‌تر از صفر باشد');
    }

    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const w = await tx.wallet.findUniqueOrThrow({ where: { userId } });
      if (w.sellableGoldGrams.lt(amountGrams)) {
        throw new BadRequestException('موجودی طلای قابل حواله کافی نیست');
      }

      const updated = await tx.wallet.update({
        where: { userId },
        data: {
          sellableGoldGrams: { decrement: amountGrams },
          reservedGoldGrams: { increment: amountGrams },
        },
      });

      await tx.ledgerEntry.create({
        data: {
          userId,
          type: LedgerEntryType.RESERVE_GOLD,
          status: LedgerEntryStatus.POSTED,
          amountGoldGrams: amountGrams,
          balanceGoldAfter: updated.balanceGoldGrams,
          referenceType,
          referenceId,
          description,
          postedAt: now,
        },
      });

      return updated;
    });
  }

  /** آزادسازی رزرو — هنگام لغو/رد حواله */
  async releaseGoldReserve(
    userId: string,
    amountGrams: Prisma.Decimal,
    description: string,
    referenceType: string,
    referenceId: string,
  ) {
    if (amountGrams.lte(0)) {
      throw new BadRequestException('مقدار آزادسازی باید بزرگ‌تر از صفر باشد');
    }

    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const w = await tx.wallet.findUniqueOrThrow({ where: { userId } });
      if (w.reservedGoldGrams.lt(amountGrams)) {
        throw new BadRequestException('رزرو طلا برای آزادسازی کافی نیست');
      }

      const updated = await tx.wallet.update({
        where: { userId },
        data: {
          sellableGoldGrams: { increment: amountGrams },
          reservedGoldGrams: { decrement: amountGrams },
        },
      });

      await tx.ledgerEntry.create({
        data: {
          userId,
          type: LedgerEntryType.RELEASE_RESERVE,
          status: LedgerEntryStatus.POSTED,
          amountGoldGrams: amountGrams,
          balanceGoldAfter: updated.balanceGoldGrams,
          referenceType,
          referenceId,
          description,
          postedAt: now,
        },
      });

      return updated;
    });
  }

  /** واریز فوری برای تست — فقط وقتی WALLET_TEST_MODE فعال است */
  async testDeposit(userId: string, amountRialRaw: string) {
    if (!this.config.get<boolean>('wallet.testModeEnabled', false)) {
      throw new ForbiddenException(
        'واریز تستی در این محیط غیرفعال است.',
      );
    }

    const amount = new Prisma.Decimal(amountRialRaw);
    if (amount.lte(0)) {
      throw new BadRequestException('مبلغ باید بزرگ‌تر از صفر باشد.');
    }

    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.wallet.upsert({
        where: { userId },
        create: { userId, balanceRial: amount },
        update: { balanceRial: { increment: amount } },
      });

      const wallet = await tx.wallet.findUniqueOrThrow({ where: { userId } });

      await tx.ledgerEntry.create({
        data: {
          userId,
          type: LedgerEntryType.DEPOSIT,
          status: LedgerEntryStatus.POSTED,
          amountRial: amount,
          balanceRialAfter: wallet.balanceRial,
          description: 'واریز تستی کیف پول',
          postedAt: now,
        },
      });
    });

    return this.getSummary(userId);
  }

  /** برداشت تستی — فقط با WALLET_TEST_MODE */
  async testWithdraw(userId: string, amountRialRaw: string) {
    if (!this.config.get<boolean>('wallet.testModeEnabled', false)) {
      throw new ForbiddenException('برداشت تستی در این محیط غیرفعال است.');
    }

    const amount = new Prisma.Decimal(amountRialRaw);
    if (amount.lte(0)) {
      throw new BadRequestException('مبلغ باید بزرگ‌تر از صفر باشد.');
    }

    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      const w = await tx.wallet.upsert({
        where: { userId },
        create: { userId },
        update: {},
      });
      if (w.balanceRial.lt(amount)) {
        throw new BadRequestException('موجودی ریالی کافی نیست.');
      }

      const updated = await tx.wallet.update({
        where: { userId },
        data: { balanceRial: { decrement: amount } },
      });

      await tx.ledgerEntry.create({
        data: {
          userId,
          type: LedgerEntryType.WITHDRAW,
          status: LedgerEntryStatus.POSTED,
          amountRial: amount,
          balanceRialAfter: updated.balanceRial,
          description: 'برداشت تستی از کیف پول',
          postedAt: now,
        },
      });
    });

    return this.getSummary(userId);
  }

  /** تبدیل تستی ریال → طلا با نرخ خرید طلای ۱۸ (قیمت از دیتابیس) */
  async testConvertRialToGold(userId: string, amountRialRaw: string) {
    if (!this.config.get<boolean>('wallet.testModeEnabled', false)) {
      throw new ForbiddenException('تبدیل تستی در این محیط غیرفعال است.');
    }

    const amountRial = new Prisma.Decimal(amountRialRaw);
    if (amountRial.lte(0)) {
      throw new BadRequestException('مبلغ باید بزرگ‌تر از صفر باشد.');
    }

    const buyPerGramNum = await this.gold18BuyPricePerGram();
    const buyPerGram = new Prisma.Decimal(buyPerGramNum);
    const goldGrams = amountRial.div(buyPerGram).toDecimalPlaces(6, Prisma.Decimal.ROUND_HALF_UP);
    if (goldGrams.lte(0)) {
      throw new BadRequestException('مبلغ برای حداقل یک واحد طلا کافی نیست.');
    }

    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      const w = await tx.wallet.upsert({
        where: { userId },
        create: { userId },
        update: {},
      });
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

      await tx.ledgerEntry.create({
        data: {
          userId,
          type: LedgerEntryType.CONVERT_RIAL_TO_GOLD,
          status: LedgerEntryStatus.POSTED,
          amountRial: amountRial,
          amountGoldGrams: goldGrams,
          balanceRialAfter: updated.balanceRial,
          balanceGoldAfter: updated.balanceGoldGrams,
          description: `تبدیل تستی ریال به طلا — نرخ ${decimalToString(buyPerGram)} ریال به ازای هر گرم`,
          postedAt: now,
        },
      });
    });

    const summary = await this.getSummary(userId);
    return {
      ...summary,
      conversion: {
        amountRial: decimalToString(amountRial),
        goldGrams: decimalToString(goldGrams),
        buyPricePerGram: decimalToString(buyPerGram),
      },
    };
  }
}
