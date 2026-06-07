import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  BankAccountStatus,
  ConvertDirection,
  ConvertRequestStatus,
  FundingRequestStatus,
  LedgerEntryStatus,
  LedgerEntryType,
  OrderStatus,
  Prisma,
  TransferStatus,
  WithdrawalRequestStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { decimalToString } from '../common/utils/decimal.util';

@Injectable()
export class AdminOperationsService {
  constructor(private readonly prisma: PrismaService) {}

  async getStats() {
    const [
      ordersPendingReview,
      ordersAwaitingReceipt,
      ordersApproved,
      ordersWithReceipt,
      transfersPending,
      depositsPending,
      withdrawalsPending,
      convertsPending,
    ] = await Promise.all([
      this.prisma.order.count({
        where: { status: OrderStatus.PENDING_REVIEW },
      }),
      this.prisma.order.count({
        where: { status: OrderStatus.AWAITING_RECEIPT },
      }),
      this.prisma.order.count({
        where: { status: OrderStatus.APPROVED },
      }),
      this.prisma.order.count({
        where: { receiptFileId: { not: null } },
      }),
      this.prisma.goldTransfer.count({
        where: { status: TransferStatus.PENDING },
      }),
      this.prisma.depositRequest.count({
        where: {
          status: {
            in: [FundingRequestStatus.PENDING, FundingRequestStatus.AWAITING_PAYMENT],
          },
        },
      }),
      this.prisma.withdrawalRequest.count({
        where: { status: WithdrawalRequestStatus.PENDING },
      }),
      this.prisma.convertRequest.count({
        where: { status: ConvertRequestStatus.PENDING },
      }),
    ]);

    const needsAction =
      ordersPendingReview +
      ordersAwaitingReceipt +
      ordersApproved +
      transfersPending +
      depositsPending +
      withdrawalsPending +
      convertsPending;

    return {
      needsAction,
      ordersPendingReview,
      ordersAwaitingReceipt,
      ordersApproved,
      ordersWithReceipt,
      transfersPending,
      depositsPending,
      withdrawalsPending,
      convertsPending,
    };
  }

