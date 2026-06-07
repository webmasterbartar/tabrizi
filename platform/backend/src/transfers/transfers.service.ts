import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  LedgerEntryStatus,
  LedgerEntryType,
  Prisma,
  TransferStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { WalletService } from '../wallet/wallet.service';
import { decimalToString } from '../common/utils/decimal.util';
import { normalizeIranPhone } from '../auth/auth.utils';

const PRODUCT_SLUG: Record<string, string> = {
  'طلای ۱۸ عیار': 'gold-18',
  'طلای آب‌شده': 'melted-gold',
  'سکه امامی': 'coin-emami',
};

@Injectable()
export class TransfersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly wallet: WalletService,
  ) {}

  private requireMvp() {
    if (!this.config.get<boolean>('wallet.mvpEnabled', true)) {
      throw new ForbiddenException('حواله در این محیط غیرفعال است.');
    }
  }

  async create(
    senderId: string,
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
    this.requireMvp();

    let recipientPhone: string;
    try {
      recipientPhone = normalizeIranPhone(body.recipientPhone);
    } catch {
      throw new BadRequestException('شماره موبایل گیرنده معتبر نیست');
    }

    const amount = new Prisma.Decimal(body.amountGrams);
    const fee = new Prisma.Decimal(body.feeGrams ?? '0');
    if (amount.lte(0)) {
      throw new BadRequestException('مقدار حواله باید بزرگ‌تر از صفر باشد');
    }

    const total = amount.add(fee);
    const w = await this.wallet.getOrCreateWallet(senderId);
    if (w.sellableGoldGrams.lt(total)) {
      throw new BadRequestException('موجودی طلای قابل حواله کافی نیست');
    }

    const recipient = await this.prisma.user.findUnique({
      where: { phone: recipientPhone },
    });

    let instrumentId: string | undefined;
    const slug = body.productNameFa
      ? PRODUCT_SLUG[body.productNameFa]
      : 'gold-18';
    if (slug) {
      const inst = await this.prisma.instrument.findUnique({
        where: { slug },
      });
      instrumentId = inst?.id;
    }

    const trackingCode = `T-${Math.floor(100000 + Math.random() * 900000)}`;

    const row = await this.prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.findUniqueOrThrow({
        where: { userId: senderId },
      });
      if (wallet.sellableGoldGrams.lt(total)) {
        throw new BadRequestException('موجودی طلای قابل حواله کافی نیست');
      }

      const created = await tx.goldTransfer.create({
        data: {
          senderId,
          recipientUserId: recipient?.id,
          recipientPhone,
          recipientNationalCode: body.recipientNationalCode.trim(),
          recipientFullName: body.recipientFullName.trim(),
          instrumentId,
          amountGrams: amount,
          feeGrams: fee,
          note: body.note,
          status: TransferStatus.PENDING,
          trackingCode,
        },
        include: { instrument: { select: { nameFa: true } } },
      });

      const updated = await tx.wallet.update({
        where: { userId: senderId },
        data: {
          sellableGoldGrams: { decrement: total },
          reservedGoldGrams: { increment: total },
        },
      });

      await tx.ledgerEntry.create({
        data: {
          userId: senderId,
          type: LedgerEntryType.RESERVE_GOLD,
          status: LedgerEntryStatus.POSTED,
          amountGoldGrams: total,
          balanceGoldAfter: updated.balanceGoldGrams,
          referenceType: 'gold_transfer',
          referenceId: created.id,
          description: `رزرو حواله ${trackingCode}`,
          postedAt: new Date(),
        },
      });

      return created;
    });

    return {
      id: row.id,
      trackingCode: row.trackingCode,
      status: row.status,
      amountGrams: decimalToString(row.amountGrams),
      feeGrams: decimalToString(row.feeGrams),
      recipientPhone: row.recipientPhone,
      recipientFullName: row.recipientFullName,
      instrument: row.instrument?.nameFa ?? null,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async listForUser(userId: string, limit = 30) {
    const rows = await this.prisma.goldTransfer.findMany({
      where: {
        OR: [{ senderId: userId }, { recipientUserId: userId }],
      },
      include: { instrument: { select: { nameFa: true } } },
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 80),
    });
    return rows.map((t) => ({
      id: t.id,
      trackingCode: t.trackingCode,
      status: t.status,
      amountGrams: decimalToString(t.amountGrams),
      feeGrams: decimalToString(t.feeGrams),
      role: t.senderId === userId ? 'sender' : 'recipient',
      recipientPhone: t.recipientPhone,
      recipientFullName: t.recipientFullName,
      note: t.note,
      instrument: t.instrument?.nameFa ?? null,
      createdAt: t.createdAt.toISOString(),
    }));
  }
}
