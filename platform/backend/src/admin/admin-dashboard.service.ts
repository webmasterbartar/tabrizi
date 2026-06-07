import { Injectable } from '@nestjs/common';
import {
  FundingRequestStatus,
  OrderStatus,
  TransferStatus,
  UserRole,
  WithdrawalRequestStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { decimalToNumber } from '../common/utils/decimal.util';

@Injectable()
export class AdminDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getStats() {
    const [
      usersTotal,
      usersActive,
      ordersPending,
      ordersToday,
      wallets,
      announcementsActive,
      transfersPending,
      depositsPending,
      withdrawalsPending,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { isActive: true } }),
      this.prisma.order.count({
        where: {
          status: {
            in: [
              OrderStatus.PENDING_REVIEW,
              OrderStatus.AWAITING_RECEIPT,
              OrderStatus.APPROVED,
            ],
          },
        },
      }),
      this.prisma.order.count({
        where: {
          createdAt: { gte: startOfToday() },
        },
      }),
      this.prisma.wallet.findMany({
        select: { balanceRial: true, balanceGoldGrams: true },
      }),
      this.prisma.announcement.count({ where: { isActive: true } }),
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
    ]);

    let totalRial = 0;
    let totalGold = 0;
    for (const w of wallets) {
      totalRial += decimalToNumber(w.balanceRial);
      totalGold += decimalToNumber(w.balanceGoldGrams);
    }

    const admins = await this.prisma.user.count({
      where: { role: { in: [UserRole.ADMIN, UserRole.SUPER_ADMIN] } },
    });

    return {
      usersTotal,
      usersActive,
      admins,
      ordersPending,
      ordersToday,
      walletsCount: wallets.length,
      totalBalanceRial: String(Math.round(totalRial)),
      totalBalanceGoldGrams: String(totalGold),
      announcementsActive,
      transfersPending,
      depositsPending,
      withdrawalsPending,
      operationsNeedsAction:
        ordersPending + transfersPending + depositsPending + withdrawalsPending,
      integrations: {
        priceApi: !!process.env.PRICE_API_URL,
        accountingApi: !!process.env.ACCOUNTING_API_URL,
      },
    };
  }
}

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}
