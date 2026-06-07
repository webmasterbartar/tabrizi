import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const DEFAULT_ACCOUNTS = [
  {
    bankName: 'بانک ملی',
    ownerName: 'طلای تبریزی',
    cardNumber: '6037-9975-1234-4567',
    accountNo: '0108765432009',
    iban: 'IR740170000000108765432009',
    rotationSort: 0,
  },
  {
    bankName: 'بانک ملت',
    ownerName: 'طلای تبریزی',
    cardNumber: '6104-3378-2345-6789',
    accountNo: '2765432109',
    iban: 'IR2201200000002765432109',
    rotationSort: 1,
  },
  {
    bankName: 'بانک سامان',
    ownerName: 'طلای تبریزی',
    cardNumber: '6219-8619-3456-7890',
    accountNo: '800123456789',
    iban: 'IR680560000000800123456789',
    rotationSort: 2,
  },
  {
    bankName: 'بانک پاسارگاد',
    ownerName: 'طلای تبریزی',
    cardNumber: '5022-2911-4567-8901',
    accountNo: '112233445566',
    iban: 'IR570570000000112233445566',
    rotationSort: 3,
  },
];

@Injectable()
export class PlatformService {
  private rotationIndex = -1;

  constructor(private readonly prisma: PrismaService) {}

  async ensureReceivingAccounts() {
    const count = await this.prisma.platformReceivingAccount.count();
    if (count > 0) return;
    for (const acc of DEFAULT_ACCOUNTS) {
      await this.prisma.platformReceivingAccount.create({ data: acc });
    }
  }

  async listReceivingAccounts() {
    await this.ensureReceivingAccounts();
    const rows = await this.prisma.platformReceivingAccount.findMany({
      where: { isActive: true },
      orderBy: { rotationSort: 'asc' },
    });
    return rows.map((a) => ({
      id: a.id,
      bankName: a.bankName,
      ownerName: a.ownerName,
      cardNumber: a.cardNumber,
      accountNo: a.accountNo,
      iban: a.iban,
    }));
  }

  /** چرخش حساب مقصد برای سفارش/واریز بعدی */
  async pickNextReceivingAccount() {
    await this.ensureReceivingAccounts();
    const rows = await this.prisma.platformReceivingAccount.findMany({
      where: { isActive: true },
      orderBy: { rotationSort: 'asc' },
    });
    if (!rows.length) return null;
    this.rotationIndex = (this.rotationIndex + 1) % rows.length;
    return rows[this.rotationIndex];
  }
}
