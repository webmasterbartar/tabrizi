import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PricesService } from '../prices/prices.service';
import { decimalToString } from '../common/utils/decimal.util';
import type { CreateInstrumentDto } from './dto/create-instrument.dto';
import type { SetPriceDto } from './dto/set-price.dto';
import type { UpdateInstrumentDto } from './dto/update-instrument.dto';

@Injectable()
export class AdminInstrumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly prices: PricesService,
  ) {}

  async list() {
    await this.prices.ensureDefaults();
    const instruments = await this.prisma.instrument.findMany({
      orderBy: { displayOrder: 'asc' },
    });
    const result: Array<{
      id: string;
      slug: string;
      nameFa: string;
      category: string;
      unit: string;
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
      const quote = await this.prices.latestQuote(inst.id);
      result.push({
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
      });
    }
    return result;
  }

  async create(dto: CreateInstrumentDto) {
    const exists = await this.prisma.instrument.findUnique({
      where: { slug: dto.slug },
    });
    if (exists) {
      throw new ConflictException('شناسه (slug) تکراری است');
    }

    const inst = await this.prisma.instrument.create({
      data: {
        slug: dto.slug,
        nameFa: dto.nameFa,
        category: dto.category,
        unit: dto.unit,
        displayOrder: dto.displayOrder ?? 99,
        isActive: dto.isActive ?? true,
      },
    });

    if (dto.buyPrice && dto.sellPrice) {
      await this.prices.setPrice(inst.id, dto.buyPrice, dto.sellPrice);
    }

    return { id: inst.id, slug: inst.slug };
  }

  async update(id: string, dto: UpdateInstrumentDto) {
    await this.ensure(id);
    const inst = await this.prisma.instrument.update({
      where: { id },
      data: dto,
    });
    return { id: inst.id, isActive: inst.isActive };
  }

  async setPrice(id: string, dto: SetPriceDto) {
    await this.ensure(id);
    await this.prices.setPrice(
      id,
      dto.buyPrice,
      dto.sellPrice,
      dto.changePercent,
    );
    return this.list().then((items) => items.find((i) => i.id === id));
  }

  private async ensure(id: string) {
    const inst = await this.prisma.instrument.findUnique({ where: { id } });
    if (!inst) throw new NotFoundException('محصول یافت نشد');
    return inst;
  }
}
