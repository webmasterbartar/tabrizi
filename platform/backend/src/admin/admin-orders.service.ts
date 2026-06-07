import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  LedgerEntryStatus,
  LedgerEntryType,
  OrderPaymentMethod,
  OrderSide,
  OrderStatus,
  Prisma,
} from '@prisma/client';
import { FilesService } from '../files/files.service';
import { PrismaService } from '../prisma/prisma.service';
import { decimalToString } from '../common/utils/decimal.util';

@Injectable()
export class AdminOrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: FilesService,
  ) {}

  async list(filters?: {
    status?: OrderStatus;
    side?: OrderSide;
    paymentMethod?: OrderPaymentMethod;
    needsAction?: boolean;
    hasReceipt?: boolean;
    search?: string;
    limit?: number;
  }) {
    const where: Prisma.OrderWhereInput = {};

    if (filters?.status) where.status = filters.status;
    if (filters?.side) where.side = filters.side;
    if (filters?.paymentMethod) where.paymentMethod = filters.paymentMethod;

    if (filters?.needsAction) {
      where.status = {
        in: [
          OrderStatus.PENDING_REVIEW,
          OrderStatus.AWAITING_RECEIPT,
          OrderStatus.APPROVED,
        ],
      };
    }

    if (filters?.hasReceipt === true) {
      where.receiptFileId = { not: null };
    } else if (filters?.hasReceipt === false) {
      where.receiptFileId = null;
    }

    const search = filters?.search?.trim();
    if (search) {
      where.OR = [
        { trackingCode: { contains: search, mode: 'insensitive' } },
        { user: { phone: { contains: search } } },
        { user: { fullName: { contains: search, mode: 'insensitive' } } },
        { instrument: { nameFa: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const orders = await this.prisma.order.findMany({
      where,
      include: {
        instrument: true,
        user: { select: { id: true, phone: true, fullName: true } },
        receiptFile: {
          select: {
            id: true,
            originalName: true,
            mimeType: true,
            storageKey: true,
          },
        },
        platformReceivingAccount: {
          select: {
            bankName: true,
            ownerName: true,
            iban: true,
            cardNumber: true,
            accountNo: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(filters?.limit ?? 100, 200),
    });

    return orders.map((o) => this.mapAdminOrder(o));
  }

  async getOne(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        instrument: true,
        user: { select: { id: true, phone: true, fullName: true, nationalCode: true } },
        statusHistory: { orderBy: { createdAt: 'asc' } },
        receiptFile: {
          select: {
            id: true,
            originalName: true,
            mimeType: true,
            storageKey: true,
            byteSize: true,
          },
        },
        platformReceivingAccount: true,
      },
    });
    if (!order) throw new NotFoundException('سفارش یافت نشد');
    return {
      ...this.mapAdminOrder(order),
      statusHistory: order.statusHistory.map((h) => ({
        id: h.id,
        status: h.status,
        message: h.message,
        createdAt: h.createdAt.toISOString(),
      })),
    };
  }

  async approve(orderId: string) {
    return this.transition(orderId, OrderStatus.APPROVED, 'تایید توسط مدیر');
  }

  async reject(orderId: string, message?: string) {
    const order = await this.requireOrder(orderId);
    if (
      order.status === OrderStatus.SETTLED ||
      order.status === OrderStatus.CANCELLED ||
      order.status === OrderStatus.REJECTED
    ) {
      throw new BadRequestException('این سفارش قابل رد نیست');
    }

    await this.prisma.$transaction(async (tx) => {
      if (
        order.side === OrderSide.BUY &&
        order.paymentMethod === OrderPaymentMethod.WALLET_RIAL &&
        (order.status === OrderStatus.PENDING_REVIEW ||
          order.status === OrderStatus.APPROVED)
      ) {
        const wallet = await tx.wallet.upsert({
          where: { userId: order.userId },
          create: { userId: order.userId },
          update: {},
        });
        const updated = await tx.wallet.update({
          where: { userId: order.userId },
          data: { balanceRial: { increment: order.totalRial } },
        });
        await tx.ledgerEntry.create({
          data: {
            userId: order.userId,
            type: LedgerEntryType.ADJUSTMENT,
            status: LedgerEntryStatus.POSTED,
            amountRial: order.totalRial,
            balanceRialAfter: updated.balanceRial,
            referenceType: 'order',
            referenceId: order.id,
            description: `بازگشت وجه سفارش رد‌شده — کد ${order.trackingCode}`,
            postedAt: new Date(),
          },
        });
      }

      if (
        order.side === OrderSide.SELL &&
        order.status !== OrderStatus.SETTLED
      ) {
        const wallet = await tx.wallet.findUnique({
          where: { userId: order.userId },
        });
        if (wallet && wallet.reservedGoldGrams.gte(order.quantity)) {
          await tx.wallet.update({
            where: { userId: order.userId },
            data: {
              sellableGoldGrams: { increment: order.quantity },
              reservedGoldGrams: { decrement: order.quantity },
            },
          });
        }
      }

      await tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.REJECTED },
      });
      await tx.orderStatusEvent.create({
        data: {
          orderId,
          status: OrderStatus.REJECTED,
          message: message ?? 'رد توسط مدیر',
        },
      });
    });

    return this.getOne(orderId);
  }

  async settle(orderId: string) {
    const order = await this.requireOrder(orderId);
    if (order.status === OrderStatus.SETTLED) {
      throw new BadRequestException('سفارش قبلاً تسویه شده');
    }
    if (
      order.status === OrderStatus.CANCELLED ||
      order.status === OrderStatus.REJECTED
    ) {
      throw new BadRequestException('سفارش لغو/رد شده قابل تسویه نیست');
    }

    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      if (order.side === OrderSide.BUY) {
        const wallet = await tx.wallet.upsert({
          where: { userId: order.userId },
          create: { userId: order.userId },
          update: {},
        });
        const updated = await tx.wallet.update({
          where: { userId: order.userId },
          data: {
            balanceGoldGrams: { increment: order.quantity },
            sellableGoldGrams: { increment: order.quantity },
          },
        });
        await tx.ledgerEntry.create({
          data: {
            userId: order.userId,
            type: LedgerEntryType.BUY_GOLD,
            status: LedgerEntryStatus.POSTED,
            amountGoldGrams: order.quantity,
            balanceGoldAfter: updated.balanceGoldGrams,
            referenceType: 'order',
            referenceId: order.id,
            description: `تسویه خرید ${order.instrument.nameFa} — کد ${order.trackingCode}`,
            postedAt: now,
          },
        });
      } else if (order.side === OrderSide.SELL) {
        const wallet = await tx.wallet.findUnique({
          where: { userId: order.userId },
        });
        if (!wallet || wallet.reservedGoldGrams.lt(order.quantity)) {
          throw new BadRequestException('رزرو طلا برای این فروش یافت نشد');
        }
        const updated = await tx.wallet.update({
          where: { userId: order.userId },
          data: {
            reservedGoldGrams: { decrement: order.quantity },
            balanceGoldGrams: { decrement: order.quantity },
            balanceRial: { increment: order.totalRial },
          },
        });
        await tx.ledgerEntry.create({
          data: {
            userId: order.userId,
            type: LedgerEntryType.SELL_GOLD,
            status: LedgerEntryStatus.POSTED,
            amountGoldGrams: order.quantity,
            amountRial: order.totalRial,
            balanceRialAfter: updated.balanceRial,
            balanceGoldAfter: updated.balanceGoldGrams,
            referenceType: 'order',
            referenceId: order.id,
            description: `تسویه فروش — کد ${order.trackingCode}`,
            postedAt: now,
          },
        });
      }

      await tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.SETTLED },
      });
      await tx.orderStatusEvent.create({
        data: {
          orderId,
          status: OrderStatus.SETTLED,
          message: 'تسویه و واریز به کیف پول',
        },
      });
    });

    return this.getOne(orderId);
  }

  /** تایید + تسویه یکجا */
  async complete(orderId: string) {
    const order = await this.requireOrder(orderId);
    if (order.status === OrderStatus.PENDING_REVIEW) {
      await this.approve(orderId);
    }
    return this.settle(orderId);
  }

  private async transition(
    orderId: string,
    status: OrderStatus,
    message: string,
  ) {
    const order = await this.requireOrder(orderId);
    if (order.status === status) return this.getOne(orderId);

    await this.prisma.$transaction(async (tx) => {
      await tx.order.update({ where: { id: orderId }, data: { status } });
      await tx.orderStatusEvent.create({
        data: { orderId, status, message },
      });
    });
    return this.getOne(orderId);
  }

  private async requireOrder(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { instrument: true },
    });
    if (!order) throw new NotFoundException('سفارش یافت نشد');
    return order;
  }

  private mapAdminOrder(
    o: {
      id: string;
      trackingCode: string;
      side: OrderSide;
      status: OrderStatus;
      quantity: Prisma.Decimal;
      unitPriceLocked: Prisma.Decimal;
      totalRial: Prisma.Decimal;
      paymentMethod: OrderPaymentMethod;
      nationalCodeForTerminal?: string | null;
      receiptFileId?: string | null;
      requiresEmployerApproval?: boolean;
      maxApprovedGramsSnapshot?: Prisma.Decimal | null;
      maxApprovedByLabel?: string | null;
      internalNote?: string | null;
      updatedAt?: Date;
      createdAt: Date;
      instrument: { nameFa: string; slug: string; unit: string };
      user: { id: string; phone: string; fullName: string | null; nationalCode?: string | null };
      receiptFile?: {
        id: string;
        originalName: string;
        mimeType: string;
        storageKey: string;
        byteSize?: number;
      } | null;
      platformReceivingAccount?: {
        bankName: string;
        ownerName: string;
        iban: string;
        cardNumber: string | null;
        accountNo: string | null;
      } | null;
    },
  ) {
    const needsReceipt =
      o.paymentMethod !== OrderPaymentMethod.WALLET_RIAL &&
      o.side === OrderSide.BUY;
    const hasReceipt = !!o.receiptFileId;

    return {
      id: o.id,
      trackingCode: o.trackingCode,
      side: o.side,
      status: o.status,
      quantity: decimalToString(o.quantity),
      unitPriceLocked: decimalToString(o.unitPriceLocked),
      totalRial: decimalToString(o.totalRial),
      paymentMethod: o.paymentMethod,
      instrument: o.instrument.nameFa,
      instrumentSlug: o.instrument.slug,
      instrumentUnit: o.instrument.unit,
      nationalCodeForTerminal: o.nationalCodeForTerminal,
      needsReceipt,
      hasReceipt,
      receipt: o.receiptFile
        ? {
            id: o.receiptFile.id,
            originalName: o.receiptFile.originalName,
            mimeType: o.receiptFile.mimeType,
            storageKey: o.receiptFile.storageKey,
            byteSize: o.receiptFile.byteSize,
            url: this.files.createSignedUrl(o.receiptFile.id),
          }
        : null,
      receivingAccount: o.platformReceivingAccount
        ? {
            bankName: o.platformReceivingAccount.bankName,
            ownerName: o.platformReceivingAccount.ownerName,
            iban: o.platformReceivingAccount.iban,
            cardNumber: o.platformReceivingAccount.cardNumber,
            accountNo: o.platformReceivingAccount.accountNo,
          }
        : null,
      requiresEmployerApproval: o.requiresEmployerApproval ?? false,
      maxApprovedGramsSnapshot: o.maxApprovedGramsSnapshot
        ? decimalToString(o.maxApprovedGramsSnapshot)
        : null,
      maxApprovedByLabel: o.maxApprovedByLabel,
      internalNote: o.internalNote,
      user: {
        id: o.user.id,
        phone: o.user.phone,
        fullName: o.user.fullName,
        nationalCode: o.user.nationalCode ?? null,
      },
      createdAt: o.createdAt.toISOString(),
      updatedAt: o.updatedAt ? o.updatedAt.toISOString() : o.createdAt.toISOString(),
    };
  }
}
