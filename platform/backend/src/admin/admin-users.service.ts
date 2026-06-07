import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  LedgerEntryStatus,
  LedgerEntryType,
  Prisma,
  User,
  UserRole,
} from '@prisma/client';
import { normalizeIranPhone } from '../auth/auth.utils';
import { PrismaService } from '../prisma/prisma.service';
import { decimalToString } from '../common/utils/decimal.util';
import type { AdminCreateUserDto } from './dto/create-user.dto';
import type { AdminDepositDto } from './dto/admin-deposit.dto';
import type { AdminUpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class AdminUsersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(search?: string, take = 50) {
    const q = search?.trim();
    const users = await this.prisma.user.findMany({
      where: q
        ? {
            OR: [
              { phone: { contains: q } },
              { fullName: { contains: q, mode: 'insensitive' } },
              { username: { contains: q, mode: 'insensitive' } },
            ],
          }
        : undefined,
      orderBy: { createdAt: 'desc' },
      take: Math.min(take, 100),
      include: {
        wallet: true,
        _count: { select: { orders: true } },
      },
    });

    return users.map((u) => ({
      id: u.id,
      phone: u.phone,
      fullName: u.fullName,
      username: u.username,
      role: u.role,
      isActive: u.isActive,
      kycLevel: u.kycLevel,
      createdAt: u.createdAt.toISOString(),
      ordersCount: u._count.orders,
      wallet: u.wallet
        ? {
            balanceRial: decimalToString(u.wallet.balanceRial),
            balanceGoldGrams: decimalToString(u.wallet.balanceGoldGrams),
          }
        : null,
    }));
  }

  async create(actor: User, dto: AdminCreateUserDto) {
    let phone: string;
    try {
      phone = normalizeIranPhone(dto.phone);
    } catch {
      throw new BadRequestException('شماره موبایل معتبر نیست (فرمت ۰۹xxxxxxxxx)');
    }

    const role = dto.role ?? UserRole.USER;
    this.assertCanAssignRole(actor.role, role);

    const existing = await this.prisma.user.findUnique({ where: { phone } });
    if (existing) {
      throw new ConflictException('کاربری با این شماره موبایل قبلاً ثبت شده است');
    }

    if (dto.username?.trim()) {
      const usernameTaken = await this.prisma.user.findUnique({
        where: { username: dto.username.trim() },
      });
      if (usernameTaken) {
        throw new ConflictException('نام کاربری تکراری است');
      }
    }

    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          phone,
          fullName: dto.fullName?.trim() || null,
          username: dto.username?.trim() || null,
          email: dto.email?.trim() || null,
          role,
          isActive: dto.isActive ?? true,
        },
      });
      await tx.userPreference.create({ data: { userId: created.id } });
      await tx.wallet.create({ data: { userId: created.id } });
      return created;
    });

    return {
      id: user.id,
      phone: user.phone,
      fullName: user.fullName,
      username: user.username,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      kycLevel: user.kycLevel,
      createdAt: user.createdAt.toISOString(),
      ordersCount: 0,
      wallet: {
        balanceRial: '0',
        balanceGoldGrams: '0',
      },
    };
  }

  private assertCanAssignRole(actorRole: UserRole, targetRole: UserRole): void {
    if (targetRole === UserRole.SUPER_ADMIN) {
      throw new BadRequestException('امکان ساخت مدیر ارشد از پنل وجود ندارد');
    }
    if (targetRole === UserRole.ADMIN && actorRole !== UserRole.SUPER_ADMIN) {
      throw new BadRequestException('فقط مدیر ارشد می‌تواند کاربر مدیر بسازد');
    }
  }

  async getOne(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        wallet: true,
        orders: {
          take: 10,
          orderBy: { createdAt: 'desc' },
          include: { instrument: true },
        },
        ledgerEntries: {
          take: 15,
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!user) throw new NotFoundException('کاربر یافت نشد');

    return {
      id: user.id,
      phone: user.phone,
      fullName: user.fullName,
      username: user.username,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      kycLevel: user.kycLevel,
      createdAt: user.createdAt.toISOString(),
      wallet: user.wallet
        ? {
            balanceRial: decimalToString(user.wallet.balanceRial),
            balanceGoldGrams: decimalToString(user.wallet.balanceGoldGrams),
            sellableGoldGrams: decimalToString(user.wallet.sellableGoldGrams),
            reservedGoldGrams: decimalToString(user.wallet.reservedGoldGrams),
          }
        : null,
      recentOrders: user.orders.map((o) => ({
        id: o.id,
        trackingCode: o.trackingCode,
        side: o.side,
        status: o.status,
        quantity: decimalToString(o.quantity),
        totalRial: decimalToString(o.totalRial),
        instrument: o.instrument.nameFa,
        createdAt: o.createdAt.toISOString(),
      })),
      recentLedger: user.ledgerEntries.map((e) => ({
        id: e.id,
        type: e.type,
        status: e.status,
        amountRial: e.amountRial ? decimalToString(e.amountRial) : null,
        amountGoldGrams: e.amountGoldGrams
          ? decimalToString(e.amountGoldGrams)
          : null,
        description: e.description,
        createdAt: e.createdAt.toISOString(),
      })),
    };
  }

  async update(actor: User, userId: string, dto: AdminUpdateUserDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('کاربر یافت نشد');

    if (dto.role !== undefined) {
      this.assertCanAssignRole(actor.role, dto.role);
    }

    if (dto.role === UserRole.USER && user.role === UserRole.SUPER_ADMIN) {
      const superCount = await this.prisma.user.count({
        where: { role: UserRole.SUPER_ADMIN, id: { not: userId } },
      });
      if (superCount === 0) {
        throw new BadRequestException('حداقل یک مدیر ارشد باید باقی بماند');
      }
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        fullName: dto.fullName,
        role: dto.role,
        isActive: dto.isActive,
      },
    });

    return {
      id: updated.id,
      phone: updated.phone,
      fullName: updated.fullName,
      role: updated.role,
      isActive: updated.isActive,
    };
  }

  async deposit(userId: string, dto: AdminDepositDto) {
    const amount = new Prisma.Decimal(dto.amountRial);
    if (amount.lte(0)) {
      throw new BadRequestException('مبلغ باید بزرگ‌تر از صفر باشد');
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
          description: dto.description ?? 'واریز دستی توسط مدیر',
          postedAt: now,
        },
      });
    });

    return this.getOne(userId);
  }
}