  async listTransfers(filters?: { status?: TransferStatus; limit?: number }) {
    const rows = await this.prisma.goldTransfer.findMany({
      where: filters?.status ? { status: filters.status } : undefined,
      include: {
        sender: { select: { id: true, phone: true, fullName: true } },
        recipientUser: { select: { id: true, phone: true, fullName: true } },
        instrument: { select: { nameFa: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(filters?.limit ?? 80, 150),
    });
    return rows.map((t) => ({
      id: t.id,
      trackingCode: t.trackingCode,
      status: t.status,
      amountGrams: decimalToString(t.amountGrams),
      feeGrams: decimalToString(t.feeGrams),
      note: t.note,
      recipientPhone: t.recipientPhone,
      recipientNationalCode: t.recipientNationalCode,
      recipientFullName: t.recipientFullName,
      instrument: t.instrument?.nameFa ?? null,
      sender: {
        id: t.sender.id,
        phone: t.sender.phone,
        fullName: t.sender.fullName,
      },
      recipientUser: t.recipientUser
        ? {
            id: t.recipientUser.id,
            phone: t.recipientUser.phone,
            fullName: t.recipientUser.fullName,
          }
        : null,
      createdAt: t.createdAt.toISOString(),
    }));
  }

  async setTransferStatus(id: string, status: TransferStatus) {
    const row = await this.prisma.goldTransfer.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('حواله یافت نشد');
    if (row.status !== TransferStatus.PENDING) {
      throw new BadRequestException('فقط حواله‌های در انتظار قابل تغییر هستند');
    }
    if (
      status !== TransferStatus.COMPLETED &&
      status !== TransferStatus.CANCELLED &&
      status !== TransferStatus.FAILED
    ) {
      throw new BadRequestException('وضعیت نامعتبر');
    }

    const totalDebit = row.amountGrams.add(row.feeGrams);
    const now = new Date();

    if (status === TransferStatus.COMPLETED) {
      if (!row.recipientUserId) {
        throw new BadRequestException(
          'گیرنده باید در سامانه ثبت‌نام کرده باشد. ابتدا کاربر را دعوت کنید.',
        );
      }

      await this.prisma.$transaction(async (tx) => {
        const senderWallet = await tx.wallet.findUniqueOrThrow({
          where: { userId: row.senderId },
        });
        if (senderWallet.reservedGoldGrams.lt(totalDebit)) {
          throw new BadRequestException('رزرو طلای فرستنده کافی نیست');
        }
        if (senderWallet.balanceGoldGrams.lt(totalDebit)) {
          throw new BadRequestException('موجودی طلای فرستنده کافی نیست');
        }

        const senderUpdated = await tx.wallet.update({
          where: { userId: row.senderId },
          data: {
            balanceGoldGrams: { decrement: totalDebit },
            reservedGoldGrams: { decrement: totalDebit },
          },
        });

        const recipientUpdated = await tx.wallet.upsert({
          where: { userId: row.recipientUserId! },
          create: {
            userId: row.recipientUserId!,
            balanceGoldGrams: row.amountGrams,
            sellableGoldGrams: row.amountGrams,
          },
          update: {
            balanceGoldGrams: { increment: row.amountGrams },
            sellableGoldGrams: { increment: row.amountGrams },
          },
        });

        await tx.goldTransfer.update({
          where: { id },
          data: { status: TransferStatus.COMPLETED },
        });

        await tx.ledgerEntry.create({
          data: {
            userId: row.senderId,
            type: LedgerEntryType.TRANSFER_OUT,
            status: LedgerEntryStatus.POSTED,
            amountGoldGrams: totalDebit,
            balanceGoldAfter: senderUpdated.balanceGoldGrams,
            referenceType: 'gold_transfer',
            referenceId: row.id,
            description: `حواله خروجی ${row.trackingCode}`,
            postedAt: now,
          },
        });

        await tx.ledgerEntry.create({
          data: {
            userId: row.recipientUserId!,
            type: LedgerEntryType.TRANSFER_IN,
            status: LedgerEntryStatus.POSTED,
            amountGoldGrams: row.amountGrams,
            balanceGoldAfter: recipientUpdated.balanceGoldGrams,
            referenceType: 'gold_transfer',
            referenceId: row.id,
            description: `حواله ورودی ${row.trackingCode}`,
            postedAt: now,
          },
        });
      });
      return { ok: true, id, status: TransferStatus.COMPLETED };
    }

    if (status === TransferStatus.CANCELLED || status === TransferStatus.FAILED) {
      await this.prisma.$transaction(async (tx) => {
        const senderWallet = await tx.wallet.findUniqueOrThrow({
          where: { userId: row.senderId },
        });
        if (senderWallet.reservedGoldGrams.lt(totalDebit)) {
          throw new BadRequestException('رزرو طلای فرستنده برای آزادسازی کافی نیست');
        }

        await tx.wallet.update({
          where: { userId: row.senderId },
          data: {
            sellableGoldGrams: { increment: totalDebit },
            reservedGoldGrams: { decrement: totalDebit },
          },
        });

        await tx.goldTransfer.update({
          where: { id },
          data: { status },
        });

        await tx.ledgerEntry.create({
          data: {
            userId: row.senderId,
            type: LedgerEntryType.RELEASE_RESERVE,
            status: LedgerEntryStatus.POSTED,
            amountGoldGrams: totalDebit,
            balanceGoldAfter: senderWallet.balanceGoldGrams,
            referenceType: 'gold_transfer',
            referenceId: row.id,
            description: `آزادسازی رزرو حواله ${row.trackingCode}`,
            postedAt: now,
          },
        });
      });
      return { ok: true, id, status };
    }
  }

  async confirmDeposit(id: string) {
    const row = await this.prisma.depositRequest.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('درخواست واریز یافت نشد');
    if (
      row.status !== FundingRequestStatus.PENDING &&
      row.status !== FundingRequestStatus.AWAITING_PAYMENT
    ) {
      throw new BadRequestException('این واریز قبلاً پردازش شده است');
    }

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.wallet.upsert({
        where: { userId: row.userId },
        create: { userId: row.userId, balanceRial: row.amountRial },
        update: { balanceRial: { increment: row.amountRial } },
      });

      await tx.depositRequest.update({
        where: { id },
        data: { status: FundingRequestStatus.CONFIRMED },
      });

      await tx.ledgerEntry.create({
        data: {
          userId: row.userId,
          type: LedgerEntryType.DEPOSIT,
          status: LedgerEntryStatus.POSTED,
          amountRial: row.amountRial,
          balanceRialAfter: updated.balanceRial,
          referenceType: 'deposit_request',
          referenceId: row.id,
          description: `تأیید واریز — ${row.trackingCode ?? id}`,
          postedAt: now,
        },
      });
    });

    return { ok: true, id, status: FundingRequestStatus.CONFIRMED };
  }

  async rejectDeposit(id: string, reason?: string) {
    const row = await this.prisma.depositRequest.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('درخواست واریز یافت نشد');
    if (row.status === FundingRequestStatus.CONFIRMED) {
      throw new BadRequestException('واریز تأیید شده قابل رد نیست');
    }
    await this.prisma.depositRequest.update({
      where: { id },
      data: { status: FundingRequestStatus.REJECTED, bankIdentifier: reason },
    });
    return { ok: true, id, status: FundingRequestStatus.REJECTED };
  }

  async confirmWithdrawal(id: string) {
    const row = await this.prisma.withdrawalRequest.findUnique({
      where: { id },
      include: { bankAccount: true },
    });
    if (!row) throw new NotFoundException('درخواست برداشت یافت نشد');
    if (row.status !== WithdrawalRequestStatus.PENDING) {
      throw new BadRequestException('این برداشت قبلاً پردازش شده است');
    }

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      const w = await tx.wallet.findUniqueOrThrow({ where: { userId: row.userId } });
      if (w.balanceRial.lt(row.amountRial)) {
        throw new BadRequestException('موجودی کاربر کافی نیست');
      }

      const updated = await tx.wallet.update({
        where: { userId: row.userId },
        data: { balanceRial: { decrement: row.amountRial } },
      });

      await tx.withdrawalRequest.update({
        where: { id },
        data: { status: WithdrawalRequestStatus.PAID },
      });

      await tx.ledgerEntry.create({
        data: {
          userId: row.userId,
          type: LedgerEntryType.WITHDRAW,
          status: LedgerEntryStatus.POSTED,
          amountRial: row.amountRial,
          balanceRialAfter: updated.balanceRial,
          referenceType: 'withdrawal_request',
          referenceId: row.id,
          description: `برداشت به ${row.bankAccount.iban}`,
          postedAt: now,
        },
      });
    });

