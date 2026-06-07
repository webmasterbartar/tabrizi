import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  InstrumentCategory,
  InstrumentUnit,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { decimalToString } from '../common/utils/decimal.util';

export type ExternalProductPrice = {
  buy_price: number;
  sell_price: number;
  title?: string;
  id?: string;
};

@Injectable()
export class PricesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private priceApiEnabled(): boolean {
    return Boolean(this.config.get<string>('integrations.price.apiUrl'));
  }

  private inferCategory(nameFa: string): InstrumentCategory {
    if (/سکه|سيم/i.test(nameFa)) return InstrumentCategory.COIN;
    if (/شمش/i.test(nameFa)) return InstrumentCategory.BAR;
    if (/طلا|ابشده|آبشده|عیار/i.test(nameFa)) return InstrumentCategory.GOLD;
    return InstrumentCategory.OTHER;
  }

  private inferUnit(category: InstrumentCategory): InstrumentUnit {
    return category === InstrumentCategory.GOLD
      ? InstrumentUnit.GRAM
      : InstrumentUnit.COUNT;
  }

  /** فقط وقتی price-updater وصل نیست — حداقل یک محصول demo */
  async ensureDefaults() {
    if (this.priceApiEnabled()) return;

    const count = await this.prisma.instrument.count();
    if (count > 0) return;

    const inst = await this.prisma.instrument.create({
      data: {
        slug: 'gold-18',
        nameFa: 'طلای ۱۸ عیار (نمونه)',
        category: InstrumentCategory.GOLD,
        unit: InstrumentUnit.GRAM,
        displayOrder: 1,
      },
    });
    await this.prisma.priceQuote.create({
      data: {
        instrumentId: inst.id,
        buyPrice: 42_850_000,
        sellPrice: 42_900_000,
        source: 'seed',
      },
    });
  }

  async listPublic(activeOnly = true) {
    await this.ensureDefaults();
    const instruments = await this.prisma.instrument.findMany({
      where: activeOnly ? { isActive: true } : undefined,
      orderBy: { displayOrder: 'asc' },
    });
    const result: Array<{
      id: string;
      slug: string;
      nameFa: string;
      category: InstrumentCategory;
      unit: InstrumentUnit;
      isActive: boolean;
      displayOrder: number;
      price: {
        buy: string;
        sell: string;
        changePercent: string | null;
        updatedAt: string;
      } | null;
    }> = [];
    for (const inst of instruments) {
      const quote = await this.latestQuote(inst.id);
      result.push(this.mapInstrument(inst, quote));
    }
    return result;
  }

  async getPricesForOrder(slug: string) {
    await this.ensureDefaults();
    const inst = await this.prisma.instrument.findUnique({ where: { slug } });
    if (!inst || !inst.isActive) return null;
    const quote = await this.latestQuote(inst.id);
    if (!quote) return null;
    return {
      buy: Number(decimalToString(quote.buyPrice)),
      sell: Number(decimalToString(quote.sellPrice)),
    };
  }

  async latestQuote(instrumentId: string) {
    return this.prisma.priceQuote.findFirst({
      where: { instrumentId },
      orderBy: { capturedAt: 'desc' },
    });
  }

  async setPrice(
    instrumentId: string,
    buyPrice: string,
    sellPrice: string,
    changePercent?: string,
  ) {
    const inst = await this.prisma.instrument.findUnique({
      where: { id: instrumentId },
    });
    if (!inst) throw new NotFoundException('محصول یافت نشد');

    const buy = new Prisma.Decimal(buyPrice);
    const sell = new Prisma.Decimal(sellPrice);
    if (buy.lte(0) || sell.lte(0)) {
      throw new BadRequestException('قیمت باید بزرگ‌تر از صفر باشد');
    }

    const quote = await this.prisma.priceQuote.create({
      data: {
        instrumentId,
        buyPrice: buy,
        sellPrice: sell,
        changePercent: changePercent
          ? new Prisma.Decimal(changePercent)
          : undefined,
        source: 'admin',
      },
    });
    return { instrumentId, quoteId: quote.id };
  }

  /**
   * همگام‌سازی با price-updater — محصولات سایت = همان خروجی ربات
   * (upsert slug/name/category + قیمت؛ غیرفعال کردن محصولات حذف‌شده از feed)
   */
  async syncFromExternalProducts(
    products: Record<string, ExternalProductPrice>,
  ): Promise<number> {
    let updated = 0;
    const syncedSlugs: string[] = [];
    let displayOrder = 0;

    for (const [slug, price] of Object.entries(products)) {
      if (!slug || slug === 'unknown') continue;
      if (!price.buy_price || !price.sell_price) continue;

      const buy = new Prisma.Decimal(price.buy_price);
      const sell = new Prisma.Decimal(price.sell_price);
      if (buy.lte(0) || sell.lte(0)) continue;

      const nameFa = price.title?.trim() || slug;
      const category = this.inferCategory(nameFa);
      const unit = this.inferUnit(category);

      const inst = await this.prisma.instrument.upsert({
        where: { slug },
        create: {
          slug,
          nameFa,
          category,
          unit,
          displayOrder: displayOrder++,
          isActive: true,
        },
        update: {
          nameFa,
          category,
          unit,
          displayOrder: displayOrder++,
          isActive: true,
        },
      });

      syncedSlugs.push(slug);

      const latest = await this.latestQuote(inst.id);
      if (
        latest &&
        latest.buyPrice.eq(buy) &&
        latest.sellPrice.eq(sell)
      ) {
        continue;
      }

      await this.prisma.priceQuote.create({
        data: {
          instrumentId: inst.id,
          buyPrice: buy,
          sellPrice: sell,
          source: 'price-api',
        },
      });
      updated += 1;
    }

    if (syncedSlugs.length > 0) {
      await this.prisma.instrument.updateMany({
        where: {
          slug: { notIn: syncedSlugs },
          isActive: true,
        },
        data: { isActive: false },
      });
    }

    return updated;
  }

  private mapInstrument(
    inst: {
      id: string;
      slug: string;
      nameFa: string;
      category: InstrumentCategory;
      unit: InstrumentUnit;
      isActive: boolean;
      displayOrder: number;
    },
    quote: {
      buyPrice: Prisma.Decimal;
      sellPrice: Prisma.Decimal;
      changePercent: Prisma.Decimal | null;
      capturedAt: Date;
    } | null,
  ) {
    return {
      id: inst.id,
      slug: inst.slug,
      nameFa: inst.nameFa,
      category: inst.category,
      unit: inst.unit,
      isActive: inst.isActive,
      displayOrder: inst.displayOrder,
      price: quote
        ? {
            buy: decimalToString(quote.buyPrice),
            sell: decimalToString(quote.sellPrice),
            changePercent: quote.changePercent
              ? decimalToString(quote.changePercent)
              : null,
            updatedAt: quote.capturedAt.toISOString(),
          }
        : null,
    };
  }
}
