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
  OrderPaymentMethod,
  OrderSide,
  OrderStatus,
  Prisma,
  type Order,
  type OrderSide as OrderSideType,
} from '@prisma/client';
import { FilesService } from '../files/files.service';
import { PlatformService } from '../platform/platform.service';
import { PrismaService } from '../prisma/prisma.service';
import { PricesService } from '../prices/prices.service';
import { decimalToString } from '../common/utils/decimal.util';
import type { CreateOrderDto } from './dto/create-order.dto';

const PRODUCT_NAME_TO_SLUG: Record<string, string> = {
  'طلای ۱۸ عیار': 'gold-18',
  'طلای ۲۴ عیار': 'gold-24',
  'طلای آب‌شده': 'melted-gold',
  'سکه امامی': 'coin-emami',
  'سکه بهار آزادی': 'coin-bahar',
  'نیم سکه': 'coin-half',
  'ربع سکه': 'coin-quarter',
  'سکه گرمی': 'coin-gerami',
  'شمش طلا (۱۰۰ گرم)': 'bar-100g',
};

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly prices: PricesService,
    private readonly files: FilesService,
    private readonly platform: PlatformService,
  ) {}

  async create(userId: string, dto: CreateOrderDto) {
    const mvp = this.config.get<boolean>('wallet.mvpEnabled', true);
    const test = this.config.get<boolean>('wallet.testModeEnabled', false);
    if (!mvp && !test) {
      throw new ForbiddenException('ثبت سفارش در این محیط غیرفعال است.');
    }

    await this.prices.ensureDefaults();

    const slug =
      dto.instrumentSlug ??
      (dto.productNameFa ? PRODUCT_NAME_TO_SLUG[dto.productNameFa] : undefined) ??
      'gold-18';

    const instrument = await this.prisma.instrument.findUnique({
      where: { slug },
    });
    if (!instrument || !instrument.isActive) {
      throw new BadRequestException('محصول معاملاتی یافت نشد.');
    }

    const quantity = new Prisma.Decimal(dto.quantity);
    if (quantity.lte(0)) {
      throw new BadRequestException('مقدار معامله باید بزرگ‌تر از صفر باشد.');
    }

    const prices = await this.prices.getPricesForOrder(slug);
    if (!prices) {
      throw new BadRequestException('قیمت این محصول تنظیم نشده است.');
    }
    const unitPriceNum = dto.side === OrderSide.SELL ? prices.sell : prices.buy;
    const unitPrice = new Prisma.Decimal(unitPriceNum);
    const totalRial = quantity
      .mul(unitPrice)
      .toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP);

    const paymentMethod =
      dto.paymentMethod ??
      (dto.side === OrderSide.BUY
        ? OrderPaymentMethod.WALLET_RIAL
        : OrderPaymentMethod.BANK_TRANSFER);

    if (
      dto.side === OrderSide.BUY &&
      paymentMethod === OrderPaymentMethod.WALLET_RIAL
    ) {
      return this.createBuyFromWallet(
        userId,
        instrument.id,
        instrument.nameFa,
        quantity,
        unitPrice,
        totalRial,
      );
    }

    if (dto.receiptFileId) {
      await this.files.assertReceiptOwnedByUser(userId, dto.receiptFileId);
    }

    let receivingAccountId: string | undefined;
    if (
      dto.side === OrderSide.BUY &&
      paymentMethod !== OrderPaymentMethod.WALLET_RIAL
    ) {
      const acc = await this.platform.pickNextReceivingAccount();
      receivingAccountId = acc?.id;
    }

    if (dto.side === OrderSide.SELL) {
      return this.createSellPending(
        userId,
        instrument.id,
        quantity,
        unitPrice,
        totalRial,
        paymentMethod,
        dto.receiptFileId,
      );
    }

    return this.createOrderPending(
      userId,
      instrument.id,
      dto.side,
      quantity,
      unitPrice,
      totalRial,
      paymentMethod,
      dto.receiptFileId,
      receivingAccountId,
    );
  }

  async listForUser(
    userId: string,
    filters?: { status?: OrderStatus; side?: OrderSideType },
  ) {
    const orders = await this.prisma.order.findMany({
      where: {
        userId,
        ...(filters?.status ? { status: filters.status } : {}),
        ...(filters?.side ? { side: filters.side } : {}),
      },
      include: { instrument: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return orders.map((o) => this.mapOrder(o));
  }

  async getOne(userId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, userId },
      include: {
        instrument: true,
        statusHistory: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!order) throw new NotFoundException('درخواست یافت نشد');
    return this.mapOrder(order, true);
  }

  private async createBuyFromWallet(
    userId: string,
    instrumentId: string,
    instrumentNameFa: string,
    quantity: Prisma.Decimal,
    unitPrice: Prisma.Decimal,
    totalRial: Prisma.Decimal,
  ) {
    const now = new Date();
    const trackingCode = await this.nextTrackingCode();

    const order = await this.prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.upsert({
        where: { userId },
        create: { userId },
        update: {},
      });

      if (wallet.balanceRial.lt(totalRial)) {
        throw new BadRequestException(
          'موجودی ریالی کافی نیست. از کیف پول ابتدا واریز تستی انجام دهید.',
        );
      }

      const updatedWallet = await tx.wallet.update({
        where: { userId },
        data: { balanceRial: { decrement: totalRial } },
      });

      const created = await tx.order.create({
        data: {
          userId,
          instrumentId,
          side: OrderSide.BUY,
          status: OrderStatus.PENDING_REVIEW,
          quantity,
          unitPriceLocked: unitPrice,
          totalRial,
          paymentMethod: OrderPaymentMethod.WALLET_RIAL,
          trackingCode,
          termsAcceptedAt: now,
          statusHistory: {
            create: {
              status: OrderStatus.PENDING_REVIEW,
              message: 'ثبت درخواست خرید از کیف پول ریالی',
            },
          },
        },
        include: { instrument: true },
      });

      await tx.ledgerEntry.create({
        data: {
          userId,
          type: LedgerEntryType.BUY_GOLD,
          status: LedgerEntryStatus.POSTED,
          amountRial: totalRial,
          balanceRialAfter: updatedWallet.balanceRial,
          referenceType: 'order',
          referenceId: created.id,
          description: `خرید ${instrumentNameFa} — کد ${trackingCode}`,
          postedAt: now,
        },
      });

      return created;
    });

    return this.mapOrder(order);
  }

  /** فروش — رزرو طلا از sellable به reserved */
  private async createSellPending(
    userId: string,
    instrumentId: string,
    quantity: Prisma.Decimal,
    unitPrice: Prisma.Decimal,
    totalRial: Prisma.Decimal,
    paymentMethod: OrderPaymentMethod,
    receiptFileId?: string,
  ) {
    const trackingCode = await this.nextTrackingCode();
    const status = OrderStatus.PENDING_REVIEW;

    const order = await this.prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.upsert({
        where: { userId },
        create: { userId },
        update: {},
      });

      if (wallet.sellableGoldGrams.lt(quantity)) {
        throw new BadRequestException(
          'موجودی طلای قابل فروش کافی نیست.',
        );
      }

      await tx.wallet.update({
        where: { userId },
        data: {
          sellableGoldGrams: { decrement: quantity },
          reservedGoldGrams: { increment: quantity },
        },
      });

      return tx.order.create({
        data: {
          userId,
          instrumentId,
          side: OrderSide.SELL,
          status,
          quantity,
          unitPriceLocked: unitPrice,
          totalRial,
          paymentMethod,
          receiptFileId: receiptFileId ?? undefined,
          trackingCode,
          termsAcceptedAt: new Date(),
          statusHistory: {
            create: {
              status,
              message: 'ثبت درخواست فروش — طلا رزرو شد',
            },
          },
        },
        include: { instrument: true },
      });
    });

    return this.mapOrder(order);
  }

  private async createOrderPending(
    userId: string,
    instrumentId: string,
    side: OrderSide,
    quantity: Prisma.Decimal,
    unitPrice: Prisma.Decimal,
    totalRial: Prisma.Decimal,
    paymentMethod: OrderPaymentMethod,
    receiptFileId?: string,
    platformReceivingAccountId?: string,
  ) {
    const trackingCode = await this.nextTrackingCode();
    const needsReceipt =
      side === OrderSide.BUY && paymentMethod !== OrderPaymentMethod.WALLET_RIAL;
    const status = receiptFileId
      ? OrderStatus.PENDING_REVIEW
      : needsReceipt
        ? OrderStatus.AWAITING_RECEIPT
        : OrderStatus.PENDING_REVIEW;
    const statusMessage = receiptFileId
      ? 'فیش پرداخت ارسال شد — در انتظار بررسی مدیر'
      : needsReceipt
        ? 'ثبت سفارش — منتظر ارسال فیش'
        : 'ثبت درخواست';

    const order = await this.prisma.order.create({
      data: {
        userId,
        instrumentId,
        side,
        status,
        quantity,
        unitPriceLocked: unitPrice,
        totalRial,
        paymentMethod,
        receiptFileId: receiptFileId ?? undefined,
        platformReceivingAccountId: platformReceivingAccountId ?? undefined,
        trackingCode,
        termsAcceptedAt: new Date(),
        statusHistory: {
          create: {
            status,
            message: statusMessage,
          },
        },
      },
      include: { instrument: true },
    });
    return this.mapOrder(order);
  }

  private async nextTrackingCode(): Promise<string> {
    for (let attempt = 0; attempt < 12; attempt++) {
      const code = String(Math.floor(10_000 + Math.random() * 90_000));
      const exists = await this.prisma.order.findUnique({
        where: { trackingCode: code },
        select: { id: true },
      });
      if (!exists) return code;
    }
    return String(Date.now()).slice(-8);
  }

  private mapOrder(
    o: Order & { instrument: { nameFa: string; slug: string } },
    withHistory = false,
  ) {
    const base = {
      id: o.id,
      trackingCode: o.trackingCode,
      side: o.side,
      status: o.status,
      uiStatus: this.toUiStatus(o.status),
      instrument: {
        id: o.instrumentId,
        slug: o.instrument.slug,
        nameFa: o.instrument.nameFa,
      },
      quantity: decimalToString(o.quantity),
      unitPriceLocked: decimalToString(o.unitPriceLocked),
      totalRial: decimalToString(o.totalRial),
      paymentMethod: o.paymentMethod,
      createdAt: o.createdAt.toISOString(),
      updatedAt: o.updatedAt.toISOString(),
    };
    if (!withHistory) return base;
    const full = o as typeof o & {
      statusHistory?: Array<{
        id: string;
        status: OrderStatus;
        message: string | null;
        createdAt: Date;
      }>;
    };
    return {
      ...base,
      statusHistory: (full.statusHistory ?? []).map((h) => ({
        id: h.id,
        status: h.status,
        message: h.message,
        createdAt: h.createdAt.toISOString(),
      })),
    };
  }

  private toUiStatus(status: OrderStatus): 'pending' | 'approved' | 'cancelled' {
    switch (status) {
      case OrderStatus.APPROVED:
      case OrderStatus.SETTLED:
        return 'approved';
      case OrderStatus.CANCELLED:
      case OrderStatus.REJECTED:
        return 'cancelled';
      default:
        return 'pending';
    }
  }
}
