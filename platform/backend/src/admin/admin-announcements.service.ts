import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type {
  CreateAnnouncementDto,
  UpdateAnnouncementDto,
} from './dto/announcement.dto';

@Injectable()
export class AdminAnnouncementsService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const rows = await this.prisma.announcement.findMany({
      orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
    });
    return rows.map((a) => ({
      id: a.id,
      title: a.title,
      body: a.body,
      isActive: a.isActive,
      priority: a.priority,
      startsAt: a.startsAt?.toISOString() ?? null,
      endsAt: a.endsAt?.toISOString() ?? null,
      createdAt: a.createdAt.toISOString(),
    }));
  }

  async create(dto: CreateAnnouncementDto) {
    const a = await this.prisma.announcement.create({
      data: {
        title: dto.title,
        body: dto.body,
        isActive: dto.isActive ?? true,
        priority: dto.priority ?? 0,
      },
    });
    return { id: a.id };
  }

  async update(id: string, dto: UpdateAnnouncementDto) {
    await this.ensure(id);
    const a = await this.prisma.announcement.update({
      where: { id },
      data: dto,
    });
    return { id: a.id, isActive: a.isActive };
  }

  async remove(id: string) {
    await this.ensure(id);
    await this.prisma.announcement.delete({ where: { id } });
    return { ok: true };
  }

  private async ensure(id: string) {
    const a = await this.prisma.announcement.findUnique({ where: { id } });
    if (!a) throw new NotFoundException('اعلان یافت نشد');
    return a;
  }
}
