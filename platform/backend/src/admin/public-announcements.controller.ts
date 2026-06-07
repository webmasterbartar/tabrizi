import { Controller, Get, Query } from '@nestjs/common';
import { Public } from '../common/decorators/public.decorator';
import { PrismaService } from '../prisma/prisma.service';

@Controller('announcements')
export class PublicAnnouncementsController {
  constructor(private readonly prisma: PrismaService) {}

  /** اعلان‌های فعال برای بنر صفحه اصلی و صفحه اعلانات — ?limit بین ۱ تا ۵۰، پیش‌فرض ۵ */
  @Public()
  @Get('active')
  async active(@Query('limit') limitStr?: string) {
    const parsed = limitStr ? parseInt(limitStr, 10) : NaN;
    const take =
      Number.isFinite(parsed) ? Math.min(50, Math.max(1, parsed)) : 5;

    const now = new Date();
    const rows = await this.prisma.announcement.findMany({
      where: {
        isActive: true,
        OR: [
          { startsAt: null, endsAt: null },
          { startsAt: { lte: now }, endsAt: null },
          { startsAt: null, endsAt: { gte: now } },
          { startsAt: { lte: now }, endsAt: { gte: now } },
        ],
      },
      orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
      take,
    });
    return rows.map((a) => ({
      id: a.id,
      title: a.title,
      body: a.body,
      priority: a.priority,
      createdAt: a.createdAt.toISOString(),
    }));
  }
}