    return { ok: true, id, status: WithdrawalRequestStatus.PAID };
  }

  async rejectWithdrawal(id: string) {
    const row = await this.prisma.withdrawalRequest.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('درخواست برداشت یافت نشد');
    if (row.status !== WithdrawalRequestStatus.PENDING) {
      throw new BadRequestException('این برداشت قبلاً پردازش شده است');
    }
    await this.prisma.withdrawalRequest.update({
      where: { id },
      data: { status: WithdrawalRequestStatus.REJECTED },
    });
    return { ok: true, id, status: WithdrawalRequestStatus.REJECTED };
  }

  async confirmConvert(id: string) {
    const row = await this.prisma.convertRequest.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('درخواست تبدیل یافت نشد');
    if (row.status !== ConvertRequestStatus.PENDING) {
      throw new BadRequestException('این تبدیل قبلاً پردازش شده است');
    }
    if (row.direction !== ConvertDirection.GOLD_TO_RIAL) {
      throw new BadRequestException('فقط تبدیل طلا به ریال نیاز به تأیید دارد');
    }

    const gold = row.amountGoldGrams!;
    const rial = row.amountRial!;
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      const w = await tx.wallet.findUniqueOrThrow({ where: { userId: row.userId } });
      if (w.sellableGoldGrams.lt(gold)) {
        throw new BadRequestException('طلای قابل فروش کاربر کافی نیست');
      }

      const updated = await tx.wallet.update({
        where: { userId: row.userId },
        data: {
          balanceGoldGrams: { decrement: gold },
          sellableGoldGrams: { decrement: gold },
          balanceRial: { increment: rial },
        },
      });

      await tx.convertRequest.update({
        where: { id },
        data: { status: ConvertRequestStatus.POSTED },
      });

      await tx.ledgerEntry.create({
        data: {
          userId: row.userId,
          type: LedgerEntryType.CONVERT_GOLD_TO_RIAL,
          status: LedgerEntryStatus.POSTED,
          amountRial: rial,
          amountGoldGrams: gold,
          balanceRialAfter: updated.balanceRial,
          balanceGoldAfter: updated.balanceGoldGrams,
          referenceType: 'convert_request',
          referenceId: row.id,
          description: `تبدیل طلا به ریال — ${row.trackingCode}`,
          postedAt: now,
        },
      });
    });

    return { ok: true, id, status: ConvertRequestStatus.POSTED };
  }

  async rejectConvert(id: string) {
    const row = await this.prisma.convertRequest.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('درخواست تبدیل یافت نشد');
    if (row.status !== ConvertRequestStatus.PENDING) {
      throw new BadRequestException('این تبدیل قبلاً پردازش شده است');
    }
    await this.prisma.convertRequest.update({
      where: { id },
      data: { status: ConvertRequestStatus.REJECTED },
    });
    return { ok: true, id, status: ConvertRequestStatus.REJECTED };
  }

  async verifyBankAccount(id: string) {
    const row = await this.prisma.bankAccount.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('حساب بانکی یافت نشد');
    await this.prisma.bankAccount.update({
      where: { id },
      data: { status: BankAccountStatus.VERIFIED, verifiedAt: new Date() },
    });
    return { ok: true, id, status: BankAccountStatus.VERIFIED };
  }

  async listBankAccounts(filters?: {
    status?: BankAccountStatus;
    limit?: number;
  }) {
    const rows = await this.prisma.bankAccount.findMany({
      where: filters?.status ? { status: filters.status } : undefined,
      include: {
        user: { select: { id: true, phone: true, fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(filters?.limit ?? 80, 150),
    });
    return rows.map((b) => ({
      id: b.id,
      bankName: b.bankName,
      iban: b.iban,
      status: b.status,
      user: b.user,
      createdAt: b.createdAt.toISOString(),
    }));
  }

  async listDepositRequests(filters?: {
    status?: FundingRequestStatus;
    limit?: number;
  }) {
    const rows = await this.prisma.depositRequest.findMany({
      where: filters?.status ? { status: filters.status } : undefined,
      include: {
        user: { select: { id: true, phone: true, fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(filters?.limit ?? 80, 150),
    });
    return rows.map((d) => ({
      id: d.id,
      trackingCode: d.trackingCode,
      status: d.status,
      method: d.method,
      amountRial: decimalToString(d.amountRial),
      bankIdentifier: d.bankIdentifier,
      user: d.user,
      createdAt: d.createdAt.toISOString(),
    }));
  }

  async listWithdrawalRequests(filters?: {
    status?: WithdrawalRequestStatus;
    limit?: number;
  }) {
    const rows = await this.prisma.withdrawalRequest.findMany({
      where: filters?.status ? { status: filters.status } : undefined,
      include: {
        user: { select: { id: true, phone: true, fullName: true } },
        bankAccount: {
          select: { bankName: true, iban: true, status: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(filters?.limit ?? 80, 150),
    });
    return rows.map((w) => ({
      id: w.id,
      trackingCode: w.trackingCode,
      status: w.status,
      amountRial: decimalToString(w.amountRial),
      bankAccount: w.bankAccount,
      user: w.user,
      createdAt: w.createdAt.toISOString(),
    }));
  }

  async listConvertRequests(filters?: {
    status?: ConvertRequestStatus;
    limit?: number;
  }) {
    const rows = await this.prisma.convertRequest.findMany({
      where: filters?.status ? { status: filters.status } : undefined,
      include: {
        user: { select: { id: true, phone: true, fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(filters?.limit ?? 80, 150),
    });
    return rows.map((c) => ({
      id: c.id,
      trackingCode: c.trackingCode,
      status: c.status,
      direction: c.direction,
      amountRial: c.amountRial ? decimalToString(c.amountRial) : null,
      amountGoldGrams: c.amountGoldGrams
        ? decimalToString(c.amountGoldGrams)
        : null,
      rateRialPerGram: decimalToString(c.rateRialPerGram),
      user: c.user,
      createdAt: c.createdAt.toISOString(),
    }));
  }
}
